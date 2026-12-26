package app.shajaratiman.prayeroverlay

import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

/**
 * One scheduled prayer card (F10). JS builds every entry, including all localized strings, so the
 * native side never needs the database or i18n at alarm time.
 */
data class Entry(
  val id: String,
  /** "YYYY-MM-DD|prayer": the record key (one answer per prayer per day). */
  val key: String,
  val date: String,
  val prayer: String,
  /** adhan | reask | followup */
  val kind: String,
  val atMs: Long,
  val windowEndMs: Long,
  val rtl: Boolean,
  /** The status written for «✓ صليت» on this card: prayed, or late on the follow-up. */
  val prayedStatus: String,
  /** All visible texts, already localized by JS. */
  val s: JSONObject,
) {
  fun str(name: String): String = s.optString(name, "")

  /** A sample shown from Settings: nothing pressed on it is recorded. */
  val sample: Boolean get() = str("sample") == "1"

  /** The entry as JSON again: carried inside a notification's buttons, so they still work after the alarms are re-planned. */
  fun toJson(): JSONObject = JSONObject()
    .put("id", id)
    .put("key", key)
    .put("date", date)
    .put("prayer", prayer)
    .put("kind", kind)
    .put("atMs", atMs)
    .put("windowEndMs", windowEndMs)
    .put("rtl", rtl)
    .put("prayedStatus", prayedStatus)
    .put("s", s)

  /**
   * The make-up reminder (D-QadaClock): «فاتتك العصر» / «فاتتك ٣ صلوات», only for prayers still open at this
   * moment. null = nothing to remind of. `tail` adds « · اقضِها في التطبيق» (the card strip, not the notification).
   */
  fun makeUpLine(c: Context, tail: Boolean): String? {
    val keys = JSONArray(str("makeUpKeys").ifEmpty { "[]" })
    val open = (0 until keys.length()).map { keys.getString(it) }.filter { !Store.isPrayed(c, it) && !Store.isMadeUp(c, it) }
    if (open.isEmpty()) return null
    val text = if (open.size == 1) {
      JSONObject(str("makeUpOne").ifEmpty { "{}" }).optString(open[0], "")
    } else {
      val many = JSONArray(str("makeUpMany").ifEmpty { "[]" })
      if (many.length() == 0) "" else many.optString(minOf(open.size, many.length() - 1), "")
    }
    return if (text.isEmpty()) null else if (tail) text + str("makeUpTail") else text
  }

  /** The first focus prayer still missing for tonight's story, as its ready-made line; null = none. */
  fun storyMissing(c: Context): String? {
    val need = JSONArray(str("storyNeed").ifEmpty { "[]" })
    for (i in 0 until need.length()) {
      val o = need.getJSONObject(i)
      if (!Store.isPrayed(c, o.getString("key"))) return o.getString("text")
    }
    return null
  }

  /** The previous occurrence of this prayer was tracked and not prayed (F10 comeback). */
  fun isComeback(c: Context): Boolean {
    val prev = str("prevKey")
    return prev.isNotEmpty() && !Store.isPrayed(c, prev)
  }

  companion object {
    fun from(o: JSONObject) = Entry(
      id = o.getString("id"),
      key = o.getString("key"),
      date = o.getString("date"),
      prayer = o.getString("prayer"),
      kind = o.getString("kind"),
      atMs = o.getLong("atMs"),
      windowEndMs = o.getLong("windowEndMs"),
      rtl = o.optBoolean("rtl", true),
      prayedStatus = o.optString("prayedStatus", "prayed"),
      s = o.optJSONObject("s") ?: JSONObject(),
    )
  }
}

/** SharedPreferences-backed state shared by the module, the receivers and the overlay. */
object Store {
  private const val PREFS = "prayer_overlay"
  private const val ENTRIES = "entries"
  private const val ANSWERS = "answers"
  private const val AZKAR_DONE = "azkarDone"
  private const val LOGGED = "logged"
  private const val PRAYED = "prayed"
  private const val MADEUP = "madeup"

  private fun prefs(c: Context): SharedPreferences = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun saveEntriesJson(c: Context, json: String) = prefs(c).edit().putString(ENTRIES, json).apply()

  /** The stored text and what was read from it: a month of entries is read once, not on every call. */
  private var read: Pair<String, List<Entry>>? = null

