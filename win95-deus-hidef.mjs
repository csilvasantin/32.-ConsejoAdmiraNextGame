/**
 * Deus Ex Machina · HIDEF (Carlos 28-nov 14:08; segunda vuelta 15:33/15:40).
 * Dentro de la visión tras la píldora roja: 20 000–60 000 partículas (WebGL, respaldo canvas 2D)
 * forman un rostro monumental con volumen, luz especular y profundidad; el rostro HABLA con la voz
 * original «What do you want?» (audio de la película, 2:19,7–2:27,7, decisión explícita de Carlos)
 * sincronizada a audio.currentTime y a un analizador Web Audio. Después, en verde fósforo sobre
 * negro, el nombre real del último proyecto, la frase de Von Neumann y su firma.
 *
 *   hidef               → determinista (por defecto)
 *   hidef determinista  → azul acero del mundo de las máquinas: aro metálico, cables, chispas cian
 *   hidef libre         → dorado, como lo que ve Neo con los ojos vendados
 *
 * Orden (ms de la secuencia = ms del audio mientras suena, ver HIDEF_TIEMPOS):
 *   enjambre → rostro (se forma) → voz (el rostro dice «What do you want?», boca y enjambre siguen
 *   la envolvente) → rostro + proyecto (verde) → dispersión → frase verde (4 s + 10 s)
 *   → en 3 s «John Von Neumann, 1945».
 * El audio arranca en el gesto (píldora roja → «hidef» o Ejecutar). Sin gesto (URL), botón «Activar voz».
 * prefers-reduced-motion: sin animación; cada fase fija y se pasa por corte. Botón Silencio.
 * Escape / píldora azul salen. De la película solo se publican el fragmento de audio y UN fotograma
 * (fondo exacto del rostro, con los agentes encima); nunca el vídeo. Si el fotograma no carga, rostro procedural.
 */

export const HIDEF_FRASE = 'Lo que estamos creando es un monstruo cuya inteligencia va a cambiar la historia... suponiendo que aún nos quede historia';
export const HIDEF_FIRMA = 'John Von Neumann, 1945';
export const HIDEF_SIN_PROYECTO = 'SIN DATO DE PROYECTO';

/** Fragmento de audio original (detrás de la verja de admira.live, como /windows95/). */
export const HIDEF_AUDIO = {
  webm: '/windows95/media/deus-what-do-you-want.webm',
  m4a: '/windows95/media/deus-what-do-you-want.m4a',
  mp3: '/windows95/media/deus-what-do-you-want.mp3',
  origenInicio: 139.7,
  origenFin: 147.7,
  duracion: 8.0,
  vozInicio: 5.85,
  vozFin: 7.7,
  frase: 'What do you want?',
};

/**
 * Voz sintética «tipo Deus» para la frase de Von Neumann y su firma (Carlos 28-nov, ronda 5).
 * No es la voz de ningún actor: coro de capas TTS libres (piper: davefx CC0, ald Unlicense,
 * carlfm dominio público) con transposición grave/aguda, chorus, flanger y reverb amplia; −16 LUFS.
 * Arranca con la formación de cada texto. El clip «What do you want» se mantiene tal cual.
 */
export const HIDEF_VOCES = {
  frase: { base: '/windows95/media/deus-voz-frase', inicio: 14000, duracion: 10.0, texto: 'Lo que estamos creando es un monstruo cuya inteligencia va a cambiar la historia... suponiendo que aún nos quede historia' },
  firma: { base: '/windows95/media/deus-voz-firma', inicio: 28000, duracion: 5.4, texto: 'John Von Neumann, 1945' },
  duckTruenos: 0.4,
};

/** URL de una voz en el formato que el navegador puede reproducir: Opus/WebM → M4A → MP3. */
export function elegirVoz(nombre, canPlay) {
  const v = HIDEF_VOCES[nombre]; if (!v || !v.base) return null;
  const ok = (m) => { try { const r = canPlay(m); return r === 'probably' || r === 'maybe'; } catch (e) { return false; } };
  if (ok('audio/webm; codecs="opus"')) return v.base + '.webm';
  if (ok('audio/mp4; codecs="mp4a.40.2"')) return v.base + '.m4a';
  return v.base + '.mp3';
}

/** Qué voz suena en el ms de la secuencia (null si ninguna). */
export function vozActiva(ms) {
  for (const k of ['frase', 'firma']) { const v = HIDEF_VOCES[k]; if (ms >= v.inicio && ms < v.inicio + v.duracion * 1000) return k; }
  return null;
}

/** Desfase (s) con el que debe arrancar una voz si la fase llega tarde; null si ya no toca. */
export function desfaseVoz(nombre, ms) {
  const v = HIDEF_VOCES[nombre]; if (!v) return null;
  const d = (ms - v.inicio) / 1000;
  if (d >= v.duracion - 0.3) return null;
  return d < 0.12 ? 0 : d;
}

/** Envolvente del fragmento a 50 fps (0..40 en caracteres desde '0'); respaldo del analizador. */
export const HIDEF_ENVOLVENTE = '123446798:9::<9>;>?<?>=;AEQKOUKGHDI@FED<CLJHHIFFKIDC=@IIGCC>EEBECCJNEFLGDEA>9:;;=>@<:>9;9;;<@>@>:<<>:;<@><>>>@=><CE<@><<?C@B==<=?:?:<::<:;<=<<:><?<<;=;<;:=<<:;:<<;;9;<;;<<>?EBF>>>?A?>@<??@@@>=AEFCDEFJFAGECEE<<?==>A@A><H@BH=>@@>J:D=;;=DE;>;AB?L@F><;;@E@LE>B?@>>GBHA@I@=@@I>?F<><MM;@B:::EG:A=<8@?A;==:;><>@=9:=<@:A<JH>DBFSVOXGXXXJJLKCC8856OXTBB>SDWQDHGU>EPBKTHH<JFJKOUWMGPIHVIEDH8GC?@>:=;66555533321110';
export const HIDEF_ENVOLVENTE_FPS = 50;

export const HIDEF_TIEMPOS = {
  enjambre: 0,
  rostro: 1600,
  voz: 5850,
  vozFin: 7700,
  proyecto: 8200,
  dispersion: 12800,
  frase: 14000,
  fraseLista: 18000,
  firma: 28000,
  firmaLista: 31000,
};

export const HIDEF_FASES = ['enjambre', 'rostro', 'voz', 'proyecto', 'dispersion', 'frase', 'firma'];

export const HIDEF_VERDE = { core: [0.22, 1.0, 0.38], glint: [0.5, 1.0, 0.6], css: '#39ff6a' };

export const HIDEF_PALETAS = {
  determinista: {
    nombre: 'determinista',
    bgCenter: '#3f586c', bgMid: '#17242f', bgEdge: '#020407',
    particle: [0.008, 0.014, 0.024], lit: [0.74, 0.86, 0.97], glint: [0.82, 0.95, 1.0],
    steelHi: 'rgba(170,200,225,0.55)', steelLo: 'rgba(2,4,7,0.98)',
    cable: 'rgba(4,6,10,0.96)', cableHi: 'rgba(150,185,215,0.22)', spark: '#8fe6ff', sparkCore: '#ffffff', flash: 'rgba(120,210,255,',
    additive: false, alpha: 0.92,
    marco: { particle: [0.28, 0.55, 1.0], lit: [0.8, 0.93, 1.0], glint: [1, 1, 1], additive: true, alpha: 0.8 },
    tinte: null,
    rayo: { halo: [70, 130, 255], mid: [160, 200, 255] },
  },
  libre: {
    nombre: 'libre',
    bgCenter: '#2c1904', bgMid: '#0d0702', bgEdge: '#000000',
    particle: [1.0, 0.66, 0.18], lit: [1.0, 0.8, 0.4], glint: [1.0, 0.97, 0.82],
    steelHi: 'rgba(255,205,120,0.45)', steelLo: 'rgba(40,20,2,0.9)',
    cable: 'rgba(120,70,10,0.5)', cableHi: 'rgba(255,190,90,0.22)', spark: '#ffd27a', sparkCore: '#fff6dc', flash: 'rgba(255,190,90,',
    additive: true, alpha: 0.55,
    marco: { particle: [1.0, 0.62, 0.16], lit: [1.0, 0.84, 0.5], glint: [1, 0.97, 0.85], additive: true, alpha: 0.8 },
    tinte: 'rgb(255,168,48)',
    rayo: { halo: [255, 150, 40], mid: [255, 210, 140] },
  },
};

const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/^\/+/, '').replace(/\s+/g, ' ');

/** «hidef», «hidef determinista», «hidef libre» (con alias). null si no es un comando hidef. */
export function parseHidef(raw) {
  const s = plain(raw);
  const m = s.match(/^(hidef|hi-def|hi def|hi-fi def)(?:\s+(.*))?$/);
  if (!m) return null;
  const rest = (m[2] || '').trim();
  if (!rest) return { ok: true, modo: 'determinista', defecto: true };
  if (/^(determinista|det|azul|maquinas|machine|machines)$/.test(rest)) return { ok: true, modo: 'determinista', defecto: false };
  if (/^(libre|dorado|oro|gold|neo)$/.test(rest)) return { ok: true, modo: 'libre', defecto: false };
  return { ok: false, error: 'Modo HIDEF desconocido: «' + rest + '». Use hidef, hidef determinista o hidef libre.' };
}

export function faseEn(ms) {
  const T = HIDEF_TIEMPOS;
  if (ms < T.rostro) return 'enjambre';
  if (ms < T.voz) return 'rostro';
  if (ms < T.proyecto) return 'voz';
  if (ms < T.dispersion) return 'proyecto';
  if (ms < T.frase) return 'dispersion';
  if (ms < T.firma) return 'frase';
  return 'firma';
}

/** Envolvente precalculada (0..1) en el ms ms del fragmento; 0 fuera del audio. */
export function envolventeEn(ms) {
  const i = Math.floor((ms / 1000) * HIDEF_ENVOLVENTE_FPS);
  if (!(i >= 0) || i >= HIDEF_ENVOLVENTE.length) return 0;
  return (HIDEF_ENVOLVENTE.charCodeAt(i) - 48) / 40;
}

/** Apertura de boca 0..1 a partir de la envolvente: solo la voz (el suelo musical ~0,35 no abre). */
export function aperturaBoca(env, enVoz = true) {
  if (!enVoz) return 0;
  const k = (env - 0.42) / 0.5;
  return k <= 0 ? 0 : k >= 1 ? 1 : k;
}

/**
 * Reloj de la secuencia: mientras el audio suena manda audio.currentTime (sincronía al ms);
 * si se pausa/acaba o no hay audio, sigue desde el último ancla con el reloj del navegador.
 */
export function relojSecuencia({ audioMs = null, sonando = false, ancla = null, perfMs = 0, t0 = 0 } = {}) {
  if (sonando && audioMs != null) return { ms: audioMs, ancla: { a: audioMs, p: perfMs } };
  if (ancla) return { ms: ancla.a + (perfMs - ancla.p), ancla };
  return { ms: perfMs - t0, ancla: null };
}

/** Elige el formato que el navegador puede reproducir: Opus/WebM → M4A → MP3. */
export function elegirAudio(canPlay) {
  const ok = (m) => { try { const r = canPlay(m); return r === 'probably' || r === 'maybe'; } catch (e) { return false; } };
  if (ok('audio/webm; codecs="opus"')) return HIDEF_AUDIO.webm;
  if (ok('audio/mp4; codecs="mp4a.40.2"')) return HIDEF_AUDIO.m4a;
  return HIDEF_AUDIO.mp3;
}

/** Presupuesto de partículas: 20k–60k con WebGL, 20k–28k en canvas 2D, menos en movimiento reducido. */
export function hidefBudget(w, h, dpr = 1, opts = {}) {
  const area = Math.max(1, (w || 640) * (h || 480));
  if (opts.reduced) return Math.max(8000, Math.min(16000, Math.floor(area / 45)));
  if (opts.webgl) {
    const small = (w || 640) < 700 || (h || 480) < 420;
    const cap = small ? 26000 : 60000;
    return Math.max(20000, Math.min(cap, Math.floor((area * Math.min(dpr || 1, 2)) / 30)));
  }
  return Math.max(20000, Math.min(28000, Math.floor(area / 40)));
}

