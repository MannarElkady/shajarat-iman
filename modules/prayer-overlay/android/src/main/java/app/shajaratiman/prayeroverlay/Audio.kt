package app.shajaratiman.prayeroverlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import java.io.File

/** When sound is allowed (F12 §2): no active call; ringer normal and no DND, unless the user opted in. */
object AudioRules {
  fun inCall(c: Context): Boolean {
    val mode = c.getSystemService(AudioManager::class.java).mode
    return mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION
  }

  fun mayPlay(c: Context, onSilent: Boolean): Boolean {
    if (inCall(c)) return false
    if (onSilent) return true
    val ringerNormal = c.getSystemService(AudioManager::class.java).ringerMode == AudioManager.RINGER_MODE_NORMAL
    val dnd = c.getSystemService(NotificationManager::class.java).currentInterruptionFilter
    return ringerNormal && (dnd == NotificationManager.INTERRUPTION_FILTER_ALL || dnd == NotificationManager.INTERRUPTION_FILTER_UNKNOWN)
  }

  /** The per-prayer app gain 0..1 (D144); anything odd plays at full level. */
  fun gain(v: String?): Float = v?.toFloatOrNull()?.takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: 1f

  fun vibrate(c: Context) {
    runCatching {
      c.getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 250, 200, 250), -1))
    }
  }

  fun attributes(onSilent: Boolean, forAlarm: Boolean): AudioAttributes = AudioAttributes.Builder()
    .setUsage(if (onSilent && forAlarm) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_NOTIFICATION_EVENT)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  /** The bundled or user file for a sound choice. */
  fun source(c: Context, sound: String, customPath: String?): Uri? {
    // A picked file is stored by JS as a file:// URI in app storage.
    val path = customPath?.let { if (it.startsWith("file://")) Uri.parse(it).path else it }
    if (!path.isNullOrEmpty() && File(path).exists()) return Uri.fromFile(File(path))
    // A bundled voice (D103): the raw resource voice_<id>.
    if (sound.startsWith("voice:")) {
      val id = c.resources.getIdentifier("voice_" + sound.substring(6), "raw", c.packageName)
      return if (id != 0) Uri.parse("android.resource://${c.packageName}/$id") else null
    }
    val res = when (sound) {
      "full", "short" -> R.raw.adhan_full
      "tone" -> R.raw.tone
      "reminder" -> R.raw.reminder
      else -> return null
    }
    return Uri.parse("android.resource://${c.packageName}/$res")
  }
}

/**
 * The adhan at the prayer time (F12): a `mediaPlayback` foreground service started from the exact
 * alarm, with transient audio focus (other media pauses, then resumes) and a stop action.
 */
class AdhanPlaybackService : Service() {
  companion object {
    const val ACTION_START = "app.shajaratiman.prayeroverlay.ADHAN_START"
    const val ACTION_STOP = "app.shajaratiman.prayeroverlay.ADHAN_STOP"
    private const val CHANNEL = "adhan_playing"
    private const val NOTIF_ID = 7101
    private const val SHORT_MS = 15_000L

    /** Same-process listeners (the overlay card): playing state and 0..1 progress. */
    @Volatile var playing = false
      private set
    var listener: ((playing: Boolean, progress: Float) -> Unit)? = null

    fun start(c: Context, e: Entry) {
      val i = Intent(c, AdhanPlaybackService::class.java).setAction(ACTION_START)
        .putExtra("sound", e.s.optString("sound", "full"))
        .putExtra("customPath", e.s.optString("customPath", ""))
        .putExtra("onSilent", e.s.optString("onSilent") == "1")
        .putExtra("volume", AudioRules.gain(e.s.optString("volume", "1")))
        .putExtra("title", e.str("notifTitle"))
        .putExtra("stop", e.str("stop"))
        .putExtra("channel", e.str("channelPlaying"))
      runCatching { c.startForegroundService(i) }
    }

    fun stop(c: Context) {
      if (!playing) return
      runCatching { c.startService(Intent(c, AdhanPlaybackService::class.java).setAction(ACTION_STOP)) }
    }
  }

