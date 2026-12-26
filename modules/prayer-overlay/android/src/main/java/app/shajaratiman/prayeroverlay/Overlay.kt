package app.shajaratiman.prayeroverlay

import android.annotation.SuppressLint
import android.content.ComponentCallbacks
import android.content.res.Configuration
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
  private var state: CardState? = null
  private val current get() = state?.e
  private var rotation: ComponentCallbacks? = null
  private var bodyScroll: android.widget.ScrollView? = null
  private var hideUndo: (() -> Unit)? = null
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
  val GENTLE = setOf("azkar", "excused", "hadith", "fastback")

  private var whisperView: View? = null
  private var whisperTask: Runnable? = null

  /** What the card on screen is showing. A rotation rebuilds the views from this, so nothing is lost or recorded twice. */
  private class CardState(val e: Entry, var playing: Boolean, val comeback: Boolean) {
    var tab = 0
    var scrollY = 0
    var answered: String? = null
    var answeredComeback = false
    var undoMs = 0L
    var undoEndsAt = 0L
    val ticked = mutableListOf<String>()
    var counts: IntArray? = null
    var azkarRecorded = false
  }

  /** The pieces of one card; [frame] lays them out, upright or sideways. [buttons] sit side by side upright: gold first. */
  private class Parts(
    val header: View,
    val body: List<View>,
    val buttons: List<View> = emptyList(),
    val under: List<View> = emptyList(),
    val kind: Int = 0,
    val warm: Boolean = false,
  )

  fun show(c: Context, e: Entry, playing: Boolean = false) {
    if (!Settings.canDrawOverlays(c)) return
    val app = c.applicationContext
    main.post {
      removeNow(app) // never stack: only the most recent prayer card is shown
      removeWhisper(app) // the tasbeeh line never sits over a prayer card
      Theme.apply(app, e.s.optString("theme"))
      val wm = app.getSystemService(WindowManager::class.java)
      // 1) Dim layer: not touchable, alpha ≤ 0.8 so Android lets touches pass through (Android 12+).
      val dim = View(app)
      wm.addView(dim, scrimParams())
      scrim = dim
      // 2) The card.
      val root = FrameLayout(app)
      wm.addView(root, cardParams(app))
      card = root
      state = CardState(e, playing, e.kind == "adhan" && e.isComeback(app))
      render(app)
      // Turning the phone rebuilds the same card in the new shape.
      val turned = object : ComponentCallbacks {
        override fun onConfigurationChanged(newConfig: Configuration) {
          main.post { render(app) }
        }

        @Deprecated("Deprecated in Java")
        override fun onLowMemory() {}
      }
      app.registerComponentCallbacks(turned)
      rotation = turned
      // Locking or unlocking never closes the card; the end of the prayer's time does.
      val left = e.windowEndMs - System.currentTimeMillis()
      if (left > 0) {
        val expire = Runnable { removeNow(app) }
        expiryTask = expire
        main.postDelayed(expire, left)
      }
    }
  }

  /** Builds (or rebuilds) the card from its state. Records nothing. */
  private fun render(c: Context) {
    val root = card as? FrameLayout ?: return
    val s = state ?: return
    bodyScroll?.let { s.scrollY = it.scrollY }
    quietViews()
    Theme.apply(c, s.e.s.optString("theme"))
    val ui = Ui(c, s.e.rtl)
    scrim?.background = ui.scrimDrawable()
    val side = isSideways(c)
    // Sideways the window already sits above the navigation bar.
    val bottom = if (side) ui.dp(14) else ui.dp(26) + navBar(c)
    root.removeAllViews()
    root.setPadding(ui.dp(12), 0, ui.dp(12), bottom)
    root.addView(frame(c, ui, s, parts(c, ui, s), side, bottom), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    c.getSystemService(WindowManager::class.java).updateViewLayout(root, cardParams(c))
  }

  private fun isSideways(c: Context) = c.resources.displayMetrics.let { it.widthPixels > it.heightPixels }

  /**
   * One frame for every card: the header and the buttons stay, only the middle scrolls, and the card is never taller than
   * the screen. Sideways the words are on one side and the answers on the other.
   */
  private fun frame(c: Context, ui: Ui, s: CardState, p: Parts, side: Boolean, bottom: Int): View {
    val sbId = c.resources.getIdentifier("status_bar_height", "dimen", "android")
    val statusBar = if (sbId > 0) c.resources.getDimensionPixelSize(sbId) else ui.dp(24)
    val maxH = c.resources.displayMetrics.heightPixels - statusBar - bottom - ui.dp(8)
    val frame = object : FrameLayout(c) {
      // Never taller than the screen, nor than the room the window really has.
      override fun onMeasure(w: Int, h: Int) {
        val room = if (MeasureSpec.getMode(h) == MeasureSpec.UNSPECIFIED) maxH else minOf(maxH, MeasureSpec.getSize(h))
        super.onMeasure(w, MeasureSpec.makeMeasureSpec(room, MeasureSpec.AT_MOST))
      }
    }
    frame.background = if (p.warm) ui.comebackDrawable() else ui.cardDrawable()
    frame.clipToOutline = true
    frame.layoutDirection = if (ui.rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
    val artW = if (side) ui.dp(250) else ViewGroup.LayoutParams.MATCH_PARENT
    val artH = ui.dp(if (side) 81 else 118)
    frame.addView(branchBox(c, ui, p.kind, artH), FrameLayout.LayoutParams(artW, artH, Gravity.TOP or Gravity.END))

    val list = ui.column(gap = 10).apply { setPadding(ui.dp(18), ui.dp(12), ui.dp(18), ui.dp(if (side) 16 else 12)) }
    p.body.forEach { list.addView(it, it.layoutParams ?: LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }
    val scroll = android.widget.ScrollView(c).apply {
      isVerticalScrollBarEnabled = false
      overScrollMode = View.OVER_SCROLL_NEVER
      isVerticalFadingEdgeEnabled = true
      setFadingEdgeLength(ui.dp(14))
      addView(list)
    }
    bodyScroll = scroll
    if (s.scrollY > 0) scroll.post { scroll.scrollTo(0, s.scrollY) }

    val words = ui.column(gap = 0)
    p.header.setPadding(ui.dp(18), ui.dp(if (side) 16 else BRANCH_TOP), ui.dp(18), 0)
    // The adhan rings grow past the header.
    words.clipChildren = false
    (p.header as? ViewGroup)?.clipToPadding = false
    words.addView(p.header, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    // Its own holder keeps the scrolled words inside their room (the column above does not clip).
    words.addView(FrameLayout(c).apply { addView(scroll) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    val foot = ui.column(gap = 10)
    if (side) {
      p.buttons.forEach { foot.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }
    } else if (p.buttons.isNotEmpty()) {
      val row = ui.row(gap = 10)
      p.buttons.forEachIndexed { i, b -> row.addView(b, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, if (i == 0) 1.2f else 1f)) }
      foot.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    }
    p.under.forEach { foot.addView(it, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)) }

    if (side) {
      val row = ui.row(gap = 0).apply {
        gravity = Gravity.TOP
        dividerDrawable = GradientDrawable().apply { setColor(rgba("#A9B5AE", 0.16f)); setSize(ui.dp(1), 0) }
      }
      row.clipChildren = false
      row.addView(words, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
      foot.setPadding(ui.dp(16), ui.dp(84), ui.dp(16), ui.dp(16))
      val answers = android.widget.ScrollView(c).apply {
        isVerticalScrollBarEnabled = false
        overScrollMode = View.OVER_SCROLL_NEVER
        addView(foot)
      }
      // Its own height (so the card grows to fit it), sitting at the bottom when the words are taller.
      row.addView(answers, LinearLayout.LayoutParams(ui.dp(250), ViewGroup.LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.BOTTOM })
      frame.addView(row, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    } else {
      if (foot.childCount > 0) {
        foot.setPadding(ui.dp(18), 0, ui.dp(18), ui.dp(16))
        words.addView(foot, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      }
      frame.addView(words, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    }

    // Once answered: ✕ closes at once, ends the time to undo and keeps the answer.
    if (s.answered != null) {
      frame.addView(ui.shutButton(s.e.str("close")) { dismiss(c) }, FrameLayout.LayoutParams(ui.dp(44), ui.dp(44), Gravity.TOP or Gravity.END).apply {
        topMargin = ui.dp(8)
        marginEnd = ui.dp(8)
      })
    }
    return frame
  }

  /** «سأصلي الآن»: the card closes and the adhan stops too (owner, D104). */
  private fun later(c: Context) {
    AdhanPlaybackService.listener = null
    AdhanPlaybackService.stop(c)
    dismiss(c)
  }

  /** The branch box: the drawing is whole, fading softly into the card at its bottom (D104). */
  private fun branchBox(c: Context, ui: Ui, kind: Int, height: Int): FrameLayout {
    val box = FrameLayout(c)
    // The branch dissolves into the card body (D148): the art itself fades out (alpha mask), so there is no cut edge
    // and no colour seam, whatever the card's colour is.
    box.addView(ArtView(c, 366f, 118f, Arts.branch(kind), fadeFrom = 0.62f), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, height))
    return box
  }

  /** Close the card if it is the one for this prayer (answered elsewhere). */
  fun dismissFor(c: Context, key: String) {
    main.post { if (current?.key == key) removeNow(c) }
  }

  /** Close the card (safe from any thread). */
  fun dismiss(c: Context) {
    if (Looper.myLooper() == Looper.getMainLooper()) removeNow(c) else main.post { removeNow(c) }
  }

  /** What belongs to the views only: stopped before they are replaced or removed. */
  private fun quietViews() {
    AdhanPlaybackService.listener = null
    rings.forEach { it.cancel() }
    rings.clear()
    hideUndo = null
    bodyScroll = null
  }

  private fun removeNow(c: Context) {
    closeTask?.let { main.removeCallbacks(it) }
    closeTask = null
    undoTask?.let { main.removeCallbacks(it) }
    undoTask = null
    expiryTask?.let { main.removeCallbacks(it) }
    expiryTask = null
    rotation?.let { c.applicationContext.unregisterComponentCallbacks(it) }
    rotation = null
    quietViews()
    val wm = c.getSystemService(WindowManager::class.java)
    card?.let { runCatching { wm.removeView(it) } }
    scrim?.let { runCatching { wm.removeView(it) } }
    card = null
    scrim = null
    state = null
  }

  private fun scrimParams() = WindowManager.LayoutParams(
    WindowManager.LayoutParams.MATCH_PARENT,
    WindowManager.LayoutParams.MATCH_PARENT,
    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
    PixelFormat.TRANSLUCENT,
  ).apply { alpha = 0.8f }

  /** On a wide screen the card stays 560 dp wide (720 dp sideways), centred at the bottom (M6). */
  private fun cardWidth(c: Context): Int {
    val dp = if (isSideways(c)) 744f else 584f // the card + the 12 dp side padding
    val max = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.resources.displayMetrics).toInt()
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

  private fun parts(c: Context, ui: Ui, s: CardState): Parts = if (s.answered != null) answeredParts(c, ui, s) else when (s.e.kind) {
    "followup" -> followUpParts(c, ui, s)
    "anchor", "nafl" -> anchorParts(c, ui, s)
    "azkar" -> azkarParts(c, ui, s)
    "excused" -> excusedParts(c, ui, s.e)
    "fastback" -> fastBackParts(c, ui, s.e)
    "hadith" -> hadithParts(c, ui, s.e)
    else -> if (s.comeback) comebackParts(c, ui, s) else adhanParts(c, ui, s)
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
    // Sideways the column is narrow: the words over the button.
    val stacked = isSideways(c)
    if (stacked) {
      row.orientation = LinearLayout.VERTICAL
      row.setPadding(ui.dp(12), ui.dp(8), ui.dp(12), ui.dp(8))
    }
    row.addView(ui.text(line, 14f, "#EADBB6", lineHeight = 1.4f), if (stacked) LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT) else LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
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
    row.addView(go, LinearLayout.LayoutParams(if (stacked) ViewGroup.LayoutParams.MATCH_PARENT else ViewGroup.LayoutParams.WRAP_CONTENT, ui.dp(34)))
    return row
  }

  /** The header of a card: a round picture, the small line over the title, and the title. */
  private fun header(ui: Ui, icon: View, over: String, title: String, overColor: String = "#F0CF85"): LinearLayout {
    val header = ui.row(gap = 12)
    header.addView(icon, LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(over, 13f, overColor))
    titles.addView(ui.text(title, 21f, "#F6F3EA", bold = true))
    header.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    return header
  }

  private fun lineIcon(c: Context, ui: Ui, art: List<Op>) = FrameLayout(c).apply {
    background = ui.iconCircle()
    addView(ArtView(c, 24f, 24f, art), FrameLayout.LayoutParams(ui.dp(24), ui.dp(24), Gravity.CENTER))
  }

  private fun centred(ui: Ui, s: String, sp: Float, color: String) =
    ui.text(s, sp, color, lineHeight = 1.7f).apply { gravity = Gravity.CENTER; textAlignment = View.TEXT_ALIGNMENT_CENTER }

  /** D-Comeback: the next adhan after a missed one. Gold-lit, with the verse from Hud 114. */
  private fun comebackParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val head = header(ui, ui.medallion(Arts.comeback(), 54f), e.str("comebackEyebrow"), e.str("comebackTitle"))
    // «إيقاف» while the adhan plays, then nothing; the answers close the card.
    if (s.playing) {
      val stop = ui.stopButton(e.str("stop")) { AdhanPlaybackService.stop(c) }
      head.addView(stop)
      AdhanPlaybackService.listener = { isPlaying, _ ->
        if (!isPlaying) main.post { s.playing = false; head.removeView(stop) }
      }
    }
    val body = mutableListOf<View>(ui.text(e.str("comebackBody"), 16f, "#DCE3DE", lineHeight = 1.7f))
    duas(c, ui, s, listOfNotNull(wudu(e)))?.let { body.add(it.first) }
    body.add(centred(ui, e.str("comebackFooter"), 13f, "#C3CEC8"))
    val prayed = ui.goldButton(e.str("prayed"), 56) {
      AdhanPlaybackService.listener = null
      AdhanPlaybackService.stop(c)
      answered(c, e.prayedStatus)
    }
    val later = ui.glassButton(e.str("later"), 56) { later(c) }
    return Parts(head, body, listOf(prayed, later), listOfNotNull(makeUpStrip(c, ui, e)), kind = 1, warm = true)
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
    fun done() {
      line.text = e.str("sunnahDone")
      button.alpha = 0.45f
      button.isEnabled = false
    }
    if (key in ticked) done()
    button.setOnClickListener {
      if (key !in ticked) {
        ticked.add(key)
        Answers.sunnah(c, e, key)
        done()
      }
    }
    row.addView(button, LinearLayout.LayoutParams(ui.dp(56), ui.dp(46)))
    return row
  }

  /** D-Overlay: the adhan card (and the re-ask card, with its own eyebrow). */
  private fun adhanParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val playing = s.playing

    // Glowing speaker · eyebrow + title · «إيقاف» while the adhan plays.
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
    val head = header(ui, icon, e.str("eyebrow"), e.str("title")).apply { clipChildren = false }

    val body = mutableListOf<View>()
    // The 4 px gold progress of the adhan.
    val track = FrameLayout(c).apply { background = ui.box(2, "#FFFFFF", 0.08f, "#FFFFFF", 0f) }
    val fill = View(c).apply {
      background = GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, intArrayOf(rgba("#D9A94E"), rgba("#F7DFA0"))).apply { cornerRadius = ui.dp(2).toFloat() }
      scaleX = 0f
      // It grows from the reading start: the right edge in Arabic (D-Overlay).
      addOnLayoutChangeListener { v, l, _, r, _, _, _, _, _ -> v.pivotX = if (ui.rtl) (r - l).toFloat() else 0f }
    }
    track.addView(fill, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(4)))
    track.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(4))
    if (playing) body.add(track)
    if (e.str("anchor").isNotEmpty()) body.add(ui.text(e.str("anchor"), 14f, "#C3CEC8", lineHeight = 1.6f))
    // «ردّد مع المؤذن» (Muslim 384) while the adhan plays.
    val repeatLine = ui.text(e.str("repeatLine"), 17f, "#F6F3EA", lineHeight = 1.7f)
    if (playing) body.add(repeatLine)

    // The duas as tabs. The dua after the adhan (Bukhari 614) is on the adhan card only, not on the re-asks (D104).
    val after = if (e.kind == "adhan" && e.str("duaText").isNotEmpty()) {
      Dua(e.str("duaLabel"), e.str("duaText"), e.str("duaSource"), if (playing) e.str("duaLabelPlaying") else "")
    } else null
    val inPrayer = if (e.str("prayerDuaText").isNotEmpty()) Dua(e.str("prayerDuaTitle"), e.str("prayerDuaText"), e.str("prayerDuaMeta")) else null
    val shown = duas(c, ui, s, listOfNotNull(after, inPrayer, wudu(e)))
    shown?.let { body.add(it.first) }

    // The plain adhan card: «سأصلي الآن» (stops the adhan, closes, records nothing; the re-ask asks «صليت؟» later) and
    // «سأصلي لاحقًا». The re-asks keep «✓ صليت» / «سأصلي الآن» (D151).
    val plain = e.kind == "adhan"
    val first = ui.goldButton(if (plain) e.str("prayNow") else e.str("prayed"), 56, check = !plain) {
      AdhanPlaybackService.listener = null
      AdhanPlaybackService.stop(c) // it also stops the adhan (F12)
      if (plain) dismiss(c) else answered(c, e.prayedStatus)
    }
    val second = ui.glassButton(if (plain) e.str("laterAdhan") else e.str("later"), 56) { later(c) }

    if (playing) {
      val stop = ui.stopButton(e.str("stop")) { AdhanPlaybackService.stop(c) }
      head.addView(stop)
      AdhanPlaybackService.listener = { isPlaying, progress ->
        main.post {
          if (isPlaying) {
            fill.scaleX = progress.coerceIn(0f, 1f)
          } else {
            // The adhan ended (or was stopped).
            s.playing = false
            rings.forEach { it.cancel() }
            icon.removeViews(0, (icon.childCount - 1).coerceAtLeast(0))
            track.visibility = View.GONE
            repeatLine.visibility = View.GONE
            shown?.second?.visibility = View.GONE
            head.removeView(stop)
          }
        }
      }
    }
    return Parts(head, body, listOf(first, second), listOfNotNull(makeUpStrip(c, ui, e)))
  }

  /** D-FollowUp: «هل صليت العصر؟» with prayed / later / make up later. */
  private fun followUpParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val head = header(ui, ui.medallion(Arts.sprout(), 48f), e.str("subtitle"), e.str("title"))
    val body = mutableListOf<View>()
    if (e.str("anchor").isNotEmpty()) body.add(ui.text(e.str("anchor"), 14f, "#B3BFB8", lineHeight = 1.7f))
    duas(c, ui, s, listOfNotNull(wudu(e)))?.let { body.add(it.first) }
    // «سأقضيها لاحقًا» is a small gold link under the buttons (D148).
    val link = ui.link(e.str("qada") + if (ui.rtl) "  ←" else "  →") { answered(c, "qada_pending") }
    link.minHeight = ui.dp(44)
    val prayed = ui.goldButton(e.str("prayed"), 56) { answered(c, e.prayedStatus) }
    val later = ui.glassButton(e.str("later"), 56) { later(c) }
    return Parts(head, body, listOf(prayed, later), listOf(link))
  }

  /** D-AnchorTime: «موعدك مع العشاء» at the time the user planned (F10 anchor-time card). */
  private fun anchorParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val head = header(ui, lineIcon(c, ui, Arts.clock(rgba("#F0CF85"))), e.str("eyebrow"), e.str("title"))
    // «قلت إنك تصلي العشاء **بعد العشاء (الطعام)**. هذا وقتك.»
    val words = ui.text("", 16f, "#DCE3DE", lineHeight = 1.7f)
    val pre = e.str("bodyPre")
    val cue = e.str("bodyCue")
    val span = android.text.SpannableStringBuilder(pre).append(cue).append(e.str("bodyPost"))
    span.setSpan(android.text.style.ForegroundColorSpan(rgba("#F0CF85")), pre.length, pre.length + cue.length, 0)
    // The cue in Plex Bold, like the mockup's <strong> (a typeface span needs API 28).
    val plexBold = ui.bold
    val boldSpan: Any = if (android.os.Build.VERSION.SDK_INT >= 28 && plexBold != null) android.text.style.TypefaceSpan(plexBold) else android.text.style.StyleSpan(android.graphics.Typeface.BOLD)
    span.setSpan(boldSpan, pre.length, pre.length + cue.length, 0)
    words.text = span
    val body = mutableListOf<View>(words)
    duas(c, ui, s, listOfNotNull(wudu(e)))?.let { body.add(it.first) }
    // «صوت تذكير قصير ٣ ثوانٍ · الأذان يُشغَّل مع البطاقة الأولى فقط» (D-AnchorTime footnote).
    if (e.str("soundNote").isNotEmpty()) body.add(centred(ui, e.str("soundNote"), 12f, "#9AA8A1"))
    val prayed = ui.goldButton(e.str("prayed"), 56) { answered(c, e.prayedStatus) }
    val later = ui.glassButton(e.str("later"), 56) { later(c) }
    return Parts(head, body, listOf(prayed, later))
  }

  /** The morning / evening azkar card (M12, design §٣٨ A): a scrolling list; tap an item to count it (beads), «قرأتها» counts the rest and records the list for the tree, «لاحقًا» closes without recording. */
  private fun azkarParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val art = if (e.str("time") == "evening") Arts.moon(rgba("#F0CF85")) else Arts.sun(rgba("#F0CF85"))
    val head = header(ui, lineIcon(c, ui, art), e.str("eyebrow"), e.str("title"))

    val items = JSONArray(e.str("items").ifEmpty { "[]" })
    val counts = s.counts ?: IntArray(items.length()).also { s.counts = it }
    val totals = IntArray(items.length()) { items.getJSONObject(it).optInt("n", 1).coerceAtLeast(1) }
    val beads = arrayOfNulls<BeadsView>(items.length())
    val countLabels = arrayOfNulls<TextView>(items.length())
    fun record() {
      if (s.azkarRecorded) return
      s.azkarRecorded = true
      if (!e.sample) Store.pushAzkar(c, e.date, e.str("time").ifEmpty { "morning" })
    }
    fun count(i: Int, by: Int) {
      counts[i] = (counts[i] + by).coerceAtMost(totals[i])
      beads[i]?.n = counts[i]
      countLabels[i]?.text = "${counts[i]}/${totals[i]}"
      if (counts.indices.all { counts[it] >= totals[it] }) record()
    }
    val body = mutableListOf<View>()
    for (i in 0 until items.length()) {
      val o = items.getJSONObject(i)
      val box = ui.column(gap = 4).apply {
        background = ui.box(14, "#FFFFFF", 0.035f, "#A9B5AE", 0.18f)
        setPadding(ui.dp(12), ui.dp(9), ui.dp(12), ui.dp(9))
        isClickable = true
      }
      val counter = ui.row(gap = 6).apply { gravity = Gravity.CENTER_VERTICAL }
      val label = ui.text("${counts[i]}/${totals[i]}", 12f, "#F0CF85", bold = true)
      countLabels[i] = label
      counter.addView(label)
      val bv = BeadsView(c, totals[i])
      bv.n = counts[i]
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
      body.add(box)
    }
    val read = ui.goldButton(e.str("read"), 56, check = false) { record(); dismiss(c) }
    val later = ui.glassButton(e.str("later"), 56) { dismiss(c) }
    return Parts(head, body, listOf(read, later))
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

  /**
   * «هل انتهت أيام العذر؟» (D172, design §٥٣): silent, once a day. «نعم، انتهت» opens the app's `excused-end` link (it ends the
   * days and re-plans the cards); «ليس بعد» closes it until tomorrow. Nothing is recorded here.
   */
  private fun excusedParts(c: Context, ui: Ui, e: Entry): Parts {
    val rose = if (Theme.light) rgbaRaw("#C9766A") else rgbaRaw("#F4B6A8")
    val icon = FrameLayout(c).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        gradientType = GradientDrawable.RADIAL_GRADIENT
        setGradientCenter(0.35f, 0.3f)
        gradientRadius = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 30f, c.resources.displayMetrics)
        colors = if (Theme.light) intArrayOf(0xFFF6E6E0.toInt(), 0xFFEBCFC6.toInt()) else intArrayOf(rgbaRaw("#4A2F30"), rgbaRaw("#24191A"))
        setStroke(ui.dp(1), rgbaRaw("#F4B6A8", 0.6f))
      }
      addView(ArtView(c, 24f, 24f, Arts.lotus(rose)), FrameLayout.LayoutParams(ui.dp(24), ui.dp(24), Gravity.CENTER))
    }
    val head = header(ui, icon, e.str("eyebrow"), e.str("title"), "#F4B6A8")
    val body = listOf(
      ui.text(e.str("body"), 15f, "#C3CEC8", lineHeight = 1.7f),
      ui.text(e.str("note"), 12f, "#9AA8A1"),
    )
    val yes = ui.goldButton(e.str("yes"), 56, check = false) { openLink(c, e) }
    val no = ui.glassButton(e.str("no"), 56) { Fallback.cancel(c, e); dismiss(c) }
    return Parts(head, body, listOf(yes, no))
  }

  /** «هل عدت إلى الصيام؟»: the same question as «أيام العذر», with the lantern. It never names the reason. */
  private fun fastBackParts(c: Context, ui: Ui, e: Entry): Parts {
    val head = header(ui, lineIcon(c, ui, Arts.lantern(rgba("#F0CF85"))), e.str("eyebrow"), e.str("title"))
    val body = listOf(ui.text(e.str("body"), 15f, "#C3CEC8", lineHeight = 1.7f), ui.text(e.str("note"), 12f, "#9AA8A1"))
    val yes = ui.goldButton(e.str("yes"), 56, check = false) { openLink(c, e) }
    val no = ui.glassButton(e.str("no"), 56) { Fallback.cancel(c, e); dismiss(c) }
    return Parts(head, body, listOf(yes, no))
  }

  /**
   * «حديث اليوم» (D172, design §٥٤): the hadith word for word, its source line, and «اقرأ الشرح» (its page in the app) /
   * «حسنًا». Silent; nothing is recorded and the tree never changes.
   */
  private fun hadithParts(c: Context, ui: Ui, e: Entry): Parts {
    val head = header(ui, lineIcon(c, ui, Arts.hadith(rgba("#F0CF85"))), e.str("eyebrow"), e.str("title"))
    val box = ui.column(gap = 6).apply {
      background = ui.box(14, "#FFFFFF", 0.035f, "#A9B5AE", 0.18f)
      setPadding(ui.dp(12), ui.dp(10), ui.dp(12), ui.dp(10))
    }
    box.addView(ui.text(e.str("text"), 16f, "#EDEBE3", lineHeight = 1.9f))
    box.addView(ui.text(e.str("source"), 11.5f, "#9AA8A1"))
    val read = ui.goldButton(e.str("read"), 56, check = false) { openLink(c, e) }
    val ok = ui.glassButton(e.str("ok"), 56) { Fallback.cancel(c, e); dismiss(c) }
    return Parts(head, listOf(box, ui.text(e.str("note"), 12f, "#9AA8A1")), listOf(read, ok))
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

  private class Dua(val tab: String, val text: String, val meta: String, val note: String = "")

  /** «دعاء الوضوء» (Muslim 234, at-Tirmidhi 55): on every prayer card (not the azkar cards). */
  private fun wudu(e: Entry): Dua? =
    if (e.str("wuduText").isEmpty()) null else Dua(e.str("wuduTitle"), e.str("wuduText"), e.str("wuduMeta"))

  /**
   * One dua open at a time, chosen with tabs (no folding rows). All are laid on top of each other, so the card keeps its
   * size when the tab changes. Returns the view and the «while the adhan plays» line, if there is one.
   */
  private fun duas(c: Context, ui: Ui, s: CardState, list: List<Dua>): Pair<View, View?>? {
    if (list.isEmpty()) return null
    var note: View? = null
    val panes = list.map { d ->
      val pane = ui.column(gap = 4)
      if (list.size == 1) pane.addView(ui.text(d.tab, 14f, "#F0CF85", semi = true))
      if (d.note.isNotEmpty()) pane.addView(ui.text(d.note, 13f, "#D9C28C").also { note = it })
      pane.addView(ui.text(d.text, 16f, "#F2EEE3", lineHeight = 1.85f))
      pane.addView(ui.text(d.meta, 12f, "#B3BFB8", lineHeight = 1.6f))
      pane
    }
    if (list.size == 1) return panes[0] to note

    val wrap = ui.column(gap = 0)
    val bar = ui.row(gap = 0)
    val pile = FrameLayout(c)
    val tabs = list.map { ui.tab(it.tab) }
    fun select(n: Int) {
      s.tab = n
      tabs.forEachIndexed { i, t -> t.select(i == n) }
      panes.forEachIndexed { i, p -> p.visibility = if (i == n) View.VISIBLE else View.INVISIBLE }
    }
    tabs.forEachIndexed { i, t ->
      t.view.setOnClickListener { select(i) }
      bar.addView(t.view, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
    }
    panes.forEach { pile.addView(it) }
    select(s.tab.coerceIn(0, list.size - 1))
    wrap.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
    wrap.addView(View(c).apply { setBackgroundColor(rgba("#A9B5AE", 0.2f)) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(1)))
    wrap.addView(pile, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { topMargin = ui.dp(8) })
    return wrap to note
  }

  // ---------------------------------------------------------------- answering

  private fun sunnahOf(e: Entry, qada: Boolean) = JSONArray(if (qada) "[]" else e.str("sunnah").ifEmpty { "[]" })

  private fun hasStory(e: Entry, qada: Boolean) = !qada && e.prayer == "isha" && e.str("storyReady").isNotEmpty()

  /**
   * Record the answer at once (so nothing is lost if the card is killed) and show the «تراجع» time (D-IshaDone). Undo
   * removes it again; ✕ closes and keeps it; otherwise the card closes by itself.
   */
  private fun answered(c: Context, status: String) {
    val s = state ?: return
    if (s.answered != null) return
    val e = s.e
    val qada = status == "qada_pending"
    s.answeredComeback = !qada && e.isComeback(c)
    // The «تراجع» time is a setting (D148): 5 s … 1 min, 10 s by default.
    val undoMs = (e.str("undoSec").toLongOrNull() ?: 10L).coerceIn(3L, 120L) * 1000L
    Answers.record(c, e, status, "overlay")
    s.answered = status
    s.playing = false
    s.undoMs = undoMs
    s.undoEndsAt = System.currentTimeMillis() + undoMs
    s.scrollY = 0
    bodyScroll = null

    val story = hasStory(e, qada)
    val stays = story || sunnahOf(e, qada).length() > 0
    if (stays) {
      // Undo still ends on time; the card stays a little longer and closes by itself.
      val hide = Runnable { hideUndo?.invoke() }
      undoTask = hide
      main.postDelayed(hide, undoMs)
    }
    val task = Runnable { dismiss(c) }
    closeTask = task
    main.postDelayed(task, if (story) maxOf(30_000L, undoMs) else if (stays) maxOf(12_000L, undoMs + 4_000L) else undoMs)
    render(c)
  }

  private fun undo(c: Context) {
    val s = state ?: return
    Answers.undo(c, s.e, s.ticked)
    closeTask?.let { main.removeCallbacks(it) }
    closeTask = null
    undoTask?.let { main.removeCallbacks(it) }
    undoTask = null
    s.answered = null
    s.ticked.clear()
    s.scrollY = 0
    bodyScroll = null
    render(c) // back to the question
  }

  private fun answeredParts(c: Context, ui: Ui, s: CardState): Parts {
    val e = s.e
    val qada = s.answered == "qada_pending"
    val comeback = s.answeredComeback
    val titleKey = if (qada) "qadaDoneTitle" else if (comeback) "comebackDoneTitle" else "doneTitle"
    val subKey = if (qada) "qadaDoneSub" else if (comeback) "comebackDoneSub" else "doneSub"
    val head = ui.row(gap = 12)
    head.addView(ui.medallion(if (qada) Arts.sprout() else Arts.newLeaf(), if (qada) 48f else 52f), LinearLayout.LayoutParams(ui.dp(48), ui.dp(48)))
    val titles = ui.column(gap = 0)
    titles.addView(ui.text(e.str(titleKey), 21f, "#F6F3EA", bold = true))
    titles.addView(ui.text(e.str(subKey), 14f, if (qada) "#EADBB6" else "#9BE3B8"))
    head.addView(titles, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    val body = mutableListOf<View>()
    val buttons = mutableListOf<View>()
    val under = mutableListOf<View>()
    val story = hasStory(e, qada)
    val missing = if (story) e.storyMissing(c) else null

    val left = s.undoEndsAt - System.currentTimeMillis()
    if (left > 0) {
      val undo = ui.undoButton(e.str("undo"), s.undoMs, s.undoEndsAt) { undo(c) }
      head.addView(undo)
      // A gold line that shortens while the time to undo runs out.
      val timer = View(c).apply { setBackgroundColor(rgba("#F0CF85", 0.85f)) }
      timer.layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ui.dp(2))
      timer.post {
        timer.pivotX = if (ui.rtl) timer.width.toFloat() else 0f
        timer.scaleX = left.toFloat() / s.undoMs
        timer.animate().scaleX(0f).setDuration(left).setInterpolator(android.view.animation.LinearInterpolator()).start()
      }
      // D-IshaDone / D-IshaGate: after Isha, tonight's story is ready, or what is left for it (D34).
      val hint = ui.text(if (story && missing == null && e.str("storyHint").isNotEmpty()) e.str("storyHint") else e.str("undoHint"), 13f, "#B3BFB8", lineHeight = 1.7f)
      body.add(timer)
      body.add(hint)
      hideUndo = {
        head.removeView(undo)
        timer.visibility = View.GONE
        hint.visibility = View.GONE
      }
    }
    if (story) {
      body.add(storyBox(c, ui, e, missing))
      buttons.add(
        ui.goldButton(e.str(if (missing == null) "storyRead" else "storyMakeUp"), 56, check = false) {
          c.startActivity(Fallback.tonightIntent(c))
          dismiss(c)
        },
      )
    }
    val sunnah = sunnahOf(e, qada)
    for (i in 0 until sunnah.length()) body.add(sunnahChip(c, ui, e, sunnah.getJSONObject(i), s.ticked))
    if (sunnah.length() > 0) body.add(centred(ui, e.str("sunnahHint"), 13f, "#9AA8A1"))
    // The make-up strip, unless the story box already names the missing prayer.
    if (!qada && (!story || missing == null)) makeUpStrip(c, ui, e)?.let { under.add(it) }

    // The branch lights up with a new leaf (not for «سأقضيها لاحقًا»).
    return Parts(head, body, buttons, under, kind = if (!qada) 2 else if (s.comeback) 1 else 0, warm = s.comeback)
  }

  /** The story box of the answered Isha card. Its button (below) opens the app on tonight's story. */
  private fun storyBox(c: Context, ui: Ui, e: Entry, missing: String?): View {
    val ready = missing == null
    val box = ui.row(gap = 10).apply {
      background = if (ready) ui.box(20, "#F0CF85", 0.1f, "#F0CF85", 0.45f) else ui.box(20, "#C7A86A", 0.08f, "#C7A86A", 0.45f)
      setPadding(ui.dp(14), ui.dp(14), ui.dp(14), ui.dp(14))
    }
    val icon = FrameLayout(c).apply { background = ui.box(12, "#E2BD6B", 0.16f, "#E2BD6B", 0f) }
    val art = if (ready) Arts.book(rgba("#F0CF85")) else Arts.moon(rgba("#EADBB6"))
    icon.addView(ArtView(c, 24f, 24f, art), FrameLayout.LayoutParams(ui.dp(22), ui.dp(22), Gravity.CENTER))
    box.addView(icon, LinearLayout.LayoutParams(ui.dp(40), ui.dp(40)))
    val texts = ui.column(gap = 0)
    texts.addView(ui.text(e.str(if (ready) "storyReady" else "storyGateTitle"), 17f, "#F6F3EA", bold = true))
    texts.addView(ui.text(missing ?: e.str("storyMeta"), 14f, if (ready) "#C3CEC8" else "#EADBB6"))
    box.addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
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

    /** ✕ on the answered card: a 44 dp target around a small glass circle. */
    fun shutButton(label: String, onClick: () -> Unit) = TextView(c).apply {
      text = "✕"
      gravity = Gravity.CENTER
      setTextColor(rgba("#F6F3EA"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, 15f)
      includeFontPadding = false
      background = android.graphics.drawable.InsetDrawable(
        GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Theme.lc(Color.argb(220, 14, 28, 24))); setStroke(dp(1), rgba("#A9B5AE", 0.3f)) },
        dp(7),
      )
      contentDescription = label
      setOnClickListener { onClick() }
    }

    /** One dua tab: its name over a gold line when it is the open one. Screen readers hear which one is selected. */
    class Tab(val view: LinearLayout, val select: (Boolean) -> Unit)

    fun tab(label: String): Tab {
      val name = text(label, 14f, "#9AA8A1", lineHeight = 1.3f).apply {
        gravity = Gravity.CENTER
        textAlignment = View.TEXT_ALIGNMENT_CENTER
        setPadding(dp(4), dp(4), dp(4), dp(4))
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
      }
      val line = View(c).apply { setBackgroundColor(rgba("#F0CF85")) }
      val view = LinearLayout(c).apply {
        orientation = LinearLayout.VERTICAL
        minimumHeight = dp(44)
        isClickable = true
        isFocusable = true
        contentDescription = label
        addView(name, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        addView(line, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2)))
      }
      return Tab(view) { on ->
        view.isSelected = on
        name.setTextColor(rgba(if (on) "#F0CF85" else "#9AA8A1"))
        name.typeface = if (on) semibold else regular
        line.visibility = if (on) View.VISIBLE else View.INVISIBLE
      }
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
      minimumHeight = dp(heightDp)
      setPadding(dp(10), dp(4), dp(10), dp(4))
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
      minHeight = dp(heightDp)
      minimumHeight = dp(heightDp)
      setPadding(dp(10), dp(4), dp(10), dp(4))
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

    fun undoButton(label: String, ms: Long, endsAt: Long, onClick: () -> Unit) = LinearLayout(c).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      dir(this)
      setPadding(dp(12), 0, dp(12), 0)
      background = box(20, "#000000", 0f, "#F0CF85", 0.55f)
      addView(CountdownRing(c, ms, endsAt), LinearLayout.LayoutParams(dp(24), dp(24)).apply { marginEnd = dp(6) })
      addView(text(label, 14f, "#F0CF85"))
      layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, dp(44))
      setOnClickListener { onClick() }
    }
  }
}

/** The gold ring of «↶ تراجع» that runs down the seconds left to undo (D148); the number inside counts down too. */
private class CountdownRing(c: Context, private val ms: Long, private val endsAt: Long) : View(c) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val anim = android.animation.ValueAnimator.ofFloat(1f, 0f).apply {
    duration = (endsAt - System.currentTimeMillis()).coerceAtLeast(0L)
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
    val f = ((endsAt - System.currentTimeMillis()).toFloat() / ms).coerceIn(0f, 1f)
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
