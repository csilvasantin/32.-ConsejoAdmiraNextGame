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
  if (u.pathname === '/favicon.ico') return true;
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
  catalogoMem = null; catalogoAcceso = null; enDescarga = {};
  cicloDescarga = { id: cicloDescarga.id + 1, tipo: '', activo: false, version: '', total: 0, hechos: 0, fallidos: 0, bytes: 0, totalBytes: 0, pendientes: [], guardados: [], errores: [] };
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

// 2-ene-2027 · Estado de cada descarga: verde = guardado, rojo = descargando, blanco = aún no empezado.
var CATALOGO = '/__win95ui/catalogo';
var catalogoMem = null;
var catalogoAcceso = null;
var catalogoCarga = null;
var enDescarga = {};
var cicloDescarga = { id: 0, tipo: '', activo: false, version: '', total: 0, hechos: 0, fallidos: 0, bytes: 0, totalBytes: 0, pendientes: [], guardados: [], errores: [] };
var avisoProgresoTimer = null;

async function leerCatalogo() {
  var a = await acceso();
  if (a.cerrado) return null;
  if (catalogoMem && catalogoAcceso === a.id) return catalogoMem;
  var r = await buscar(META, CATALOGO);
  try {
    if (r) { catalogoMem = await r.json(); catalogoAcceso = a.id; return catalogoMem; }
  } catch (_) {}
  if (!catalogoCarga) {
    catalogoCarga = (async function () {
      var m = await pedirManifiesto();
      if (m) await guardarCatalogo(a, m);
      return m;
    })().catch(function () { return null; }).finally(function () { catalogoCarga = null; });
  }
  return await catalogoCarga;
}
async function guardarCatalogo(a, m) {
  var actual = catalogoMem;
  if (!actual || catalogoAcceso !== a.id) {
    var r = await buscar(META, CATALOGO);
    try { actual = r ? await r.json() : null; } catch (_) { actual = null; }
  }
  if (!actual || actual.build !== m.build || !actual.sizes || actual.version !== (m.version || '')) {
    await escribir(a, META, function (c) {
      return escribirJson(c, CATALOGO, { build: m.build, version: m.version || '', files: m.files, sizes: m.sizes || {}, precarga: m.precarga || [] });
    });
  }
  catalogoMem = { build: m.build, version: m.version || '', files: m.files, sizes: m.sizes || {}, precarga: m.precarga || [] };
  catalogoAcceso = a.id;
}
function candidatoExtra(u) {
  if (AUTH.test(u.pathname) || u.pathname.indexOf('/api/') === 0) return false;
  if (u.pathname === MANIFIESTO || u.pathname === '/win95-interfaz-sw.js') return false;
  if (/^\/(functions|control)\//.test(u.pathname)) return false;
  return /\.(m?js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf|mp3|m4a|aac|ogg|wav|mp4|webm|glb|gltf|wasm)$/i.test(u.pathname);
}
function externoPermitido(u) {
  if (u.protocol !== 'https:') return false;
  if (u.hostname === 'fonts.googleapis.com') return /^\/css2?$/.test(u.pathname);
  if (u.hostname === 'fonts.gstatic.com') return /\.(woff2?|ttf|otf)$/i.test(u.pathname);
  if (u.hostname === 'img.youtube.com' || u.hostname === 'i.ytimg.com') return /^\/vi(?:_webp)?\/[\w-]+\/[\w.-]+\.(jpg|webp)$/i.test(u.pathname);
  if (u.hostname === 'stock.admira.store') return u.pathname.indexOf('/stock/') === 0 && /\.(png|jpe?g|gif|svg|webp|avif|mp3|m4a|ogg|wav|mp4|webm)$/i.test(u.pathname);
  return false;
}
function claveRuta(url) {
  var u = new URL(url, self.location.origin);
  return u.origin === self.location.origin ? u.pathname : u.href;
}
function resumenProgreso() {
  return {
    id: cicloDescarga.id, tipo: cicloDescarga.tipo, activo: cicloDescarga.activo,
    version: cicloDescarga.version, total: cicloDescarga.total, hechos: cicloDescarga.hechos,
    fallidos: cicloDescarga.fallidos, bytes: cicloDescarga.bytes, totalBytes: cicloDescarga.totalBytes,
    descargando: Object.keys(enDescarga),
    pendientes: cicloDescarga.pendientes || [],
    preparados: cicloDescarga.guardados || []
  };
}
function emitirProgreso(inmediato) {
  if (inmediato && avisoProgresoTimer) { clearTimeout(avisoProgresoTimer); avisoProgresoTimer = null; }
  if (avisoProgresoTimer) return;
  function enviar() {
    avisoProgresoTimer = null;
    acceso().then(function (a) {
      if (a.cerrado) return;
      return self.clients.matchAll({ type: 'window' }).then(function (cs) {
        var p = resumenProgreso();
        cs.forEach(function (c) { try { c.postMessage({ tipo: 'win95-ui-progreso', progreso: p }); } catch (_) {} });
      });
    }).catch(function () {});
  }
  if (inmediato) enviar(); else avisoProgresoTimer = setTimeout(enviar, 300);
}
function iniciarDescarga(ruta) {
  enDescarga[ruta] = (enDescarga[ruta] || 0) + 1;
  emitirProgreso(false);
}
function terminarDescarga(ruta) {
  if (enDescarga[ruta] > 1) enDescarga[ruta]--; else delete enDescarga[ruta];
  emitirProgreso(false);
}
function comenzarCiclo(tipo, rutas, man) {
  var sizes = (man && man.sizes) || {};
  cicloDescarga = {
    id: cicloDescarga.id + 1, tipo: tipo, activo: true, version: (man && man.version) || '',
    total: rutas.length, hechos: 0, fallidos: 0, bytes: 0,
    totalBytes: rutas.reduce(function (n, r) { return n + (sizes[r] || 0); }, 0),
    pendientes: tipo === 'actualizacion' ? rutas.slice() : [], guardados: [], errores: []
  };
  emitirProgreso(true);
}
function avanzarCiclo(ruta, ok, n) {
  if (ok) {
    cicloDescarga.hechos++;
    cicloDescarga.bytes += n || 0;
    cicloDescarga.guardados.push(ruta);
    cicloDescarga.pendientes = cicloDescarga.pendientes.filter(function (p) { return p !== ruta; });
  } else {
    cicloDescarga.fallidos++;
    cicloDescarga.errores.push(ruta);
  }
  emitirProgreso(false);
}
function finalizarCiclo() {
  if (cicloDescarga.activo) {
    cicloDescarga.activo = false;
    emitirProgreso(true);
  }
}

async function conRango(req, res) {
  var range = req.headers && req.headers.get('range');
  if (!range || !res || res.status !== 200) return res;
  var m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (!m[1] && !m[2])) return res;
  var buf = await res.clone().arrayBuffer();
  var total = buf.byteLength;
  var inicio, fin;
  if (!m[1]) { inicio = Math.max(0, total - Number(m[2])); fin = total - 1; }
  else { inicio = Number(m[1]); fin = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1; }
  if (inicio >= total || inicio > fin) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + total } });
  }
  var h = new Headers(res.headers);
  h.set('Content-Range', 'bytes ' + inicio + '-' + fin + '/' + total);
  h.set('Content-Length', String(fin - inicio + 1));
  h.set('Accept-Ranges', 'bytes');
  return new Response(buf.slice(inicio, fin + 1), { status: 206, statusText: 'Partial Content', headers: h });
}
function respuestaConTamano(res, buf) {
  var h = new Headers(res.headers);
  h.delete('content-encoding');
  h.set('x-win95-bytes', String(buf.byteLength));
  return new Response(buf, { status: res.status, statusText: res.statusText, headers: h });
}

