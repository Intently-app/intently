# Respite website

Astro on the Cloudflare Worker `respite-site` (respite.liveintently.app): product pages, blog, tools, legal pages. One workspace of the Intently sites monorepo.

<!-- respite:agents -->
## Respite knowledge graph (read first)

This repo is one part of Respite: an API, Android, iOS, a browser extension and a website that must agree. The map of all of it is generated from the private respite-docs repo. Ask it before searching five repos:

- `respite find <words>` · `respite get <id|file>`: where a thing is, and what is linked to it.
- `respite impact <files>`: **before editing, and again before a pull request.** Other platforms, fixtures, queries and documents that must change with yours. Answer each item: done, not needed (why), or filed as an issue.
- `respite why <feature|file>`: what the owner decided. **Before proposing a change of direction or asking the owner.** Never reverse or re-ask a decision; a change of mind is a new record in respite-docs `plan/decisions/`.

The same exist as MCP tools (`respite_find`, …) on the server `respite-graph`. No `respite` command and no MCP server: read `src/data/graph.json` and `AGENTS.md` in Intently-app/respite-docs.

- **The code at origin/main wins** over any document. "Re-check the code" in an answer means it moved on since the page was verified. Documents in `docs/` of the code repos may be old; `respite get <file>` warns about the known ones.
- Pawse, Intently and ThinkFast are old names of Respite. They stay in package names, bundle ids and repo names.
- Code follows the six principles of record 0034 (respite-docs `system/architecture/principles.md`); checks enforce most of them, and a failing check's message names the fix.
- A durable product decision made in a session is written as a decision record in that session, not only in chat or an assistant's memory.
- A product, pricing, growth or store decision is measured (record 0033): draft its measure block with `respite decide <feature> --metric <id> --predict <value>`, and a pull request that ships it says `Decision: NNNN`. `respite due` lists the reviews owed.
- Tasks: issues in Intently-app/respite-tracker (moved from Intently-app/tracker, tracker#416); follow the tracker's `AGENTS.md`. Operational work: the runbook first (`respite find <task>`).
<!-- /respite:agents -->

## Commands

```bash
pnpm install                                  # once, at the repo root
pnpm --filter @intently/respite-site run dev
pnpm --filter @intently/respite-site run build      # also checks links
pnpm --filter @intently/respite-site test
pnpm --filter @intently/respite-site run quality    # ratchet (record 0034); `node quality/check.mjs --write` locks in drops
```

Build output: static pages in `dist/client`, the Worker in `dist/server` (adapter 14); `wrangler deploy` finds it.

## Rules

- **A merge to main that touches this folder deploys production.**
- Prices, plan limits and feature claims must match the apps: `respite impact` on the page lists the contract.
- Redirects match the URL with its trailing slash; check both forms after a change.
- Legal text lives in `packages/legal`, written from what the code does. Public copy and store text need the owner's yes.
