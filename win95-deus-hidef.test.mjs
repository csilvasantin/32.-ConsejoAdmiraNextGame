import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  HIDEF_FRASE, HIDEF_FIRMA, HIDEF_SIN_PROYECTO, HIDEF_TIEMPOS, HIDEF_FASES, HIDEF_PALETAS,
  HIDEF_CLIP, campoDeriva, limitarAlCirculo, clipActivo, HIDEF_TRUENO, eventoTrueno, planTruenos, indiceTruenoDesde,
  generarRayo, progresoRayo, parpadeoRayo, sintetizarTrueno,
  HIDEF_FOTOGRAMA, cadenaFotograma, colocarFotograma, fotoAlpha, fotogramaDensidad, fotogramaMuestra,
  HIDEF_AUDIO, HIDEF_ENVOLVENTE, HIDEF_ENVOLVENTE_FPS, HIDEF_VERDE,
  envolventeEn, aperturaBoca, relojSecuencia, elegirAudio,
  parseHidef, faseEn, hidefBudget, textoProyecto, wrapTexto, samplePoints, faceDensity, faceSample,
  wantsHidefFromUrl,
} from './win95-deus-hidef.mjs';
import { ultimoProyecto, buildAiFlow, separarEtiquetas, alasAgentes, anchoEtiqueta } from './win95-deus-lib.mjs';
import { parseRunCommand, HELP_TEXT } from './win95-experto-lib.mjs';

const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
const scene = readFileSync(new URL('./win95-deus-scene.mjs', import.meta.url), 'utf8');
const hidefSrc = readFileSync(new URL('./win95-deus-hidef.mjs', import.meta.url), 'utf8');

test('hidef: a secas es determinista por defecto; determinista y libre con alias', () => {
  assert.deepEqual(parseHidef('hidef'), { ok: true, modo: 'determinista', defecto: true });
  assert.deepEqual(parseHidef('/HiDef'), { ok: true, modo: 'determinista', defecto: true });
  for (const raw of ['hidef determinista', 'hidef azul', 'hi-def det', 'HIDEF Máquinas']) assert.equal(parseHidef(raw).modo, 'determinista', raw);
  for (const raw of ['hidef libre', 'hidef dorado', 'HiDef LIBRE', 'hi def neo']) assert.equal(parseHidef(raw).modo, 'libre', raw);
  assert.equal(parseHidef('hidef verde').ok, false);
  assert.match(parseHidef('hidef verde').error, /hidef determinista o hidef libre/);
  assert.equal(parseHidef('deus'), null);
  assert.equal(parseHidef('matrix'), null);
});

test('Ejecutar: hidef, hidef determinista y hidef libre; la ayuda los documenta', () => {
  const a = parseRunCommand('hidef');
  assert.equal(a.ok, true); assert.equal(a.action, 'hidef'); assert.equal(a.modo, 'determinista'); assert.equal(a.defecto, true);
  assert.equal(parseRunCommand('hidef determinista').modo, 'determinista');
  assert.equal(parseRunCommand('/hidef libre').modo, 'libre');
  assert.equal(parseRunCommand('hidef rosa').ok, false);
  assert.equal(parseRunCommand('matrix').action, 'matrix');
  assert.equal(parseRunCommand('deus').action, 'deus');
  assert.match(HELP_TEXT, /hidef · hidef determinista\s+— Deus HIDEF azul máquinas \(por defecto\)/);
  assert.match(HELP_TEXT, /hidef libre\s+— Deus HIDEF dorado/);
});

test('secuencia: frase exacta, 10 s sostenida y en 3 s «John Von Neumann, 1945»', () => {
  assert.equal(HIDEF_FRASE, 'Lo que estamos creando es un monstruo, cuya inteligencia va a cambiar la historia... suponiendo que aún nos quede historia.');
  assert.equal(HIDEF_FIRMA, 'John Von Neumann, 1945');
  const T = HIDEF_TIEMPOS;
  assert.equal(T.firma - T.fraseLista, 10000);
  assert.equal(T.firmaLista - T.firma, 3000);
  assert.deepEqual(HIDEF_FASES, ['enjambre', 'rostro', 'voz', 'proyecto', 'dispersion', 'frase', 'firma']);
  assert.ok(T.enjambre < T.rostro && T.rostro < T.voz && T.voz < T.vozFin && T.vozFin < T.proyecto && T.proyecto < T.dispersion && T.dispersion < T.frase && T.frase < T.fraseLista && T.fraseLista < T.firma);
  assert.equal(faseEn(0), 'enjambre');
  assert.equal(faseEn(T.rostro + 1), 'rostro');
  assert.equal(faseEn(T.voz + 1), 'voz');
  assert.equal(faseEn(T.proyecto + 1), 'proyecto');
  assert.equal(faseEn(T.dispersion + 1), 'dispersion');
  assert.equal(faseEn(T.fraseLista + 9999), 'frase');
  assert.equal(faseEn(T.firma), 'firma');
  assert.equal(faseEn(T.firmaLista + 60000), 'firma');
});

