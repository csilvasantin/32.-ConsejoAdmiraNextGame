import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('./' + p, import.meta.url), 'utf8');
const tick = async () => { await new Promise(r => setImmediate(r)); await new Promise(r => setImmediate(r)); };
const url = n => 'https://stock.admira.store/stock/' + n + '/asset.mp4';

function setup(navigator) {
  const events = new EventTarget();
  const disk = new Map(), downloads = [], pending = new Map(), blobs = new Map();
  let seq = 0;
  function blob(u) { const b = 'blob:https://www.admira.live/' + (++seq) + '/' + u; blobs.set(b, u); return b; }
  const cache = {
    async estaEnDisco(u) { return disk.has(u); },
    async leerDeDisco(u) { return disk.has(u) ? blob(u) : ''; },
    async listarGuardadas() { return [...disk.keys()]; },
    estaDescargando() { return false; },
    revocarBlob(b) { blobs.delete(b); },
    async obtenerMedia(u) {
      if (disk.has(u)) return { url: blob(u), esBlob: true };
      downloads.push(u);
      await new Promise(r => pending.set(u, r));
      pending.delete(u);
      disk.set(u, true);
      return { url: blob(u), esBlob: true };
    }
  };
  const document = {
    documentElement: { lang: 'es' },
    getElementById() { return null; },
    addEventListener() {}
  };
  let lang = 'es';
  const root = {
    navigator,
    document, location: { href: 'https://www.admira.live/win95/', origin: 'https://www.admira.live' },
    URL, Map, Set, Promise, console,
    AdmiraIdioma: { lang: () => lang },
    Win95MediaCache: cache,
    addEventListener(type, fn) { events.addEventListener(type, fn); },
    setTimeout(fn, ms) { const t = setTimeout(fn, ms); t.unref(); return t; },
    clearTimeout, setInterval, clearInterval
  };
  vm.runInNewContext(read('windows95/apps/admiratv-mando.js'), { window: root });
  return { M: root.Win95TvMando, emit: type => events.dispatchEvent(new Event(type)), disk, downloads, pending, blobs, cache, finish(u) { const r = pending.get(u); assert.ok(r, 'no download ' + u); r(); }, setLang(l) { lang = l; } };
}

test('pseudostreaming: pendiente, descargando y descargado; la copia local no vuelve a la red', async () => {
  const f = setup(), u = url('1?v=1');
  assert.equal(f.M.status(u), 'pendiente');
  const one = f.M.obtain(u), two = f.M.obtain(u);
  await tick();
  assert.equal(f.M.status(u), 'descargando');
  assert.deepEqual(f.downloads, [u]);
  f.finish(u);
  const [a, b] = await Promise.all([one, two]);
  assert.equal(a.local, true);
  assert.equal(b.local, true);
  assert.match(a.url, /^blob:/);
  assert.notEqual(a.url, b.url);
  assert.equal(f.M.status(u), 'descargada');
  const again = await f.M.obtain(u);
  assert.equal(again.local, true);
  assert.equal(f.downloads.length, 1);
  f.M.release(a.url);
  assert.ok(f.blobs.has(b.url), 'liberar un consumidor no afecta a otro');

  const changed = url('1?v=2');
  const next = f.M.obtain(changed);
  await tick();
  assert.deepEqual(f.downloads, [u, changed]);
  f.finish(changed);
  assert.equal((await next).local, true);
});

