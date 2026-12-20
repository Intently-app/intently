# Qira'at site: qiraat.liveintently.app

Qira'at's own site, in the app's Celestial look (night sky, mushaf gold; Fraunces, Manrope and
Amiri Quran, the app's fonts). Static Astro, served as Worker assets.

| Path | What |
|---|---|
| `/` | Home. The hero (`components/ArchesHero.astro`) draws the app's arches in SVG for everyone; where the device can take it (WebGL2, motion allowed, no Save-Data, 4+ cores) it becomes a scroll walk through a corridor of arches in three.js (`scripts/arches.ts`, loaded after first paint). `?world=static` forces the still version. |
| `/surah/`, `/surah/<n>-<name>/` | All 114 surahs: names, meaning, period, ayah count, recitation length, the opening seven ayahs (Arabic, Saheeh International English, word by word). |
| `/features/<slug>/` | One page per feature (`data/features.ts`). Say only what the app does today. |
| `/guides/<slug>/` | Markdown guides (`content/guides/`). |
| `/support/`, `/privacy/`, `/terms/` | From `@intently/ui` and `@intently/legal`. |

## Data

`src/data/quran.json` is generated from the app's own bundled assets, so the site shows what the app
plays and reads. Re-run it when the app's text or audio timings change:

```bash
pnpm --filter @intently/qiraat-site run import-quran -- <qiraat>/core/data/src/androidMain/assets/quran
```

Screens in `src/assets/shots/` are the app's Roborazzi goldens (`shared/src/jvmTest/screenshots/`,
`wear/src/test/screenshots/`).

## Download buttons

`components/StoreButton.astro` shows one button per store, from `stores.play` and `stores.appStore`
for `qiraat` in `packages/registry/src/apps.ts`. A store without a listing reads "Coming soon to …".
Google Play is live since 2026-12-20, one listing for the phone and the Wear OS app; the App Store is
still in review. The home hero's "Now on Google Play" pill (`components/ArchesHero.astro`) shows only
while there is a Play listing.
