// JSON endpoint for the contact form, called by src/scripts/main.js.
// Runs on the Node server at request time (all other pages are static).
import type { APIRoute } from 'astro';
import { BAD_REQUEST, clientIpOf, handleContact, readForm } from '../../lib/contact';

export const prerender = false;

const json = (body: { ok: boolean; message: string }, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const data = await readForm(request);
  const { ok, status, message } = data
    ? await handleContact(data, clientIpOf(() => clientAddress))
    : BAD_REQUEST;
  return json({ ok, message }, status);
};
