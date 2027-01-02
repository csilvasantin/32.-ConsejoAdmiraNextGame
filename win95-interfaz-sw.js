/* Win95 · interfaz guardada en local (2-ene-2027).
   Carlos: «igual que descargamos los contenidos (canciones, imágenes y vídeos) tenemos que poder hacer lo mismo
   con toda la interface de win95… Lo descargamos una vez y si no hay cambios lo reutilizamos».

   - La interfaz (HTML del escritorio, JS, CSS, iconos, logotipo del fondo, tipos de letra, sonidos, módulos y demos
     estáticas) se sirve desde la caché local al instante; no se vuelve a descargar si no ha cambiado.
   - En segundo plano se lee /windows95/win95-manifest.json (huellas SHA-256 por fichero, generado en ./deploy.sh)
     y solo se descargan los ficheros cuya huella cambió. La versión nueva se prepara aparte y se activa de golpe
     en la siguiente carga: nunca se mezcla media interfaz vieja con media nueva.
   - Acceso: con conexión, antes de servir el escritorio guardado se pregunta al servidor (HEAD, sin cuerpo). Si la
     sesión ya no vale (verja 401), se devuelve la verja y se borra la copia local. Sin conexión se abre la copia,
     igual que antes (la puerta de la página sigue exigiendo que este navegador ya hubiera entrado).
   - Nunca se guarda /api/, /auth, /puerta, chats, adjuntos ni nada que no esté en el manifiesto.
   - También mantiene el modo sin conexión anterior (Winamp): si no hay copia local y no hay red, se usa lo guardado.
*/
'use strict';

var MANIFIESTO = '/windows95/win95-manifest.json';
var META = 'admira-win95-ui-meta';
var PREFIJO = 'admira-win95-ui-';
var SHELL_ANTIGUA = 'admira-win95-shell-v1';
var PAGINA = '/windows95/index.html';
var PAGINAS = /^\/(windows95|win95)(\/|\/index\.html)?$/;
var AUTH = /^\/(auth|puerta|cdn-cgi|login|logout|callback)(\/|$)|callback|\/login/i;
var EXT = /\.(html|m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|ogg|wav|mp4|webm|json|txt|pdf)$/i;

var memoria = { activa: null, clientes: {} };

self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    await self.clients.claim();
    try { await actualizar(null); } catch (_) {}
  })());
});

function abrirMeta() { return caches.open(META); }
async function leerJson(cache, clave) {
  try { var r = await cache.match(clave); return r ? await r.json() : null; } catch (_) { return null; }
}
async function escribirJson(cache, clave, obj) {
  await cache.put(clave, new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json' } }));
}
async function estado() {
  var m = await abrirMeta();
  var st = await leerJson(m, '/__win95ui/estado');
  return st || { activa: null, build: '', version: '', hashes: {}, pendiente: null };
}
async function guardarEstado(st) { await escribirJson(await abrirMeta(), '/__win95ui/estado', st); }

function rutaManifiesto(u) {
  // /win95/icons/... no existe; las rutas relativas se resuelven con <base href="/windows95/">.
  return u.pathname;
}

function esInterfaz(u) {
  if (u.pathname === MANIFIESTO) return false;
  if (AUTH.test(u.pathname) || u.pathname.indexOf('/api/') === 0) return false;
  if (/^\/windows95\/(sw\.js|releases\.json)$/.test(u.pathname)) return false;
  if (/\.test\.(m?js)$/i.test(u.pathname)) return false;
  if (u.pathname.indexOf('/windows95/') === 0) return EXT.test(u.pathname);
  if (/^\/(win95-[\w.-]+\.(mjs|js)|admira-idioma\.js|auth-gate\.js)$/.test(u.pathname)) return true;
  if (/^\/assets\/(win95|xpaceos|aviso-version)[\w./-]*\.(m?js|css|png|jpe?g|gif|svg|webp|avif|woff2?)$/i.test(u.pathname)) return true;
  return false;
}

function guardable(res) {
  if (!res || res.status !== 200 || res.redirected) return false;
  if (res.type && res.type !== 'basic' && res.type !== 'default') return false;
  var cc = String(res.headers.get('cache-control') || '');
  if (/no-store/i.test(cc) && !/text\/html/i.test(String(res.headers.get('content-type') || ''))) return false;
  return true;
}

async function cacheActivaPara(clientId) {
  var st = await estado();
  if (clientId && memoria.clientes[clientId]) return memoria.clientes[clientId];
  return st.activa;
}

async function sha(buf) {
  var h = await crypto.subtle.digest('SHA-256', buf);
  var a = Array.from(new Uint8Array(h)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  return a.slice(0, 20);
}

async function sesionValida() {
  // HEAD de la propia página: el servidor responde 200 con sesión y 401 con la verja, sin enviar el HTML.
  try {
    var r = await fetch('/windows95/', { method: 'HEAD', credentials: 'same-origin', cache: 'no-store' });
    if (r.status === 401 || r.status === 403) return false;
    return true;
  } catch (e) {
    return null; // sin red
  }
}

async function borrarTodo() {
  var ks = await caches.keys();
  await Promise.all(ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 || k === META || k === SHELL_ANTIGUA; }).map(function (k) { return caches.delete(k); }));
  memoria.activa = null; memoria.clientes = {};
}

