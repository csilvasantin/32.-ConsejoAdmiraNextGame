import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const mod = { exports: {} };
vm.runInNewContext(readFileSync(new URL('./windows95/pantalla-completa-barra.js', import.meta.url), 'utf8'), { module: mod, Date });
const L = mod.exports;
const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');

class Nodo {
  constructor(id = '', parent = null) {
    this.id = id; this.parentElement = parent; this.nodeType = 1;
    this.children = []; this.listeners = {}; this.attrs = {}; this.classes = new Set();
    this.textContent = ''; this.hidden = false; this.lang = 'es';
    const attrs = this.attrs;
    this.style = {
      cssText: '',
      setProperty(k, v) { this[k] = v; }
    };
    const c = this.classes;
    this.classList = {
      add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x),
      toggle: (x, on) => { if (on === undefined) on = !c.has(x); if (on) c.add(x); else c.delete(x); return on; }
    };
    this.setAttribute = (k, v) => { attrs[k] = String(v); };
    if (parent) parent.children.push(this);
  }
  appendChild(n) { this.children.push(n); n.parentElement = this; return n; }
  addEventListener(type, fn, opts) { (this.listeners[type] ||= []).push({ fn, opts }); }
  querySelector() { return null; }
  contains(n) { for (let x = n; x; x = x.parentElement) if (x === this) return true; return false; }
  getBoundingClientRect() { return { top: 700, left: 0, width: 1000, height: 28 }; }
  emitir(type, data = {}) {
    const e = { type, target: this, button: 0, detail: 2, defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...data };
    const path = [];
    for (let n = e.target; n; n = n.parentElement || n.owner) path.push(n);
    for (const n of path) for (const l of n.listeners[type] || []) l.fn(e);
    return e;
  }
}

function entorno(opts = {}) {
  const timers = new Set();
  const doc = new Nodo('document');
  doc.readyState = 'complete';
  doc.documentElement = doc.appendChild(new Nodo('html'));
  doc.head = doc.documentElement.appendChild(new Nodo('head'));
  doc.body = doc.documentElement.appendChild(new Nodo('body'));
  const stage = doc.body.appendChild(new Nodo('stage'));
  const bar = stage.appendChild(new Nodo('taskbar'));
  const start = bar.appendChild(new Nodo('start'));
  const startChild = start.appendChild(new Nodo(''));
  const tasks = bar.appendChild(new Nodo('tasks'));
  const task = tasks.appendChild(new Nodo(''));
  const taskChild = task.appendChild(new Nodo(''));
  const tray = bar.appendChild(new Nodo('tray'));
  const clock = tray.appendChild(new Nodo('clock'));
  const volume = tray.appendChild(new Nodo('traySpk'));
  const language = tray.appendChild(new Nodo('language'));
  const menu = stage.appendChild(new Nodo('tbmenu'));
  const tm = menu.appendChild(new Nodo('tm-fullscreen'));
  const smenu = stage.appendChild(new Nodo('smenu'));
  const mi = smenu.appendChild(new Nodo('mi-fullscreen'));
  const calls = { entrar: 0, salir: 0, ajustar: 0 };
  function find(n, id) {
    if (n.id === id) return n;
    for (const c of n.children) { const f = find(c, id); if (f) return f; }
    return null;
  }
  doc.getElementById = id => find(doc, id);
  doc.createElement = () => new Nodo();
  let lang = opts.lang || 'es';
  const win = new Nodo('window');
  const events = [];
  win.document = doc;
  win.navigator = { userAgent: opts.ua || 'Desktop Chrome', standalone: !!opts.standalone };
  win.innerWidth = 1280; win.innerHeight = 800;
  win.Event = Event;
  win.AdmiraIdioma = { lang: () => lang };
  win.setTimeout = fn => { const t = setTimeout(() => { timers.delete(t); fn(); }, 10000); t.unref(); timers.add(t); return t; };
  win.clearTimeout = t => { clearTimeout(t); timers.delete(t); };
  win.dispatchEvent = e => { events.push(e.type); if (e.type === 'win95-barra-fullscreen') calls.ajustar++; win.emitir(e.type, { target: win }); return true; };
  const prefix = opts.webkit ? 'webkit' : '';
  if (opts.api !== 'missing') {
    doc.documentElement[opts.webkit ? 'webkitRequestFullscreen' : 'requestFullscreen'] = function () {
      assert.equal(this, doc.documentElement);
      calls.entrar++;
      if (opts.api === 'throw') throw new Error('denied');
      if (opts.api === 'reject') return Promise.reject(new Error('denied'));
      doc[prefix ? 'webkitFullscreenElement' : 'fullscreenElement'] = this;
      doc.emitir(prefix ? 'webkitfullscreenchange' : 'fullscreenchange');
      return opts.webkit ? undefined : Promise.resolve();
    };
    doc[opts.webkit ? 'webkitExitFullscreen' : 'exitFullscreen'] = function () {
      assert.equal(this, doc);
      calls.salir++;
      if (opts.exitReject) return Promise.reject(new Error('denied'));
      doc[prefix ? 'webkitFullscreenElement' : 'fullscreenElement'] = null;
      doc.emitir(prefix ? 'webkitfullscreenchange' : 'fullscreenchange');
      return opts.webkit ? undefined : Promise.resolve();
    };
  }
  if (opts.disabled) doc.fullscreenEnabled = false;
  const api = L.montar(win);
  function toque(target, type = 'normal') {
    const t = { identifier: 1, clientX: 100, clientY: 710 };
    if (type === 'multi') {
      doc.emitir('touchstart', { target, touches: [t, { ...t, identifier: 2 }] });
    } else doc.emitir('touchstart', { target, touches: [t] });
    if (type === 'move') doc.emitir('touchmove', { target, touches: [{ ...t, clientX: 150 }] });
    if (type === 'cancel') doc.emitir('touchcancel', { target });
    else doc.emitir('touchend', { target, touches: [], changedTouches: [t] });
  }
  return {
    doc, win, bar, stage, start, startChild, tasks, task, taskChild, tray, clock, volume, language,
    menu, tm, mi, api, calls, events, toque,
    cambiarIdioma(l) { lang = l; win.dispatchEvent(new Event('admira:languagechange')); },
    limpiar() { for (const t of timers) clearTimeout(t); timers.clear(); }
  };
}
const tick = () => new Promise(r => setImmediate(r));
function prueba(nombre, fn) {
  test(nombre, async t => {
    const lista = [];
    t.after(() => lista.forEach(e => e.limpiar()));
    await fn(opts => { const e = entorno(opts); lista.push(e); return e; });
  });
}

