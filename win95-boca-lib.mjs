/** Bocas que hablan para los protectores de los consejeros LEYENDA (Carlos 12-dic-2026, t1578u):
 *  «que muevan la boca de forma sincronizada con el texto y posteriormente con el audio… un Monkey Island del 2027».
 *  1) Texto → visemas: el español se lee casi como se escribe, así que cada vocal abre la boca con su forma
 *     (A, E, I, O, U) y las consonantes cierran o entreabren (M/B/P cerrada, F/V dientes sobre el labio, el resto
 *     entreabierta). Cada palabra guarda su posición en la frase para alinearse con el subtítulo y con la voz.
 *  2) Voz del navegador: los eventos de palabra (boundary) de SpeechSynthesisUtterance realinean el reloj y su ritmo.
 *     Si no llegan (Safari/macOS a veces no los da), se sigue con el tiempo estimado.
 *  3) Audio futuro (elemento <audio>): visemaPorAmplitud traduce el volumen a apertura de boca.
 *  Dibujo: el retrato de 128×128 en un lienzo; la mandíbula baja 1–3 píxeles dentro de un óvalo y se pinta el hueco
 *  de la boca en píxeles, al estilo de las cabezas parlantes de las aventuras gráficas. Lógica pura más una función de pintado. */

/** Boca de cada retrato (coordenadas del PNG de 128×128 de assets/demo-ventiladores): centro y ancho. */
/** Lado del retrato del protector desde t32u (assets/protector-leyendas, 256×256, reencuadrado). Las bocas van en ese sistema. */
export const LADO = 256;
export const BOCAS = Object.freeze({
  jobs: Object.freeze({ cx: 124, cy: 146, w: 22 }),
  wozniak: Object.freeze({ cx: 126, cy: 146, w: 22 }),
  buffett: Object.freeze({ cx: 128, cy: 139, w: 24 }),
  disney: Object.freeze({ cx: 124, cy: 145, w: 24 }),
  rams: Object.freeze({ cx: 116, cy: 141, w: 20 }),
  lucas: Object.freeze({ cx: 130, cy: 150, w: 22 }),
});

/** Formas de boca: drop = píxeles que baja la mandíbula; ancho = fracción del ancho de la boca; dientes = fila clara arriba. */
export const VISEMAS = Object.freeze({
  X: Object.freeze({ drop: 0, ancho: 0, dientes: false, nombre: 'reposo' }),
  MBP: Object.freeze({ drop: 0, ancho: 0.85, dientes: false, nombre: 'cerrada (m, b, p)' }),
  A: Object.freeze({ drop: 3, ancho: 0.95, dientes: true, nombre: 'a abierta' }),
  E: Object.freeze({ drop: 2, ancho: 1, dientes: true, nombre: 'e' }),
  I: Object.freeze({ drop: 1, ancho: 0.95, dientes: true, nombre: 'i' }),
  O: Object.freeze({ drop: 3, ancho: 0.55, dientes: false, nombre: 'o redonda' }),
  U: Object.freeze({ drop: 2, ancho: 0.4, dientes: false, nombre: 'u redonda' }),
  FV: Object.freeze({ drop: 1, ancho: 0.8, dientes: true, nombre: 'f, v' }),
  C: Object.freeze({ drop: 1, ancho: 0.7, dientes: true, nombre: 'consonante entreabierta' }),
});

const DIGITOS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
const VOCAL = { a: 'A', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I' };
const PLANO = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ñ/g, 'n');

