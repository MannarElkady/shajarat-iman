# Hadith library (M13b, D123–D125)

**Source:** HadeethEnc.com (Rowwad Translation Center): the downloads `HadeethEnc.com_ar-v1.9.0.xlsx` (2026-12-23) and
`HadeethEnc.com_en-v1.25.0.xlsx`.
**Terms (stated by HadeethEnc):** keep the text unmodified, credit HadeethEnc.com with the version, no inappropriate ads next to it; the
content must stay free. The credit is on the sources screen only (owner, 2026-12-25); where their terms require it was not confirmed.

**What is in the library:** all 3,582 hadith of the Arabic file, 2,328 with English. Each keeps its own source and grade and shows them.
Categories are the encyclopedia's own (`tools/fetch-hadeethenc-categories.mjs`); 8 uncategorised hadith and 4 English category names are
placed by hand in `tools/hadith-categories.json`. `tools/build-hadeethenc-bundle.mjs` writes the `.heen` files and the index.
**«حديث اليوم»:** never a hadith with a weak grade or about intimate matters (`d:1` in the index; the app is used by children too).

**Removed (owner decisions D122–D124):** the full Bukhari/Muslim texts of M10 (fawazahmed0/hadith-api), the Nawawi 40 and the Ibn Rajab sharh of M13a.

**Fixture:** while `heen/index.json` has `"fixture": true` it is a development stand-in (one hadith, placeholder topics). It must be replaced
by the real index before release (release checklist).
**Story pairings:** `heen/story-links.json` (story id → hadith id) — proposed by Claude, `reviewed:false`; a reviewer approves each.
