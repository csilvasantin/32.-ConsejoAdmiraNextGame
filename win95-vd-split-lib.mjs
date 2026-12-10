/**
 * Separadores en «T» de la Demo Ventiladores del Win95 (Carlos, 10-dic-2026: «la T gris que separa al consejo de las
 * leyendas de los coetáneos también se tiene que poder resizear»).
 *   · Horizontal (row-resize): entre la tabla de consejeros (arriba) y los paneles de abajo → altura de la tabla.
 *   · Vertical (col-resize): entre «Leyendas · AdmiraNeXT01» y «Coetáneos · AdmiraNeXT05» → reparto del ancho.
 * Lógica pura (sin DOM): lectura/limpieza de lo guardado, límites y teclado. El DOM está en windows95/index.html.
 */
export const CLAVE_SPLIT = 'admira:ventiladores:split';
export const TABLA_MIN = 60;          // px: altura mínima de la tabla
export const INFERIOR_MIN = 140;      // px: lo que siempre queda para los paneles de abajo
export const COL_MIN = 140;           // px: ancho mínimo de cada panel
export const GRIP = 6;                // px: grosor de la franja gris
export const PASO = 16;               // px por pulsación de flecha (Mayús = ×4)
export const SPLIT_DEFECTO = Object.freeze({ tabla: null, col: 0.5 });

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null));

/** Lo guardado en localStorage → {tabla: px|null, col: 0.15–0.85}. Basura → valores por defecto. */
export function leerSplit(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const t = num(o.tabla), c = num(o.col);
  return {
    tabla: t != null && t >= TABLA_MIN && t <= 4000 ? Math.round(t) : null,
    col: c != null && c >= 0.15 && c <= 0.85 ? Math.round(c * 1000) / 1000 : SPLIT_DEFECTO.col,
  };
}

/** Altura de la tabla limitada: nunca menos de TABLA_MIN ni tanto que los paneles de abajo queden por debajo de INFERIOR_MIN.
 *  disponible = alto total que comparten tabla + paneles (px). */
export function limitarTabla(px, disponible) {
  const max = Math.max(TABLA_MIN, (Number(disponible) || 0) - INFERIOR_MIN);
  const v = num(px); if (v == null) return null;
  return Math.round(Math.max(TABLA_MIN, Math.min(max, v)));
}

/** Fracción del panel izquierdo (0–1) limitada para que ambos paneles tengan al menos COL_MIN px. ancho = ancho total (px). */
export function limitarCol(fr, ancho) {
  const w = Number(ancho) || 0, f = num(fr);
  if (f == null) return SPLIT_DEFECTO.col;
  if (w < COL_MIN * 2 + GRIP) return SPLIT_DEFECTO.col;     // no cabe: se queda al 50 %
  const util = w - GRIP, min = COL_MIN / util;
  return Math.round(Math.max(min, Math.min(1 - min, f)) * 1000) / 1000;
}

/** Arrastre: valor inicial + desplazamiento del puntero (px de pantalla) ÷ escala del escritorio. */
export function arrastrarTabla(inicio, dy, escala, disponible) { return limitarTabla((Number(inicio) || 0) + (Number(dy) || 0) / (Number(escala) || 1), disponible); }
export function arrastrarCol(inicioPx, dx, escala, ancho) {
  const util = (Number(ancho) || 0) - GRIP; if (util <= 0) return SPLIT_DEFECTO.col;
  return limitarCol(((Number(inicioPx) || 0) + (Number(dx) || 0) / (Number(escala) || 1)) / util, ancho);
}

/** Teclado en un separador: flechas, Inicio/Fin (extremos) y Retorno/Intro (restaurar). → {delta:px}|{restaurar:true}|{extremo:'min'|'max'}|null. */
export function teclaSeparador(key, vertical, shift) {
  const k = String(key || ''), p = PASO * (shift ? 4 : 1);
  if (k === 'Enter' || k === 'Escape') return { restaurar: true };
  if (k === 'Home') return { extremo: 'min' };
  if (k === 'End') return { extremo: 'max' };
  if (vertical) { if (k === 'ArrowLeft') return { delta: -p }; if (k === 'ArrowRight') return { delta: p }; }
  else { if (k === 'ArrowUp') return { delta: -p }; if (k === 'ArrowDown') return { delta: p }; }
  return null;
}

/** Valor para aria-valuenow (0–100): altura relativa de la tabla o reparto de la columna izquierda. */
export const porcentaje = (v, total) => (total > 0 ? Math.max(0, Math.min(100, Math.round((v / total) * 100))) : 0);
