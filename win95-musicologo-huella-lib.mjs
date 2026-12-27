/**
 * Huella acústica propia (Carlos, 27-12-2026: siempre soluciones gratuitas). La misma idea que Shazam, sin servicios externos:
 * se buscan los picos del espectro, se unen por parejas (frecuencia, frecuencia, tiempo entre ambas) y se mira si muchas parejas
 * caen con el mismo desfase dentro de una canción conocida. Corre en el navegador: el audio no sale del equipo.
 *
 * Índice (binario): parejas ordenadas por clave + instante en una línea de tiempo única donde las canciones van una tras otra.
 */
export const SR_HUELLA = 8000;
const N = 1024, SALTO = 256, BINS = 448; // hasta 3,5 kHz: lo que sobrevive a un altavoz y al micrófono
const VEC_F = 9, VEC_T = 7, DT_MAX = 63, DF_MAX = 63;
export const CUADROS_SEG = SR_HUELLA / SALTO;
const MARCA = 0x31485541; // «AUH1»

const VENTANA = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const COS = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N));
const SEN = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / N));
const INV = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= ((i >> b) & 1) << (9 - b); return r; });

function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = INV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let t = 2; t <= N; t <<= 1) {
    const m = t >> 1, paso = N / t;
    for (let i = 0; i < N; i += t) {
      for (let k = 0, w = 0; k < m; k++, w += paso) {
        const a = i + k, b = a + m, xr = re[b] * COS[w] - im[b] * SEN[w], xi = re[b] * SEN[w] + im[b] * COS[w];
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}

/** Picos del espectro [cuadro, frecuencia], como mucho `porSegundo`, los que más destacan de su entorno. */
export function picos(pcm, porSegundo = 20) {
  const T = Math.floor((pcm.length - N) / SALTO) + 1;
  if (T < 8) return [];
  const mag = new Float32Array(T * BINS), re = new Float32Array(N), im = new Float32Array(N);
  let tope = -Infinity;
  for (let t = 0; t < T; t++) {
    const o = t * SALTO;
    for (let i = 0; i < N; i++) { re[i] = pcm[o + i] * VENTANA[i]; im[i] = 0; }
    fft(re, im);
    for (let f = 0; f < BINS; f++) { const v = Math.log(re[f] * re[f] + im[f] * im[f] + 1e-9); mag[t * BINS + f] = v; if (v > tope) tope = v; }
  }
  const suelo = tope - 13; // unos 56 dB bajo el máximo
  const grupos = new Map(), acum = new Float64Array(BINS + 1);
  for (let t = 0; t < T; t++) {
    const fila = t * BINS;
    for (let f = 0; f < BINS; f++) acum[f + 1] = acum[f] + mag[fila + f];
    for (let f = 6; f < BINS - 2; f++) {
      const v = mag[fila + f];
      if (v < suelo || v <= mag[fila + f - 1] || v < mag[fila + f + 1]) continue;
      const f0 = Math.max(0, f - VEC_F), f1 = Math.min(BINS - 1, f + VEC_F);
      let max = true;
      for (let d = 0; d <= VEC_T && max; d++) {
        for (const s of d ? [t - d, t + d] : [t]) {
          if (s < 0 || s >= T) continue;
          const g = s * BINS;
          for (let k = f0; k <= f1; k++) if (mag[g + k] > v) { max = false; break; }
          if (!max) break;
        }
      }
      if (!max) continue;
      const a = Math.max(0, f - 40), b = Math.min(BINS, f + 41);
      const p = [t, f, v - (acum[b] - acum[a]) / (b - a)];
      const s = Math.floor(t / CUADROS_SEG);
      if (!grupos.has(s)) grupos.set(s, []);
      grupos.get(s).push(p);
    }
  }
  const out = [];
  for (const g of grupos.values()) out.push(...g.sort((x, y) => y[2] - x[2]).slice(0, porSegundo));
  return out.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
}

/** Parejas de picos: [clave, cuadro] seguidos en un Uint32Array. */
export function parejas(lista, porPico = 5) {
  const out = [];
  for (let i = 0; i < lista.length; i++) {
    const [t, f] = lista[i];
    let n = 0;
    for (let j = i + 1; j < lista.length && n < porPico; j++) {
      const dt = lista[j][0] - t, df = lista[j][1] - f;
      if (dt < 2) continue;
      if (dt > DT_MAX) break;
      if (df > DF_MAX || df < -DF_MAX) continue;
      out.push(((f << 13) | ((df + 64) << 6) | dt) >>> 0, t);
      n++;
    }
  }
  return Uint32Array.from(out);
}

export const DENSIDAD_INDICE = { picos: 16, parejas: 4 };
export const DENSIDAD_CONSULTA = { picos: 26, parejas: 10 };

/** Une las huellas de todas las canciones: [{titulo, artista, parejas, cuadros}] → ArrayBuffer. */
export function construirIndice(canciones) {
  let total = 0;
  for (const c of canciones) total += c.parejas.length / 2;
  const orden = new Float64Array(total), fichas = [];
  let o = 0, base = 0;
  for (const c of canciones) {
    for (let i = 0; i < c.parejas.length; i += 2) orden[o++] = c.parejas[i] * 4194304 + (c.parejas[i + 1] + base);
    fichas.push({ t: c.titulo, a: c.artista || "", d: base, h: base + c.cuadros });
    base += c.cuadros + 256;
  }
  if (base >= 4194304) throw new Error("índice demasiado largo");
  orden.sort();
  const cab = new TextEncoder().encode(JSON.stringify(fichas));
  const ini = 12 + Math.ceil(cab.length / 4) * 4;
  const buf = new ArrayBuffer(ini + total * 8), v = new DataView(buf);
  v.setUint32(0, MARCA, true); v.setUint32(4, cab.length, true); v.setUint32(8, total, true);
  new Uint8Array(buf, 12, cab.length).set(cab);
  const claves = new Uint32Array(buf, ini, total), tiempos = new Uint32Array(buf, ini + total * 4, total);
  for (let i = 0; i < total; i++) { claves[i] = Math.floor(orden[i] / 4194304); tiempos[i] = orden[i] % 4194304; }
  return buf;
}

export function abrirIndice(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 12 || v.getUint32(0, true) !== MARCA) throw new Error("índice de huellas no válido");
  const nCab = v.getUint32(4, true), total = v.getUint32(8, true), ini = 12 + Math.ceil(nCab / 4) * 4;
  return {
    canciones: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 12, nCab))),
    claves: new Uint32Array(buf, ini, total),
    tiempos: new Uint32Array(buf, ini + total * 4, total),
  };
}

