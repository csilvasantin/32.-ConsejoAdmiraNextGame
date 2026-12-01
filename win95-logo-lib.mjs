/** Logo de fondo Admira95: centrado en el escritorio y con estela de cuadrados
 *  al estilo del arranque de Windows 95 (Carlos t1479u, 01-12-2026).
 *  No se copia la bandera de 4 colores de Microsoft (marca registrada):
 *  el paño es el cuadro verde con la nube de Admira, ondeado; la estela
 *  usa la paleta Admira (verdes y grises). */

export const VB_W = 1000;
export const VB_H = 700;
export const PALETA = Object.freeze({
  bandera: '#679243',
  sombra: '#4a6e30',
  luz: '#7eab4e',
  filas: Object.freeze(['#2f4a22', '#679243', '#8faa78', '#c8d0c4']),
  trazo: '#000000',
  nube: '#ffffff',
});

/** Colores de la bandera registrada de Microsoft: no deben aparecer en el logo. */
export const COLORES_MICROSOFT = Object.freeze(['#F25022', '#7FBA00', '#00A4EF', '#FFB900', '#F1511B', '#80C800', '#00A4EF', '#FFB900']);

const N_FILAS = 4;
const N_COLS = 12;

function mapa(u, v) {
  const wave = Math.sin((u - 0.08) * Math.PI * 1.38) * (48 + 96 * u * u);
  const ripple = Math.sin(u * Math.PI * 2.15 + 0.9) * 14 * u;
  const s = 0.18 + 0.82 * Math.pow(Math.max(0, u), 1.12);
  const x = 40 + u * 800;
  const y = 236 + (v - 0.5) * 290 * s - wave - ripple;
  return { x, y, s };
}

function bezier(p0, p1, p2, p3, t) {
  const m = 1 - t;
  return {
    x: m * m * m * p0.x + 3 * m * m * t * p1.x + 3 * m * t * t * p2.x + t * t * t * p3.x,
    y: m * m * m * p0.y + 3 * m * m * t * p1.y + 3 * m * t * t * p2.y + t * t * t * p3.y,
  };
}

function flattenCubic(p0, p1, p2, p3, steps) {
  const out = [];
  for (let i = 0; i <= steps; i++) out.push(bezier(p0, p1, p2, p3, i / steps));
  return out;
}

/** Estela: cuadrados en filas, más pequeños y más separados a la izquierda, curvos con la onda. */
export function estelaCuadros() {
  const out = [];
  for (let c = 0; c < N_COLS; c++) {
    const t = c / (N_COLS - 1);
    const u = 0.045 + Math.pow(t, 0.70) * 0.575;
    const size = 3.8 + t * 22.5;
    for (let r = 0; r < N_FILAS; r++) {
      const v = (r + 0.5) / N_FILAS;
      if (c < 3 && (r + c) % 3 === 0) continue;
      if (c === 0 && r === 0) continue;
      const p = mapa(u, v);
      const side = size * (0.72 + 0.45 * p.s);
      out.push({
        col: c, row: r, u, v,
        x: p.x, y: p.y, size: side,
        color: PALETA.filas[r],
        stroke: PALETA.trazo,
        sw: Math.max(1.3, side * 0.22),
      });
    }
  }
  return out;
}

function pts(arr) {
  return arr.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
}

function flagMesh(nu, nv) {
  const u0 = 0.625, u1 = 1;
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const row = [];
    const u = u0 + (u1 - u0) * (i / nu);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      row.push({ ...mapa(u, v), u, v });
    }
    grid.push(row);
  }
  return grid;
}

function shadeForU(u) {
  const w = Math.sin((u - 0.12) * Math.PI * 1.32);
  if (w > 0.35) return PALETA.luz;
  if (w < -0.15) return PALETA.sombra;
  return PALETA.bandera;
}

const CLOUD_UV = [
  [0.4662,0.0000], [0.4211,0.0241], [0.3759,0.0482], [0.3308,0.0843], [0.2857,0.1446], [0.2406,0.2169],
  [0.2030,0.2530], [0.1579,0.2651], [0.1128,0.3012], [0.0677,0.3494], [0.0301,0.4217], [0.0075,0.4940],
  [0.0000,0.5663], [0.0000,0.6386], [0.0075,0.7108], [0.0301,0.7831], [0.0677,0.8554], [0.1128,0.9157],
  [0.1579,0.9398], [0.2030,0.9518], [0.2481,0.9398], [0.2932,0.9277], [0.3383,0.9277], [0.3835,0.9639],
  [0.4286,0.9880], [0.4737,1.0000], [0.5188,1.0000], [0.5639,0.9880], [0.6090,0.9639], [0.6541,0.9398],
  [0.6992,0.9157], [0.7444,0.9398], [0.7895,0.9518], [0.8346,0.9398], [0.8797,0.9157], [0.9248,0.8675],
  [0.9624,0.7952], [0.9850,0.7229], [1.0000,0.6506], [1.0000,0.5783], [0.9925,0.5060], [0.9774,0.4337],
  [0.9398,0.3614], [0.8947,0.3012], [0.8496,0.2651], [0.8045,0.2530], [0.7594,0.2289], [0.7218,0.1566],
  [0.6767,0.0964], [0.6316,0.0482], [0.5865,0.0241], [0.5414,0.0120], [0.4962,0.0000], [0.4737,0.0000],
];

