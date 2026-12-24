package app.shajaratiman.prayeroverlay

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Settings

/** An exact alarm fired: show the prayer card (or the notification fallback). */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    if (intent.action == MuteWindow.ACTION_END) {
      MuteWindow.endNow(c)
      return
    }
    Scheduler.register(c) // one alarm is used up: let the next stored entry in
    val e = Store.entry(c, intent.getStringExtra(Scheduler.EXTRA_ID) ?: return) ?: return
    if (e.kind == "mute") { // «صمت الصلاة»: starts after the adhan, never during it
      MuteWindow.onStart(c, e)
      return
    }
    // A prayer card is due: any silence still open ends first, so the adhan is never muted.
    if (e.kind == "adhan") MuteWindow.endNow(c)
    val now = System.currentTimeMillis()
    if (Store.isLogged(c, e.key) || now >= e.windowEndMs) return // answered, or the time has ended
    if (e.kind == "tasbeeh" || e.kind in Overlay.GENTLE) {
      fireGentle(c, e)
      return
    }
    if (e.kind == "live") { // the always-on display: the next prayer until its time
      if (!Fallback.liveDismissed(c, e)) Fallback.postLive(c, e)
      return
    }
    if (e.kind == "friday") { // «ساعة الإجابة»: a quiet notification until Maghrib
      Fallback.postFriday(c, e)
      return
    }
    if (e.kind == "quran") {
      Fallback.postQuran(c, e) // a normal notification, never a card or a sound of its own
      return
    }
    val locked = c.getSystemService(KeyguardManager::class.java).isKeyguardLocked
    val overlay = Settings.canDrawOverlays(c)
    // The card is created even when the phone is locked: it waits behind the lock screen and is there
    // on unlock (owner, 2026-12-02). The notification shows on the lock screen meanwhile.
    fire(c, e, overlay = overlay)
    if (overlay && locked) Fallback.post(c, e)
  }

  companion object {
    /**
     * The azkar card and the tasbeeh whisper (M12). Standalone: never answered, nothing recorded. The tasbeeh line is
     * silent and has no notification; the azkar card never replaces a prayer card (a notification instead).
     */
    fun fireGentle(c: Context, e: Entry) {
      if (e.kind == "tasbeeh") return Overlay.whisper(c, e)
      val locked = c.getSystemService(KeyguardManager::class.java).isKeyguardLocked
      // «أيام العذر» / «حديث اليوم» (D172): silent; the card, or the phone's notification with the same two buttons.
      if (e.kind == "excused" || e.kind == "hadith") {
        if (Settings.canDrawOverlays(c) && !Overlay.isPrayerShowing()) {
          Overlay.show(c, e)
          if (locked) Fallback.postGentle(c, e)
        } else {
          Fallback.postGentle(c, e)
        }
        return
      }
      if (Settings.canDrawOverlays(c) && !Overlay.isPrayerShowing()) {
        Overlay.show(c, e)
        when (e.s.optString("azkarSound")) {
          "chime" -> Sounds.chime(c, false)
          "vibrate" -> AudioRules.vibrate(c)
        }
        if (locked) Fallback.postAzkar(c, e)
      } else {
        Fallback.postAzkar(c, e) // no permission, or a prayer card is up: a normal notification that opens the in-app list
      }
    }

    /** Show the card and play its sound. Shared with the dev preview so both follow the same rules. */
    fun fire(c: Context, e: Entry, overlay: Boolean) {
      if (e.kind == "tasbeeh" || e.kind in Overlay.GENTLE) return fireGentle(c, e)
      // F12: the adhan on the first card only; every later card plays the ~3 s chime (D46).
      val onSilent = e.s.optString("onSilent") == "1"
      val sound = e.s.optString("sound", "full")
      val adhanPlays = e.kind == "adhan" && sound != "silent" && AudioRules.mayPlay(c, onSilent)
      if (overlay) Overlay.show(c, e, playing = adhanPlays) else Fallback.post(c, e)
      when {
        adhanPlays -> AdhanPlaybackService.start(c, e)
        e.kind == "adhan" -> AudioRules.vibrate(c)
        // Duha / Qiyam: silent by default (owner), or the short chime / a vibration when chosen.
        e.kind == "nafl" && e.s.optString("naflSound") == "chime" -> Sounds.chime(c, onSilent)
        e.kind == "nafl" && e.s.optString("naflSound") == "vibrate" -> AudioRules.vibrate(c)
        e.kind == "nafl" -> {}
        // The follow-up's own sound (D101): chime (default), vibrate or silent.
        e.kind == "followup" && e.s.optString("followSound") == "vibrate" -> AudioRules.vibrate(c)
        e.kind == "followup" && e.s.optString("followSound") == "silent" -> {}
        else -> Sounds.chime(c, onSilent)
      }
    }
  }
}

/** A notification button was tapped. */
class ActionReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    // The entry travels with the button (the stored list only keeps future alarms); the stored one is the fallback.
    val e = intent.getStringExtra(Fallback.EXTRA_ENTRY)?.let { runCatching { Entry.from(org.json.JSONObject(it)) }.getOrNull() }
      ?: Store.entry(c, intent.getStringExtra(Fallback.EXTRA_ID) ?: return)
      ?: return
    when (val status = intent.getStringExtra(Fallback.EXTRA_STATUS)) {
      "close" -> {
        Fallback.cancel(c, e)
        AdhanPlaybackService.stop(c)
      }
      "dismiss" -> Fallback.cancel(c, e)
      null -> {}
      else -> {
        // «صليت» / «لاحقًا» on the notification also stops the adhan, like the card's buttons do (F12).
        AdhanPlaybackService.stop(c)
        Answers.record(c, e, status, "notification")
        Overlay.dismissFor(c, e.key) // answered from the lock-screen notification: the waiting card goes too
        if (e.prayer == "isha" && status != "qada_pending") Fallback.postStory(c, e)
      }
    }
  }
}

/** Alarms are lost on reboot and on an app update, and must follow time / timezone changes. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, intent: Intent) {
    Scheduler.scheduleStored(c)
    MuteWindow.rearm(c)
    Widgets.updateAll(c) // a new day or clock: redraw and re-arm the widget alarm
  }
}