/** Texto del proyecto a componer con partículas y su leyenda honesta. */
export function textoProyecto(p) {
  if (!p || !p.proyecto) {
    return {
      particulas: HIDEF_SIN_PROYECTO,
      leyenda: 'Sin dato verificado del último proyecto de la flota (no se inventa).',
      real: false,
    };
  }
  const fuente = p.fuente === 'activos' ? 'DeepAgent trabajando ahora' : 'último encargo con proyecto';
  const bits = [p.etiqueta, p.agente, p.estado].filter(Boolean).join(' · ');
  return {
    particulas: String(p.proyecto).toUpperCase(),
    leyenda: 'Último proyecto: ' + p.proyecto + (bits ? ' (' + bits + ')' : '') + ' — fuente: ' + fuente + ', /api/win95/deepagents-comunicaciones.',
    real: true,
  };
}

/** Parte un texto en líneas que caben en maxWidth según measure(texto)→ancho. */
export function wrapTexto(text, maxWidth, measure) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (!cur || measure(next) <= maxWidth) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Saltos de línea legibles: líneas equilibradas (no una línea larga y otra con una palabra),
 * y la firma «John Von Neumann, 1945» se parte por la coma si no cabe entera.
 */
export function partirLineas(text, maxWidth, measure, maxLines = 9) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  if (!t) return [];
  if (measure(t) <= maxWidth) return [t];
  const coma = t.indexOf(', ');
  if (maxLines >= 2 && coma > 0 && t.split(' ').length <= 5) {
    const a = t.slice(0, coma + 1), b = t.slice(coma + 2);
    if (measure(a) <= maxWidth && measure(b) <= maxWidth) return [a, b];
  }
  const greedy = wrapTexto(t, maxWidth, measure);
  const n = greedy.length;
  let lo = maxWidth * 0.3, hi = maxWidth, best = greedy;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    const ls = wrapTexto(t, mid, measure);
    if (ls.length <= n && ls.every((l) => measure(l) <= maxWidth)) { best = ls; hi = mid; } else lo = mid;
  }
  return best.length <= maxLines ? best : greedy;
}

/** Puntos en rejilla sobre los trazos (alfa > umbral): exactos, sin azar, para que el texto se lea. */
export function muestrearRejilla(data, w, h, paso = 1, threshold = 128) {
  const out = [];
  const st = Math.max(1, paso);
  for (let y = st / 2; y < h; y += st) {
    const yy = Math.floor(y);
    for (let x = st / 2; x < w; x += st) {
      const xx = Math.floor(x);
      if (data[(yy * w + xx) * 4 + 3] > threshold) out.push(xx + 0.5, yy + 0.5);
    }
  }
  return out;
}

/** Los agentes del rostro son trazos orientados (gusanos) cuando Deus está formado sobre el fotograma. */
export function agentesTrazo(fase, hayFotograma) { return !!hayFotograma && (fase === 'rostro' || fase === 'voz' || fase === 'proyecto'); }

/** Tamaño (px CSS) del punto verde del texto según el paso de la rejilla: tapa el trazo sin desbordarlo. */
export function tamTexto(paso) { return Math.max(2, Math.min(4.5, (paso || 1) * 1.7)); }

/** Puntos opacos de un RGBA (alfa > umbral) con paso `step`. */
export function samplePoints(data, w, h, step = 1, threshold = 128) {
  const out = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (data[(y * w + x) * 4 + 3] > threshold) out.push(x, y);
    }
  }
  return out;
}

const gauss = (d2, s) => Math.exp(-d2 / s);

/** Relieve del rostro (altura) para sombrearlo como una escultura de enjambre. */
export function faceHeight(x, y) {
  const r2 = x * x + y * y;
  if (r2 >= 1) return 0;
  const ax = Math.abs(x);
  let h = Math.sqrt(1 - r2) * 0.5;
  h += 0.12 * gauss((y - 0.28) * (y - 0.28), 0.006) * gauss((ax - 0.2) * (ax - 0.2), 0.05);
  h -= 0.15 * gauss(((ax - 0.235) * (ax - 0.235)) / 0.018 + ((y - 0.13) * (y - 0.13)) / 0.008, 1);
  h += 0.06 * gauss(((ax - 0.235) * (ax - 0.235)) / 0.004 + ((y - 0.12) * (y - 0.12)) / 0.003, 1);
  const ny = y < 0.14 && y > -0.24 ? (0.14 - y) / 0.38 : 0;
  h += 0.2 * gauss(x * x, 0.0035 + 0.006 * ny) * ny;
  h += 0.08 * gauss((x * x) / 0.012 + ((y + 0.22) * (y + 0.22)) / 0.006, 1);
  h += 0.07 * gauss(((ax - 0.33) * (ax - 0.33)) / 0.02 + ((y + 0.02) * (y + 0.02)) / 0.02, 1);
  h -= 0.05 * gauss(((ax - 0.34) * (ax - 0.34)) / 0.02 + ((y + 0.32) * (y + 0.32)) / 0.025, 1);
  h += 0.07 * gauss(((y + 0.42) * (y + 0.42)) / 0.0018 + (x * x) / 0.05, 1);
  h += 0.06 * gauss(((y + 0.5) * (y + 0.5)) / 0.002 + (x * x) / 0.04, 1);
  h -= 0.05 * gauss(((y + 0.455) * (y + 0.455)) / 0.0003 + (x * x) / 0.04, 1);
  h += 0.08 * gauss(((y + 0.74) * (y + 0.74)) / 0.01 + (x * x) / 0.05, 1);
  return h;
}

const LUZ = (() => { const l = [-0.42, 0.55, 0.72]; const m = Math.hypot(l[0], l[1], l[2]); return l.map((v) => v / m); })();

/**
 * Densidad del rostro monumental (x,y en [-1,1], y hacia arriba) dentro de una esfera
 * de enjambre: relieve sombreado (cejas, cuencas, nariz, pómulos, labios, mentón).
 * Devuelve { d, b, g }: densidad, luz (0..1) y probabilidad de destello.
 */
export function faceDensity(x, y) {
  const r2 = x * x + y * y;
  if (r2 > 1) return { d: 0, b: 0, g: 0 };
  const e = 0.012;
  const hx = (faceHeight(x + e, y) - faceHeight(x - e, y)) / (2 * e);
  const hy = (faceHeight(x, y + e) - faceHeight(x, y - e)) / (2 * e);
  const k = 2.2;
  let nx = -hx * k, ny = -hy * k, nz = 1;
  const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
  let b = Math.max(0, nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]);
  b = Math.pow(b, 1.4);
  const fx = x / 0.62, fy = (y + 0.04) / 0.86;
  const inFace = fx * fx + fy * fy < 1;
  const ax = Math.abs(x);
  const socket = ((ax - 0.235) * (ax - 0.235)) / 0.018 + ((y - 0.13) * (y - 0.13)) / 0.008;
  let d = inFace ? 0.5 + 0.55 * b : 0.16 + 0.12 * b;
  if (socket < 1) d *= 0.55;
  if (Math.abs(y + 0.455) < 0.01 && ax < 0.19) d *= 0.3;
  if (r2 > 0.93) d += 0.45;
  const hv = [LUZ[0], LUZ[1], LUZ[2] + 1]; const hm = Math.hypot(hv[0], hv[1], hv[2]);
  const spec = Math.pow(Math.max(0, (nx * hv[0] + ny * hv[1] + nz * hv[2]) / hm), 26);
  let g = inFace ? Math.min(1, spec * 1.3) : spec * 0.4;
  const pupil = ((ax - 0.235) * (ax - 0.235)) + ((y - 0.12) * (y - 0.12));
  if (pupil < 0.0009) { g = 0.9; d = 1.1; b = 1; }
  return { d: Math.max(0, Math.min(1.25, d)), b: Math.max(0, Math.min(1, b)), g, spec, z: faceHeight(x, y) };
}

/** Muestra n puntos del rostro (rechazo). Cada punto {x,y,b,g}. */
export function faceSample(n, rnd = Math.random) {
  const out = [];
  let guard = 0;
  while (out.length < n && guard < n * 30) {
    guard++;
    const x = rnd() * 2 - 1;
    const y = rnd() * 2 - 1;
    const f = faceDensity(x, y);
    if (f.d > 0 && rnd() * 1.25 < f.d) out.push({ x, y, b: f.b, g: f.g, z: f.z });
  }
  return out;
}

/* ------------------------------------------------------------------ fotograma de la película
 * Carlos (28-nov 16:43) asume el riesgo de derechos de UN fotograma de «Deus Ex Machina»
 * (The Matrix Revolutions, 1:58,67 de la copia de 1280×720) como fondo exacto de la escena.
 * Solo el fotograma, recortado sin bandas negras y reescalado a 1920 px; nunca el vídeo.
 * Encima, cada partícula (agente/robot) se coloca por luminancia y bordes del propio fotograma. */
export const HIDEF_FOTOGRAMA = {
  avif: '/windows95/media/deus-fotograma.avif',
  webp: '/windows95/media/deus-fotograma.webp',
  jpg: '/windows95/media/deus-fotograma.jpg',
  ancho: 1920, alto: 780,
  origenSegundos: 118.67,
  esfera: { cx: 0.498, cy: 0.5, r: 0.206 },
  boca: { x: 0, y: -0.895 },
};

export function cadenaFotograma() { return [HIDEF_FOTOGRAMA.avif, HIDEF_FOTOGRAMA.webp, HIDEF_FOTOGRAMA.jpg]; }

/** Coloca el fotograma «cover» entre las bandas y devuelve la esfera en píxeles de pantalla. */
export function colocarFotograma(w, h, bar, geo = HIDEF_FOTOGRAMA) {
  const bandH = h - 2 * bar;
  const sc = Math.max(w / geo.ancho, bandH / geo.alto);
  const dw = geo.ancho * sc, dh = geo.alto * sc;
  const dx = (w - dw) / 2, dy = bar + (bandH - dh) / 2;
  return { dx, dy, dw, dh, sc, cx: dx + geo.esfera.cx * dw, cy: dy + geo.esfera.cy * dh, R: geo.esfera.r * dw };
}

/** Opacidad del fotograma: aparece con fade durante «rostro», pleno en voz y proyecto. */
export function fotoAlpha(ms) {
  const a = HIDEF_TIEMPOS.rostro, b = a + 2600;
  const k = Math.min(1, Math.max(0, (ms - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

function boxBlur(src, W, H, rad) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
  const n = rad * 2 + 1;
  for (let y = 0; y < H; y++) {
    let acc = 0; const o = y * W;
    for (let x = -rad; x <= rad; x++) acc += src[o + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) {
      tmp[o + x] = acc / n;
      acc += src[o + Math.min(W - 1, x + rad + 1)] - src[o + Math.max(0, x - rad)];
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -rad; y <= rad; y++) acc += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) {
      out[y * W + x] = acc / n;
      acc += tmp[Math.min(H - 1, y + rad + 1) * W + x] - tmp[Math.max(0, y - rad) * W + x];
    }
  }
  return out;
}

/**
 * Mapa de densidad a partir de la luminancia (0..1) del fotograma: puntos brillantes,
 * contraste local y bordes dentro de la esfera. cdf permite muestrear n agentes.
 */
export function fotogramaDensidad(lum, W, H, esfera = HIDEF_FOTOGRAMA.esfera) {
  const blur = boxBlur(lum, W, H, Math.max(2, Math.round(W / 90)));
  const hp = new Float32Array(W * H);
  const edge = new Float32Array(W * H), gxA = new Float32Array(W * H), gyA = new Float32Array(W * H);
  for (let i = 0; i < hp.length; i++) hp[i] = Math.max(0, lum[i] - blur[i]);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const gx = blur[i + 1] - blur[i - 1] + 0.5 * (lum[i + 1] - lum[i - 1]), gy = blur[i + W] - blur[i - W] + 0.5 * (lum[i + W] - lum[i - W]);
    gxA[i] = gx; gyA[i] = gy;
    edge[i] = Math.min(1, Math.hypot(gx, gy) * 2.5);
  }
  const cx = esfera.cx * W, cy = esfera.cy * H, r = esfera.r * W;
  const cdf = new Float64Array(W * H);
  let acc = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const rr = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
    let w = 0;
    if (rr < 1.02) {
      const edgeFall = rr < 0.96 ? 1 : Math.max(0, (1.02 - rr) / 0.06);
      const aro = rr > 0.9 ? 0.3 : 1;
      w = (0.06 + 5 * hp[i] + 1.3 * Math.pow(lum[i], 1.15) + 0.9 * edge[i]) * edgeFall * aro;
    }
    acc += w; cdf[i] = acc;
  }
  return { W, H, cx, cy, r, lum, hp, cdf, total: acc, gx: gxA, gy: gyA };
}

