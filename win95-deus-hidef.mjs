/**
 * Deus Ex Machina · HIDEF (Carlos 28-nov 14:08). Dentro de la visión tras la píldora roja:
 * 20 000–60 000 partículas (WebGL, con respaldo canvas 2D) que forman un rostro monumental
 * y el nombre real del último proyecto de la flota; después la frase de Von Neumann y su firma.
 *
 *   hidef               → determinista (por defecto)
 *   hidef determinista  → azul frío del mundo de las máquinas: aro, cables radiales, chispas cian
 *   hidef libre         → dorado, como lo que ve Neo con los ojos vendados
 *
 * Orden cinematográfico (ms desde el inicio, ver HIDEF_TIEMPOS):
 *   enjambre (agentes-robot como partículas al azar) → rostro → rostro + proyecto
 *   → dispersión → frase (se compone en 4 s y se sostiene 10 s) → en 3 s «John Von Neumann, 1945».
 * prefers-reduced-motion: sin animación; cada fase se muestra fija y se pasa por corte.
 * Escape / píldora azul salen. Homenaje propio: no usa fotogramas ni vídeo de terceros.
 */

export const HIDEF_FRASE = 'Lo que estamos creando es un monstruo cuya inteligencia va a cambiar la historia... suponiendo que aún nos quede historia';
export const HIDEF_FIRMA = 'John Von Neumann, 1945';
export const HIDEF_SIN_PROYECTO = 'SIN DATO DE PROYECTO';

export const HIDEF_TIEMPOS = {
  enjambre: 0,
  rostro: 2600,
  proyecto: 7600,
  dispersion: 13000,
  frase: 14600,
  fraseLista: 18600,
  firma: 28600,
  firmaLista: 31600,
};

export const HIDEF_FASES = ['enjambre', 'rostro', 'proyecto', 'dispersion', 'frase', 'firma'];

