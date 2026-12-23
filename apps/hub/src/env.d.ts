/// <reference types="astro/client" />

// The Worker's binding for mail (`send_email` in wrangler.json).
declare module 'cloudflare:email' {
	export class EmailMessage {
		constructor(from: string, to: string, raw: string);
	}
}
declare module 'cloudflare:workers' {
	export const env: { EMAIL: { send(message: import('cloudflare:email').EmailMessage): Promise<unknown> } };
}