async function pagina(req) {
  var st = await estado();
  var copia = null;
  if (st.activa) {
    try { copia = await (await caches.open(st.activa)).match(PAGINA); } catch (_) {}
  }
  if (!copia) {
    try { copia = await (await caches.open(SHELL_ANTIGUA)).match(PAGINA); } catch (_) {}
  }
  if (copia) {
    var ok = await sesionValida();
    if (ok === false) {
      await borrarTodo();
      return fetch(req);
    }
    if (req.method === 'GET') {
      // La carga siguiente ya usa la versión preparada en segundo plano.
      if (st.pendiente && st.pendiente.cache) {
        st.activa = st.pendiente.cache;
        st.build = st.pendiente.build;
        st.version = st.pendiente.version;
        st.hashes = st.pendiente.hashes;
        var aviso = { version: st.version, anterior: st.pendiente.versionAnterior || '' };
        st.pendiente = null;
        await guardarEstado(st);
        memoria.clientes = {};
        try { copia = await (await caches.open(st.activa)).match(PAGINA) || copia; } catch (_) {}
        st.aviso = aviso;
        await guardarEstado(st);
      }
      if (ok === true) actualizarPronto();
      return copia;
    }
  }
  try {
    var res = await fetch(req);
    if (res && res.status === 200 && /text\/html/i.test(String(res.headers.get('content-type') || ''))) {
      var txt = '';
      try { txt = await res.clone().text(); } catch (_) {}
      if (txt.indexOf('id="plw"') >= 0) {
        var st2 = await estado();
        if (!st2.activa) { st2.activa = PREFIJO + 'base'; await guardarEstado(st2); }
        try { await (await caches.open(st2.activa)).put(PAGINA, res.clone()); } catch (_) {}
        actualizarPronto();
      }
    } else if (res && (res.status === 401 || res.status === 403)) {
      await borrarTodo();
    }
    return res;
  } catch (err) {
    if (copia) return copia;
    throw err;
  }
}

async function fichero(req, clientId) {
  var u = new URL(req.url);
  var nombre = await cacheActivaPara(clientId);
  var c = nombre ? await caches.open(nombre) : null;
  if (c) {
    var hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
  }
  // Copia del modo sin conexión anterior.
  try {
    var vieja = await caches.open(SHELL_ANTIGUA);
    var hv = await vieja.match(req, { ignoreSearch: true });
    if (hv && !navigator.onLine) return hv;
  } catch (_) {}
  try {
    var res = await fetch(req);
    if (c && esInterfaz(u) && guardable(res) && !/text\/html/i.test(String(res.headers.get('content-type') || '')) || (c && /\.html$/i.test(u.pathname) && u.pathname.indexOf('/windows95/') === 0 && guardable(res))) {
      try { await c.put(sinBusqueda(u), res.clone()); } catch (_) {}
    }
    return res;
  } catch (err) {
    try {
      var v2 = await (await caches.open(SHELL_ANTIGUA)).match(req, { ignoreSearch: true });
      if (v2) return v2;
    } catch (_) {}
    throw err;
  }
}