  private var player: MediaPlayer? = null
  private var focus: AudioFocusRequest? = null
  private val main = Handler(Looper.getMainLooper())
  private val tick = object : Runnable {
    override fun run() {
      val p = player ?: return
      val d = runCatching { p.duration }.getOrDefault(0)
      val limit = if (shortMode) minOf(SHORT_MS.toInt(), d) else d
      val pos = runCatching { p.currentPosition }.getOrDefault(0)
      listener?.invoke(true, if (limit > 0) pos.toFloat() / limit else 0f)
      main.postDelayed(this, 250)
    }
  }
  private var shortMode = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      finish()
      return START_NOT_STICKY
    }
    val sound = intent?.getStringExtra("sound") ?: "full"
    val onSilent = intent?.getBooleanExtra("onSilent", false) ?: false
    startForegroundNow(intent?.getStringExtra("title") ?: "", intent?.getStringExtra("stop") ?: "Stop", intent?.getStringExtra("channel") ?: "Adhan")
    val uri = AudioRules.source(this, sound, intent?.getStringExtra("customPath"))
    if (uri == null) {
      finish()
      return START_NOT_STICKY
    }
    shortMode = sound == "short"
    val attrs = AudioRules.attributes(onSilent, forAlarm = true)
    val am = getSystemService(AudioManager::class.java)
    focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(attrs).build().also { am.requestAudioFocus(it) }
    try {
      player = MediaPlayer().apply {
        setAudioAttributes(attrs)
        setDataSource(this@AdhanPlaybackService, uri)
        setOnCompletionListener { finish() }
        setOnErrorListener { _, _, _ -> finish(); true }
        val g = intent?.getFloatExtra("volume", 1f) ?: 1f
        setVolume(g, g)
        android.util.Log.i("ShajaratAdhan", "adhan sound=$sound gain=$g")
        prepare()
        start()
      }
      playing = true
      main.post(tick)
      if (shortMode) main.postDelayed({ finish() }, SHORT_MS)
    } catch (_: Exception) {
      finish()
    }
    return START_NOT_STICKY
  }

  private fun startForegroundNow(title: String, stopLabel: String, channelName: String) {
    val nm = getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) == null) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, channelName, NotificationManager.IMPORTANCE_LOW))
    }
    val stopIntent = PendingIntent.getService(
      this, 1, Intent(this, AdhanPlaybackService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val n: Notification = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(title)
      .setLargeIcon(Medallion.bitmap(this, Arts.speaker(rgbaRaw("#F0CF85"))))
      .setColor(rgba("#F0CF85"))
      .setOngoing(true)
      .setSilent(true)
      .addAction(0, stopLabel, stopIntent)
      .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
    } else {
      startForeground(NOTIF_ID, n)
    }
  }

  private fun finish() {
    main.removeCallbacksAndMessages(null)
    runCatching { player?.stop() }
    runCatching { player?.release() }
    player = null
    focus?.let { getSystemService(AudioManager::class.java).abandonAudioFocusRequest(it) }
    focus = null
    playing = false
    listener?.invoke(false, 1f)
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    if (playing) finish()
    super.onDestroy()
  }
}

/** Short sounds without a service: the 3 s reminder chime on later cards, and the ▶ previews in Settings. */
object Sounds {
  private var preview: MediaPlayer? = null
  /** Bumped by every new preview, so an old 15 s timer or completion never stops a newer one. */
  private var previewToken = 0
  private val main = Handler(Looper.getMainLooper())

  /** Settings ▶ / ■ (D-AdhanSound): told when a preview starts (true) and ends (false). Set by the module. */
  @Volatile var onPreviewChange: ((Boolean) -> Unit)? = null

  /**
   * The ~3 s reminder chime (D46), never over the adhan; vibration only when sound is not allowed. `tone` is one of the
   * app's two, `path` the person's own file (which plays at most 10 s), `volume` a part of the phone's level.
   */
  fun chime(c: Context, onSilent: Boolean, tone: String = "reminder", path: String = "", volume: Float = 1f) {
    if (AdhanPlaybackService.playing) return
    if (!AudioRules.mayPlay(c, onSilent)) {
      AudioRules.vibrate(c)
      return
    }
    // A file that is gone (another phone, after a restore) falls back to the app's own chime.
    val uri = AudioRules.source(c, tone.ifEmpty { "reminder" }, path) ?: AudioRules.source(c, "reminder", null) ?: return
    runCatching {
      MediaPlayer().apply {
        setAudioAttributes(AudioRules.attributes(onSilent, forAlarm = false))
        setDataSource(c, uri)
        setOnCompletionListener { it.release() }
        setVolume(volume, volume)
        prepare()
        start()
        if (path.isNotEmpty()) main.postDelayed({ runCatching { if (isPlaying) stop(); release() } }, 10_000)
      }
    }
  }

  /** The card's sound as chosen in Settings: «chime», «vibrate» or «silent». */
  fun card(c: Context, e: Entry, choice: String) {
    when (choice) {
      "chime" -> chime(c, e.str("onSilent") == "1", e.str("tone"), e.str("tonePath"), AudioRules.gain(e.str("chimeVolume")))
      "vibrate" -> AudioRules.vibrate(c)
    }
  }

  /** ▶ in Settings: play a choice for up to 15 s (the full adhan would be long for a preview). */
  fun preview(c: Context, sound: String, customPath: String?, volume: Float = 1f) {
    stopPreview(notify = false) // another row takes over: no "stopped" in between
    val uri = AudioRules.source(c, sound, customPath)
    if (uri == null) {
      onPreviewChange?.invoke(false)
      return
    }
    val token = ++previewToken
    val started = runCatching {
      preview = MediaPlayer().apply {
        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
        setDataSource(c, uri)
        setOnCompletionListener { if (token == previewToken) stopPreview() }
        setOnErrorListener { _, _, _ ->
          if (token == previewToken) stopPreview()
          true
        }
        setVolume(volume.coerceIn(0f, 1f), volume.coerceIn(0f, 1f))
        prepare()
        start()
      }
    }.isSuccess
    if (!started) {
      stopPreview(notify = false)
      onPreviewChange?.invoke(false)
      return
    }
    onPreviewChange?.invoke(true)
    main.postDelayed({ if (token == previewToken) stopPreview() }, 15_000)
  }

  /** Live level while the slider is dragged (D144): the playing preview follows it. */
  fun setPreviewVolume(volume: Float) {
    val v = volume.coerceIn(0f, 1f)
    runCatching { preview?.setVolume(v, v) }
  }

  /** Stop the preview; `notify` = tell Settings so ■ turns back into ▶. */
  fun stopPreview(notify: Boolean = true) {
    val had = preview != null
    runCatching { preview?.stop() }
    runCatching { preview?.release() }
    preview = null
    if (notify && had) onPreviewChange?.invoke(false)
  }
}