/**
 * Orientación (rad, en pantalla con y hacia abajo) del agente-robot «trazo» en un punto del rostro:
 * sigue los contornos (tangente al gradiente) como los gusanos del Deus de la película; donde no hay
 * contorno, un remolino suave alrededor del centro.
 */
export function anguloAgente(mapa, idx, x, y) {
  const gx = mapa.gx ? mapa.gx[idx] : 0, gy = mapa.gy ? mapa.gy[idx] : 0;
  if (Math.hypot(gx, gy) > 0.004) return Math.atan2(gx, -gy); // tangente (-gy, gx) en pantalla
  return Math.atan2(y, x) + Math.PI / 2 + Math.sin(x * 7.1 + y * 5.3) * 0.6;
}

/** n puntos {x,y,b,g,z,a} en coordenadas de esfera (x,y ∈ [-1,1], y hacia arriba). */
export function fotogramaMuestra(mapa, n, rnd = Math.random) {
  const out = [];
  const { W, cx, cy, r, cdf, total } = mapa;
  if (!(total > 0)) return out;
  for (let k = 0; k < n; k++) {
    const u = ((k + rnd()) / n) * total;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < u) lo = mid + 1; else hi = mid; }
    const px = lo % W, py = (lo / W) | 0;
    const x = (px + rnd() - cx) / r, y = (cy - (py + rnd())) / r;
    const L = mapa.lum[lo], hp = mapa.hp[lo];
    out.push({ x, y, b: Math.max(0.12, Math.min(1, L * 2.4 + hp * 3.2)), g: hp > 0.11 ? Math.min(1, hp * 5) : 0, z: 0, a: anguloAgente(mapa, lo, x, y) });
  }
  return out;
}

/* ------------------------------------------------------------------ movimiento dentro del círculo
 * La estructura del fotograma (anillo, cables, fondo) es FIJA: no se deforma ni se mueve.
 * Solo Deus —el enjambre que forma el rostro— se mueve, siempre dentro del círculo. */
export const HIDEF_CLIP = 0.955;

/** Campo de deriva suave y acotado (cada componente en [-1,1]): el rostro ondula y se reconfigura. */
export function campoDeriva(x, y, t, out) {
  const o = out || [0, 0];
  o[0] = Math.sin(y * 3.1 + t * 0.8) * Math.cos(x * 2.6 - t * 0.55);
  o[1] = Math.cos(x * 3.4 + t * 0.7) * Math.sin(y * 2.8 - t * 0.9);
  return o;
}

/** Recorta un punto al disco (cx,cy,r). */
export function limitarAlCirculo(x, y, cx, cy, r, out) {
  const o = out || [0, 0];
  const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
  if (d <= r) { o[0] = x; o[1] = y; return o; }
  const k = r / d; o[0] = cx + dx * k; o[1] = cy + dy * k; return o;
}

/** ¿Las partículas del rostro se recortan al círculo en esta fase? (con fotograma) */
export function clipActivo(fase, hayFotograma) {
  return !!hayFotograma && (fase === 'rostro' || fase === 'voz' || fase === 'proyecto');
}

/* ------------------------------------------------------------------ rayos y truenos
 * Rayos procedurales (desplazamiento del punto medio, ramas fractales, núcleo blanco con halo
 * azul) y su trueno sintetizado (chasquido + retumbar). Plan determinista en ms de la secuencia:
 * el destello y la muestra 0 del chasquido arrancan en el mismo instante (latenciaMs = 0). */
export const HIDEF_TRUENO = {
  inicio: 1000, paso: 1500, jitter: 700, latenciaMs: 0,
  variantes: 3, semillas: [11, 23, 37], progresoMs: 45, cuadroMs: 28,
};

function h32(n) {
  n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
}
const hr = (k, j) => h32((k * 7919 + j * 104729 + 12345) | 0);
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Evento k del plan de truenos (puro y determinista; sin fin: hay rayos toda la secuencia). */
export function eventoTrueno(k) {
  const T = HIDEF_TRUENO;
  const inten = k % 4 === 2 ? 1 : 0.45 + 0.5 * hr(k, 3);
  const der = hr(k, 2) < 0.72;
  const ang = der ? -0.85 + 1.5 * hr(k, 4) : Math.PI + (-0.7 + 1.2 * hr(k, 4));
  return {
    k, t: Math.round(T.inicio + k * T.paso + (hr(k, 1) - 0.5) * T.jitter),
    lado: der ? 'der' : 'izq', inten, ang,
    seed: Math.floor(hr(k, 5) * 1e9) + 1,
    variante: Math.floor(hr(k, 6) * T.variantes) % T.variantes,
    dur: Math.round(240 + 300 * inten),
  };
}

export function planTruenos(desdeMs, hastaMs) {
  const T = HIDEF_TRUENO, out = [];
  for (let k = Math.max(0, Math.floor((desdeMs - T.inicio) / T.paso) - 2); ; k++) {
    const e = eventoTrueno(k);
    if (e.t > hastaMs) break;
    if (e.t >= desdeMs) out.push(e);
  }
  return out;
}

/** Primer evento con t > ms. */
export function indiceTruenoDesde(ms) {
  const T = HIDEF_TRUENO;
  let k = Math.max(0, Math.floor((ms - T.inicio) / T.paso) - 2);
  while (eventoTrueno(k).t <= ms) k++;
  return k;
}

function fractal(rng, x0, y0, x1, y1, depth, disp) {
  let p = [x0, y0, x1, y1];
  for (let d = 0; d < depth; d++) {
    const q = [p[0], p[1]];
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, o = (rng() - 0.5) * 2 * disp;
      q.push((ax + bx) / 2 - (dy / L) * o, (ay + by) / 2 + (dx / L) * o, bx, by);
    }
    p = q; disp *= 0.55;
  }
  return p;
}

/**
 * Geometría de un rayo: canal principal por desplazamiento del punto medio y ramas fractales
 * (2 niveles). Cada vértice lleva u (0..1) = cuándo lo alcanza el avance del rayo.
 * Devuelve { lineas: [{ pts:[x,y,u,…], w }], largo }.
 */
export function generarRayo(seed, x0, y0, x1, y1, opts = {}) {
  const rng = mulberry(seed), rough = opts.rough == null ? 0.2 : opts.rough;
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const conU = (pts, u0, escala) => {
    const out = []; let acc = 0;
    for (let i = 0; i < pts.length; i += 2) {
      if (i > 0) acc += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
      out.push(pts[i], pts[i + 1], u0 + acc * escala);
    }
    return out;
  };
  const rawMain = fractal(rng, x0, y0, x1, y1, 6, len * rough * 0.5);
  let total = 0; for (let i = 2; i < rawMain.length; i += 2) total += Math.hypot(rawMain[i] - rawMain[i - 2], rawMain[i + 1] - rawMain[i - 1]);
  const esc = 1 / (total || 1);
  const main = conU(rawMain, 0, esc);
  const lineas = [{ pts: main, w: 1 }];
  const ramifica = (pts, gen, prob) => {
    for (let j = 6; j < pts.length - 6; j += 3) {
      if (rng() > prob) continue;
      const px = pts[j - 3], py = pts[j - 2], nx = pts[j + 3], ny = pts[j + 4];
      const base = Math.atan2(ny - py, nx - px), lado = rng() < 0.5 ? -1 : 1;
      const ang = base + lado * (0.3 + rng() * 0.55);
      const l = (0.1 + rng() * 0.28) * len * (gen === 1 ? 1 : 0.5);
      const bx = pts[j], by = pts[j + 1];
      const raw = fractal(rng, bx, by, bx + Math.cos(ang) * l, by + Math.sin(ang) * l, 4, l * rough * 0.6);
      const ramaPts = conU(raw, pts[j + 2], esc);
      lineas.push({ pts: ramaPts, w: gen === 1 ? 0.55 : 0.3 });
      if (gen === 1) ramifica(ramaPts, 2, 0.07);
    }
  };
  ramifica(main, 1, 0.11);
  return { lineas, largo: len };
}

export function progresoRayo(tRel) { return Math.min(1, Math.max(0, 0.12 + 0.88 * (tRel / HIDEF_TRUENO.progresoMs))); }

/** Brillo 0..1 del rayo a los tRel ms de nacer: destello pleno en el cuadro 0, luego parpadeo multicuadro. */
export function parpadeoRayo(tRel, dur, seed = 1) {
  if (tRel < 0 || tRel > dur) return 0;
  const f = Math.floor(tRel / HIDEF_TRUENO.cuadroMs);
  if (f === 0) return 1;
  const base = Math.pow(1 - tRel / dur, 1.25);
  const flick = 0.2 + 0.8 * h32((seed + f * 977) | 0);
  const re = 1 + 0.9 * Math.exp(-Math.pow((tRel - dur * 0.32) / 26, 2)) + 0.6 * Math.exp(-Math.pow((tRel - dur * 0.58) / 22, 2));
  return Math.min(1, base * flick * re * 1.15);
}

/**
 * Trueno mono sintetizado (Float32Array, pico ≤ 0,92): chasquido de banda ancha que arranca en la
 * muestra 0 (más microchasquidos de la descarga) y retumbar grave con rebotes que se apaga con
 * filtro paso-bajo descendente (distancia).
 */
export function sintetizarTrueno(sr = 44100, seed = 1, inten = 1) {
  const dur = 1.9 + 1.3 * inten, N = Math.floor(sr * dur);
  const rng = mulberry(seed * 7919 + 13);
  const crack = new Float32Array(N), rum = new Float32Array(N);
  const rafagas = [[0, 1, 0.022]];
  for (let i = 0; i < 9; i++) rafagas.push([0.004 + rng() * 0.15, 0.22 + rng() * 0.38, 0.006 + rng() * 0.012]);
  const aHp = 1 - Math.exp((-2 * Math.PI * 1800) / sr);
  let lp = 0;
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    if (t > 0.35) break;
    const n = rng() * 2 - 1;
    lp += aHp * (n - lp);
    let env = 0;
    for (const [b, a, tau] of rafagas) { const dt = t - b; if (dt >= 0) env += a * Math.exp(-dt / tau); }
    crack[i] = (n - lp) * env;
  }
  const nb = [0.05, 0.05 + 0.18 + rng() * 0.2, 0.5 + rng() * 0.3, 0.85 + rng() * 0.4, 1.3 + rng() * 0.4];
  let l1 = 0, l2 = 0;
  const cuerpo = 0.8 + 0.5 * inten, f0 = 45 + rng() * 15;
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    const fc = 520 - (520 - 70) * Math.min(1, t / dur);
    const a = 1 - Math.exp((-2 * Math.PI * fc) / sr);
    const n = rng() * 2 - 1;
    l1 += a * (n - l1); l2 += a * (l1 - l2);
    let env = 0;
    for (let j = 0; j < nb.length; j++) { const dt = t - nb[j]; if (dt >= 0) env += (1 - j * 0.16) * Math.exp(-dt / 0.34); }
    env *= (1 - Math.exp(-t / 0.025)) * Math.exp(-t / cuerpo);
    rum[i] = (l2 * 6 + Math.sin(2 * Math.PI * f0 * t) * 0.25) * env;
  }
  const pico = (a) => { let m = 1e-9; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } return m; };
  const kc = 0.9 / pico(crack), kr = 0.6 / pico(rum);
  const out = new Float32Array(N);
  const fade = Math.floor(sr * 0.12);
  for (let i = 0; i < N; i++) {
    let v = crack[i] * kc + rum[i] * kr;
    if (i > N - fade) v *= (N - i) / fade;
    out[i] = v;
  }
  const k = 0.92 / pico(out);
  for (let i = 0; i < N; i++) out[i] *= k;
  return out;
}

/** URL: ?tema=matrix&pildora=roja&hidef=determinista|libre */
export function wantsHidefFromUrl(search) {
  try {
    const q = new URLSearchParams(String(search || '').replace(/^\?/, ''));
    const v = plain(q.get('hidef') || '');
    if (!q.has('hidef')) return null;
    if (v === 'libre' || v === 'dorado') return 'libre';
    return 'determinista';
  } catch (e) { return null; }
}

export function syncHidefUrl(modo, loc) {
  if (!loc || !loc.location || !loc.history || typeof loc.history.replaceState !== 'function') return;
  try {
    const u = new URL(loc.location.href);
    if (modo) { u.searchParams.set('tema', 'matrix'); u.searchParams.set('pildora', 'roja'); u.searchParams.set('hidef', modo); }
    else u.searchParams.delete('hidef');
    const next = u.pathname + (u.search || '') + (u.hash || '');
    const cur = loc.location.pathname + (loc.location.search || '') + (loc.location.hash || '');
    if (next !== cur) loc.history.replaceState({}, '', next);
  } catch (e) {}
}

