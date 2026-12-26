package app.shajaratiman.prayeroverlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import androidx.core.graphics.PathParser

/**
 * Draws small SVG-style artwork (paths, circles, ellipses, glows) in its own viewBox, so the
 * overlay can reproduce the D mockups' icons and the branch decoration exactly.
 */
sealed class Op {
  data class P(
    val d: String,
    val fill: Int? = null,
    val stroke: Int? = null,
    val width: Float = 1f,
    val tx: Float = 0f,
    val ty: Float = 0f,
    val rot: Float = 0f,
  ) : Op()

  data class C(val cx: Float, val cy: Float, val r: Float, val fill: Int, val glow: Boolean = false) : Op()

  data class E(val cx: Float, val cy: Float, val rx: Float, val ry: Float, val fill: Int, val rot: Float = 0f) : Op()

  /** A radial-gradient wash over the whole viewBox (cx, cy, r as fractions). */
  data class Wash(val cx: Float, val cy: Float, val r: Float, val color: Int) : Op()

  /** Translate the following ops until [Pop]. */
  data class Push(val tx: Float, val ty: Float) : Op()
  object Pop : Op()
}

class ArtView(context: Context, private val vbW: Float, private val vbH: Float, private val ops: List<Op>, private val fadeFrom: Float = 1f) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val cache = HashMap<String, Path>()

  private fun path(d: String) = cache.getOrPut(d) { PathParser.createPathFromPathData(d) }

  private val mask = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.DST_IN) }

  override fun onDraw(canvas: Canvas) {
    // [fadeFrom] < 1: the art dissolves from that height down to nothing (the branch melts into the card, D148).
    val layer = if (fadeFrom < 1f) canvas.saveLayer(0f, 0f, width.toFloat(), height.toFloat(), null) else -1
    canvas.save()
    canvas.scale(width / vbW, height / vbH)
    for (op in ops) {
      when (op) {
        is Op.Push -> {
          canvas.save()
          canvas.translate(op.tx, op.ty)
        }
        Op.Pop -> canvas.restore()
        is Op.P -> {
          canvas.save()
          canvas.translate(op.tx, op.ty)
          if (op.rot != 0f) canvas.rotate(op.rot)
          val p = path(op.d)
          op.fill?.let {
            paint.shader = null
            paint.style = Paint.Style.FILL
            paint.color = it
            canvas.drawPath(p, paint)
          }
          op.stroke?.let {
            paint.shader = null
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = op.width
            paint.strokeCap = Paint.Cap.ROUND
            paint.strokeJoin = Paint.Join.ROUND
            paint.color = it
            canvas.drawPath(p, paint)
          }
          canvas.restore()
        }
        is Op.C -> {
          paint.style = Paint.Style.FILL
          if (op.glow) {
            val r = op.r * 1.6f
            paint.shader = RadialGradient(op.cx, op.cy, r, op.fill, op.fill and 0x00FFFFFF, Shader.TileMode.CLAMP)
            canvas.drawCircle(op.cx, op.cy, r, paint)
            paint.shader = null
          } else {
            paint.color = op.fill
            canvas.drawCircle(op.cx, op.cy, op.r, paint)
          }
        }
        is Op.E -> {
          paint.shader = null
          paint.style = Paint.Style.FILL
          paint.color = op.fill
          canvas.save()
          canvas.rotate(op.rot, op.cx, op.cy)
          canvas.drawOval(RectF(op.cx - op.rx, op.cy - op.ry, op.cx + op.rx, op.cy + op.ry), paint)
          canvas.restore()
        }
        is Op.Wash -> {
          // SVG objectBoundingBox gradient: elliptical, scaled to the box (fades fully inside it).
          canvas.save()
          canvas.scale(vbW, vbH)
          paint.style = Paint.Style.FILL
          paint.shader = RadialGradient(op.cx, op.cy, op.r, op.color, op.color and 0x00FFFFFF, Shader.TileMode.CLAMP)
          canvas.drawRect(0f, 0f, 1f, 1f, paint)
          paint.shader = null
          canvas.restore()
        }
      }
    }
    canvas.restore()
    if (layer >= 0) {
      mask.shader = android.graphics.LinearGradient(0f, height * fadeFrom * 0.55f, 0f, height.toFloat(), intArrayOf(Color.BLACK, Color.argb(120, 0, 0, 0), Color.TRANSPARENT), floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP)
      canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), mask)
      canvas.restoreToCount(layer)
    }
  }
}

