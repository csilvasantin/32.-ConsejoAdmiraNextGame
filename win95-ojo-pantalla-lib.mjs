/**
 * win95-ojo-pantalla-lib.mjs — Idea #3298 de Steve Wozniak: «Ojo de pantalla».
 * Control visual automático por cámara (AdmiraNeXT01) de las pantallas de Callao:
 *   · Palacio de la Prensa (Vertical 05 · admiranext05-b · izquierda)
 *   · FNAC (Vertical 01 · admiranext01-b · derecha)
 *
 * Módulo puro compartido por el endpoint (/api/win95/ojo-pantalla) y la demo de Win95.
 * Sin IPs, MACs ni secretos.
 */

export const IDEA_OJO = Object.freeze({
  pieza: 3298,
  autor: 'Steve Wozniak',
  titulo: 'Ojo de pantalla',
  resumen: 'Vigilancia visual local de pantallas DOOH por cámara: detecta encendida/apagada, pantalla en negro, congelada y anomalías de brillo o contraste.',
});

export const PANTALLAS_OJO = Object.freeze([
  Object.freeze({
    id: 'palacio',
    nombre: 'Palacio de la Prensa',
    screen: 'admiranext05-b',
    etiqueta: 'Vertical 05 · Izquierda',
    lado: 'izquierda',
    // Cuadrilátero calibrado sobre fotograma real 1920x1080 de Creative Live! Cam Sync 1080p V2 (TL, TR, BR, BL)
    quad: Object.freeze([
      Object.freeze([0.1745, 0.3083]),
      Object.freeze([0.3526, 0.2917]),
      Object.freeze([0.3724, 0.8463]),
      Object.freeze([0.1964, 0.8500]),
    ]),
  }),
  Object.freeze({
    id: 'fnac',
    nombre: 'FNAC',
    screen: 'admiranext01-b',
    etiqueta: 'Vertical 01 · Derecha',
    lado: 'derecha',
    quad: Object.freeze([
      Object.freeze([0.4188, 0.2843]),
      Object.freeze([0.6057, 0.2648]),
      Object.freeze([0.6188, 0.8333]),
      Object.freeze([0.4406, 0.8426]),
    ]),
  }),
]);

export const IDS_PANTALLA = Object.freeze(['palacio', 'fnac']);
export const ONLINE_MS = 90_000;          // 90 s (el capturador sube cada ~20 s)
export const HISTORIAL_MS = 24 * 3600_000; // últimas 24 horas de estados (sin vídeo)
export const BUCKET_MS = 120_000;         // 1 punto cada 2 min (máx. 720 puntos en 24 h)
export const MAX_ALERTAS = 50;
export const MAX_IMG_BYTES = 260_000;

export const KV_ESTADO = 'win95:ojo-pantalla:estado:v1';
export const KV_HISTORIAL = 'win95:ojo-pantalla:historial:v1';
export const KV_ALERTAS = 'win95:ojo-pantalla:alertas:v1';
export const KV_CONFIG = 'win95:ojo-pantalla:config:v1';
export const KV_IMG_PREF = 'win95:ojo-pantalla:img:';
export const R2_IMG_PREF = 'ojo-pantalla/';

export const SEMAFOROS = new Set(['verde', 'amarillo', 'rojo', 'gris']);
export const ESTADOS = new Set(['ok', 'dudoso', 'congelada', 'negro', 'apagada', 'sin_senal']);