/** Fonemas aproximados de una palabra en español → lista de visemas con su peso (unidades de tiempo). */
export function visemasPalabra(palabra) {
  let w = PLANO(String(palabra || '')).replace(/\d/g, (d) => ' ' + DIGITOS[+d] + ' ').replace(/[^a-z ]/g, '');
  w = w.replace(/ /g, '');
  if (!w) return [];
  w = w.replace(/qu([ei])/g, 'k$1').replace(/gu([ei])/g, 'g$1').replace(/ch/g, 'C').replace(/ll/g, 'y').replace(/rr/g, 'r').replace(/h/g, '');
  const out = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i], sig = w[i + 1];
    if (c === 'y' && sig && VOCAL[sig] && sig !== 'y') { out.push({ v: 'C', u: 0.6 }); continue; } // y consonante: ya, yo
    if (VOCAL[c]) { out.push({ v: VOCAL[c], u: 1 }); continue; }
    if (c === 'm' || c === 'b' || c === 'p' || c === 'v') { out.push({ v: 'MBP', u: 0.7 }); continue; }
    if (c === 'f') { out.push({ v: 'FV', u: 0.7 }); continue; }
    out.push({ v: 'C', u: 0.55 });
  }
  // dos iguales seguidas se funden (más natural y menos parpadeo)
  const fundido = [];
  for (const s of out) { const p = fundido[fundido.length - 1]; if (p && p.v === s.v) p.u += s.u * 0.6; else fundido.push({ ...s }); }
  return fundido;
}

/** Línea de tiempo de una frase: segmentos {v, u0, u1, palabra} en unidades, palabras {i0, i1, u0, u1} con su posición
 *  en el texto (charIndex de la voz) y pausas en comas y puntos. total = unidades de toda la frase. */
export function lineaTiempo(frase) {
  const texto = String(frase || '');
  const segs = [], palabras = [];
  let u = 0;
  const re = /[A-Za-zÀ-ÿñÑ0-9]+|[,;:.!?…»]/g;
  let m;
  while ((m = re.exec(texto))) {
    const t = m[0];
    if (/^[,;:.!?…»]$/.test(t)) { const pausa = t === ',' ? 2 : (t === '»' ? 0 : 3); if (pausa) { segs.push({ v: 'X', u0: u, u1: u + pausa, palabra: -1 }); u += pausa; } continue; }
    const vs = visemasPalabra(t);
    if (!vs.length) continue;
    const k = palabras.length;
    const p = { i0: m.index, i1: m.index + t.length, u0: u, u1: u, texto: t };
    for (const s of vs) { segs.push({ v: s.v, u0: u, u1: u + s.u, palabra: k }); u += s.u; }
    p.u1 = u;
    palabras.push(p);
    segs.push({ v: 'X', u0: u, u1: u + 0.35, palabra: -1 }); u += 0.35; // micro-cierre entre palabras
  }
  return { segs, palabras, total: u, texto };
}

/** Visema en el instante u (unidades). Fuera de la frase: reposo. */
export function visemaEn(lt, u) {
  if (!lt || !(u >= 0) || u >= lt.total) return 'X';
  let lo = 0, hi = lt.segs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, s = lt.segs[mid];
    if (u < s.u0) hi = mid - 1; else if (u >= s.u1) lo = mid + 1; else return s.v;
  }
  return 'X';
}

/** Índice de la palabra que empieza en charIndex (evento boundary de la voz), o la última que empiece antes. */
export function palabraEnChar(lt, charIndex) {
  const c = Number(charIndex) || 0;
  let k = -1;
  for (let i = 0; i < lt.palabras.length; i++) { if (lt.palabras[i].i0 <= c) k = i; else break; }
  return k;
}

/** Milisegundos por unidad para el modo texto (ritmo de habla español medio ≈ 12–14 sonidos por segundo). */
export const MS_UNIDAD = 78;
export function duracionMs(lt, rate = 1) { return Math.round(lt.total * MS_UNIDAD / (Number(rate) > 0 ? Number(rate) : 1)); }

/** Volumen 0..1 de un audio (amplitud) → visema. Para un <audio> futuro con Web Audio. */
export function visemaPorAmplitud(nivel) {
  const n = Number(nivel) || 0;
  if (n < 0.04) return 'X';
  if (n < 0.12) return 'C';
  if (n < 0.22) return 'E';
  return 'A';
}

