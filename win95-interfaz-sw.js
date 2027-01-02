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

/* Win95 · marca persistente de cierre de sesión (2-ene-2027). No guarda contenido ni datos personales.
   Se guarda fuera de Cache Storage para que, tras cerrar sesión, no quede ninguna caché de la interfaz. */
(function (g) {
  'use strict';
  var memoria = { cerrado: false, id: '' };
  function normal(v) { return v || { cerrado: false, id: '' }; }
  function nuevoId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2); }
  g.win95Acceso = function (accion, idEsperado) {
    function aplicar(v) {
      v = normal(v);
      if (accion === 'cerrar') return { cerrado: true, id: nuevoId() };
      if (accion === 'abrir' && v.cerrado && v.id === idEsperado) return { cerrado: false, id: v.id };
      return v;
    }
    return new Promise(function (resolve, reject) {
      var idb;
      try { idb = g.indexedDB; } catch (_) {}
      if (!idb) { memoria = aplicar(memoria); resolve(memoria); return; }
      var r;
      try { r = idb.open('admira-win95-acceso', 1); } catch (e) { reject(e); return; }
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains('acceso')) r.result.createObjectStore('acceso');
      };
      r.onerror = function () { reject(r.error); };
      r.onsuccess = function () {
        var db = r.result;
        try {
          var tx = db.transaction('acceso', accion ? 'readwrite' : 'readonly');
          var os = tx.objectStore('acceso');
          var q = os.get('actual');
          var out;
          q.onsuccess = function () {
            out = aplicar(q.result);
            if (accion) os.put(out, 'actual');
          };
          tx.oncomplete = function () { db.close(); resolve(out); };
          tx.onerror = tx.onabort = function () { db.close(); reject(tx.error || new Error('IndexedDB')); };
        } catch (e) { db.close(); reject(e); }
      };
    });
  };
})(typeof self !== 'undefined' ? self : this);

function abrirMeta() { return caches.open(META); }
async function leerJson(cache, clave) {
  try { var r = await cache.match(clave); return r ? await r.json() : null; } catch (_) { return null; }
}
async function escribirJson(cache, clave, obj) {
  await cache.put(clave, new Response(JSON.stringify(obj), { headers: { 'content-type': 'application/json' } }));
}

var cola = Promise.resolve();
function enCola(fn) {
  var p = cola.then(fn, fn);
  cola = p.catch(function () {});
  return p;
}
function cancelado() { var e = new Error('Sesión de Win95 cerrada'); e.cancelado = true; return e; }
async function acceso() { return await self.win95Acceso(); }
async function vigente(a) {
  var b = await acceso();
  return !!a && !a.cerrado && !b.cerrado && a.id === b.id;
}
async function comprobar(a) { if (!(await vigente(a))) throw cancelado(); }

async function borrarCaches() {
  var ks = await caches.keys();
  await Promise.all(ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 || k === META || k === SHELL_ANTIGUA; }).map(function (k) { return caches.delete(k); }));
  memoria.activa = null; memoria.clientes = {};
  if (temporizador) { clearTimeout(temporizador); temporizador = null; }
}
async function cerrarSesion(marcar) {
  if (marcar) {
    try { await self.win95Acceso('cerrar'); } catch (_) { await enCola(borrarCaches); throw cancelado(); }
  }
  await enCola(async function () {
    // Un mensaje retrasado no debe borrar la caché de una sesión nueva ya abierta.
    var a = await acceso();
    if (a.cerrado) await borrarCaches();
  });
}
async function limpiarSiCerrada() {
  var a = await acceso();
  if (a.cerrado) await borrarCaches();
}

