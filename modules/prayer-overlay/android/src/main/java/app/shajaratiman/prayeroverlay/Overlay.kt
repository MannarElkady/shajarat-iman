package app.shajaratiman.prayeroverlay

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.animation.ValueAnimator
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.content.res.ResourcesCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * The prayer card over any app (F10), laid out from the D mockups (D-Overlay, D-FollowUp,
 * D-IshaDone). It never blocks the phone: the dim layer lets every touch through, the card is
 * not focusable (back goes to the app below), and «سأصلي الآن» always closes it (no ✕, D104).
 */
@SuppressLint("StaticFieldLeak")
object Overlay {
  private var scrim: View? = null
  private var card: View? = null
  private var current: Entry? = null
  private val main = Handler(Looper.getMainLooper())
  private var closeTask: Runnable? = null
  private var undoTask: Runnable? = null
  private var expiryTask: Runnable? = null
  private val rings = mutableListOf<ValueAnimator>()
  /** Top padding under the branch: its lowest leaves end above the eyebrow line. */
  private const val BRANCH_TOP = 68

  fun isShowing() = card != null

  /** A prayer card is up (the gentle cards do not count: a prayer card may replace them, never the other way round). */
  fun isPrayerShowing() = card != null && current?.kind !in GENTLE

  /** Cards that never record a prayer and give way to a prayer card (D172 adds «أيام العذر» and «حديث اليوم»). */
  val GENTLE = setOf("azkar", "excused", "hadith")

  private var whisperView: View? = null
  private var whisperTask: Runnable? = null

  fun show(c: Context, e: Entry, playing: Boolean = false) {
    if (!Settings.canDrawOverlays(c)) return
    main.post {
      removeNow(c) // never stack: only the most recent prayer card is shown
      removeWhisper(c) // the tasbeeh line never sits over a prayer card
      Theme.apply(c, e.s.optString("theme"))
      val wm = c.getSystemService(WindowManager::class.java)
      val ui = Ui(c, e.rtl)
      // 1) Dim layer: not touchable, alpha ≤ 0.8 so Android lets touches pass through (Android 12+).
      val dim = View(c).apply { background = ui.scrimDrawable() }
      wm.addView(dim, scrimParams())
      scrim = dim
      // 2) The card.
      val root = FrameLayout(c)
      root.setPadding(ui.dp(12), 0, ui.dp(12), ui.dp(26) + navBar(c))
      root.addView(buildCard(c, ui, e, playing), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      wm.addView(root, cardParams(c))
      card = root
      current = e
      // Locking or unlocking never closes the card; the end of the prayer's time does.
      val left = e.windowEndMs - System.currentTimeMillis()
      if (left > 0) {
        val expire = Runnable { removeNow(c) }
        expiryTask = expire
        main.postDelayed(expire, left)
      }
    }
  }

  /** «سأصلي الآن»: the card closes and the adhan stops too (owner, D104). */
  private fun later(c: Context) {
    AdhanPlaybackService.listener = null
    AdhanPlaybackService.stop(c)
    dismiss(c)
  }

  /** The branch box: 118 dp tall so the drawing is whole, fading softly into the card at its bottom (D104). */
  private fun branchBox(c: Context, ui: Ui, kind: Int = 0): FrameLayout {
    val box = FrameLayout(c)
    box.tag = "branch"
    // The branch dissolves into the card body (D148): the art itself fades out (alpha mask), so there is no cut edge
    // and no colour seam, whatever the card's colour is.
    box.addView(ArtView(c, 366f, 118f, Arts.branch(kind), fadeFrom = 0.62f), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(118)))
    return box
  }

