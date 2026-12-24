import ExpoModulesCore

/// The records stay on the phone, as the privacy policy says: the database folder (where expo-sqlite keeps it)
/// is left out of iCloud and computer backups. Android does the same with `allowBackup: false`.
public class NoCloudCopyAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    guard let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return true }
    var folder = documents.appendingPathComponent("SQLite", isDirectory: true)
    // Made here on the first run, so the mark is on it before the database is.
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try? folder.setResourceValues(values)
    return true
  }
}