function sinBusqueda(u) { return u.origin + u.pathname; }

var temporizador = null;
function actualizarPronto() {
  if (temporizador) return;
  temporizador = setTimeout(function () { temporizador = null; actualizar(null).catch(function () {}); }, 1500);
}

var actualizando = null;
function actualizar(origen) {
  if (actualizando) return actualizando;
  actualizando = hacerActualizacion(origen).finally(function () { actualizando = null; });
  return actualizando;
}

async function pedirManifiesto() {
  var r = await fetch(MANIFIESTO, { cache: 'no-store', credentials: 'same-origin' });
  if (!r || r.status !== 200) return null;
  var ct = String(r.headers.get('content-type') || '');
  if (!/json/i.test(ct)) return null;
  var m = await r.json();
  return m && m.files ? m : null;
}

async function hacerActualizacion() {
  var man = null;
  try { man = await pedirManifiesto(); } catch (_) { return { ok: false, motivo: 'sin-red' }; }
  if (!man) return { ok: false, motivo: 'sin-manifiesto' };
  var st = await estado();
  if (!st.activa) { st.activa = PREFIJO + 'base'; await guardarEstado(st); }
  var actual = await caches.open(st.activa);
  var hashes = st.hashes || {};

  // 1) Ficheros ya guardados: apuntar su huella si aún no la tienen (se guardaron al cargarlos).
  var guardados = await actual.keys();
  var rutas = [];
  for (var i = 0; i < guardados.length; i++) {
    var p = new URL(guardados[i].url).pathname;
    if (p === PAGINA || man.files[p]) rutas.push(p);
  }
  if (rutas.indexOf(PAGINA) < 0) {
    var pg = await actual.match(PAGINA);
    if (pg) rutas.push(PAGINA);
  }

  var cambiados = [];
  for (var j = 0; j < rutas.length; j++) {
    var ruta = rutas[j];
    var h = man.files[ruta];
    if (!h) continue; // ya no existe en el manifiesto: se deja como está
    if (hashes[ruta] && hashes[ruta] !== h) cambiados.push(ruta);
    else if (!hashes[ruta]) {
      // Primera vez: calcular la huella de lo guardado para saber si coincide con lo publicado.
      try {
        var resp = await actual.match(ruta);
        if (resp) {
          var hh = await sha(await resp.clone().arrayBuffer());
          hashes[ruta] = hh;
          if (hh !== h) cambiados.push(ruta);
        }
      } catch (_) {}
    }
  }

  // 2) Precarga de la interfaz que aún no está en local (solo lo que falta, una vez).
  var faltan = [];
  var conocidos = {};
  rutas.forEach(function (r) { conocidos[r] = true; });
  // No se precargan los 25 MB de golpe: solo el núcleo del escritorio. El resto se guarda al usarse.
  var nucleo = Object.keys(man.files).filter(function (k) {
    return k === '/windows95/index.html' || /^\/windows95\/(icons|apps)\//.test(k) || /^\/windows95\/[\w.-]+\.(js|css)$/.test(k) || /^\/(win95-[\w.-]+\.mjs|admira-idioma\.js|auth-gate\.js)$/.test(k);
  });
  for (var n = 0; n < nucleo.length; n++) if (!conocidos[nucleo[n]]) faltan.push(nucleo[n]);

  var descargados = 0, bytes = 0;
  for (var f = 0; f < faltan.length; f++) {
    try {
      var rr = await fetch(faltan[f], { credentials: 'same-origin', cache: 'no-store' });
      if (guardable(rr) && !(rr.status === 200 && /text\/html/i.test(String(rr.headers.get('content-type') || '')) && !/\.html$/i.test(faltan[f]))) {
        var buf = await rr.clone().arrayBuffer();
        await actual.put(faltan[f], rr);
        hashes[faltan[f]] = await sha(buf);
        descargados++; bytes += buf.byteLength;
      }
    } catch (_) {}
  }
  st.hashes = hashes;
  if (!st.build) { st.build = man.build; st.version = man.version || ''; }
  await guardarEstado(st);

  if (!cambiados.length) return { ok: true, cambiados: 0, precargados: descargados, bytes: bytes };

  // 3) Hay cambios: preparar una copia nueva completa aparte y activarla en la siguiente carga.
  var nueva = PREFIJO + 'b' + man.build;
  if (st.pendiente && st.pendiente.cache && st.pendiente.cache !== nueva) { try { await caches.delete(st.pendiente.cache); } catch (_) {} }
  var dst = await caches.open(nueva);
  var todos = await actual.keys();
  for (var k = 0; k < todos.length; k++) {
    var rutaK = new URL(todos[k].url).pathname;
    if (cambiados.indexOf(rutaK) >= 0) continue;
    var cp = await actual.match(todos[k]);
    if (cp) await dst.put(todos[k], cp);
  }
  var nuevosHashes = Object.assign({}, hashes);
  for (var c = 0; c < cambiados.length; c++) {
    var rutaC = cambiados[c];
    var rc = await fetch(rutaC, { credentials: 'same-origin', cache: 'no-store' });
    if (!guardable(rc)) return { ok: false, motivo: 'descarga', ruta: rutaC };
    var bc = await rc.clone().arrayBuffer();
    var hc = await sha(bc);
    if (man.files[rutaC] && hc !== man.files[rutaC]) return { ok: false, motivo: 'huella', ruta: rutaC };
    await dst.put(rutaC, rc);
    nuevosHashes[rutaC] = hc;
    descargados++; bytes += bc.byteLength;
  }
  // El HTML del escritorio se guarda como PAGINA.
  st = await estado();
  st.pendiente = { cache: nueva, build: man.build, version: man.version || '', hashes: nuevosHashes, versionAnterior: st.version || '' };
  await guardarEstado(st);
  try {
    var cls = await self.clients.matchAll({ type: 'window' });
    cls.forEach(function (cl) { try { cl.postMessage({ tipo: 'win95-ui-actualizada', version: man.version || '', cambiados: cambiados.length }); } catch (_) {} });
  } catch (_) {}
  return { ok: true, cambiados: cambiados.length, rutas: cambiados, precargados: descargados, bytes: bytes };
}

