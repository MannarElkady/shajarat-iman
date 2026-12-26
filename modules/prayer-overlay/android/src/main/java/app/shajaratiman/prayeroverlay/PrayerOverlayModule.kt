package app.shajaratiman.prayeroverlay

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS API of the prayer overlay (F10). Entries are JSON strings built by JS. */
class PrayerOverlayModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context is not available" }

  override fun definition() = ModuleDefinition {
    Name("PrayerOverlay")

    /** Settings ▶ / ■: `{ playing: Boolean }` when a sound preview starts or ends (D-AdhanSound). */
    Events("onPreviewChange", "onRecitation")

    OnCreate {
      Sounds.onPreviewChange = { playing ->
        this@PrayerOverlayModule.sendEvent("onPreviewChange", mapOf("playing" to playing))
      }
      Recitation.onState = { state, key, code ->
        this@PrayerOverlayModule.sendEvent("onRecitation", mapOf("state" to state, "key" to key, "code" to code))
      }
    }

    OnDestroy {
      Sounds.onPreviewChange = null
      Recitation.onState = null
    }

    // How far the screen is turned from upright, in degrees: the compass measures from the top of the phone.
    Function("screenTurn") {
      val displays = context.getSystemService(android.content.Context.DISPLAY_SERVICE) as android.hardware.display.DisplayManager
      (displays.getDisplay(android.view.Display.DEFAULT_DISPLAY)?.rotation ?: 0) * 90
    }

    Function("canDrawOverlays") { Settings.canDrawOverlays(context) }

    Function("canScheduleExact") { Scheduler.canExact(context) }

    Function("openOverlaySettings") {
      val i = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(i)
    }

    /** Replace every scheduled card with these entries (JSON array). Returns how many are pending. */
    Function("scheduleAlarms") { json: String, channelName: String ->
      Fallback.ensureChannel(context, channelName)
      Scheduler.replaceAll(context, json)
      val now = System.currentTimeMillis()
      Store.entries(context).count { it.atMs > now && !Store.isLogged(context, it.key) }
    }

    Function("cancelAll") { Scheduler.cancelAll(context) }

    /** Is this app free to work in the background («Unrestricted» battery use)? Only read: asking for it is restricted by Play. */
    Function("batteryAllowed") {
      context.getSystemService(android.os.PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName)
    }

    /** The app's own system page, where Battery is. */
    Function("openBatterySettings") {
      val i = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(i)
    }

    /** The always-on display (Android 16+): may this app post Live Updates, and the system page that turns them on. */
    Function("liveUpdatesAllowed") { Fallback.liveAllowed(context) }
    Function("openLiveSettings") { Fallback.openLiveSettings(context) }

    /** «صمت الصلاة»: whether Android lets this app change the ringer (Do Not Disturb access). */
    Function("muteCanChange") { MuteWindow.canChange(context) }

    /** The time (ms) the phone is kept quiet until by this feature, or 0. */
    Function("muteUntil") { MuteWindow.activeUntil(context).toDouble() }

    /** The «أعِده الآن» button: ends a silence this feature started. */
    Function("endMute") { MuteWindow.endNow(context) }

    Function("openPolicySettings") {
      val i = Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(i)
    }

    /** Answers recorded while the app was closed, as a JSON array; the queue is emptied. */
    Function("drainAnswers") { Store.drainAnswers(context) }

    /** Azkar lists finished on the card ("date|morning" / "date|evening"), as a JSON array; the queue is emptied. */
    Function("drainAzkar") { Store.drainAzkar(context) }

    /** Keys ("date|prayer") JS already knows are recorded, so their cards never show. */
    Function("markLogged") { keys: List<String> -> keys.forEach { Store.markLogged(context, it) } }

    /** Make-ups done ("date|prayer"): the reminder strip skips them. */
    Function("markMadeUp") { keys: List<String> -> Store.setMadeUp(context, keys) }

    /** Keys actually prayed: used by the comeback card. */
    Function("markPrayed") { keys: List<String> -> keys.forEach { Store.markPrayed(context, it) } }

    /** Development: show one entry's card right now (for screenshots and tests). */
    Function("preview") { json: String ->
      val e = Entry.from(org.json.JSONObject(json))
      if (e.kind == "live") return@Function Fallback.postLive(context, e)
      // Same rule as a real alarm: without the overlay permission the notification is shown.
      AlarmReceiver.fire(context, e, overlay = android.provider.Settings.canDrawOverlays(context))
    }

    /** ▶ in Settings → adhan sound (full / short / tone / reminder, or a picked file). */
    Function("previewSound") { sound: String, customPath: String?, volume: Double? -> Sounds.preview(context, sound, customPath, (volume ?: 1.0).toFloat()) }
    Function("setPreviewVolume") { volume: Double -> Sounds.setPreviewVolume(volume.toFloat()) }

    /** ■ in Settings, and leaving that screen: stops only the preview, never a real adhan. */
    Function("stopPreview") { Sounds.stopPreview() }

    Function("stopSound") {
      Sounds.stopPreview()
      AdhanPlaybackService.stop(context)
    }

    /** Ayah recitation (M11): one ayah, from EveryAyah; progress comes back as `onRecitation`. */
    Function("playAyah") { verseKey: String, reciter: String -> Recitation.play(context, verseKey, reciter) }

    Function("stopAyah") { Recitation.stop() }

    /**
     * Restarts the JavaScript side in place (a new text direction needs a fresh layout, F08). The app stays open:
     * the process and the activity are kept. Release builds have expo-updates disabled, so `Updates.reloadAsync`
     * cannot do this there.
     */
    Function("reloadApp") {
      val host = (context.applicationContext as? com.facebook.react.ReactApplication)?.reactHost
        ?: return@Function false
      android.os.Handler(android.os.Looper.getMainLooper()).post { host.reload("direction") }
      true
    }

    Function("dismiss") { Overlay.dismiss(context) }

    /** The home-screen widgets' data (D98); both widgets redraw at once. */
    Function("setWidgetData") { json: String -> Widgets.save(context, json) }
  }
}
