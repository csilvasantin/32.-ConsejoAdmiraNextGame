import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('./windows95/apps/winamp.js', import.meta.url), 'utf8');
const codigo = js.slice(js.indexOf('var AMP_DURATIONS='), js.indexOf('function stopSound(){'));
const formato = js.slice(js.indexOf('var AMP_FMT=Object.create(null);'), js.indexOf('function ampFmtNow(){'));
const tic = async () => { for (let i = 0; i < 15; i++) await new Promise(r => setImmediate(r)); };

function entorno({ tracks, descargadas = [], almacen = new Map(), online = true } = {}) {
  const audio = [], red = [], revocadas = [];
  const disco = new Set(descargadas);
  const window = {
    Win95WinampOffline: { urlDescargaPista: s => /^(blob:|data:)/.test(s) ? '' : s },
    Win95MediaCache: {
      async estaEnDisco(u) { return disco.has(u); },
      async leerDeDisco(u) { return disco.has(u) ? 'blob:local-' + u : ''; },
    },
    addEventListener() {},
  };
  const c = {
    CONFIG: { tracks }, PL: { cur: -1, state: 'stop' }, A: { el: { src: '', duration: NaN } }, MARQ: {},
    window, navigator: { onLine: online }, isFinite, Math, Number, Promise, setTimeout, clearTimeout,
    localStorage: { getItem: k => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, v) },
    URL: { revokeObjectURL: u => revocadas.push(u) },
    renderPlaylist() {}, shouldProxyAudio: () => false, proxyAudioUrl: x => x,
    fmt: s => String(Math.round(s)),
    ampFmtNeed: () => 10, ampAudioFormat: () => ({ hz: 44100, channels: 2 }),
    fetch: async (u) => { red.push(u); return new Response(new Uint8Array(20)); },
    Audio: function () {
      this.events = {}; this.duration = NaN;
      this.addEventListener = (n, f) => { this.events[n] = f; };
      this.removeEventListener = () => {};
      this.removeAttribute = () => {};
      this.load = () => {};
      Object.defineProperty(this, 'src', { set: v => {
        audio.push(v);
        this.duration = 125;
        queueMicrotask(() => this.events.loadedmetadata && this.events.loadedmetadata());
      } });
    },
  };
  vm.createContext(c);
  vm.runInContext(codigo + '\n' + formato, c);
  return { c, audio, get red(){return audio.filter(u => !u.startsWith('blob:'));}, fetchRed: red, disco, almacen };;
}

test('canciones descargadas: la duración se lee del disco y queda guardada sin consultar internet', async () => {
  const almacen = new Map();
  const a = entorno({ tracks: [{ src: '/a.mp3', duration: 18, from: 'emision' }, { src: '/b.mp3', duration: 0 }], descargadas: ['/a.mp3', '/b.mp3'], almacen });
  a.c.ampProbeDurations();
  await tic();
  assert.deepEqual(a.red, []);
  assert.deepEqual(a.audio, ['blob:local-/a.mp3', 'blob:local-/b.mp3']);
  assert.equal(a.c.trackTime(0), '125');

  const b = entorno({ tracks: [{ src: '/a.mp3', duration: 18, from: 'emision' }, { src: '/b.mp3', duration: 0 }], descargadas: ['/a.mp3', '/b.mp3'], almacen });
  assert.equal(b.c.trackTime(0), '125', 'se muestra la duración guardada incluso antes de revisar la lista');
  b.c.ampProbeDurations(); b.c.ampProbeDurations();
  await tic();
  assert.deepEqual(b.audio, [], 'al volver a abrir no se consulta nada');
  let consultas = 0;
  b.c.window.Win95MediaCache.estaEnDisco = async () => { consultas++; return true; };
  await tic();
  assert.equal(consultas, 0);
});

test('la duración recibida del servidor y la medida se recuerdan; una canción nueva sí se consulta una vez', async () => {
  const almacen = new Map();
  const a = entorno({ tracks: [
    { src: '/servidor.mp3', duration: 210, from: 'emision' },
    { src: '/nueva.mp3', duration: 0 },
    { src: '/reproducida.mp3', duration: 0 },
  ], almacen });
  a.c.ampRememberDuration(a.c.CONFIG.tracks[2], 300);
  a.c.ampProbeDurations();
  await tic();
  assert.deepEqual([...new Set(a.red)], ['/nueva.mp3']);

  const b = entorno({ tracks: [
    { src: '/servidor.mp3', duration: 18, from: 'emision' },
    { src: '/nueva.mp3', duration: 0 },
    { src: '/reproducida.mp3', duration: 0 },
    { src: '/otra-nueva.mp3', duration: 0 },
  ], almacen });
  b.c.ampProbeDurations();
  await tic();
  assert.deepEqual([...new Set(b.red)], ['/otra-nueva.mp3']);
  assert.equal(b.c.trackTime(0), '210');
  assert.equal(b.c.trackTime(1), '125');
  assert.equal(b.c.trackTime(2), '300');
});

test('sin conexión no se consulta internet; tras descargar se obtiene del disco la duración que faltaba', async () => {
  const a = entorno({ tracks: [{ src: '/a.mp3', duration: 0 }], online: false });
  a.c.ampProbeDurations();
  await tic();
  assert.deepEqual(a.audio, []);
  a.disco.add('/a.mp3');
  a.c.ampDuracionesTrasDescarga();
  await tic();
  assert.deepEqual(a.red, []);
  assert.equal(a.c.trackTime(0), '125');
});

test('los datos de calidad del audio salen del disco y se recuerdan entre aperturas', async () => {
  const almacen = new Map();
  const a = entorno({ tracks: [{ src: '/a.mp3' }], descargadas: ['/a.mp3'], almacen });
  a.c.A.el.src = 'https://www.admira.live/api/win95/audio?u=a';
  a.c.ampFmtProbe('/a.mp3');
  await tic();
  assert.deepEqual(a.fetchRed, ['blob:local-/a.mp3']);

  const b = entorno({ tracks: [{ src: '/a.mp3' }], descargadas: ['/a.mp3'], almacen });
  b.c.A.el.src = 'blob:reproduccion';
  b.c.ampFmtProbe('/a.mp3');
  await tic();
  assert.deepEqual(b.fetchRed, []);
  assert.equal(b.c.AMP_FMT['/a.mp3'].fmt.hz, 44100);
});