test('partículas: 20k–60k con WebGL, ≥20k en canvas 2D, menos con movimiento reducido', () => {
  const mbp = hidefBudget(1512, 945, 2, { webgl: true });
  assert.ok(mbp >= 20000 && mbp <= 60000, String(mbp));
  assert.equal(hidefBudget(1728, 1117, 2, { webgl: true }), 60000);
  assert.ok(hidefBudget(640, 400, 1, { webgl: true }) >= 20000);
  const c2 = hidefBudget(1280, 720, 2, { webgl: false });
  assert.ok(c2 >= 20000 && c2 <= 28000);
  assert.ok(hidefBudget(1280, 720, 2, { reduced: true }) <= 16000);
});

test('paletas: determinista azul frío (normal), libre dorado (aditivo)', () => {
  const d = HIDEF_PALETAS.determinista; const l = HIDEF_PALETAS.libre;
  assert.ok(d.glint[2] > d.glint[0] && d.lit[2] > d.lit[0], 'azul');
  assert.equal(d.additive, false);
  assert.match(d.spark, /^#[0-9a-f]{6}$/i);
  assert.ok(l.particle[0] > l.particle[2], 'dorado');
  assert.equal(l.additive, true);
});

test('proyecto: dato real con fuente; sin dato se dice, no se inventa', () => {
  const vacio = textoProyecto(null);
  assert.equal(vacio.particulas, HIDEF_SIN_PROYECTO);
  assert.equal(vacio.real, false);
  assert.match(vacio.leyenda, /no se inventa/);
  const t = textoProyecto({ proyecto: 'admiranext', etiqueta: '#7771.11.28', agente: 'Neo', estado: 'en curso', fuente: 'comunicaciones' });
  assert.equal(t.particulas, 'ADMIRANEXT');
  assert.equal(t.real, true);
  assert.match(t.leyenda, /admiranext/);
  assert.match(t.leyenda, /deepagents-comunicaciones/);
});

test('ultimoProyecto: activos primero; si no, el encargo más reciente con proyecto; nada → null', () => {
  const com = {
    ok: true,
    comunicaciones: [
      { tipo: 'encargo', encargo: 10, estado: 'done', proyecto: 'viejo', cuandoMs: 1000, cierreMs: 2000, para: 'Neo' },
      { tipo: 'encargo', encargo: 11, estado: 'done', proyecto: 'pixeria', cuandoMs: 5000, cierreMs: 9000, para: 'Trinity' },
      { tipo: 'encargo', encargo: 12, estado: 'pending', proyecto: '', cuandoMs: 9999 },
    ],
    activos: [],
  };
  assert.equal(ultimoProyecto({ comunicaciones: com }).proyecto, 'pixeria');
  assert.equal(ultimoProyecto({ comunicaciones: com }).fuente, 'comunicaciones');
  com.comunicaciones.push({ tipo: 'encargo', encargo: 9, estado: 'in_progress', proyecto: 'admira-live', cuandoMs: 100 });
  assert.equal(ultimoProyecto({ comunicaciones: com }).proyecto, 'admira-live', 'uno en curso gana a uno cerrado');
  com.activos = [{ persona: 'Neo', nombre: 'Neo', encargo: 13, etiqueta: '#13', proyecto: 'yokup', estado: 'in_progress' }];
  const a = ultimoProyecto({ comunicaciones: com });
  assert.equal(a.proyecto, 'yokup'); assert.equal(a.fuente, 'activos');
  assert.equal(ultimoProyecto({ comunicaciones: { ok: true, comunicaciones: [{ tipo: 'encargo', estado: 'done' }], activos: [] } }), null);
  assert.equal(ultimoProyecto({}), null);
  assert.equal(buildAiFlow({}).proyecto, null, 'sin fuentes verificadas no hay proyecto');
  assert.equal(buildAiFlow({ comunicaciones: com }).proyecto.proyecto, 'yokup');
});

test('texto a partículas: wrap y muestreo de píxeles opacos', () => {
  const lines = wrapTexto(HIDEF_FRASE, 300, (s) => s.length * 10);
  assert.ok(lines.length >= 4);
  assert.equal(lines.join(' '), HIDEF_FRASE);
  const w = 4, h = 3; const data = new Uint8ClampedArray(w * h * 4);
  data[(1 * w + 2) * 4 + 3] = 255; data[(2 * w + 0) * 4 + 3] = 200; data[(0 * w + 0) * 4 + 3] = 20;
  assert.deepEqual(samplePoints(data, w, h, 1, 128), [2, 1, 0, 2]);
});

test('rostro: fuera del disco nada; cuencas más vacías que pómulos; nube con brillo', () => {
  assert.equal(faceDensity(0.9, 0.9).d, 0);
  const cuenca = faceDensity(0.31, 0.15).d;
  const pomulo = faceDensity(0.33, -0.05).d;
  assert.ok(cuenca < pomulo, cuenca + ' < ' + pomulo);
  const pts = faceSample(5000);
  assert.equal(pts.length, 5000);
  assert.ok(pts.every((p) => p.x * p.x + p.y * p.y <= 1.0001));
  assert.ok(pts.some((p) => p.g > 0.5), 'hay destellos');
});

test('URL ?pildora=roja&hidef=libre entra directo', () => {
  assert.equal(wantsHidefFromUrl('?tema=matrix&pildora=roja&hidef=libre'), 'libre');
  assert.equal(wantsHidefFromUrl('?tema=matrix&pildora=roja&hidef'), 'determinista');
  assert.equal(wantsHidefFromUrl('?tema=matrix&pildora=roja'), null);
});

test('etiquetas: Carlos, Consejo y Morfeo ya no se pisan; los agentes dejan libre el eje central', () => {
  const xs = alasAgentes(6);
  assert.equal(xs.length, 6);
  assert.ok(xs.every((x) => x < 0.4 || x > 0.6), JSON.stringify(xs));
  const nodes = [
    { label: 'Carlos', x: 640, y: 420 }, { label: 'Consejo', x: 640, y: 412 }, { label: 'Morfeo', x: 630, y: 418 },
    { label: 'Neo', x: 80, y: 418 },
  ];
  separarEtiquetas(nodes, 2000);
  const caja = (n) => ({ l: n.x - anchoEtiqueta(n.label) / 2, r: n.x + anchoEtiqueta(n.label) / 2, t: n.y - 9, b: n.y + 26 });
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const A = caja(nodes[i]), B = caja(nodes[j]);
    assert.ok(!(A.l < B.r && B.l < A.r && A.t < B.b && B.t < A.b), nodes[i].label + ' / ' + nodes[j].label);
  }
  assert.match(scene, /alasAgentes\(agents\.length\)/);
  assert.match(scene, /separarEtiquetas\(nodes/);
});

test('cableado: «¿Qué quieres?» y Ejecutar abren HIDEF; Escape/píldora azul salen; caché r344', () => {
  assert.match(scene, /parseHidef\(raw\)/);
  assert.match(scene, /export function exitDeus\(\) \{\n  stopHidef\(\);/);
  assert.match(hidefSrc, /data-hidef-exit/);
  assert.match(hidefSrc, /onExit\('azul'\)/);
  assert.match(hidefSrc, /prefers-reduced-motion|reducedMotion/);
  assert.match(hidefSrc, /getContext\('webgl'/);
  assert.match(html, /action==='hidef'\)[^;]*openHidef/);
  assert.match(html, /openHidef: openHidef/);
  assert.match(html, /import \* as Win95DeusHidef from '\/win95-deus-hidef\.mjs\?v=20261128-r344'/);
  assert.match(html, /wantsHidefFromUrl\(location\.search\)/);
  assert.match(html, /win95-deus-scene\.mjs\?v=20261128-r344/);
  assert.match(html, /\.deus-hidef\{/);
});

test('sin material de la película en el repo', () => {
  assert.doesNotMatch(hidefSrc, /youtube|\.mp4|fotograma_/i);
  assert.equal(existsSync(new URL('./referencias', import.meta.url)), false);
});

test('audio original: 2:19,7–2:27,7 (voz «What do you want?» 2:25,55–2:27,4), detrás de la verja, tres formatos', () => {
  assert.equal(HIDEF_AUDIO.origenInicio, 139.7);
  assert.equal(HIDEF_AUDIO.origenFin, 147.7);
  assert.equal(HIDEF_AUDIO.duracion, 8);
  assert.ok(HIDEF_AUDIO.origenInicio <= 140 - 0.3 + 1e-9 && HIDEF_AUDIO.origenFin >= 147, 'cubre 2:20–2:27 con margen');
  assert.equal(HIDEF_AUDIO.frase, 'What do you want?');
  assert.ok(Math.abs(HIDEF_AUDIO.origenInicio + HIDEF_AUDIO.vozInicio - 145.55) < 1e-6);
  assert.equal(HIDEF_TIEMPOS.voz, HIDEF_AUDIO.vozInicio * 1000);
  assert.equal(HIDEF_TIEMPOS.vozFin, HIDEF_AUDIO.vozFin * 1000);
  for (const k of ['webm', 'm4a', 'mp3']) {
    assert.match(HIDEF_AUDIO[k], /^\/windows95\/media\/deus-what-do-you-want\./);
    assert.ok(existsSync(new URL('.' + HIDEF_AUDIO[k], import.meta.url)), k);
  }
});

test('formato: Opus/WebM, si no M4A, si no MP3', () => {
  assert.equal(elegirAudio((m) => (m.includes('opus') ? 'probably' : '')), HIDEF_AUDIO.webm);
  assert.equal(elegirAudio((m) => (m.includes('mp4a') ? 'maybe' : '')), HIDEF_AUDIO.m4a);
  assert.equal(elegirAudio(() => ''), HIDEF_AUDIO.mp3);
});

test('envolvente: 8 s a 50 fps; la voz está en la ventana de la boca y la música no la abre', () => {
  assert.equal(HIDEF_ENVOLVENTE_FPS, 50);
  assert.equal(HIDEF_ENVOLVENTE.length, 400);
  const max = (a, b) => { let m = 0; for (let ms = a; ms < b; ms += 20) m = Math.max(m, envolventeEn(ms)); return m; };
  assert.ok(max(HIDEF_TIEMPOS.voz + 300, HIDEF_TIEMPOS.vozFin - 100) > 0.9, 'pico de voz');
  assert.ok(max(7800, 8000) < 0.3, 'cola en silencio');
  assert.equal(envolventeEn(9000), 0);
  assert.equal(aperturaBoca(0.35), 0, 'suelo musical');
  assert.ok(aperturaBoca(0.95) > 0.9);
  assert.equal(aperturaBoca(1, false), 0, 'fuera de la voz no habla');
});

test('reloj: manda audio.currentTime mientras suena; luego sigue sin salto', () => {
  let r = relojSecuencia({ audioMs: 6123, sonando: true, perfMs: 10000, t0: 0 });
  assert.equal(r.ms, 6123);
  r = relojSecuencia({ audioMs: 8000, sonando: false, ancla: r.ancla, perfMs: 10500 });
  assert.equal(r.ms, 6623);
  assert.equal(relojSecuencia({ perfMs: 2500, t0: 1000 }).ms, 1500, 'sin audio: reloj del navegador');
});

test('textos en verde fósforo sobre negro; UI verde; botón Silencio y Activar voz', () => {
  assert.ok(HIDEF_VERDE.core[1] > 0.9 && HIDEF_VERDE.core[0] < 0.5 && HIDEF_VERDE.core[2] < 0.6);
  assert.equal(HIDEF_VERDE.css, '#39ff6a');
  assert.match(hidefSrc, /data-hidef-mute/);
  assert.match(hidefSrc, /data-hidef-voz/);
  assert.match(hidefSrc, /createAnalyser\(\)/);
  assert.match(hidefSrc, /audio\.currentTime \* 1000/);
  assert.match(hidefSrc, /negro detrás del texto verde/);
  assert.match(html, /\.hidef-top,\.hidef-cap\{position:absolute!important;width:1px!important/, 'rótulos solo para lectores de pantalla');
  assert.match(html, /\.hidef-btn\{[^}]*color:#39ff6a/);
});

function jpgAncho(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xc3) return { alto: buf.readUInt16BE(i + 5), ancho: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

test('en windows95/media solo el clip, la voz de la frase y el fotograma (WebP/AVIF/JPG); nada de vídeo ni voz de la firma', () => {
  const media = readdirSync(new URL('./windows95/media/', import.meta.url)).sort();
  assert.deepEqual(media, [
    'deus-fotograma.avif', 'deus-fotograma.jpg', 'deus-fotograma.webp',
    'deus-voz-frase.m4a', 'deus-voz-frase.mp3', 'deus-voz-frase.webm',
    'deus-what-do-you-want.m4a', 'deus-what-do-you-want.mp3', 'deus-what-do-you-want.webm',
    'dialing-progress.mp4', // Netscape: ventana «Dialing Progress» (Carlos t704u), nada que ver con Deus
  ]);
  for (const f of media) assert.ok(statSync(new URL('./windows95/media/' + f, import.meta.url)).size < 400000, f);
  const raiz = new URL('./', import.meta.url).pathname;
  const mal = [];
  (function recorre(dir, prof) {
    if (prof > 6) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const ruta = join(dir, e.name);
      if (e.isDirectory()) recorre(ruta, prof + 1);
      else if (/\.(mp4|m4v|mov|mkv|avi|mpg|mpeg|wmv|flv)$/i.test(e.name) && /deus|matrix|neo/i.test(e.name)) mal.push(ruta);
    }
  })(raiz, 0);
  assert.deepEqual(mal, []);
});

test('fotograma: JPG ≥1920 de ancho, tres formatos, cadena AVIF → WebP → JPG, timestamp de origen', () => {
  assert.deepEqual(cadenaFotograma(), [HIDEF_FOTOGRAMA.avif, HIDEF_FOTOGRAMA.webp, HIDEF_FOTOGRAMA.jpg]);
  for (const k of ['avif', 'webp', 'jpg']) {
    assert.match(HIDEF_FOTOGRAMA[k], /^\/windows95\/media\/deus-fotograma\./);
    assert.ok(existsSync(new URL('.' + HIDEF_FOTOGRAMA[k], import.meta.url)), k);
  }
  const d = jpgAncho(readFileSync(new URL('./windows95/media/deus-fotograma.jpg', import.meta.url)));
  assert.ok(d.ancho >= 1920);
  assert.deepEqual([d.ancho, d.alto], [HIDEF_FOTOGRAMA.ancho, HIDEF_FOTOGRAMA.alto]);
  assert.equal(HIDEF_FOTOGRAMA.origenSegundos, 118.67);
  const w = readFileSync(new URL('./windows95/media/deus-fotograma.webp', import.meta.url));
  assert.equal(w.toString('ascii', 0, 4), 'RIFF'); assert.equal(w.toString('ascii', 8, 12), 'WEBP');
  const a = readFileSync(new URL('./windows95/media/deus-fotograma.avif', import.meta.url));
  assert.equal(a.toString('ascii', 4, 8), 'ftyp'); assert.match(a.toString('ascii', 8, 12), /avif|avis/);
});

test('fotograma: «cover» entre las bandas, esfera en píxeles y fade de aparición', () => {
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [2560, 1080]]) {
    const bar = Math.round(h * 0.085);
    const L = colocarFotograma(w, h, bar);
    assert.ok(L.dw >= w - 1e-6 && L.dh >= h - 2 * bar - 1e-6, 'cubre la franja ' + w + 'x' + h);
    assert.ok(Math.abs(L.cx - (L.dx + HIDEF_FOTOGRAMA.esfera.cx * L.dw)) < 1e-9);
    assert.ok(Math.abs(L.cx - w / 2) < w * 0.01, 'la esfera queda centrada');
    assert.ok(L.R > 0);
  }
  assert.equal(fotoAlpha(0), 0);
  assert.equal(fotoAlpha(HIDEF_TIEMPOS.rostro), 0);
  assert.equal(fotoAlpha(HIDEF_TIEMPOS.rostro + 2600), 1);
  assert.equal(fotoAlpha(HIDEF_TIEMPOS.voz), 1);
  assert.ok(fotoAlpha(HIDEF_TIEMPOS.rostro + 1300) > 0.4 && fotoAlpha(HIDEF_TIEMPOS.rostro + 1300) < 0.6);
});

test('enjambre sobre el fotograma: los agentes se colocan por luminancia y bordes dentro de la esfera', () => {
  const W = 320, H = 130;
  const lum = new Float32Array(W * H).fill(0.04);
  const e = HIDEF_FOTOGRAMA.esfera;
  const sx = Math.round((e.cx + 0.05) * W), sy = Math.round(e.cy * H);
  for (let y = sy - 3; y <= sy + 3; y++) for (let x = sx - 3; x <= sx + 3; x++) lum[y * W + x] = 1;
  const mapa = fotogramaDensidad(lum, W, H);
  assert.ok(mapa.total > 0);
  const pts = fotogramaMuestra(mapa, 4000, (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })());
  assert.equal(pts.length, 4000);
  for (const p of pts) assert.ok(p.x * p.x + p.y * p.y <= 1.06 * 1.06, 'dentro de la esfera');
  const cx = (sx + 0.5 - mapa.cx) / mapa.r, cy = (mapa.cy - (sy + 0.5)) / mapa.r;
  const cerca = pts.filter((p) => Math.hypot(p.x - cx, p.y - cy) < 0.12).length;
  assert.ok(cerca > pts.length * 0.12, 'el punto brillante atrae al enjambre: ' + cerca);
  const fuera = fotogramaMuestra(fotogramaDensidad(new Float32Array(W * H), W, H), 10);
  assert.equal(fuera.length, 10, 'incluso en negro hay un suelo de densidad');
  const q = pts.find((p) => Math.hypot(p.x - cx, p.y - cy) < 0.03);
  assert.ok(q && q.b > 0.9 && q.g > 0, 'brillo y destello donde el fotograma brilla');
});

test('escena con fotograma: fondo exacto, libre tintado dorado, respaldo procedural y mandíbula con la voz', () => {
  assert.match(hidefSrc, /function drawFoto\(/);
  assert.match(hidefSrc, /fotogramaMuestra\(mapa, want\)/);
  assert.match(hidefSrc, /globalCompositeOperation = 'color'/);
  assert.equal(HIDEF_PALETAS.libre.tinte, 'rgb(255,168,48)');
  assert.equal(HIDEF_PALETAS.determinista.tinte, null);
  assert.match(hidefSrc, /la mandíbula baja con la voz/);
  assert.match(hidefSrc, /get listo\(\)/);
  assert.match(hidefSrc, /if \(!foto\) \{/, 'sin fotograma sigue el rostro procedural');
  assert.doesNotMatch(html, /\.deus-hidef\.deus-hidef-fotograma \.hidef-cap\{[^}]*top:/, 'nunca rótulo arriba');
  assert.equal(HIDEF_PALETAS.determinista.marco.additive, true);
});

test('estructura fija: el fotograma se dibuja siempre igual, sin zoom ni parallax; solo Deus se mueve', () => {
  const m = hidefSrc.match(/function drawFoto\(c, ms\) \{[\s\S]*?\n  \}\n/);
  assert.ok(m, 'drawFoto');
  const f = m[0];
  assert.match(f, /c\.drawImage\(s\.frame\.cv, L\.dx, L\.dy, L\.dw, L\.dh\)/);
  assert.doesNotMatch(f, /L\.dx - (?!bx)|L\.dw \+ |L\.dh \+ |\.scale\(|\.rotate\(|\.translate\(/, 'sin zoom/parallax del fondo');
  assert.match(f, /destination-in/, 'máscara circular en capa aparte');
  assert.match(f, /arc\(s\.cx - bx, s\.cy - by, s\.R \* HIDEF_CLIP/, 'mandíbula y pulso recortados al círculo');
  assert.doesNotMatch(f, /\.clip\(\)/, 'sin clip() directo sobre el lienzo (se filtraba fuera del círculo)');
  assert.match(hidefSrc, /const A = reduced \|\| s\.frame \? 0/, 'sin giro (yaw) con fotograma');
  assert.match(hidefSrc, /if \(reduced && !foto && !s\.sparks\.length\)/, 'sin chispas procedurales que se muevan sobre la estructura');
  assert.doesNotMatch(hidefSrc, /spawnSpark\(true\)/);
});

test('partículas acotadas al círculo: clip en shader y en canvas 2D, deriva y límite geométricos', () => {
  assert.ok(HIDEF_CLIP > 0.9 && HIDEF_CLIP < 1);
  assert.equal(clipActivo('rostro', true), true);
  assert.equal(clipActivo('voz', true), true);
  assert.equal(clipActivo('proyecto', true), true);
  for (const f of ['enjambre', 'dispersion', 'frase', 'firma']) assert.equal(clipActivo(f, true), false, f);
  assert.equal(clipActivo('voz', false), false, 'sin fotograma no hay clip');
  assert.match(hidefSrc, /discard;\n  if \(u_clip\.z > 0\.0 && distance\(v_pos, u_clip\.xy\) > u_clip\.z\) discard;/);
  assert.match(hidefSrc, /gl\.uniform3f\(u\.clip, s\.cx, s\.cy, cl \? s\.R \* HIDEF_CLIP : 0\)/);
  assert.match(hidefSrc, /gl\.uniform3f\(u\.clip, 0, 0, 0\)/, 'el texto verde no se recorta');
  assert.match(hidefSrc, /Math\.hypot\(s\.px\[i\] - s\.cx, s\.py\[i\] - s\.cy\) > rClip/, 'respaldo canvas 2D');
  let rng = 3; const rnd = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2000; i++) {
    const q = limitarAlCirculo((rnd() - 0.5) * 3000, (rnd() - 0.5) * 3000, 640, 360, 290);
    assert.ok(Math.hypot(q[0] - 640, q[1] - 360) <= 290 + 1e-6);
  }
  assert.deepEqual(limitarAlCirculo(650, 360, 640, 360, 290), [650, 360]);
  for (let i = 0; i < 2000; i++) {
    const d = campoDeriva(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 60);
    assert.ok(Math.abs(d[0]) <= 1 && Math.abs(d[1]) <= 1);
  }
  assert.notDeepEqual(campoDeriva(0.3, 0.2, 0), campoDeriva(0.3, 0.2, 2), 'el campo evoluciona con el tiempo');
  assert.match(hidefSrc, /limitarAlCirculo\(s\._x, s\._y, s\.cx, s\.cy, s\.R \* HIDEF_CLIP/);
});

test('plan de truenos: determinista, sin fin y presente en TODAS las fases, también Von Neumann', () => {
  assert.deepEqual(planTruenos(0, 32000), planTruenos(0, 32000));
  const plan = planTruenos(0, 60000);
  for (let i = 1; i < plan.length; i++) {
    assert.ok(plan[i].t > plan[i - 1].t, 'monótono');
    assert.ok(plan[i].t - plan[i - 1].t <= 3000, 'sin silencios largos');
  }
  const T = HIDEF_TIEMPOS;
  const ventanas = { enjambre: [0, T.rostro + 2000], voz: [T.voz, T.vozFin + 400], proyecto: [T.proyecto, T.dispersion], dispersion: [T.dispersion, T.frase], frase: [T.frase, T.firma], firma: [T.firma, T.firmaLista], tras: [T.firmaLista, T.firmaLista + 20000] };
  for (const [fase, [a, b]] of Object.entries(ventanas)) {
    assert.ok(planTruenos(a, b).length >= 1, 'rayo en ' + fase);
  }
  assert.ok(planTruenos(T.frase, T.fraseLista + 10000).length >= 4, 'varios durante la frase de Von Neumann');
  assert.ok(planTruenos(T.firma, T.firmaLista).length >= 2, 'varios durante «John Von Neumann, 1945»');
  for (const e of plan) {
    assert.ok(e.inten >= 0.45 && e.inten <= 1 && e.dur >= 240 && e.dur <= 540);
    assert.ok(e.variante >= 0 && e.variante < HIDEF_TRUENO.variantes);
  }
  assert.ok(plan.filter((e) => e.lado === 'der').length > plan.length * 0.55, 'sobre todo a la derecha del anillo, como en la película');
  assert.equal(indiceTruenoDesde(0), plan.findIndex((e) => e.t > 0));
  assert.equal(indiceTruenoDesde(plan[5].t), 6);
});

test('rayo: ramificación fractal, avance y parpadeo de varios cuadros', () => {
  const g = generarRayo(42, 900, 300, 1200, 380);
  assert.deepEqual(generarRayo(42, 900, 300, 1200, 380), g, 'determinista por semilla');
  assert.notDeepEqual(generarRayo(43, 900, 300, 1200, 380).lineas[0].pts, g.lineas[0].pts);
  assert.ok(g.lineas.length >= 3, 'canal principal + ramas');
  assert.equal(g.lineas[0].w, 1);
  assert.ok(g.lineas.slice(1).every((l) => l.w < 1));
  const main = g.lineas[0].pts;
  assert.ok(main.length / 3 >= 60, 'subdivisión fractal');
  assert.deepEqual([main[0], main[1], main[2]], [900, 300, 0]);
  assert.ok(Math.abs(main[main.length - 3] - 1200) < 1e-6 && Math.abs(main[main.length - 2] - 380) < 1e-6);
  assert.ok(Math.abs(main[main.length - 1] - 1) < 1e-6, 'u llega a 1');
  assert.ok(g.lineas.slice(1).every((l) => l.pts[2] > 0 && l.pts[2] < 1), 'las ramas nacen del canal cuando lo alcanza el avance');
  assert.ok(progresoRayo(0) > 0 && progresoRayo(0) < 0.3 && progresoRayo(HIDEF_TRUENO.progresoMs) === 1);
  const dur = 420; let picos = 0, prev = 0, subida = false;
  assert.equal(parpadeoRayo(0, dur, 9), 1, 'destello pleno en el cuadro 0');
  assert.equal(parpadeoRayo(dur + 1, dur, 9), 0);
  assert.equal(parpadeoRayo(-5, dur, 9), 0);
  for (let t = 0; t <= dur; t += HIDEF_TRUENO.cuadroMs) {
    const v = parpadeoRayo(t, dur, 9);
    if (v > prev && !subida) subida = true;
    if (v < prev && subida) { picos++; subida = false; }
    prev = v;
  }
  assert.ok(picos >= 2, 'parpadea en varios cuadros: ' + picos);
});

test('sincronía rayo ↔ trueno: el chasquido arranca en la muestra 0 del destello; retumbar grave después', () => {
  assert.equal(HIDEF_TRUENO.latenciaMs, 0);
  const sr = 22050;
  const a = sintetizarTrueno(sr, HIDEF_TRUENO.semillas[0], 1);
  assert.deepEqual(a, sintetizarTrueno(sr, HIDEF_TRUENO.semillas[0], 1), 'determinista');
  let pico = 0; for (const v of a) pico = Math.max(pico, Math.abs(v));
  assert.ok(pico <= 0.92 + 1e-6 && pico > 0.9);
  let ini = 0; for (let i = 0; i < Math.floor(sr * 0.005); i++) ini = Math.max(ini, Math.abs(a[i]));
  assert.ok(ini > 0.25, 'ataque en los primeros 5 ms: ' + ini);
  const cruces = (d, h) => { let c = 0; for (let i = d + 1; i < h; i++) if ((a[i] >= 0) !== (a[i - 1] >= 0)) c++; return c / ((h - d) / sr); };
  const zcrCrack = cruces(0, Math.floor(sr * 0.03)), zcrRumble = cruces(Math.floor(sr * 0.8), Math.floor(sr * 1.6));
  assert.ok(zcrCrack > zcrRumble * 3, 'chasquido agudo y retumbar grave: ' + Math.round(zcrCrack) + ' vs ' + Math.round(zcrRumble));
  const rms = (d, h) => { let e = 0; for (let i = d; i < h; i++) e += a[i] * a[i]; return Math.sqrt(e / (h - d)); };
  assert.ok(rms(Math.floor(sr * 0.3), Math.floor(sr * 0.7)) > rms(Math.floor(sr * 2.5), Math.floor(sr * 2.9)), 'se apaga');
  assert.ok(a.length / sr >= 1.9 && a.length / sr <= 3.2);
  // la escena lanza destello y trueno en la misma llamada, en el instante del evento, y por la rama de Silencio
  const lr = hidefSrc.match(/function lanzarRayo\(ev, lagMs, conAudio\) \{[\s\S]*?\n  \}\n/)[0];
  assert.match(lr, /t0: ev\.t/);
  assert.match(lr, /if \(conAudio\) tocarTrueno\(ev, lagMs\)/);
  assert.match(hidefSrc, /src\.start\(s\.actx\.currentTime, Math\.max\(0, Math\.min\(0\.25, \(lagMs \+ HIDEF_TRUENO\.latenciaMs\) \/ 1000\)\)\)/);
  assert.match(hidefSrc, /s\.tgain\.connect\(s\.gain\)/);
  assert.doesNotMatch(hidefSrc, /tgain\.connect\(s\.analyser\)|g\.connect\(s\.analyser\)/, 'el trueno no abre la boca');
  assert.match(hidefSrc, /s\.fase === 'voz' \? 0\.35 : \(vozActiva\(s\.clk\) \? HIDEF_VOCES\.duckTruenos : 1\)/, 'el trueno baja durante la voz para que se oiga «What do you want?»');
});

test('rayos durante toda la secuencia: se pintan encima del negro del texto y respetan reduced-motion', () => {
  const iNegro = hidefSrc.indexOf("fillRect(0, 0, w, h); }\n    drawRayos(c, ms);");
  assert.ok(iNegro > 0, 'drawRayos después del fundido a negro de frase/firma');
  assert.ok(hidefSrc.indexOf('drawRayos(c, ms);\n    c.fillStyle = \'#000\';') > 0, 'y antes de las bandas');
  assert.match(hidefSrc, /function dispararRayos\(ms\) \{\n    if \(reduced \|\| options\.rayos === false\) return;/, 'reduced-motion: sin destellos ni truenos');
  assert.match(hidefSrc, /if \(!reduced && options\.rayos !== false\) \{\n          s\.truenoBuf/);
  assert.match(hidefSrc, /dispararRayos\(ms\);\n    step\(ms, dt\);/);
  assert.match(hidefSrc, /globalCompositeOperation = 'lighter'; c\.lineCap/);
  assert.ok(HIDEF_PALETAS.determinista.rayo.halo[2] > 200 && HIDEF_PALETAS.libre.rayo.halo[0] > 200, 'azul-blanco y dorado');
});
