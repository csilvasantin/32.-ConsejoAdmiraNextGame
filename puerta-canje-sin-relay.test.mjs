import test from 'node:test';
import assert from 'node:assert/strict';
import { COOKIE, verificar } from './functions/_puerta.js';
import { onRequest } from './functions/_middleware.js';

const S = 'x'.repeat(48);
const VALE = 'v'.repeat(43);
const cookieOf = (res, name) => res.headers.getSetCookie().find(c => c.startsWith(name + '='));

async function run(path, { cookie, fetchImpl, method = 'GET' } = {}) {
  const original = globalThis.fetch;
  if (fetchImpl) globalThis.fetch = fetchImpl;
  try {
    return await onRequest({
      request: new Request('https://www.admira.live' + path, { method, headers: cookie ? { Cookie: cookie } : {} }),
      env: { PUERTA_FIRMA: S }, next: async () => new Response('CONTENIDO'),
    });
  } finally { globalThis.fetch = original; }
}

test('/puerta/canje cambia el vale del Worker por la cookie de persona de www, sin FleetControl', async () => {
  let llamada = null;
  const res = await run('/puerta/canje', { cookie: '__Host-admira_canje=' + VALE, fetchImpl: async (url, init) => {
    llamada = { url: String(url), init };
    return Response.json({ email: 'carlos@example.com', returnPath: '/windows95/?x=1', expiresAt: 1 });
  } });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('Location'), '/windows95/?x=1');
  assert.equal(llamada.url, 'https://www.admira.live/auth/handoff/canje');
  assert.equal(llamada.init.method, 'POST');
  assert.equal(llamada.init.headers.Origin, undefined);
  const puerta = cookieOf(res, COOKIE);
  assert.ok(puerta);
  const d = await verificar(S, puerta.split(';')[0].slice(COOKIE.length + 1));
  assert.equal(d.t, 'persona');
  assert.equal(d.s, 'carlos@example.com');
  assert.match(cookieOf(res, '__Host-admira_canje'), /Max-Age=0/, 'el vale se borra');
  assert.ok(!(await res.text()).includes('@'));
  // Con esa cookie, la puerta sirve el sitio.
  const page = await run('/windows95/', { cookie: puerta.split(';')[0] });
  assert.equal(page.status, 200);
});

test('/puerta/canje sin vale, vale falso o Worker que rechaza: vuelve al inicio sin cookie', async () => {
  for (const cookie of [undefined, '__Host-admira_canje=corto']) {
    const res = await run('/puerta/canje', { cookie, fetchImpl: async () => { throw new Error('no debe llamarse'); } });
    assert.equal(res.status, 303);
    assert.equal(cookieOf(res, COOKIE), undefined);
  }
  const res = await run('/puerta/canje', { cookie: '__Host-admira_canje=' + VALE, fetchImpl: async () => Response.json({ error: 'canje_invalid' }, { status: 409 }) });
  assert.equal(res.status, 303);
  assert.equal(cookieOf(res, COOKIE), undefined);
});

test('/puerta/canje nunca redirige fuera del sitio ni a /puerta/', async () => {
  for (const returnPath of ['//evil.example/', 'https://evil.example/', '/puerta/salir']) {
    const res = await run('/puerta/canje', { cookie: '__Host-admira_canje=' + VALE, fetchImpl: async () => Response.json({ email: 'carlos@example.com', returnPath }) });
    assert.equal(res.headers.get('Location'), '/');
  }
});

test('/puerta/canje usa el service binding AUTH_EDGE si existe (el fetch a la propia zona no llega al Worker)', async () => {
  let viaBinding = null;
  const env = { PUERTA_FIRMA: S, AUTH_EDGE: { fetch: async (url, init) => { viaBinding = { url: String(url), init }; return Response.json({ email: 'carlos@example.com', returnPath: '/consumos' }); } } };
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('no debe usar el fetch global'); };
  try {
    const res = await onRequest({ request: new Request('https://www.admira.live/puerta/canje', { headers: { Cookie: '__Host-admira_canje=' + VALE } }), env, next: async () => new Response('X') });
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('Location'), '/consumos');
    assert.equal(viaBinding.url, 'https://www.admira.live/auth/handoff/canje');
    assert.equal(viaBinding.init.headers.Origin, undefined);
    assert.ok(cookieOf(res, COOKIE));
  } finally { globalThis.fetch = original; }
});

test('Control recibe su cookie de www antes del salto fijo al canje existente de Fleet',async()=>{
  const res=await run('/puerta/canje',{cookie:'__Host-admira_canje='+VALE,fetchImpl:async()=>Response.json({email:'carlos@example.com',returnPath:'/control/?rc=mbp14',fleetCode:'f'.repeat(43)})});
  assert.ok(cookieOf(res,COOKIE));
  assert.equal(res.headers.get('Location'),'https://fleet.admira.live/api/auth/handoff?code='+'f'.repeat(43));
  assert.equal(res.headers.get('Referrer-Policy'),'no-referrer');
  assert.equal(await res.text(),'');
});
test('no se aceptan códigos del navegador ni destinos externos para el salto a Fleet',async()=>{
  for(const [returnPath,fleetCode,expected] of [['/windows95/','f'.repeat(43),'/windows95/'],['https://evil.example/','f'.repeat(43),'/'],['/control/','f&destino=evil','/control/'],['/control-ajeno','f'.repeat(43),'/control-ajeno']]){
    const res=await run('/puerta/canje?fleetCode='+'f'.repeat(43),{cookie:'__Host-admira_canje='+VALE,fetchImpl:async()=>Response.json({email:'carlos@example.com',returnPath,fleetCode})});
    assert.equal(res.headers.get('Location'),expected);
  }
});