/* ------------------------------------------------------------------ escena */const VS = `
attribute vec2 a_pos; attribute float a_b; attribute float a_g; attribute float a_ang;
uniform vec2 u_res; uniform float u_size; uniform float u_dpr;
varying float v_b; varying float v_g; varying vec2 v_pos; varying float v_ang;
void main(){
  vec2 c = (a_pos / u_res) * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = u_size * u_dpr * (1.0 + a_g * 0.9);
  v_b = a_b; v_g = a_g; v_pos = a_pos; v_ang = a_ang;
}`;
const FS = `
precision mediump float;
varying float v_b; varying float v_g; varying vec2 v_pos; varying float v_ang;
uniform float u_trazo;
uniform vec3 u_base; uniform vec3 u_glint; uniform vec3 u_lit; uniform float u_alpha; uniform float u_additive; uniform float u_boost; uniform vec3 u_clip; uniform float u_nitido;
void main(){
  vec2 p = gl_PointCoord - 0.5; float r = dot(p,p);
  if (u_trazo > 0.5) {
    // agente-robot en forma de trazo/gusano orientado (como los del Deus real)
    float ca = cos(v_ang), sa = sin(v_ang);
    vec2 q = vec2(p.x * ca + p.y * sa, -p.x * sa + p.y * ca);
    r = (q.x * q.x) / 0.25 * 0.25 + (q.y * q.y) / 0.0121 * 0.25;
  }
  if (r > 0.25) discard;
  if (u_clip.z > 0.0 && distance(v_pos, u_clip.xy) > u_clip.z) discard;
  float soft = u_nitido > 0.5 ? (r < 0.2 ? 1.0 : 0.0) : exp(-r * 14.0);
  float vb = u_trazo > 0.5 ? 0.45 + 0.55 * v_b : v_b;
  vec3 lit = u_additive > 0.5 ? u_base * (0.25 + 0.95 * vb) * u_boost : mix(u_base, u_lit, clamp(pow(vb, 1.5) * 0.85 * u_boost, 0.0, 1.0));
  vec3 col = mix(lit, u_glint, clamp(v_g, 0.0, 1.0));
  float a = u_alpha * soft * (u_additive > 0.5 ? (0.3 + 0.7 * vb) : 1.0);
  a = max(a, v_g * soft * min(1.0, u_alpha * 4.0));
  gl_FragColor = u_additive > 0.5 ? vec4(col * a, a) : vec4(col, a);
}`;

