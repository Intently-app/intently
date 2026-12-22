// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
	site: "https://liveintently.app",
	integrations: [sitemap()],
	// The page CSS is small (~7 KiB compressed): putting it in the HTML saves a render-blocking
	// round trip on every first paint (PageSpeed "Render-blocking requests").
	build: { inlineStylesheets: "always" },
	adapter: cloudflare({ platformProxy: { enabled: true } }),
});
