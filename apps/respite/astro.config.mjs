// @ts-check
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap, { ChangeFreqEnum } from "@astrojs/sitemap";

import cloudflare from "@astrojs/cloudflare";
import slashRedirects from "./scripts/slash-redirects.mjs";
import reportCards from "./scripts/render-report-cards.mjs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readdirSync, readFileSync } from "node:fs";

// The workspace hoists dependencies to the repo root (pnpm nodeLinker: hoisted), so find lucide's icons wherever the install put them.
const lucideIcons = join(dirname(createRequire(import.meta.url).resolve("lucide-static/package.json")), "icons");

// The sitemap's lastmod for each post is its real updatedDate (or pubDate). Other pages carry none:
// stamping every URL with the build time teaches Google to ignore lastmod altogether.
const blogDir = new URL("./src/content/blog/", import.meta.url);
const postDates = Object.fromEntries(
	readdirSync(blogDir)
		.filter((f) => /\.mdx?$/.test(f))
		.map((f) => {
			const fm = readFileSync(new URL(f, blogDir), "utf8").split("---")[1] ?? "";
			/** @param {string} key */
			const date = (key) => fm.match(new RegExp(`^${key}:\\s*['"]?([0-9-]+)`, "m"))?.[1];
			return [f.replace(/\.mdx?$/, ""), date("updatedDate") ?? date("pubDate")];
		})
		.filter(([, d]) => d),
);

// https://astro.build/config
export default defineConfig({
	vite: {
		resolve: { alias: { "@lucide-icons": lucideIcons } },
	},
	site: "https://respite.liveintently.app",
	image: {
		domains: ["respite.liveintently.app"],
		service: {
			entrypoint: "astro/assets/services/sharp",
		},
	},
	integrations: [
		mdx(),
		slashRedirects(),
		reportCards(),
		sitemap({
			changefreq: ChangeFreqEnum.WEEKLY,
			priority: 0.7,
			// Noindex pages (account deletion, shared calculator results) and the 404 page don't belong in the sitemap.
			filter: (page) => !/\/(delete-account|404|screen-time-calculator\/(r|back))(\/|$)/.test(new URL(page).pathname),
			serialize(item) {
				const slug = item.url.match(/\/blog\/([^/]+)\/$/)?.[1];
				if (slug && postDates[slug]) item.lastmod = new Date(postDates[slug]).toISOString();
				// Higher priority for important pages
				if (item.url === 'https://respite.liveintently.app/') {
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
				} else if (item.url.includes('/blog/') || item.url.includes('/block/')) {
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
	// The site uses no Astro sessions: false stops the adapter adding a SESSION KV namespace that
	// Wrangler would provision on the next deploy.
	session: false,
	adapter: cloudflare({
		// Images are optimised with sharp at build time and served as files, as with adapter 12
		// (no Cloudflare Images binding).
		imageService: "compile",
		// Prerender in Node, as adapter 12 did: the pages and integrations read files at build time.
		prerenderEnvironment: "node",
	}),
});
