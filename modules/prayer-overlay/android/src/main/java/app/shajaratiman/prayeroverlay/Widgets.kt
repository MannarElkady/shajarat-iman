package app.shajaratiman.prayeroverlay

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.appwidget.AppWidgetProviderInfo
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.SystemClock
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The home-screen widgets (design §44): «الفانوس», «شجرة اليوم», «شجرتي» (also on the lock screen), «أقواس اليوم»,
 * «غصن اليوم» and «سماء اليوم», all drawing the same tree emblem whose five leaves are today's prayers. JS saves the data
 * (`setWidgetData`); this side merges the live answers from the prayer card and the clock. One alarm redraws them at the
 * next boundary (a prayer time, a window end, the end of Jumu'ah, midnight) or in 15 min for the moving pictures. The
 * countdowns are system Chronometers: nothing runs in between.
 */
object Widgets {
  private const val PREFS = "prayer_overlay"
  private const val KEY = "widget"
  private const val TICK = 4242
  private const val ART_EVERY_MS = 15 * 60_000L
  /** English widget text scale (D139, the same as EN_SCALE.widget in src/ui/theme.ts). */
  private const val EN_SCALE = 0.85f

  private val KINDS: List<Pair<Class<*>, (Context, JSONObject?, Long, Bundle?) -> RemoteViews>> = listOf(
    LanternWidget::class.java to { c, d, now, o -> lantern(c, d, now, o) },
    NextPrayerWidget::class.java to { c, d, now, o -> dayTree(c, d, now, o) },
    MyTreeWidget::class.java to { c, d, now, o -> myTree(c, d, now, o) },
    DaySkyWidget::class.java to { c, d, now, o -> arches(c, d, now, o) },
    DayWidget::class.java to { c, d, now, o -> branch(c, d, now, o) },
    DayLineWidget::class.java to { c, d, now, o -> skyNow(c, d, now, o) },
  )

  fun save(c: Context, json: String) {
    c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
    updateAll(c)
  }

  private fun data(c: Context): JSONObject? =
    c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)?.let { runCatching { JSONObject(it) }.getOrNull() }

  /** Redraw every placed widget and set the alarm for the next redraw. */
  fun updateAll(c: Context) {
    Theme.apply(c, "system") // widgets follow the phone's night/light setting
    val m = AppWidgetManager.getInstance(c)
    val d = data(c)
    val now = System.currentTimeMillis()
    var any = false
    var locked = false
    for ((cls, draw) in KINDS) {
      val ids = m.getAppWidgetIds(ComponentName(c, cls))
      if (ids.isNotEmpty()) any = true
      if (ids.any { onLockScreen(m.getAppWidgetOptions(it)) }) locked = true
      ids.forEach { id -> runCatching { m.updateAppWidget(id, draw(c, d, now, m.getAppWidgetOptions(id))) } }
    }
    scheduleTick(c, d, now, any, locked)
    parsed = null
  }

  // ---------- the data ----------

  private class P(
    val key: String,
    val prayer: String,
    val date: String,
    val name: String,
    val altName: String?,
    val altFromMs: Long,
    val atMs: Long,
    val endMs: Long,
    val time: String,
    val state: String,
    val awake: Boolean,
    val revCounts: Boolean,
    val tracked: Boolean,
  )

  /** The list is 30 days long: it is read once per redraw, not once per widget. */
  private var parsed: Pair<JSONObject, List<P>>? = null

  private fun prayers(d: JSONObject): List<P> =
    parsed?.takeIf { it.first === d }?.second ?: parse(d).also { parsed = d to it }

  private fun parse(d: JSONObject): List<P> {
    val out = mutableListOf<P>()
    val days = d.optJSONArray("days") ?: return out
    for (i in 0 until days.length()) {
      val day = days.getJSONObject(i)
      val ps = day.getJSONArray("prayers")
      for (j in 0 until ps.length()) {
        val p = ps.getJSONObject(j)
        val key = p.getString("key")
        out += P(
          key, key.substringAfter('|'), day.getString("date"), p.getString("name"),
          if (p.has("altName")) p.getString("altName") else null, p.optLong("altFromMs", Long.MAX_VALUE),
          p.getLong("atMs"), p.getLong("endMs"), p.getString("time"), p.optString("state", ""),
          p.optBoolean("awake"), p.optBoolean("revCounts"), p.optBoolean("tracked"),
        )
      }
    }
    return out.sortedBy { it.atMs }
  }

  private fun today() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  /** The state now: the saved record, then a live answer from the card, then the clock. */
  private fun stateOf(c: Context, p: P, now: Long): String = when {
    p.state == "qada" && Store.isMadeUp(c, p.key) -> "rev"
    p.state.isNotEmpty() -> p.state
    Store.isLogged(c, p.key) -> if (Store.isPrayed(c, p.key)) "done" else "qada"
    now >= p.endMs -> if (p.tracked) "qada" else "past"
    now >= p.atMs -> "now"
    else -> "up"
  }

  /** No qada for Jumu'ah (D92): unanswered after it, or made up, it is named Dhuhr. */
  private fun nameOf(p: P, state: String, now: Long) =
    if (p.altName != null && (state == "qada" || state == "rev" || ((state == "now" || state == "past") && now >= p.altFromMs))) p.altName else p.name

  private fun digits(d: JSONObject, s: String): String {
    val ds = d.optString("digits", "0123456789")
    return s.map { ch -> if (ch in '0'..'9' && ds.length == 10) ds[ch - '0'] else ch }.joinToString("")
  }

  private fun rtl(d: JSONObject?) = d?.optBoolean("rtl") == true

  /** The widget's size in dp as the launcher reports it (portrait: min width × max height), or a fallback. */
  private fun sizeDp(o: Bundle?, defW: Float, defH: Float): Pair<Float, Float> {
    val w = o?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) ?: 0
    val h = o?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) ?: 0
    return (if (w > 0) w.toFloat() else defW) to (if (h > 0) h.toFloat() else defH)
  }

  private fun open(c: Context): PendingIntent {
    // The plain launcher intent: a running app comes to the front where it was (a deep link made expo-router log a NAVIGATE warning).
    val i = (c.packageManager.getLaunchIntentForPackage(c.packageName) ?: Intent(Intent.ACTION_VIEW, Uri.parse("shajaratiman://")).setPackage(c.packageName))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(c, 7, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun base(c: Context, layout: Int, d: JSONObject?): RemoteViews {
    val v = RemoteViews(c.packageName, layout)
    v.setOnClickPendingIntent(R.id.w_root, open(c))
    v.setInt(R.id.w_root, "setLayoutDirection", if (rtl(d)) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR)
    return v
  }

  private fun empty(v: RemoteViews, d: JSONObject?): RemoteViews {
    v.setViewVisibility(R.id.w_body, View.GONE)
    v.setViewVisibility(R.id.w_empty, View.VISIBLE)
    // Days were saved but none of them is left: the times ran out, which is not the same as no city chosen.
    val label = if ((d?.optJSONArray("days")?.length() ?: 0) > 0) "stale" else "open"
    d?.optJSONObject("labels")?.optString(label)?.takeIf { it.isNotEmpty() }?.let { v.setTextViewText(R.id.w_empty, it) }
    return v
  }

  /** Previous and next prayer around now, and how far between them (0–1). */
  private class Around(val prev: P?, val next: P, val progress: Float)

  private fun around(all: List<P>, now: Long): Around? {
    val next = all.firstOrNull { it.atMs > now } ?: return null
    // Before the first saved prayer (after midnight) the last one was yesterday's Isha: about today's Isha − 24 h.
    val prev = all.lastOrNull { it.atMs <= now }
      ?: all.lastOrNull { it.date == next.date }?.let { P(it.key, it.prayer, it.date, it.name, null, Long.MAX_VALUE, it.atMs - 86_400_000L, it.endMs - 86_400_000L, it.time, "", false, false, false) }
    val span = if (prev != null) next.atMs - prev.atMs else 0L
    val progress = if (span > 0) ((now - prev!!.atMs).toFloat() / span).coerceIn(0f, 1f) else 0f
    return Around(prev, next, progress)
  }

  private val REGULAR = R.font.plex_regular
  private val SEMI = R.font.plex_semibold
  private val BOLD = R.font.plex_bold

  /** English is set a little smaller (D139): the font's Latin letters sit taller and English words run longer. */
  private fun scale(d: JSONObject?) = if (rtl(d)) 1f else EN_SCALE

  /** A word in IBM Plex at `sp` (the §44 mockup size), also told to the screen reader. */
  private fun word(c: Context, v: RemoteViews, d: JSONObject?, id: Int, text: String, sp: Float, font: Int = REGULAR, shadow: Boolean = false) {
    v.setImageViewBitmap(id, WidgetArt.words(c, text, sp * scale(d), font, shadow))
    v.setContentDescription(id, text)
  }

  /** «بعد» and the running countdown (no «غدًا» — the countdown says when, D139). */
  private fun countdown(c: Context, v: RemoteViews, d: JSONObject, a: Around, now: Long, labelSp: Float, cdSp: Float, shadow: Boolean = false) {
    word(c, v, d, R.id.w_after, d.getJSONObject("labels").optString("after"), labelSp, shadow = shadow)
    v.setTextViewTextSize(R.id.w_cd, TypedValue.COMPLEX_UNIT_SP, cdSp * scale(d))
    v.setChronometer(R.id.w_cd, SystemClock.elapsedRealtime() + (a.next.atMs - now), null, true)
    v.setChronometerCountDown(R.id.w_cd, true)
  }

  // ---------- today ----------

  private class Today(val day: JSONObject, val ps: List<P>, val states: List<String>)

  private fun todayOf(c: Context, d: JSONObject?, now: Long): Today? {
    d ?: return null
    val arr = d.optJSONArray("days") ?: return null
    val day = (0 until arr.length()).map { arr.getJSONObject(it) }.firstOrNull { it.getString("date") == today() } ?: return null
    val ps = prayers(d).filter { it.date == day.getString("date") }.take(5)
    if (ps.size < 5) return null
    return Today(day, ps, ps.map { stateOf(c, it, now) })
  }

  /** «١ من ٤» (✓ when met): the day's goal, small, in the corner (one-row widgets have no header). */
  private fun header(c: Context, v: RemoteViews, d: JSONObject, t: Today) {
    var done = 0
    var total = 0
    t.ps.forEachIndexed { i, p ->
      if (!p.awake) return@forEachIndexed
      total++
      val s = t.states[i]
      if (s == "done" || (s == "rev" && p.revCounts)) done++
    }
    if (total > 0) {
      val line = d.getJSONObject("labels").optString("target").replace("%DONE%", "$done").replace("%TOTAL%", "$total")
      word(c, v, d, R.id.w_target, digits(d, line) + if (done == total) " ✓" else "", 10.5f)
      v.setViewVisibility(R.id.w_target, View.VISIBLE)
    } else {
      v.setViewVisibility(R.id.w_target, View.GONE)
    }
  }

  /** The highlighted prayer: the open one, else the next one today. */
  private fun hot(states: List<String>) = states.indexOf("now").takeIf { it >= 0 } ?: states.indexOf("up")

  /** The five leaves of the emblem: prayed = on, the open (else next) one = now, missed, or not yet. */
  private fun leaves(t: Today?): List<String> {
    t ?: return List(5) { "up" }
    val h = hot(t.states)
    return t.states.mapIndexed { i, s ->
      when {
        s == "done" || s == "rev" -> "on"
        i == h -> "now"
        s == "qada" -> "qada"
        else -> "up"
      }
    }
  }

  /** «بقيت ٣ صلوات»: today's prayers still open or coming. */
  private fun leftLine(d: JSONObject, t: Today?): String {
    t ?: return ""
    val n = t.states.count { it == "up" || it == "now" }
    return d.getJSONObject("labels").optJSONArray("left")?.optString(n).orEmpty()
  }

  private fun join(vararg parts: String) = parts.filter { it.isNotEmpty() }.joinToString(" · ")

  private fun color(c: Context, id: Int) = c.getColor(id)

  // ---------- «الفانوس» (4×1) ----------

  private fun lantern(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    if (onLockScreen(o)) return lockLine(c, d, now)
    val v = base(c, R.layout.widget_lantern, d)
    val a = d?.let { around(prayers(it), now) } ?: return empty(v, d)
    val t = todayOf(c, d, now)
    word(c, v, d, R.id.w_name, a.next.name, 22f, BOLD)
    word(c, v, d, R.id.w_time, join(a.next.time, leftLine(d, t)), 11.5f)
    countdown(c, v, d, a, now, 11f, 20f)
    v.setImageViewBitmap(R.id.w_art, WidgetArt.emblem(c, 62f, leaves(t), magic = false))
    return v
  }

  // ---------- «شجرة اليوم» (4×2) ----------

  private val LABEL = intArrayOf(R.id.l0, R.id.l1, R.id.l2, R.id.l3, R.id.l4)

  private fun dayTree(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    val v = base(c, R.layout.widget_daytree, d)
    val a = d?.let { around(prayers(it), now) } ?: return empty(v, d)
    val t = todayOf(c, d, now) ?: return empty(v, d)
    val tall = sizeDp(o, 320f, 140f).second >= 110f
    word(c, v, d, R.id.w_header, t.day.optString("header"), 10.5f)
    word(c, v, d, R.id.w_name, a.next.name, if (tall) 30f else 18f, BOLD)
    word(c, v, d, R.id.w_time, a.next.time, 13.5f)
    countdown(c, v, d, a, now, 11.5f, 18f)
    header(c, v, d, t)
    val states = leaves(t)
    t.ps.forEachIndexed { i, p ->
      word(c, v, d, LABEL[i], nameOf(p, t.states[i], now), 9.5f, if (states[i] == "now") BOLD else REGULAR)
      v.setInt(LABEL[i], "setColorFilter", color(c, when (states[i]) { "on" -> R.color.wt_leaf; "now" -> R.color.wt_gold; else -> R.color.wt_faint }))
    }
    // On one row only the name, the countdown and the emblem stay.
    for (id in intArrayOf(R.id.w_header, R.id.w_time, R.id.w_labels)) v.setViewVisibility(id, if (tall) View.VISIBLE else View.GONE)
    if (!tall) v.setViewVisibility(R.id.w_target, View.GONE)
    v.setImageViewBitmap(R.id.w_art, WidgetArt.emblem(c, 147f, states, magic = true))
    return v
  }

  // ---------- «شجرتي» (2×2, 1×1, 2×1) and the lock screen ----------

  private fun onLockScreen(o: Bundle?) =
    o?.getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY, -1) == AppWidgetProviderInfo.WIDGET_CATEGORY_KEYGUARD

  private fun myTree(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    if (onLockScreen(o)) return lockTree(c, d, now)
    val (w, h) = sizeDp(o, 150f, 150f)
    val tiny = w < 110f && h < 110f
    val wide = !tiny && h < 110f
    val v = base(c, if (tiny) R.layout.widget_mytree_tiny else if (wide) R.layout.widget_mytree_wide else R.layout.widget_mytree, d)
    val a = d?.let { around(prayers(it), now) } ?: return empty(v, d)
    val states = leaves(todayOf(c, d, now))
    if (tiny) {
      v.setImageViewBitmap(R.id.w_art, WidgetArt.emblem(c, 57f, states, magic = true))
      return v
    }
    word(c, v, d, R.id.w_name, a.next.name, 17.5f, BOLD)
    if (!wide) word(c, v, d, R.id.w_time, a.next.time, 11f)
    countdown(c, v, d, a, now, 11f, if (wide) 12f else 17.5f)
    // The mockup's emblem fills 53% of the width and 61% of the height of the square.
    val big = minOf(w * 0.53f, h * 0.61f * 68f / 78f).coerceIn(70f, 130f)
    v.setImageViewBitmap(R.id.w_art, WidgetArt.emblem(c, if (wide) 53f else big, states, magic = !wide))
    return v
  }

  /** Under the clock, one line: the next prayer, its time and how long until it. */
  private fun lockLine(c: Context, d: JSONObject?, now: Long): RemoteViews {
    val v = base(c, R.layout.widget_lock_line, d)
    val a = d?.let { around(prayers(it), now) } ?: return empty(v, d)
    word(c, v, d, R.id.w_name, join(a.next.name, a.next.time), 17f, BOLD)
    word(c, v, d, R.id.w_time, untilText(d, a.next.atMs - now), 13f)
    return v
  }

  /** Under the clock, beside the line: the tree in one colour, a full leaf for each prayer prayed today. */
  private fun lockTree(c: Context, d: JSONObject?, now: Long): RemoteViews {
    val v = base(c, R.layout.widget_lock_tree, d)
    d?.let { around(prayers(it), now) } ?: return empty(v, d)
    val t = todayOf(c, d, now)
    v.setImageViewBitmap(R.id.w_art, WidgetArt.mono(c, 56f, leaves(t).count { it == "on" }))
    v.setContentDescription(R.id.w_art, leftLine(d!!, t))
    return v
  }

  /** «بعد ١٨ دقيقة» in the last hour, before that «more than N hours» (`untilText` in widgetData.ts). */
  private fun untilText(d: JSONObject, msLeft: Long): String {
    val mins = ((msLeft + 59_999) / 60_000).coerceAtLeast(1)
    val forms = d.getJSONObject("labels").optJSONObject("until")?.optJSONArray(if (mins <= 60) "min" else "over") ?: return ""
    val n = if (mins <= 60) mins else (mins - 1) / 60
    val form = if (n == 1L) 0 else if (n == 2L) 1 else if (n % 100 in 3..10) 2 else 3
    return forms.optString(form).replace("%N%", digits(d, "$n"))
  }

  // ---------- «أقواس اليوم» (4×2) ----------

  private val ARCH = intArrayOf(R.id.a0, R.id.a1, R.id.a2, R.id.a3, R.id.a4)
  private val A_MARK = intArrayOf(R.id.a0_mark, R.id.a1_mark, R.id.a2_mark, R.id.a3_mark, R.id.a4_mark)
  private val A_NAME = intArrayOf(R.id.a0_name, R.id.a1_name, R.id.a2_name, R.id.a3_name, R.id.a4_name)
  private val A_TIME = intArrayOf(R.id.a0_time, R.id.a1_time, R.id.a2_time, R.id.a3_time, R.id.a4_time)
  private val SKY = intArrayOf(R.drawable.widget_arch0, R.drawable.widget_arch1, R.drawable.widget_arch2, R.drawable.widget_arch3, R.drawable.widget_arch4)
  private val SKY_DIM = intArrayOf(R.drawable.widget_arch0_dim, R.drawable.widget_arch1_dim, R.drawable.widget_arch2_dim, R.drawable.widget_arch3_dim, R.drawable.widget_arch4_dim)
  private val SKY_CUR = intArrayOf(R.drawable.widget_arch0_cur, R.drawable.widget_arch1_cur, R.drawable.widget_arch2_cur, R.drawable.widget_arch3_cur, R.drawable.widget_arch4_cur)

  private fun arches(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    val v = base(c, R.layout.widget_arches, d)
    val t = todayOf(c, d, now) ?: return empty(v, d)
    val tall = sizeDp(o, 320f, 140f).second >= 110f
    val states = leaves(t)
    header(c, v, d!!, t)
    word(c, v, d, R.id.w_header, t.day.optString("header"), 10.5f)
    v.setViewVisibility(R.id.w_head, if (tall) View.VISIBLE else View.GONE)
    if (tall) v.setImageViewBitmap(R.id.w_mark, WidgetArt.emblem(c, 23f, states, magic = false))
    t.ps.forEachIndexed { i, p ->
      val s = states[i]
      v.setInt(ARCH[i], "setBackgroundResource", if (s == "now") SKY_CUR[i] else if (s == "up") SKY_DIM[i] else SKY[i])
      v.setViewVisibility(A_MARK[i], if (tall) View.VISIBLE else View.GONE)
      if (tall) v.setImageViewBitmap(A_MARK[i], WidgetArt.mark(c, s))
      word(c, v, d, A_NAME[i], nameOf(p, t.states[i], now), 12.5f, BOLD, shadow = true)
      word(c, v, d, A_TIME[i], p.time, 10.5f, shadow = true)
    }
    return v
  }

  // ---------- «غصن اليوم» (4×2) ----------

  private val B_NAME = intArrayOf(R.id.b0_name, R.id.b1_name, R.id.b2_name, R.id.b3_name, R.id.b4_name)
  private val B_TIME = intArrayOf(R.id.b0_time, R.id.b1_time, R.id.b2_time, R.id.b3_time, R.id.b4_time)

  private fun branch(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    val v = base(c, R.layout.widget_branch, d)
    val t = todayOf(c, d, now) ?: return empty(v, d)
    val (w, h) = sizeDp(o, 320f, 140f)
    val tall = h >= 110f
    header(c, v, d!!, t)
    word(c, v, d, R.id.w_header, t.day.optString("header"), 10.5f)
    val a = around(prayers(d), now)
    if (a != null) {
      word(c, v, d, R.id.w_name, a.next.name, 12f, SEMI)
      countdown(c, v, d, a, now, 11f, 15f)
    }
    v.setViewVisibility(R.id.w_head, if (tall) View.VISIBLE else View.GONE)
    v.setViewVisibility(R.id.w_foot, if (tall && a != null) View.VISIBLE else View.GONE)
    val hi = hot(t.states)
    t.ps.forEachIndexed { i, p ->
      word(c, v, d, B_NAME[i], nameOf(p, t.states[i], now), 11.5f, SEMI)
      word(c, v, d, B_TIME[i], p.time, 10f)
      v.setViewVisibility(B_TIME[i], if (tall) View.VISIBLE else View.GONE)
      v.setInt(B_NAME[i], "setColorFilter", color(c, if (i == hi) R.color.wt_gold else R.color.wt_ink))
    }
    // The mockup's branch is drawn for a 167 dp high widget; a taller one gets a larger branch, not an empty gap.
    val k = if (tall) ((h - 24f) / 143f).coerceIn(0.85f, 1.5f) else 0.5f
    v.setImageViewBitmap(R.id.w_art, WidgetArt.branch(c, (w - 24f).coerceAtLeast(120f), leaves(t), rtl(d), k))
    return v
  }

  // ---------- «سماء اليوم» (4×1) ----------

  private fun skyNow(c: Context, d: JSONObject?, now: Long, o: Bundle?): RemoteViews {
    if (onLockScreen(o)) return lockLine(c, d, now)
    val v = base(c, R.layout.widget_skynow, d)
    val a = d?.let { around(prayers(it), now) } ?: return empty(v, d)
    val (w, h) = sizeDp(o, 320f, 100f)
    val phase = a.prev?.prayer ?: "night"
    val bright = WidgetArt.brightSky(phase)
    val shadow = !bright
    word(c, v, d, R.id.w_name, a.next.name, 24f, BOLD, shadow)
    word(c, v, d, R.id.w_time, a.next.time, 12f, shadow = shadow)
    v.setViewVisibility(R.id.w_time, if (h >= 76f) View.VISIBLE else View.GONE)
    countdown(c, v, d, a, now, 11.5f, 21f, shadow)
    // The mockup's brown on the bright skies, white on the others.
    val ink = if (bright) 0xFF3A2412.toInt() else 0xFFFFFFFF.toInt()
    for (id in intArrayOf(R.id.w_name, R.id.w_time, R.id.w_after)) v.setInt(id, "setColorFilter", ink)
    v.setTextColor(R.id.w_cd, if (bright) ink else 0xFFFFE7A8.toInt())
    v.setImageViewBitmap(R.id.w_art, WidgetArt.skyNow(c, w, h, phase, a.progress, leaves(todayOf(c, d, now)), rtl(d)))
    return v
  }

  // ---------- the one alarm ----------

  /**
   * When the lock screen words change next: each minute in the last hour, each whole hour before it. The alarm
   * does not wake the phone, so a sleeping phone redraws as soon as its screen comes on.
   */
  private fun nextWords(all: List<P>, now: Long): Long? {
    val next = all.firstOrNull { it.atMs > now + 1000 } ?: return null
    val left = next.atMs - now - 1001
    val step = if (left < 3_600_000) 60_000L else 3_600_000L
    return next.atMs - (left / step) * step
  }

  private fun tickIntent(c: Context) = PendingIntent.getBroadcast(
    c, TICK, Intent(c, WidgetTick::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun scheduleTick(c: Context, d: JSONObject?, now: Long, any: Boolean, locked: Boolean) {
    val am = c.getSystemService(AlarmManager::class.java)
    if (!any) {
      am.cancel(tickIntent(c))
      return
    }
    val midnight = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_YEAR, 1); set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 5); set(Calendar.MILLISECOND, 0)
    }.timeInMillis
    val words = if (locked) d?.let { nextWords(prayers(it), now) } else null
    val boundary = (d?.let { prayers(it) }.orEmpty().flatMap { listOf(it.atMs, it.endMs, it.altFromMs) } + midnight + listOfNotNull(words))
      .filter { it > now + 1000 }
      .minOrNull() ?: midnight
    // The sun, the lantern and the «now» light move: redraw at least every 15 min (inexact is fine).
    val at = minOf(boundary, now + ART_EVERY_MS)
    val pi = tickIntent(c)
    if (at == boundary && Scheduler.canExact(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC, at, pi) else am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi)
  }
}

/** Every widget redraws the same way: on placement, on resize and when the last one is removed. */
abstract class TreeWidget : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = Widgets.updateAll(c)
  override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) = Widgets.updateAll(c)
  override fun onDisabled(c: Context) = Widgets.updateAll(c)
}

/** «الفانوس». */
class LanternWidget : TreeWidget()
/** «شجرة اليوم» (the class keeps its first name so a placed widget upgrades; the same for the three below). */
class NextPrayerWidget : TreeWidget()
/** «شجرتي». */
class MyTreeWidget : TreeWidget()
/** «أقواس اليوم». */
class DaySkyWidget : TreeWidget()
/** «غصن اليوم». */
class DayWidget : TreeWidget()
/** «سماء اليوم». */
class DayLineWidget : TreeWidget()

/** The redraw alarm: redraw every widget and set the next one. */
class WidgetTick : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) = Widgets.updateAll(c)
}
