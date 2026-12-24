Pod::Spec.new do |s|
  s.name           = 'PrayerAlarm'
  s.version        = '1.0.0'
  s.summary        = 'The full adhan on iPhone, as a system alarm (AlarmKit).'
  s.license        = 'UNLICENSED'
  s.author         = 'Shajarat al-Iman'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'ExpoNotifications'
  # iOS 26 only: older iPhones must still be able to start the app.
  s.weak_frameworks = 'AlarmKit'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
