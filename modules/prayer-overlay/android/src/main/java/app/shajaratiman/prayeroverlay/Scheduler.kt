package app.shajaratiman.prayeroverlay

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** Exact alarms for every entry (F07 rule 5, F10). */
object Scheduler {
  const val ACTION_FIRE = "app.shajaratiman.prayeroverlay.FIRE"
  const val EXTRA_ID = "entryId"

  private fun intent(c: Context, id: String): PendingIntent {
    val i = Intent(c, AlarmReceiver::class.java).setAction(ACTION_FIRE).putExtra(EXTRA_ID, id)
    // A stable request code per entry id, so re-scheduling replaces instead of duplicating.
    return PendingIntent.getBroadcast(
      c,
      id.hashCode(),
      i,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  /** One entry's alarm at another time (the mute start waits for the adhan to end and looks again). */
  fun fireAt(c: Context, id: String, atMs: Long) {
    val am = c.getSystemService(AlarmManager::class.java)
    if (canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, intent(c, id))
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, intent(c, id))
  }

  fun canExact(c: Context): Boolean {
    val am = c.getSystemService(AlarmManager::class.java)
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
  }

  /** Replace all alarms with `json` (a JSON array of entries). */
  fun replaceAll(c: Context, json: String) {
    cancelAll(c)
    Store.saveEntriesJson(c, json)
    scheduleStored(c)
  }

  /** Android allows an app 500 alarms; a month of entries is more. Only the soonest are registered. */
  private const val MAX_ALARMS = 100

  /** (Re)register the stored future entries; used after boot and time changes too. */
  fun scheduleStored(c: Context) {
    val now = System.currentTimeMillis()
    val all = Store.entries(c)
    // The always-on display: a prayer due within 30 minutes shows at once (also after a reboot); otherwise nothing does.
    val live = all.firstOrNull { it.kind == "live" && it.atMs <= now && now < it.windowEndMs }
    if (live != null) Fallback.postLive(c, live) else Fallback.cancelLive(c)
    register(c)
  }

  /** The alarms alone. Every one that fires calls this, which lets the next stored entries in. */
  fun register(c: Context) {
    val am = c.getSystemService(AlarmManager::class.java)
    val now = System.currentTimeMillis()
    val exact = canExact(c)
    val soonest = Store.entries(c).filter { it.atMs > now && !Store.isLogged(c, it.key) }.sortedBy { it.atMs }.take(MAX_ALARMS)
    for (e in soonest) {
      val pi = intent(c, e.id)
      if (exact) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, e.atMs, pi)
      } else {
        // Without the permission Android delivers within a window (it may be late).
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, e.atMs, pi)
      }
    }
  }

  fun cancelAll(c: Context) {
    val am = c.getSystemService(AlarmManager::class.java)
    for (e in Store.entries(c)) am.cancel(intent(c, e.id))
  }

  /** After an answer: cancel the remaining re-asks / follow-up of that prayer. */
  fun cancelFor(c: Context, key: String) {
    val am = c.getSystemService(AlarmManager::class.java)
    for (e in Store.entries(c)) if (e.key == key) am.cancel(intent(c, e.id))
  }
}
