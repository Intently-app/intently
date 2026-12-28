// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// Static site: Cloudflare serves dist/ as Worker assets, no server code.
export default defineConfig({
	site: "https://qiraat.liveintently.app",
	trailingSlash: "always",
	// The pages' dates come after the build: tools/date-pages.ts.
	integrations: [sitemap({ filter: (page) => !page.endsWith("/get/") })],
});
