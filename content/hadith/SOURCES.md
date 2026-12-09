# Hadith library (M13b, D123–D125)

**Source:** HadeethEnc.com (Rowwad Translation Center), API v1 — https://hadeethenc.com/api/v1 — used live from the app.
**Terms (stated by HadeethEnc):** keep the text unmodified in meaning, credit HadeethEnc.com, no inappropriate ads next to it; storing the content
for offline use in apps is allowed; the content must stay free. The app shows «المصدر: HadeethEnc.com — بلا تعديل» on every hadith screen.

**What is in the library:** only hadith whose `attribution` contains «متفق عليه» (agreed upon by al-Bukhari and Muslim). The bundled index
(`heen/index.json`: ids, Arabic/English titles, topic categories) is built by `tools/build-hadeethenc-index.py` from the one-time download
`tools/fetch-hadeethenc.py` makes; the hadith itself (text, grade, explanation, benefits, word meanings) is fetched when it opens and kept
on the phone for 30 days (`src/features/hadith/heen.ts`).
**Removed (owner decisions D122–D124):** the full Bukhari/Muslim texts of M10 (fawazahmed0/hadith-api), the Nawawi 40 and the Ibn Rajab sharh of M13a.

**Fixture:** while `heen/index.json` has `"fixture": true` it is a development stand-in (one hadith, placeholder topics). It must be replaced
by the real index before release (release checklist).
**Story pairings:** `heen/story-links.json` (story id → hadith id) — proposed by Claude, `reviewed:false`; a reviewer approves each.