/** Colour with alpha (0..1) from a hex RGB string. */
fun rgbaRaw(hex: String, a: Float = 1f): Int {
  val c = Color.parseColor(hex)
  return Color.argb((a * 255).toInt(), Color.red(c), Color.green(c), Color.blue(c))
}

/** The same, converted for light mode when it is on (card text, buttons, boxes). */
fun rgba(hex: String, a: Float = 1f): Int = Theme.lc(rgbaRaw(hex, a))

/** The artwork used on the cards, ported 1:1 from the D mockups. */
object Arts {
  private const val LEAF = "M0,0 C5,-7 15,-8 22,0 C15,8 5,7 0,0 Z"

  /**
   * The magical branch across the top of every card (D148, 366×118, physical coordinates): moon-glow wash, bark with
   * twigs, two-tone veined leaves, glowing blossoms, a bud, fireflies with halos and drifting dust.
   * [kind] 0 = night, 1 = gold-lit (comeback), 2 = done (a new leaf unfurls, lit gold).
   */
  fun branch(kind: Int = 0): List<Op> {
    val wash = if (kind == 1) rgbaRaw("#F0CF85", 0.34f) else if (kind == 2) rgbaRaw("#9BE3B8", 0.32f) else rgbaRaw("#9BE3B8", 0.22f)
    val ops = mutableListOf<Op>(
      Op.Wash(0.72f, 0.1f, 0.85f, wash),
      // The whole drawing sits 14 units lower so no leaf is cut by the card's top edge (D104).
      Op.Push(0f, 14f),
      Op.P("M366,10 C310,14 270,30 230,22 C200,16 175,28 150,40 C120,52 90,66 50,70", stroke = rgbaRaw("#7A6546"), width = 4.4f),
      Op.P("M366,10 C310,14 270,30 230,22", stroke = rgbaRaw("#A8884F", 0.55f), width = 1.4f),
      Op.P("M262,26 C252,40 248,52 236,60", stroke = rgbaRaw("#6B583D"), width = 2.2f),
      Op.P("M176,30 C172,18 176,10 188,4", stroke = rgbaRaw("#6B583D"), width = 1.8f),
    )
    val dark = rgbaRaw("#2E6B4F")
    val mid = rgbaRaw("#3E8A66")
    val light = rgbaRaw("#7CC9A0")
    val vein = rgbaRaw("#D8F5E4", 0.35f)
    fun leaf(x: Float, y: Float, r: Float, fill: Int) {
      ops += Op.P(LEAF, fill = fill, tx = x, ty = y, rot = r)
      ops += Op.P("M1,0 L19,0", stroke = vein, width = 0.7f, tx = x, ty = y, rot = r)
    }
    listOf(340f to 12f to 160f, 320f to 16f to -150f, 296f to 22f to 170f, 205f to 20f to 200f, 178f to 30f to -160f, 110f to 56f to 190f, 76f to 64f to -165f)
      .forEach { (xy, r) -> leaf(xy.first, xy.second, r, if (xy.first.toInt() % 2 == 0) dark else mid) }
    listOf(280f to 28f to 110f, 246f to 48f to 130f, 230f to 18f to -120f, 160f to 40f to 150f, 188f to 4f to -70f, 134f to 50f to -140f)
      .forEach { (xy, r) -> leaf(xy.first, xy.second, r, light) }
    // Blossoms with a glow, and a bud.
    for ((bx, by, sc) in listOf(Triple(252f, 34f, 1f), Triple(158f, 48f, 0.75f))) {
      ops += Op.Push(bx, by)
      ops += Op.C(0f, 0f, 9f * sc, rgbaRaw("#F7C8B8", 0.7f), glow = true)
      ops += blossom(rgbaRaw("#FFE2D6"))
      ops += Op.C(0f, 0f, 2.2f * sc, rgbaRaw("#F0CF85"))
      ops += Op.Pop
    }
    ops += Op.E(120f, 54f, 3.2f, 5f, rgbaRaw("#E9A9B8"), 30f)
    if (kind == 2) {
      // The new leaf after «صليت»: a gold-lit leaf unfurling on the branch, with two sparkles.
      ops += Op.C(120f, 42f, 11f, rgbaRaw("#F0CF85", 0.6f), glow = true)
      ops += Op.P("M0,0 C6,-9 20,-10 30,0 C20,10 6,9 0,0 Z", fill = rgbaRaw("#C9F2D9"), tx = 108f, ty = 46f, rot = -35f)
      ops += Op.P("M1,0 L27,0", stroke = rgbaRaw("#F0CF85", 0.9f), width = 0.9f, tx = 108f, ty = 46f, rot = -35f)
      ops += Op.C(96f, 26f, 2.4f, rgbaRaw("#FFF3C4"))
      ops += Op.C(150f, 70f, 1.8f, rgbaRaw("#FFF3C4"))
    }
    // Fireflies with halos and dust.
    val fly = rgbaRaw("#FFE7A8", 0.8f)
    for ((fx, fy, fr) in listOf(Triple(120f, 22f, 1.8f), Triple(92f, 40f, 1.4f), Triple(210f, 56f, 1.6f), Triple(330f, 44f, 1.4f), Triple(40f, 30f, 1.5f), Triple(300f, 72f, 1.2f))) {
      ops += Op.C(fx, fy, fr * 3.2f, fly, glow = true)
      ops += Op.C(fx, fy, fr, rgbaRaw("#FFF3C4"))
    }
    val dust = rgbaRaw("#FFF3C4", 0.55f)
    ops += listOf(Op.C(60f, 50f, 0.8f, dust), Op.C(250f, 8f, 0.7f, dust), Op.C(140f, 20f, 0.7f, dust), Op.C(346f, 60f, 0.8f, dust))
    ops += Op.Pop
    return ops
  }

