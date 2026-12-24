# Intently sites

Intently is the studio; each app has its own site on a subdomain of `liveintently.app`.
This repo is an npm-workspaces monorepo with one Astro site per Cloudflare Worker, so deploying
one app's site can never break another app's privacy page.

| Workspace | Host | Worker |
|---|---|---|
| `apps/hub` | `liveintently.app` (preview: `intently-hub.fsadakathussain.workers.dev`) | `intently-hub` |
| `apps/respite` | `respite.liveintently.app` (preview: `respite-site.fsadakathussain.workers.dev`): Respite on iPhone, Android and Chrome, with the blog, tools, contact form and account deletion | `respite-site` |
| `apps/pawse` | being retired: `pawse.liveintently.app` becomes a 301 alias of Respite (see below) | `pawse-site` |
| `apps/redirects` | `www.`, `health.`, `finances.` and former app names (`pawse.`, `infocus.`, `qandeel.`, `qit.`) | `intently-redirects` |
| `apps/<id>` (loop, qiraat, mirror, paceshift, twohearts, hisab) | `<id>.liveintently.app` (preview: `<id>-site.fsadakathussain.workers.dev`) | `<id>-site` |

Shared packages: `packages/registry` (one record per app), `packages/legal` (each app's policies
and the component that renders them), `packages/ui` (base styles and the app-site layout,
landing, support and account-deletion sections), `packages/world` (the hand-over between the hub and
the app sites, `docs/world-dive.md`), `packages/planet` (the hub's day as one small 3D planet and its
creatures, and the page of the app sites that open in one of its places, same doc) and `packages/day`
(the Intently day itself: the seven hours, their light, and a small working piece of each app, shown on
the hub and on the app's own site).

## Adding an app

1. Add it to `packages/registry/src/apps.ts` (and its icon to `apps/hub/public/icons/`).
2. Write its policies in `packages/legal/policies/<id>/` from what the code actually does.
3. `node tools/create-app.mjs <id> [--accounts]`, then write `apps/<id>/src/content.ts`.
   An app that lives in an hour of the day opens in it: in `src/pages/index.astro` use
   `@intently/planet/site/HourLanding.astro` with the app's piece, as `apps/loop` does, and say in
   `packages/planet/src/site/answers.ts` what its place does with what is pressed.
4. `pnpm install`, build, deploy the preview, then add the custom domain and its email alias.

More app sites arrive in later phases; see
`docs/house-of-brands.md` for the plan, decisions and status.

## Commands

```bash
pnpm install                                   # once, at the repo root
pnpm run dev:respite                           # local dev server for one site
pnpm run build                                 # build every site
pnpm run check                                 # build + type-check + wrangler dry-run, every site
pnpm --filter @intently/respite-site run deploy      # deploy one site by hand (production; CI normally does this)
pnpm --filter @intently/hub-site test                # hub unit tests (terrain, timeline, palettes, maths…)
pnpm --filter @intently/hub-site run test:e2e        # hub end-to-end: desktop Chrome/Safari, Android, iPhone, iPad
pnpm --filter @intently/redirects test               # alias redirects and their per-alias path maps
```

Every build first draws its site's share images (Open Graph/Twitter, not committed): the hub's from
its still pictures (`apps/hub/scripts/render-og.ts`, one per scene), each app site's from its mark
(`packages/ui/scripts/render-og.ts`). Each site also serves `/llms.txt`, built from the same records as
its pages.

The hub's end-to-end tests need Playwright's browsers once: `pnpm exec playwright install chromium webkit`
(in `apps/hub`). They build the site and run it under `wrangler dev`, so redirects are the real ones.
The specs for the app sites and the arrivals use those sites' own builds (`pnpm run build` first), and
skip without them.

Node 26 LTS (`.nvmrc`) and pnpm (the version in `package.json` `packageManager`; `npm install` is refused).
pnpm only runs the install scripts approved in `allowBuilds` in `pnpm-workspace.yaml`; workerd, esbuild
and sharp need theirs to fetch native binaries. `node_modules` uses npm's hoisted layout (`nodeLinker:
hoisted`). Every site is on the same Astro and the same versions of its plugins: raise them together, so that
only one Astro is installed.

## Deploys (GitHub Actions)

Pushing to `main` deploys the sites the push changed (`.github/workflows/deploy.yml`): each one is
tested, built, deployed with Wrangler and then checked on its live domain, in its own job. A change
to `packages/ui` or `packages/registry` redeploys every site that uses it, a policy in
`packages/legal/policies/<dir>/` only the sites that import that folder, and `pnpm-lock.yaml` or
`.nvmrc` every site (`.github/scripts/changed-apps.mjs`). Editing the workflows deploys nothing.
`apps/pawse` is never deployed: its domain belongs to `intently-redirects`.

- Deploy by hand: Actions > Deploy > Run workflow, with `respite,hub` or `all`.
- Pull requests run the same tests and builds plus `wrangler deploy --dry-run` (`ci.yml`), without deploying,
  and each app's `quality` script when it has one (the record 0034 ratchet, `apps/respite/quality/`).
- Needs the repository secret `CLOUDFLARE_API_TOKEN` (Cloudflare template "Edit Cloudflare Workers").
- Roll back a bad deploy with `pnpm exec wrangler rollback` in the app's folder, or from the Worker's
  Deployments tab in the Cloudflare dashboard, then revert the commit.

## Pawse is now Respite

The Android and Chrome app formerly called Pawse is Respite, and its site is merged into
`apps/respite` (one site for iPhone, Android and Chrome). `apps/pawse` stays in the repo only
until the cutover is verified, then the owner deletes it: nothing new depends on it (only its old
`packages/legal/policies/pawse*` folders, which go with it). `pawse.liveintently.app` 301s to
Respite through `apps/redirects`, with a path map: `/privacy` and `/terms` go to
`/privacy/android` and `/terms/android`; every other path keeps its path.

Legal is separate per platform on `respite.liveintently.app`: `/privacy` and `/terms` are the
iPhone ones, `/privacy/android` and `/terms/android` the Android ones, `/privacy/chrome` the
extension's.

## Legacy URLs

The hub's `public/_redirects` is generated: `node tools/hub-redirects.mjs`. Check every legacy
URL with `node tools/verify-urls.mjs` (production) or `--preview` (workers.dev hosts).

## Rules
- Never break a URL in `docs/legacy-urls.txt`: Play Console, the Chrome Web Store and shipped
  app versions link to them. Each must end in a 200, directly or through a 301.
- A site's Worker gets its production custom domain only at cutover; until then it serves on
  workers.dev.
- Store-listing URLs (privacy, terms, account deletion) are contracts: change them only with a
  redirect in place.
