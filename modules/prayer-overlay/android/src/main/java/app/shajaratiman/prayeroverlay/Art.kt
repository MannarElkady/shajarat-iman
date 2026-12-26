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
}

class ArtView(context: Context, private val vbW: Float, private val vbH: Float, private val ops: List<Op>) : View(context) {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val cache = HashMap<String, Path>()

  private fun path(d: String) = cache.getOrPut(d) { PathParser.createPathFromPathData(d) }

  override fun onDraw(canvas: Canvas) {
    canvas.save()
    canvas.scale(width / vbW, height / vbH)
    for (op in ops) {
      when (op) {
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
      }
    }
    canvas.restore()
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
  fun check(color: Int) = listOf(Op.P("M20 6 9 17l-5-5", stroke = color, width = 2.2f))

  fun close(color: Int) = listOf(Op.P("M7 7l10 10M17 7L7 17", stroke = color, width = 1.8f))

  /** Tasbeeh beads (24×24, filled) — the whisper's medallion. */
  fun beads(color: Int) = listOf(
    Op.C(12f, 12f, 3.2f, color), Op.C(12f, 4.8f, 1.7f, color), Op.C(12f, 19.2f, 1.7f, color),
    Op.C(4.8f, 12f, 1.7f, color), Op.C(19.2f, 12f, 1.7f, color),
  )

  /** The undo countdown ring (20×20). */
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
      kind == "excused" -> Arts.lotus(rgbaRaw("#F4B6A8"))
      kind == "hadith" -> Arts.hadith(gold)
      kind == "fastback" -> Arts.lantern(gold)
      else -> Arts.speaker(gold)
    }
  }

  /** The medallion of a card kind: a drawing of the tree where its card has one. */
  fun forKind(c: Context, kind: String, time: String? = null, comeback: Boolean = false): android.graphics.Bitmap =
    when {
      comeback -> tree(c, "mark_back")
      kind == "followup" -> tree(c, "mark_bud")
      else -> bitmap(c, artFor(kind, time))
    }

  private fun tree(c: Context, name: String, px: Int = 192): android.graphics.Bitmap {
    val bmp = bitmap(c, emptyList(), px)
    val size = (px * 0.875f).toInt()
    Canvas(bmp).drawBitmap(Shapes.bitmap(c, name, size, size), (px - size) / 2f, (px - size) / 2f, null)
    return bmp
  }
}
