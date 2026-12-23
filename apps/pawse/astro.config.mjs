// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap, { ChangeFreqEnum } from "@astrojs/sitemap";

import cloudflare from "@astrojs/cloudflare";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// The workspace hoists dependencies to the repo root (pnpm nodeLinker: hoisted), so find lucide's icons wherever the install put them.
const lucideIcons = join(dirname(createRequire(import.meta.url).resolve("lucide-static/package.json")), "icons");

// https://astro.build/config
export default defineConfig({
	vite: {
		resolve: { alias: { "@lucide-icons": lucideIcons } },
	},
	site: "https://pawse.liveintently.app",
	image: {
		domains: ["pawse.liveintently.app"],
		service: {
			entrypoint: "astro/assets/services/sharp",
		},
	},
	integrations: [
		mdx(),
		sitemap({
			changefreq: ChangeFreqEnum.WEEKLY,
			priority: 0.7,
			lastmod: new Date(),
			serialize(item) {
				// Higher priority for important pages
				if (item.url === 'https://pawse.liveintently.app/') {
					item.priority = 1.0;
					item.changefreq = ChangeFreqEnum.DAILY;
				} else if (
					item.url.includes('/features') ||
					item.url.includes('/download') ||
					item.url.includes('/quiz') ||
					item.url.includes('/compare')
				) {
					item.priority = 0.9;
					item.changefreq = ChangeFreqEnum.WEEKLY;
				} else if (item.url.includes('/blog/')) {
					item.priority = 0.8;
					item.changefreq = ChangeFreqEnum.WEEKLY;
				} else if (
					item.url.includes('/privacy') ||
					item.url.includes('/terms') ||
					item.url.includes('/about')
				) {
					item.priority = 0.7;
					item.changefreq = ChangeFreqEnum.MONTHLY;
				}
				return item;
			},
		}),
	],
	// As on the Respite site: no Astro sessions (false stops the adapter adding a KV namespace), images made
	// at build time, and pages prerendered in Node, since they read files.
	session: false,
	adapter: cloudflare({ imageService: "compile", prerenderEnvironment: "node" }),
});