/** Reloj de la boca: modo 'texto' (estimado) o 'voz' (realineado por palabras). */
export function nuevoReloj(lt, ahoraMs, msUnidad = MS_UNIDAD) {
  return { lt, t0: ahoraMs, msU: msUnidad, ultPal: -1, ultMs: 0, palabras: 0 };
}
/** Evento de palabra de la voz: la palabra k empieza AHORA; se corrige el ritmo con lo medido. */
export function alinear(r, charIndex, ahoraMs) {
  const k = palabraEnChar(r.lt, charIndex);
  if (k < 0) return r;
  const p = r.lt.palabras[k];
  if (r.ultPal >= 0 && k > r.ultPal) {
    const du = p.u0 - r.lt.palabras[r.ultPal].u0;
    const medido = (ahoraMs - r.ultMs) / du;
    if (du > 0 && medido > 20 && medido < 400) r.msU = Math.round(r.msU * 0.5 + medido * 0.5);
  }
  r.t0 = ahoraMs - p.u0 * r.msU;
  r.ultPal = k; r.ultMs = ahoraMs; r.palabras += 1;
  return r;
}
/** Visema del reloj en este instante. Al pasarse del final de la palabra en curso en modo voz, se cierra hasta la siguiente. */
export function visemaReloj(r, ahoraMs, finVoz) {
  if (!r || finVoz) return 'X';
  const u = (ahoraMs - r.t0) / r.msU;
  return visemaEn(r.lt, u);
}

/** Color del hueco de la boca: el píxel más oscuro de la línea de la boca original. */
export function colorBoca(datos, boca) {
  let best = null, bl = 1e9;
  const lado = Math.round(Math.sqrt(datos.length / 4)) || 128;
  for (let x = boca.cx - (boca.w >> 1); x <= boca.cx + (boca.w >> 1); x++) {
    for (let y = boca.cy - 1; y <= boca.cy + 1; y++) {
      const i = (y * lado + x) * 4, l = datos[i] + datos[i + 1] + datos[i + 2];
      if (l < bl) { bl = l; best = [datos[i], datos[i + 1], datos[i + 2]]; }
    }
  }
  const [r, g, b] = best || [40, 14, 10];
  return 'rgb(' + Math.round(r * 0.7) + ',' + Math.round(g * 0.6) + ',' + Math.round(b * 0.6) + ')';
}

/** Pinta el retrato (img LADO×LADO) con la boca en la forma v. colores = { hueco, labio } (de colorBoca). */
export function pintarBoca(ctx, img, boca, v, colores) {
  const f = VISEMAS[v] || VISEMAS.X;
  const N = (ctx.canvas && ctx.canvas.width) || 128, k = N / 128;   // desplazamientos de la boca escalados al lienzo
  const px = (n) => Math.round(n * k);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, N, N);
  ctx.drawImage(img, 0, 0, N, N);
  if (!boca || v === 'X') return;
  const { cx, cy, w } = boca;
  const hueco = (colores && colores.hueco) || '#2a0d0a';
  if (v === 'MBP') {
    // labios apretados: la raya de la boca se tapa con el tono del labio y queda una línea fina
    const hw = Math.round(w * f.ancho / 2);
    ctx.fillStyle = (colores && colores.labio) || '#7a3428';
    ctx.fillRect(cx - hw, cy - px(1), hw * 2 + 1, px(2));
    ctx.fillStyle = hueco; ctx.fillRect(cx - hw + 1, cy, hw * 2 - 1, px(1));
    return;
  }
  const d = px(f.drop);
  // mandíbula: lo que hay debajo de la boca baja d píxeles dentro de un óvalo
  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx + 0.5, cy + 7 * k, w / 2 + 4 * k, 10 * k, 0, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(img, 0, cy, N, N - cy, 0, cy + d, N, N - cy);
  ctx.restore();
  // hueco de la boca, fila a fila, con las esquinas redondeadas
  const hwMax = Math.max(1, Math.round(w * f.ancho / 2));
  for (let r = 0; r <= d; r++) {
    const borde = (r === 0 || r === d) && d > 0 ? px(f.ancho < 0.7 ? 1 : 2) : 0;
    const hw = Math.max(1, hwMax - borde);
    ctx.fillStyle = hueco; ctx.fillRect(cx - hw, cy + r, hw * 2 + 1, 1);
    if (f.dientes && r === (v === 'FV' ? d : 0)) { ctx.fillStyle = '#e9dfcc'; ctx.fillRect(cx - hw + 1, cy + r, Math.max(1, hw * 2 - 1), 1); }
  }
}