function cloudPathOnFlag() {
  const u0 = 0.625, u1 = 1, mx = 0.16, my = 0.18;
  return CLOUD_UV.map(([x, y]) => {
    const u = u0 + (mx + x * (1 - 2 * mx)) * (u1 - u0);
    const v = my + y * (1 - 2 * my);
    return mapa(u, v);
  });
}

function bboxOf(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  points.forEach((p) => {
    const x = p.x, y = p.y;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  });
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Medida y posición del arte para que el logo quede centrado en el escritorio. */
export function medidaLogo({ deskW, deskH } = {}) {
  const W = Math.max(1, Number(deskW) || 640);
  const H = Math.max(1, Number(deskH) || 452);
  const k = Math.min(W, H);
  let width = Math.round(k * 0.56);
  if (width > W * 0.72) width = Math.round(W * 0.72);
  let height = Math.round(width * (VB_H / VB_W));
  if (height > H * 0.72) {
    height = Math.round(H * 0.72);
    width = Math.round(height * (VB_W / VB_H));
  }
  width = Math.max(160, width);
  height = Math.round(width * (VB_H / VB_W));
  const left = (W - width) / 2;
  const top = (H - height) / 2;
  return {
    width, height, left, top,
    cx: left + width / 2, cy: top + height / 2,
    deskCx: W / 2, deskCy: H / 2,
  };
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}

export function logoSVG({ txt = '#ffffff', sub = '#d8f4f4', id = 'agWall' } = {}) {
  const squares = estelaCuadros();
  const grid = flagMesh(16, 8);
  const nu = grid.length - 1, nv = grid[0].length - 1;
  const peri = [];
  for (let i = 0; i <= nu; i++) peri.push(grid[i][0]);
  for (let j = 1; j <= nv; j++) peri.push(grid[nu][j]);
  for (let i = nu - 1; i >= 0; i--) peri.push(grid[i][nv]);
  for (let j = nv - 1; j >= 1; j--) peri.push(grid[0][j]);
  const fill = `<polygon points="${pts(peri)}" fill="${PALETA.bandera}"/>`;
  const hi = [];
  for (let i = 0; i <= nu; i++) hi.push(grid[i][0]);
  for (let i = nu; i >= 0; i--) hi.push(grid[i][Math.max(1, Math.round(nv * 0.38))]);
  const highlight = `<polygon points="${pts(hi)}" fill="${PALETA.luz}" fill-opacity="0.28"/>`;
  const border = `<polygon points="${pts(peri)}" fill="none" stroke="${PALETA.trazo}" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/>`;

  const cloud = cloudPathOnFlag();
  const cloudD = cloud.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ') + ' Z';
  const midS = mapa(0.82, 0.5).s;
  const cloudSw = (6.2 + 8 * midS).toFixed(1);
  const cloudEl = `<path d="${cloudD}" fill="none" stroke="${PALETA.nube}" stroke-width="${cloudSw}" stroke-linejoin="round" stroke-linecap="round"/>`;

  let sq = '';
  squares.forEach((q) => {
    const x = q.x - q.size / 2, y = q.y - q.size / 2;
    sq += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${q.size.toFixed(1)}" height="${q.size.toFixed(1)}" fill="${q.color}" stroke="${q.stroke}" stroke-width="${q.sw.toFixed(2)}" stroke-linejoin="miter"/>`;
  });

  const flagRight = grid[nu][Math.floor(nv / 2)];
  const flagBottom = Math.max(...peri.map((p) => p.y));
  const textY = flagBottom + 86;
  const textX = 318;
  const words = `<text x="${textX}" y="${(textY - 78).toFixed(1)}" font-family="Arial,Helvetica,sans-serif" font-style="italic" font-weight="700" font-size="28" fill="${esc(txt)}">AdmiraNeXT</text>`
    + `<text x="${textX}" y="${(textY).toFixed(1)}" font-family="Arial Black,Arial,Helvetica,sans-serif" font-style="italic" font-weight="900" font-size="92" letter-spacing="-2" fill="${esc(txt)}">Admira</text>`
    + `<text x="${textX + 348}" y="${(textY + 8).toFixed(1)}" font-family="Arial Black,Arial,Helvetica,sans-serif" font-style="italic" font-weight="900" font-size="128" letter-spacing="-3" fill="${esc(sub)}">95</text>`;

  const allPts = squares.flatMap((q) => [
    { x: q.x - q.size / 2, y: q.y - q.size / 2 },
    { x: q.x + q.size / 2, y: q.y + q.size / 2 },
  ]).concat(peri).concat([
    { x: textX, y: textY - 110 },
    { x: textX + 540, y: textY + 30 },
  ]);
  const bb = bboxOf(allPts);
  const pad = 18;
  const vx = bb.x - pad, vy = bb.y - pad, vw = bb.w + pad * 2, vh = bb.h + pad * 2;

  const fid = esc(id || 'agWall');
  return `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Admira 95" data-logo="admira95">`
    + `<title>Admira 95</title>`
    + `<defs><filter id="${fid}-sh" x="-8%" y="-8%" width="120%" height="125%"><feDropShadow dx="3" dy="4" stdDeviation="1.2" flood-color="#000" flood-opacity=".28"/></filter></defs>`
    + `<g filter="url(#${fid}-sh)">`
    + sq + fill + highlight + border + cloudEl + words
    + `</g></svg>`;
}

export { mapa as mapaLogo, N_FILAS, N_COLS };
