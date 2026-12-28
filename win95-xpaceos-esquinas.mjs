/**
 * win95-xpaceos-esquinas.mjs — ajuste fino de las 4 esquinas de cada máscara de pantalla en modo Plantilla
 * (Carlos, 28-12-2026 12:41: «igual que hicimos en Callao City Light… mover las esquinas»).
 *
 * Cada elemento puede guardar `esquinas`: [tl, tr, br, bl], cada una [x, y] en las mismas coordenadas del plano
 * que x, y, ancho, alto. Sin `esquinas`, se derivan del rectángulo.
 * La homografía lleva el rectángulo del elemento (0,0)-(w,h) a sus 4 esquinas y se escribe como matrix3d().
 */
import { huella } from "./win95-xpaceos-lib.mjs?v=20261228-renombrar1";

export const ESQUINAS = Object.freeze(["tl", "tc", "tr", "br", "bc", "bl"]);

const medio = (a, b) => [Math.round(((a[0] + b[0]) / 2) * 10) / 10, Math.round(((a[1] + b[1]) / 2) * 10) / 10];

/** 4 puntos antiguos [tl, tr, br, bl] → 6 puntos [tl, tc, tr, br, bc, bl]. */
export function aSeisPuntos(c) {
  if (!Array.isArray(c)) return null;
  const ok = (p) => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]);
  if (c.length === 6 && c.every(ok)) return c.map((p) => [Math.round(+p[0] * 10) / 10, Math.round(+p[1] * 10) / 10]);
  if (c.length === 4 && c.every(ok)) {
    const [tl, tr, br, bl] = c.map((p) => [+p[0], +p[1]]);
    return [tl, medio(tl, tr), tr, br, medio(bl, br), bl].map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
  }
  return null;
}

export function esquinasDe(e) {
  const t = huella(e);
  const x = +e.x || 0, y = +e.y || 0;
  const rect = aSeisPuntos([[x, y], [x + t.w, y], [x + t.w, y + t.h], [x, y + t.h]]);
  return aSeisPuntos(e?.esquinas) || rect;
}
export const tieneEsquinas = (e) => !!aSeisPuntos(e?.esquinas);

export function limpiarEsquinas(c) {
  return aSeisPuntos(c);
}

export function cajaDeEsquinas(c) {
  const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
}

/** Mueve las esquinas con el elemento (arrastre normal o en bloque). */
export function trasladarEsquinas(e, dx, dy) {
  if (!tieneEsquinas(e)) return e;
  return { ...e, esquinas: esquinasDe(e).map((p) => [Math.round((p[0] + dx) * 10) / 10, Math.round((p[1] + dy) * 10) / 10]) };
}

/** Escala las esquinas igual que el rectángulo al cambiar tamaño con − / +. */
export function escalarEsquinas(antes, despues) {
  if (!tieneEsquinas(antes)) return despues;
  const a = huella(antes), b = huella(despues);
  const fx = a.w ? b.w / a.w : 1, fy = a.h ? b.h / a.h : 1;
  return { ...despues, esquinas: esquinasDe(antes).map((p) => [Math.round((despues.x + (p[0] - antes.x) * fx) * 10) / 10, Math.round((despues.y + (p[1] - antes.y) * fy) * 10) / 10]) };
}

/** Fija una esquina y ajusta el rectángulo del elemento a la caja de las 4 esquinas. */
export function fijarEsquina(e, indice, x, y) {
  const c = esquinasDe(e).map((p) => [...p]);
  c[indice] = [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  const caja = cajaDeEsquinas(c);
  return { ...e, esquinas: c, x: Math.round(caja.x), y: Math.round(caja.y), ancho: Math.max(4, Math.round(caja.ancho)), alto: Math.max(4, Math.round(caja.alto)) };
}

export function quitarEsquinas(d) {
  return { ...d, elementos: d.elementos.map((e) => { const n = { ...e }; delete n.esquinas; return n; }) };
}

/**
 * Homografía que lleva el rectángulo (0,0),(w,0),(w,h),(0,h) a `dst` (tl, tr, br, bl), en coordenadas
 * relativas a la caja del elemento. Devuelve [a,b,c,d,e,f,g,h] o null si es degenerada.
 */
export function homografia(w, h, dst) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  // Eliminación gaussiana con pivote parcial.
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < 1e-12) return null;
    [A[col], A[piv]] = [A[piv], A[col]]; [b[col], b[piv]] = [b[piv], b[col]];
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let k = col; k < 8; k++) A[r][k] -= f * A[col][k];
      b[r] -= f * b[col];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

