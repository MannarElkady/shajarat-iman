# Calendar performance (D150)

Data layer (jest, node): the whole-year grouped list 29 ms · 12 months of flipping 2 ms cold, 0 ms cached · 400 `dayInfo` lookups 0 ms (cache).
Screen: tabs are built when first opened; the «القادم» list is virtualised (fixed 60 dp rows, `windowSize` 7); grid cells and the format object are memoised; `hijriOf` caches its Intl formatter and results; `monthDays` caches months.
The debug build on the emulator is not a valid frame-rate measure (dev-mode JS): janky-frame numbers must be taken on the release build with `adb shell dumpsys gfxinfo app.shajaratiman`.