  @Synchronized
  fun entries(c: Context): List<Entry> {
    val json = prefs(c).getString(ENTRIES, "[]")!!
    read?.let { if (it.first === json) return it.second }
    val started = SystemClock.elapsedRealtime()
    val arr = JSONArray(json)
    val list = (0 until arr.length()).map { Entry.from(arr.getJSONObject(it)) }
    Log.d("ShajaratStore", "read ${list.size} entries, ${json.length / 1024} KB in ${SystemClock.elapsedRealtime() - started} ms")
    read = json to list
    return list
  }

  fun entry(c: Context, id: String): Entry? = entries(c).firstOrNull { it.id == id }

  fun isLogged(c: Context, key: String) = prefs(c).getStringSet(LOGGED, emptySet())!!.contains(key)

  fun markLogged(c: Context, key: String) {
    val set = prefs(c).getStringSet(LOGGED, emptySet())!!.toMutableSet()
    set.add(key)
    // Keep the set small: only the last ~10 days of keys matter.
    val trimmed = set.sorted().takeLast(60).toSet()
    prefs(c).edit().putStringSet(LOGGED, trimmed).apply()
  }

  fun unmarkLogged(c: Context, key: String) {
    val set = prefs(c).getStringSet(LOGGED, emptySet())!!.toMutableSet()
    set.remove(key)
    prefs(c).edit().putStringSet(LOGGED, set).apply()
  }

  /** Keys that were actually prayed (not qada): the comeback card checks the previous one. */
  fun isPrayed(c: Context, key: String) = prefs(c).getStringSet(PRAYED, emptySet())!!.contains(key)

  /** Make-ups already done ("date|prayer"): the reminder strip skips them. */
  fun isMadeUp(c: Context, key: String) = prefs(c).getStringSet(MADEUP, emptySet())!!.contains(key)

  fun setMadeUp(c: Context, keys: List<String>) {
    prefs(c).edit().putStringSet(MADEUP, keys.sorted().takeLast(200).toSet()).apply()
  }

  fun markPrayed(c: Context, key: String) {
    val set = prefs(c).getStringSet(PRAYED, emptySet())!!.toMutableSet()
    set.add(key)
    prefs(c).edit().putStringSet(PRAYED, set.sorted().takeLast(60).toSet()).apply()
  }

  fun unmarkPrayed(c: Context, key: String) {
    val set = prefs(c).getStringSet(PRAYED, emptySet())!!.toMutableSet()
    set.remove(key)
    prefs(c).edit().putStringSet(PRAYED, set).apply()
  }

  /** A sunnah ticked on the card: queued like an answer, under its own key. */
  @Synchronized
  fun pushSunnah(c: Context, date: String, sunnahKey: String) {
    val arr = JSONArray(prefs(c).getString(ANSWERS, "[]"))
    arr.put(
      JSONObject()
        .put("date", date)
        .put("prayer", sunnahKey)
        .put("status", "prayed")
        .put("source", "overlay")
        .put("atMs", System.currentTimeMillis()),
    )
    prefs(c).edit().putString(ANSWERS, arr.toString()).apply()
  }

  /** Append a final answer to the queue that JS drains into SQLite (prayer_log). */
  @Synchronized
  fun pushAnswer(c: Context, entry: Entry, status: String, source: String) {
    val arr = JSONArray(prefs(c).getString(ANSWERS, "[]"))
    arr.put(
      JSONObject()
        .put("date", entry.date)
        .put("prayer", entry.prayer)
        .put("status", status)
        .put("source", source)
        .put("atMs", System.currentTimeMillis()),
    )
    prefs(c).edit().putString(ANSWERS, arr.toString()).apply()
    markLogged(c, entry.key)
    if (status != "qada_pending") markPrayed(c, entry.key)
  }

  /** A finished azkar list ("date|morning" / "date|evening"), queued for JS (a dew drop or a firefly light on the tree). */
  @Synchronized
  fun pushAzkar(c: Context, date: String, time: String) {
    val arr = JSONArray(prefs(c).getString(AZKAR_DONE, "[]"))
    val key = "$date|$time"
    for (i in 0 until arr.length()) if (arr.getString(i) == key) return
    arr.put(key)
    prefs(c).edit().putString(AZKAR_DONE, arr.toString()).apply()
  }

  @Synchronized
  fun drainAzkar(c: Context): String {
    val json = prefs(c).getString(AZKAR_DONE, "[]") ?: "[]"
    prefs(c).edit().putString(AZKAR_DONE, "[]").apply()
    return json
  }

  @Synchronized
  fun drainAnswers(c: Context): String {
    val json = prefs(c).getString(ANSWERS, "[]") ?: "[]"
    prefs(c).edit().putString(ANSWERS, "[]").apply()
    return json
  }
}
