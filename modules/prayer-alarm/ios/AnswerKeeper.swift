import ExpoModulesCore
import ExpoNotifications
import UserNotifications

/// «صليت» / «سأقضيها» on a notification, saved at once: the app need not open, and its JavaScript need not
/// be running (Android does the same in ActionReceiver). The app reads the list the next time it syncs.
public class AnswerKeeper: NotificationDelegate {
  static let shared = AnswerKeeper()
  static let key = "prayerAnswers"

  public func didReceive(_ response: UNNotificationResponse, completionHandler: @escaping () -> Void) -> Bool {
    let action = response.actionIdentifier
    let data = response.notification.request.content.userInfo
    if (action == "prayed" || action == "qada"), data["kind"] as? String == "prayer",
      let date = data["date"] as? String, let prayer = data["prayer"] as? String {
      var list = UserDefaults.standard.array(forKey: Self.key) as? [[String: Any]] ?? []
      list.append([
        "action": action,
        "date": date,
        "prayer": prayer,
        "prayedStatus": data["prayedStatus"] as? String ?? "prayed",
        "windowEndMs": (data["windowEndMs"] as? NSNumber)?.doubleValue ?? 0,
        "atMs": Date().timeIntervalSince1970 * 1000,
      ])
      UserDefaults.standard.set(list, forKey: Self.key)
      // Nothing more is asked about an answered prayer.
      let center = UNUserNotificationCenter.current()
      let prefix = "prayer-\(date)|\(prayer)|"
      center.getPendingNotificationRequests { requests in
        center.removePendingNotificationRequests(withIdentifiers: requests.map(\.identifier).filter { $0.hasPrefix(prefix) })
      }
    }
    // Not "handled": expo-notifications still passes the response on to the app's JavaScript.
    return false
  }
}

public class AnswerKeeperAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    NotificationCenterManager.shared.addDelegate(AnswerKeeper.shared)
    return true
  }
}