function makeGL(canvas) {
  let gl = null;
  try { gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  try {
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const loc = (n) => gl.getAttribLocation(prog, n);
    const uni = (n) => gl.getUniformLocation(prog, n);
    return {
      gl, prog,
      a: { pos: loc('a_pos'), b: loc('a_b'), g: loc('a_g'), ang: loc('a_ang') },
      u: { res: uni('u_res'), size: uni('u_size'), dpr: uni('u_dpr'), base: uni('u_base'), glint: uni('u_glint'), lit: uni('u_lit'), alpha: uni('u_alpha'), additive: uni('u_additive'), boost: uni('u_boost'), clip: uni('u_clip'), nitido: uni('u_nitido'), trazo: uni('u_trazo') },
      buf: { pos: gl.createBuffer(), b: gl.createBuffer(), g: gl.createBuffer(), ang: gl.createBuffer() },
    };
  } catch (e) { return null; }
}

const SILENCIO_KEY = 'admira-deus-hidef-silencio';
function leerSilencio() { try { return localStorage.getItem(SILENCIO_KEY) === '1'; } catch (e) { return false; } }
function guardarSilencio(v) { try { localStorage.setItem(SILENCIO_KEY, v ? '1' : '0'); } catch (e) {} }

let current = null;

export function getHidef() { return current; }

export function stopHidef() {
  if (!current) return;
  const s = current;
  current = null;
  s.destroyed = true;
  if (s.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(s.raf);
  (s.timers || []).forEach((id) => clearTimeout(id));
  (s.listeners || []).forEach((L) => { try { L[0].removeEventListener(L[1], L[2], L[3]); } catch (e) {} });
  if (s.audio) { try { s.audio.pause(); s.audio.removeAttribute('src'); s.audio.load(); } catch (e) {} }
  if (s.voces) for (const k in s.voces) { try { s.voces[k].pause(); s.voces[k].removeAttribute('src'); s.voces[k].load(); } catch (e) {} }
  if (s.actx) { try { s.actx.close(); } catch (e) {} }
  try {
    if (s.glx) { const ext = s.glx.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
  } catch (e) {}
  if (s.wrap && s.wrap.parentNode) s.wrap.parentNode.removeChild(s.wrap);
  if (s.options && s.options.syncUrl !== false && typeof window !== 'undefined') syncHidefUrl(null, window);
}

/**
 * Arranca HIDEF dentro de `host` (normalmente #deus-root). Llamar desde un gesto del usuario
 * para que el audio pueda sonar.
 * opts: { modo, defecto, proyecto, reducedMotion, onExit, onBack, document, syncUrl, audio (false = sin voz) }
 */
export function startHidef(opts) {
  stopHidef();
  const options = opts || {};
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const modo = options.modo === 'libre' ? 'libre' : 'determinista';
  const pal = HIDEF_PALETAS[modo];
  const V = HIDEF_VERDE;
  const T = HIDEF_TIEMPOS;
  const host = options.host || doc.body;
  const reduced = !!options.reducedMotion;
  const rafFn = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

  const wrap = doc.createElement('div');
  wrap.id = 'deus-hidef';
  wrap.className = 'deus-hidef deus-hidef-' + modo + (reduced ? ' deus-hidef-reduced' : '');
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Deus Ex Machina HIDEF ' + modo);
  wrap.innerHTML = [
    '<canvas class="hidef-bg" aria-hidden="true"></canvas>',
    '<canvas class="hidef-gl" aria-hidden="true"></canvas>',
    '<div class="hidef-top"><span class="hidef-tag" id="hidef-tag"></span></div>',
    '<p class="hidef-cap" id="hidef-cap" aria-live="polite"></p>',
    '<form class="hidef-form" id="hidef-form" autocomplete="off">',
    '  <input id="hidef-input" type="text" maxlength="60" spellcheck="false" placeholder="¿Qué quieres? (hidef libre · hidef determinista · deus)">',
    '  <button type="button" class="hidef-btn" data-hidef-voz hidden>▶ Activar voz</button>',
    '  <button type="button" class="hidef-btn" data-hidef-mute aria-pressed="false">Silencio</button>',
    '  <button type="button" class="hidef-btn" data-hidef-back>Volver a Deus</button>',
    '  <button type="button" class="hidef-btn hidef-btn-azul" data-hidef-exit>Píldora azul</button>',
    '  <span class="hidef-hint">Esc para volver</span>',
    '</form>',
  ].join('');
  host.appendChild(wrap);
  const bg = wrap.querySelector('.hidef-bg');
  const pc = wrap.querySelector('.hidef-gl');
  const cap = wrap.querySelector('#hidef-cap');
  const tag = wrap.querySelector('#hidef-tag');
  const btnVoz = wrap.querySelector('[data-hidef-voz]');
  const btnMute = wrap.querySelector('[data-hidef-mute]');
  const bctx = bg.getContext('2d');

  const s = {
    wrap, options, modo, pal, reduced, destroyed: false, raf: 0, timers: [], listeners: [],
    w: 0, h: 0, dpr: 1, n: 0, faceN: 0, t0: now(), clk: 0, ancla: null, virtual: null, fase: '',
    px: null, py: null, sx: null, sy: null, tx: null, ty: null, del: null, seed: null, bb: null, gg: null,
    fx: null, fy: null, fz: null, fb: null, fg: null,
    glx: null, ctx2: null, img: null, proyecto: options.proyecto || null, texto: textoProyecto(options.proyecto),
    face: null, sparks: [], cables: [], forming: { t0: 0, dur: 1, swirl: 0, from: 0 }, swarm: true, renderer: '',
    greenFrom: Infinity, black: 0, env: 0, envPrev: 0, open: 0, audio: null, actx: null, gain: null, analyser: null, tbuf: null,
    audioOk: false, audioBlocked: false, audioErr: false, muted: leerSilencio(), lastFrame: 0,
    frame: null, pv: pal, shift: 0, fotoPromesa: null, _o1: [0, 0], _o2: [0, 0],
    bolts: [], rayoK: 0, rayoUlt: -1, flash: 0, truenoBuf: null, tgain: null, truenosSonados: 0, rayosLanzados: 0,
  };
  current = s;

  function size() {
    const r = wrap.getBoundingClientRect ? wrap.getBoundingClientRect() : { width: 0, height: 0 };
    s.w = Math.max(320, Math.round(r.width || host.clientWidth || 1280));
    s.h = Math.max(240, Math.round(r.height || host.clientHeight || 720));
    s.dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    bg.width = Math.round(s.w * Math.min(s.dpr, 1.5)); bg.height = Math.round(s.h * Math.min(s.dpr, 1.5));
    bctx.setTransform(bg.width / s.w, 0, 0, bg.height / s.h, 0, 0);
    pc.width = Math.round(s.w * s.dpr); pc.height = Math.round(s.h * s.dpr);
    s.bar = Math.round(s.h * 0.085);
    const usable = s.h - 2 * s.bar;
    const textH = Math.min(usable * 0.15, 80);
    s.R = Math.min(s.w * 0.26, (usable - textH - 24) / 2.45);
    s.cx = s.w / 2; s.cy = s.bar + 10 + s.R * 1.2;
    s.projY = s.cy + s.R * 1.25 + 4;
    s.projH = Math.max(28, Math.min(textH, s.bar + usable - s.projY - 8));
    if (s.frame) {
      const L = colocarFotograma(s.w, s.h, s.bar);
      s.frame.L = L; s.cx = L.cx; s.cy = L.cy; s.R = L.R;
      s.projH = Math.max(28, Math.min(textH, usable * 0.2));
      s.projY = s.h - s.bar - s.projH - 6;
    }
    makeCables();
  }

  function makeCables() {
    const n = 72;
    s.cables = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ((i * 7) % 5) * 0.021;
      const front = i % 3 !== 0;
      s.cables.push({ a, len: 1.5 + ((i * 37) % 23) / 9, w: front ? 4 + ((i * 13) % 9) : 1.5 + (i % 3), ph: i * 1.7, bend: ((i * 29) % 11 - 5) / 14, front });
    }
  }

  function initRenderer() {
    if (!reduced) s.glx = makeGL(pc);
    if (s.glx) s.renderer = 'WebGL';
    else { s.ctx2 = pc.getContext('2d'); s.renderer = 'canvas 2D'; }
    s.n = hidefBudget(s.w, s.h, s.dpr, { webgl: !!s.glx, reduced });
    const n = s.n;
    const F = () => new Float32Array(n);
    s.px = F(); s.py = F(); s.sx = F(); s.sy = F(); s.tx = F(); s.ty = F(); s.del = F(); s.seed = F(); s.bb = F(); s.gg = F(); s.ang = F(); s.fa = F();
    s.fx = F(); s.fy = F(); s.fz = F(); s.fb = F(); s.fg = F();
    s.pos = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      s.px[i] = Math.random() * s.w; s.py[i] = s.bar + Math.random() * (s.h - 2 * s.bar);
      s.seed[i] = Math.random() * 1000; s.bb[i] = 0.4 + Math.random() * 0.5; s.gg[i] = Math.random() < 0.02 ? 0.9 : 0;
    }
    s.face = faceSample(Math.floor(n * 0.76));
    s.faceN = s.face.length;
    for (let i = 0; i < s.faceN; i++) { const q = s.face[i]; s.fx[i] = q.x; s.fy[i] = q.y; s.fz[i] = q.z; s.fb[i] = q.b; s.fg[i] = q.g; }
    if (s.glx) {
      const { gl, buf, a } = s.glx;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferData(gl.ARRAY_BUFFER, s.pos.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a.pos); gl.vertexAttribPointer(a.pos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.b); gl.bufferData(gl.ARRAY_BUFFER, s.bb.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a.b); gl.vertexAttribPointer(a.b, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.g); gl.bufferData(gl.ARRAY_BUFFER, s.gg.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a.g); gl.vertexAttribPointer(a.g, 1, gl.FLOAT, false, 0, 0);
      if (a.ang >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, buf.ang); gl.bufferData(gl.ARRAY_BUFFER, s.ang.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(a.ang); gl.vertexAttribPointer(a.ang, 1, gl.FLOAT, false, 0, 0); }
    }
    for (let i = 0; i < n; i++) s.fa[i] = (s.seed[i] * 2.39996) % (Math.PI * 2);
    pintarTag();
  }

  function pintarTag() {
    const voz = s.audioErr ? 'voz no disponible' : (s.audioBlocked ? 'voz en pausa (pulse Activar voz)' : (s.muted ? 'voz en silencio' : 'voz original'));
    tag.textContent = 'HIDEF · ' + modo + (options.defecto ? ' (por defecto)' : '') + ' · ' + s.n.toLocaleString('es-ES') + ' partículas · ' + s.renderer + (s.frame ? ' · fotograma' : '') + ' · ' + voz;
  }

  /* ---------------- fotograma ---------------- */
  function cargarFotograma() {
    if (options.fotograma === false || typeof Image === 'undefined' || (reduced && options.fotograma !== true)) { s.fotoPromesa = Promise.resolve(false); return; }
    const urls = options.fotogramaUrls || cadenaFotograma();
    s.fotoPromesa = new Promise((res) => {
      let k = 0;
      const probar = () => {
        if (k >= urls.length || s.destroyed) { res(false); return; }
        const im = new Image();
        im.onload = () => { try { aplicarFotograma(im); res(true); } catch (e) { s.frame = null; res(false); } };
        im.onerror = () => { k++; probar(); };
        im.src = urls[k];
      };
      probar();
    });
  }

  function aplicarFotograma(im) {
    if (s.destroyed) return;
    const SW = 640, SH = Math.round((SW * im.height) / im.width);
    const sm = doc.createElement('canvas'); sm.width = SW; sm.height = SH;
    const sx = sm.getContext('2d'); sx.drawImage(im, 0, 0, SW, SH);
    const px = sx.getImageData(0, 0, SW, SH).data;
    const lum = new Float32Array(SW * SH);
    for (let i = 0; i < lum.length; i++) lum[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    const mapa = fotogramaDensidad(lum, SW, SH);
    const cv = doc.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const cx2 = cv.getContext('2d'); cx2.drawImage(im, 0, 0);
    if (pal.tinte) { cx2.globalCompositeOperation = 'color'; cx2.fillStyle = pal.tinte; cx2.fillRect(0, 0, cv.width, cv.height); cx2.globalCompositeOperation = 'source-over'; }
    s.frame = { cv, mapa, L: null };
    s.pv = Object.assign({}, pal, pal.marco);
    s.shift = HIDEF_FOTOGRAMA.boca.y + 0.5;
    size();
    const want = Math.floor(s.n * 0.76);
    s.face = fotogramaMuestra(mapa, want);
    s.faceN = s.face.length;
    for (let i = 0; i < s.faceN; i++) { const q = s.face[i]; s.fx[i] = q.x; s.fy[i] = q.y; s.fz[i] = 0; s.fb[i] = q.b; s.fg[i] = q.g; s.fa[i] = q.a || 0; }
    wrap.classList.add('deus-hidef-fotograma');
    if (s.fase) { const f = s.fase; s.fase = ''; setFase(f); }
    pintarTag();
    if (reduced) { settle(); draw(); }
  }

  /* ---------------- audio ---------------- */
  function setupAudio() {
    if (options.audio === false || typeof Audio === 'undefined') return;
    const a = new Audio();
    a.preload = 'auto';
    a.src = elegirAudio((m) => a.canPlayType(m));
    s.audio = a;
    try {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (AC) {
        s.actx = new AC();
        const src = s.actx.createMediaElementSource(a);
        s.analyser = s.actx.createAnalyser();
        s.analyser.fftSize = 1024;
        s.analyser.smoothingTimeConstant = 0.1;
        s.gain = s.actx.createGain();
        s.gain.gain.value = s.muted ? 0 : 1;
        src.connect(s.analyser); s.analyser.connect(s.gain); s.gain.connect(s.actx.destination);
        // los truenos van por su propia rama (no por el analizador: no abren la boca) y respetan Silencio
        s.tgain = s.actx.createGain(); s.tgain.gain.value = 1; s.tgain.connect(s.gain);
        if (!reduced && options.rayos !== false) {
          s.truenoBuf = HIDEF_TRUENO.semillas.map((sd) => {
            const d = sintetizarTrueno(s.actx.sampleRate, sd, 1);
            const buf = s.actx.createBuffer(1, d.length, s.actx.sampleRate); buf.getChannelData(0).set(d); return buf;
          });
        }
        s.tbuf = new Uint8Array(s.analyser.fftSize);
        // voces sintéticas: su propia rama (no abren la boca), respetan Silencio
        s.vgain = s.actx.createGain(); s.vgain.gain.value = 1; s.vgain.connect(s.gain);
      } else a.muted = s.muted;
    } catch (e) { s.actx = null; s.analyser = null; a.muted = s.muted; }
    s.voces = {};
    for (const k of ['frase', 'firma']) {
      try {
        const v = new Audio(); v.preload = 'auto'; v.src = elegirVoz(k, (m) => v.canPlayType(m));
        if (s.actx && s.vgain) s.actx.createMediaElementSource(v).connect(s.vgain); else v.muted = s.muted;
        s.voces[k] = v;
      } catch (e) {}
    }
    a.addEventListener('error', () => { s.audioErr = true; pintarTag(); });
    a.addEventListener('playing', () => { s.audioOk = true; s.audioBlocked = false; btnVoz.hidden = true; pintarTag(); });
    tocar();
  }

  function tocar() {
    const a = s.audio; if (!a) return;
    if (s.actx && s.actx.state === 'suspended') { try { s.actx.resume(); } catch (e) {} }
    let p;
    try { p = a.play(); } catch (e) { p = null; }
    if (p && typeof p.catch === 'function') {
      p.catch(() => { s.audioBlocked = true; btnVoz.hidden = false; pintarTag(); });
    }
  }

  function tocarVoz(nombre, ms) {
    const v = s.voces && s.voces[nombre]; if (!v || s.virtual != null) return false;
    const d = desfaseVoz(nombre, ms); if (d == null) return false;
    try { v.currentTime = d; } catch (e) {}
    if (s.actx && s.actx.state === 'suspended') { try { s.actx.resume(); } catch (e) {} }
    try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { return false; }
    s.vocesSonadas = (s.vocesSonadas || 0) + 1;
    return true;
  }

  function sonando() { const a = s.audio; return !!(a && s.audioOk && !a.paused && !a.ended); }

  function reloj() {
    if (s.virtual != null) return s.virtual;
    const r = relojSecuencia({ audioMs: s.audio ? s.audio.currentTime * 1000 : null, sonando: sonando(), ancla: s.ancla, perfMs: now(), t0: s.t0 });
    s.ancla = r.ancla;
    return r.ms;
  }

  function envolvente(ms) {
    let e = envolventeEn(ms);
    if (s.analyser && sonando() && s.virtual == null) {
      s.analyser.getByteTimeDomainData(s.tbuf);
      let acc = 0; for (let i = 0; i < s.tbuf.length; i++) { const v = (s.tbuf[i] - 128) / 128; acc += v * v; }
      const live = Math.min(1, Math.sqrt(acc / s.tbuf.length) / 0.26);
      if (live > 0.02) e = live;
    }
    return e;
  }

  /* ---------------- texto a puntos ---------------- */
  function textPoints(text, box) {
    // Texto legible: tamaño que cabe con márgenes, saltos equilibrados, muestreo en rejilla exacta
    // sobre los trazos. Si hay menos partículas que píxeles se abre la rejilla (no se encoge la letra).
    const c = doc.createElement('canvas');
    const W = Math.max(1, Math.round(box.w)), H = Math.max(1, Math.round(box.h));
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const font = (f) => '700 ' + f + 'px "Segoe UI","Helvetica Neue",Arial,sans-serif';
    const n = box.particles || s.n;
    let fs = box.fontMax, lines = [String(text)];
    for (; fs > 12; fs -= 1) {
      x.font = font(fs);
      lines = partirLineas(text, W * 0.94, (q) => x.measureText(q).width, box.maxLines || 9);
      if (lines.length * fs * 1.22 <= H && lines.length <= (box.maxLines || 9)) break;
    }
    x.clearRect(0, 0, W, H);
    x.font = font(fs);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lh = fs * 1.22; const top = H / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => x.fillText(ln, W / 2, top + i * lh));
    let data;
    try { data = x.getImageData(0, 0, W, H).data; } catch (e) { return [box.x + W / 2, box.y + H / 2]; }
    let cover = 0; for (let i = 3; i < data.length; i += 4) if (data[i] > 128) cover++;
    const paso = Math.max(1, Math.sqrt(cover / Math.max(1, n)));
    const pts = muestrearRejilla(data, W, H, paso, 128);
    s.textoPaso = paso; s.textoLineas = lines; s.textoFs = fs;
    for (let i = 0; i < pts.length; i += 2) { pts[i] += box.x; pts[i + 1] += box.y; }
    return pts.length ? pts : [box.x + W / 2, box.y + H / 2];
  }

  function shuffle(n) {
    const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function begin(from, dur, swirl) {
    for (let i = from; i < s.n; i++) { s.sx[i] = s.px[i]; s.sy[i] = s.py[i]; s.del[i] = Math.random() * 0.35; }
    s.forming = { t0: s.clk, dur, swirl, from };
    s.swarm = false;
  }

  function assignText(pts, from, to) {
    const k = pts.length / 2;
    const count = to - from;
    const order = shuffle(count);
    for (let j = 0; j < count; j++) {
      const i = from + order[j];
      const p = (Math.floor(((j + Math.random()) * k) / count) % k) * 2;
      // exactos sobre el trazo: sin jitter ni destellos que empasten la letra
      s.tx[i] = pts[p]; s.ty[i] = pts[p + 1];
      s.bb[i] = 1; s.gg[i] = 0;
    }
  }

  /* ---------------- fases ---------------- */
  function setFase(f) {
    if (s.destroyed || s.fase === f) return;
    const prev = s.fase;
    s.fase = f;
    const n = s.n; const faceN = s.faceN;
    if (f === 'enjambre' || f === 'dispersion') {
      s.swarm = true; s.forming.from = 0;
      if (f === 'dispersion') s.greenFrom = 0;
      cap.textContent = f === 'enjambre' ? 'Los agentes-robot se mueven sin orden…' : 'El rostro se deshace. Los agentes vuelven al enjambre…';
    } else if (f === 'rostro' || (f === 'voz' && prev !== 'rostro')) {
      s.greenFrom = Infinity;
      for (let i = faceN; i < n; i++) { s.bb[i] = 0.35; s.gg[i] = Math.random() < 0.04 ? 0.8 : 0; }
      for (let i = 0; i < faceN; i++) { s.bb[i] = s.fb[i]; s.gg[i] = s.fg[i]; }
      if (s.frame) for (let i = faceN; i < n; i++) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * s.R * 0.9; s.tx[i] = s.cx + Math.cos(a) * r; s.ty[i] = s.cy + Math.sin(a) * r; }
      begin(0, 3200, 1);
      cap.textContent = f === 'voz' ? HIDEF_AUDIO.frase : 'Deus Ex Machina.';
    }
    if (f === 'voz') cap.textContent = '«' + HIDEF_AUDIO.frase + '»';
    if (f === 'proyecto') {
      const pts = textPoints(s.texto.particulas, { x: s.w * 0.08, y: s.projY, w: s.w * 0.84, h: s.projH, fontMax: Math.round(s.projH * 0.9), maxLines: 1, particles: n - faceN });
      if (prev !== 'voz' && prev !== 'rostro') { for (let i = 0; i < faceN; i++) { s.bb[i] = s.fb[i]; s.gg[i] = s.fg[i]; } }
      assignText(pts, faceN, n);
      begin(faceN, 2200, 0.6);
      s.forming.faceReady = true;
      s.greenFrom = faceN;
      cap.textContent = s.texto.leyenda;
    } else if (f === 'frase') {
      const pts = textPoints(HIDEF_FRASE, { x: s.w * 0.05, y: s.bar + 10, w: s.w * 0.9, h: s.h - 2 * s.bar - 20, fontMax: Math.round(Math.min(s.w / 14, s.h / 7.5)), maxLines: 4 });
      assignText(pts, 0, n);
      begin(0, T.fraseLista - T.frase, 1.2);
      s.greenFrom = 0;
      cap.textContent = '';
    } else if (f === 'firma') {
      const pts = textPoints(HIDEF_FIRMA, { x: s.w * 0.06, y: s.h * 0.32, w: s.w * 0.88, h: s.h * 0.36, fontMax: Math.round(Math.min(s.w / 9, s.h / 4.5)), maxLines: 2 });
      assignText(pts, 0, n);
      begin(0, T.firmaLista - T.firma, 1.4);
      s.greenFrom = 0;
      cap.textContent = HIDEF_FIRMA + '. Escape o píldora azul para volver a Win95.';
    }
    if (f === 'frase' || f === 'firma') tocarVoz(f, s.clk);
    wrap.setAttribute('data-fase', f);
    if (reduced) { settle(); draw(); }
  }

  function settle() {
    if (s.swarm) return;
    const faceForm = s.fase === 'rostro' || s.fase === 'voz' || s.fase === 'proyecto';
    for (let i = 0; i < s.n; i++) {
      if (faceForm && i < s.faceN) { faceXY(i, 0, 0); s.px[i] = s._x; s.py[i] = s._y; }
      else { s.px[i] = s.tx[i]; s.py[i] = s.ty[i]; }
    }
  }

  // Posición del rostro con giro lento (volumen), boca que se abre con la voz y temblor del enjambre.
  function faceXY(i, time, jitter) {
    const x = s.fx[i], z = s.fz[i];
    let y = s.fy[i];
    const A = reduced || s.frame ? 0 : Math.sin(time * 0.33) * 0.14;
    let dy = 0, dx = 0;
    const o = s.open;
    if (o > 0) {
      const ax = Math.abs(x);
      y = y - s.shift;
      if (y < -0.44 && ax < 0.5) { const wj = Math.min(1, (-0.44 - y) / 0.12) * (1 - ax / 0.5); dy -= o * 0.11 * wj; }
      if (y > -0.44 && y < -0.34 && ax < 0.28) dy += o * 0.018 * (1 - ax / 0.28);
      if (y < -0.36 && y > -0.56 && ax < 0.3) dx += Math.sign(x) * o * 0.025 * (ax / 0.3);
      y = s.fy[i];
    }
    const ca = Math.cos(A), sa = Math.sin(A);
    const xr = (x + dx) * ca + z * 1.3 * sa;
    const persp = 1 + z * 0.08;
    const sd = s.seed[i];
    s._x = s.cx + xr * s.R * persp + (jitter ? Math.sin(time * 2.3 + sd * 3) * jitter : 0);
    s._y = s.cy - (y + dy) * s.R * persp + (jitter ? Math.cos(time * 1.9 + sd) * jitter : 0);
    if (s.frame) {
      if (!reduced) {
        // el rostro de Deus ondula y se reconfigura dentro del círculo; la estructura no se toca
        const wave = 0.5 + 0.5 * Math.sin(time * 1.4 - Math.hypot(x, y) * 4.2);
        // micro-movimiento: la cara no pierde la referencia (Carlos, ronda 5)
        const amp = s.R * (0.003 + 0.003 * wave + 0.01 * s.env);
        const q = campoDeriva(x, y, time, s._o1);
        s._x += amp * q[0]; s._y += amp * q[1];
      }
      const c2 = limitarAlCirculo(s._x, s._y, s.cx, s.cy, s.R * HIDEF_CLIP, s._o2);
      s._x = c2[0]; s._y = c2[1];
    }
  }

  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function step(ms, dt) {
    const n = s.n; const time = ms * 0.001;
    const sc = Math.min(3, Math.max(0.2, dt / 16.7));
    if (s.swarm) {
      const top = s.bar + 4, bot = s.h - s.bar - 4;
      for (let i = 0; i < n; i++) {
        const sd = s.seed[i];
        const a = Math.sin(s.px[i] * 0.006 + time * 0.7 + sd) * 2.2 + Math.cos(s.py[i] * 0.007 - time * 0.5 + sd * 0.3) * 2.2;
        const sp = (0.9 + (sd % 1) * 1.6) * sc;
        s.px[i] += Math.cos(a) * sp; s.py[i] += Math.sin(a) * sp;
        if (s.px[i] < 0) s.px[i] += s.w; else if (s.px[i] > s.w) s.px[i] -= s.w;
        if (s.py[i] < top) s.py[i] = bot; else if (s.py[i] > bot) s.py[i] = top;
      }
      return;
    }
    const F = s.forming;
    const el = (ms - F.t0) / F.dur;
    const faceForm = s.fase === 'rostro' || s.fase === 'voz' || s.fase === 'proyecto';
    const enVoz = s.fase === 'voz';
    const jitter = s.frame ? 0.35 + s.env * (enVoz ? 1.2 : 0.4) : 0.35 + s.env * (enVoz ? 2.6 : 0.6);
    const mouthX = s.cx + (s.frame ? HIDEF_FOTOGRAMA.boca.x * s.R : 0), mouthY = s.cy + (s.frame ? -HIDEF_FOTOGRAMA.boca.y : 0.45) * s.R;
    for (let i = 0; i < n; i++) {
      const sd = s.seed[i];
      let tx, ty;
      if (faceForm && i < s.faceN) { faceXY(i, time, jitter); tx = s._x; ty = s._y; }
      else if (faceForm && enVoz) {
        // los agentes que no son rostro forman la voz: ondas que salen de la boca al ritmo del audio
        const ph = (time * 0.9 + (sd % 1)) % 1;
        const ang = sd * 2.39996;
        const rad = s.R * (0.12 + ph * 1.05) * (0.8 + s.env * 0.5);
        tx = mouthX + Math.cos(ang) * rad * 1.25; ty = mouthY + Math.sin(ang) * rad * 0.55;
        s.bb[i] = (1 - ph) * (0.25 + s.env); s.gg[i] = s.env > 0.75 && (sd % 7) < 0.6 ? 0.9 : 0;
        s.px[i] += (tx - s.px[i]) * 0.35; s.py[i] += (ty - s.py[i]) * 0.35;
        continue;
      } else { tx = s.tx[i]; ty = s.ty[i]; }
      if (i < F.from) { s.px[i] = tx; s.py[i] = ty; continue; }
      let k = (el - s.del[i]) / (1 - 0.35);
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const e = ease(k);
      const sw = (1 - e) * F.swirl * 60 * Math.sin(k * Math.PI);
      const ang = sd + time * 1.3;
      s.px[i] = s.sx[i] + (tx - s.sx[i]) * e + Math.cos(ang) * sw;
      s.py[i] = s.sy[i] + (ty - s.sy[i]) * e + Math.sin(ang) * sw;
      if (k >= 1 && !(faceForm && i < s.faceN)) {
        const dentro = s.frame && (s.fase === 'rostro' || s.fase === 'voz'), dA = dentro ? 1.2 : 0; // el texto verde queda quieto: legible
        s.px[i] += Math.sin(time * 2 + sd * 5) * dA; s.py[i] += Math.cos(time * 1.6 + sd * 2) * dA;
        if (dentro) { s.px[i] += Math.cos(time * 0.35 + sd) * s.R * 0.01; s.py[i] += Math.sin(time * 0.3 + sd * 1.7) * s.R * 0.01; }
      }
    }
  }

  /* ---------------- fondo: aro metálico, cables, chispas ---------------- */
  function cablePath(c, cb, time, mult) {
    const sway = reduced ? 0 : Math.sin(time * 0.6 + cb.ph) * 0.04 * (1 + s.env * 0.8);
    const a = cb.a + sway;
    const r0 = s.R * 1.12, r1 = s.R * cb.len * 1.8;
    const x0 = s.cx + Math.cos(a) * r0, y0 = s.cy + Math.sin(a) * r0;
    const x1 = s.cx + Math.cos(a + cb.bend) * r1, y1 = s.cy + Math.sin(a + cb.bend) * r1;
    const mx = s.cx + Math.cos(a + cb.bend * 0.35) * (r0 + r1) * 0.5, my = s.cy + Math.sin(a + cb.bend * 0.35) * (r0 + r1) * 0.5;
    c.beginPath(); c.moveTo(x0 + mult, y0 + mult); c.quadraticCurveTo(mx + mult, my + mult, x1 + mult, y1 + mult);
  }

  function spawnSpark(intense) {
    const a = Math.random() * Math.PI * 2; const r = s.R * (1.12 + Math.random() * (intense ? 0.4 : 1.3));
    const mk = (x, y, segs, spread) => { const pts = []; for (let k = 0; k < segs; k++) { pts.push(x, y); x += Math.cos(a) * spread * 0.6 + (Math.random() - 0.5) * spread; y += Math.sin(a) * spread * 0.6 + (Math.random() - 0.5) * spread; } return pts; };
    const x = s.cx + Math.cos(a) * r, y = s.cy + Math.sin(a) * r;
    const main = mk(x, y, 6 + Math.floor(Math.random() * 6), 26);
    const branches = [];
    for (let b = 0; b < 2; b++) { const k = 2 * (1 + Math.floor(Math.random() * 3)); if (main[k] != null) branches.push(mk(main[k], main[k + 1], 3 + Math.floor(Math.random() * 3), 16)); }
    s.sparks.push({ pts: main, branches, x, y, life: 1 });
  }

  function capaFx(n) {
    if (!s.capaMasc) s.capaMasc = doc.createElement('canvas');
    if (s.capaMasc.width !== n || s.capaMasc.height !== n) { s.capaMasc.width = n; s.capaMasc.height = n; }
    return s.capaMasc;
  }

  function drawFoto(c, ms) {
    const L = s.frame.L, a = fotoAlpha(ms);
    c.fillStyle = '#02050a'; c.fillRect(0, 0, s.w, s.h);
    if (a <= 0.002) return;
    const pulso = s.fase === 'voz' ? s.env : 0;
    // estructura (anillo, cables, fondo): SIEMPRE la misma imagen en el mismo sitio, sin zoom ni parallax
    c.globalAlpha = a; c.drawImage(s.frame.cv, L.dx, L.dy, L.dw, L.dh);
    const G = HIDEF_FOTOGRAMA, cvv = s.frame.cv, k = cvv.width / G.ancho;
    const jaw = s.open * 0.09 * s.R;
    if (jaw > 0.6 || pulso > 0.05) {
      // solo dentro del círculo: la mandíbula baja con la voz y el rostro se ilumina con ella.
      // Se compone en una capa aparte con máscara circular (destination-in): fuera del círculo no cambia ni un píxel.
      const rc = s.R * HIDEF_CLIP, bx = Math.floor(s.cx - rc) - 1, by = Math.floor(s.cy - rc) - 1, bs = Math.ceil(rc * 2) + 3;
      const fx = capaFx(bs), fc = fx.getContext('2d');
      const mascara = () => { fc.globalCompositeOperation = 'destination-in'; fc.fillStyle = '#000'; fc.beginPath(); fc.arc(s.cx - bx, s.cy - by, s.R * HIDEF_CLIP, 0, Math.PI * 2); fc.fill(); fc.globalCompositeOperation = 'source-over'; };
      if (jaw > 0.6) {
        const rowBoca = (G.esfera.cy * G.alto - G.boca.y * G.esfera.r * G.ancho) * k;
        const split = rowBoca - 0.07 * G.esfera.r * G.ancho * k, sc = L.sc / k;
        const strip = 18 * k;
        fc.clearRect(0, 0, bs, bs);
        fc.drawImage(cvv, 0, split, cvv.width, strip, L.dx - bx, L.dy - by + split * sc, L.dw, strip * sc + jaw);
        fc.drawImage(cvv, 0, split + strip, cvv.width, cvv.height - split - strip, L.dx - bx, L.dy - by + (split + strip) * sc + jaw, L.dw, (cvv.height - split - strip) * sc);
        mascara();
        c.globalAlpha = a; c.drawImage(fx, bx, by);
      }
      if (pulso > 0.05) {
        fc.clearRect(0, 0, bs, bs);
        fc.drawImage(cvv, L.dx - bx, L.dy - by, L.dw, L.dh);
        mascara();
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * pulso * 0.18;
        c.drawImage(fx, bx, by); c.globalCompositeOperation = 'source-over';
      }
    }
    c.globalAlpha = 1;
  }

  /* ---------------- rayos y truenos ---------------- */
  function lanzarRayo(ev, lagMs, conAudio) {
    const R = s.R, w = s.w, top = s.bar + 6, bot = s.h - s.bar - 6;
    const der = ev.lado === 'der';
    const ox = s.cx + Math.cos(ev.ang) * R, oy = Math.min(bot, Math.max(top, s.cy + Math.sin(ev.ang) * R));
    const dirA = ev.ang + (((ev.seed % 1000) / 1000) - 0.5) * 0.7;
    const espacio = Math.max(80, der ? w - ox : ox);
    const largo = Math.max(70, Math.min(R * 1.05, espacio * 1.05) * (0.55 + 0.5 * ev.inten));
    const ex = Math.min(w - 4, Math.max(4, ox + Math.cos(dirA) * largo)), ey = Math.min(bot, Math.max(top, oy + Math.sin(dirA) * largo));
    s.bolts.push({ ev, t0: ev.t, ox, oy, ex, ey, inten: ev.inten, dur: ev.dur, geo: generarRayo(ev.seed, ox, oy, ex, ey) });
    s.rayosLanzados++;
    if (conAudio) tocarTrueno(ev, lagMs);
  }

  // El trueno nace en la misma llamada que el destello: muestra 0 del chasquido = cuadro 0 del rayo.
  function tocarTrueno(ev, lagMs) {
    if (!s.actx || !s.tgain || !s.truenoBuf || s.virtual != null || s.actx.state !== 'running') return false;
    const src = s.actx.createBufferSource(); src.buffer = s.truenoBuf[ev.variante];
    const g = s.actx.createGain(); g.gain.value = 0.8 * ev.inten * (s.fase === 'voz' ? 0.35 : (vozActiva(s.clk) ? HIDEF_VOCES.duckTruenos : 1));
    src.connect(g); g.connect(s.tgain);
    src.start(s.actx.currentTime, Math.max(0, Math.min(0.25, (lagMs + HIDEF_TRUENO.latenciaMs) / 1000)));
    s.truenosSonados++;
    return true;
  }

  function dispararRayos(ms) {
    if (reduced || options.rayos === false) return;
    if (s.rayoUlt >= 0 && ms < s.rayoUlt - 100) s.rayoK = indiceTruenoDesde(ms);
    if (s.rayoUlt < 0) s.rayoK = indiceTruenoDesde(ms - 250);
    s.rayoUlt = ms;
    for (;;) {
      const ev = eventoTrueno(s.rayoK);
      if (ev.t > ms) break;
      const lag = ms - ev.t;
      if (lag <= 250) lanzarRayo(ev, lag, true);
      s.rayoK++;
    }
    if (s.fase === 'voz' && s.env - s.envPrev > 0.15) {
      const k = Math.floor(ms);
      lanzarRayo({ k: -1, t: ms, lado: 'der', inten: 0.45, ang: -0.5 + (k % 7) * 0.12, seed: k + 7, variante: 0, dur: 220 }, 0, false);
    }
  }

  function calcFlash(ms) {
    s.bolts = s.bolts.filter((b) => ms - b.t0 <= b.dur);
    let f = 0;
    for (const b of s.bolts) { const v = ms >= b.t0 ? parpadeoRayo(ms - b.t0, b.dur, b.ev.seed) * b.inten : 0; if (v > f) f = v; }
    s.flash = f;
  }

  const rgba = (c3, a) => 'rgba(' + c3[0] + ',' + c3[1] + ',' + c3[2] + ',' + a + ')';

  function drawRayos(c, ms) {
    if (!s.bolts.length) return;
    const R3 = pal.rayo, k = Math.min(1.5, s.w / 1280);
    c.save();
    c.beginPath(); c.rect(0, s.bar, s.w, s.h - 2 * s.bar); c.clip();
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    if (s.frame && s.flash > 0.02) {
      // iluminación breve de la estructura: la misma imagen, más luz (no se mueve nada)
      const L = s.frame.L; c.globalAlpha = Math.min(0.34, 0.34 * s.flash) * fotoAlpha(ms) * (0.45 + 0.55 * (1 - Math.min(1, s.black)));
      c.drawImage(s.frame.cv, L.dx, L.dy, L.dw, L.dh); c.globalAlpha = 1;
    }
    for (const b of s.bolts) {
      const tr = ms - b.t0; if (tr < 0) continue;
      const br = parpadeoRayo(tr, b.dur, b.ev.seed) * b.inten; if (br < 0.01) continue;
      const p = progresoRayo(tr);
      const gl = c.createRadialGradient(b.ox, b.oy, 0, b.ox, b.oy, s.R * 1.7);
      gl.addColorStop(0, rgba(R3.halo, 0.45 * br)); gl.addColorStop(0.35, rgba(R3.halo, 0.15 * br)); gl.addColorStop(1, rgba(R3.halo, 0));
      c.fillStyle = gl; c.fillRect(0, s.bar, s.w, s.h - 2 * s.bar);
      const capas = [[44, 0.035, R3.halo], [18, 0.08, R3.halo], [8, 0.2, R3.halo], [3.4, 0.5, R3.mid], [1.4, 1, [255, 255, 255]]];
      for (let li = 0; li < capas.length; li++) {
        const [wd, al, col] = capas[li];
        c.strokeStyle = rgba(col, Math.min(1, al * br * 1.1));
        if (li >= 3) { c.shadowColor = rgba(R3.halo, 1); c.shadowBlur = (10 + 22 * br) * k; } else c.shadowBlur = 0;
        for (const Ln of b.geo.lineas) {
          const pts = Ln.pts;
          c.lineWidth = Math.max(0.6, wd * k * (0.7 + 0.3 * b.inten) * Ln.w);
          c.beginPath(); let abierto = false;
          for (let i = 0; i < pts.length; i += 3) {
            if (pts[i + 2] > p) break;
            if (!abierto) { c.moveTo(pts[i], pts[i + 1]); abierto = true; } else c.lineTo(pts[i], pts[i + 1]);
          }
          if (abierto) c.stroke();
        }
      }
      c.shadowBlur = 0;
    }
    c.restore();
  }

  function drawBg(ms) {
    const c = bctx, w = s.w, h = s.h, time = ms * 0.001;
    const foto = !!s.frame;
    calcFlash(ms);
    if (foto) drawFoto(c, ms);
    if (!foto) {
    const g = c.createRadialGradient(s.cx, s.cy * 0.9, s.R * 0.2, s.cx, s.cy, Math.max(w, h) * 0.8);
    g.addColorStop(0, pal.bgCenter); g.addColorStop(0.42, pal.bgMid); g.addColorStop(1, pal.bgEdge);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // haz de luz volumétrico desde arriba
    c.save(); c.globalCompositeOperation = 'lighter';
    const beam = c.createLinearGradient(s.cx, 0, s.cx, s.cy + s.R);
    beam.addColorStop(0, modo === 'libre' ? 'rgba(255,190,90,0.10)' : 'rgba(170,215,255,0.10)'); beam.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = beam; c.beginPath(); c.moveTo(s.cx - s.R * 0.4, 0); c.lineTo(s.cx + s.R * 0.4, 0); c.lineTo(s.cx + s.R * 1.6, s.cy + s.R); c.lineTo(s.cx - s.R * 1.6, s.cy + s.R); c.fill();
    c.restore();
    c.save();
    c.lineCap = 'round';
    for (const cb of s.cables) {
      if (cb.front) continue;
      c.globalAlpha = 0.55; c.strokeStyle = pal.cable; c.lineWidth = cb.w; cablePath(c, cb, time, 0); c.stroke();
    }
    c.globalAlpha = 1;
    for (const cb of s.cables) {
      if (!cb.front) continue;
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = cb.w + 5; cablePath(c, cb, time, 3); c.stroke();
      c.strokeStyle = pal.cable; c.lineWidth = cb.w; cablePath(c, cb, time, 0); c.stroke();
      c.setLineDash([1.5, 5]); c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = cb.w * 0.9; c.stroke(); c.setLineDash([]);
      c.strokeStyle = pal.cableHi; c.lineWidth = Math.max(1, cb.w * 0.22); cablePath(c, cb, time, -cb.w * 0.25); c.stroke();
    }
    // aro metálico (toro): sombra, cuerpo con gradiente, brillo especular y remaches
    const ringR = s.R * 1.12, ringW = s.R * 0.13;
    c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = ringW * 1.6; c.beginPath(); c.arc(s.cx + 4, s.cy + 6, ringR, 0, Math.PI * 2); c.stroke();
    const rg = c.createLinearGradient(s.cx - ringR, s.cy - ringR, s.cx + ringR, s.cy + ringR);
    rg.addColorStop(0, pal.steelHi); rg.addColorStop(0.35, pal.steelLo); rg.addColorStop(0.7, pal.steelLo); rg.addColorStop(1, pal.steelHi);
    c.strokeStyle = rg; c.lineWidth = ringW; c.beginPath(); c.arc(s.cx, s.cy, ringR, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = pal.steelHi; c.lineWidth = 1.5; c.beginPath(); c.arc(s.cx, s.cy, ringR - ringW * 0.32, Math.PI * 1.05, Math.PI * 1.7); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.7)'; c.lineWidth = 2;
    for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2; c.beginPath(); c.moveTo(s.cx + Math.cos(a) * (ringR - ringW * 0.5), s.cy + Math.sin(a) * (ringR - ringW * 0.5)); c.lineTo(s.cx + Math.cos(a) * (ringR + ringW * 0.5), s.cy + Math.sin(a) * (ringR + ringW * 0.5)); c.stroke(); }
    c.restore();
    }
    // chispas: al azar y en los picos de la voz
    if (reduced && !foto && !s.sparks.length) { for (let q = 0; q < 5; q++) spawnSpark(false); s.sparks.forEach((sp) => { sp.fixed = true; sp.life = 0.8; }); }
    c.save(); c.globalCompositeOperation = 'lighter';
    s.sparks = s.sparks.filter((sp) => sp.life > 0.03);
    for (const sp of s.sparks) {
      const fl = c.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, s.R * 0.5);
      fl.addColorStop(0, pal.flash + (0.22 * sp.life) + ')'); fl.addColorStop(1, pal.flash + '0)');
      c.fillStyle = fl; c.fillRect(sp.x - s.R * 0.5, sp.y - s.R * 0.5, s.R, s.R);
      const lines = [sp.pts].concat(sp.branches);
      for (const [wd, al, col] of [[7, 0.12, pal.spark], [2.6, 0.7, pal.spark], [1, 1, pal.sparkCore]]) {
        c.globalAlpha = al * sp.life; c.strokeStyle = col; c.lineWidth = wd;
        for (const L of lines) { c.beginPath(); c.moveTo(L[0], L[1]); for (let k = 2; k < L.length; k += 2) c.lineTo(L[k], L[k + 1]); c.stroke(); }
      }
      if (!sp.fixed) sp.life *= 0.82;
    }
    c.restore();
    // negro detrás del texto verde
    if (s.fase === 'proyecto') {
      const y0 = s.projY - 10, hh = s.projH + 20;
      const bandG = c.createLinearGradient(0, y0, 0, y0 + hh);
      bandG.addColorStop(0, 'rgba(0,0,0,0)'); bandG.addColorStop(0.2, 'rgba(0,0,0,0.9)'); bandG.addColorStop(0.8, 'rgba(0,0,0,0.9)'); bandG.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = bandG; c.fillRect(0, y0, w, hh);
    }
    const blackTarget = (s.fase === 'dispersion' || s.fase === 'frase' || s.fase === 'firma') ? 1 : 0;
    s.black += (blackTarget - s.black) * (reduced ? 1 : 1 - Math.exp(-(s.dt || 16.7) / 450));
    if (s.black > 0.005) { c.fillStyle = 'rgba(0,0,0,' + Math.min(1, s.black * 0.97) + ')'; c.fillRect(0, 0, w, h); }
    drawRayos(c, ms);
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, s.bar); c.fillRect(0, h - s.bar, w, s.bar);
  }

  /* ---------------- partículas ---------------- */
  function drawParticles() {
    const n = s.n;
    const gFrom = Math.min(n, s.greenFrom);
    if (s.glx) {
      const { gl, buf, u } = s.glx;
      const yTop = s.bar, yBot = s.h - s.bar;
      for (let i = 0; i < n; i++) { const y = s.py[i]; s.pos[i * 2] = s.px[i]; s.pos[i * 2 + 1] = y < yTop || y > yBot ? -999 : y; }
      gl.viewport(0, 0, pc.width, pc.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.pos);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.bb);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.g); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.gg);
      const trazo = agentesTrazo(s.fase, !!s.frame);
      if (trazo && buf.ang) {
        const tt = (s.clk || 0) * 0.001, wig = reduced ? 0 : 0.18;
        for (let i = 0; i < gFrom; i++) s.ang[i] = s.fa[i] + wig * Math.sin(tt * 1.7 + s.seed[i] * 3.1);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.ang); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.ang);
      }
      gl.uniform1f(u.trazo, trazo ? 1 : 0);
      gl.uniform2f(u.res, s.w, s.h); gl.uniform1f(u.dpr, s.dpr);
      const cl = clipActivo(s.fase, !!s.frame);
      gl.uniform3f(u.clip, s.cx, s.cy, cl ? s.R * HIDEF_CLIP : 0);
      gl.uniform1f(u.nitido, 0);
      if (gFrom > 0) {
        if (s.pv.additive) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(u.size, trazo ? 6.0 : (s.frame ? 2.1 : (s.pv.additive ? 1.6 : 2.4)));
        const bc = trazo ? s.pv.lit : s.pv.particle; // los trazos-robot brillan claros como en el Deus real
        gl.uniform3f(u.base, bc[0], bc[1], bc[2]);
        gl.uniform3f(u.lit, s.pv.lit[0], s.pv.lit[1], s.pv.lit[2]);
        gl.uniform3f(u.glint, s.pv.glint[0], s.pv.glint[1], s.pv.glint[2]);
        gl.uniform1f(u.alpha, s.pv.alpha);
        gl.uniform1f(u.additive, s.pv.additive ? 1 : 0);
        gl.uniform1f(u.boost, 1 + (s.fase === 'voz' ? s.env * 0.45 : 0));
        gl.drawArrays(gl.POINTS, 0, gFrom);
      }
      if (gFrom < n) {
        gl.uniform3f(u.clip, 0, 0, 0);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniform3f(u.base, V.core[0], V.core[1], V.core[2]);
        gl.uniform3f(u.lit, V.core[0], V.core[1], V.core[2]);
        gl.uniform3f(u.glint, V.glint[0], V.glint[1], V.glint[2]);
        gl.uniform1f(u.additive, 1); gl.uniform1f(u.boost, 1);
        // sin halo difuso: puntos pequeños y nítidos (el halo de 72k partículas empastaba la letra)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.additive, 0);
        gl.uniform1f(u.trazo, 0);
        gl.uniform1f(u.size, tamTexto(s.textoPaso)); gl.uniform1f(u.alpha, 1); gl.uniform1f(u.nitido, 1);
        gl.drawArrays(gl.POINTS, gFrom, n - gFrom);
      }
      return;
    }
    const c = s.ctx2; const W = pc.width, H = pc.height; const k = s.dpr;
    if (!s.img || s.img.width !== W || s.img.height !== H) { s.img = c.createImageData(W, H); s.u32 = new Uint32Array(s.img.data.buffer); }
    s.u32.fill(0);
    const d = s.img.data;
    const cl2 = clipActivo(s.fase, !!s.frame), rClip = s.R * HIDEF_CLIP, tr2 = agentesTrazo(s.fase, !!s.frame);
    for (let i = 0; i < n; i++) {
      const x = (s.px[i] * k) | 0, y = (s.py[i] * k) | 0;
      if (x < 0 || y < 0 || x >= W - 2 || y >= H - 2 || s.py[i] < s.bar || s.py[i] > s.h - s.bar) continue;
      const green = i >= gFrom;
      if (!green && cl2 && Math.hypot(s.px[i] - s.cx, s.py[i] - s.cy) > rClip) continue;
      const base = green ? V.core : s.pv.particle, lit = green ? V.core : s.pv.lit, gl2 = green ? V.glint : s.pv.glint;
      const add = !green && s.pv.additive;
      const gv = Math.min(1, s.gg[i]); const bv = s.bb[i];
      const mixk = add ? 0 : Math.pow(bv, 1.5) * 0.85; const mul = add ? 0.3 + 0.9 * bv : 1;
      const r = Math.min(255, ((base[0] + (lit[0] - base[0]) * mixk) * mul * (1 - gv) + gl2[0] * gv) * 255);
      const gg = Math.min(255, ((base[1] + (lit[1] - base[1]) * mixk) * mul * (1 - gv) + gl2[1] * gv) * 255);
      const bl = Math.min(255, ((base[2] + (lit[2] - base[2]) * mixk) * mul * (1 - gv) + gl2[2] * gv) * 255);
      const sz = green ? Math.max(2, Math.round(tamTexto(s.textoPaso) * k)) : (k > 1.4 || gv > 0.5 ? 2 : 1);
      if (!green && tr2) {
        // trazo de 5 px orientado (agente-robot) también en el fallback 2D
        const ca = Math.cos(s.fa[i]), sa = Math.sin(s.fa[i]);
        for (let q = -2; q <= 2; q++) {
          const xq = (x + ca * q * k) | 0, yq = (y + sa * q * k) | 0; if (xq < 0 || yq < 0 || xq >= W || yq >= H) continue;
          const o = (yq * W + xq) * 4, f = add ? 0.7 * (1 - Math.abs(q) * 0.18) : 1;
          if (add) { d[o] = Math.min(255, d[o] + r * f); d[o + 1] = Math.min(255, d[o + 1] + gg * f); d[o + 2] = Math.min(255, d[o + 2] + bl * f); d[o + 3] = Math.min(255, d[o + 3] + 170); }
          else { d[o] = r; d[o + 1] = gg; d[o + 2] = bl; d[o + 3] = 235; }
        }
        continue;
      }
      for (let yy = 0; yy < sz; yy++) for (let xx = 0; xx < sz; xx++) {
        const o = ((y + yy) * W + x + xx) * 4;
        if (add) { d[o] = Math.min(255, d[o] + r * 0.7); d[o + 1] = Math.min(255, d[o + 1] + gg * 0.7); d[o + 2] = Math.min(255, d[o + 2] + bl * 0.7); d[o + 3] = Math.min(255, d[o + 3] + 170); }
        else { d[o] = r; d[o + 1] = gg; d[o + 2] = bl; d[o + 3] = 235; }
      }
    }
    c.putImageData(s.img, 0, 0);
  }

  function draw() { drawBg(s.clk); drawParticles(); }

  function tick(ms) {
    const dt = s.lastFrame ? Math.max(0, ms - s.lastFrame) : 16.7;
    s.lastFrame = ms;
    s.dt = dt;
    s.clk = ms;
    setFase(faseEn(ms));
    s.envPrev = s.env;
    const e = envolvente(ms);
    s.env += (e - s.env) * (e > s.env ? 0.7 : 0.25);
    const target = aperturaBoca(s.env, s.fase === 'voz');
    s.open += (target - s.open) * (target > s.open ? 0.8 : 0.35);
    if (s.tgain && s.actx && s.virtual == null) {
      const duck = vozActiva(ms) ? HIDEF_VOCES.duckTruenos : 1;
      if (duck !== s.duck) { s.duck = duck; try { s.tgain.gain.setTargetAtTime(duck, s.actx.currentTime, 0.08); } catch (e) { s.tgain.gain.value = duck; } }
    }
    dispararRayos(ms);
    step(ms, dt);
    draw();
  }

  function frame() {
    if (s.destroyed) return;
    tick(reloj());
    s.raf = rafFn(frame);
  }

  function addL(target, ev, fn, capt) { target.addEventListener(ev, fn, capt); s.listeners.push([target, ev, fn, capt]); }
  // la indicación de salida solo aparece abajo y al mover el ratón (nunca arriba)
  let movT = 0;
  addL(wrap, 'pointermove', () => { wrap.classList.add('hidef-mov'); clearTimeout(movT); movT = setTimeout(() => wrap.classList.remove('hidef-mov'), 2500); s.timers.push(movT); });
  addL(wrap.querySelector('[data-hidef-back]'), 'click', () => { stopHidef(); if (options.onBack) options.onBack(); });
  addL(wrap.querySelector('[data-hidef-exit]'), 'click', () => { if (options.onExit) options.onExit('azul'); });
  addL(btnVoz, 'click', () => { startHidef(Object.assign({}, options, { proyecto: s.proyecto })); });
  addL(btnMute, 'click', () => {
    s.muted = !s.muted; guardarSilencio(s.muted);
    if (s.gain) s.gain.gain.value = s.muted ? 0 : 1; else { if (s.audio) s.audio.muted = s.muted; if (s.voces) for (const k in s.voces) s.voces[k].muted = s.muted; }
    btnMute.setAttribute('aria-pressed', s.muted ? 'true' : 'false');
    btnMute.textContent = s.muted ? 'Con sonido' : 'Silencio';
    pintarTag();
  });
  btnMute.setAttribute('aria-pressed', s.muted ? 'true' : 'false');
  btnMute.textContent = s.muted ? 'Con sonido' : 'Silencio';
  addL(wrap.querySelector('#hidef-form'), 'submit', (e) => {
    e.preventDefault();
    const inp = wrap.querySelector('#hidef-input');
    const v = inp ? inp.value : '';
    if (inp) inp.value = '';
    const r = parseHidef(v);
    if (r && r.ok) { startHidef(Object.assign({}, options, { modo: r.modo, defecto: r.defecto, proyecto: s.proyecto })); return; }
    if (/^\s*(deus|deux|volver|salir)\s*$/i.test(v)) { stopHidef(); if (options.onBack) options.onBack(); return; }
    cap.textContent = r && !r.ok ? r.error : 'Use hidef, hidef determinista, hidef libre o deus.';
  });
  if (typeof window !== 'undefined') addL(window, 'resize', () => { if (s.destroyed) return; size(); if (s.fase) { const f = s.fase; s.fase = ''; setFase(f); } });

  size();
  initRenderer();
  setupAudio();
  cargarFotograma();
  if (options.syncUrl !== false && typeof window !== 'undefined') syncHidefUrl(modo, window);

  const api = {
    get state() { return s; },
    get fase() { return s.fase; },
    modo,
    get listo() { return s.fotoPromesa || Promise.resolve(false); },
    setProyecto(p) {
      if (s.destroyed) return;
      s.proyecto = p || null; s.texto = textoProyecto(p);
      if (s.fase === 'proyecto') { s.fase = ''; setFase('proyecto'); }
    },
    /** Reloj virtual (capturas y vídeo): pinta la secuencia en el ms indicado, sin depender del audio. */
    renderAt(ms) {
      if (s.destroyed) return;
      if (s.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(s.raf);
      s.raf = 0;
      if (s.audio) { try { s.audio.pause(); } catch (e) {} }
      if (s.voces) for (const k in s.voces) { try { s.voces[k].pause(); } catch (e) {} }
      s.virtual = ms;
      tick(ms);
    },
    /** Salta a una fase ya compuesta (capturas y pruebas). */
    jump(f) {
      if (HIDEF_FASES.indexOf(f) < 0 || s.destroyed) return;
      const ms = f === 'voz' ? T.voz + 700 : (T[f] || 0) + 4000;
      const target = f === 'firma' ? T.firmaLista + 500 : (f === 'frase' ? T.fraseLista + 500 : ms);
      if (f === 'proyecto' || f === 'voz') { s.virtual = T.rostro; tick(T.rostro); s.forming.t0 = -1e9; }
      api.renderAt(target);
      s.forming.t0 = -1e9; api.renderAt(target + 16);
    },
    stop: stopHidef,
  };
  s.api = api;

  if (reduced || !rafFn) {
    setFase('rostro');
    [['voz', T.voz], ['proyecto', T.proyecto], ['frase', T.frase], ['firma', T.firma]].forEach(([f, ms]) => {
      s.timers.push(setTimeout(() => { s.clk = ms; setFase(f); }, ms));
    });
  } else {
    setFase('enjambre');
    s.raf = rafFn(frame);
  }
  return api;
}

