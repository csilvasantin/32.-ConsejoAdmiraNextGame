/**
 * Demo Matrix (Inicio > Documentos): secuencia guiada hasta Deus Ex Machina
 * y colores del campo Ejecutar en tema Matrix (WCAG AA).
 *
 * Carlos 28-nov-2026: al elegir Demo Matrix se aplica el entorno, se abre
 * Inicio → Ejecutar y se teclea «Deus Ex Machina» (grafía correcta; «Deux
 * Ex Machina» también abre, como hoy). Escape cancela. Reduced-motion
 * acorta esperas, mismo resultado.
 */
export const DEMO_MATRIX_ID = 'matrix';
export const DEMO_MATRIX_LABEL = 'Demo Matrix';
export const DEMO_MATRIX_ACTION = 'demo-matrix';
export const DEUS_EX_MACHINA_TEXT = 'Deus Ex Machina';

/** Campo Ejecutar en Matrix: negro + verde brillante #3f6. */
export const RUN_INPUT_BG = '#000000';
export const RUN_INPUT_FG = '#33ff66';

function srgbChannel(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function hexToRgb(hex) {
  let h = String(hex || '').trim().replace(/^#/, '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length !== 6) return null;
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function relativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return 0.2126 * srgbChannel(rgb[0]) + 0.7152 * srgbChannel(rgb[1]) + 0.0722 * srgbChannel(rgb[2]);
}

/** Contraste WCAG 2.x (AA de texto exige ≥ 4.5:1). */
export function contrastRatio(fg, bg) {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return (hi + 0.05) / (lo + 0.05);
}

export const RUN_INPUT_CONTRAST = contrastRatio(RUN_INPUT_FG, RUN_INPUT_BG);

export function prefersReducedMotion(opts) {
  if (opts && Object.prototype.hasOwnProperty.call(opts, 'reducedMotion')) return !!opts.reducedMotion;
  const mm = opts && opts.matchMedia;
  if (typeof mm === 'function') {
    try { return !!mm('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try { return !!window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  return false;
}

/**
 * Tiempos de la secuencia (ms). Con reduced-motion se acorta, no se omiten pasos.
 */
export function demoMatrixTimings(reduced) {
  if (reduced) {
    return Object.freeze({
      afterTheme: 40,
      afterMenu: 40,
      afterHover: 60,
      typeMs: 16,
      typeJitter: 0,
      afterType: 40,
      afterOk: 80,
      afterPills: 80,
      ghostMoveMs: 1,
    });
  }
  return Object.freeze({
    afterTheme: 520,
    afterMenu: 380,
    afterHover: 720,
    typeMs: 110,
    typeJitter: 70,
    afterType: 420,
    afterOk: 700,
    afterPills: 800,
    ghostMoveMs: 0,
  });
}

/** Pasos de la demo guiada, en orden. */
export function demoMatrixSteps() {
  return Object.freeze([
    'theme-matrix',
    'open-start',
    'hover-run',
    'open-run-dlg',
    'type-deus',
    'accept',
    'pills-red',
  ]);
}
