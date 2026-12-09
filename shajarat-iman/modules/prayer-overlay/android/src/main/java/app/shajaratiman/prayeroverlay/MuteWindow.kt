package app.shajaratiman.prayeroverlay

import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioManager

/**
 * «صمت الصلاة» (design §٤٢): the phone goes to vibrate or silent for a while AFTER the adhan, then comes back.
 * The adhan is never muted: the start waits while the adhan plays, the window ends before the next prayer, and the
 * next adhan card ends any window still open before it checks whether sound is allowed. The ringer is only touched
 * when it was normal, and only restored when it is still the mode this code set (the person's own change wins).
 */
object MuteWindow {
  const val ACTION_END = "app.shajaratiman.prayeroverlay.MUTE_END"
  private const val PREFS = "mute_window"
  private const val END_REQUEST = 7700
  private const val RETRY_MS = 15_000L

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Do Not Disturb access, the permission Android asks for before an app may change the ringer. */
  fun canChange(c: Context): Boolean = c.getSystemService(NotificationManager::class.java).isNotificationPolicyAccessGranted

  /** The time the phone stays quiet until (ms), or 0 when this code has not muted it. */
  fun activeUntil(c: Context): Long {
    val p = prefs(c)
    val until = p.getLong("until", 0)
    return if (p.getBoolean("changed", false) && until > System.currentTimeMillis()) until else 0
  }

  /** The start entry's alarm: wait for the adhan to finish, then mute for the chosen minutes (never past the hard end). */
  fun onStart(c: Context, e: Entry) {
    val now = System.currentTimeMillis()
    if (now >= e.windowEndMs || !canChange(c)) return
    if (AdhanPlaybackService.playing) {
      Scheduler.fireAt(c, e.id, now + RETRY_MS) // still the adhan: look again in a moment
      return
    }
    val minutes = e.s.optString("minutes", "20").toIntOrNull() ?: 20
    apply(c, e.s.optString("mode", "vibrate"), minOf(now + minutes * 60_000L, e.windowEndMs))
  }

  private fun apply(c: Context, mode: String, endMs: Long) {
    val am = c.getSystemService(AudioManager::class.java)
    // Already vibrate/silent: the phone is quiet by the person's own choice, so nothing is changed and nothing restored.
    if (am.ringerMode != AudioManager.RINGER_MODE_NORMAL) return
    val target = if (mode == "silent") AudioManager.RINGER_MODE_SILENT else AudioManager.RINGER_MODE_VIBRATE
    if (runCatching { am.ringerMode = target }.isFailure) return
    prefs(c).edit().putBoolean("changed", true).putInt("set", target).putLong("until", endMs).apply()
    scheduleEnd(c, endMs)
  }

  /** Back to normal, if this code muted the phone and the ringer is still the mode it set. Safe to call any time. */
  fun endNow(c: Context) {
    val p = prefs(c)
    if (p.getBoolean("changed", false)) {
      val am = c.getSystemService(AudioManager::class.java)
      if (am.ringerMode == p.getInt("set", -1)) runCatching { am.ringerMode = AudioManager.RINGER_MODE_NORMAL }
    }
    p.edit().clear().apply()
    cancelEnd(c)
  }

  /** After a reboot or a clock change: keep the end alarm, or end a window that has passed. */
  fun rearm(c: Context) {
    val p = prefs(c)
    if (!p.getBoolean("changed", false)) return
    val until = p.getLong("until", 0)
    if (until <= System.currentTimeMillis()) endNow(c) else scheduleEnd(c, until)
  }

  private fun endIntent(c: Context): PendingIntent = PendingIntent.getBroadcast(
    c,
    END_REQUEST,
    Intent(c, AlarmReceiver::class.java).setAction(ACTION_END),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun scheduleEnd(c: Context, endMs: Long) {
    val am = c.getSystemService(AlarmManager::class.java)
    if (Scheduler.canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endMs, endIntent(c))
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endMs, endIntent(c))
  }

  private fun cancelEnd(c: Context) = c.getSystemService(AlarmManager::class.java).cancel(endIntent(c))
}
