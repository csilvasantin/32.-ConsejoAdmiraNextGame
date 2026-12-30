// AdmiraLabios · movimiento labial de los consejeros en admira.live (Carlos, 17-12-2026 · pt1350u: «tenemos que utilizar la
// misma solución para admira.live, la home y cualquier referencia de comunicación con los consejeros»).
// Mismo motor que la presentación de PortAventuraNeXT (portaventura-next PR #157, dist/dmz/presentacion/labios.js): 6 visemas
// ilustrados (rest/MBP, FV, S/T/L, E/I, A/AA, O/U) sincronizados por sílaba con el texto, bajada real de mandíbula y barba
// recortadas del propio arte con máscara suave, cavidad con la paleta de la ilustración, parpadeo natural con el color del
// párpado muestreado y micro-movimiento de cabeza; con prefers-reduced-motion no hay balanceo ni parpadeo.
// Aquí los consejeros no son retratos sueltos: viven en las salas de la home (council-leyendas.jpg 1360×768 y
// council-coetaneos.jpg 1280×720) y en sus recortes (assets/consejo-vacio/*.webp). Cada cara está calibrada a mano en píxeles
// del arte de la sala (boca, comisuras, mandíbula/barba, mentón y ojos); el motor recorta un cuadrado alrededor de la cara,
// lo trabaja como un retrato de 256 px a 2× y lo devuelve encima del arte con borde difuminado (sin costuras).
// Uso: ADMIRA_LABIOS.attach(img|elemento, 'Steve Jobs', {container}) → {talk(texto,{lang,duration}), say(visema), stop(), destroy()}.
//      Bus: window 'admira:labios' {accion:'habla'|'palabra'|'calla', persona, texto, duracionMs, lang, charIndex}
//      (lo emite consejeros-voces.js en cada locución, con audio del servidor o speechSynthesis).
(() => {
  'use strict';
  const S = 2, N = 256 * S;
  // Salas (px del arte original). Los recortes de consejo-vacio son trozos exactos de estas salas (meta.json).
  const SCENES = {
    leyendas: {w: 1360, h: 768, re: /council-leyendas(?:-sin-carlos)?\.(?:jpe?g|png|webp)(?:[?#]|$)/i},
    coetaneos: {w: 1280, h: 720, re: /council-coetaneos(?:-placas|-cabecera)?\.(?:jpe?g|png|webp)(?:[?#]|$)/i}
  };
  const CUTOUTS = {
    'Steve Jobs': {gen: 'leyendas', file: 'leyendas-steve-jobs', x: 8, y: 300, w: 250, h: 373},
    'Steve Wozniak': {gen: 'leyendas', file: 'leyendas-steve-wozniak', x: 220, y: 232, w: 168, h: 320},
    'Warren Buffett': {gen: 'leyendas', file: 'leyendas-warren-buffett', x: 355, y: 198, w: 167, h: 298},
    'Walt Disney': {gen: 'leyendas', file: 'leyendas-walt-disney', x: 985, y: 234, w: 194, h: 351},
    'Dieter Rams': {gen: 'leyendas', file: 'leyendas-dieter-rams', x: 892, y: 199, w: 155, h: 295},
    'George Lucas': {gen: 'leyendas', file: 'leyendas-george-lucas', x: 1060, y: 312, w: 300, h: 369},
    'Carlos Silva': {gen: 'leyendas', file: 'leyendas-carlos', x: 598, y: 185, w: 197, h: 234},
    'Elon Musk': {gen: 'coetaneos', file: 'coetaneos-elon-musk', x: 14, y: 324, w: 322, h: 368},
    'Jensen Huang': {gen: 'coetaneos', file: 'coetaneos-jensen-huang', x: 218, y: 319, w: 171, h: 261},
    'Mira Murati': {gen: 'coetaneos', file: 'coetaneos-mira-murati', x: 384, y: 266, w: 167, h: 211},
    'John Lasseter': {gen: 'coetaneos', file: 'coetaneos-john-lasseter', x: 791, y: 312, w: 304, h: 284},
    'Jony Ive': {gen: 'coetaneos', file: 'coetaneos-jony-ive', x: 734, y: 214, w: 218, h: 350},
    'Ryan Reynolds': {gen: 'coetaneos', file: 'coetaneos-ryan-reynolds', x: 1076, y: 334, w: 196, h: 358}
  };
  // Landmarks medidos a 6× sobre el arte de cada sala (px de la sala): m = centro de la boca [x, y de la línea entre labios o
  // borde inferior de los dientes superiores]; hw = media anchura de boca; smile = cuánto suben las comisuras; lip = grosor del
  // labio inferior; chin = mentón (o final de barba); jw = media anchura de mandíbula/barba; drop = bajada máxima en «A»;
  // teeth = pinta dientes (false si el arte ya los enseña); eyes = [x, y, rx, ry] (Ryan guiña: solo el ojo abierto);
  // skin = punto de piel para el párpado; rot = giro de la línea de la boca (rad).
  const SCENE_FACES = {
    leyendas: {
      'Steve Jobs':     {m: [158, 401], hw: 12, smile: 1, lip: 3, chin: 424, jw: 24, drop: 5.6, teeth: true,  rot: 0, skin: [150, 340], eyes: [[146, 366, 4, 2], [174, 366, 3.5, 2]]},
      'Steve Wozniak':  {m: [305, 334], hw: 11, smile: 2, lip: 4, chin: 364, jw: 28, drop: 6,   teeth: false, rot: 0, skin: [300, 285], eyes: [[292, 302, 4.5, 2], [323, 302, 4.5, 2.2]]},
      'Warren Buffett': {m: [455, 294], hw: 13, smile: 3, lip: 3, chin: 309, jw: 24, drop: 4.4, teeth: false, rot: 0, skin: [450, 235], eyes: [[443, 265, 4.5, 2.2], [472, 265, 4.5, 2.2]]},
      'Dieter Rams':    {m: [946, 285], hw: 12, smile: 1, lip: 3, chin: 302, jw: 22, drop: 4.2, teeth: true,  rot: 0, skin: [945, 235], eyes: [[931, 260, 3.5, 1.8], [955, 260, 4, 1.8]]},
      'Walt Disney':    {m: [1075, 342], hw: 13, smile: 2, lip: 4, chin: 363, jw: 26, drop: 5, teeth: false, rot: 0, skin: [1070, 280], eyes: [[1052, 308, 5, 2.2], [1082, 308, 5, 2.2]]},
      // Carlos Silva (CXO, el Arquitecto) preside la mesa de Leyendas; medido sobre council-leyendas.jpg (30-dic-2026).
      'Carlos Silva':   {m: [682, 278], hw: 15, smile: 3, lip: 3, chin: 303, jw: 28, drop: 4, teeth: true, rot: 0, skin: [681, 236], eyes: [[656, 249, 6, 2.4], [700, 249, 6, 2.4]]},
      'George Lucas':   {m: [1226, 413], hw: 13, smile: 1, lip: 3, chin: 437, jw: 28, drop: 5.6, teeth: true,  rot: 0, skin: [1240, 360], eyes: [[1216, 383, 4, 2], [1241, 383, 4.5, 2]]}
    },
    coetaneos: {
      'Elon Musk':      {m: [170, 440], hw: 19, smile: 5, wk: .45, lip: 4, chin: 463, jw: 32, drop: 6, teeth: false, rot: 0, skin: [165, 375], eyes: [[157, 401, 6, 2.4], [189, 401, 5.5, 2.4]]},
      'Jensen Huang':   {m: [345, 398], hw: 12, smile: 2, lip: 3, chin: 418, jw: 26, drop: 5, teeth: true, rot: 0, skin: [330, 345], eyes: [[328, 370, 4.5, 2.2], [355, 371, 4.5, 2.2]]},
      'Mira Murati':    {m: [478, 336], hw: 12, smile: 1, lip: 3.5, chin: 352, jw: 20, drop: 4.4, teeth: true, rot: 0, skin: [475, 295], eyes: [[466, 312, 4.5, 2], [488, 311, 4.5, 2]]},
      'Jony Ive':       {m: [868, 363], hw: 9,  smile: 1, lip: 3, chin: 380, jw: 21, drop: 4.4, teeth: true, rot: 0, skin: [865, 320], eyes: [[855, 340, 3.5, 1.8], [876, 340, 3.5, 1.8]]},
      'John Lasseter':  {m: [977, 406], hw: 16, smile: 5, wk: .45, lip: 4, chin: 428, jw: 32, drop: 5.6, teeth: false, rot: 0, skin: [975, 345], eyes: [[960, 376, 7.5, 5.5], [989, 377, 7.5, 5.5]]},
      'Carlos Silva':   {m: [658, 317], hw: 11, smile: 2, lip: 3, chin: 341, jw: 24, drop: 4, teeth: true, rot: 0, skin: [657, 303], eyes: [[641, 296, 5, 2.2], [673, 296, 5, 2.2]]},
      'Ryan Reynolds':  {m: [1132, 444], hw: 13, smile: 4, lip: 3, chin: 467, jw: 28, drop: 5.6, teeth: false, rot: -.08, skin: [1130, 390], eyes: [[1117, 403, 4.5, 2]]}
    }
  };
  // Celdas de boca redibujadas (Carlos, 17-12-2026 · pt1351u «redibujarlos y repintarlos para cada sílaba», como en los
  // dibujos animados: tabla de Preston Blair / Hanna-Barbera, formas A–F de Rhubarb, sprites de LucasArts). Por consejero,
  // assets/labios-cels/<slug>.webp es una tira de 6 celdas de 160×160 con alfa (boca + mandíbula + mentón redibujados sobre
  // su propio retrato, sin rastro de la boca original): M/B/P, F/V, S/T/L, E/I, A/AA, O/U. [slug, x, y, lado] = el cuadrado
  // de la sala que cubre cada tira.
  const CELS = {
    'Steve Jobs': ['jobs', 80, 318, 157],
    'Steve Wozniak': ['wozniak', 222, 252, 167],
    'Warren Buffett': ['buffett', 396, 230, 119],
    'Dieter Rams': ['rams', 890, 226, 113],
    'Walt Disney': ['disney', 1001, 264, 148],
    'George Lucas': ['lucas', 1153, 339, 146],
    'Carlos Silva': ['carlos', 601.5, 197, 159],
    'Elon Musk': ['elon', 86, 350, 167],
    'Jensen Huang': ['jensen', 280, 331, 130],
    'Mira Murati': ['mira', 422, 278, 111],
    'Jony Ive': ['jony', 814, 308, 108],
    'John Lasseter': ['lasseter', 907, 334, 140],
    'Ryan Reynolds': ['reynolds', 1046, 350, 173]
  };
  const CELS_ESCENA = { coetaneos: { 'Carlos Silva': ['carlos-cabecera', 597, 259.5, 122] } };
  const CEL_PX = 160, CEL_IDX = {MBP: 0, FV: 1, S: 2, SH: 2, E: 3, I: 3, A: 4, O: 5, U: 5};
  const CEL_FPS = 12, CEL_STEP = 1000 / CEL_FPS, CEL_HOLD_MBP = 125;
  const CEL_BASE = (() => { try { const c = document.currentScript; if (c && c.src) return new URL('labios-cels/', c.src).href; } catch (e) {} return '/assets/labios-cels/'; })();
  // Retratos del salvapantallas de leyendas de Win95 (Carlos, 18-12-2026 · pt1354u): assets/protector-leyendas/*.png 256×256,
  // con su propia tira de celdas assets/labios-cels/protector-<id>.webp alineada 1:1 al retrato entero (box = [0, 0, 256]).
  const PROTECTORES = {
    jobs: 'steve-jobs', wozniak: 'steve-wozniak', buffett: 'warren-buffett', disney: 'walt-disney', rams: 'dieter-rams', lucas: 'george-lucas'
  };
  const PROTEC_F = {m: [128, 145], hw: 12, smile: 1, lip: 3, chin: 196, jw: 24, drop: 5, teeth: true, rot: 0, skin: [128, 100], eyes: []};
  // Cara de la sala → cuadrado de recorte [x, y, lado] (px de la sala) y landmarks en el espacio de 256 del motor.
  function tile(F) {
    const eyeY = Math.min(...F.eyes.map(e => e[1])), cy = (eyeY + F.chin) / 2 + 2, size = Math.round(Math.max(64, (F.chin - eyeY) * 2.7));
    const x = F.m[0] - size / 2, y = cy - size / 2, k = 256 / size;
    const P = (px, py) => [(px - x) * k, (py - y) * k];
    return {crop: [x, y, size], k, F: {
      m: P(F.m[0], F.m[1]), hw: F.hw * k, smile: F.smile * k, wk: F.wk, lip: F.lip * k, chin: (F.chin - y) * k, jw: F.jw * k,
      drop: F.drop * k, teeth: F.teeth, rot: F.rot || 0, skin: P(F.skin[0], F.skin[1]),
      eyes: F.eyes.map(([ex, ey, rx, ry]) => [...P(ex, ey), rx * k, ry * k])}};
  }
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  const ALL = Object.entries(SCENE_FACES).flatMap(([gen, m]) => Object.keys(m).map(p => [gen, p]));
  // «Jobs», «steve-jobs», «Steve Jobs», «Musk», «Ive»… → nombre canónico.
  function persona(name) {
    const n = norm(name); if (!n) return '';
    for (const [, p] of ALL) if (norm(p) === n) return p;
    for (const [, p] of ALL) { const parts = norm(p).split(' '); if (parts.includes(n) || n.split(' ').includes(parts[parts.length - 1])) return p; }
    return '';
  }
  // Qué arte enseña una imagen: la sala entera o un recorte de consejo-vacio.
  function sourceOf(src, who) {
    const s = String(src || ''), p = persona(who);
    for (const [gen, sc] of Object.entries(SCENES)) if (sc.re.test(s)) return SCENE_FACES[gen][p] ? {gen, persona: p, ox: 0, oy: 0, w: sc.w, h: sc.h} : null;
    const m = s.match(/consejo-vacio\/((?:leyendas|coetaneos)-[a-z-]+)\.webp/i);
    if (m) { for (const [name, c] of Object.entries(CUTOUTS)) if (c.file === m[1].toLowerCase()) return {gen: c.gen, persona: name, ox: c.x, oy: c.y, w: c.w, h: c.h}; }
    return null;
  }
  function specFor(gen, who) {
    const p = persona(who), F = SCENE_FACES[gen] && SCENE_FACES[gen][p]; if (!F) return null;
    const t = tile(F), c = (CELS_ESCENA[gen] && CELS_ESCENA[gen][p]) || CELS[p];
    // la tira se pinta en el cuadrado de trabajo (256) en el mismo sitio de la sala que ocupaba al redibujarla
    if (c) t.cel = {src: CEL_BASE + c[0] + '.webp', box: [(c[1] - t.crop[0]) * t.k, (c[2] - t.crop[1]) * t.k, c[3] * t.k]};
    return t;
  }

  // Visemas: o = apertura (mandíbula), w = anchura (+ estira comisuras, − redondea), t = dientes, g = lengua, f = labio
  // inferior metido (F/V), u = elevación del labio superior.
  const VIS = {
    rest: {o: 0, w: 0, t: 0, g: 0, f: 0, u: 0},
    MBP:  {o: 0, w: -.12, t: 0, g: 0, f: 0, u: 0},
    FV:   {o: .14, w: .15, t: .7, g: 0, f: 1, u: .7},
    S:    {o: .2, w: .4, t: .95, g: 0, f: 0, u: .25},
    SH:   {o: .24, w: -.45, t: .8, g: 0, f: 0, u: .2},
    E:    {o: .44, w: .8, t: .85, g: .15, f: 0, u: .45},
    I:    {o: .3, w: .95, t: .9, g: 0, f: 0, u: .4},
    A:    {o: 1, w: .1, t: .55, g: .6, f: 0, u: .2},
    O:    {o: .62, w: -1, t: .15, g: .4, f: 0, u: 0},
    U:    {o: .36, w: -1.25, t: 0, g: .2, f: 0, u: 0}
  };
  const KEYS = ['o', 'w', 't', 'g', 'f', 'u'];
  const VOWEL = {a: 'A', e: 'E', i: 'I', o: 'O', u: 'U'};
  // ---------- texto → línea temporal de visemas ----------
  function timeline(text, lang, rate, tail = true) {
    const en = lang === 'en', out = [];
    const s = String(text || '').toLowerCase()
      .replace(/(\d+(?:[.,]\d+)?)/g, m => en ? ' nine ty ' .repeat(Math.min(3, m.length)) : ' no ven ta '.repeat(Math.min(3, m.length)))
      .replace(/[€%]/g, en ? ' per cent ' : ' por cien ').replace(/[«»"“”()\[\]]/g, ' ');
    const push = (v, d, word) => { const last = out[out.length - 1]; if (last && last.v === v && v !== 'rest') last.d += d * .6; else out.push({v, d, word}); };
    const words = s.split(/(\s+|[,;:·—–.!?…]+)/);
    let at = 0;
    for (const w of words) {
      const start = at; at += w.length;
      if (!w) continue;
      if (/^\s+$/.test(w)) { if (out.length) out[out.length - 1].d += 22; continue; }
      if (/^[,;:·—–]+$/.test(w)) { push('rest', 210); continue; }
      if (/^[.!?…]+$/.test(w)) { push('rest', 400); continue; }
      let i = 0; const wd = w;
      while (i < wd.length) {
        const c = wd[i], c2 = wd.slice(i, i + 2), nx = wd[i + 1] || '';
        const base = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const stressed = base !== c && /[aeiou]/.test(base);
        if (en) {
          if (c2 === 'th') { push('S', 70, start); i += 2; continue; }
          if (c2 === 'sh' || c2 === 'ch') { push('SH', 75, start); i += 2; continue; }
          if (c2 === 'ph') { push('FV', 75, start); i += 2; continue; }
          if (c2 === 'oo') { push('U', 120, start); i += 2; continue; }
          if (c2 === 'ee' || c2 === 'ea') { push('I', 115, start); i += 2; continue; }
          if (c2 === 'ou' || c2 === 'ow') { push('A', 70, start); push('U', 70, start); i += 2; continue; }
          if (c2 === 'wh' || c === 'w') { push('U', 70, start); i += c === 'w' ? 1 : 2; continue; }
          if (c2 === 'gh') { i += 2; continue; }
          if (c2 === 'qu') { push('S', 50, start); push('U', 55, start); i += 2; continue; }
          if (base === 'e' && i === wd.length - 1 && wd.length > 2) { i++; continue; } // e muda final
          if (base === 'y') { push(i === 0 ? 'I' : 'I', 85, start); i++; continue; }
          if (base === 'r') { push('SH', 55, start); i++; continue; }
          if (base === 'v' || base === 'f') { push('FV', 75, start); i++; continue; }
        } else {
          if (c2 === 'ch') { push('SH', 75, start); i += 2; continue; }
          if (c2 === 'll' || c2 === 'rr') { push('S', 70, start); i += 2; continue; }
          if (c2 === 'qu' || (c2 === 'gu' && /[eéií]/.test(wd[i + 2] || ''))) { push('S', 55, start); i += 2; continue; }
          if (base === 'h') { i++; continue; }
          if (base === 'v') { push('MBP', 70, start); i++; continue; } // en español la v es bilabial
          if (base === 'f') { push('FV', 75, start); i++; continue; }
          if (base === 'y') { push(/[aeiouáéíóú]/.test(nx) ? 'S' : 'I', 75, start); i++; continue; }
        }
        if (VOWEL[base]) { push(VOWEL[base], stressed ? 135 : 100, start); i++; continue; }
        if (base === 'p' || base === 'b' || base === 'm') { push('MBP', 72, start); i++; continue; }
        if (/[a-zñ]/.test(base)) { push(base === 'o' ? 'O' : 'S', 52, start); i++; continue; }
        i++;
      }
    }
    // la última vocal antes de cada pausa se alarga un poco (ritmo natural) y siempre termina en reposo
    for (let k = 1; k < out.length; k++) if (out[k].v === 'rest' && out[k - 1].v !== 'rest') out[k - 1].d += 45;
    if (tail && (!out.length || out[out.length - 1].v !== 'rest')) out.push({v: 'rest', d: 300});
    if (!tail) while (out.length > 1 && out[out.length - 1].v === 'rest') out.pop();
    const r = Math.max(.6, Math.min(1.6, rate || 1));
    for (const e of out) e.d = e.d / r;
    return out;
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  function sample(cx, x, y, r) {
    const d = cx.getImageData(Math.round((x - r) * S), Math.round((y - r) * S), Math.max(1, Math.round(2 * r * S)), Math.max(1, Math.round(2 * r * S))).data;
    let R = 0, G = 0, B = 0, n = 0; for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
    return [R / n, G / n, B / n];
  }
  function darkest(cx, x0, y0, w, h) {
    const d = cx.getImageData(Math.round(x0 * S), Math.round(y0 * S), Math.round(w * S), Math.round(h * S)).data;
    let best = [255, 255, 255], bl = 1e9; for (let i = 0; i < d.length; i += 4) { const l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; if (l < bl) { bl = l; best = [d[i], d[i + 1], d[i + 2]]; } }
    return best;
  }
  const rgba = (c, a = 1) => 'rgba(' + c.map(v => Math.round(clamp(v, 0, 255))).join(',') + ',' + a + ')';
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function create(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.height = N;
    const reduce = opts.reduce != null ? opts.reduce : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const SW = opts.sway != null ? +opts.sway : 1, ZM = opts.zoom === false ? 0 : 1;
    const st = {who: null, F: null, ready: false, img: null, base: null, low: null, mouth: null, up: null, col: null,
      cur: {o: 0, w: 0, t: 0, g: 0, f: 0, u: 0}, tl: null, t0: 0, total: 0, talking: false, vis: 'rest',
      blinkAt: 0, blink: 0, energy: 0, raf: 0, last: 0, dirty: true, posed: null, hold: null, crop: null, feather: null, cel: null, fv: 'rest', fAt: 0, fSince: 0, posedName: null};
    function bake() {
      const F = st.F, [cx, sy] = F.m, img = st.img;
      const base = mk(), b = base.getContext('2d', {willReadFrequently: true});
      b.imageSmoothingEnabled = true;
      if (st.crop) {
        // recorte cuadrado de la cara en el arte (sala o recorte de consejo-vacio), a la escala real del fichero cargado
        const [x, y, s] = st.crop, sc = st.artW ? (img.naturalWidth || img.width) / st.artW : 1;
        b.drawImage(img, x * sc, y * sc, s * sc, s * sc, 0, 0, N, N);
      } else b.drawImage(img, 0, 0, N, N);
      if (opts.feather) {
        // borde difuminado: fuera de la cara se ve el arte original de debajo (sin costuras al balancear la cabeza)
        const fe = mk(), fx = fe.getContext('2d'), fg = fx.createRadialGradient(N / 2, N / 2, N * .3, N / 2, N / 2, N * .5);
        fg.addColorStop(0, '#000'); fg.addColorStop(.55, '#000'); fg.addColorStop(1, 'rgba(0,0,0,0)');
        fx.fillStyle = fg; fx.fillRect(0, 0, N, N); st.feather = fe;
      } else st.feather = null;
      // Capa inferior: labio inferior (borde superior nítido en la línea de la boca) + mentón y barba (bordes difuminados).
      const low = mk(), l = low.getContext('2d');
      l.drawImage(base, 0, 0);
      const mask = mk(), k = mask.getContext('2d');
      const jy = (sy + F.chin) / 2 + 4, jry = (F.chin - sy) / 2 + 9;
      k.save(); k.translate(cx * S, jy * S); k.scale(F.jw / jry, 1);
      let g = k.createRadialGradient(0, 0, 0, 0, 0, jry * S); g.addColorStop(0, '#000'); g.addColorStop(.62, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      k.fillStyle = g; k.fillRect(-jry * S, -jry * S, 2 * jry * S, 2 * jry * S); k.restore();
      // corte superior: nítido dentro de la boca, suave por fuera (las mejillas no se despegan)
      k.globalCompositeOperation = 'destination-out';
      const lg = k.createLinearGradient(0, (sy - 1) * S, 0, (sy + 5) * S); lg.addColorStop(0, '#000'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      k.fillStyle = lg; k.fillRect(0, 0, N, (sy + 5) * S);
      k.globalCompositeOperation = 'source-over';
      k.save(); k.beginPath(); k.ellipse(cx * S, (sy + F.lip * .5) * S, F.hw * 1.08 * S, (F.lip * .5 + 2.2) * S, F.rot, 0, Math.PI * 2); k.clip();
      k.fillStyle = '#000'; k.fillRect(0, sy * S, N, N); k.restore();
      l.globalCompositeOperation = 'destination-in'; l.drawImage(mask, 0, 0);
      // Capa de la boca (para estirar o redondear comisuras) y del labio superior (para elevarlo en F/V y E/I).
      const mouth = mk(), mm = mouth.getContext('2d'); mm.drawImage(base, 0, 0);
      const mk2 = mk(), q = mk2.getContext('2d'); q.save(); q.translate(cx * S, sy * S); q.scale(1, (F.lip + 5) / (F.hw * 1.45));
      g = q.createRadialGradient(0, 0, 0, 0, 0, F.hw * 1.45 * S); g.addColorStop(0, '#000'); g.addColorStop(.55, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      q.fillStyle = g; q.fillRect(-F.hw * 2 * S, -F.hw * 2 * S, F.hw * 4 * S, F.hw * 4 * S); q.restore();
      mm.globalCompositeOperation = 'destination-in'; mm.drawImage(mk2, 0, 0);
      const up = mk(), uu = up.getContext('2d'); uu.drawImage(mouth, 0, 0); uu.globalCompositeOperation = 'destination-out'; uu.fillRect(0, sy * S, N, N);
      // Paleta muestreada del retrato: cavidad (el tono más oscuro de la boca, cálido), dientes, lengua, párpados y pestañas.
      const lipDark = darkest(b, cx - F.hw * .6, sy - 2, F.hw * 1.2, F.lip + 3);
      const skin = sample(b, cx, sy + F.lip + 4, 2);
      const cav = mix(mix(lipDark, [52, 18, 16], .55), [0, 0, 0], .35);
      const teeth = mix(sample(b, cx, sy - 1.5, 1), [232, 222, 204], F.teeth ? .85 : .25);
      const tongue = mix([158, 70, 66], skin, .25);
      const lidSkin = mix(sample(b, F.skin[0], F.skin[1], 2), [0, 0, 0], .1);
      const lids = F.eyes.map(([x, y, rx, ry]) => ({skin: lidSkin, lash: mix(darkest(b, x - rx, y - ry - 1, 2 * rx, 2 * ry + 2), lidSkin, .2)}));
      st.base = base; st.low = low; st.mouth = mouth; st.up = up; st.col = {cav, teeth, tongue, skin, lids, lipDark};
      st.ready = true; st.dirty = true;
    }
    // face(clave, spec): spec = {src: url | <img>, crop: [x, y, lado] en px del arte, artW: ancho del arte, F: landmarks en 256}.
    function face(who, spec) {
      if (!spec || !spec.F) return;
      if (st.who === who && (st.ready || st.img)) return;
      st.who = who; st.F = spec.F; st.crop = spec.crop || null; st.artW = spec.artW || 0; st.ready = false;
      st.cel = null;
      if (spec.cel && opts.cels !== false && typeof Image !== 'undefined') {
        // carga bajo demanda; mientras llega (o si falla) se usa el motor procedural de siempre
        const ce = {img: new Image(), box: spec.cel.box, ok: false}; st.cel = ce;
        ce.img.decoding = 'async'; ce.img.onload = () => { if (st.cel === ce) { ce.ok = true; st.dirty = true; loop(); } };
        ce.img.onerror = () => { if (st.cel === ce) st.cel = null; };
        ce.img.src = spec.cel.src;
      }
      const use = img => { if (st.who !== who) return; st.img = img; try { bake(); } catch (e) { st.ready = false; } loop(); };
      if (spec.src && typeof spec.src === 'object') {
        const im = spec.src;
        if (im.complete && (im.naturalWidth || im.width)) use(im); else im.addEventListener('load', () => use(im), {once: true});
        return;
      }
      const img = new Image(); img.decoding = 'async';
      img.onload = () => use(img);
      img.src = spec.src;
    }
    function talk(text, o = {}) {
      const tl = timeline(text, String(o.lang || document.documentElement.lang || 'es').slice(0, 2).toLowerCase(), o.rate || 1, o.tail !== false);
      let total = tl.reduce((a, e) => a + e.d, 0);
      if (o.duration > 400) { const f = o.duration / total; for (const e of tl) e.d *= f; total = o.duration; }
      st.tl = tl; st.total = total; st.t0 = performance.now() - Math.max(0, +o.offset || 0); st.talking = true; st.posed = null; st.hold = null; st.dirty = true;
      canvas.dataset.talking = '1';
      loop();
      return total;
    }
    function stop() { st.tl = null; st.hold = null; st.talking = false; canvas.dataset.talking = '0'; st.dirty = true; loop(); }
    function target(now) {
      if (st.posed) return st.posed;
      if (st.hold) { st.vis = st.hold; return VIS[st.hold] || VIS.rest; }
      if (!st.tl) return VIS.rest;
      let t = now - st.t0;
      if (t >= st.total) { st.tl = null; st.talking = false; canvas.dataset.talking = '0'; st.vis = 'rest'; return VIS.rest; }
      const tl = st.tl; let k = 0;
      while (k < tl.length - 1 && t > tl[k].d) { t -= tl[k].d; k++; }
      const e = tl[k], nx = tl[k + 1] || {v: 'rest'}, u = t / e.d;
      st.vis = e.v;
      // coarticulación: al final de cada sílaba ya se va hacia la siguiente
      const a = VIS[e.v], b = VIS[nx.v], m = smooth(.55, 1, u) * .45, r = {};
      for (const key of KEYS) r[key] = a[key] + (b[key] - a[key]) * m;
      return r;
    }
    // Qué celda se ve: muestreo «on twos» (12 fps), hold breve en M/B/P y 1 fotograma de anticipación en vocales abiertas.
    function visAt(t) {
      const tl = st.tl; if (!tl || t >= st.total || t < 0) return 'rest';
      let k = 0; while (k < tl.length - 1 && t > tl[k].d) { t -= tl[k].d; k++; }
      return tl[k].v;
    }
    function celVis(now) {
      if (st.posed) return st.posedName || 'rest';
      if (st.hold) return st.hold;
      if (!st.tl) return 'rest';
      const t = now - st.t0; let v = visAt(t);
      const ahead = visAt(t + CEL_STEP);
      if ((ahead === 'A' || ahead === 'O' || ahead === 'U') && v !== 'MBP') v = ahead;
      if (st.fv === 'MBP' && v !== 'MBP' && now - st.fSince < CEL_HOLD_MBP) v = 'MBP';
      return v;
    }
    function stepCel(now, force) {
      if (!force && now - st.fAt < CEL_STEP - 1) return;
      st.fAt = now; const v = celVis(now);
      if (v !== st.fv) { st.fv = v; st.fSince = now; st.dirty = true; }
    }
    function frame(now) {
      st.raf = 0;
      if (!canvas.isConnected) return;
      const dt = Math.min(64, now - (st.last || now)); st.last = now;
      const tg = target(now);
      let moving = false;
      for (const key of KEYS) {
        const tau = key === 'o' ? (tg.o > st.cur.o ? 42 : 58) : 60;
        const nv = st.cur[key] + (tg[key] - st.cur[key]) * (1 - Math.exp(-dt / tau));
        if (Math.abs(nv - st.cur[key]) > .0015) moving = true;
        st.cur[key] = nv;
      }
      // energía del habla (para el balanceo de cabeza) y parpadeo natural cada 3–5 s, cierre rápido de ~130 ms
      const eT = st.talking ? 1 : 0;
      if (!st.posed) { st.energy += (eT - st.energy) * (1 - Math.exp(-dt / (st.talking ? 260 : 520))); if (Math.abs(st.energy - eT) > .002) moving = true; }
      if (!reduce && !st.posed) {
        if (!st.blinkAt) st.blinkAt = now + 1200 + Math.random() * 2400;
        const bt = now - st.blinkAt;
        if (bt >= 0) { st.blink = bt < 60 ? bt / 60 : bt < 130 ? 1 - (bt - 60) / 70 : 0; moving = true; if (bt >= 130) { st.blink = 0; st.blinkAt = now + 3000 + Math.random() * 2000; } }
      }
      if (st.posed && st.posed.blink != null) st.blink = st.posed.blink;
      if (st.cel && st.cel.ok) stepCel(now, false);
      if (moving || st.dirty || st.talking) { draw(st.posed && st.posedAt ? st.posedAt : now); st.dirty = false; }
      if (document.hidden) return;
      st.raf = requestAnimationFrame(frame);
    }
    function loop() { if (!st.raf && st.ready) { st.last = 0; st.raf = requestAnimationFrame(frame); } }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
    function draw(now) {
      if (!st.ready) return;
      const F = st.F, C = st.col, p = st.cur, [cx, sy] = F.m, X = cx * S, Y = sy * S;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, N, N);
      ctx.save();
      // micro-movimiento de cabeza: balanceo 0,5–1,5° y leve asentimiento acompasado con la apertura
      if (!reduce) {
        const e = st.energy * SW, deg = e * (Math.sin(now / 900) * .75 + Math.sin(now / 410 + 1.3) * .35) + p.o * .45 * e;
        const px = cx * S, py = (F.chin + 34) * S;
        const sc = 1 + .025 * e * ZM; ctx.translate(N / 2, N / 2); ctx.scale(sc, sc); ctx.translate(-N / 2, -N / 2);
        ctx.translate(px, py); ctx.rotate(deg * Math.PI / 180); ctx.translate(-px, -py);
        ctx.translate(0, p.o * .7 * e * S);
      }
      ctx.drawImage(st.base, 0, 0);
      if (st.cel && st.cel.ok) {
        // celda redibujada (reemplazo de cel, como en Hanna-Barbera): sustituye boca, mandíbula y mentón; en reposo, el arte
        const ci = CEL_IDX[st.fv];
        if (ci != null) { const [bx, by, bs] = st.cel.box; ctx.drawImage(st.cel.img, ci * CEL_PX, 0, CEL_PX, CEL_PX, bx * S, by * S, bs * S, bs * S); }
      } else {
      const wk = F.wk || 1, dy = p.o * F.drop * S, k = p.w >= 0 ? 1 + .1 * p.w * wk : 1 + .26 * p.w * wk, hw = F.hw * k * S;
      const lift = (p.u * .7 + p.f * .3) * S, corner = Y - F.smile * S;
      // comisuras: estira (E/I) o redondea (O/U) la boca real del retrato
      if (Math.abs(p.w) > .02) {
        const sx = p.w >= 0 ? 1 + .06 * p.w * wk : 1 + .1 * p.w * wk;
        ctx.save(); ctx.translate(X, Y); ctx.scale(sx, 1 + (p.w < 0 ? -.04 * p.w : 0)); ctx.translate(-X, -Y);
        ctx.drawImage(st.mouth, 0, 0); ctx.restore();
      }
      if (lift > .05) ctx.drawImage(st.up, 0, -lift);
      if (dy > .25) {
        // cavidad pintada entre el labio superior (anclado) y el inferior (que baja con la mandíbula), bordes suaves
        const ch = hw * .92, topC = 2 * (Y - .5 * S - lift) - corner, botY = Y + dy * 1.05 + 2 * S;
        const lens = () => { ctx.beginPath(); ctx.moveTo(X - ch, corner); ctx.quadraticCurveTo(X, topC, X + ch, corner);
          ctx.bezierCurveTo(X + ch * .7, botY + dy * .5, X - ch * .7, botY + dy * .5, X - ch, corner); ctx.closePath(); };
        ctx.save();
        if ('filter' in ctx) ctx.filter = 'blur(' + (.55 * S) + 'px)';
        const g = ctx.createRadialGradient(X, Y + dy * .75, 0, X, Y + dy * .6, ch * 1.05);
        g.addColorStop(0, rgba(mix(C.cav, [0, 0, 0], .5))); g.addColorStop(.65, rgba(C.cav)); g.addColorStop(1, rgba(mix(C.cav, C.lipDark, .55)));
        lens(); ctx.fillStyle = g; ctx.fill();
        ctx.restore();
        ctx.save(); lens(); ctx.clip();
        if (p.g > .03) {
          const tg = ctx.createRadialGradient(X, Y + dy * 1.15, 0, X, Y + dy * 1.15, ch * .6);
          tg.addColorStop(0, rgba(C.tongue, .6 * p.g)); tg.addColorStop(1, rgba(C.tongue, 0));
          ctx.fillStyle = tg; ctx.fillRect(X - ch, Y, 2 * ch, dy + 4 * S);
        }
        if (F.teeth && p.t > .03) {
          // dientes superiores: banda curva que sigue el labio, más estrecha que la boca, en sombra hacia abajo y en los lados
          const th = Math.min(dy * .38, 2.2 * S) * p.t + .3 * S, tw = ch * .62;
          const y0 = (x) => { const u = (x - (X - ch)) / (2 * ch); return (1 - u) * (1 - u) * corner + 2 * u * (1 - u) * topC + u * u * corner; };
          ctx.beginPath(); ctx.moveTo(X - tw, y0(X - tw) - S);
          ctx.quadraticCurveTo(X, 2 * y0(X) - y0(X - tw) - S, X + tw, y0(X + tw) - S);
          ctx.lineTo(X + tw, y0(X + tw) + th * .55);
          ctx.quadraticCurveTo(X, 2 * (y0(X) + th) - (y0(X + tw) + th * .55), X - tw, y0(X - tw) + th * .55);
          ctx.closePath();
          const lg = ctx.createLinearGradient(X - tw, 0, X + tw, 0);
          const tc = C.teeth, sh = mix(C.teeth, C.cav, .55);
          lg.addColorStop(0, rgba(sh, 0)); lg.addColorStop(.22, rgba(mix(tc, sh, .25), .78)); lg.addColorStop(.5, rgba(tc, .85)); lg.addColorStop(.78, rgba(mix(tc, sh, .25), .78)); lg.addColorStop(1, rgba(sh, 0));
          if ('filter' in ctx) ctx.filter = 'blur(' + (.35 * S) + 'px)';
          ctx.fillStyle = lg; ctx.fill(); ctx.filter = 'none';
          // sombra del labio superior sobre los dientes
          ctx.fillStyle = rgba(C.cav, .35); ctx.fillRect(X - ch, topC - 2 * S, 2 * ch, (Y - topC) * .5 + 2.2 * S);
        }
        ctx.restore();
      }
      // mandíbula, labio inferior y barba/piel del retrato bajan con la apertura (más en el centro que en las comisuras)
      if (dy > .1) {
        const x0 = Math.floor((cx - F.jw - 2) * S), x1 = Math.ceil((cx + F.jw + 2) * S), step = 2;
        for (let x = x0; x < x1; x += step) {
          const dx = (x + step / 2 - X) / (hw * 1.05);
          const bell = Math.abs(dx) < 1 ? Math.pow(Math.cos(dx * Math.PI / 2), 1.4) : 0;
          const sh = dy * (.3 + .7 * bell);
          ctx.drawImage(st.low, x, 0, step, N, x, sh, step, N);
        }
      } else if (dy > 0) ctx.drawImage(st.low, 0, dy);
      // F/V: el borde de los dientes superiores asoma sobre el labio inferior metido
      if (p.f > .05) {
        ctx.strokeStyle = rgba(F.teeth ? C.teeth : mix(C.teeth, [240, 232, 216], .5), .5 * p.f); ctx.lineWidth = 1.1 * S; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(X - hw * .55, Y + dy * .6 + .4 * S); ctx.quadraticCurveTo(X, Y + dy * .6 + 1.4 * S, X + hw * .55, Y + dy * .6 + .4 * S); ctx.stroke();
      }
      }
      // parpadeo con el color de párpado de cada retrato y pestañas en el borde
      if (st.blink > .02) {
        F.eyes.forEach(([x, y, rx, ry], i) => {
          // párpado superior que baja: piel muestreada, pliegue en sombra arriba, borde de pestañas curvo abajo
          const L = C.lids[i], h = 2.3 * ry * st.blink, top = (y - ry * 1.15) * S, edge = top + h * S;
          ctx.save(); ctx.beginPath(); ctx.ellipse(x * S, y * S, rx * 1.04 * S, ry * 1.15 * S, 0, 0, Math.PI * 2); ctx.clip();
          const lg = ctx.createLinearGradient(0, top, 0, edge);
          lg.addColorStop(0, rgba(mix(L.skin, L.lash, .4))); lg.addColorStop(.35, rgba(mix(L.skin, L.lash, .12))); lg.addColorStop(1, rgba(mix(L.skin, L.lash, .22)));
          if ('filter' in ctx) ctx.filter = 'blur(' + (.6 * S) + 'px)';
          ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo((x - rx * 1.3) * S, top - S);
          ctx.lineTo((x + rx * 1.3) * S, top - S); ctx.lineTo((x + rx * 1.3) * S, edge - ry * .35 * S * st.blink);
          ctx.quadraticCurveTo(x * S, edge + ry * .5 * S * st.blink, (x - rx * 1.3) * S, edge - ry * .35 * S * st.blink); ctx.closePath(); ctx.fill();
          ctx.filter = 'none';
          ctx.strokeStyle = rgba(L.lash, .9 * Math.min(1, st.blink * 1.4)); ctx.lineWidth = 1.2 * S; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo((x - rx * .98) * S, edge - ry * .3 * S * st.blink); ctx.quadraticCurveTo(x * S, edge + ry * .42 * S * st.blink, (x + rx * .98) * S, edge - ry * .3 * S * st.blink); ctx.stroke();
          ctx.restore();
        });
      }
      ctx.restore();
      if (st.feather) { ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(st.feather, 0, 0); ctx.restore(); }
    }
    // Para pruebas y la hoja de contacto: fija un visema (y parpadeo) y pinta ya.
    function pose(name, o = {}) {
      const v = VIS[name] || VIS.rest; st.posedName = VIS[name] ? name : 'rest'; st.fv = st.posedName; st.posed = {...v, blink: o.blink || 0}; st.posedAt = 0; st.tl = null; st.hold = null; st.talking = false;
      for (const key of KEYS) st.cur[key] = v[key]; st.blink = o.blink || 0; st.energy = 0; st.dirty = true; draw(performance.now());
    }
    // QA: congela la frase en el instante ms (simula los fotogramas desde 0 con el mismo suavizado) y pinta; resume() sigue.
    function seek(text, ms, o = {}) {
      talk(text, o); const t0 = st.t0; st.cur = {o: 0, w: 0, t: 0, g: 0, f: 0, u: 0}; st.energy = 0;
      for (let t = 0; t <= ms; t += 16) {
        const tg = target(t0 + t);
        for (const key of KEYS) { const tau = key === 'o' ? (tg.o > st.cur.o ? 42 : 58) : 60; st.cur[key] += (tg[key] - st.cur[key]) * (1 - Math.exp(-16 / tau)); }
        st.energy += ((st.talking ? 1 : 0) - st.energy) * (1 - Math.exp(-16 / (st.talking ? 260 : 520)));
      }
      st.posed = null; st.fv = 'rest'; st.fSince = 0; st.fv = celVis(t0 + ms);
      st.posed = {...st.cur, blink: 0}; st.posedName = st.fv; st.posedAt = t0 + ms; st.blink = 0; draw(t0 + ms);
      return {vis: st.vis, open: +st.cur.o.toFixed(3), talking: ms < st.total};
    }
    // say(visema): mantiene un visema mientras alguien externo marca el ritmo (p. ej. una palabra del bocadillo).
    function say(name) { st.hold = VIS[name] ? name : null; st.tl = null; st.posed = null; st.posedName = null; st.talking = !!st.hold && name !== 'rest'; canvas.dataset.talking = st.talking ? '1' : '0'; st.dirty = true; loop(); }
    const api = {face, talk, stop, say, pose, seek, resume: () => { st.posed = null; st.posedName = null; st.posedAt = 0; st.dirty = true; loop(); }, ready: () => st.ready,
      talking: () => st.talking, energy: () => st.energy,
      state: () => ({who: st.who, ready: st.ready, talking: st.talking, vis: st.vis, open: +st.cur.o.toFixed(3), wide: +st.cur.w.toFixed(3), blink: +st.blink.toFixed(2), cel: !!(st.cel && st.cel.ok), celVis: st.fv})};
    return api;
  }
  // ---------- encima de una imagen o de un recorte CSS de la sala ----------
  // Rectángulo (px del contenedor) donde se ve el arte completo: <img> con object-fit/object-position, o region()
  // para un elemento con el arte de fondo (ficha del consejero: background-size/position sobre una zona de la sala).
  function artBox(el, art, natW, natH, o) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    if (o.region) {
      // fondo CSS: la zona [sx, sy, sw, sh] del arte se estira sobre la caja de relleno (sin el borde)
      const [sx, sy, sw, sh] = o.region();
      const pl = r.left + el.clientLeft, pt = r.top + el.clientTop, pw = el.clientWidth || r.width, ph = el.clientHeight || r.height;
      const kx = pw / sw, ky = ph / sh;
      return {left: pl - sx * kx, top: pt - sy * ky, kx, ky, clip: {left: pl, top: pt, right: pl + pw, bottom: pt + ph}};
    }
    const cs = getComputedStyle(el);
    const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
    const pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0;
    const cw = el.clientWidth - pl - (parseFloat(cs.paddingRight) || 0), ch = el.clientHeight - pt - (parseFloat(cs.paddingBottom) || 0);
    const cl = r.left + bl + pl, ct = r.top + bt + pt;
    const fit = cs.objectFit || 'fill';
    let sx = cw / natW, sy = ch / natH;
    if (fit === 'cover') sx = sy = Math.max(cw / natW, ch / natH);
    else if (fit === 'contain') sx = sy = Math.min(cw / natW, ch / natH);
    else if (fit === 'none') sx = sy = 1;
    else if (fit === 'scale-down') sx = sy = Math.min(1, cw / natW, ch / natH);
    const dw = natW * sx, dh = natH * sy;
    const pos = String(cs.objectPosition || '50% 50%').split(/\s+/);
    const frac = (v, a, b) => v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? 1 : v === 'center' ? .5 : /%$/.test(v) ? parseFloat(v) / 100 : null;
    const fx = frac(pos[0]), fy = frac(pos[1] || '50%');
    const ox = fx == null ? parseFloat(pos[0]) || 0 : (cw - dw) * fx, oy = fy == null ? parseFloat(pos[1]) || 0 : (ch - dh) * fy;
    // px del arte → px de pantalla (el fichero puede ser 2× el arte medido)
    const kx = sx * natW / art.w, ky = sy * natH / art.h;
    return {left: cl + ox - art.ox * kx, top: ct + oy - art.oy * ky, kx, ky, clip: {left: cl, top: ct, right: cl + cw, bottom: ct + ch}};
  }
  function attach(el, who, o = {}) {
    if (!el || typeof document === 'undefined') return null;
    const container = o.container || el.parentElement;
    if (!container) return null;
    const canvas = document.createElement('canvas');
    canvas.className = 'admira-labios'; canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {position: 'absolute', pointerEvents: 'none', zIndex: String(o.zIndex || 4), display: 'none',
      border: '0', padding: '0', margin: '0', maxWidth: 'none', maxHeight: 'none', transform: 'none'});
    try { if (getComputedStyle(container).position === 'static') container.style.position = 'relative'; } catch (e) {}
    container.appendChild(canvas);
    const L = create(canvas, {reduce: o.reduce, feather: true, sway: o.sway != null ? o.sway : .45, zoom: false});
    let cur = null, hideT = 0, voiceUntil = 0, lastWord = -1, destroyed = false;
    const whoNow = () => persona(typeof who === 'function' ? who() : who);
    // qué arte y qué cara hay ahora mismo debajo (la imagen puede cambiar de consejero o de sala)
    function sync() {
      const p = whoNow(); if (!p) return null;
      let art = null, src = null;
      if (o.region) { const gen = o.gen || (CUTOUTS[p] || {}).gen; const sc = SCENES[gen]; if (sc) { art = {gen, persona: p, ox: 0, oy: 0, w: sc.w, h: sc.h}; src = o.src; } }
      else { art = sourceOf(el.currentSrc || el.src, p); src = el; }
      if (!art || art.persona !== p) return null;
      const t = specFor(art.gen, p); if (!t) return null;
      const key = art.gen + '/' + p + '@' + (typeof src === 'string' ? src : (el.currentSrc || el.src));
      cur = {art, t, key};
      L.face(key, {src, crop: [t.crop[0] - art.ox, t.crop[1] - art.oy, t.crop[2]], artW: art.w, F: t.F, cel: t.cel});
      return cur;
    }
    function place() {
      if (!cur || destroyed) return false;
      const natW = o.region ? 1 : (el.naturalWidth || 0), natH = o.region ? 1 : (el.naturalHeight || 0);
      if (!o.region && (!natW || !natH || !el.complete)) return false;
      if (!o.region && Math.abs(natW / natH - cur.art.w / cur.art.h) > .02) return false;  // otro arte: no animar una cara ajena
      const b = artBox(el, cur.art, natW, natH, o); if (!b) return false;
      const cr = container.getBoundingClientRect();
      const [x, y, s] = cur.t.crop;
      const L0 = b.left + (x) * b.kx, T0 = b.top + (y) * b.ky, W = s * b.kx, H = s * b.ky;
      const offX = -cr.left - container.clientLeft + container.scrollLeft, offY = -cr.top - container.clientTop + container.scrollTop;
      Object.assign(canvas.style, {left: (L0 + offX) + 'px', top: (T0 + offY) + 'px', width: W + 'px', height: H + 'px'});
      const c = b.clip, it = Math.max(0, c.top - T0), il = Math.max(0, c.left - L0), ib = Math.max(0, T0 + H - c.bottom), ir = Math.max(0, L0 + W - c.right);
      canvas.style.clipPath = it || il || ib || ir ? 'inset(' + it + 'px ' + ir + 'px ' + ib + 'px ' + il + 'px)' : '';
      canvas.dataset.persona = cur.art.persona;
      return true;
    }
    function show() {
      clearTimeout(hideT); hideT = 0;
      if (!sync() || !place()) { canvas.style.display = 'none'; return false; }
      canvas.style.display = 'block'; return true;
    }
    // al callar vuelve a reposo con suavidad y luego se retira (el arte de debajo es idéntico en reposo)
    function settle() {
      clearTimeout(hideT);
      const check = () => { if (destroyed) return; if (L.talking() || L.state().open > .01 || L.energy() > .1) { hideT = setTimeout(check, 120); return; } canvas.style.display = 'none'; };
      hideT = setTimeout(check, 260);
    }
    function talk(text, t = {}) { if (!show()) return 0; lastWord = -1; const d = L.talk(text, t); settle(); return d; }
    function say(v) { if (!show()) return; L.say(v); if (v === 'rest') settle(); }
    function stop() { L.stop(); lastWord = -1; voiceUntil = 0; settle(); }
    // texto que se va mostrando (sin audio): cada palabra nueva se articula al ritmo con el que aparece
    function word(text, index, t = {}) {
      if (Date.now() < voiceUntil) return;
      const s = String(text || ''); let a = index, b = index + 1;
      if (!/[\p{L}\p{N}]/u.test(s[index] || '')) return;
      while (a > 0 && /[\p{L}\p{N}'’]/u.test(s[a - 1])) a--;
      while (b < s.length && /[\p{L}\p{N}'’]/u.test(s[b])) b++;
      if (a === lastWord) return;
      const w = s.slice(a, b), lang = t.lang || document.documentElement.lang || 'es';
      const nat = timeline(w, lang, 1, false).reduce((x, e) => x + e.d, 0);
      const d = Math.max((b - a) * (t.pace || 60), nat * .62);
      if (!show()) return;
      lastWord = a; L.talk(w, {lang, duration: d, tail: false}); settle();
    }
    // locución real (audio del servidor o speechSynthesis): manda sobre el texto
    function voice(d) {
      if (!d || persona(d.persona) !== whoNow()) return false;
      if (d.accion === 'calla') { voiceUntil = 0; stop(); return true; }
      const texto = String(d.texto || '');
      if (d.accion === 'palabra') {
        const rest = texto.slice(Math.max(0, +d.charIndex || 0));
        if (!rest.trim() || !show()) return true;
        voiceUntil = Date.now() + 1500; L.talk(rest, {lang: d.lang, rate: d.rate || 1}); settle(); return true;
      }
      if (!texto.trim() || !show()) return false;
      const dur = +d.duracionMs > 400 ? +d.duracionMs : 0;
      voiceUntil = Date.now() + (dur || 60000);
      L.talk(texto, {lang: d.lang, rate: d.rate || 1, duration: dur || undefined}); settle(); return true;
    }
    const onBus = e => voice(e && e.detail);
    if (o.bus !== false) window.addEventListener('admira:labios', onBus);
    const reflow = () => { if (canvas.style.display === 'block') place(); };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(reflow) : null;
    if (ro) { ro.observe(el); ro.observe(container); }
    window.addEventListener('resize', reflow);
    return {canvas, labios: L, talk, say, stop, word, voice, sync, place, voiceActive: () => Date.now() < voiceUntil,
      persona: whoNow,
      destroy() { destroyed = true; clearTimeout(hideT); L.stop(); if (ro) ro.disconnect(); window.removeEventListener('resize', reflow); window.removeEventListener('admira:labios', onBus); canvas.remove(); }};
  }
  // Para las salas de la home: una capa por consejero sobre la misma imagen, creada al primer turno.
  function scene(img, o = {}) {
    const map = new Map();
    const get = p => { p = persona(p); if (!p) return null; if (!map.has(p)) map.set(p, attach(img, p, {container: o.container, bus: false, zIndex: o.zIndex})); return map.get(p); };
    const onBus = e => { const d = e && e.detail; if (!d) return; const s = sourceOf(img.currentSrc || img.src, d.persona); if (!s) return; const a = get(d.persona); if (a) a.voice(d); };
    window.addEventListener('admira:labios', onBus);
    return {get, has: p => !!sourceOf(img.currentSrc || img.src, p), each: fn => map.forEach(fn),
      destroy() { window.removeEventListener('admira:labios', onBus); map.forEach(a => a && a.destroy()); map.clear(); }};
  }
  // Salvapatallas/protector de Win95: el propio lienzo visible (#ssLeyCv) enseña el retrato y las celdas redibujadas.
  function protector(canvas, o = {}) {
    if (!canvas || typeof document === 'undefined') return null;
    const L = create(canvas, {reduce: o.reduce, feather: false, sway: o.sway != null ? o.sway : 0, zoom: false});
    let id = null, texto = '', lang = 'es', rate = 1, total = 0, t0 = 0, activo = false, voz = false;
    const key = w => String(w || '').toLowerCase().replace(/^leyenda-/, '');
    function set(who, src) {
      const k = key(who); if (!PROTECTORES[k]) return false;
      id = k; activo = false;
      const img = qs();
      L.face('protector/' + k + '@' + (src && src.src || src || ''), {src: src || ('/assets/protector-leyendas/' + PROTECTORES[k] + '.png'),
        F: PROTEC_F, cel: {src: CEL_BASE + 'protector-' + k + '.webp', box: [0, 0, 256]}});
      canvas.dataset.labios = 'cartoon-cel'; canvas.dataset.visema = 'rest';
      return true;
    }
    function qs() { return null; }
    function marca() { canvas.dataset.visema = L.state().celVis || 'rest'; canvas.dataset.talking = activo ? '1' : '0'; }
    // texto (mudo) o voz: la frase entera con su duración; offset = ms ya transcurridos de la frase
    function talk(t, opt = {}) {
      texto = String(t || ''); lang = String(opt.lang || 'es').slice(0, 2); rate = opt.rate || 1;
      total = L.talk(texto, {lang, rate, duration: opt.duration, offset: opt.offset || 0, tail: opt.tail !== false});
      t0 = performance.now() - Math.max(0, +opt.offset || 0); activo = true; voz = !!opt.voz; marca();
      canvas.dataset.bocaModo = opt.modo || (voz ? 'voz' : 'texto');
      return total;
    }
    // palabra anunciada por la voz (boundary): se sigue desde esa palabra, al ritmo de la voz
    function palabra(charIndex) {
      if (!texto) return;
      const i = Math.max(0, Math.min(texto.length, +charIndex || 0));
      const hecho = total ? Math.min(1, (performance.now() - t0) / total) : 0;
      const resto = texto.slice(i); if (!resto.trim()) return;
      const queda = Math.max(300, total * (1 - hecho));
      L.talk(resto, {lang, rate, duration: opt2(queda), tail: true});
      canvas.dataset.bocaModo = 'voz+palabras';
    }
    function opt2(q) { return q > 400 ? q : undefined; }
    function stop() { activo = false; voz = false; L.stop(); marca(); }
    function estado() { const st = L.state(); marca(); return Object.assign({id, activo}, st); }
    return {set, talk, palabra, stop, pose: (n, q) => { L.pose(n, q); marca(); }, seek: (t, ms, q) => { const r = L.seek(t, ms, q); marca(); return r; },
      estado, labios: L, id: () => id};
  }
  // Emite una locución en el bus (lo usan consejeros-voces.js y quien hable sin AdmiraVoces).
  function emit(accion, persona0, extra) {
    try { window.dispatchEvent(new CustomEvent('admira:labios', {detail: Object.assign({accion, persona: persona0}, extra || {})})); } catch (e) {}
  }
  window.ADMIRA_LABIOS = Object.freeze({version: '2.1.0', PROTECTORES, protector, CELS, CEL_FPS, create, timeline, VIS, SCENES, SCENE_FACES, CUTOUTS, persona, sourceOf, specFor, tile, attach, scene, emit});
})();