prueba('solo el fondo de la barra y de la lista de ventanas cuentan como espacio libre', mk => {
  const e = mk();
  assert.equal(L.esVacio(e.bar, e.bar), true);
  assert.equal(L.esVacio(e.bar, e.tasks), true);
  assert.equal(L.esVacio(e.bar, { nodeType: 3, parentElement: e.bar }), true);
  for (const n of [e.start, e.startChild, e.task, e.taskChild, e.tray, e.clock, e.volume, e.language, e.stage, null])
    assert.equal(L.esVacio(e.bar, n), false);
  assert.equal(L.esVacio(null, e.bar), false);
});

prueba('doble clic en controles no activa la pantalla completa', async mk => {
  const e = mk();
  for (const n of [e.start, e.startChild, e.task, e.taskChild, e.tray, e.clock, e.volume, e.language]) {
    const ev = e.bar.emitir('dblclick', { target: n });
    assert.equal(ev.defaultPrevented, false);
    e.toque(n); e.toque(n);
  }
  await tick();
  assert.equal(e.calls.entrar, 0);
});

prueba('doble clic entra y otro doble clic sale; la ventana se reajusta', async mk => {
  const e = mk();
  e.bar.emitir('dblclick');
  await tick();
  assert.equal(e.doc.fullscreenElement, e.doc.documentElement);
  assert.equal(e.tm.textContent, 'Salir de pantalla completa');
  assert.ok(e.doc.documentElement.classList.contains('win95-barra-fullscreen'));
  e.tasks.emitir('dblclick');
  await tick();
  assert.equal(e.doc.fullscreenElement, null);
  assert.deepEqual([e.calls.entrar, e.calls.salir], [1, 1]);
  assert.equal(e.tm.textContent, 'Pantalla completa');
  assert.ok(e.calls.ajustar >= 2);
});

prueba('dos clics mixtos entre un botón y el fondo no cambian el estado', async mk => {
  const e = mk();
  e.doc.emitir('pointerdown', { target: e.start, pointerType: 'mouse' });
  e.doc.emitir('pointerdown', { target: e.bar, pointerType: 'mouse' });
  e.bar.emitir('dblclick', { isTrusted: true, detail: 2 });
  await tick();
  assert.equal(e.calls.entrar, 0);
  e.doc.emitir('pointerdown', { target: e.bar, pointerType: 'mouse' });
  e.doc.emitir('pointerdown', { target: e.bar, pointerType: 'mouse' });
  e.bar.emitir('dblclick', { isTrusted: true, detail: 2 });
  await tick();
  assert.equal(e.calls.entrar, 1);
});

