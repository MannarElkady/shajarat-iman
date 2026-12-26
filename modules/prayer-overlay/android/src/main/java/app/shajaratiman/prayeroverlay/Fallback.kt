package app.shajaratiman.prayeroverlay

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * The actionable notification (F07): used when the card can't be drawn (no overlay permission,
 * or the phone is locked). Its buttons record the answer exactly like the card does.
 */
object Fallback {
  const val CHANNEL = "prayer_cards"
  private const val QUIET_CHANNEL = "prayer_cards_quiet"
  const val ACTION = "app.shajaratiman.prayeroverlay.ANSWER"
  const val EXTRA_ID = "entryId"
  const val EXTRA_STATUS = "status"
  /** The whole entry: the app re-plans its alarms (and drops past ones) every time it opens, so the button must not depend on the stored list. */
  const val EXTRA_ENTRY = "entry"
  /** F07: the quiet channel of the story reminder. */
  private const val STORY_CHANNEL = "gentle"
  /** The always-on display: one notification, replaced at each prayer. */
  private const val LIVE_CHANNEL = "next_prayer"
  private const val LIVE_ID = 0x5A1A7

  /** Opens the app on tonight's story (it decides: reader, make-up sheet or Journey). */
  fun tonightIntent(c: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("shajaratiman://tonight"))
      .setPackage(c.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  /** Opens the app's make-up list (it only reminds here; the make-up is registered in the app, D27). */
  fun makeUpIntent(c: Context): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("shajaratiman://makeup"))
      .setPackage(c.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  private fun story(c: Context, e: Entry, title: String, text: String, action: String?) {
    val nm = c.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(STORY_CHANNEL, e.str("storyChannel").ifEmpty { "Story" }, NotificationManager.IMPORTANCE_DEFAULT),
    )
    val open = PendingIntent.getActivity(c, 1, tonightIntent(c), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val b = NotificationCompat.Builder(c, STORY_CHANNEL)
      .setSmallIcon(c.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(text)
      .setColor(rgbaRaw("#F0CF85"))
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setAutoCancel(true)
      .setContentIntent(open)
    if (action != null) b.addAction(0, action, open)
    runCatching { NotificationManagerCompat.from(c).notify("story|${e.date}".hashCode(), b.build()) }
  }

  /** The azkar notification (M12): swipeable, never ongoing; a tap opens the in-app list. Nothing is recorded. */
  fun postAzkar(c: Context, e: Entry) {
    val nm = c.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(NotificationChannel("azkar", e.str("channelName").ifEmpty { "Azkar" }, NotificationManager.IMPORTANCE_DEFAULT))
    val open = PendingIntent.getActivity(
      c,
      e.key.hashCode(),
      Intent(Intent.ACTION_VIEW, Uri.parse(e.str("link"))).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val left = e.windowEndMs - System.currentTimeMillis()
    val b = NotificationCompat.Builder(c, "azkar")
      .setSmallIcon(c.applicationInfo.icon)
      .setContentTitle(e.str("notifTitle"))
      .setContentText(e.str("notifBody"))
      .setColor(rgbaRaw("#F0CF85"))
      .setLargeIcon(Medallion.bitmap(c, Medallion.artFor("azkar", e.str("time"))))
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setSilent(e.str("show") == "notification")
      .setAutoCancel(true)
      .setContentIntent(open)
    if (left > 0) b.setTimeoutAfter(left)
    runCatching { NotificationManagerCompat.from(c).notify(e.key.hashCode(), b.build()) }
  }

  /**
   * «أيام العذر» / «حديث اليوم» as the phone's notification (D172): no overlay permission, a prayer card is up, or the phone is
   * locked. The first button opens the app's link (ends the days / the hadith page), the second closes it. Silent («أيام العذر»
   * quiet like before), gone by itself when its time ends.
   */
  fun postGentle(c: Context, e: Entry) {
    val nm = c.getSystemService(NotificationManager::class.java)
    // The two daily questions («أيام العذر», «هل عدت إلى الصيام؟») are quiet and answer with yes and no.
    val excused = e.kind == "excused" || e.kind == "fastback"
    val channel = if (e.kind == "fastback") "fast_question" else if (excused) "pause_question" else "daily_hadith"
    nm.createNotificationChannel(
      NotificationChannel(channel, e.str("channelName").ifEmpty { channel }, if (excused) NotificationManager.IMPORTANCE_LOW else NotificationManager.IMPORTANCE_DEFAULT),
    )
    val open = PendingIntent.getActivity(
      c,
      e.key.hashCode(),
      Intent(Intent.ACTION_VIEW, Uri.parse(e.str("link"))).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val launch = c.packageManager.getLaunchIntentForPackage(c.packageName)?.let {
      PendingIntent.getActivity(c, ("launch" + e.key).hashCode(), it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    val left = e.windowEndMs - System.currentTimeMillis()
    val b = NotificationCompat.Builder(c, channel)
      .setSmallIcon(c.applicationInfo.icon)
      .setContentTitle(e.str("notifTitle"))
      .setContentText(e.str("notifBody"))
      .setStyle(NotificationCompat.BigTextStyle().bigText(e.str("notifBody")))
      .setColor(rgbaRaw(if (e.kind == "excused") "#F4B6A8" else "#F0CF85"))
      .setLargeIcon(Medallion.bitmap(c, Medallion.artFor(e.kind)))
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setSilent(true)
      .setAutoCancel(true)
      .setContentIntent(if (excused) launch ?: open else open)
      .addAction(0, e.str(if (excused) "yes" else "read"), open)
      .addAction(0, e.str(if (excused) "no" else "ok"), action(c, e, "dismiss"))
    if (left > 0) b.setTimeoutAfter(left)
    runCatching { NotificationManagerCompat.from(c).notify(notifId(e), b.build()) }
  }

  /** «ساعة الإجابة»: the hadith, «read» (opens its page) and «ok»; gone by itself at Maghrib. */
  fun postFriday(c: Context, e: Entry) {
    val nm = c.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(NotificationChannel("friday_hour", e.str("channelName").ifEmpty { "Friday" }, NotificationManager.IMPORTANCE_DEFAULT))
    val open = PendingIntent.getActivity(
      c,
      e.key.hashCode(),
      Intent(Intent.ACTION_VIEW, Uri.parse(e.str("link"))).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val left = e.windowEndMs - System.currentTimeMillis()
    val b = NotificationCompat.Builder(c, "friday_hour")
      .setSmallIcon(c.applicationInfo.icon)
      .setContentTitle(e.str("notifTitle"))
      .setContentText(e.str("notifBody"))
      .setStyle(NotificationCompat.BigTextStyle().bigText(e.str("notifBody")))
      .setColor(rgbaRaw("#F0CF85"))
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setAutoCancel(true)
      .setContentIntent(open)
      .addAction(0, e.str("read"), open)
      .addAction(0, e.str("ok"), action(c, e, "dismiss"))
    if (left > 0) b.setTimeoutAfter(left)
    runCatching { NotificationManagerCompat.from(c).notify(notifId(e), b.build()) }
  }

  /**
   * The always-on display (design 44): the next prayer as an Android 16 Live Update — a silent, ongoing notification that the
   * phone promotes to the always-on display, the lock screen and a status-bar chip. It is posted 30 minutes before the prayer
   * and disappears by itself at it. There is no chronometer on purpose: from `when` alone the system writes the time left in
   * minutes. Older Android shows it as a quiet
   * ongoing notification.
   */
  fun postLive(c: Context, e: Entry) {
    val left = e.windowEndMs - System.currentTimeMillis()
    if (left <= 0) return
    // The phone's language, not the app's; the app's when the phone speaks neither.
    val lang = android.content.res.Resources.getSystem().configuration.locales[0].language
    fun say(key: String) = e.str("${key}_$lang").ifEmpty { e.str("${key}_${if (e.rtl) "ar" else "en"}") }
    // «أقل من ٢٠ دقيقة»: true until the next step, even if the phone delays that alarm.
    val steps = liveSteps(e)
    val lead = steps.first()
    val step = steps.last { left <= it * 60_000L || it == lead }
    steps.firstOrNull { it < step }?.let { Scheduler.fireAt(c, e.id, e.windowEndMs - it * 60_000L) }
    val look = LIVE_LOOK[e.prayer] ?: Look(R.drawable.ic_live_tree, "#6B5B1F", "#F0CF85")
    // Samsung draws the sign white on this colour, so it is deep. The line inside is pale on a dark phone.
    val color = rgbaRaw(look.deep)
    val night = c.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK == android.content.res.Configuration.UI_MODE_NIGHT_YES
    val line = if (night) rgbaRaw(look.pale) else color
    val nm = c.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(LIVE_CHANNEL, say("channelName").ifEmpty { "Next prayer" }, NotificationManager.IMPORTANCE_DEFAULT).apply {
        setSound(null, null)
        enableVibration(false)
        setShowBadge(false)
      },
    )
    val launch = c.packageManager.getLaunchIntentForPackage(c.packageName)?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val b = NotificationCompat.Builder(c, LIVE_CHANNEL)
      .setSmallIcon(look.icon)
      .setContentTitle(say("title"))
      .setContentText(say("left$step"))
      .setColor(color)
      // Opened: a leaf on the time left, in three equal parts.
      .setStyle(
        NotificationCompat.ProgressStyle()
          .setProgressSegments(List(3) { NotificationCompat.ProgressStyle.Segment(lead / 3).setColor(line) })
          .setProgressTrackerIcon(androidx.core.graphics.drawable.IconCompat.createWithBitmap(leafBadge(c, color)))
          .setProgress((lead - (left / 60_000L).toInt()).coerceIn(0, lead)),
      )
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(true)
      .setWhen(e.windowEndMs)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setRequestPromotedOngoing(true)
      .setTimeoutAfter(left)
      // One UI only shows apps on Samsung's own list; this field asks it to show a Live Update from any app. Do not add
      // `android.ongoingActivityNoti.style`: it sends the notification back through that list.
      .addExtras(android.os.Bundle().apply { putBoolean("android.ongoingActivityNoti.automation", true) })
    if (launch != null) {
      b.setContentIntent(PendingIntent.getActivity(c, LIVE_ID, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    }
    val n = b.build()
    runCatching { NotificationManagerCompat.from(c).notify(LIVE_ID, n) }
    if (Build.VERSION.SDK_INT >= 36) { // the real answer, for adb logcat -s ShajaratLive
      runCatching {
        Log.i("ShajaratLive", "promotable=${n.hasPromotableCharacteristics()} allowed=${nm.canPostPromotedNotifications()} promotedFlag=${(n.flags and android.app.Notification.FLAG_PROMOTED_ONGOING) != 0}")
      }
    }
  }

  /** A white leaf on a disc of the prayer's deep colour, as Samsung draws the sign. */
  private fun leafBadge(c: Context, color: Int): android.graphics.Bitmap {
    val size = 96
    val out = android.graphics.Bitmap.createBitmap(size, size, android.graphics.Bitmap.Config.ARGB_8888)
    val canvas = android.graphics.Canvas(out)
    val p = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG)
    p.color = color
    canvas.drawCircle(48f, 48f, 48f, p)
    androidx.core.content.ContextCompat.getDrawable(c, R.drawable.ic_live_leaf)?.mutate()?.apply {
      setTint(android.graphics.Color.WHITE)
      setBounds(20, 20, 76, 76)
      draw(canvas)
    }
    return out
  }

  /** Minutes before the prayer at which the second line changes: the chosen time first (`liveSteps` in liveNext.ts). */
  private fun liveSteps(e: Entry): List<Int> {
    val lead = e.str("leadMin").toIntOrNull() ?: 30
    return listOf(lead) + listOf(45, 30, 20, 10, 5).filter { it < lead }
  }

  private class Look(val icon: Int, val deep: String, val pale: String)

  /** Each prayer's sign and the colour of its sky: deep behind the white sign, pale for a line on a dark ground. */
  private val LIVE_LOOK = mapOf(
    "fajr" to Look(R.drawable.ic_live_fajr, "#4F5FB0", "#B9C4F5"),
    "dhuhr" to Look(R.drawable.ic_live_dhuhr, "#8A6418", "#F7DE9A"),
    "asr" to Look(R.drawable.ic_live_asr, "#A85A1C", "#F2B978"),
    "maghrib" to Look(R.drawable.ic_live_maghrib, "#A8483A", "#F4B6A8"),
    "isha" to Look(R.drawable.ic_live_isha, "#2F5F96", "#9FC3F0"),
  )

  /** The person swiped it away: its next step must not bring it back. */
  fun liveDismissed(c: Context, e: Entry): Boolean {
    // Before its second step this is the first showing, perhaps late.
    val second = liveSteps(e).getOrNull(1) ?: return false
    if (!Scheduler.canExact(c) || System.currentTimeMillis() < e.windowEndMs - second * 60_000L - 30_000L) return false
    return c.getSystemService(NotificationManager::class.java).activeNotifications.none { it.id == LIVE_ID }
  }

  /** Android 16+: can this app's notifications be promoted (the person may turn Live Updates off per app)? */
  fun liveAllowed(c: Context): Boolean {
    if (Build.VERSION.SDK_INT < 36) return false
    return runCatching { c.getSystemService(NotificationManager::class.java).canPostPromotedNotifications() }.getOrDefault(false)
  }

  /** Opens the system page where Live Updates are allowed for this app; the app's notification settings when that page is missing. */
  fun openLiveSettings(c: Context) {
    val pkg = c.packageName
    val promo = Intent("android.settings.APP_NOTIFICATION_PROMOTION_SETTINGS").putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, pkg)
    val plain = Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, pkg)
    for (i in listOf(promo, plain)) {
      if (runCatching { c.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess) return
    }
  }

  /** The Live Update was turned off: take the one showing away now. */
  fun cancelLive(c: Context) {
    runCatching { NotificationManagerCompat.from(c).cancel(LIVE_ID) }
  }

  /** «قصة الليلة: …» at Isha + offset (F07). */
  fun postQuran(c: Context, e: Entry) {
    if (e.str("quranTitle").isEmpty()) return
    val miss = e.makeUpLine(c, false)
    story(c, e, e.str("quranTitle"), if (miss != null) e.str("quranBody") + "\n" + miss else e.str("quranBody"), null)
  }

  /** After Isha was answered from the notification: the same offer as on the card (D34). */
  fun postStory(c: Context, e: Entry) {
    if (e.str("storyReady").isEmpty()) return
    val missing = e.storyMissing(c)
    if (missing == null) story(c, e, e.str("storyReady"), e.str("storyMeta"), e.str("storyRead"))
    else story(c, e, e.str("storyGateTitle"), missing, e.str("storyMakeUp"))
  }

  fun ensureChannel(c: Context, name: String) {
    val nm = c.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(CHANNEL) != null) return
    nm.createNotificationChannel(
      NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_HIGH).apply {
        enableVibration(true)
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      },
    )
  }

  /** Pops up like the prayer channel, without a sound or vibration of its own. */
  private fun quietChannel(c: Context, e: Entry): String {
    val nm = c.getSystemService(NotificationManager::class.java)
    nm.createNotificationChannel(
      NotificationChannel(QUIET_CHANNEL, e.str("quietChannel").ifEmpty { "Quiet cards" }, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
      },
    )
    return QUIET_CHANNEL
  }

  private fun notifId(e: Entry) = e.key.hashCode()

  private fun action(c: Context, e: Entry, status: String): PendingIntent {
    val i = Intent(c, ActionReceiver::class.java).setAction(ACTION)
      .putExtra(EXTRA_ID, e.id)
      .putExtra(EXTRA_STATUS, status)
      .putExtra(EXTRA_ENTRY, e.toJson().toString())
    return PendingIntent.getBroadcast(c, (e.id + status).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun post(c: Context, e: Entry) {
    ensureChannel(c, e.str("channelName").ifEmpty { "Prayer" })
    val open = c.packageManager.getLaunchIntentForPackage(c.packageName)?.let {
      PendingIntent.getActivity(c, 0, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    // The plain adhan notification: «سأصلي الآن» (stops the adhan, records nothing) and «سأصلي لاحقًا»; the other kinds keep «✓ صليت» (D151).
    val plainAdhan = e.kind == "adhan" && !e.isComeback(c)
    // With «notification only» the app plays the chosen sound itself; a silent or vibrating card stays so here too.
    val quiet = e.str("show") == "notification" || e.str("cardSound") == "silent" || e.str("cardSound") == "vibrate"
    val channel = if (quiet) quietChannel(c, e) else CHANNEL
    val b = NotificationCompat.Builder(c, channel)
      .setSmallIcon(c.applicationInfo.icon)
      .setContentTitle(e.str(if (e.kind == "adhan" && e.isComeback(c)) "comebackNotifTitle" else "notifTitle"))
      .setContentText(e.str(if (e.kind == "adhan" && e.isComeback(c)) "comebackNotifBody" else "notifBody"))
      .setColor(rgbaRaw("#F0CF85"))
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      // Stays until «صليت» (or the follow-up's «فاتتني»), or until the prayer's time ends (owner, D104).
      .setAutoCancel(false)
      .setOngoing(true)
      .setContentIntent(open)
      // The card's medallion as the large icon, and the card's own buttons in the same order (D148).
      .setLargeIcon(Medallion.bitmap(c, Medallion.artFor(e.kind, e.str("time"))))
      .addAction(0, e.str(if (plainAdhan) "prayNow" else "prayed"), action(c, e, if (plainAdhan) "close" else e.prayedStatus))
    val left = e.windowEndMs - System.currentTimeMillis()
    if (left > 0) b.setTimeoutAfter(left)
    if (e.kind == "followup") b.addAction(0, e.str("qada"), action(c, e, "qada_pending"))
    else if (plainAdhan) b.addAction(0, e.str("laterAdhan"), action(c, e, "close"))
    else if (e.str("later").isNotEmpty()) b.addAction(0, e.str("later"), action(c, e, "close"))
    // The make-up reminder: a second line and an action that opens the app's list.
    e.makeUpLine(c, false)?.let { line ->
      val body = e.str(if (e.kind == "adhan" && e.isComeback(c)) "comebackNotifBody" else "notifBody")
      b.setStyle(NotificationCompat.BigTextStyle().bigText(body + "\n" + line))
      b.addAction(0, e.str("makeUpAction"), PendingIntent.getActivity(c, 2, makeUpIntent(c), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
    }
    runCatching { NotificationManagerCompat.from(c).notify(notifId(e), b.build()) }
  }

  fun cancel(c: Context, e: Entry) = NotificationManagerCompat.from(c).cancel(notifId(e))
}