test('pseudostreaming: reconoce archivos guardados por otros reproductores y descarga el resto en orden', async () => {
  const f = setup();
  f.disk.set(url(1), true);
  await f.M.refresh(true);
  assert.equal(f.M.status(url(1)), 'descargada');
  const items = Array.from({ length: 6 }, (_, i) => ({ url: url(i), tipo: 'video' }));
  f.disk.set(url(0), true);
  f.M.prefetch(items, 0);
  await tick();
  assert.equal(f.M.status(url(2)), 'descargando');
  assert.equal(f.M.status(url(3)), 'pendiente');
  for (const i of [2, 3, 4, 5]) { f.finish(url(i)); await tick(); }
  assert.deepEqual(f.downloads, [url(2), url(3), url(4), url(5)]);
  assert.equal(f.M.status(url(5)), 'descargada');

  const wrapped = setup();
  wrapped.disk.set(url(4), true);
  wrapped.M.prefetch(items, 4);
  await tick();
  for (const i of [5, 0, 1, 2, 3]) { wrapped.finish(url(i)); await tick(); }
  assert.deepEqual(wrapped.downloads, [url(5), url(0), url(1), url(2), url(3)]);

  f.disk.delete(url(1));
  await f.M.refresh(true);
  assert.equal(f.M.status(url(1)), 'pendiente');
});

test('pseudostreaming: pausa por datos limitados, batería, cuota y desconexión; reanuda después', async () => {
  const connection = new EventTarget();
  connection.saveData = true;
  const battery = new EventTarget();
  battery.level = .1; battery.charging = false;
  let quota = 1000 * 1024 * 1024, usage = quota - 1000;
  const navigator = { onLine: true, connection, getBattery: async () => battery, storage: { estimate: async () => ({ quota, usage }) } };
  const f = setup(navigator);
  await tick();
  f.disk.set(url(0), true);
  const items = [0, 1, 2].map(i => ({ url: url(i), tipo: 'video' }));
  f.M.prefetch(items, 0);
  await tick();
  assert.equal(f.M.prefetchState().paused, 'metered');
  connection.saveData = false; connection.dispatchEvent(new Event('change'));
  await tick();
  assert.equal(f.M.prefetchState().paused, 'battery');
  battery.charging = true; battery.dispatchEvent(new Event('chargingchange'));
  await tick();
  assert.equal(f.M.prefetchState().paused, 'storage');
  assert.deepEqual(f.downloads, []);

  usage = 0;
  f.M.prefetch(items, 0);
  await tick();
  assert.deepEqual(f.downloads, [url(1)]);
  f.finish(url(1));
  navigator.onLine = false;
  await tick();
  assert.equal(f.M.prefetchState().paused, 'offline');
  assert.deepEqual(f.downloads, [url(1)]);
  navigator.onLine = true;
  f.emit('online');
  await tick();
  assert.deepEqual(f.downloads, [url(1), url(2)]);
  f.finish(url(2));
  await tick();
  assert.equal(f.M.prefetchState().queued, 0);
  f.M.prefetch(items, 0);
  await tick();
  assert.deepEqual(f.downloads, [url(1), url(2)]);
  f.M.stopPrefetch();
});

test('mando admira.tv: textos en español e inglés, colores y hashtags intactos', () => {
  const f = setup();
  assert.deepEqual(Object.keys(f.M.texts.en).sort(), Object.keys(f.M.texts.es).sort());
  const labels = () => ['descargada', 'descargando', 'pendiente'].map(k => f.M.texts[f.M.lang()][k]);
  assert.deepEqual(labels(), ['Descargado', 'Descargándose', 'Pendiente']);
  f.setLang('en');
  assert.deepEqual(labels(), ['Downloaded', 'Downloading', 'Pending']);
  assert.deepEqual([...f.M.tagsOf({ tags: ['#AdmiraMediaPlayer', '#GoWest', '#AdmiraMediaPlayer'] })], ['#AdmiraMediaPlayer', '#GoWest']);
  const css = read('windows95/apps/admiratv-mando.css');
  assert.match(css, /#00d000/i);
  assert.match(css, /#ff2020/i);
  assert.match(css, /pendiente/);
  const html = read('windows95/index.html');
  assert.ok(html.indexOf('/windows95/apps/admiratv-mando.js') < html.indexOf('/windows95/apps/mediaplayer.js'));
  assert.ok(html.includes('/windows95/apps/admiratv-mando.css'));
  const player = read('windows95/apps/mediaplayer.js');
  assert.ok(player.includes("window.Win95TvMando.obtain(url"));
  assert.ok(read("win95-foldphones-navegador.mjs").includes("globalThis.Win95TvMando.obtain(url"));
});