  private fun blossom(color: Int) = listOf(
    Op.E(0f, -5f, 3.4f, 5f, color),
    Op.E(4.8f, -1.6f, 3.4f, 5f, color, 72f),
    Op.E(3f, 4.1f, 3.4f, 5f, color, 144f),
    Op.E(-3f, 4.1f, 3.4f, 5f, color, 216f),
    Op.E(-4.8f, -1.6f, 3.4f, 5f, color, 288f),
  )

  /** Speaker (24×24, stroke) — the adhan icon. */
  fun speaker(color: Int) = listOf(
    Op.P("M11 5 6 9H3v6h3l5 4z", stroke = color, width = 1.7f),
    Op.P("M15.5 8.5a5 5 0 0 1 0 7", stroke = color, width = 1.7f),
    Op.P("M18.5 5.5a9 9 0 0 1 0 13", stroke = color, width = 1.7f),
  )

  /** Clock (24×24, stroke) — the anchor-time card (D-AnchorTime). */
  fun clock(color: Int) = listOf(
    Op.P("M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0 -18", stroke = color, width = 1.7f),
    Op.P("M12 7v5l3 2", stroke = color, width = 1.7f),
  )

  fun chevronDown(color: Int) = listOf(Op.P("m6 9 6 6 6-6", stroke = color, width = 1.8f))

  /** Open book (24×24) — «قصّتك جاهزة» (D-IshaDone). */
  fun book(color: Int) = listOf(
    Op.P("M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1z", stroke = color, width = 1.6f),
    Op.P("M12 6v14", stroke = color, width = 1.6f),
  )

  /** Crescent (24×24) — the story waits (D-IshaGate). */
  fun moon(color: Int) = listOf(Op.P("M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z", stroke = color, width = 1.5f))

