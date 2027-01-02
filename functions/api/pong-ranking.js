// Same-origin proxy: the worker verifies the existing login even when the API bypasses the site gate.
export async function onRequestGet({ request }) {
  const query = new URL(request.url).searchParams;
  const day = query.get('day');
  const op = query.get('op') === 'state' ? 'state' : 'ranking';
  const url = new URL('https://admira.tv/pong-control/api/' + op);
  if (day) url.searchParams.set('day', day);
  try {
    const response = await fetch(url, { headers: { cookie: request.headers.get('cookie') || '', 'x-pong-login': 'live' }, redirect: 'manual' });
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
    if (![200,400,401,403].includes(response.status)) return Response.json({ ok:false }, {status:502, headers});
    return new Response(response.body, { status:response.status, headers });
  } catch { return Response.json({ ok:false }, {status:502, headers:{'Cache-Control':'no-store'}}); }
}