// Leer nunca crea una caché que no exista.
async function buscar(nombre, clave, opciones) {
  if (!nombre) return undefined;
  return await caches.match(clave, Object.assign({}, opciones || {}, { cacheName: nombre }));
}
async function escribir(a, nombre, fn) {
  return enCola(async function () {
    await comprobar(a);
    try {
      var c = await caches.open(nombre);
      await comprobar(a);
      var r = await fn(c);
      await comprobar(a);
      return r;
    } catch (e) {
      await limpiarSiCerrada();
      throw e;
    }
  });
}
async function guardar(a, nombre, clave, res) {
  return escribir(a, nombre, function (c) { return c.put(clave, res); });
}
async function estado() {
  var r = await buscar(META, '/__win95ui/estado');
  try { if (r) return await r.json(); } catch (_) {}
  return { activa: null, build: '', version: '', hashes: {}, pendiente: null };
}
async function guardarEstado(a, st) {
  await escribir(a, META, function (c) { return escribirJson(c, '/__win95ui/estado', st); });
}
async function claves(a, nombre) {
  return enCola(async function () {
    await comprobar(a);
    if (!(await caches.has(nombre))) return [];
    var c = await caches.open(nombre);
    try {
      var ks = await c.keys();
      await comprobar(a);
      return ks;
    } catch (e) { await limpiarSiCerrada(); throw e; }
  });
}
async function borrarCache(a, nombre) {
  return enCola(async function () {
    await comprobar(a);
    await caches.delete(nombre);
  });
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
    if (r.status !== 200 || r.redirected) return 'revisar';
    return true;
  } catch (e) {
    return null; // sin red
  }
}

async function pagina(req) {
  var a = await acceso();
  if (a.cerrado) await enCola(limpiarSiCerrada);
  var st = a.cerrado ? { activa: null } : await estado();
  var copia = null;
  if (!a.cerrado) {
    try {
      if (st.activa) copia = await buscar(st.activa, PAGINA);
      if (!copia) copia = await buscar(SHELL_ANTIGUA, PAGINA);
    } catch (_) {}
  }
  if (copia) {
    var ok = await sesionValida();
    if (ok === false) {
      if (await vigente(a)) await cerrarSesion(true);
      return fetch(req);
    }
    if (ok === 'revisar' || !(await vigente(a))) return fetch(req);
    if (req.method === 'GET') {
      try {
        // La carga siguiente ya usa la versión preparada en segundo plano.
        if (st.pendiente && st.pendiente.cache) {
          var nuevaCopia = await buscar(st.pendiente.cache, PAGINA);
          if (nuevaCopia) {
            st.activa = st.pendiente.cache;
            st.build = st.pendiente.build;
            st.version = st.pendiente.version;
            st.hashes = st.pendiente.hashes;
            st.aviso = { version: st.version, anterior: st.pendiente.versionAnterior || '' };
            st.pendiente = null;
            await guardarEstado(a, st);
            memoria.clientes = {};
            copia = nuevaCopia;
          }
        }
        await comprobar(a);
        if (ok === true) actualizarPronto();
        return copia;
      } catch (e) {
        if (e && e.cancelado) return fetch(req);
        throw e;
      }
    }
  }
  var res = await fetch(req);
  if (res && res.status === 200 && !res.redirected && /text\/html/i.test(String(res.headers.get('content-type') || ''))) {
    var txt = '';
    try { txt = await res.clone().text(); } catch (_) {}
    if (txt.indexOf('id="plw"') >= 0) {
      try {
        if (a.cerrado) {
          // Solo una página nueva entregada por el servidor vuelve a permitir guardar la interfaz.
          a = await self.win95Acceso('abrir', a.id);
        }
        await comprobar(a);
        var st2 = await estado();
        if (!st2.activa) { st2.activa = PREFIJO + 'base'; await guardarEstado(a, st2); }
        await guardar(a, st2.activa, PAGINA, res.clone());
        actualizarPronto();
      } catch (_) {}
    }
  } else if (res && (res.status === 401 || res.status === 403)) {
    if (!a.cerrado && await vigente(a)) await cerrarSesion(true);
    else if (a.cerrado) await enCola(limpiarSiCerrada);
  }
  return res;
}

function sinBusqueda(u) { return u.origin + u.pathname; }