  /** «أيام العذر» (D172, §٥٧): the resting lotus, the same lines as the app's icon (24×24). */
  fun lotus(color: Int) = listOf(
    Op.P("M12 4.5c2.1 2.2 3.1 4.6 3.1 7.1 0 2.6-1.3 4.6-3.1 5.9-1.8-1.3-3.1-3.3-3.1-5.9 0-2.5 1-4.9 3.1-7.1z", stroke = color, width = 1.6f),
    Op.P("M8.9 9.6C6.2 9.8 4.3 11.6 4 14.3c1.7 2.4 4.7 3.4 8 3.2", stroke = color, width = 1.6f),
    Op.P("M15.1 9.6c2.7.2 4.6 2 4.9 4.7-1.7 2.4-4.7 3.4-8 3.2", stroke = color, width = 1.6f),
    Op.P("M5 20.5h14", stroke = color, width = 1.6f),
  )

  /** «هل عدت إلى الصيام؟»: the Ramadan lantern, the same lines as the app's icon (24×24). */
  fun lantern(color: Int) = listOf(
    Op.P("M12 2v3M8 5h8l-1.5 2.5h-5z", stroke = color, width = 1.6f),
    Op.P("M7.5 7.5h9v9.5L12 21l-4.5-4z", stroke = color, width = 1.6f),
    Op.P("M12 10v6", stroke = color, width = 1.6f),
  )

  /** «حديث اليوم» (D172, §٥٤): the hadith book, the same lines as the app's icon (24×24). */
  fun hadith(color: Int) = listOf(
    Op.P("M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z", stroke = color, width = 1.6f),
    Op.P("M5 17a3 3 0 0 1 3-3h11", stroke = color, width = 1.6f),
    Op.P("M9 8h6M9 11h4", stroke = color, width = 1.6f),
  )

  /** The sun (24×24) — the morning azkar card header (M12). */
  fun sun(color: Int) = listOf(
    Op.P("M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z", stroke = color, width = 1.5f),
    Op.P("M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8", stroke = color, width = 1.5f),
  )

  /** A small leaf (24×24) for the tasbeeh whisper. */
  fun leafSmall(color: Int) = listOf(
    Op.P("M5 19C5 10 11 4 20 4c0 9-6 15-15 15z", fill = color),
    Op.P("M5 19 14 10", stroke = rgbaRaw("#0E201A", 0.55f), width = 1.3f),
  )

  fun check(color: Int) = listOf(Op.P("M20 6 9 17l-5-5", stroke = color, width = 2.2f))

  fun close(color: Int) = listOf(Op.P("M7 7l10 10M17 7L7 17", stroke = color, width = 1.8f))

  /** The follow-up sprout (48×48, D-FollowUp). */
  fun sprout() = listOf(
    Op.C(24f, 24f, 14f, rgbaRaw("#C7A86A", 0.35f), glow = true),
    Op.P("M24,40 C24,32 24,26 24,20", stroke = rgbaRaw("#7A6546"), width = 2.4f),
    Op.P("M24,22 C18,20 15,14 17,8 C22,10 26,15 24,22 Z", fill = rgbaRaw("#C7A86A")),
    Op.P("M24,28 C30,27 34,23 34,17 C29,17 25,21 24,28 Z", fill = rgbaRaw("#6FA585")),
  )

  /** The new leaf after «✓ صليت» (52×52, D-IshaDone). */
  fun newLeaf() = listOf(
    Op.C(26f, 26f, 16f, rgbaRaw("#9BE3B8", 0.4f), glow = true),
    Op.P("M10,30 C18,16 34,14 44,22 C34,34 18,36 10,30 Z", fill = rgbaRaw("#8FD3AE")),
    Op.P("M10,30 C22,26 32,24 44,22", stroke = rgbaRaw("#1D5A43"), width = 1.2f),
    Op.P("M20,26 l3,3 l6,-6", stroke = rgbaRaw("#0F2A20"), width = 2f),
  )

  /** Tasbeeh beads (24×24, filled) — the whisper's medallion. */
  fun beads(color: Int) = listOf(
    Op.C(12f, 12f, 3.2f, color), Op.C(12f, 4.8f, 1.7f, color), Op.C(12f, 19.2f, 1.7f, color),
    Op.C(4.8f, 12f, 1.7f, color), Op.C(19.2f, 12f, 1.7f, color),
  )