  /** The card's branch on top of any card (owner, D104): the same art, with room so it never covers the title. */
  private fun branched(c: Context, ui: Ui, col: LinearLayout, bg: android.graphics.drawable.Drawable, kind: Int = 0): FrameLayout {
    val frame = FrameLayout(c).apply { background = bg; clipToOutline = true }
    frame.addView(branchBox(c, ui, kind), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(118)))
    col.background = null
    col.setPadding(ui.dp(18), ui.dp(BRANCH_TOP), ui.dp(18), ui.dp(18))
    frame.addView(col)
    return frame
  }

  /** Close the card if it is the one for this prayer (answered elsewhere). */
  fun dismissFor(c: Context, key: String) {
    main.post { if (current?.key == key) removeNow(c) }
  }

  /** Close the card (safe from any thread). */
  fun dismiss(c: Context) {
    if (Looper.myLooper() == Looper.getMainLooper()) removeNow(c) else main.post { removeNow(c) }
  }

  private fun removeNow(c: Context) {
    closeTask?.let { main.removeCallbacks(it) }
    closeTask = null
    undoTask?.let { main.removeCallbacks(it) }
    undoTask = null
    expiryTask?.let { main.removeCallbacks(it) }
    expiryTask = null
    AdhanPlaybackService.listener = null
    rings.forEach { it.cancel() }
    rings.clear()
    val wm = c.getSystemService(WindowManager::class.java)
    card?.let { runCatching { wm.removeView(it) } }
    scrim?.let { runCatching { wm.removeView(it) } }
    card = null
    scrim = null
    current = null
  }

  private fun scrimParams() = WindowManager.LayoutParams(
    WindowManager.LayoutParams.MATCH_PARENT,
    WindowManager.LayoutParams.MATCH_PARENT,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
    PixelFormat.TRANSLUCENT,
  ).apply { alpha = 0.8f }

  /** On a tablet the card stays 560 dp wide, centred at the bottom (M6). */
  private fun cardWidth(c: Context): Int {
    val max = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 584f, c.resources.displayMetrics).toInt() // 560 + the 12 dp side padding
    return if (c.resources.displayMetrics.widthPixels > max) max else WindowManager.LayoutParams.MATCH_PARENT
  }

  private fun cardParams(c: Context) = WindowManager.LayoutParams(
    cardWidth(c),
    WindowManager.LayoutParams.WRAP_CONTENT,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
    PixelFormat.TRANSLUCENT,
  ).apply { gravity = Gravity.BOTTOM }

  private fun navBar(c: Context): Int {
    val id = c.resources.getIdentifier("navigation_bar_height", "dimen", "android")
    return if (id > 0) c.resources.getDimensionPixelSize(id) else 0
  }

  // ---------------------------------------------------------------- cards

  private fun buildCard(c: Context, ui: Ui, e: Entry, playing: Boolean): View = when (e.kind) {
    "followup" -> followUpCard(c, ui, e)
    "anchor", "nafl" -> anchorCard(c, ui, e)
    "azkar" -> azkarCard(c, ui, e)
    "excused" -> excusedCard(c, ui, e)
    "hadith" -> hadithCard(c, ui, e)
    else -> if (e.kind == "adhan" && e.isComeback(c)) comebackCard(c, ui, e, playing) else adhanCard(c, ui, e, playing)
  }

  /** The make-up reminder strip (D-QadaClock): «فاتتك العصر · اقضِها في التطبيق» + «افتح القضاء». It only reminds. */
  private fun makeUpStrip(c: Context, ui: Ui, e: Entry): View? {
    val line = e.makeUpLine(c, true) ?: return null
    val row = ui.row(gap = 10).apply {
      background = ui.box(16, "#C7A86A", 0.08f, "#C7A86A", 0.42f)
      setPadding(ui.dp(12), ui.dp(6), ui.dp(8), ui.dp(6))
      minimumHeight = ui.dp(48)
      gravity = Gravity.CENTER_VERTICAL
    }
    row.addView(ui.text(line, 14f, "#EADBB6", lineHeight = 1.4f), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val go = TextView(c).apply {
      text = e.str("makeUpOpen")
      setTextColor(rgba("#F0CF85"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, ui.fsp(13f))
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      setPadding(ui.dp(14), 0, ui.dp(14), 0)
      background = ui.box(17, "#000000", 0f, "#F0CF85", 0.6f)
      setOnClickListener {
        c.startActivity(Fallback.makeUpIntent(c))
        dismiss(c)
      }
    }
    row.addView(go, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ui.dp(34)))
    return row
  }

  /** D-Comeback: the next adhan after a missed one. Gold-lit, with the verse from Hud 114. */
  private fun comebackCard(c: Context, ui: Ui, e: Entry, playing: Boolean): View {
    val col = ui.column(gap = 14).apply {
      background = ui.comebackDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    val header = ui.row(gap = 12)
    header.addView(ui.medallion(Arts.comeback(), 54f), LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("comebackEyebrow"), 13f, "#F0CF85"))
    titles.addView(ui.text(e.str("comebackTitle"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    // No ✕ (owner, D104): «إيقاف» while the adhan plays, then nothing; the answers close the card.
    val stop = ui.stopButton(e.str("stop")) { AdhanPlaybackService.stop(c) }
    if (playing) header.addView(stop)
    col.addView(header)
    if (playing) {
      AdhanPlaybackService.listener = { isPlaying, _ ->
        if (!isPlaying) main.post { header.removeView(stop) }
      }
    }
    col.addView(ui.text(e.str("comebackBody"), 16f, "#DCE3DE", lineHeight = 1.7f))
    wudu(c, ui, e)?.let { col.addView(it) }
    val buttons = ui.row(gap = 10)
    buttons.addView(
      ui.goldButton(e.str("prayed"), 56) {
        AdhanPlaybackService.listener = null
        AdhanPlaybackService.stop(c)
        answered(c, e, e.prayedStatus, col, ui)
      },
      LinearLayout.LayoutParams(0, ui.dp(56), 1.2f),
    )
    buttons.addView(ui.glassButton(e.str("later"), 56) { later(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    col.addView(ui.text(e.str("comebackFooter"), 13f, "#C3CEC8", lineHeight = 1.7f).apply { gravity = Gravity.CENTER; textAlignment = View.TEXT_ALIGNMENT_CENTER })
    makeUpStrip(c, ui, e)?.let { col.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }
    return branched(c, ui, col, ui.comebackDrawable(), kind = 1)
  }

  /** D-Sunnah: «والسنة الراتبة؟ ✓» under the answered card, only for unlocked sunnah. */
  private fun sunnahChip(c: Context, ui: Ui, e: Entry, o: JSONObject, ticked: MutableList<String>): View {
    val key = o.getString("key")
    val row = ui.row(gap = 12).apply {
      background = ui.box(20, "#9BE3B8", 0.08f, "#9BE3B8", 0.4f)
      setPadding(ui.dp(14), ui.dp(14), ui.dp(14), ui.dp(14))
    }
    row.addView(ArtView(c, 40f, 40f, Arts.sunnahSprig()), LinearLayout.LayoutParams(ui.dp(40), ui.dp(40)))
    val texts = ui.column(gap = 0)
    texts.addView(ui.text(o.getString("title"), 16f, "#F6F3EA", bold = true))
    val line = ui.text(o.getString("line"), 13f, "#C3CEC8")
    texts.addView(line)
    row.addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val button = ui.sunnahButton(e.str("sunnahA11y"))
    button.setOnClickListener {
      if (key !in ticked) {
        ticked.add(key)
        Answers.sunnah(c, e, key)
        line.text = e.str("sunnahDone")
        button.alpha = 0.45f
        button.isEnabled = false
      }
    }
    row.addView(button, LinearLayout.LayoutParams(ui.dp(56), ui.dp(46)))
    return row
  }

  /** D-Overlay: the adhan card (and the re-ask card, with its own eyebrow). */
  private fun adhanCard(c: Context, ui: Ui, e: Entry, playing: Boolean): View {
    val frame = FrameLayout(c).apply { background = ui.cardDrawable(); clipToOutline = true }
    val branch = branchBox(c, ui)
    frame.addView(branch, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(118)))
    val col = ui.column(gap = 12).apply { setPadding(ui.dp(18), ui.dp(BRANCH_TOP), ui.dp(18), ui.dp(14)) }
    frame.addView(col)

    // Header: glowing speaker · eyebrow + title · ✕
    val header = ui.row(gap = 12)
    val icon = FrameLayout(c).apply { clipChildren = false }
    if (playing) {
      // Two gold rings pulsing out of the icon while the adhan plays (D-Overlay .d-ring).
      repeat(2) { n ->
        val ring = View(c).apply { background = ui.box(22, "#000000", 0f, "#F0CF85", 0.7f) }
        icon.addView(ring, FrameLayout.LayoutParams(ui.dp(48), ui.dp(48)))
        rings += ValueAnimator.ofFloat(0f, 1f).apply {
          duration = 2200
          startDelay = n * 1100L
          repeatCount = ValueAnimator.INFINITE
          addUpdateListener {
            val f = it.animatedValue as Float
            ring.scaleX = 1f + 0.9f * f
            ring.scaleY = 1f + 0.9f * f
            ring.alpha = 0.55f * (1f - f)
          }
          start()
        }
      }
    }
    val disc = FrameLayout(c).apply { background = ui.iconCircle() }
    disc.addView(ArtView(c, 24f, 24f, Arts.speaker(rgba("#F0CF85"))), FrameLayout.LayoutParams(ui.dp(22), ui.dp(22), Gravity.CENTER))
    icon.addView(disc, FrameLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    header.addView(icon, LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("eyebrow"), 13f, "#F0CF85"))
    titles.addView(ui.text(e.str("title"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    // While the adhan plays the header ends with «إيقاف» (D-Overlay); no ✕ (owner, D104).
    val stop = ui.stopButton(e.str("stop")) { AdhanPlaybackService.stop(c) }
    if (playing) header.addView(stop)
    col.addView(header)

    // The 4 px gold progress of the adhan.
    val track = FrameLayout(c).apply { background = ui.box(2, "#FFFFFF", 0.08f, "#FFFFFF", 0f) }
    val fill = View(c).apply {
      background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(rgba("#D9A94E"), rgba("#F7DFA0"))).apply { cornerRadius = ui.dp(2).toFloat() }
      scaleX = 0f
      // It grows from the reading start: the right edge in Arabic (D-Overlay).
      addOnLayoutChangeListener { v, l, _, r, _, _, _, _, _ -> v.pivotX = if (ui.rtl) (r - l).toFloat() else 0f }
    }
    track.addView(fill, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(4)))
    if (playing) col.addView(track, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(4)))

    if (e.str("anchor").isNotEmpty()) col.addView(ui.text(e.str("anchor"), 14f, "#C3CEC8", lineHeight = 1.6f))
    // «ردّد مع المؤذن» (Muslim 384) while the adhan plays.
    val repeatLine = ui.text(e.str("repeatLine"), 17f, "#F6F3EA", lineHeight = 1.7f)
    if (playing) col.addView(repeatLine)

    // The dua after the adhan (Bukhari 614): on the adhan card only, not on the re-asks (owner, D104).
    if (e.kind == "adhan" && e.str("duaText").isNotEmpty()) {
      val box = ui.column(gap = 6).apply {
        background = ui.box(18, "#E2BD6B", 0.07f, "#E2BD6B", 0.22f)
        setPadding(ui.dp(14), ui.dp(10), ui.dp(14), ui.dp(10))
      }
      val label = ui.text(e.str(if (playing) "duaLabelPlaying" else "duaLabel"), 13f, "#D9C28C")
      box.addView(label)
      if (playing) {
        AdhanPlaybackService.listener = { isPlaying, progress ->
          main.post {
            if (isPlaying) {
              fill.scaleX = progress.coerceIn(0f, 1f)
            } else {
              // The adhan ended (or was stopped): the dua after the adhan takes over.
              rings.forEach { it.cancel() }
              icon.removeViews(0, (icon.childCount - 1).coerceAtLeast(0))
              col.removeView(track)
              col.removeView(repeatLine)
              label.text = e.str("duaLabel")
              header.removeView(stop)
            }
          }
        }
      }
      box.addView(ui.text(e.str("duaText"), 17f, "#F2EEE3", lineHeight = 1.85f))
      box.addView(ui.text(e.str("duaSource"), 12f, "#B3BFB8"))
      col.addView(box)
    }

    // The rotating in-prayer dua, collapsed (tap to open).
    if (e.str("prayerDuaText").isNotEmpty()) col.addView(prayerDua(c, ui, e))
    // «دعاء الوضوء»: a second accordion, the same as the one above.
    wudu(c, ui, e)?.let { col.addView(it) }

    // The plain adhan card: «سأصلي الآن» (stops the adhan, closes, records nothing; the re-ask asks «صليت؟» later) and
    // «سأصلي لاحقًا». The re-asks keep «✓ صليت» / «سأصلي الآن» (D151).
    val plain = e.kind == "adhan"
    val buttons = ui.row(gap = 10)
    buttons.addView(
      ui.goldButton(if (plain) e.str("prayNow") else e.str("prayed"), 56, check = !plain) {
        AdhanPlaybackService.listener = null
        AdhanPlaybackService.stop(c) // it also stops the adhan (F12)
        if (plain) dismiss(c) else answered(c, e, e.prayedStatus, col, ui)
      },
      LinearLayout.LayoutParams(0, ui.dp(56), 1.2f),
    )
    buttons.addView(ui.glassButton(if (plain) e.str("laterAdhan") else e.str("later"), 56) { later(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    makeUpStrip(c, ui, e)?.let { col.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }
    return frame
  }

  /** D-FollowUp: «هل صليت العصر؟» with prayed / later / make up later. */
  private fun followUpCard(c: Context, ui: Ui, e: Entry): View {
    val col = ui.column(gap = 14).apply {
      background = ui.cardDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    val header = ui.row(gap = 12)
    header.addView(ui.medallion(Arts.sprout(), 48f), LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("subtitle"), 13f, "#F0CF85"))
    titles.addView(ui.text(e.str("title"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    col.addView(header)
    if (e.str("anchor").isNotEmpty()) col.addView(ui.text(e.str("anchor"), 14f, "#B3BFB8", lineHeight = 1.7f))
    wudu(c, ui, e)?.let { col.addView(it) }
    // One row like every card; «سأقضيها لاحقًا» is a small gold link under it (D148).
    val buttons = ui.row(gap = 10)
    buttons.addView(ui.goldButton(e.str("prayed"), 56) { answered(c, e, e.prayedStatus, col, ui) }, LinearLayout.LayoutParams(0, ui.dp(56), 1.2f))
    buttons.addView(ui.glassButton(e.str("later"), 56) { later(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    col.addView(ui.link(e.str("qada") + if (ui.rtl) "  ←" else "  →") { answered(c, e, "qada_pending", col, ui) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(40)))
    return branched(c, ui, col, ui.cardDrawable())
  }

  /** D-AnchorTime: «موعدك مع العشاء» at the time the user planned (F10 anchor-time card). */
  private fun anchorCard(c: Context, ui: Ui, e: Entry): View {
    val col = ui.column(gap = 14).apply {
      background = ui.cardDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    val header = ui.row(gap = 12)
    val icon = FrameLayout(c).apply { background = ui.iconCircle() }
    icon.addView(ArtView(c, 24f, 24f, Arts.clock(rgba("#F0CF85"))), FrameLayout.LayoutParams(ui.dp(24), ui.dp(24), Gravity.CENTER))
    header.addView(icon, LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("eyebrow"), 13f, "#F0CF85"))
    titles.addView(ui.text(e.str("title"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    col.addView(header)
    // «قلت إنك تصلي العشاء **بعد العشاء (الطعام)**. هذا وقتك.»
    val body = ui.text("", 16f, "#DCE3DE", lineHeight = 1.7f)
    val pre = e.str("bodyPre")
    val cue = e.str("bodyCue")
    val span = android.text.SpannableStringBuilder(pre).append(cue).append(e.str("bodyPost"))
    span.setSpan(android.text.style.ForegroundColorSpan(rgba("#F0CF85")), pre.length, pre.length + cue.length, 0)
    // The cue in Plex Bold, like the mockup's <strong> (a typeface span needs API 28).
    val plexBold = ui.bold
    val boldSpan: Any = if (android.os.Build.VERSION.SDK_INT >= 28 && plexBold != null) android.text.style.TypefaceSpan(plexBold) else android.text.style.StyleSpan(android.graphics.Typeface.BOLD)
    span.setSpan(boldSpan, pre.length, pre.length + cue.length, 0)
    body.text = span
    col.addView(body)
    wudu(c, ui, e)?.let { col.addView(it) }
    val buttons = ui.row(gap = 10)
    buttons.addView(ui.goldButton(e.str("prayed"), 56) { answered(c, e, e.prayedStatus, col, ui) }, LinearLayout.LayoutParams(0, ui.dp(56), 1.2f))
    buttons.addView(ui.glassButton(e.str("later"), 56) { later(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    // «صوت تذكير قصير ٣ ثوانٍ · الأذان يُشغَّل مع البطاقة الأولى فقط» (D-AnchorTime footnote).
    if (e.str("soundNote").isNotEmpty()) {
      col.addView(ui.text(e.str("soundNote"), 12f, "#9AA8A1").apply { gravity = Gravity.CENTER; textAlignment = View.TEXT_ALIGNMENT_CENTER })
    }
    return branched(c, ui, col, ui.cardDrawable())
  }

  /** The morning / evening azkar card (M12, design §٣٨ A): a scrolling list; tap an item to count it (beads), «قرأتها» counts the rest and records the list for the tree, «لاحقًا» closes without recording. */
  private fun azkarCard(c: Context, ui: Ui, e: Entry): View {
    val col = ui.column(gap = 12).apply {
      background = ui.cardDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    val header = ui.row(gap = 12)
    val icon = FrameLayout(c).apply { background = ui.iconCircle() }
    val art = if (e.str("time") == "evening") Arts.moon(rgba("#F0CF85")) else Arts.sun(rgba("#F0CF85"))
    icon.addView(ArtView(c, 24f, 24f, art), FrameLayout.LayoutParams(ui.dp(24), ui.dp(24), Gravity.CENTER))
    header.addView(icon, LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("eyebrow"), 13f, "#F0CF85"))
    titles.addView(ui.text(e.str("title"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    col.addView(header)

    val list = ui.column(gap = 10)
    val items = JSONArray(e.str("items").ifEmpty { "[]" })
    val counts = IntArray(items.length())
    val totals = IntArray(items.length()) { items.getJSONObject(it).optInt("n", 1).coerceAtLeast(1) }
    val beads = arrayOfNulls<BeadsView>(items.length())
    val countLabels = arrayOfNulls<TextView>(items.length())
    var recorded = false
    fun record() {
      if (recorded) return
      recorded = true
      Store.pushAzkar(c, e.date, e.str("time").ifEmpty { "morning" })
    }
    fun count(i: Int, by: Int) {
      counts[i] = (counts[i] + by).coerceAtMost(totals[i])
      beads[i]?.n = counts[i]
      countLabels[i]?.text = "${counts[i]}/${totals[i]}"
      if (counts.indices.all { counts[it] >= totals[it] }) record()
    }
    for (i in 0 until items.length()) {
      val o = items.getJSONObject(i)
      val box = ui.column(gap = 4).apply {
        background = ui.box(14, "#FFFFFF", 0.035f, "#A9B5AE", 0.18f)
        setPadding(ui.dp(12), ui.dp(9), ui.dp(12), ui.dp(9))
        isClickable = true
      }
      val counter = ui.row(gap = 6).apply { gravity = Gravity.CENTER_VERTICAL }
      val label = ui.text("0/${totals[i]}", 12f, "#F0CF85", bold = true)
      countLabels[i] = label
      counter.addView(label)
      val bv = BeadsView(c, totals[i])
      beads[i] = bv
      counter.addView(bv)
      box.addView(counter)
      box.setOnClickListener { if (counts[i] < totals[i]) { it.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY); count(i, 1) } }
      box.setOnLongClickListener { counts[i] = 0; beads[i]?.n = 0; countLabels[i]?.text = "0/${totals[i]}"; true }
      box.addView(ui.text(o.optString("text"), 16f, "#EDEBE3", lineHeight = 1.9f))
      val repeat = o.optString("repeat")
      val meta = android.text.SpannableStringBuilder(repeat).append(" · ").append(o.optString("src"))
      meta.setSpan(android.text.style.ForegroundColorSpan(rgba("#F0CF85")), 0, repeat.length, 0)
      box.addView(ui.text("", 11.5f, "#9AA8A1").apply { text = meta })
      list.addView(box)
    }
    val maxH = (c.resources.displayMetrics.heightPixels * 0.45f).toInt()
    val scroll = object : android.widget.ScrollView(c) {
      override fun onMeasure(w: Int, h: Int) = super.onMeasure(w, MeasureSpec.makeMeasureSpec(maxH, MeasureSpec.AT_MOST))
    }.apply { isVerticalScrollBarEnabled = false; overScrollMode = View.OVER_SCROLL_NEVER; addView(list) }
    val listFrame = FrameLayout(c)
    listFrame.addView(scroll, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    val fade = View(c).apply {
      isClickable = false
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Theme.lc(0x000B1613), Theme.lc(0xF70B1613.toInt())))
    }
    listFrame.addView(fade, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(34), Gravity.BOTTOM))
    col.addView(listFrame)

    val buttons = ui.row(gap = 10)
    buttons.addView(ui.goldButton(e.str("read"), 56, check = false) { record(); dismiss(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1.2f))
    buttons.addView(ui.glassButton(e.str("later"), 56) { dismiss(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    return branched(c, ui, col, ui.cardDrawable())
  }

  /** Opens a link of the app (a card button) and closes the card and its lock-screen notification. */
  private fun openLink(c: Context, e: Entry) {
    runCatching {
      c.startActivity(
        android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(e.str("link")))
          .setPackage(c.packageName)
          .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
    Fallback.cancel(c, e)
    dismiss(c)
  }

  /** The header of the gentle cards: medallion (gold, or rose for «أيام العذر»), eyebrow and title. */
  private fun gentleHeader(c: Context, ui: Ui, e: Entry, art: List<Op>, rose: Boolean): View {
    val header = ui.row(gap = 12)
    val icon = FrameLayout(c).apply {
      background = if (rose) {
        GradientDrawable().apply {
          shape = GradientDrawable.OVAL
          gradientType = GradientDrawable.RADIAL_GRADIENT
          setGradientCenter(0.35f, 0.3f)
          gradientRadius = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 30f, c.resources.displayMetrics)
          colors = if (Theme.light) intArrayOf(0xFFF6E6E0.toInt(), 0xFFEBCFC6.toInt()) else intArrayOf(rgbaRaw("#4A2F30"), rgbaRaw("#24191A"))
          setStroke(ui.dp(1), rgbaRaw("#F4B6A8", 0.6f))
        }
      } else ui.iconCircle()
    }
    icon.addView(ArtView(c, 24f, 24f, art), FrameLayout.LayoutParams(ui.dp(24), ui.dp(24), Gravity.CENTER))
    header.addView(icon, LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str("eyebrow"), 13f, if (rose) "#F4B6A8" else "#F0CF85"))
    titles.addView(ui.text(e.str("title"), 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    return header
  }

  /**
   * «هل انتهت أيام العذر؟» (D172, design §٥٣): silent, once a day. «نعم، انتهت» opens the app's `excused-end` link (it ends the
   * days and re-plans the cards); «ليس بعد» closes it until tomorrow. Nothing is recorded here.
   */
  private fun excusedCard(c: Context, ui: Ui, e: Entry): View {
    val col = ui.column(gap = 12).apply {
      background = ui.cardDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    val rose = if (Theme.light) rgbaRaw("#C9766A") else rgbaRaw("#F4B6A8")
    col.addView(gentleHeader(c, ui, e, Arts.lotus(rose), rose = true))
    col.addView(ui.text(e.str("body"), 15f, "#C3CEC8", lineHeight = 1.7f))
    col.addView(ui.text(e.str("note"), 12f, "#9AA8A1"))
    val buttons = ui.row(gap = 10)
    buttons.addView(ui.goldButton(e.str("yes"), 56, check = false) { openLink(c, e) }, LinearLayout.LayoutParams(0, ui.dp(56), 1.2f))
    buttons.addView(ui.glassButton(e.str("no"), 56) { Fallback.cancel(c, e); dismiss(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    return branched(c, ui, col, ui.cardDrawable())
  }

  /**
   * «حديث اليوم» (D172, design §٥٤): the hadith word for word in a frame that scrolls when it is long, its source line, and
   * «اقرأ الشرح» (its page in the app) / «حسنًا». Silent; nothing is recorded and the tree never changes.
   */
  private fun hadithCard(c: Context, ui: Ui, e: Entry): View {
    val col = ui.column(gap = 12).apply {
      background = ui.cardDrawable()
      setPadding(ui.dp(18), ui.dp(20), ui.dp(18), ui.dp(18))
    }
    col.addView(gentleHeader(c, ui, e, Arts.hadith(rgba("#F0CF85")), rose = false))
    val box = ui.column(gap = 6).apply {
      background = ui.box(14, "#FFFFFF", 0.035f, "#A9B5AE", 0.18f)
      setPadding(ui.dp(12), ui.dp(10), ui.dp(12), ui.dp(10))
    }
    box.addView(ui.text(e.str("text"), 16f, "#EDEBE3", lineHeight = 1.9f))
    box.addView(ui.text(e.str("source"), 11.5f, "#9AA8A1"))
    val maxH = (c.resources.displayMetrics.heightPixels * 0.36f).toInt()
    val scroll = object : android.widget.ScrollView(c) {
      override fun onMeasure(w: Int, h: Int) = super.onMeasure(w, MeasureSpec.makeMeasureSpec(maxH, MeasureSpec.AT_MOST))
    }.apply { isVerticalScrollBarEnabled = false; overScrollMode = View.OVER_SCROLL_NEVER; addView(box) }
    col.addView(scroll)
    col.addView(ui.text(e.str("note"), 12f, "#9AA8A1"))
    val buttons = ui.row(gap = 10)
    buttons.addView(ui.goldButton(e.str("read"), 56, check = false) { openLink(c, e) }, LinearLayout.LayoutParams(0, ui.dp(56), 1.2f))
    buttons.addView(ui.glassButton(e.str("ok"), 56) { Fallback.cancel(c, e); dismiss(c) }, LinearLayout.LayoutParams(0, ui.dp(56), 1f))
    col.addView(buttons)
    return branched(c, ui, col, ui.cardDrawable())
  }

  // ---------------------------------------------------------------- tasbeeh whisper

  /** The tasbeeh whisper (M12): a slim pill under the status bar for the chosen seconds (D136, 10 by default). No sound, never over a prayer card or a locked phone. */
  fun whisper(c: Context, e: Entry) {
    if (!Settings.canDrawOverlays(c)) return
    main.post {
        if (isPrayerShowing()) return@post
      if (c.getSystemService(android.app.KeyguardManager::class.java).isKeyguardLocked) return@post
      if (!c.getSystemService(android.os.PowerManager::class.java).isInteractive) return@post
      removeWhisper(c)
      val hold = (e.str("holdSec").toLongOrNull() ?: 10L).coerceIn(3L, 60L) * 1000L
      Theme.apply(c, e.s.optString("theme"))
      val wm = c.getSystemService(WindowManager::class.java)
      val ui = Ui(c, e.rtl)
      val pill = FrameLayout(c).apply {
        background = GradientDrawable().apply {
          cornerRadius = ui.dp(28).toFloat()
          setColor(Theme.lc(Color.argb(235, 14, 32, 26)))
          setStroke(ui.dp(1), rgba("#F0CF85", 0.45f))
        }
        clipToOutline = true
        layoutDirection = if (e.rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
      }
      val row = ui.row(gap = 10).apply { setPadding(ui.dp(16), 0, ui.dp(16), 0) }
      row.addView(ui.medallion(Arts.beads(rgba("#F0CF85")), 24f, 34), LinearLayout.LayoutParams(ui.dp(34), ui.dp(34)))
      row.addView(
        ui.text(e.str("text"), 17f, "#F6F3EA", bold = true, lineHeight = 1.3f).apply {
          maxLines = 1
          ellipsize = android.text.TextUtils.TruncateAt.END
        },
        LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f),
      )
      pill.addView(row, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(56)))
      val line = View(c).apply { setBackgroundColor(rgba("#F0CF85", 0.85f)) }
      pill.addView(line, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(2), Gravity.BOTTOM))
      line.post {
        line.pivotX = if (e.rtl) line.width.toFloat() else 0f
        line.animate().scaleX(0f).setDuration(hold).setInterpolator(android.view.animation.LinearInterpolator()).start()
      }
      val sbId = c.resources.getIdentifier("status_bar_height", "dimen", "android")
      val sb = if (sbId > 0) c.resources.getDimensionPixelSize(sbId) else ui.dp(24)
      val side = ui.dp(12)
      val max = ui.dp(584)
      val params = WindowManager.LayoutParams(
        if (c.resources.displayMetrics.widthPixels - 2 * side > max) max else c.resources.displayMetrics.widthPixels - 2 * side,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
        PixelFormat.TRANSLUCENT,
      ).apply {
        gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
        y = sb + ui.dp(8)
      }
      pill.alpha = 0f
      pill.setOnClickListener { removeWhisper(c) }
      wm.addView(pill, params)
      pill.animate().alpha(1f).setDuration(500).start()
      whisperView = pill
      val end = Runnable {
        pill.animate().alpha(0f).setDuration(500).withEndAction { if (whisperView === pill) removeWhisper(c) }.start()
      }
      whisperTask = end
      main.postDelayed(end, hold)
    }
  }

  private fun removeWhisper(c: Context) {
    whisperTask?.let { main.removeCallbacks(it) }
    whisperTask = null
    val v = whisperView ?: return
    whisperView = null
    v.animate().cancel()
    runCatching { c.getSystemService(WindowManager::class.java).removeView(v) }
  }

  private fun prayerDua(c: Context, ui: Ui, e: Entry): View = accordion(c, ui, e.str("prayerDuaTitle"), e.str("prayerDuaText"), e.str("prayerDuaMeta"))

  /** «دعاء الوضوء» (Muslim 234, at-Tirmidhi 55): the same accordion as «دعاء لصلاتك», on every prayer card (not the azkar cards). */
  private fun wudu(c: Context, ui: Ui, e: Entry): View? =
    if (e.str("wuduText").isEmpty()) null else accordion(c, ui, e.str("wuduTitle"), e.str("wuduText"), e.str("wuduMeta"))

  private fun accordion(c: Context, ui: Ui, title: String, text: String, meta: String): View {
    val wrap = ui.column(gap = 6).apply {
      background = ui.box(14, "#FFFFFF", 0.03f, "#A9B5AE", 0.2f)
      setPadding(ui.dp(12), ui.dp(0), ui.dp(12), ui.dp(0))
      minimumHeight = ui.dp(44)
    }
    val head = ui.row(gap = 8).apply { minimumHeight = ui.dp(44) }
    head.addView(ui.text(title, 15f, "#C9D2CC"), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    head.addView(ArtView(c, 24f, 24f, Arts.chevronDown(rgba("#C9D2CC"))), LinearLayout.LayoutParams(ui.dp(18), ui.dp(18)))
    wrap.addView(head)
    val body = ui.column(gap = 4).apply { visibility = View.GONE; setPadding(0, 0, 0, ui.dp(10)) }
    body.addView(ui.text(text, 16f, "#F2EEE3", lineHeight = 1.8f))
    body.addView(ui.text(meta, 12f, "#B3BFB8"))
    wrap.addView(body)
    head.setOnClickListener { body.visibility = if (body.visibility == View.GONE) View.VISIBLE else View.GONE }
    return wrap
  }

  // ---------------------------------------------------------------- answering

  /**
   * Record the answer at once (so nothing is lost if the card is killed) and show the 5 s
   * «تراجع» strip (D-IshaDone). Undo removes it again; after 5 s the card closes.
   */
  private fun answered(c: Context, e: Entry, status: String, col: LinearLayout, ui: Ui) {
    val qada = status == "qada_pending"
    val comeback = !qada && e.isComeback(c)
    // The «تراجع» time is a setting (D148): 5 s … 1 min, 10 s by default.
    val undoMs = (e.str("undoSec").toLongOrNull() ?: 10L).coerceIn(3L, 120L) * 1000L
    Answers.record(c, e, status, "overlay")
    col.removeAllViews()
    // The branch stays and lights up: a new leaf unfurls (not for «سأقضيها لاحقًا»).
    (col.parent as? FrameLayout)?.let { frame ->
      val old = frame.findViewWithTag<View>("branch")
      if (old != null && !qada) {
        val at = frame.indexOfChild(old)
        frame.removeView(old)
        frame.addView(branchBox(c, ui, 2), at, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(118)))
        col.setPadding(ui.dp(18), ui.dp(BRANCH_TOP), ui.dp(18), ui.dp(18))
      }
    }
    val ticked = mutableListOf<String>()
    val header = ui.row(gap = 12)
    header.addView(ui.medallion(if (qada) Arts.sprout() else Arts.newLeaf(), if (qada) 48f else 52f), LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    val titleKey = if (qada) "qadaDoneTitle" else if (comeback) "comebackDoneTitle" else "doneTitle"
    val subKey = if (qada) "qadaDoneSub" else if (comeback) "comebackDoneSub" else "doneSub"
    titles.addView(ui.text(e.str(titleKey), 21f, "#F6F3EA", bold = true))
    titles.addView(ui.text(e.str(subKey), 14f, if (qada) "#EADBB6" else "#9BE3B8"))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val undo = ui.undoButton(e.str("undo"), undoMs) {
      Answers.undo(c, e, ticked)
      show(c, e) // back to the question
    }
    header.addView(undo)
    col.addView(header)
    // A gold line that shortens while the time to undo runs out.
    val timer = View(c).apply { setBackgroundColor(rgba("#F0CF85", 0.85f)) }
    col.addView(timer, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(2)))
    timer.post {
      timer.pivotX = if (ui.rtl) timer.width.toFloat() else 0f
      timer.animate().scaleX(0f).setDuration(undoMs).setInterpolator(android.view.animation.LinearInterpolator()).start()
    }
    val hint = ui.text(e.str("undoHint"), 13f, "#B3BFB8", lineHeight = 1.7f)
    col.addView(hint)

    // D-IshaDone / D-IshaGate: after Isha, tonight's story is ready, or what is left for it (D34).
    val story = !qada && e.prayer == "isha" && e.str("storyReady").isNotEmpty()
    if (story) {
      val missing = e.storyMissing(c)
      if (missing == null && e.str("storyHint").isNotEmpty()) hint.text = e.str("storyHint")
      col.addView(storyBox(c, ui, e, missing))
    }
    // The make-up strip under the story box, unless the box already names the missing prayer.
    if (!qada && (!story || e.storyMissing(c) == null)) makeUpStrip(c, ui, e)?.let { col.addView(it) }

    val sunnah = JSONArray(if (qada) "[]" else e.str("sunnah").ifEmpty { "[]" })
    for (i in 0 until sunnah.length()) col.addView(sunnahChip(c, ui, e, sunnah.getJSONObject(i), ticked))
    if (sunnah.length() > 0) {
      col.addView(ui.text(e.str("sunnahHint"), 13f, "#9AA8A1", lineHeight = 1.7f).apply { gravity = Gravity.CENTER; textAlignment = View.TEXT_ALIGNMENT_CENTER })
    }
    val stays = story || sunnah.length() > 0
    if (stays) {
      // Undo still ends after 5 s; the card stays a little longer and closes by itself (no ✕, D104).
      val hide = Runnable {
        header.removeView(undo)
        hint.visibility = View.GONE
        timer.visibility = View.GONE
      }
      undoTask = hide
      main.postDelayed(hide, undoMs)
    }
    val task = Runnable { dismiss(c) }
    closeTask = task
    main.postDelayed(task, if (story) maxOf(30_000L, undoMs) else if (stays) maxOf(12_000L, undoMs + 4_000L) else undoMs)
  }

  /** The story box under the answered Isha card. Its button opens the app on tonight's story. */
  private fun storyBox(c: Context, ui: Ui, e: Entry, missing: String?): View {
    val ready = missing == null
    val box = ui.column(gap = 10).apply {
      background = if (ready) ui.box(20, "#F0CF85", 0.1f, "#F0CF85", 0.45f) else ui.box(20, "#C7A86A", 0.08f, "#C7A86A", 0.45f)
      setPadding(ui.dp(14), ui.dp(14), ui.dp(14), ui.dp(14))
    }
    val row = ui.row(gap = 10)
    val icon = FrameLayout(c).apply { background = ui.box(12, "#E2BD6B", 0.16f, "#E2BD6B", 0f) }
    val art = if (ready) Arts.book(rgba("#F0CF85")) else Arts.moon(rgba("#EADBB6"))
    icon.addView(ArtView(c, 24f, 24f, art), FrameLayout.LayoutParams(ui.dp(22), ui.dp(22), Gravity.CENTER))
    row.addView(icon, LinearLayout.LayoutParams(ui.dp(40), ui.dp(40)))
    val texts = ui.column(gap = 0)
    texts.addView(ui.text(e.str(if (ready) "storyReady" else "storyGateTitle"), 17f, "#F6F3EA", bold = true))
    texts.addView(ui.text(missing ?: e.str("storyMeta"), 14f, if (ready) "#C3CEC8" else "#EADBB6"))
    row.addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    box.addView(row)
    box.addView(
      ui.goldButton(e.str(if (ready) "storyRead" else "storyMakeUp"), 54, check = false) {
        c.startActivity(Fallback.tonightIntent(c))
        dismiss(c)
      },
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(54)),
    )
    return box
  }

  // ---------------------------------------------------------------- view helpers

  private class Ui(val c: Context, val rtl: Boolean) {
    private val regular: Typeface? = ResourcesCompat.getFont(c, R.font.plex_regular)
    private val semibold: Typeface? = ResourcesCompat.getFont(c, R.font.plex_semibold)
    val bold: Typeface? = ResourcesCompat.getFont(c, R.font.plex_bold)

    /** Card text follows the phone's font size, up to 1.3× (D148): nothing is cut off at the largest size. */
    private val fs = minOf(c.resources.configuration.fontScale, 1.3f)
    fun fsp(v: Float) = v * fs

    fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), c.resources.displayMetrics).toInt()

    /** The one round header medallion of every card (glass disc + gold line icon). */
    fun medallion(art: List<Op>, vb: Float, sizeDp: Int = 48) = FrameLayout(c).apply {
      background = iconCircle()
      val inner = if (vb >= 40f) (sizeDp * 0.9f).toInt() else (sizeDp * 0.5f).toInt()
      addView(ArtView(c, vb, vb, art), FrameLayout.LayoutParams(dp(inner), dp(inner), Gravity.CENTER))
    }

    /** A small gold text link (the third choice of a card). */
    fun link(label: String, onClick: () -> Unit) = TextView(c).apply {
      text = label
      gravity = Gravity.CENTER
      setTextColor(rgba("#E2B45C"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, fsp(14f))
      typeface = semibold
      includeFontPadding = false
      setOnClickListener { onClick() }
    }
    private fun dpf(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.resources.displayMetrics)

    private fun dir(v: View) {
      v.layoutDirection = if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
    }

    fun column(gap: Int) = LinearLayout(c).apply {
      orientation = LinearLayout.VERTICAL
      dir(this)
      showDividers = LinearLayout.SHOW_DIVIDER_MIDDLE
      dividerDrawable = spacer(gap)
    }

    fun row(gap: Int) = LinearLayout(c).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      dir(this)
      showDividers = LinearLayout.SHOW_DIVIDER_MIDDLE
      dividerDrawable = spacer(gap)
    }

    private fun spacer(gap: Int) = GradientDrawable().apply { setSize(dp(gap), dp(gap)); setColor(Color.TRANSPARENT) }

    fun text(s: String, sp: Float, color: String, bold: Boolean = false, semi: Boolean = false, lineHeight: Float = 1.45f) =
      TextView(c).apply {
        text = s
        setTextColor(rgba(color))
        setTextSize(TypedValue.COMPLEX_UNIT_DIP, fsp(sp))
        typeface = if (bold) this@Ui.bold else if (semi) semibold else regular
        textDirection = if (rtl) View.TEXT_DIRECTION_RTL else View.TEXT_DIRECTION_LTR
        textAlignment = View.TEXT_ALIGNMENT_VIEW_START
        includeFontPadding = false
        setLineSpacing(0f, 1f)
        val px = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, fsp(sp), c.resources.displayMetrics)
        lineHeightCompat(this, (px * lineHeight).toInt())
        dir(this)
      }

    private fun lineHeightCompat(t: TextView, h: Int) {
      t.setLineHeight(h)
    }

    fun scrimDrawable() = GradientDrawable().apply {
      gradientType = GradientDrawable.RADIAL_GRADIENT
      setGradientCenter(0.5f, 1f)
      gradientRadius = c.resources.displayMetrics.heightPixels * 0.7f
      // rgba(40,30,8,0.55) → rgba(5,12,10,0.72); divided by the window alpha 0.8.
      colors = if (Theme.light) intArrayOf(Color.argb(150, 90, 70, 30), Color.argb(200, 50, 42, 28)) else intArrayOf(Color.argb(176, 40, 30, 8), Color.argb(230, 5, 12, 10))
    }

    fun cardDrawable() = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(Theme.lc(Color.argb(245, 16, 32, 27)), Theme.lc(Color.argb(247, 11, 22, 19))),
    ).apply {
      cornerRadius = dpf(28f)
      setStroke(dp(1), rgba("#E2BD6B", 0.4f))
    }

    fun comebackDrawable() = GradientDrawable(
      GradientDrawable.Orientation.TOP_BOTTOM,
      intArrayOf(Theme.lc(Color.argb(248, 56, 52, 32)), Theme.lc(Color.argb(246, 16, 32, 27)), Theme.lc(Color.argb(247, 11, 22, 19))),
    ).apply {
      cornerRadius = dpf(28f)
      setStroke(dp(1), rgba("#F0CF85", 0.6f))
    }

    fun sunnahButton(label: String) = FrameLayout(c).apply {
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(rgba("#C6F2D6"), rgba("#7CC9A0"))).apply {
        cornerRadius = pill(46)
      }
      addView(ArtView(c, 24f, 24f, Arts.check(rgba("#0F2A20"))), FrameLayout.LayoutParams(dp(20), dp(20), Gravity.CENTER))
      contentDescription = label
      isClickable = true
    }

    fun iconCircle() = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      gradientType = GradientDrawable.RADIAL_GRADIENT
      setGradientCenter(0.35f, 0.3f)
      gradientRadius = dpf(30f)
      colors = if (Theme.light) intArrayOf(0xFFF2E6C6.toInt(), 0xFFE0CE9E.toInt()) else intArrayOf(rgba("#3B6A55"), rgba("#1E3A30"))
    }

    fun box(radius: Int, fill: String, fillA: Float, stroke: String, strokeA: Float) = GradientDrawable().apply {
      cornerRadius = dpf(radius.toFloat())
      setColor(rgba(fill, fillA))
      setStroke(dp(1), rgba(stroke, strokeA))
    }

    private fun pill(heightDp: Int) = dpf(heightDp / 2f)

    fun goldButton(label: String, heightDp: Int, check: Boolean = true, onClick: () -> Unit) = LinearLayout(c).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      dir(this)
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(rgba("#F4D892"), rgba("#D9A94E"))).apply {
        cornerRadius = pill(heightDp)
      }
      if (check) addView(ArtView(c, 24f, 24f, Arts.check(rgba("#14201B"))), LinearLayout.LayoutParams(dp(20), dp(20)).apply { marginEnd = dp(8) })
      addView(text(label.replace("✓", "").trim(), 18f, "#14201B", bold = true))
      isClickable = true
      setOnClickListener { onClick() }
      contentDescription = label
    }

    fun glassButton(label: String, heightDp: Int, onClick: () -> Unit) = TextView(c).apply {
      text = label
      gravity = Gravity.CENTER
      setTextColor(rgba("#F6F3EA"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, fsp(16f))
      typeface = semibold
      includeFontPadding = false
      background = box(heightDp / 2, "#2E4A3F", 0.6f, "#A9B5AE", 0.3f)
      setOnClickListener { onClick() }
    }

    fun qadaButton(label: String, onClick: () -> Unit) = TextView(c).apply {
      text = label
      gravity = Gravity.CENTER
      setTextColor(rgba("#EADBB6"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, fsp(16f))
      typeface = semibold
      includeFontPadding = false
      background = box(26, "#C7A86A", 0.08f, "#C7A86A", 0.45f)
      setOnClickListener { onClick() }
    }

    /** «إيقاف» while the adhan plays (D-Overlay header button). */
    fun stopButton(label: String, onClick: () -> Unit) = TextView(c).apply {
      text = label
      gravity = Gravity.CENTER
      setTextColor(rgba("#F0CF85"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, fsp(15f))
      typeface = semibold
      includeFontPadding = false
      setPadding(dp(16), 0, dp(16), 0)
      background = box(22, "#E2BD6B", 0.08f, "#E2BD6B", 0.4f)
      layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44))
      setOnClickListener { onClick() }
    }

    fun undoButton(label: String, ms: Long, onClick: () -> Unit) = LinearLayout(c).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      dir(this)
      setPadding(dp(12), 0, dp(12), 0)
      background = box(20, "#000000", 0f, "#F0CF85", 0.55f)
      addView(CountdownRing(c, ms), LinearLayout.LayoutParams(dp(24), dp(24)).apply { marginEnd = dp(6) })
      addView(text(label, 14f, "#F0CF85"))
      layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(40))
      setOnClickListener { onClick() }
    }
  }
}

/** The gold ring of «↶ تراجع» that runs down the seconds left to undo (D148); the number inside counts down too. */
private class CountdownRing(c: Context, private val ms: Long) : View(c) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val start = System.currentTimeMillis()
  private val anim = android.animation.ValueAnimator.ofFloat(1f, 0f).apply {
    duration = ms
    interpolator = android.view.animation.LinearInterpolator()
    addUpdateListener { invalidate() }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    anim.start()
  }

  override fun onDetachedFromWindow() {
    anim.cancel()
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) {
    val f = (1f - (System.currentTimeMillis() - start).toFloat() / ms).coerceIn(0f, 1f)
    val w = width.toFloat()
    val stroke = w / 9f
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = stroke
    paint.color = rgba("#F0CF85", 0.25f)
    val box = RectF(stroke, stroke, w - stroke, w - stroke)
    canvas.drawOval(box, paint)
    paint.color = rgba("#F0CF85")
    paint.strokeCap = Paint.Cap.ROUND
    canvas.drawArc(box, -90f, 360f * f, false, paint)
    paint.style = Paint.Style.FILL
    paint.textAlign = Paint.Align.CENTER
    paint.textSize = w * 0.46f
    paint.isFakeBoldText = true
    val left = Math.ceil(f * ms / 1000.0).toInt().coerceAtLeast(0)
    canvas.drawText(left.toString(), w / 2f, w / 2f + paint.textSize * 0.35f, paint)
  }
}