export const HIDEF_PALETAS = {
  determinista: {
    nombre: 'determinista',
    bgCenter: '#3a5266', bgMid: '#1b2a38', bgEdge: '#04070b',
    particle: [0.01, 0.018, 0.03], lit: [0.46, 0.6, 0.74], glint: [0.72, 0.92, 1.0],
    ring: 'rgba(4,7,11,0.95)', ringGlow: 'rgba(120,200,255,0.18)',
    cable: 'rgba(3,5,8,0.92)', spark: '#8fe6ff', sparkCore: '#ffffff',
    caption: '#cfeaff', additive: false, alpha: 0.92,
  },
  libre: {
    nombre: 'libre',
    bgCenter: '#2a1804', bgMid: '#0d0702', bgEdge: '#000000',
    particle: [1.0, 0.66, 0.18], glint: [1.0, 0.96, 0.78],
    ring: 'rgba(255,190,80,0.30)', ringGlow: 'rgba(255,170,40,0.20)',
    cable: 'rgba(255,170,50,0.16)', spark: '#ffd27a', sparkCore: '#fff6dc',
    caption: '#ffe2a8', additive: true, alpha: 0.55,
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
  if (ms < T.proyecto) return 'rostro';
  if (ms < T.dispersion) return 'proyecto';
  if (ms < T.frase) return 'dispersion';
  if (ms < T.firma) return 'frase';
  return 'firma';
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
  let g = b > 0.9 ? 0.035 : 0.01;
  const pupil = ((ax - 0.235) * (ax - 0.235)) + ((y - 0.12) * (y - 0.12));
  if (pupil < 0.0009) { g = 0.7; d = 1.1; b = 1; }
  return { d: Math.max(0, Math.min(1.25, d)), b: Math.max(0, Math.min(1, b)), g };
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
    if (f.d > 0 && rnd() * 1.25 < f.d) out.push({ x, y, b: f.b, g: f.g });
  }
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

/* ------------------------------------------------------------------ escena */

const VS = `
attribute vec2 a_pos; attribute float a_b; attribute float a_g;
uniform vec2 u_res; uniform float u_size; uniform float u_dpr;
varying float v_b; varying float v_g;
void main(){
  vec2 c = (a_pos / u_res) * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = u_size * u_dpr * (1.0 + a_g * 1.3);
  v_b = a_b; v_g = a_g;
}`;
const FS = `
precision mediump float;
varying float v_b; varying float v_g;
uniform vec3 u_base; uniform vec3 u_glint; uniform vec3 u_lit; uniform float u_alpha; uniform float u_additive;
void main(){
  vec2 p = gl_PointCoord - 0.5; float r = dot(p,p);
  if (r > 0.25) discard;
  float soft = smoothstep(0.25, 0.0, r);
  vec3 lit = u_additive > 0.5 ? u_base * (0.25 + 0.95 * v_b) : mix(u_base, u_lit, pow(v_b, 1.6) * 0.8);
  vec3 col = mix(lit, u_glint, v_g);
  float a = u_alpha * soft * (u_additive > 0.5 ? (0.3 + 0.7 * v_b) : 1.0);
  a = max(a, v_g * soft);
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
      a: { pos: loc('a_pos'), b: loc('a_b'), g: loc('a_g') },
      u: { res: uni('u_res'), size: uni('u_size'), dpr: uni('u_dpr'), base: uni('u_base'), glint: uni('u_glint'), lit: uni('u_lit'), alpha: uni('u_alpha'), additive: uni('u_additive') },
      buf: { pos: gl.createBuffer(), b: gl.createBuffer(), g: gl.createBuffer() },
    };
  } catch (e) { return null; }
}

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
  try {
    if (s.glx) { const ext = s.glx.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
  } catch (e) {}
  if (s.wrap && s.wrap.parentNode) s.wrap.parentNode.removeChild(s.wrap);
  if (s.options && typeof s.options.onStop === 'function') { try { s.options.onStop(); } catch (e) {} }
  if (s.options && s.options.syncUrl !== false && typeof window !== 'undefined') syncHidefUrl(null, window);
}

/**
 * Arranca HIDEF dentro de `host` (normalmente #deus-root).
 * opts: { modo, proyecto (salida de ultimoProyecto), reducedMotion, onExit, onBack, document, syncUrl }
 */
export function startHidef(opts) {
  stopHidef();
  const options = opts || {};
  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) return null;
  const modo = options.modo === 'libre' ? 'libre' : 'determinista';
  const pal = HIDEF_PALETAS[modo];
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
    '  <button type="button" class="deus-btn" data-hidef-back>Volver a Deus</button>',
    '  <button type="button" class="deus-btn deus-btn-azul" data-hidef-exit>Píldora azul</button>',
    '</form>',
  ].join('');
  host.appendChild(wrap);
  const bg = wrap.querySelector('.hidef-bg');
  const pc = wrap.querySelector('.hidef-gl');
  const cap = wrap.querySelector('#hidef-cap');
  const tag = wrap.querySelector('#hidef-tag');
  const bctx = bg.getContext('2d');

  const s = {
    wrap, options, modo, pal, reduced, destroyed: false, raf: 0, timers: [], listeners: [],
    w: 0, h: 0, dpr: 1, n: 0, t0: 0, fase: '', faseT: 0,
    px: null, py: null, sx: null, sy: null, tx: null, ty: null, del: null, seed: null, bb: null, gg: null,
    glx: null, ctx2: null, img: null, proyecto: options.proyecto || null, texto: textoProyecto(options.proyecto),
    face: null, sparks: [], cables: [], forming: { t0: 0, dur: 1, swirl: 0 }, swarm: true, renderer: '',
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
    const textH = Math.min(usable * 0.16, 84);
    s.R = Math.min(s.w * 0.25, (usable - textH - 24) / 2.5);
    s.cx = s.w / 2; s.cy = s.bar + 10 + s.R * 1.22;
    s.projY = s.cy + s.R * 1.26 + 4;
    s.projH = Math.max(28, Math.min(textH, s.bar + usable - s.projY - 8));
    makeCables();
  }

  function makeCables() {
    const n = 54;
    s.cables = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (i % 3) * 0.03;
      s.cables.push({ a, len: 1.6 + ((i * 37) % 23) / 10, w: 2 + ((i * 13) % 7), ph: i * 1.7, bend: ((i * 29) % 11 - 5) / 18 });
    }
  }

  function initRenderer() {
    if (!reduced) s.glx = makeGL(pc);
    if (s.glx) s.renderer = 'WebGL';
    else { s.ctx2 = pc.getContext('2d'); s.renderer = 'canvas 2D'; }
    s.n = hidefBudget(s.w, s.h, s.dpr, { webgl: !!s.glx, reduced });
    const n = s.n;
    s.px = new Float32Array(n); s.py = new Float32Array(n);
    s.sx = new Float32Array(n); s.sy = new Float32Array(n);
    s.tx = new Float32Array(n); s.ty = new Float32Array(n);
    s.del = new Float32Array(n); s.seed = new Float32Array(n);
    s.bb = new Float32Array(n); s.gg = new Float32Array(n);
    s.pos = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      s.px[i] = Math.random() * s.w; s.py[i] = s.bar + Math.random() * (s.h - 2 * s.bar);
      s.seed[i] = Math.random() * 1000; s.bb[i] = 0.4 + Math.random() * 0.5; s.gg[i] = Math.random() < 0.025 ? 0.9 : 0;
    }
    s.face = faceSample(Math.floor(n * 0.74));
    if (s.glx) {
      const { gl, buf, a } = s.glx;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferData(gl.ARRAY_BUFFER, s.pos.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a.pos); gl.vertexAttribPointer(a.pos, 2, gl.FLOAT, false, 0, 0);
      uploadAttrs();
    }
    tag.textContent = 'HIDEF · ' + modo + (options.defecto ? ' (por defecto)' : '') + ' · ' + n.toLocaleString('es-ES') + ' partículas · ' + s.renderer;
  }

  function uploadAttrs() {
    if (!s.glx) return;
    const { gl, buf, a } = s.glx;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.b); gl.bufferData(gl.ARRAY_BUFFER, s.bb, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(a.b); gl.vertexAttribPointer(a.b, 1, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.g); gl.bufferData(gl.ARRAY_BUFFER, s.gg, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(a.g); gl.vertexAttribPointer(a.g, 1, gl.FLOAT, false, 0, 0);
  }

  function textPoints(text, box) {
    const c = doc.createElement('canvas');
    const W = Math.max(1, Math.round(box.w)), H = Math.max(1, Math.round(box.h));
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const font = (f) => '800 ' + f + 'px "Segoe UI","Helvetica Neue",Arial,sans-serif';
    const want = (box.particles || s.n) * 1.6;
    let fsMax = box.fontMax;
    let pts = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      let fs = fsMax; let lines;
      for (; fs > 12; fs -= 2) {
        x.font = font(fs);
        lines = wrapTexto(text, W * 0.96, (t) => x.measureText(t).width);
        if (lines.length * fs * 1.18 <= H && lines.length <= (box.maxLines || 9)) break;
      }
      x.clearRect(0, 0, W, H);
      x.font = font(fs);
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lh = fs * 1.18; const top = H / 2 - ((lines.length - 1) * lh) / 2;
      lines.forEach((ln, i) => x.fillText(ln, W / 2, top + i * lh));
      let data;
      try { data = x.getImageData(0, 0, W, H).data; } catch (e) { return [box.x + W / 2, box.y + H / 2]; }
      pts = samplePoints(data, W, H, 1, 110);
      const cover = pts.length / 2;
      if (cover <= want || fs <= 20) break;
      fsMax = Math.max(20, Math.floor(fs * Math.sqrt(want / cover)));
    }
    for (let i = 0; i < pts.length; i += 2) { pts[i] += box.x; pts[i + 1] += box.y; }
    return pts.length ? pts : [box.x + W / 2, box.y + H / 2];
  }

  function shuffle(n) {
    const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function begin(dur, swirl) {
    for (let i = 0; i < s.n; i++) { s.sx[i] = s.px[i]; s.sy[i] = s.py[i]; s.del[i] = Math.random() * 0.35; }
    s.forming = { t0: now(), dur, swirl };
    s.swarm = false;
  }

  function assignText(pts, from, to, b, glintP) {
    const k = pts.length / 2;
    const count = to - from;
    const order = shuffle(count);
    for (let j = 0; j < count; j++) {
      const i = from + order[j];
      const p = (Math.floor(((j + Math.random()) * k) / count) % k) * 2;
      s.tx[i] = pts[p] + (Math.random() - 0.5) * 1.1;
      s.ty[i] = pts[p + 1] + (Math.random() - 0.5) * 1.1;
      s.bb[i] = b + Math.random() * 0.2; s.gg[i] = Math.random() < glintP ? 0.9 : 0;
    }
  }

  const textB = pal.additive ? 0.85 : 0.04;

  function setFase(f) {
    if (s.destroyed || s.fase === f) return;
    s.fase = f; s.faseT = now();
    const n = s.n; const faceN = s.face.length;
    if (f === 'enjambre' || f === 'dispersion') {
      s.swarm = true;
      for (let i = 0; i < n; i++) s.gg[i] = Math.random() < 0.025 ? 0.9 : 0;
      cap.textContent = f === 'enjambre'
        ? 'Los agentes-robot se mueven sin orden…'
        : 'El rostro se deshace. Los agentes vuelven al enjambre…';
    } else if (f === 'rostro') {
      for (let i = 0; i < n; i++) {
        if (i < faceN) {
          const q = s.face[i];
          s.tx[i] = s.cx + q.x * s.R; s.ty[i] = s.cy - q.y * s.R;
          s.bb[i] = q.b; s.gg[i] = Math.random() < q.g ? 0.95 : 0;
        } else {
          const a = Math.random() * Math.PI * 2; const r = s.R * (1.04 + Math.random() * 0.3);
          s.tx[i] = s.cx + Math.cos(a) * r; s.ty[i] = Math.max(s.bar + 3, Math.min(s.h - s.bar - 3, s.cy + Math.sin(a) * r * 0.98));
          s.bb[i] = 0.3; s.gg[i] = Math.random() < 0.05 ? 0.9 : 0;
        }
      }
      begin(2400, 1);
      cap.textContent = 'Deus Ex Machina.';
    } else if (f === 'proyecto') {
      const pts = textPoints(s.texto.particulas, { x: s.w * 0.08, y: s.projY, w: s.w * 0.84, h: s.projH, fontMax: Math.round(s.projH * 0.9), maxLines: 1, particles: n - faceN });
      for (let i = 0; i < faceN; i++) { s.sx[i] = s.px[i]; s.sy[i] = s.py[i]; }
      assignText(pts, faceN, n, textB, 0.05);
      for (let i = faceN; i < n; i++) { s.sx[i] = s.px[i]; s.sy[i] = s.py[i]; s.del[i] = Math.random() * 0.3; }
      s.forming = { t0: now(), dur: 2200, swirl: 0.6, from: faceN };
      s.swarm = false;
      cap.textContent = s.texto.leyenda;
    } else if (f === 'frase') {
      const pts = textPoints(HIDEF_FRASE, { x: s.w * 0.05, y: s.bar + 10, w: s.w * 0.9, h: s.h - 2 * s.bar - 20, fontMax: Math.round(Math.min(s.w / 14, s.h / 7.5)), maxLines: 4 });
      assignText(pts, 0, n, textB, 0.03);
      begin(HIDEF_TIEMPOS.fraseLista - HIDEF_TIEMPOS.frase, 1.2);
      cap.textContent = '';
    } else if (f === 'firma') {
      const pts = textPoints(HIDEF_FIRMA, { x: s.w * 0.06, y: s.h * 0.32, w: s.w * 0.88, h: s.h * 0.36, fontMax: Math.round(Math.min(s.w / 9, s.h / 4.5)), maxLines: 2 });
      assignText(pts, 0, n, textB, 0.05);
      begin(HIDEF_TIEMPOS.firmaLista - HIDEF_TIEMPOS.firma, 1.4);
      cap.textContent = HIDEF_FIRMA + '. Escape o píldora azul para volver a Win95.';
    }
    wrap.setAttribute('data-fase', f);
    uploadAttrs();
    if (reduced) { settle(); draw(now()); }
  }

  function settle() {
    if (s.swarm) return;
    for (let i = 0; i < s.n; i++) { s.px[i] = s.tx[i]; s.py[i] = s.ty[i]; }
  }

  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function step(t) {
    const n = s.n; const time = t * 0.001;
    if (s.swarm) {
      const top = s.bar + 4, bot = s.h - s.bar - 4;
      for (let i = 0; i < n; i++) {
        const sd = s.seed[i];
        const a = Math.sin(s.px[i] * 0.006 + time * 0.7 + sd) * 2.2 + Math.cos(s.py[i] * 0.007 - time * 0.5 + sd * 0.3) * 2.2;
        const sp = 0.9 + (sd % 1) * 1.6;
        s.px[i] += Math.cos(a) * sp; s.py[i] += Math.sin(a) * sp;
        if (s.px[i] < 0) s.px[i] += s.w; else if (s.px[i] > s.w) s.px[i] -= s.w;
        if (s.py[i] < top) s.py[i] = bot; else if (s.py[i] > bot) s.py[i] = top;
      }
      return;
    }
    const F = s.forming; const from = F.from || 0;
    const el = (t - F.t0) / F.dur;
    for (let i = 0; i < n; i++) {
      const sd = s.seed[i];
      if (i < from) {
        // rostro ya formado: respira y brilla
        const br = Math.sin(time * 0.9 + sd) * 0.6;
        s.px[i] = s.tx[i] + br * 0.5 + Math.sin(time * 2.1 + sd * 3) * 0.35;
        s.py[i] = s.ty[i] + Math.cos(time * 1.7 + sd) * 0.35;
        continue;
      }
      let k = (el - s.del[i]) / (1 - 0.35);
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const e = ease(k);
      const sw = (1 - e) * F.swirl * 60 * Math.sin(k * Math.PI);
      const ang = sd + time * 1.3;
      s.px[i] = s.sx[i] + (s.tx[i] - s.sx[i]) * e + Math.cos(ang) * sw;
      s.py[i] = s.sy[i] + (s.ty[i] - s.sy[i]) * e + Math.sin(ang) * sw;
      if (k >= 1) { s.px[i] += Math.sin(time * 2 + sd * 5) * 0.3; s.py[i] += Math.cos(time * 1.6 + sd * 2) * 0.3; }
    }
  }

  function drawBg(t) {
    const c = bctx, w = s.w, h = s.h, time = t * 0.001;
    const g = c.createRadialGradient(s.cx, s.cy, s.R * 0.2, s.cx, s.cy, Math.max(w, h) * 0.75);
    g.addColorStop(0, pal.bgCenter); g.addColorStop(0.45, pal.bgMid); g.addColorStop(1, pal.bgEdge);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const textual = s.fase === 'frase' || s.fase === 'firma' || s.fase === 'dispersion';
    const vis = textual ? 0.14 : 1;
    c.save();
    c.globalAlpha = vis;
    c.lineCap = 'round';
    for (const cb of s.cables) {
      const sway = reduced ? 0 : Math.sin(time * 0.6 + cb.ph) * 0.05;
      const a = cb.a + sway;
      const r0 = s.R * 1.04, r1 = s.R * cb.len * 1.7;
      const x0 = s.cx + Math.cos(a) * r0, y0 = s.cy + Math.sin(a) * r0;
      const x1 = s.cx + Math.cos(a + cb.bend) * r1, y1 = s.cy + Math.sin(a + cb.bend) * r1;
      const mx = s.cx + Math.cos(a + cb.bend * 0.4) * (r0 + r1) * 0.5, my = s.cy + Math.sin(a + cb.bend * 0.4) * (r0 + r1) * 0.5;
      c.strokeStyle = pal.cable; c.lineWidth = cb.w;
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
    }
    c.strokeStyle = pal.ringGlow; c.lineWidth = s.R * 0.16;
    c.beginPath(); c.arc(s.cx, s.cy, s.R * 1.1, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = pal.ring; c.lineWidth = s.R * 0.09;
    c.beginPath(); c.arc(s.cx, s.cy, s.R * 1.1, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.arc(s.cx, s.cy, s.R * 1.2, 0, Math.PI * 2); c.stroke();
    c.restore();
    // chispas eléctricas
    if (!reduced && Math.random() < (modo === 'determinista' ? 0.5 : 0.3)) {
      const a = Math.random() * Math.PI * 2; const r = s.R * (1.05 + Math.random() * 1.4);
      const pts = []; let x = s.cx + Math.cos(a) * r, y = s.cy + Math.sin(a) * r;
      const segs = 5 + Math.floor(Math.random() * 6);
      for (let k = 0; k < segs; k++) { pts.push(x, y); x += (Math.random() - 0.5) * 34; y += (Math.random() - 0.5) * 34; }
      s.sparks.push({ pts, life: 1 });
    }
    if (reduced && !s.sparks.length) {
      for (let q = 0; q < 6; q++) {
        const a = q * 1.05 + 0.4; let x = s.cx + Math.cos(a) * s.R * 1.5, y = s.cy + Math.sin(a) * s.R * 1.3; const pts = [];
        for (let k = 0; k < 7; k++) { pts.push(x, y); x += Math.sin(k * 2.3 + q) * 18; y += Math.cos(k * 1.7 + q) * 18; }
        s.sparks.push({ pts, life: 0.8, fixed: true });
      }
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    s.sparks = s.sparks.filter((sp) => sp.life > 0.02);
    for (const sp of s.sparks) {
      c.globalAlpha = sp.life * vis;
      c.strokeStyle = pal.spark; c.lineWidth = 3.2;
      c.beginPath(); c.moveTo(sp.pts[0], sp.pts[1]); for (let k = 2; k < sp.pts.length; k += 2) c.lineTo(sp.pts[k], sp.pts[k + 1]); c.stroke();
      c.strokeStyle = pal.sparkCore; c.lineWidth = 1;
      c.stroke();
      for (let k = 0; k < sp.pts.length; k += 6) { c.fillStyle = pal.sparkCore; c.fillRect(sp.pts[k] - 1.5, sp.pts[k + 1] - 1.5, 3, 3); }
      if (!sp.fixed) sp.life *= 0.86;
    }
    c.restore();
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, s.bar); c.fillRect(0, h - s.bar, w, s.bar);
  }

  function drawParticles() {
    const n = s.n;
    if (s.glx) {
      const { gl, buf, u } = s.glx;
      for (let i = 0; i < n; i++) { s.pos[i * 2] = s.px[i]; s.pos[i * 2 + 1] = s.py[i]; }
      gl.viewport(0, 0, pc.width, pc.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      if (pal.additive) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(u.res, s.w, s.h);
      const textual = s.fase === 'frase' || s.fase === 'firma';
      gl.uniform1f(u.size, (pal.additive ? 1.5 : 1.9) * (textual ? 1.25 : 1));
      gl.uniform1f(u.dpr, s.dpr);
      gl.uniform3f(u.base, pal.particle[0], pal.particle[1], pal.particle[2]);
      gl.uniform3f(u.glint, pal.glint[0], pal.glint[1], pal.glint[2]);
      const L = pal.lit || pal.particle; gl.uniform3f(u.lit, L[0], L[1], L[2]);
      gl.uniform1f(u.alpha, pal.alpha);
      gl.uniform1f(u.additive, pal.additive ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.pos);
      gl.drawArrays(gl.POINTS, 0, n);
      return;
    }
    const c = s.ctx2; const W = pc.width, H = pc.height; const k = s.dpr;
    if (!s.img || s.img.width !== W || s.img.height !== H) { s.img = c.createImageData(W, H); s.u32 = new Uint32Array(s.img.data.buffer); }
    const u32 = s.u32; u32.fill(0);
    const d = s.img.data;
    const base = pal.particle, gl2 = pal.glint;
    for (let i = 0; i < n; i++) {
      const x = (s.px[i] * k) | 0, y = (s.py[i] * k) | 0;
      if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue;
      const g = s.gg[i] > 0.5; const bv = s.bb[i];
      const lit = pal.lit || base; const mixk = pal.additive ? 0 : Math.pow(bv, 1.6) * 0.8; const mul = pal.additive ? 0.25 + 0.95 * bv : 1;
      const r = Math.min(255, (g ? gl2[0] : (base[0] + (lit[0] - base[0]) * mixk) * mul) * 255);
      const gg = Math.min(255, (g ? gl2[1] : (base[1] + (lit[1] - base[1]) * mixk) * mul) * 255);
      const bl = Math.min(255, (g ? gl2[2] : (base[2] + (lit[2] - base[2]) * mixk) * mul) * 255);
      const sz = k > 1.4 || g ? 2 : 1;
      for (let yy = 0; yy < sz; yy++) for (let xx = 0; xx < sz; xx++) {
        const o = ((y + yy) * W + x + xx) * 4;
        if (pal.additive) { d[o] = Math.min(255, d[o] + r * 0.6); d[o + 1] = Math.min(255, d[o + 1] + gg * 0.6); d[o + 2] = Math.min(255, d[o + 2] + bl * 0.6); d[o + 3] = Math.min(255, d[o + 3] + 150); }
        else { d[o] = r; d[o + 1] = gg; d[o + 2] = bl; d[o + 3] = 235; }
      }
    }
    c.putImageData(s.img, 0, 0);
  }

  function draw(t) {
    drawBg(t);
    drawParticles();
  }

  function frame(t) {
    if (s.destroyed) return;
    const el = t - s.t0;
    setFase(faseEn(el));
    step(t);
    draw(t);
    s.raf = rafFn(frame);
  }

  function addL(target, ev, fn, capt) { target.addEventListener(ev, fn, capt); s.listeners.push([target, ev, fn, capt]); }
  addL(wrap.querySelector('[data-hidef-back]'), 'click', () => { stopHidef(); if (options.onBack) options.onBack(); });
  addL(wrap.querySelector('[data-hidef-exit]'), 'click', () => { if (options.onExit) options.onExit('azul'); });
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
  if (options.syncUrl !== false && typeof window !== 'undefined') syncHidefUrl(modo, window);

  const api = {
    get state() { return s; },
    get fase() { return s.fase; },
    modo,
    setProyecto(p) {
      if (s.destroyed) return;
      s.proyecto = p || null; s.texto = textoProyecto(p);
      if (s.fase === 'proyecto') { s.fase = ''; setFase('proyecto'); }
    },
    /** Salta a una fase ya compuesta (capturas y pruebas). */
    jump(f) {
      if (HIDEF_FASES.indexOf(f) < 0 || s.destroyed) return;
      if (f === 'proyecto' && s.fase !== 'rostro') { setFase('rostro'); settle(); }
      s.t0 = now() - HIDEF_TIEMPOS[f];
      s.fase = '';
      setFase(f);
      if (!reduced && !s.swarm) { s.forming.t0 = now() - s.forming.dur * 3; settle(); }
    },
    stop: stopHidef,
  };
  s.api = api;

  if (reduced || !rafFn) {
    const T = HIDEF_TIEMPOS;
    setFase('rostro');
    [['proyecto', T.proyecto], ['frase', T.frase], ['firma', T.firma]].forEach(([f, ms]) => {
      s.timers.push(setTimeout(() => setFase(f), ms));
    });
    cap.textContent = cap.textContent || 'Deus Ex Machina.';
  } else {
    s.t0 = now();
    setFase('enjambre');
    s.raf = rafFn(frame);
  }
  return api;
}

const api = {
  HIDEF_FRASE, HIDEF_FIRMA, HIDEF_SIN_PROYECTO, HIDEF_TIEMPOS, HIDEF_FASES, HIDEF_PALETAS,
  parseHidef, faseEn, hidefBudget, textoProyecto, wrapTexto, samplePoints, faceDensity, faceSample,
  wantsHidefFromUrl, syncHidefUrl, startHidef, stopHidef, getHidef,
};
export default api;
if (typeof globalThis !== 'undefined') globalThis.Win95DeusHidef = api;