var revisadosExternos = {};
async function externo(req) {
  var a = await acceso();
  if (a.cerrado) return fetch(req);
  var st = await estado();
  var nombre = st.activa;
  if (!nombre) return fetch(req);
  var url = req.url;
  var hit = await buscar(nombre, url);
  var cat = await leerCatalogo();
  var version = cat ? cat.build : st.build;
  if (hit) {
    if (!(await vigente(a))) return fetch(req);
    return conRango(req, hit);
  }
  iniciarDescarga(url);
  try {
    var r = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!r || r.status !== 200 || r.redirected) return r && r.type !== 'opaqueredirect' ? r : await fetch(req);
    var cc = String(r.headers.get('cache-control') || '');
    var ct = String(r.headers.get('content-type') || '');
    if (/no-store/i.test(cc) || /text\/html/i.test(ct)) return r;
    var buf = await r.arrayBuffer();
    if (buf.byteLength > 30 * 1024 * 1024) return new Response(buf, { status: 200, headers: r.headers });
    var copia = respuestaConTamano(r, buf);
    var headers = new Headers(copia.headers);
    headers.set('x-win95-build', version || '');
    var guardada = new Response(buf, { status: 200, headers: headers });
    await guardar(a, nombre, url, guardada.clone());
    revisadosExternos[url] = version;
    return conRango(req, guardada);
  } catch (e) {
    if (e && e.cancelado) return fetch(req);
    return fetch(req);
  } finally { terminarDescarga(url); }
}

