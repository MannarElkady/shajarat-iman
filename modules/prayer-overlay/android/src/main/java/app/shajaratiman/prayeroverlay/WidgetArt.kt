package app.shajaratiman.prayeroverlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.util.TypedValue
import androidx.core.content.res.ResourcesCompat
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * The pictures of the home-screen widgets (D102, design §44), drawn on the phone at each redraw (each prayer and
 * every 15 min). The words are drawn here too: a widget's TextView cannot use the app's font (see [words]).
 */
object WidgetArt {
  private fun px(c: Context, dp: Float) = dp * c.resources.displayMetrics.density

  private fun canvas(c: Context, wDp: Float, hDp: Float, radiusDp: Float): Triple<Bitmap, Canvas, RectF> {
    val w = px(c, wDp).toInt().coerceAtLeast(1)
    val h = px(c, hDp).toInt().coerceAtLeast(1)
    val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val cv = Canvas(b)
    val box = RectF(0f, 0f, w.toFloat(), h.toFloat())
    if (radiusDp > 0) cv.clipPath(Path().apply { addRoundRect(box, px(c, radiusDp), px(c, radiusDp), Path.Direction.CW) })
    return Triple(b, cv, box)
  }

  private fun col(hex: String) = Color.parseColor(hex)

  private val faces = HashMap<Int, Typeface?>()