async function fichero(req, clientId) {
  var u = new URL(req.url);
  var a = await acceso();
  if (a.cerrado) return fetch(req);
  var st = await estado();
  var nombre = (clientId && memoria.clientes[clientId]) || st.activa;
  var hit = null;
  try { if (nombre) hit = await buscar(nombre, req, { ignoreSearch: true }); } catch (_) {}
  if (!(await vigente(a))) return fetch(req);
  if (hit) return hit;
  try {
    var hv = await buscar(SHELL_ANTIGUA, req, { ignoreSearch: true });
    if (hv && !navigator.onLine && await vigente(a)) return hv;
  } catch (_) {}
  try {
    var res = await fetch(req);
    if (nombre && guardable(res) && ((esInterfaz(u) && !/text\/html/i.test(String(res.headers.get('content-type') || ''))) || (/\.html$/i.test(u.pathname) && u.pathname.indexOf('/windows95/') === 0))) {
      try { await guardar(a, nombre, sinBusqueda(u), res.clone()); } catch (_) {}
    }
    return res;
  } catch (err) {
    try {
      var v2 = await buscar(SHELL_ANTIGUA, req, { ignoreSearch: true });
      if (v2 && await vigente(a)) return v2;
    } catch (_) {}
    throw err;
  }
}

var temporizador = null;
function actualizarPronto() {
  if (temporizador) return;
  temporizador = setTimeout(function () { temporizador = null; actualizar(null).catch(function () {}); }, 1500);
}

var actualizando = null;
var actualizandoId = null;
var repetirActualizacion = false;
function actualizar(origen) {
  if (actualizando) {
    return acceso().then(function (a) {
      if (actualizando && !a.cerrado && actualizandoId !== null && actualizandoId !== a.id) {
        return actualizando.catch(function () {}).then(function () { return actualizar(origen); });
      }
      return actualizando || { ok: true, cambiados: 0 };
    });
  }
  var p = Promise.resolve().then(function () { return hacerActualizacion(origen); }).finally(function () {
    if (actualizando === p) { actualizando = null; actualizandoId = null; }
  });
  actualizando = p;
  return p;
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
  var a = await acceso();
  actualizandoId = a.id;
  if (a.cerrado) return { ok: false, motivo: 'sin-sesion' };
  var man = null;
  try { man = await pedirManifiesto(); } catch (_) { return { ok: false, motivo: 'sin-red' }; }
  if (!man) {
    if ((await sesionValida()) === false && await vigente(a)) await cerrarSesion(true);
    return { ok: false, motivo: 'sin-manifiesto' };
  }
  await comprobar(a);
  var st = await estado();
  if (!st.activa) { st.activa = PREFIJO + 'base'; await guardarEstado(a, st); }
  var actual = st.activa;
  var hashes = st.hashes || {};

  // 1) Ficheros ya guardados: apuntar su huella si aún no la tienen (se guardaron al cargarlos).
  var guardados = await claves(a, actual);
  var rutas = [];
  for (var i = 0; i < guardados.length; i++) {
    var p = new URL(guardados[i].url).pathname;
    if (p === PAGINA || man.files[p]) rutas.push(p);
  }
  if (rutas.indexOf(PAGINA) < 0) {
    var pg = await buscar(actual, PAGINA);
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
        var resp = await buscar(actual, ruta);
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
    await comprobar(a);
    try {
      var rr = await fetch(faltan[f], { credentials: 'same-origin', cache: 'no-store' });
      if (guardable(rr) && !(rr.status === 200 && /text\/html/i.test(String(rr.headers.get('content-type') || '')) && !/\.html$/i.test(faltan[f]))) {
        var buf = await rr.clone().arrayBuffer();
        await guardar(a, actual, faltan[f], rr);
        hashes[faltan[f]] = await sha(buf);
        descargados++; bytes += buf.byteLength;
      }
    } catch (_) {}
  }
  st.hashes = hashes;
  if (!st.build) { st.build = man.build; st.version = man.version || ''; }
  await guardarEstado(a, st);

  if (!cambiados.length) return { ok: true, cambiados: 0, precargados: descargados, bytes: bytes };

  // 3) Hay cambios: preparar una copia nueva completa aparte y activarla en la siguiente carga.
  var nueva = PREFIJO + 'b' + man.build;
  if (st.pendiente && st.pendiente.cache && st.pendiente.cache !== nueva) { try { await borrarCache(a, st.pendiente.cache); } catch (_) {} }
  var dst = nueva;
  var todos = await claves(a, actual);
  for (var k = 0; k < todos.length; k++) {
    var rutaK = new URL(todos[k].url).pathname;
    if (cambiados.indexOf(rutaK) >= 0) continue;
    await comprobar(a);
    var cp = await buscar(actual, todos[k]);
    if (cp) await guardar(a, dst, todos[k], cp);
  }
  var nuevosHashes = Object.assign({}, hashes);
  for (var c = 0; c < cambiados.length; c++) {
    await comprobar(a);
    var rutaC = cambiados[c];
    var rc = await fetch(rutaC, { credentials: 'same-origin', cache: 'no-store' });
    if (!guardable(rc)) return { ok: false, motivo: 'descarga', ruta: rutaC };
    var bc = await rc.clone().arrayBuffer();
    var hc = await sha(bc);
    if (man.files[rutaC] && hc !== man.files[rutaC]) return { ok: false, motivo: 'huella', ruta: rutaC };
    await guardar(a, dst, rutaC, rc);
    nuevosHashes[rutaC] = hc;
    descargados++; bytes += bc.byteLength;
  }
  // El HTML del escritorio se guarda como PAGINA.
  st = await estado();
  // No crear una versión pendiente sin la página: no podría activarse.
  if (!(await buscar(dst, PAGINA)) && st.activa) {
    var paginaAnterior = await buscar(st.activa, PAGINA);
    if (paginaAnterior && cambiados.indexOf(PAGINA) < 0) await guardar(a, dst, PAGINA, paginaAnterior);
  }
  st.pendiente = { cache: nueva, build: man.build, version: man.version || '', hashes: nuevosHashes, versionAnterior: st.version || '' };
  await guardarEstado(a, st);
  await comprobar(a);
  try {
    var cls = await self.clients.matchAll({ type: 'window' });
    cls.forEach(function (cl) { try { cl.postMessage({ tipo: 'win95-ui-actualizada', version: man.version || '', cambiados: cambiados.length }); } catch (_) {} });
  } catch (_) {}
  return { ok: true, cambiados: cambiados.length, rutas: cambiados, precargados: descargados, bytes: bytes };
}

