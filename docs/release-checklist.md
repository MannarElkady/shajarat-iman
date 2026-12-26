# Release checklist — شجرة الإيمان / Shajarat al-Iman

What only the owner can do before the app goes to Google Play. The code side (signed AAB, icon,
listing texts, screenshots, privacy text, attributions) is ready (M7, D95–D99).

## 1. The upload key — back it up first
- Key: `%USERPROFILE%\.android-keys\shajarat-iman-upload.jks` (alias `upload`).
- Its password: `%USERPROFILE%\.gradle\gradle.properties` (the `SHAJARAT_UPLOAD_*` lines).
- Both are **outside the project** and must never be committed or shared.
- **Back up both** (password manager or an offline drive). With Play App Signing, a lost upload key can be
  reset through Google support, but it takes days.

## 2. Build
- In `app.json`, raise `android.versionCode` by 1 for **every** upload (Play refuses a repeated number);
  raise `version` (e.g. `1.0.1`) for user-visible releases.
- `npx expo prebuild --no-clean --platform android`, then in `android/`: `./gradlew bundleRelease`.
- The file to upload: `android/app/build/outputs/bundle/release/app-release.aab`.

## 3. Google Play Console
- [ ] Create a developer account (one-time registration fee).
- [ ] Create the app: name «شجرة الإيمان», default language Arabic, free, app (not game).
- [ ] Accept **Play App Signing** (Google keeps the app signing key; you upload with the upload key).
- [ ] Right before publishing: search Play and the App Store for «شجرة الإيمان» / "Shajarat al-Iman" (name check).
- [ ] **Internal testing** track: upload the AAB, install on your own phone, test on a normal network
      (prayer times load, adhan card at prayer time, widgets, Jumu'ah).
- [ ] **Closed testing**: new personal accounts need a closed test with testers for 14 days before production.
- [ ] Production release.

## 4. Store listing (texts and images are ready)
- [ ] Texts: `docs/store-listing.md` (Arabic + English, limits checked by tests). Category **Lifestyle**.
- [ ] App icon 512: `docs/store/icon-512.png`. Feature graphic 1024×500: `docs/store/feature-graphic.png` (Arabic + English on one image).
- [ ] Phone screenshots (8, 1080×1920, Arabic headline + English subline, same set for both listings): `docs/store/screens/01…08-*.png`. Rebuild with `tools/make-store-screens.py` + `tools/render-store.sh` from the captures in `docs/store/raw/`. No tablet screenshots and no promo video (owner's choice).
- [ ] Content rating questionnaire.
- [ ] Contact e-mail for the listing (a public address you choose).
- ⚠️ Public text: review it before publishing.

## 5. Privacy and data safety — needs Legal / the Data Privacy Officer
- [ ] Host the privacy policy (`docs/privacy-policy.ar.md`, `docs/privacy-policy.en.md`, e.g. on GitHub Pages)
      and put its URL in Play Console.
- [ ] Data safety form — draft answers (to be confirmed by Legal / DPO, not legal advice):
  - Data collected by the developer: none (no account, no server, no analytics, no ads).
  - Location: the city's coordinates are sent directly from the phone to AlAdhan.com (prayer times)
    and, when the user searches or taps "use my location", to OpenStreetMap Nominatim; the country code to
    Wikidata. The app does not store or share it elsewhere. How Google classifies this ("collected"/"shared")
    must be decided by Legal / DPO.
  - Data is not sold; all records stay on the device; uninstalling deletes them.
- [ ] Then set `"reviewed": true` in `content/privacy.json` and rebuild.

## 6. Content licences (plan 07) — confirm or remove before release
- [ ] Quran text (Tanzil, CC BY 3.0): confirm the current attribution wording on tanzil.net/download.
- [ ] Quran font (KFGQPC): check the bundled licence file.
- [ ] English translation (QuranEnc): read the terms, confirm the key.
- [ ] Al-Mukhtasar tafsir (Tafsir Center): confirm republishing terms.
- [ ] Asbab al-nuzul (Quranpedia): licence + review.
- [ ] Ibn Kathir excerpts (QUL edition): check the resource terms.
- [ ] A licensed Fajr adhan (optional; today Fajr uses the short sound or the user's file).
- [ ] Unlicensed adhan voices (Mishary, Makkah, Egyptian, takbir ×2 — owner's decision D103): confirm permission with Legal or remove them (`content/adhan-voices.json` + `res/raw/voice_*.ogg`) before the Play release.
- [x] Hadith categories: a reviewer checks the 8 hadith placed by hand and the 4 English names (`tools/hadith-categories.json`).
- [ ] Listen to each bundled voice (new: mishary_alafasy, mishary_fajr, egypt_harak) and set `fajrPhrase` in `content/adhan-voices.json`.

## 7. Qualified reviewer sign-off
- [ ] Story units and teasers, celebration lines (`content/celebrations.json`, `reviewed: false`), hadith grading.
- [ ] Jumu'ah wording («إن لم تدركها فصلِّ الظهر أربع ركعات», the Friday reminder's sunnah list).
- [ ] Onboarding, weekly reflection and make-up wording (08 §C tone).
- [ ] English translations of all of the above.

- [ ] Recitation (M11): confirm EveryAyah's terms of use for an app; the Quran Foundation id/secret were deleted from `~/.gradle/gradle.properties` on 2026-12-04, but they were pasted in chat: **rotate/revoke them at Quran Foundation**.
- [ ] Azkar (M12): `content/azkar.json` is `reviewed:false` — a qualified reviewer must check the Arabic texts, English meanings and hadith numbers.

- [x] Hadith library: the story pairings in `heen/story-links.json` reviewed; the sources screen keeps the HadeethEnc.com credit and versions (confirm with their terms that this place is enough); no ads next to hadith; a reviewer checks which hadith are kept out of «حديث اليوم».
- [x] Ramadan make-up: `content/fasting-rulings.json` is `reviewed:false` — a qualified reviewer confirms what each reason owes (pregnancy and nursing, eating on purpose, late make-up) and the texts under «fasting» in the app, then set it to true.
