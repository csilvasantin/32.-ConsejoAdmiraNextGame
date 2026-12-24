import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from './functions/_middleware.js';
import { COOKIE, emitir } from './functions/_puerta.js';
import { onRequest as apiNamespace } from './functions/api/win95/teamadmirer/_middleware.js';

const secret = 'teamadmirer-local-test-secret-8395-'.repeat(2);
const paths = [
  '/windows95?abrir=teamadmirer',
  '/windows95/?abrir=teamadmirer',
  '/windows95/index?abrir=teamadmirer',
  '/windows95/index.html?abrir=teamadmirer',
  '/windows95/teamadmirer.js',
  '/windows95/teamadmirer.css', '/windows95/teamadmirer-model.js', '/windows95/teamadmirer-globe.js', '/windows95/vendor/maplibre-gl-5.6.0.js', '/windows95/vendor/maplibre-gl-5.6.0.css',
];

test('TeamAdmirer: todas las variantes del panel y sus assets requieren sesión en el servidor', async () => {
  for (const path of paths) for (const method of ['GET', 'HEAD', 'POST']) {
    let served = false;
    const response = await onRequest({
      request: new Request('https://www.admira.live' + path, { method }),
      env: { PUERTA_FIRMA: secret },
      next: async () => { served = true; return new Response('private panel'); },
    });
    assert.equal(response.status, 401, method + ' ' + path);
    assert.equal(served, false, 'el contenido no se lee antes de autenticar');
    assert.match(response.headers.get('cache-control'), /private/);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.doesNotMatch(await response.text(), /private panel/);
  }
});

test('TeamAdmirer: una sesión de agente válida abre el panel sin modificar /control', async () => {
  const session = await emitir(secret, 'agente', 'SubTrinity-QA8395');
  for (const path of [...paths, '/control/']) {
    const response = await onRequest({
      request: new Request('https://www.admira.live' + path, { headers: { Cookie: COOKIE + '=' + session.valor } }),
      env: { PUERTA_FIRMA: secret },
      next: async () => new Response('private panel'),
    });
    assert.equal(response.status, 200, path);
    assert.equal(await response.text(), 'private panel');
    assert.match(response.headers.get('cache-control'), /private/);
  }
});

test('TeamAdmirer: el namespace API nunca cae en HTML público ni acepta rutas inventadas', async () => {
  const session = await emitir(secret, 'agente', 'SubTrinity-QA8395');
  for (const suffix of ['', '/', '/estado', '/estado/', '/estado.js', '/estado/index.html', '/other']) {
    for (const authenticated of [false, true]) {
      let served = false;
      const request = new Request('https://www.admira.live/api/win95/teamadmirer' + suffix, {
        headers: authenticated ? { Cookie: COOKIE + '=' + session.valor } : {},
      });
      const response = await apiNamespace({ request, env: { PUERTA_FIRMA: secret }, next: async () => { served = true; return new Response('private API'); } });
      const allowed = authenticated && /^\/estado\/?$/.test(suffix);
      assert.equal(response.status, !authenticated ? 401 : allowed ? 200 : 404, suffix);
      assert.equal(served, allowed);
    }
  }
});
