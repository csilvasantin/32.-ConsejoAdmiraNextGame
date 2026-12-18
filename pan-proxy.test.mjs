import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, rutaPermitida, reescribirLocation, reescribirTexto, inyectarPuenteIdioma } from './functions/pan/[[path]].js';
import { emitir, COOKIE } from './functions/_puerta.js';

const PUERTA = 'p'.repeat(40);
const BRIDGE = 'b'.repeat(40);

test('sin sesión o con invitado devuelve 401 y nunca llama al upstream', async () => {
  let called = false;
  const fetchImpl = async () => { called = true; return new Response('nope'); };
  const env = { PUERTA_FIRMA: PUERTA, PAN_BRIDGE_SECRET: BRIDGE };

  const rAnon = await onRequest({ request: new Request('https://www.admira.live/pan/presentacion/?demo=15'), env, fetchImpl });
  assert.equal(rAnon.status, 401);
  assert.equal(called, false);

  const inv = await emitir(PUERTA, 'invitado', 'pase-123');
  const rInv = await onRequest({
    request: new Request('https://www.admira.live/pan/presentacion/?demo=15', { headers: { Cookie: COOKIE + '=' + inv.valor } }),
    env,
    fetchImpl,
  });
  assert.equal(rInv.status, 401);
  assert.equal(called, false);
});

test('lista blanca de rutas y reescritura /dmz/ -> /pan/', () => {
  assert.equal(rutaPermitida('/dmz/presentacion/', 'GET'), true);
  assert.equal(rutaPermitida('/dmz/presentacion/sala/', 'GET'), true);
  assert.equal(rutaPermitida('/dmz/presentation/sala/', 'GET'), true);
  assert.equal(rutaPermitida('/dmz/3d/visor/', 'GET'), true);
  assert.equal(rutaPermitida('/dmz/control/parking-model.js', 'GET'), true);
  assert.equal(rutaPermitida('/dmz/control/mcp', 'GET'), false);
  assert.equal(rutaPermitida('/dmz/business-plan-tokenizado', 'GET'), false);
  assert.equal(rutaPermitida('/dmz/presentacion/../../etc/passwd', 'GET'), false);

  assert.equal(reescribirLocation('https://www.portaventuranext.com/dmz/presentacion/sala/?demo=15'), '/pan/presentacion/sala/?demo=15');
  assert.equal(reescribirLocation('/dmz/presentacion/'), '/pan/presentacion/');
  assert.equal(
    reescribirTexto('<script src="/dmz/presentacion/sala/sala.js"></script><a href="https://www.portaventuranext.com/dmz/3d/visor/">3D</a>'),
    '<script src="/pan/presentacion/sala/sala.js"></script><a href="/pan/3d/visor/">3D</a>',
  );
});

test('persona autenticada recibe la presentación reescrita bajo /pan/ sin exponer secreto', async () => {
  const c = await emitir(PUERTA, 'persona', 'csilva@admira.com');
  let gotUrl = '', gotToken = '', gotUser = '';
  const fetchImpl = async (u, init) => {
    gotUrl = u;
    gotToken = init.headers.get('X-Admira-Bridge-Token');
    gotUser = init.headers.get('X-Admira-User');
    return new Response('<iframe src="/dmz/3d/visor/?version=netflix"></iframe>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  };
  const r = await onRequest({
    request: new Request('https://www.admira.live/pan/presentacion/sala/?demo=15', {
      headers: { Cookie: COOKIE + '=' + c.valor },
    }),
    env: { PUERTA_FIRMA: PUERTA, PAN_BRIDGE_SECRET: BRIDGE },
    fetchImpl,
  });
  assert.equal(r.status, 200);
  assert.equal(gotUrl, 'https://portaventuranext.pages.dev/dmz/presentacion/sala/?demo=15');
  assert.equal(gotToken, BRIDGE);
  assert.equal(gotUser, 'csilva@admira.com');
  const html = await r.text();
  assert.match(html, /\/pan\/3d\/visor\/\?version=netflix/);
  assert.doesNotMatch(html, /\/dmz\//);
});


test('inyectarPuenteIdioma añade pan-idioma-bridge.js solo en HTML de /dmz/presentacion y /dmz/presentation', async () => {
  assert.match(
    inyectarPuenteIdioma('<html><body><h1>Hola</h1></body></html>', '/dmz/presentacion/'),
    /<script src="\/assets\/pan-idioma-bridge\.js"><\/script><\/body>/
  );
  assert.match(
    inyectarPuenteIdioma('<html><body><h1>Hi</h1></body></html>', '/dmz/presentation/sala/'),
    /\/assets\/pan-idioma-bridge\.js/
  );
  assert.doesNotMatch(
    inyectarPuenteIdioma('<html><body><h1>3D</h1></body></html>', '/dmz/3d/visor/'),
    /pan-idioma-bridge\.js/
  );
  const c = await emitir(PUERTA, 'persona', 'csilva@admira.com');
  const r = await onRequest({
    request: new Request('https://www.admira.live/pan/presentation/', {
      headers: { Cookie: COOKIE + '=' + c.valor },
    }),
    env: { PUERTA_FIRMA: PUERTA, PAN_BRIDGE_SECRET: BRIDGE },
    fetchImpl: async () => new Response('<html><body><p>EN</p></body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }),
  });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /\/assets\/pan-idioma-bridge\.js/);
});