  /** The undo countdown ring (20×20). */
  /** D-Comeback header: a glowing sprout with a gold vein (54×54). */
  fun comeback() = listOf(
    Op.C(27f, 27f, 16f, rgbaRaw("#F0CF85", 0.55f), glow = true), // drawn at 1.6 × r: must stay inside the box
    Op.P("M27,46 C27,38 27,32 27,26", stroke = rgbaRaw("#9A7F55"), width = 2.6f),
    Op.P("M27,28 C19,26 15,18 18,10 C25,12 30,19 27,28 Z", fill = rgbaRaw("#8FD3AE")),
    Op.P("M27,28 C23,22 21,16 18,10", stroke = rgbaRaw("#E2BD6B"), width = 1.8f),
    Op.P("M27,34 C35,33 40,27 40,19 C33,19 28,25 27,34 Z", fill = rgbaRaw("#5FB08A")),
  )

  /** D-Sunnah chip: a small two-leaf sprig (40×40). */
  fun sunnahSprig() = listOf(
    Op.P("M20,36 C20,28 20,22 20,16", stroke = rgbaRaw("#9A7F55"), width = 2.4f),
    Op.P("M20,18 C14,16 11,10 13,4 C18,6 21,11 20,18 Z", fill = rgbaRaw("#8FD3AE")),
    Op.P("M20,24 C25,23 28,19 28,14 C24,14 21,18 20,24 Z", fill = rgbaRaw("#C6F2D6")),
    Op.C(28f, 13f, 2.2f, rgbaRaw("#F0CF85")),
  )

  fun ring() = listOf(
    Op.P("M10 2a8 8 0 1 1 0 16a8 8 0 1 1 0 -16", stroke = rgbaRaw("#FFFFFF", 0.18f), width = 2f),
    Op.P("M10 2a8 8 0 1 1 -6.9 12", stroke = rgbaRaw("#F0CF85"), width = 2f),
  )
}

/** A round medallion (glass disc, gold edge, line icon) as a bitmap: the notifications' large icon (D148). */
object Medallion {
  fun bitmap(c: Context, art: List<Op>, px: Int = 192): android.graphics.Bitmap {
    val bmp = android.graphics.Bitmap.createBitmap(px, px, android.graphics.Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.shader = RadialGradient(px * 0.35f, px * 0.3f, px * 0.75f, rgbaRaw("#3B6A55"), rgbaRaw("#14261F"), Shader.TileMode.CLAMP)
    canvas.drawCircle(px / 2f, px / 2f, px / 2f - 2f, paint)
    paint.shader = null
    paint.style = Paint.Style.STROKE
    paint.strokeWidth = px / 40f
    paint.color = rgbaRaw("#F0CF85", 0.7f)
    canvas.drawCircle(px / 2f, px / 2f, px / 2f - 3f, paint)
    val icon = ArtView(c, 24f, 24f, art)
    val size = (px * 0.5f).toInt()
    icon.measure(View.MeasureSpec.makeMeasureSpec(size, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(size, View.MeasureSpec.EXACTLY))
    icon.layout(0, 0, size, size)
    canvas.save()
    canvas.translate((px - size) / 2f, (px - size) / 2f)
    icon.draw(canvas)
    canvas.restore()
    return bmp
  }

  /** The art for a card kind (the same icon as its medallion on the card). */
  fun artFor(kind: String, time: String? = null): List<Op> {
    val gold = rgbaRaw("#F0CF85")
    return when {
      kind == "azkar" -> if (time == "evening") Arts.moon(gold) else Arts.sun(gold)
      kind == "anchor" || kind == "nafl" -> Arts.clock(gold)
      kind == "followup" -> Arts.leafSmall(gold)
      kind == "excused" -> Arts.lotus(rgbaRaw("#F4B6A8"))
      kind == "hadith" -> Arts.hadith(gold)
      kind == "fastback" -> Arts.lantern(gold)
      else -> Arts.speaker(gold)
    }
  }
}