// Los recursos externos no figuran en el manifiesto: en cada publicación se comprueba su cabecera.
// Solo se vuelve a descargar el contenido si cambió.
async function comprobarExternos(a, man, nombre) {
  var ks = await claves(a, nombre);
  for (var i = 0; i < ks.length; i++) {
    await comprobar(a);
    var url = ks[i].url;
    var u = new URL(url);
    if (u.origin === self.location.origin || !externoPermitido(u)) continue;
    if (revisadosExternos[url] === man.build) continue;
    revisadosExternos[url] = man.build;
    try {
      var viejo = await buscar(nombre, url);
      if (!viejo || viejo.headers.get('x-win95-build') === man.build) continue;
      var h = await fetch(url, { method: 'HEAD', mode: 'cors', credentials: 'omit' });
      if (!h.ok) continue;
      var etag = h.headers.get('etag'), fecha = h.headers.get('last-modified');
      var igual = (etag && etag === viejo.headers.get('etag')) || (!etag && fecha && fecha === viejo.headers.get('last-modified'));
      var nuevo;
      if (igual) {
        var hs = new Headers(viejo.headers);
        hs.set('x-win95-build', man.build);
        nuevo = new Response(await viejo.arrayBuffer(), { status: 200, headers: hs });
      } else {
        iniciarDescarga(url);
        try {
          var r = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (!r.ok || r.status !== 200 || /no-store/i.test(r.headers.get('cache-control') || '')) continue;
          var b = await r.arrayBuffer();
          if (b.byteLength > 30 * 1024 * 1024) continue;
          var nh = new Headers(r.headers); nh.delete('content-encoding');
          nh.set('x-win95-bytes', String(b.byteLength)); nh.set('x-win95-build', man.build);
          nuevo = new Response(b, { status: 200, headers: nh });
        } finally { terminarDescarga(url); }
      }
      await guardar(a, nombre, url, nuevo);
    } catch (e) { if (e && e.cancelado) throw e; }
  }
}