function primera(claves, k) {
  let a = 0, b = claves.length;
  while (a < b) { const m = (a + b) >> 1; if (claves[m] < k) a = m + 1; else b = m; }
  return a;
}

const claveNombre = (c) => (c.t + "|" + c.a).toLowerCase();

/** Busca un fragmento (PCM a 8 kHz): la canción con más parejas alineadas y cuánto le saca a la siguiente canción distinta. */
export function buscarHuella(pcm, idx) {
  const q = parejas(picos(pcm, DENSIDAD_CONSULTA.picos), DENSIDAD_CONSULTA.parejas);
  const votos = new Map();
  for (let i = 0; i < q.length; i += 2) {
    const k = q[i], t = q[i + 1];
    for (let j = primera(idx.claves, k); j < idx.claves.length && idx.claves[j] === k; j++) {
      const d = idx.tiempos[j] - t;
      votos.set(d, (votos.get(d) || 0) + 1);
    }
  }
  const mejorDe = new Map();
  for (const [d, n] of votos) {
    const v = n + (votos.get(d + 1) || 0);
    if (v < 3) continue;
    const m = d + (pcm.length / SALTO) / 2; // mitad del fragmento, en la línea de tiempo
    let a = 0, b = idx.canciones.length - 1;
    while (a < b) { const c = (a + b + 1) >> 1; if (idx.canciones[c].d <= m) a = c; else b = c - 1; }
    const c = idx.canciones[a];
    if (m < c.d || m > c.h) continue;
    const k = claveNombre(c), x = mejorDe.get(k);
    if (!x || v > x.votos) mejorDe.set(k, { titulo: c.t, artista: c.a, votos: v, d, segundo: Math.max(0, (d - c.d) / CUADROS_SEG) });
  }
  const orden = [...mejorDe.values()].sort((x, y) => y.votos - x.votos);
  if (!orden.length) return null;
  // ¿En cuántos segundos y tonos distintos coincide? Un ruido repetido da votos, pero siempre en el mismo sitio.
  let hasta = 0;
  const segs = new Set(), tonos = new Set(), picosQ = new Set();
  for (let i = 0; i < q.length; i += 2) {
    const k = q[i], t = q[i + 1];
    for (let j = primera(idx.claves, k); j < idx.claves.length && idx.claves[j] === k; j++) {
      const d = idx.tiempos[j] - t - orden[0].d;
      if (d === 0 || d === 1) { hasta = Math.max(hasta, t / CUADROS_SEG); segs.add(Math.floor(t / CUADROS_SEG)); tonos.add(k >>> 15); picosQ.add(t * 512 + (k >>> 13)); }
    }
  }
  const { d: _d, ...mejor } = orden[0];
  return { ...mejor, siguiente: orden[1] ? orden[1].votos : 0, segundos: segs.size, hasta, tonos: tonos.size, puntos: picosQ.size, parejas: q.length / 2, dura: pcm.length / SR_HUELLA };
}

/**
 * ¿Es esa canción? Medido con otra grabación de las mismas canciones, eco y ruido de sala: los aciertos claros coinciden en 6 tonos o más;
 * los falsos (hasta 19 votos con música que no está en el índice) repiten 1–4 tonos.
 */
export function huellaSegura(r) {
  return !!r && r.votos >= 10 && r.votos >= 2 * r.siguiente && r.tonos >= 6 && r.segundos >= 3;
}
export function huellaProbable(r) {
  return !!r && r.votos >= 6 && r.votos >= 1.5 * r.siguiente && r.tonos >= 5 && r.segundos >= 2;
}

/** Va recibiendo escuchas de una búsqueda: vale una segura, o dos probables de la misma canción que avanzan a la vez que el reloj. */
export function seguidorHuella() {
  let antes = null;
  return (r, inicioSeg) => {
    if (huellaSegura(r)) return r;
    if (!huellaProbable(r)) return null;
    const desfase = r.segundo - inicioSeg;
    if (antes && antes.titulo === r.titulo && Math.abs(antes.desfase - desfase) < 0.25 && inicioSeg + r.dura - antes.fin >= 2) return r;
    if (!antes || antes.titulo !== r.titulo || Math.abs(antes.desfase - desfase) >= 0.25) antes = { titulo: r.titulo, desfase, fin: inicioSeg + r.dura };
    return null;
  };
}
