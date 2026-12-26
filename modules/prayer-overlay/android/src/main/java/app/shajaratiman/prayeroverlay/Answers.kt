package app.shajaratiman.prayeroverlay

import android.content.Context
import org.json.JSONArray

/** Recording answers from the overlay or the notification (the only fard recording path, D26). */
object Answers {
  fun record(c: Context, e: Entry, status: String, source: String) {
    if (e.sample || Store.isLogged(c, e.key)) {
      // The first final answer wins, but the button still closes what it was pressed on.
      Fallback.cancel(c, e)
      return
    }
    Store.pushAnswer(c, e, status, source)
    Scheduler.cancelFor(c, e.key) // no more re-asks / follow-up for this prayer
    Fallback.cancel(c, e)
    Widgets.updateAll(c) // the ✓ shows on the home screen at once
  }

  fun sunnah(c: Context, e: Entry, sunnahKey: String) {
    if (!e.sample) Store.pushSunnah(c, e.date, sunnahKey)
  }

  /** «تراجع» within 5 s: drop the queued answer (and its sunnah) and restore the alarms. */
  fun undo(c: Context, e: Entry, sunnahKeys: List<String>) {
    if (e.sample) return
    Store.removeAnswer(c, e.date, e.prayer)
    sunnahKeys.forEach { Store.removeAnswer(c, e.date, it) }
    Store.unmarkLogged(c, e.key)
    Store.unmarkPrayed(c, e.key)
    Scheduler.scheduleStored(c)
    Widgets.updateAll(c)
  }
}

internal fun Store.removeAnswer(c: Context, date: String, prayer: String) {
  val prefs = c.getSharedPreferences("prayer_overlay", Context.MODE_PRIVATE)
  val arr = JSONArray(prefs.getString("answers", "[]"))
  for (i in arr.length() - 1 downTo 0) {
    val o = arr.getJSONObject(i)
    if (o.getString("date") == date && o.getString("prayer") == prayer) {
      arr.remove(i)
      break
    }
  }
  prefs.edit().putString("answers", arr.toString()).apply()
}