export function aplicarHomografia(H, x, y) {
  const [a, b, c, d, e, f, g, h] = H;
  const w = g * x + h * y + 1;
  return [(a * x + b * y + c) / w, (d * x + e * y + f) / w];
}

export function matrix3d(H) {
  if (!H) return "";
  const [a, b, c, d, e, f, g, h] = H;
  const n = (v) => (Math.abs(v) < 1e-10 ? 0 : +v.toFixed(8));
  return "matrix3d(" + [n(a), n(d), 0, n(g), n(b), n(e), 0, n(h), 0, 0, 1, 0, n(c), n(f), 0, 1].join(",") + ")";
}

/**
 * Transformación CSS para un elemento ya colocado en su caja (left, top, width, height en px del área).
 * `esc` es la escala del plano. Devuelve "" si no hay esquinas propias.
 */
export function transformacionEsquinas(e, esc, cajaPx) {
  if (!tieneEsquinas(e)) return "";
  const c = esquinasDe(e);
  const caja = cajaDeEsquinas(c);
  const left = cajaPx ? cajaPx.left : 0;
  const top = cajaPx ? cajaPx.top : 0;
  const w = Math.max(1, cajaPx ? cajaPx.w : caja.ancho * esc.k);
  const h = Math.max(1, cajaPx ? cajaPx.h : caja.alto * esc.k);
  const dst = c.map((p) => [esc.ox + p[0] * esc.k - left, esc.oy + p[1] * esc.k - top]);
  if (!cajaPx) {
    const d0 = c.map((p) => [(p[0] - caja.x) * esc.k, (p[1] - caja.y) * esc.k]);
    return matrix3d(homografia(Math.max(1, caja.ancho * esc.k), Math.max(1, caja.alto * esc.k), d0));
  }
  return matrix3d(homografia(w, h, dst));
}

/** Homografía de un cuadrilátero origen cualquiera a otro destino. */
export function homografiaQuad(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < 1e-12) return null;
    [A[col], A[piv]] = [A[piv], A[col]]; [b[col], b[piv]] = [b[piv], b[col]];
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let k = col; k < 8; k++) A[r][k] -= f * A[col][k];
      b[r] -= f * b[col];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

/**
 * Dos mitades: izquierda [TL, TC, BC, BL] y derecha [TC, TR, BR, BC].
 * `cajaPx` es la caja colocada del elemento (left, top, w, h) en px del área.
 */
export function mallasDe(e, esc, cajaPx) {
  if (!tieneEsquinas(e)) return null;
  const c = esquinasDe(e);
  const left = cajaPx.left, top = cajaPx.top;
  const w = Math.max(1, cajaPx.w), h = Math.max(1, cajaPx.h);
  const P = (p) => [esc.ox + p[0] * esc.k - left, esc.oy + p[1] * esc.k - top];
  const [tl, tc, tr, br, bc, bl] = c.map(P);
  const izq = matrix3d(homografiaQuad([[0, 0], [w / 2, 0], [w / 2, h], [0, h]], [tl, tc, bc, bl]));
  const der = matrix3d(homografiaQuad([[w / 2, 0], [w, 0], [w, h], [w / 2, h]], [tc, tr, br, bc]));
  return { izq, der, puntos: c };
}

export function centroide(c) {
  const n = c.length || 1;
  return [c.reduce((s, p) => s + p[0], 0) / n, c.reduce((s, p) => s + p[1], 0) / n];
}
