# Qira'at site: qiraat.liveintently.app

Qira'at's own site, in the app's Celestial look (night sky, mushaf gold; Fraunces, Manrope and
Amiri Quran, the app's fonts). Static Astro, served as Worker assets.

| Path | What |
|---|---|
| `/` | Home. The hero (`components/ArchesHero.astro`) draws the app's arches in SVG for everyone; where the device can take it (WebGL2, motion allowed, no Save-Data, 4+ cores) it becomes a scroll walk through a corridor of arches in three.js (`scripts/arches.ts`, loaded after first paint). `?world=static` forces the still version. The sky stays night in both themes. |
| `/get/` | Where the QR code points: a phone is sent on to its own store. Not indexed. |
| `/search.json` | The surah index behind the search dialog (`components/SearchDialog.astro`, on every page). Rules and tests: `lib/search.ts`, `lib/search.test.ts`. |
| `/surah/`, `/surah/<n>-<name>/` | All 114 surahs: names, meaning, period, ayah count, recitation length, the opening seven ayahs (Arabic, Saheeh International English, word by word). The app shares an ayah as `#ayah-N`; one past the opening ayahs gets a card that names it and offers the app. |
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

## Themes and reading size

The colours are the app's, Night and Dawn: `tools/import-tokens.mjs` makes `styles/tokens.css` from its
`design/tokens.json`. Run it again when they change there; colours only the web needs are in `styles/qiraat.css`.

```bash
pnpm --filter @intently/qiraat-site run import-tokens -- <qiraat>/design/tokens.json
```

The "Aa" panel (`components/ReadingPanel.astro`)
sets the theme (Auto follows the device) and the size of the ayahs and guides; `lib/reading.ts` keeps both
in localStorage and applies them in `<head>`, before the first paint. Use the tokens, never a fixed colour.
The last surah opened is kept the same way (`components/Continue.astro`). None of it is sent anywhere, and the
privacy policy says so.

## Counting visits

`components/Count.astro` tells the site's Worker (`worker.ts`, only at `/hit`) that a page was opened or a store
button pressed, and from which site the visitor came: no cookies, no IP address, no visitor id (`lib/count.ts`).
The rows are in Workers Analytics Engine for three months. To see the last 28 days:

```bash
CLOUDFLARE_ANALYTICS_TOKEN=… pnpm --filter @intently/qiraat-site run stats
```

## What search engines are told

`tools/date-pages.ts` runs after each build and gives the sitemap the day each page last changed. A page has changed
when its title, description or main text has, not when a style or the footer has (`lib/page-dates.ts`). The dates are
kept on the site itself, in `/page-dates.json`, and the next build reads them there. After a deploy
`tools/tell-search-engines.ts` sends the changed pages to Bing, Yandex, Seznam and Naver through IndexNow; the long
name in `public/` is its key, which is public by design. A change is sent once more with the first deploy on a later
day, in case the first message was refused. See what would be sent:

```bash
pnpm --filter @intently/qiraat-site run after-deploy --dry-run
```

## Download buttons

`components/StoreButton.astro` links to the App Store and Google Play as set for `qiraat` in
`packages/registry/src/apps.ts`, the visitor's own store first. With `qr`, computers also get a code to scan.