async function inventario(detalle) {
  var a = await acceso();
  if (a.cerrado) return { cerrado: true };
  var st = await estado();
  var cat = null;
  try {
    var cr = await buscar(META, CATALOGO);
    cat = cr ? await cr.json() : null;
  } catch (_) {}
  var ks = await caches.keys();
  var activas = {};
  var totalBytes = 0, totalGuardados = 0;
  var sizes = (cat && cat.sizes) || {};
  var nombres = ks.filter(function (k) { return k.indexOf(PREFIJO) === 0 || k === SHELL_ANTIGUA; });
  var pendientesGuardados = {};
  for (var i = 0; i < nombres.length; i++) {
    var nombre = nombres[i];
    if (nombre === META) {
      // Los metadatos también ocupan espacio.
    }
    var entradas = await claves(a, nombre);
    for (var j = 0; j < entradas.length; j++) {
      var key = claveRuta(entradas[j].url);
      var tam = sizes[key];
      if (typeof tam !== 'number' || nombre === META) {
        var resp = await buscar(nombre, entradas[j]);
        if (resp) {
          var declarado = resp.headers.get('x-win95-bytes');
          if (declarado !== null) tam = Number(declarado);
          else tam = (await resp.clone().blob()).size;
        } else tam = 0;
      }
      totalBytes += tam || 0;
      totalGuardados++;
      if (nombre === st.activa) activas[key] = tam || 0;
      if (st.pendiente && nombre === st.pendiente.cache) pendientesGuardados[key] = tam || 0;
    }
  }
  var todos = {};
  if (cat && cat.files) Object.keys(cat.files).forEach(function (p) { todos[p] = true; });
  Object.keys(activas).forEach(function (p) { todos[p] = true; });
  var pendientes = {};
  if (cicloDescarga.tipo === 'actualizacion' && (cicloDescarga.activo || st.pendiente || cicloDescarga.fallidos)) {
    (cicloDescarga.pendientes || []).forEach(function (p) { pendientes[p] = true; });
  }
  var preparados = {};
  if (cicloDescarga.tipo === 'actualizacion') (cicloDescarga.guardados || []).forEach(function (p) { preparados[p] = true; });
  var ficheros = [];
  var cuenta = { descargada: 0, descargando: 0, pendiente: 0 };
  Object.keys(todos).sort().forEach(function (p) {
    var color = Object.prototype.hasOwnProperty.call(activas, p) ? 'descargada' : 'pendiente';
    if (preparados[p] && st.pendiente && Object.prototype.hasOwnProperty.call(pendientesGuardados, p)) color = 'descargada';
    if (pendientes[p]) color = 'pendiente';
    if (enDescarga[p]) color = 'descargando';
    cuenta[color]++;
    if (detalle) ficheros.push({ ruta: p, estado: color, bytes: Object.prototype.hasOwnProperty.call(activas, p) ? activas[p] : 0, previsto: sizes[p] || 0 });
  });
  if (!(await vigente(a))) return { cerrado: true };
  return {
    version: st.version || '', versionCatalogo: (cat && cat.version) || '', pendiente: st.pendiente ? st.pendiente.version : null,
    bytes: totalBytes, entradas: totalGuardados, cuenta: cuenta,
    progreso: resumenProgreso(), ficheros: detalle ? ficheros : undefined
  };
}

