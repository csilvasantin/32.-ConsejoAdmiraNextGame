import { sesion } from '../_lanzadera.js';
import book from '../_microrrelatos.json' with { type: 'json' };
import { storyboard } from '../_microrrelatos.mjs';

export async function onRequestGet({ request, env, fetchImpl }) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'" };
  const s = await sesion(request, env, fetchImpl || fetch);
  if (!s.ok) return new Response('Inicia sesión en admira.live para ver el guion.', { status: 401, headers });
  if (new URL(request.url).searchParams.get('format') === 'json') {
    headers['Content-Disposition'] = 'attachment; filename="microrrelatos-3338.json"';
    return Response.json(book, { headers });
  }
  headers['Content-Type'] = 'text/html; charset=utf-8';
  return new Response(storyboard(book), { headers });
}
