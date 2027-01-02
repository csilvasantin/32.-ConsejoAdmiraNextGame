/* Trabajador sin conexión de Win95 Xperience · ámbito /windows95/ (2-ene-2027).
   Tras una visita con conexión, el escritorio abre sin conexión. Reglas en /win95-offline-sw-lib.mjs. */
import { CACHE_SHELL, PAGINA, decidir, sePuedeGuardar } from '/win95-offline-sw-lib.mjs?v=20270102-offline';
var L = { CACHE_SHELL: CACHE_SHELL, PAGINA: PAGINA, decidir: decidir, sePuedeGuardar: sePuedeGuardar };

self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var ks = await caches.keys();
    await Promise.all(ks.filter(function (k) { return k.indexOf('admira-win95-shell-') === 0 && k !== L.CACHE_SHELL; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

async function guardar(req, res) {
  try { var c = await caches.open(L.CACHE_SHELL); await c.put(req, res); } catch (_) {}
}

async function paginaPrimeroRed(req) {
  var clave = L.PAGINA;
  try {
    var res = await fetch(req);
    var esWin95 = false;
    if (L.sePuedeGuardar(res, 'pagina')) {
      try { esWin95 = (await res.clone().text()).indexOf('id="plw"') >= 0; } catch (_) {}
    }
    if (esWin95) { await guardar(clave, res.clone()); return res; }
    // Con conexión, la respuesta de la puerta (401, acceso) se respeta tal cual: nunca se salta el acceso.
    return res;
  } catch (err) {
    var c2 = await caches.open(L.CACHE_SHELL);
    var copia = (await c2.match(clave)) || (await c2.match('/windows95/'));
    if (copia) return copia;
    throw err;
  }
}

async function ficheroPrimeroRed(req) {
  var c = await caches.open(L.CACHE_SHELL);
  try {
    var res = await fetch(req);
    if (L.sePuedeGuardar(res, 'fichero')) { await guardar(req, res.clone()); return res; }
    return res;
  } catch (err) {
    var copia = await c.match(req);
    if (!copia) copia = await c.match(req, { ignoreSearch: true });
    if (copia) return copia;
    throw err;
  }
}

self.addEventListener('fetch', function (e) {
  var d = L.decidir({ method: e.request.method, url: e.request.url, mode: e.request.mode, destination: e.request.destination }, self.location.origin);
  if (d === 'pagina') e.respondWith(paginaPrimeroRed(e.request));
  else if (d === 'fichero') e.respondWith(ficheroPrimeroRed(e.request));
});
