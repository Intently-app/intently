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
	// As on the Respite site: no Astro sessions (false stops the adapter adding a KV namespace), images made
	// at build time, and pages prerendered in Node, since they read files.
	session: false,
	adapter: cloudflare({ imageService: "compile", prerenderEnvironment: "node" }),
});
