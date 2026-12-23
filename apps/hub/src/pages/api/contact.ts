/**
 * Contact form: delivers the message to our inbox through Cloudflare Email Routing.
 * The work is in src/lib/contact.ts; this file only wires it to Astro and the Worker's EMAIL binding.
 */
export const prerender = false;

import type { APIRoute } from 'astro';
import { EmailMessage } from 'cloudflare:email';
import { env } from 'cloudflare:workers';
import { DESTINATION, FROM, handleContact, notAllowed } from '../../lib/contact';

export const POST: APIRoute = ({ request }) =>
	handleContact(request, (raw) => env.EMAIL.send(new EmailMessage(FROM, DESTINATION, raw)));

// The endpoint only takes the form's POST; crawlers that find the URL get 405, not a 500 or 404.
export const GET: APIRoute = () => notAllowed();
