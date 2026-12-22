import { ENTRIES } from '../lib/entries';

export const GET = () => new Response(JSON.stringify(ENTRIES), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