function clamp(n, min, max, fallback = min) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function textoLimpio(s, max = 140) {
  return String(s == null ? '' : s)
    .replace(/[^\p{L}\p{N} ,.+·:()%\/_-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function configPorDefecto() {
  const regiones = {};
  for (const p of PANTALLAS_OJO) {
    regiones[p.id] = p.quad.map(([x, y]) => [x, y]);
  }
  return { v: 1, intervaloSeg: 20, regiones };
}

export function validarQuad(q) {
  if (!Array.isArray(q) || q.length !== 4) return null;
  const out = [];
  for (const pt of q) {
    if (!Array.isArray(pt) || pt.length !== 2) return null;
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    out.push([Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]);
  }
  return out;
}

export function normalizarConfig(raw) {
  const base = configPorDefecto();
  if (!raw || typeof raw !== 'object') return base;
  const intervaloSeg = Math.round(clamp(raw.intervaloSeg, 10, 60, base.intervaloSeg));
  const regiones = { ...base.regiones };
  const src = raw.regiones && typeof raw.regiones === 'object' ? raw.regiones : {};
  for (const id of IDS_PANTALLA) {
    const q = validarQuad(src[id]);
    if (q) regiones[id] = q;
  }
  return { v: 1, intervaloSeg, regiones };
}

export function pantallaInfo(id) {
  return PANTALLAS_OJO.find((p) => p.id === id) || null;
}

export function etiquetaEstado(estado) {
  switch (estado) {
    case 'ok': return 'Encendida · OK';
    case 'dudoso': return 'Dudosa';
    case 'congelada': return 'Congelada';
    case 'negro': return 'Pantalla en negro';
    case 'apagada': return 'Apagada';
    default: return 'Sin señal';
  }
}

export function normalizarPantallaMuestra(raw, id) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const semaforo = SEMAFOROS.has(r.semaforo) ? r.semaforo : 'gris';
  const estado = ESTADOS.has(r.estado) ? r.estado : 'sin_senal';
  return {
    id,
    semaforo,
    estado,
    etiquetaEstado: etiquetaEstado(estado),
    brillo: Math.round(clamp(r.brillo, 0, 255, 0) * 10) / 10,
    contraste: Math.round(clamp(r.contraste, 0, 255, 0) * 10) / 10,
    pctNegro: Math.round(clamp(r.pctNegro, 0, 100, 0) * 10) / 10,
    saturacion: Math.round(clamp(r.saturacion, 0, 255, 0) * 10) / 10,
    diff: r.diff === null || r.diff === undefined ? null : Math.round(clamp(r.diff, 0, 255, 0) * 100) / 100,
    congeladaSeg: Math.round(clamp(r.congeladaSeg, 0, 86400, 0)),
    motivo: textoLimpio(r.motivo || etiquetaEstado(estado), 140),
  };
}

export function normalizarMuestra(raw, ahoraMs = Date.now()) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const ps = r.pantallas && typeof r.pantallas === 'object' ? r.pantallas : {};
  return {
    t: Number.isFinite(ahoraMs) ? Math.round(ahoraMs) : Date.now(),
    camara: textoLimpio(r.camara || 'Creative Live! Cam Sync 1080p V2', 80),
    resolucion: textoLimpio(r.resolucion || '1920x1080', 30),
    pantallas: {
      palacio: normalizarPantallaMuestra(ps.palacio, 'palacio'),
      fnac: normalizarPantallaMuestra(ps.fnac, 'fnac'),
    },
  };
}

export function camaraOnline(ultimoMs, ahoraMs = Date.now()) {
  return Boolean(ultimoMs && ahoraMs - ultimoMs >= 0 && ahoraMs - ultimoMs < ONLINE_MS);
}

const COD_SEM = { verde: 'v', amarillo: 'a', rojo: 'r', gris: 'g' };
const DEC_SEM = { v: 'verde', a: 'amarillo', r: 'rojo', g: 'gris' };

export function expandirSemaforo(c) {
  return DEC_SEM[c] || (SEMAFOROS.has(c) ? c : 'gris');
}

export function agregarHistorial(historialPrevio, muestra, ahoraMs = Date.now()) {
  const corte = ahoraMs - HISTORIAL_MS;
  const arr = Array.isArray(historialPrevio)
    ? historialPrevio.filter((x) => x && Number(x.t) >= corte)
    : [];
  const punto = {
    t: muestra.t,
    palacio: {
      s: COD_SEM[muestra.pantallas.palacio.semaforo] || 'g',
      e: muestra.pantallas.palacio.estado,
      b: Math.round(muestra.pantallas.palacio.brillo),
    },
    fnac: {
      s: COD_SEM[muestra.pantallas.fnac.semaforo] || 'g',
      e: muestra.pantallas.fnac.estado,
      b: Math.round(muestra.pantallas.fnac.brillo),
    },
  };
  const ult = arr[arr.length - 1];
  const cambio = ult && (ult.palacio.s !== punto.palacio.s || ult.fnac.s !== punto.fnac.s);
  if (ult && !cambio && (punto.t - ult.t) < BUCKET_MS) {
    arr[arr.length - 1] = punto;
  } else {
    arr.push(punto);
  }
  if (arr.length > 750) return arr.slice(arr.length - 750);
  return arr;
}

export function actualizarAlertas(alertasPrevias, muestraPrevia, muestraActual, ahoraMs = Date.now()) {
  const list = Array.isArray(alertasPrevias) ? alertasPrevias.slice(0, MAX_ALERTAS) : [];
  if (!muestraActual || !muestraActual.pantallas) return list;
  const nuevas = [];
  for (const id of IDS_PANTALLA) {
    const info = pantallaInfo(id);
    const cur = muestraActual.pantallas[id];
    const prev = muestraPrevia && muestraPrevia.pantallas ? muestraPrevia.pantallas[id] : null;
    if (!cur) continue;
    const prevSem = prev ? prev.semaforo : null;
    if (prevSem && prevSem !== cur.semaforo) {
      nuevas.push({
        id: id + '-' + ahoraMs,
        t: ahoraMs,
        pantalla: id,
        nombre: info ? info.nombre : id,
        de: prevSem,
        a: cur.semaforo,
        estado: cur.estado,
        motivo: cur.motivo,
      });
    } else if (!prevSem && (cur.semaforo === 'rojo' || cur.semaforo === 'amarillo')) {
      nuevas.push({
        id: id + '-' + ahoraMs,
        t: ahoraMs,
        pantalla: id,
        nombre: info ? info.nombre : id,
        de: 'gris',
        a: cur.semaforo,
        estado: cur.estado,
        motivo: cur.motivo,
      });
    }
  }
  return [...nuevas, ...list].slice(0, MAX_ALERTAS);
}