prueba('Safari con prefijo webkit entra y sale, y Esc sincroniza el menú', async mk => {
  const e = mk({ webkit: true });
  assert.equal(await e.api.alternar(), 'dentro');
  assert.equal(await e.api.alternar(), 'fuera');
  await e.api.alternar();
  e.doc.webkitFullscreenElement = null;
  e.doc.emitir('webkitfullscreenchange');
  assert.equal(e.tm.textContent, 'Pantalla completa');
});

prueba('doble toque alterna una sola vez sin cancelar gestos', async mk => {
  const e = mk();
  e.toque(e.bar);
  await tick();
  assert.equal(e.calls.entrar, 0);
  e.toque(e.bar);
  await tick();
  assert.equal(e.calls.entrar, 1);
  e.bar.emitir('dblclick');
  await tick();
  assert.equal(e.calls.salir, 0);
  e.toque(e.bar); e.toque(e.bar);
  await tick();
  assert.equal(e.calls.salir, 1);
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
    for (const l of e.doc.listeners[type]) assert.equal(l.opts.passive, true);
});

prueba('desplazar, cancelar o usar varios dedos no activa la pantalla completa', async mk => {
  const e = mk();
  for (const mode of ['move', 'cancel', 'multi']) {
    e.toque(e.bar, mode); e.toque(e.bar, mode);
  }
  e.toque(e.bar); e.toque(e.start); e.toque(e.bar);
  await tick();
  assert.equal(e.calls.entrar, 0);
});

prueba('si falta la función o el navegador la rechaza, muestra un aviso sin errores', async mk => {
  for (const opts of [{ api: 'missing' }, { api: 'reject' }, { api: 'throw' }, { disabled: true }]) {
    const e = mk(opts);
    assert.equal(await e.api.alternar(), 'alternativa');
    assert.equal(e.api.activo(), false);
    assert.equal(e.doc.getElementById('win95-barra-fs-aviso').textContent, L.textos.es.noDisponible);
    assert.ok(e.doc.documentElement.classList.contains('win95-barra-fullscreen-no-disponible'));
  }
  const salir = mk({ exitReject: true });
  await salir.api.alternar();
  assert.equal(await salir.api.alternar(), 'alternativa');
  assert.equal(salir.doc.getElementById('win95-barra-fs-aviso').textContent, L.textos.es.salirError);
});

prueba('iPhone explica cómo añadirlo a la pantalla de inicio en ambos idiomas', async mk => {
  const e = mk({ api: 'missing', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
  await e.api.alternar();
  const a = e.doc.getElementById('win95-barra-fs-aviso');
  assert.match(a.textContent, /Añadir a pantalla de inicio/);
  e.cambiarIdioma('en');
  assert.match(a.textContent, /Add to Home Screen/);
  const instalado = mk({ api: 'missing', ua: 'iPhone', standalone: true, lang: 'en' });
  await instalado.api.alternar();
  // Abierto desde la pantalla de inicio ya ocupa la pantalla: no se muestra aviso (2-ene-2027, iPhone Duo).
  const av = instalado.doc.getElementById('win95-barra-fs-aviso');
  assert.ok(!av || av.hidden || av.style.display === 'none', 'sin aviso si ya está en pantalla de inicio');
});

prueba('menús bilingües y activación con clic y teclado', async mk => {
  const e = mk({ lang: 'en' });
  assert.equal(e.tm.textContent, 'Fullscreen');
  assert.equal(e.mi.textContent, 'Fullscreen');
  e.menu.hidden = false;
  e.tm.emitir('click');
  await tick();
  assert.equal(e.menu.hidden, true);
  assert.equal(e.tm.textContent, 'Exit fullscreen');
  e.cambiarIdioma('es');
  assert.equal(e.tm.textContent, 'Salir de pantalla completa');
  e.mi.emitir('keydown', { key: 'Enter' });
  await tick();
  assert.equal(e.api.activo(), false);
  assert.equal(e.mi.textContent, 'Pantalla completa');
  assert.deepEqual(Object.keys(L.textos).sort(), ['en', 'es']);
});

test('Win95 incluye el módulo y las dos opciones de menú', () => {
  assert.match(html, /id="tm-fullscreen"/);
  assert.match(html, /id="mi-fullscreen"/);
  assert.match(html, /<script src="\/windows95\/pantalla-completa-barra\.js\?v=[^"]+"><\/script>/);
  assert.match(html, /win95-barra-fullscreen/);
});