  /**
   * One line of text in IBM Plex, drawn by Android's own shaper, white (the layout tints it). `sp` follows the
   * phone's font size. `shadow` is for white words over the arches and the sky.
   */
  fun words(c: Context, text: String, sp: Float, font: Int, shadow: Boolean = false): Bitmap {
    val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)
    p.typeface = faces.getOrPut(font) { ResourcesCompat.getFont(c, font) }
    p.textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, c.resources.displayMetrics)
    p.color = Color.WHITE
    if (shadow) p.setShadowLayer(px(c, 3f), 0f, px(c, 1f), 0x99000000.toInt())
    val box = android.graphics.Rect()
    p.getTextBounds(text, 0, text.length, box)
    // The same room above and below for every word of one size, so words in a row keep one baseline.
    val pad = if (shadow) px(c, 3f) else 1f
    val up = maxOf(p.textSize * 0.98f, -box.top.toFloat())
    val down = maxOf(p.textSize * 0.42f, box.bottom.toFloat())
    val w = (p.measureText(text) + pad * 2).toInt().coerceAtLeast(1)
    val b = Bitmap.createBitmap(w, (up + down + pad).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
    Canvas(b).drawText(text, pad, up, p)
    return b
  }
  /** A colour that follows the light mode (branch and day-line pictures; the sky keeps the colour of the hour). */
  private fun colT(hex: String) = Theme.lc(Color.parseColor(hex))

  /** Sky colours by the part of the day (the prayer whose time it is); the afternoon is the §44 mockup's. */
  private fun skyOf(phase: String): IntArray = when (phase) {
    "fajr" -> intArrayOf(col("#2A3A6A"), col("#7A5A86"), col("#D98A6E"))
    "dhuhr", "jumuah" -> intArrayOf(col("#5DA7DB"), col("#8CC4E6"), col("#BFE3F2"))
    "asr" -> intArrayOf(col("#E9A65B"), col("#F3C98A"), col("#F7DDB0"))
    "maghrib" -> intArrayOf(col("#3B2A5A"), col("#B5577A"), col("#F0A868"))
    else -> intArrayOf(col("#0B1030"), col("#18204A"), col("#2A2F5A"))
  }

  /** Bright daytime skies take dark words (the mockup's brown), the others white. */
  fun brightSky(phase: String) = phase == "dhuhr" || phase == "jumuah" || phase == "asr"

  /**
   * «غصن اليوم»: the branch of the mockup across the widget with today's five prayers on it: a lit leaf = prayed,
   * a gold bud = now, a quiet drop = missed or not yet. `states` are the emblem's leaves (on/now/qada/up), Fajr first.
   */
  fun branch(c: Context, wDp: Float, states: List<String>, rtl: Boolean, k: Float = 1f): Bitmap {
    val (b, cv, box) = canvas(c, wDp, 56f * k, 0f)
    val w = box.width()
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    val sx = w / 300f
    val sy = px(c, 1.35f) * k
    val ty = px(c, 13f) * k
    fun x(v: Float) = v * sx
    fun y(v: Float) = v * sy + ty
    val line = Path().apply {
      moveTo(x(2f), y(24f))
      cubicTo(x(60f), y(13f), x(110f), y(30f), x(160f), y(20f))
      cubicTo(x(210f), y(10f), x(250f), y(9f), x(298f), y(17f))
    }
    p.style = Paint.Style.STROKE
    p.strokeCap = Paint.Cap.ROUND
    p.strokeWidth = px(c, 7f) * k
    p.shader = LinearGradient(0f, 0f, w, 0f, intArrayOf(colT("#6B4A2A"), colT("#B58750"), colT("#6B4A2A")), null, Shader.TileMode.CLAMP)
    cv.drawPath(line, p)
    p.shader = null
    val measure = android.graphics.PathMeasure(line, false)
    val at = FloatArray(2)
    fun yAt(px: Float): Float {
      var best = Float.MAX_VALUE
      var found = y(20f)
      for (i in 0..80) {
        measure.getPosTan(measure.length * i / 80f, at, null)
        val gap = kotlin.math.abs(at[0] - px)
        if (gap < best) { best = gap; found = at[1] }
      }
      return found
    }
    states.forEachIndexed { i, s ->
      val colIdx = if (rtl) 4 - i else i
      val cx = w * (colIdx + 0.5f) / 5f
      val state = s
      val size = px(c, if (state == "on" || state == "now") 32f else 22f) * k
      cv.save()
      cv.translate(cx, yAt(cx) - size * 0.46f)
      cv.scale(size / 18f, size / 18f)
      drawMark(cv, state, colT("#BDF0D4"), colT("#6E7F74"))
      cv.restore()
    }
    return b
  }

  /** The five leaf places of the app icon on its 108 grid, one per prayer, right to left: x, y, turn, size. */
  private val SLOTS = arrayOf(
    floatArrayOf(61f, 49f, -15f, 0.67f), floatArrayOf(66f, 42f, -50f, 0.9f), floatArrayOf(55f, 34f, -95f, 0.84f),
    floatArrayOf(42f, 46f, -120f, 0.9f), floatArrayOf(47f, 52f, -160f, 0.67f),
  )
  private val FIRE = floatArrayOf(38f, 34f, 0.9f, 71f, 30f, 0.8f, 64f, 66f, 0.7f, 41f, 64f, 0.7f, 48f, 26f, 0.6f, 24f, 50f, 0.6f, 85f, 56f, 0.6f)

  private fun glow(cv: Canvas, p: Paint, x: Float, y: Float, r: Float, color: Int, alpha: Int) {
    p.shader = RadialGradient(x, y, r, (color and 0x00FFFFFF) or (alpha shl 24), color and 0x00FFFFFF, Shader.TileMode.CLAMP)
    cv.drawCircle(x, y, r, p)
    p.shader = null
  }

  /**
   * The tree emblem (the app icon: mihrab arch, crescent, tree) whose five leaves are today's prayers:
   * "on" = prayed (green light), "now" = gold light, "qada" = faded brown, anything else = not yet. Right to left
   * as in the app icon. Drawn as shapes, so it stays sharp at any size.
   */
  fun emblem(c: Context, wDp: Float, states: List<String>, magic: Boolean): Bitmap {
    val (b, cv, box) = canvas(c, wDp, wDp * 78f / 68f, 0f)
    drawEmblem(cv, box.width() / 68f, states, magic, Theme.light)
    return b
  }

  private fun drawEmblem(cv: Canvas, k: Float, states: List<String>, magic: Boolean, light: Boolean) {
    fun pick(dark: String, day: String) = col(if (light) day else dark)
    cv.save()
    cv.scale(k, k)
    cv.translate(-20f, -8f)
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    val gold = LinearGradient(0f, 12f, 0f, 80f, intArrayOf(pick("#FBE3A6", "#D9AE5A"), pick("#F0CF85", "#C99B48"), pick("#C99B48", "#8A6418")), floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP)
    val arch = Path().apply { moveTo(31f, 80f); lineTo(31f, 50f); quadTo(31f, 31f, 54f, 21f); quadTo(77f, 31f, 77f, 50f); lineTo(77f, 80f) }
    if (magic) glow(cv, p, 54f, 50f, 30f, pick("#78DCAA", "#3E8A66"), if (light) 30 else 55)
    p.style = Paint.Style.STROKE
    p.strokeJoin = Paint.Join.ROUND
    p.strokeCap = Paint.Cap.ROUND
    p.strokeWidth = 3f
    p.shader = gold
    cv.drawPath(arch, p)
    cv.drawLine(27f, 80f, 81f, 80f, p)
    p.shader = null

    cv.save()
    cv.translate(4.32f, 7.08f)
    cv.scale(0.92f, 0.92f)
    p.color = pick("#9C7749", "#7A5A36")
    p.strokeWidth = 4f
    cv.drawPath(Path().apply { moveTo(54f, 76f); cubicTo(53f, 66f, 53f, 58f, 54f, 48f) }, p)
    p.strokeWidth = 2.2f
    cv.drawPath(
      Path().apply {
        moveTo(54f, 60f); cubicTo(48f, 56f, 44f, 52f, 42f, 46f)
        moveTo(54f, 56f); cubicTo(60f, 52f, 64f, 48f, 66f, 42f)
        moveTo(54f, 50f); cubicTo(52f, 44f, 53f, 39f, 55f, 34f)
        moveTo(40f, 78f); cubicTo(48f, 75f, 60f, 75f, 68f, 78f)
      },
      p,
    )
    p.style = Paint.Style.FILL
    val leafPath = Path().apply { moveTo(0f, 0f); cubicTo(3f, -7f, 11f, -9f, 17f, -7f); cubicTo(13f, 0f, 6f, 3f, 0f, 0f); close() }
    val veinPath = Path().apply { moveTo(0f, 0f); cubicTo(6f, -3f, 11f, -5f, 17f, -7f) }
    SLOTS.forEachIndexed { i, (x, y, turn, size) ->
      val st = states.getOrElse(i) { "up" }
      val a = turn * PI.toFloat() / 180f
      val gx = x + 9 * size * cos(a) + 4 * size * sin(a)
      val gy = y + 9 * size * sin(a) - 4 * size * cos(a)
      if (st == "on") glow(cv, p, gx, gy, 10f, pick("#8FD3AE", "#3E8A66"), if (light) 70 else 150)
      if (st == "now") glow(cv, p, gx, gy, 12f, pick("#F7DE9A", "#C99B48"), if (light) 130 else 220)
      cv.save()
      cv.translate(x, y)
      cv.rotate(turn)
      cv.scale(size, size)
      p.style = Paint.Style.FILL
      p.color = when (st) {
        "on" -> pick("#8FD3AE", "#3E8A66")
        "now" -> pick("#F0CF85", "#C99B48")
        "qada" -> pick("#8C7A55", "#C2A877")
        else -> pick("#3A5A4C", "#C9D3CB")
      }
      cv.drawPath(leafPath, p)
      p.style = Paint.Style.STROKE
      p.strokeWidth = 0.9f
      p.color = when (st) {
        "on" -> pick("#E2BD6B", "#B8862F")
        "now" -> col("#FFF6D6")
        else -> pick("#56796A", "#A9B8AE")
      }
      cv.drawPath(veinPath, p)
      cv.restore()
    }
    cv.restore()

    p.style = Paint.Style.FILL
    p.color = pick("#F0CF85", "#C99B48")
    val moon = Path().apply { addCircle(54f, 15.5f, 3f, Path.Direction.CW) }
    moon.op(Path().apply { addCircle(55.7f, 14.4f, 2.4f, Path.Direction.CW) }, Path.Op.DIFFERENCE)
    cv.drawPath(moon, p)
    if (magic) {
      val fire = pick("#F7DE9A", "#C99B48")
      for (i in FIRE.indices step 3) {
        glow(cv, p, FIRE[i], FIRE[i + 1], FIRE[i + 2] * 3.4f, fire, 120)
        p.color = fire
        cv.drawCircle(FIRE[i], FIRE[i + 1], FIRE[i + 2], p)
      }
    }
    cv.restore()
  }

  /** A prayer's mark on an 18×18 grid centred on (0, 0): a lit leaf, a gold bud, or a quiet drop. */
  private fun drawMark(cv: Canvas, state: String, lit: Int, quiet: Int) {
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    when (state) {
      "on" -> {
        glow(cv, p, 0f, 0f, 9f, col("#8FD3AE"), 130)
        p.color = lit
        cv.drawPath(Path().apply { moveTo(-6f, 3f); cubicTo(-3f, -5f, 5f, -7f, 8f, -6f); cubicTo(6f, 1f, 0f, 5f, -6f, 3f); close() }, p)
      }
      "now" -> {
        glow(cv, p, 0f, 0f, 9f, col("#F0CF85"), 170)
        p.color = col("#F0CF85")
        cv.drawOval(RectF(-3.8f, -5.4f, 3.8f, 5.4f), p)
        p.color = col("#FFF6D6")
        cv.drawOval(RectF(-2.1f, -3.4f, 0.2f, 0.2f), p)
      }
      else -> {
        p.color = if (state == "qada") col("#E8CF98") else quiet
        cv.drawPath(Path().apply { moveTo(0f, 6f); cubicTo(-5f, 1f, -4f, -4f, 0f, -7f); cubicTo(4f, -4f, 5f, 1f, 0f, 6f); close() }, p)
      }
    }
  }

  /** The mark in an arch: larger once prayed or when it is the one now. */
  /** The one-colour tree of the lock screen, drawn in 48 × 48 as on the design page. */
  fun mono(c: Context, dp: Float, filled: Int): Bitmap {
    val (b, cv, box) = canvas(c, dp, dp, 0f)
    cv.scale(box.width() / 48f, box.width() / 48f)
    val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE; strokeWidth = 1.6f; strokeCap = Paint.Cap.ROUND; color = Color.WHITE
    }
    val full = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE }
    val stem = android.graphics.Path().apply {
      moveTo(24f, 44f); lineTo(24f, 20f)
      moveTo(24f, 34f); rCubicTo(-5f, -1f, -9f, -4f, -10f, -8f)
      moveTo(24f, 31f); rCubicTo(5f, -1f, 9f, -4f, 10f, -8f)
      moveTo(20f, 44f); lineTo(28f, 44f)
    }
    cv.drawPath(stem, line)
    val leaf = android.graphics.Path().apply {
      moveTo(0f, 0f); cubicTo(3f, -6f, 10f, -6f, 14f, 0f); cubicTo(10f, 6f, 3f, 6f, 0f, 0f); close()
    }
    listOf(Triple(14f, 26f, -150f), Triple(34f, 23f, -30f), Triple(24f, 20f, -90f), Triple(18f, 30f, -120f), Triple(30f, 27f, -60f))
      .forEachIndexed { i, (x, y, turn) ->
        cv.save()
        cv.translate(x, y)
        cv.rotate(turn)
        if (i < filled) cv.drawPath(leaf, full)
        cv.drawPath(leaf, line)
        cv.restore()
      }
    return b
  }

  fun mark(c: Context, state: String): Bitmap {
    val size = if (state == "on" || state == "now") 30f else 24f
    val (b, cv, box) = canvas(c, size, size, 0f)
    cv.scale(box.width() / 18f, box.width() / 18f)
    cv.translate(9f, 9f)
    drawMark(cv, state, col("#BDF0D4"), col("#CCFFFFFF"))
    return b
  }

  /**
   * «سماء اليوم» (§44): the sky of this hour, the sun (or the moon) at `progress` along an unseen arc across the
   * whole widget (no dashed line, D173), and a green hill at the end side with the small emblem on it. Mockup px × 1.35 = dp.
   */
  fun skyNow(c: Context, wDp: Float, hDp: Float, phase: String, progress: Float, states: List<String>, rtl: Boolean): Bitmap {
    val (b, cv, box) = canvas(c, wDp, hDp, 24f)
    val w = box.width()
    val h = box.height()
    val night = !brightSky(phase) && phase != "fajr" && phase != "maghrib"
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    val sky = skyOf(phase)
    p.shader = LinearGradient(0f, 0f, 0f, h, sky, floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP)
    cv.drawRect(box, p)
    p.shader = null
    if (night) {
      // A few quiet stars (D139); fixed places, so the widget does not flicker between redraws.
      p.color = 0xCCE6EBFF.toInt()
      floatArrayOf(0.08f, 0.22f, 0.2f, 0.7f, 0.29f, 0.12f, 0.72f, 0.18f, 0.8f, 0.66f, 0.9f, 0.3f, 0.44f, 0.84f, 0.6f, 0.08f, 0.55f, 0.4f)
        .toList().chunked(2).forEach { (fx, fy) -> cv.drawCircle(w * fx, h * fy, px(c, 1.1f), p) }
    }
    // The sun's path from one corner to the other (the mockup's M20 92 Q150 -20 280 92 on 300×100). It is not drawn:
    // the owner asked for no dashed line on the widget (D173); only the sun or moon shows where the hour is.
    val x0 = w * 20f / 300f; val x2 = w * 280f / 300f; val y0 = h * 0.92f; val x1 = w * 0.5f; val y1 = -h * 0.2f
    // The sun rises on the start side and sets on the end side (right to left in Arabic).
    val t = (if (rtl) 1f - progress else progress).coerceIn(0.04f, 0.96f)
    val bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2
    val by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y0
    val r = px(c, 15f)
    val glowCol = if (night) col("#FFF1C8") else col("#FFECB4")
    p.shader = RadialGradient(bx, by, r * 2.8f, intArrayOf((glowCol and 0x00FFFFFF) or (0xCC shl 24), glowCol and 0x00FFFFFF), null, Shader.TileMode.CLAMP)
    cv.drawCircle(bx, by, r * 2.8f, p)
    p.shader = RadialGradient(bx, by, r, intArrayOf(col("#FFF6D6"), col(if (night) "#F3E4B0" else "#F7D27A")), null, Shader.TileMode.CLAMP)
    if (night) {
      // A crescent: the moon with a bite cut out, so the sky shows through.
      val moon = Path().apply { addCircle(bx, by, r, Path.Direction.CW) }
      moon.op(Path().apply { addCircle(bx + r * 0.45f, by - r * 0.3f, r * 0.85f, Path.Direction.CW) }, Path.Op.DIFFERENCE)
      cv.drawPath(moon, p)
    } else {
      cv.drawCircle(bx, by, r, p)
    }
    p.shader = null
    // The hill and the emblem on the end side: left in Arabic, right in English.
    if (!rtl) cv.scale(-1f, 1f, w / 2f, 0f)
    p.color = col(if (night) "#1F3B2E" else "#2E4A3A")
    cv.drawOval(RectF(-w * 0.1f, h - px(c, 43f), w * 0.6f, h + px(c, 51f)), p)
    val eh = minOf(px(c, 82f), h * 0.8f)
    val ew = eh * 68f / 78f
    val ex = px(c, 19f)
    if (!rtl) cv.scale(-1f, 1f, ex + ew / 2f, 0f) // the emblem itself is never mirrored
    cv.translate(ex, h - eh - px(c, 5f))
    drawEmblem(cv, ew / 68f, states, magic = true, light = false)
    return b
  }
}
