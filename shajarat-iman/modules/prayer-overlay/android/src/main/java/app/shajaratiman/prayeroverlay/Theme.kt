package app.shajaratiman.prayeroverlay

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import kotlin.math.max
import kotlin.math.min

/**
 * Light mode «حديقة الفجر» (M5) for the native cards and widgets. Colours are written once in night
 * values; in light mode `lc` converts them with the same rules as `toLight` in src/ui/theme.ts
 * (night ground → paper, gold → deep gold-brown, white/grey → dark green ink, leaves deeper).
 */
object Theme {
  @Volatile var light = false

  /** `theme` is the entry's `s.theme`: "night", "light" or "system" (the phone's setting). */
  fun apply(c: Context, theme: String?) {
    light = when (theme) {
      "light" -> true
      "night" -> false
      else -> (c.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES
    }
  }

  fun lc(argb: Int): Int = if (light) toLight(argb) else argb

  private val PAPER = intArrayOf(244, 241, 232)

  fun toLight(argb: Int): Int {
    val a = Color.alpha(argb)
    val hsl = FloatArray(3)
    androidx.core.graphics.ColorUtils.RGBToHSL(Color.red(argb), Color.green(argb), Color.blue(argb), hsl)
    val deg = hsl[0]
    val s = hsl[1]
    val l = hsl[2]
    val o: IntArray = when {
      l < 0.16f -> PAPER
      deg in 28f..58f && s > 0.35f && l > 0.45f -> hsl(36f, 0.75f, max(0.2f, 0.6f - l * 0.5f))
      s < 0.22f || l < 0.28f -> hsl(151f, 0.12f, max(0.1f, 0.98f - l * 1.05f))
      else -> hsl(deg, min(1f, s * 0.95f), if (l > 0.6f) max(0.26f, l - 0.46f) else l * 0.8f)
    }
    return Color.argb(a, o[0], o[1], o[2])
  }

  private fun hsl(h: Float, s: Float, l: Float): IntArray {
    val rgb = androidx.core.graphics.ColorUtils.HSLToColor(floatArrayOf(h, s, l))
    return intArrayOf(Color.red(rgb), Color.green(rgb), Color.blue(rgb))
  }
}
