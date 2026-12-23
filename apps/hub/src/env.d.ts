/// <reference types="astro/client" />

// The Worker's secrets (`wrangler secret put`; .dev.vars locally).
declare module 'cloudflare:workers' {
	export const env: { RESEND_API_KEY?: string };
}