async function fichero(req, clientId) {
  var u = new URL(req.url);
  var a = await acceso();
  if (a.cerrado) return fetch(req);
  var st = await estado();
  var nombre = (clientId && memoria.clientes[clientId]) || st.activa;
  var hit = null;
  try { if (nombre) hit = await buscar(nombre, req, { ignoreSearch: true }); } catch (_) {}
  if (!(await vigente(a))) return fetch(req);
  if (hit) return conRango(req, hit);
  try {
    var hv = await buscar(SHELL_ANTIGUA, req, { ignoreSearch: true });
    if (hv && !navigator.onLine && await vigente(a)) return conRango(req, hv);
  } catch (_) {}
  var cat = null;
  try { cat = await leerCatalogo(); } catch (_) {}
  var permitido = esInterfaz(u) || !!(cat && cat.files && Object.prototype.hasOwnProperty.call(cat.files, u.pathname));
  var rango = !!req.headers.get('range');
  if (nombre && permitido) iniciarDescarga(u.pathname);
  try {
    var res = await fetch(rango && permitido ? new Request(u.href, { credentials: 'same-origin' }) : req);
    var contentType = String(res.headers.get('content-type') || '');
    if (nombre && permitido && guardable(res) && (!/text\/html/i.test(contentType) || (/\.html$/i.test(u.pathname) && u.pathname.indexOf('/windows95/') === 0))) {
      try {
        var buf = await res.clone().arrayBuffer();
        var copia = respuestaConTamano(res, buf);
        await guardar(a, nombre, sinBusqueda(u), copia.clone());
        return await conRango(req, copia);
      } catch (_) {}
    }
    return res;
  } catch (err) {
    try {
      var v2 = await buscar(SHELL_ANTIGUA, req, { ignoreSearch: true });
      if (v2 && await vigente(a)) return conRango(req, v2);
    } catch (_) {}
    throw err;
  } finally {
    if (nombre && permitido) terminarDescarga(u.pathname);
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
    finalizarCiclo();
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
  // El catálogo nuevo permite conservar y mostrar los ficheros añadidos en esta publicación.
  await guardarCatalogo(a, man);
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
  if (man.files['/favicon.ico'] && nucleo.indexOf('/favicon.ico') < 0) nucleo.push('/favicon.ico');
  (man.precarga || []).forEach(function (k) {
    if (man.files[k] && nucleo.indexOf(k) < 0) nucleo.push(k);
  });
  // Medios y sonidos pequeños de uso habitual del propio escritorio.
  Object.keys(man.files).forEach(function (k) {
    var z = man.sizes && man.sizes[k];
    if (z && z <= 350 * 1024 && (/^\/avatars\//.test(k) || /^\/windows95\/(assets|cabezas-adaptacion|icqgram-gifs|icqgram-stickers)\//.test(k)) && nucleo.indexOf(k) < 0) nucleo.push(k);
  });
  for (var n = 0; n < nucleo.length; n++) if (!conocidos[nucleo[n]]) faltan.push(nucleo[n]);

  var descargados = 0, bytes = 0;
  if (faltan.length) comenzarCiclo(st.build && cambiados.length ? 'actualizacion' : 'inicial', faltan.concat(cambiados), man);
  else if (cambiados.length) comenzarCiclo('actualizacion', cambiados, man);
  for (var f = 0; f < faltan.length; f++) {
    await comprobar(a);
    var rutaF = faltan[f];
    var guardadoF = false, bytesF = 0;
    iniciarDescarga(rutaF);
    try {
      // La página puede haber guardado este fichero mientras se precargaba otro.
      var ya = await buscar(actual, rutaF);
      var rr = ya || await fetch(rutaF, { credentials: 'same-origin', cache: 'no-store' });
      if (guardable(rr) && !(rr.status === 200 && /text\/html/i.test(String(rr.headers.get('content-type') || '')) && !/\.html$/i.test(rutaF))) {
        var buf = await rr.clone().arrayBuffer();
        if (!ya) await guardar(a, actual, rutaF, respuestaConTamano(rr, buf));
        hashes[rutaF] = await sha(buf);
        if (!ya && man.files[rutaF] && hashes[rutaF] !== man.files[rutaF] && cambiados.indexOf(rutaF) < 0) {
          // Se conserva la huella real; la siguiente comprobación vuelve a detectar la diferencia.
        }
        if (!ya) { descargados++; bytes += buf.byteLength; }
        guardadoF = true; bytesF = buf.byteLength;
      }
    } catch (_) {} finally {
      terminarDescarga(rutaF);
      avanzarCiclo(rutaF, guardadoF, bytesF);
    }
  }
  st.hashes = hashes;
  if (!st.build) { st.build = man.build; st.version = man.version || ''; }
  await guardarEstado(a, st);

  if (!cambiados.length) {
    finalizarCiclo();
    await comprobarExternos(a, man, actual);
    return { ok: true, cambiados: 0, precargados: descargados, bytes: bytes };
  }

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
    var hc, bc;
    iniciarDescarga(rutaC);
    try {
      var rc = await fetch(rutaC, { credentials: 'same-origin', cache: 'no-store' });
      if (!guardable(rc)) { avanzarCiclo(rutaC, false, 0); return { ok: false, motivo: 'descarga', ruta: rutaC }; }
      bc = await rc.clone().arrayBuffer();
      hc = await sha(bc);
      if (man.files[rutaC] && hc !== man.files[rutaC]) { avanzarCiclo(rutaC, false, 0); return { ok: false, motivo: 'huella', ruta: rutaC }; }
      await guardar(a, dst, rutaC, respuestaConTamano(rc, bc));
      avanzarCiclo(rutaC, true, bc.byteLength);
    } finally { terminarDescarga(rutaC); }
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
  } else if (d.tipo === 'win95-ui-inventario') {
    e.waitUntil(inventario(!!d.detalle).then(function (r) {
      responder({ tipo: 'win95-ui-inventario', inventario: r });
    }).catch(function () {
      responder({ tipo: 'win95-ui-inventario', inventario: { error: true } });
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
  if (u.origin !== self.location.origin) {
    if (req.method === 'GET' && req.mode !== 'navigate' && externoPermitido(u)) {
      e.respondWith(externo(req).catch(function () { return fetch(req); }));
    }
    return;
  }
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
  if (!esInterfaz(u)) {
    if (!candidatoExtra(u)) return;
    e.respondWith((async function () {
      var a = await acceso();
      if (a.cerrado) return fetch(req);
      var cat = await leerCatalogo();
      if (cat && cat.files && Object.prototype.hasOwnProperty.call(cat.files, u.pathname)) return fichero(req, e.clientId);
      return fetch(req);
    })().catch(function () { return fetch(req); }));
    return;
  }
  e.respondWith(fichero(req, e.clientId).catch(function () { return fetch(req); }));
});