const api = {
  agentesTrazo, anguloAgente, HIDEF_VOCES, elegirVoz, vozActiva, desfaseVoz, partirLineas, muestrearRejilla, tamTexto,
  HIDEF_FRASE, HIDEF_FIRMA, HIDEF_SIN_PROYECTO, HIDEF_TIEMPOS, HIDEF_FASES, HIDEF_PALETAS, HIDEF_AUDIO, HIDEF_VERDE,
  HIDEF_ENVOLVENTE, HIDEF_ENVOLVENTE_FPS, HIDEF_FOTOGRAMA,
  cadenaFotograma, colocarFotograma, fotoAlpha, fotogramaDensidad, fotogramaMuestra,
  HIDEF_CLIP, campoDeriva, limitarAlCirculo, clipActivo, HIDEF_TRUENO, eventoTrueno, planTruenos, indiceTruenoDesde,
  generarRayo, progresoRayo, parpadeoRayo, sintetizarTrueno,
  parseHidef, faseEn, envolventeEn, aperturaBoca, relojSecuencia, elegirAudio, hidefBudget, textoProyecto, wrapTexto,
  samplePoints, faceHeight, faceDensity, faceSample, wantsHidefFromUrl, syncHidefUrl, startHidef, stopHidef, getHidef,
};
export default api;
if (typeof globalThis !== 'undefined') globalThis.Win95DeusHidef = api;
