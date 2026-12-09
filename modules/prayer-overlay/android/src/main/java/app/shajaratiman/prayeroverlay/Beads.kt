package app.shajaratiman.prayeroverlay

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.view.View

/**
 * The small misbaha of one dhikr (design §٣٨ A): a thread with up to 11 beads; counted beads gather at the start
 * side and glow. A hundred turns the same 11 beads round (done = round(n × beads / total)).
 */
class BeadsView(c: Context, private val total: Int) : View(c) {
  var n = 0
    set(v) { field = v.coerceIn(0, total); invalidate() }

  private val thread = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFF9B7B4F.toInt() }
  private val on = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFF0CF85.toInt() }
  private val onRing = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFFFFF3C4.toInt() }
  private val off = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF1D3A2E.toInt() }
  private val offRing = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0x8CF0CF85.toInt() }
  private val path = Path()

  override fun onMeasure(w: Int, h: Int) {
    val d = resources.displayMetrics.density
    setMeasuredDimension((96 * d).toInt(), (18 * d).toInt())
  }

  override fun onDraw(canvas: Canvas) {
    val d = resources.displayMetrics.density
    val w = width.toFloat()
    val beads = total.coerceIn(1, 11)
    val done = if (total <= 11) n else Math.round(n.toFloat() * beads / total)
    val x0 = 6f * d
    val x1 = w - 6f * d
    val step = (x1 - x0) / beads
    thread.strokeWidth = 1.2f * d
    on.style = Paint.Style.FILL
    onRing.strokeWidth = 0.9f * d
    offRing.strokeWidth = 0.9f * d
    path.reset()
    path.moveTo(x0, 9f * d)
    path.quadTo((x0 + x1) / 2f, 13f * d, x1, 9f * d)
    canvas.drawPath(path, thread)
    val rtl = layoutDirection == LAYOUT_DIRECTION_RTL
    for (i in 0 until beads) {
      val lit = i < done
      val left = if (lit) x0 + 3f * d + i * step else x0 + 3f * d + (beads - 1 - (i - done)) * step * 0.82f + (if (done > 0) step * 0.6f else 0f)
      val cx = if (rtl) w - left else left
      canvas.drawCircle(cx, 9.5f * d, 4.4f * d, if (lit) on else off)
      canvas.drawCircle(cx, 9.5f * d, 4.4f * d, if (lit) onRing else offRing)
    }
  }
}
