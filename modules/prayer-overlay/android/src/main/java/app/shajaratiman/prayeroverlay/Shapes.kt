package app.shajaratiman.prayeroverlay

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.view.View
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject

/**
 * The drawings of the living tree's parts, made from `pictures.ts` (assets/art.json, tools/art-export). They are
 * painted on a bitmap: the soft glows need a software canvas.
 */
object Shapes {
  private var all: JSONObject? = null

  private fun art(c: Context, name: String): JSONObject {
    val o = all ?: JSONObject(c.assets.open("art.json").bufferedReader().use { it.readText() }).also { all = it }
    return o.getJSONObject(name)
  }

  private fun color(s: String): Int {
    if (s.startsWith("#")) return Color.parseColor(s)
    val n = s.substringAfter('(').substringBefore(')').split(',').map { it.trim().toFloat() }
    val a = if (n.size > 3) n[3] else 1f
    return Color.argb((a.coerceIn(0f, 1f) * 255).toInt(), n[0].toInt(), n[1].toInt(), n[2].toInt())
  }

  private fun shade(p: Paint, value: Any) {
    p.shader = null
    if (value is String) {
      p.color = color(value)
      return
    }
    val o = value as JSONObject
    val list = o.getJSONArray("colors")
    val colors = IntArray(list.length()) { color(list.getString(it)) }
    fun at(a: JSONArray, i: Int) = a.getDouble(i).toFloat()
    p.color = Color.BLACK
    p.shader = if (o.has("from")) {
      val f = o.getJSONArray("from")
      val t = o.getJSONArray("to")
      LinearGradient(at(f, 0), at(f, 1), at(t, 0), at(t, 1), colors, null, Shader.TileMode.CLAMP)
    } else {
      val m = o.getJSONArray("center")
      RadialGradient(at(m, 0), at(m, 1), maxOf(0.01f, o.getDouble("radius").toFloat()), colors, null, Shader.TileMode.CLAMP)
    }
  }

  private fun paintOf(value: Any, width: Float?): Paint {
    val p = Paint(Paint.ANTI_ALIAS_FLAG)
    shade(p, value)
    if (width != null) {
      p.style = Paint.Style.STROKE
      p.strokeWidth = width
      p.strokeCap = Paint.Cap.ROUND
      p.strokeJoin = Paint.Join.ROUND
    }
    return p
  }

  /** Paints drawing `name` in its own box on `cv`. */
  fun draw(c: Context, cv: Canvas, name: String) {
    val list = art(c, name).getJSONArray(if (Theme.light) "day" else "night")
    for (i in 0 until list.length()) {
      val s = list.getJSONObject(i)
      // One shape Android cannot read is left out: it must not cost the whole picture.
      val path = runCatching { PathParser.createPathFromPathData(s.getString("d")) }.getOrNull() ?: continue
      val width = s.optDouble("width", 1.0).toFloat()
      val faded = s.has("opacity")
      if (faded) cv.saveLayerAlpha(null, (s.getDouble("opacity") * 255).toInt())
      s.optJSONObject("glow")?.let { g ->
        val p = paintOf(g.getString("color"), if (s.has("stroke")) width else null)
        // The radius whose blur matches the app's sigma.
        p.maskFilter = BlurMaskFilter(maxOf(0.1f, (g.getDouble("blur").toFloat() - 0.5f) / 0.57735f), BlurMaskFilter.Blur.NORMAL)
        cv.drawPath(path, p)
      }
      if (s.has("fill")) cv.drawPath(path, paintOf(s.get("fill"), null))
      if (s.has("stroke")) cv.drawPath(path, paintOf(s.get("stroke"), width))
      if (faded) cv.restore()
    }
  }

  /** Drawing `name` filling `w` × `h` pixels: cut like `xMax YMin slice`. */
  fun bitmap(c: Context, name: String, w: Int, h: Int): Bitmap {
    val o = art(c, name)
    val bw = o.getDouble("w").toFloat()
    val bh = o.getDouble("h").toFloat()
    val b = Bitmap.createBitmap(maxOf(1, w), maxOf(1, h), Bitmap.Config.ARGB_8888)
    val cv = Canvas(b)
    val k = maxOf(w / bw, h / bh)
    cv.translate(w - bw * k, 0f)
    cv.scale(k, k)
    draw(c, cv, name)
    return b
  }
}

/** A drawing that fills the view, painted once for each size. `mirror`: left to right. */
class ShapeView(context: Context, private val name: String, private val mirror: Boolean = false) : View(context) {
  private var picture: Bitmap? = null

  override fun onDraw(canvas: Canvas) {
    if (width <= 0 || height <= 0) return
    val b = picture?.takeIf { it.width == width && it.height == height } ?: Shapes.bitmap(context, name, width, height).also { picture = it }
    canvas.save()
    if (mirror) canvas.scale(-1f, 1f, width / 2f, 0f)
    canvas.drawBitmap(b, 0f, 0f, null)
    canvas.restore()
  }
}