self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.tipo === 'win95-ui-salir') {
    e.waitUntil(borrarTodo());
  } else if (d.tipo === 'win95-ui-actualizar') {
    e.waitUntil(actualizar(null).then(function (r) { try { e.source && e.source.postMessage({ tipo: 'win95-ui-resultado', resultado: r }); } catch (_) {} }));
  } else if (d.tipo === 'win95-ui-estado') {
    e.waitUntil(estado().then(async function (st) {
      var n = 0;
      try { if (st.activa) n = (await (await caches.open(st.activa)).keys()).length; } catch (_) {}
      var aviso = st.aviso || null;
      if (aviso) { st.aviso = null; await guardarEstado(st); }
      try { e.source && e.source.postMessage({ tipo: 'win95-ui-estado', estado: { build: st.build, version: st.version, ficheros: n, pendiente: st.pendiente ? st.pendiente.version : null, aviso: aviso } }); } catch (_) {}
    }));
  }
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' && req.method !== 'HEAD') return;
  var u;
  try { u = new URL(req.url); } catch (_) { return; }
  if (u.origin !== self.location.origin) return;
  if (AUTH.test(u.pathname) || u.pathname.indexOf('/api/') === 0) return;
  var nav = req.mode === 'navigate' || req.destination === 'document';
  if (nav) {
    if (!PAGINAS.test(u.pathname)) return;
    if (req.method !== 'GET') return;
    e.respondWith(pagina(req).then(async function (res) {
      // Asignar a esta carga la versión activa, para que sus ficheros salgan todos de la misma copia.
      try { var st = await estado(); if (st.activa && e.resultingClientId) memoria.clientes[e.resultingClientId] = st.activa; } catch (_) {}
      return res;
    }));
    return;
  }
  if (req.method !== 'GET') return;
  if (u.pathname === MANIFIESTO) return;
  if (!esInterfaz(u)) return;
  e.respondWith(fichero(req, e.clientId));
});
