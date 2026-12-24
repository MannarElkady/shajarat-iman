import AppIntents
import ExpoModulesCore
import SwiftUI
import UIKit

#if canImport(AlarmKit)
import ActivityKit
import AlarmKit

@available(iOS 26.1, *)
struct PrayerMetadata: AlarmMetadata {}

/// The alarm's second button: brings the app forward, where the prayer card is waiting.
@available(iOS 26.1, *)
struct OpenPrayerIntent: LiveActivityIntent {
  static var title: LocalizedStringResource = "Open"
  static var openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult { .result() }
}
#endif

struct AlarmRequest: Record {
  @Field var atMs: Double = 0
  @Field var title: String = ""
  @Field var openTitle: String = ""
  /// A sound file in the app bundle.
  @Field var sound: String = ""
}

/// The full adhan on iPhone. A notification's sound stops at 30 seconds, so the adhan rings as a system alarm.
public class PrayerAlarmModule: Module {
  private var turn = 0

  public func definition() -> ModuleDefinition {
    Name("PrayerAlarm")

    // The answers saved from notification buttons, emptied as they are read.
    // How far the screen is turned from upright, in degrees: the compass measures from the top of the phone.
    // The screen may only be read on the main thread, so this answers with the last value and reads the next one.
    Function("screenTurn") { () -> Int in
      DispatchQueue.main.async {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        switch scene?.interfaceOrientation {
        case .landscapeRight: self.turn = 90
        case .portraitUpsideDown: self.turn = 180
        case .landscapeLeft: self.turn = 270
        default: self.turn = 0
        }
      }
      return self.turn
    }

    Function("drainAnswers") { () -> [[String: Any]] in
      let list = UserDefaults.standard.array(forKey: AnswerKeeper.key) as? [[String: Any]] ?? []
      UserDefaults.standard.removeObject(forKey: AnswerKeeper.key)
      return list
    }

    Function("isSupported") { () -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.1, *) { return true }
      #endif
      return false
    }

    Function("isAllowed") { () -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.1, *) { return AlarmManager.shared.authorizationState == .authorized }
      #endif
      return false
    }

    AsyncFunction("requestPermission") { (promise: Promise) in
      #if canImport(AlarmKit)
      if #available(iOS 26.1, *) {
        Task {
          let state = try? await AlarmManager.shared.requestAuthorization()
          promise.resolve(state == .authorized)
        }
        return
      }
      #endif
      promise.resolve(false)
    }

    // Replaces the waiting alarms; answers how many of `requests` (soonest first) iOS accepted.
    AsyncFunction("replace") { (requests: [AlarmRequest], promise: Promise) in
      #if canImport(AlarmKit)
      if #available(iOS 26.1, *) {
        Task {
          let manager = AlarmManager.shared
          // One that is ringing now is left to finish.
          for alarm in (try? manager.alarms) ?? [] where alarm.state == .scheduled {
            try? manager.cancel(id: alarm.id)
          }
          var accepted = 0
          if manager.authorizationState == .authorized {
            for request in requests {
              let alert = AlarmPresentation.Alert(
                title: LocalizedStringResource(stringLiteral: request.title),
                secondaryButton: AlarmButton(
                  text: LocalizedStringResource(stringLiteral: request.openTitle),
                  textColor: .white,
                  systemImageName: "arrow.up.forward.app"
                ),
                secondaryButtonBehavior: .custom
              )
              let attributes = AlarmAttributes<PrayerMetadata>(
                presentation: AlarmPresentation(alert: alert),
                metadata: nil,
                tintColor: Color(red: 0.89, green: 0.74, blue: 0.42)
              )
              let configuration = AlarmManager.AlarmConfiguration<PrayerMetadata>.alarm(
                schedule: .fixed(Date(timeIntervalSince1970: request.atMs / 1000)),
                attributes: attributes,
                stopIntent: nil,
                secondaryIntent: OpenPrayerIntent(),
                sound: AlertConfiguration.AlertSound.named(request.sound)
              )
              do {
                _ = try await manager.schedule(id: UUID(), configuration: configuration)
              } catch {
                break // iOS takes no more: the rest keep their notification sound.
              }
              accepted += 1
            }
          }
          promise.resolve(accepted)
        }
        return
      }
      #endif
      promise.resolve(0)
    }
  }
}
