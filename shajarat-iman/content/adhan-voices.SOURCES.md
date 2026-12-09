# Bundled adhan voices (D103)

| id | file | source | licence | md5 (checked 2026-12-03) |
|---|---|---|---|---|
| doha_fajr | voice_doha_fajr.ogg | https://archive.org/download/adhan.recordings.from.doha.qatar/Adhan_Doha_Qatar_01_Fajr_Adhan.ogg | Public Domain Mark 1.0 (item page) | 3f36c9507b51e13df16b4a87931f0079 |
| doha_dhuhr | voice_doha_dhuhr.ogg | .../Adhan_Doha_Qatar_02_Dhuhr_Adhan.ogg | Public Domain Mark 1.0 | 66da7f6a8de34493ee12411556e7072b |
| commons_beautiful | voice_commons_beautiful.ogg | https://commons.wikimedia.org/wiki/File:Beautiful_adhan.ogg | CC0 | d9ba3de09b6a2b8715f32e765485ed43 |
| mishary_alafasy | voice_mishary_alafasy.mp3 | https://archive.org/download/AdhanMisharyRashid/Adhan%20Mishary%20Rashid.mp3 | none stated — owner decision 2026-12-04 («no explicit licence = free») | 1d0960de4b9f4bd986e28b0fd9b109a6 |
| mishary_fajr | voice_mishary_fajr.mp3 | archive.org item adhan-call-to-prayer-mishary-rashid-alafasy-fajr-maqam-hijaz-hd-320-kbps-1 | none stated — owner decision | ff62e789d7cd0385c6ce4c7221a9675a |
| egypt_harak | voice_egypt_harak.mp3 | https://archive.org/download/adhan-from-egypt-abdulnasser-harak/ | Public Domain Mark 1.0 | 0ec808cf9e38236cdcadb3026a474df6 |

Files live in `modules/prayer-overlay/android/src/main/res/raw/`. Whether each recording contains
«الصلاة خير من النوم» is not checked yet (`fajrPhrase: null`): a person who knows Arabic should listen and set it.
Added 2026-12-04: Mishary (normal + Fajr) and an Egyptian muezzin (the page says «Egypt», not Cairo). Makkah and the takbir ×2: still waiting; the owner decided to bundle
them without an explicit licence (D103) — add them with `ownerDecision: true` and keep the release-checklist item.
