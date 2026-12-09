package app.shajaratiman.prayeroverlay

import android.content.Context
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper

/**
 * Ayah-by-ayah recitation (M11, D119): one MP3 per ayah from EveryAyah (https://everyayah.com), no account and no key.
 * The address is built from the reciter's folder and the zero-padded surah/ayah numbers («001003.mp3»).
 * One ayah plays at a time; a new play or stop replaces/ends it.
 */
object Recitation {
  /** state: loading | playing | ended | error; code (only for error): network | failed. */
  @Volatile var onState: ((state: String, key: String, code: String) -> Unit)? = null

  private val main = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var token = 0 // bumped by every play/stop: older work is dropped

  fun urlFor(verseKey: String, folder: String): String? {
    val parts = verseKey.split(":")
    val surah = parts.getOrNull(0)?.toIntOrNull() ?: return null
    val ayah = parts.getOrNull(1)?.toIntOrNull() ?: return null
    if (surah !in 1..114 || ayah < 1 || !Regex("[A-Za-z0-9_]+").matches(folder)) return null
    return "https://everyayah.com/data/$folder/%03d%03d.mp3".format(surah, ayah)
  }

  fun play(c: Context, verseKey: String, folder: String) {
    stop(notify = false)
    val my = ++token
    val url = urlFor(verseKey, folder)
    if (url == null || AudioRules.inCall(c.applicationContext)) return emit("error", verseKey, "failed")
    emit("loading", verseKey, "")
    start(url, verseKey, my)
  }

  fun stop(notify: Boolean = true) {
    token++
    val p = player
    player = null
    runCatching { p?.stop() }
    runCatching { p?.release() }
    if (p != null && notify) emit("ended", "", "")
  }

  private fun start(url: String, key: String, my: Int) {
    val p = MediaPlayer()
    player = p
    p.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
    var ready = false
    p.setOnPreparedListener { if (my == token) { ready = true; it.start(); emit("playing", key, "") } }
    // No answer in 12 s (offline, or a dead connection): say so instead of loading forever.
    main.postDelayed({
      if (my == token && !ready) { stop(notify = false); emit("error", key, "network") }
    }, 12_000)
    p.setOnCompletionListener { if (my == token) { stop(notify = false); emit("ended", key, "") } }
    p.setOnErrorListener { _, _, _ ->
      if (my == token) { stop(notify = false); emit("error", key, "network") }
      true
    }
    runCatching {
      p.setDataSource(url)
      p.prepareAsync()
    }.onFailure { stop(notify = false); emit("error", key, "failed") }
  }

  private fun emit(state: String, key: String, code: String) {
    val cb = onState ?: return
    if (Looper.myLooper() == Looper.getMainLooper()) cb(state, key, code) else main.post { cb(state, key, code) }
  }
}
