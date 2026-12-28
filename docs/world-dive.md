# The journey: from the hub into an hour, and into an app's own world

Status: live (Intently-app/tracker#298). `DIVE_DEFAULT` in `packages/world/src/flags.ts` was turned on on
2026-11-26 with the owner's go-ahead. Setting it to `false` switches the dive off in production.

## One planet

Since 2026-12-24 the hub's day is a small planet in three.js (`packages/planet`, owner's decision,
Intently-app/tracker#469). It is the dot of the Intently logo: the page opens on the still logo, comes down
to the planet, walks round it from dawn to night, and ends far out on the logo again. Seven hours stand
on it, an eighth of the way round from each other, so the next one is always below the horizon: one place
at a time, with open land to walk through between them. Each place has **one big thing that says the
hour's sentence**, and one creature, which is the logo in another body:

| Hour | Creature | The one thing | The visitor's act changes |
|---|---|---|---|
| Time | Niya | a dandelion whose seeds are the weeks of a life | how many seeds are still on it |
| Attention | Joma | a phone as tall as a house, pouring out notifications | the crowd thins, and the screen becomes a window on the sky |
| Health | Gulp | wide steps up a green hill | how far up them Gulp has run |
| Wealth | Hati | a dripping brass tap over a pond | how full the pond is, and what lives there |
| Relationships | Peek | a house with its lights on | the lights on the path to it, one for each visit |
| Self | Kuri | a tall mirror; the seedling in front of it is in full flower in it | how clear the mirror is |
| Faith | Hush | a single lantern by still water | how bright it is |

Hush has no eyes and doesn't play near the verse: at that hour there is only its light.

The app sites that open in their hour (Loop, PaceShift, TwoHearts, Mirror) stand in the same places (below).
The drawn landscapes that came before the planet are gone; their addresses (`/world/<hour>-wide.svg`, here and
on the four sites) lead to the hour's picture, `/og/<hour>.jpg` on the hub.

## Words and a picture first, then 3D

The page is finished before any 3D is asked for, and stays finished without it:

1. **HTML**: every word, link and example, with structured data, as before. Nothing is said only in the scene.
2. **A still picture** of the same view (each site's `src/stills`, `packages/planet/src/Still.astro`; AVIF, 10 to 95 KB). A
   window gets one of four shapes: wide, tablet, tall, or short (a phone with its browser's bars showing). The
   wide one is wider than a laptop's window, so that only its sides are cropped.
3. **The planet**, after the page has loaded and painted (`packages/planet/src/when.ts`): three.js and the camera, the ground near
   the visitor, then that hour's place and creature. It draws its first frame behind the picture, from the
   same viewpoint, and the picture fades. After that, hours are fetched one ahead of the visitor. An hour's
   own page only ever loads its own place.

The camera's viewpoints are in `packages/planet/src/shots.ts`, for wide and tall windows and for each hour
(`home`, `act`, `app`; on an app's own site `site`, `card`, `bye`). The stills are cropped by the same numbers, and where a picture
has to grow to cover its window, the camera steps closer by as much (`grown`); the sky is drawn on the picture's
shape too. So the live view takes over without a jump in any window, and `planet.test.ts` holds the two together. **After changing how a place looks or a viewpoint, take the pictures again**
(`apps/hub/scripts/stills.mjs`, with `--app <id>` for an app's site; it needs a real graphics card, so CI
can't), then cut the small ones out of them (`packages/planet/scripts/tiles.mjs`, shown wherever an hour is
only named), and commit both.

Classes on `<html>` say what is there: `walk` (the scenes have room to walk through), `world-near` (the planet
is drawn), `world-live` (the pictures have faded); on an hour's page `stage-pending`, `staged`, `hero-live`.

With reduced motion, Save-Data, `?world=static`, no WebGL2, a graphics card that can't keep up, or a dropped
connection, the pictures stay.

## In, not along

The walk through the day goes round the planet. Everything else goes *in*:

1. **Home → hour.** Each hour has one door. The camera steps closer to the figure and the hour's page
   opens on that same frame. (Two doors, a page about the idea and the app's site, were one too many:
   Intently-app/tracker#459, 2026-12.)
2. **Act → app.** The hour's page is one pinned screen. The visitor does one small thing (counts their
   weeks, takes a breath, lights the lantern), and the app comes out of what they did, as a small working
   piece of itself, with its store buttons.
3. **Hour → app's site.** The camera goes on into the scene, the app's arrival colour fills the view, and
   the app's own site picks the flight up. Loop, PaceShift, TwoHearts and Mirror open in that same hour,
   with the same piece; Respite, Hisab and Qira'at have worlds of their own.

## An app's own site in its hour (`packages/planet/src/site`)

`HourLanding.astro` is the page of all four. There is one place behind it, and the page has two windows on
it: the first screen, and the end, by "Want to know when it's ready?", where the creature waves. What the app
does and the questions stand between them on plain ground.

- **It answers the app.** The card says what was pressed (`tell()` in `packages/day/src/pieces/carry.ts`), and
  `answers.ts` turns it into what the place knows (`Act`): a task put on a day brings a seed down from the
  dandelion to that day's stone; an easy run takes Gulp a few steps up and a hard one sits it down; the second
  window of the house lights up when both have answered; the reflection wears the hair that was picked.
  Nothing pressed leaves the page.
- **Three layouts** (the same lines in the CSS, in `Still.astro` and in `open.ts`). From 1280 px wide and 27:20:
  words, place and card beside each other; from 1920 px on their column grows with the window, as the picture does.
  Narrower or squarer, but still wider than tall: the words, then the card, next to the place. (The creature hops:
  with less room it lands behind the words.)
  Tall: the words, the place below them, and the card comes up under it as the page scrolls, the place moving up
  with the page until the card has room (`site` to `card` in `shots.ts`).
- **The still pictures hold still the same way** (`position: sticky`), so with less motion, without WebGL2 or
  without JavaScript the page has the same shape, and the live view can take over at any scroll position.

## Stepping inside (`apps/hub/src/scripts/world/into.ts`, `dive-ui.ts`)

Both pages are one origin, so the last frame can travel. The flight (760 ms) ends at the camera the hour's
page starts from (`act` in `shots.ts`); that frame goes into `sessionStorage` as a small JPEG,
an inline script in `Base.astro` paints it before anything else, and the live scene takes over from it at
the same camera and the same clock. Back works the same way round: the home page's history entry
remembers the hour (`history.state.step`), its first paint is that frame again, and the camera steps back
out to where the visitor was. The page has its full height from the first paint (`html.walk`), so
the browser can restore the scroll exactly. Without the live world the door is a plain link.

## The stage (`hour.ts`, `stage.ts`, `stage-timing.ts`)

Scrolling is the only clock: 260svh of page hold one 100svh screen, and the act, when it is done, scrolls
the visitor on. So nothing can be reached only by doing the act, going back is scrolling back, and a
control reached with the keyboard brings its half of the stage along. When the act and the app don't
each fit one screen (a phone on its side), or the scene can't run, nothing is pinned and the parts follow
each other down the page. All of it is in the HTML. Late letters can change whether they fit: someone who is
already reading keeps what they read where it is, and the stage is only pinned at the top of the page or when
the window changes (`settle`, `unpin`). A window that was too small is noted in the history entry
(`history.state.flow`), so a reload or a Back that loads the page again starts in the layout its scroll
belongs to, instead of pinning the page first and letting go of it under the reader. An address that ends in
the app's name (`/health/#paceshift`) opens at the app the first time only.

What the visitor did goes with them (`pieces/carry.ts`): the week they are in, the amount they picked, the
word they chose. It stays on the page; nothing is sent.

## Adding or changing an hour

- Its words: `apps/hub/src/data/chapters.ts`. When, which sky and which app: `packages/day/src/hours.ts`.
- Its place: `packages/planet/src/places/<hour>.ts`. One big thing, and very little else. It returns `act()`
  (what the visitor's act changes) and `source` (what the app grows out of, and what the dive flies into).
- Its creature: `packages/planet/src/creatures/`. The bodies are sculpted from the logo by
  `packages/planet/scripts/sculpt.py` and packed by `pack-shapes.mjs`, so from the front each one is the logo
  exactly.
- Its act: `components/act/<Hour>Act.astro` + `scripts/feel/<hour>.ts`, which returns a `Feel`: `act()` gives the
  place its numbers in each frame (`Act` in `places/place.ts`).
- The app's piece: `packages/day/src/pieces/`. It must be true to the app, say it is a small piece of it, and
  say the same thing without JavaScript.
- Where the camera stands: `shots.ts`. Then take the stills again.

## The dive

`apps/hub/src/scripts/world/dive.ts` flies the camera into the hour's one thing (`Place.source`): the phone, the
pond, the lantern, the house. The app's colour blooms out of it. `packages/world/src/timing.ts` keeps the
zoom rate the app's site picks up.

## Arrival worlds

| Site | World | Drawn with |
|---|---|---|
| Respite | Mist (`worlds/mist.ts`) in #2F6079 that keeps the dive's speed and parts from the middle; on wide screens the 3D phone flies forward out of it into the hero (`phone-journey.ts` reads `arrival-intro.ts`) | A raw WebGL2 shader for the mist, so phones get it without the phone's three.js; three.js for the phone |
| Hisab | Thin lines of light fly out of the green, sort into the debit and credit columns of the ledger sheet's rows and settle on its totals' double rule; then the sheet writes its first entry | A 2D canvas (160 lines for a second) |
| Loop, Mirror, PaceShift, TwoHearts | The shared mist (`packages/world/src/worlds/mist.ts`, wired in `packages/ui` `AppLayout.astro`) in their hour's own sky (`arrival-color.ts`), parting onto the hour's live place. It waits for that place, so two scenes never start at once | The same WebGL2 shader as Respite's mist |
| Qira'at, and new sites from `templates/app` | The shared mist in the app's colour | The same |

## Why it is a handoff, not a view transition

Cross-document view transitions only work within one origin, and every app lives on its own
subdomain (a different origin, the same site). So the two pages coordinate:

1. The hub flies in (`timing.ts`: 700 ms, ease-in, ×12 on the foreground; it navigates at 560 ms,
   once the app's colour covers the screen) and holds that frame.
2. It navigates to `https://<app>.liveintently.app/#intently=v1.<app>.<chapter>.<tier>`. The fragment
   is added only at that moment: links in the HTML stay plain `https://<host>`, so crawlers, canonical
   URLs, servers and logs never see it.
3. The app's first `<head>` script (`ArrivalVeil.astro`, before analytics) checks the fragment,
   strips it with `history.replaceState`, and paints the app's colour as a fixed layer, so the first
   frame matches the hub's last one and nothing moves.
4. The app's arrival world (`arrival.ts`) takes over from the veil, starts at the zoom rate the hub
   left at, and settles in 500 ms. If it isn't ready within 600 ms the veil parts in CSS instead,
   and a failsafe clears it 1.5 s after the page is shown, whatever happens.

While the visitor hovers or focuses an app link, Chromium prerenders the exact URL (`speculate.ts`);
each app site opts in with `Supports-Loading-Mode: credentialed-prerender` in `public/_headers`.
Other browsers get a preconnect.

## Tiers (`capability.ts`)

| Tier | When | What happens |
|---|---|---|
| instant | reduced motion, Save-Data, `?world=static`, no WebGL2 | plain navigation |
| bridge | the hub's frames were slow, or a small device | a 300 ms colour fill, the app's veil fades |
| lite | touch screens that can draw it | the dive at lower resolution, 550 ms |
| full | everything else | the full dive |

The tier travels in the fragment, so the app never measures the device again.

## The way back (`reverse.ts`)

The hub writes `{app, chapter, scroll, u}` into its own history entry before it leaves. Back (or a
bfcache restore) flies out of the app's colour to that spot. An app's links to Intently gain
`#from=<app>.<chapter>` at click time and land on that hour, on the home page or on the hour's own page.

An hour's page does the same with its own scene (`apps/hub/src/scripts/world/bridge.ts`, `leave.ts`): the app's
colour stays over the page until the scene draws it, for a second at most, and then opens up.

Respite, Hisab and Qira'at show whoever came from the hub a small "Back to the Intently day" (`WayBack.astro`),
and name their hour in the footer for everyone. The four sites that open in their hour name it above the
title and end with the whole day.

## Between the hub's own pages (`apps/hub/src/scripts/transitions.ts`)

Same origin, so the browser's cross-document view transitions do it (`@view-transition` in
`tokens.css`, off with reduced motion). The page cross-fades, and the chosen hour grows into its chapter.
Stepping inside from a home moment has its own flight and skips this. The name `chapter-hour` goes on the
strip of the day that was chosen (or the finale's light, or the door to the next hour) on the way in, and on
the hour's screen on the way out. Only one element at a time carries the name, and only for the
transition. The arriving side is named by an inline script in `Base.astro`'s head, because
`pagereveal` can fire before deferred scripts run. Browsers without view transitions (Firefox today)
just navigate, and so does a page that takes too long to first paint.

## Testing it

- `pnpm --filter @intently/hub-site test` covers the hand-over, the walk, the dive's path, the planet (`packages/planet`)
  and the words.
- `apps/hub/tests/e2e/dive.spec.ts` checks a click, the hand-over, Esc, back, `#from=`, and the cases
  that must stay plain links. `arrival.spec.ts` serves the built Respite and Hisab sites under their
  real hosts and checks each arrival and the whole flight there and back.
- `world.spec.ts` checks the walk, turning the planet by hand, and that hours arrive one ahead;
  `performance.spec.ts` what is fetched when, and that nothing moves while the page loads; `fallbacks.spec.ts`
  the page without the planet, WebGL or JavaScript.
- `leaving.spec.ts` checks the same from an hour's page: the announcement, Esc, skipping, the way back frame by
  frame, and that a click is counted once. `transitions.spec.ts` walks the hub's pages and checks the names.
- `journey.spec.ts` checks the one door, the step inside and back, and the stage; `interactives.spec.ts` the
  acts and the pieces; `sites.spec.ts` the app sites that open in their hour, what their places do with what is
  pressed, and the ways back.
- Headless browsers draw the world in software at a few frames a second, so the specs set
  `window.__intentlyDiveSlowmo` to watch the flight in slow motion, and `window.__intentlyPatience` to keep a
  scene that a visitor's slow device would swap for the still page (`packages/planet/src/budget.ts`).
  `window.__intentlyScale` draws it smaller, and `window.__intentlyWorld` says where the visitor is.
- `node apps/hub/scripts/longest-step.mjs <base url>` says how long the page is held up in one go while the planet
  arrives (aim: under 100 ms with the processor slowed 4x). What takes long is made in turns (`packages/planet/src/turns.ts`).
- On a Mac, `E2E_GPU=1` draws the planet on the graphics chip in the Chrome projects: the suite takes minutes, and
  the flights run at their real speed. It needs the full Chromium (`pnpm exec playwright install chromium`).
- `node apps/hub/scripts/check-prerender.mjs [hour app]…` goes from an hour to an app on the live sites and says
  whether Chrome used the page it had loaded ahead. Playwright can't: Chrome never prerenders under a debugger.
  Run it after a change to `speculate.ts`, the hand-over's address or an app site's `_headers`.
- `DIVE_LOOK=<dir> pnpm exec playwright test dive-look --project=desktop-chrome` saves frames of a dive.
- Try it in a browser: on `localhost` and `*.workers.dev` the dive is on; elsewhere add `?dive=1`
  (`?dive=0` turns it off again).

## Rules

- Content is server-rendered HTML; the canvas is decoration (`aria-hidden`), never the only place
  something is said.
- Only plain primary clicks on an app's root link dive (`links.ts`); modified clicks, new tabs and
  downloads are the browser's.
- Any click, key or wheel input skips ahead; Esc cancels the hub's flight before it navigates. Every flight
  is announced ("Opening Loop…"), and whichever way it ends on the hub, the keyboard is back on the link it
  began with. This holds on the home page (`dive-ui.ts`) and on the hours' pages (`leave.ts`).
- One three.js version across the repo (`tools/check-three.mjs`, run by the hub's `check`).

## To settle before launch (Phase 0 spikes)

- A prerender with a fragment URL does activate on navigation: `activationStart > 0` for all seven apps on the
  live sites, 2026-12-24 (`apps/hub/scripts/check-prerender.mjs`).
- Is `workers.dev` on the Public Suffix List (do preview aliases count as same-site)?
- GA4 in a prerendered page: is `page_view` deferred until activation, and does a discarded
  prerender send nothing?
- WebGL after a bfcache restore and inside a prerender, on iOS Safari and Chrome Android.