self.addEventListener('message', function (e) {
  var d = e.data || {};
  function responder(msg) {
    try {
      if (e.ports && e.ports[0]) e.ports[0].postMessage(msg);
      else if (e.source) e.source.postMessage(msg);
    } catch (_) {}
  }
  if (d.tipo === 'win95-ui-salir') {
    e.waitUntil((async function () {
      try { await cerrarSesion(!d.marcado); } finally { if (e.ports && e.ports[0]) responder({ tipo: 'win95-ui-salir', ok: true }); }
    })());
  } else if (d.tipo === 'win95-ui-actualizar') {
    e.waitUntil(actualizar(null).catch(function (err) { return { ok: false, motivo: err && err.cancelado ? 'sin-sesion' : 'error' }; }).then(function (r) {
      responder({ tipo: 'win95-ui-resultado', resultado: r });
    }));
  } else if (d.tipo === 'win95-ui-estado') {
    e.waitUntil((async function () {
      var a = await acceso();
      if (a.cerrado) { responder({ tipo: 'win95-ui-estado', estado: { build: '', version: '', ficheros: 0, pendiente: null, aviso: null } }); return; }
      var st = await estado();
      var n = 0;
      try { if (st.activa) n = (await claves(a, st.activa)).length; } catch (_) {}
      var aviso = st.aviso || null;
      if (aviso && !d.conservar) {
        // Releer para no sobrescribir un estado más reciente.
        var reciente = await estado();
        aviso = reciente.aviso || null;
        if (aviso) { reciente.aviso = null; await guardarEstado(a, reciente); }
      }
      if (!(await vigente(a))) aviso = null;
      responder({ tipo: 'win95-ui-estado', estado: { build: st.build, version: st.version, ficheros: n, pendiente: st.pendiente ? st.pendiente.version : null, aviso: aviso } });
    })());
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
    e.respondWith(pagina(req).catch(function () { return fetch(req); }).then(async function (res) {
      // Asignar a esta carga la versión activa, para que sus ficheros salgan todos de la misma copia.
      try {
        var a = await acceso();
        if (!a.cerrado && res.status === 200) {
          var st = await estado();
          if (st.activa && e.resultingClientId) memoria.clientes[e.resultingClientId] = st.activa;
        }
      } catch (_) {}
      return res;
    }));
    return;
  }
  if (req.method !== 'GET') return;
  if (u.pathname === MANIFIESTO) return;
  if (!esInterfaz(u)) return;
  e.respondWith(fichero(req, e.clientId).catch(function () { return fetch(req); }));
});
