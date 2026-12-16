/**
 * Demo «Contenido autónomo» (Carlos, 16-dic-2026 · t1334u): Win95 > Demos abre una página que enseña, sin
 * intervención humana, cómo se elige contenido y se manda a las verticales del 01 y del 05, y lo comprueba con los
 * ojos remotos del AdmiraNeXT01 (cámara que ve las dos verticales: IZQUIERDA = vertical del 05, DERECHA = del 01).
 *
 * Módulo puro: lo usan la página (windows95/demo-contenido-autonomo.html) y el servidor
 * (functions/api/win95/contenido-autonomo.js). Sin IPs, MACs ni claves.
 */
export const PANTALLAS = Object.freeze([
  Object.freeze({ screen: 'admiranext01-b', etiqueta: 'Vertical 01', lado: 'derecha' }),
  Object.freeze({ screen: 'admiranext05-b', etiqueta: 'Vertical 05', lado: 'izquierda' }),
]);

// Piezas de las teclas del Stream Deck (Stock Admira, etiqueta «streamdeck» o probadas en las verticales).
export const PIEZAS = Object.freeze([
  Object.freeze({ num: 2203, id: '1795536004413-q5erbp', titulo: 'Honda The Cog' }),
  Object.freeze({ num: 2330, id: '1796562059877-6mpula', titulo: 'Hotel Transylvania · la canción de Mavis y Johnny' }),
  Object.freeze({ num: 2183, id: '1795517619933-du8hq3', titulo: '1998 · Top 5 Dance Hits' }),
  Object.freeze({ num: 2202, id: '1795535727744-vaxe3f', titulo: 'Elon Musk · naves gigantes y Marte' }),
  Object.freeze({ num: 2495, id: '1797366584634-4v37td', titulo: 'Ryan Reynolds y el marketing' }),
]);

export const PASO_MS = 50000;          // un envío cada 50 s (alternando pantalla): cada vertical recibe uno cada ~100 s
export const MIN_ENTRE_ENVIOS_MS = 20000; // tope del servidor, por si hay dos páginas abiertas
export const ACTIVO_MS = 120000;       // la cámara sube fotos mientras alguien tenga la demo abierta (se renueva cada 45 s)
export const FOTO_VIEJA_MS = 20000;    // foto con más de 20 s: «cámara sin señal»

export const posterDe = (id) => 'https://api.admira.store/stock/poster/' + encodeURIComponent(String(id || ''));

export function pantallaDe(screen) {
  return PANTALLAS.find((p) => p.screen === screen) || null;
}
export function piezaDe(num) {
  const n = Number(num);
  return PIEZAS.find((p) => p.num === n) || null;
}

/** Siguiente pantalla habilitada después de «actual» (rota). */
export function siguientePantalla(actual, habilitadas) {
  const lista = PANTALLAS.map((p) => p.screen).filter((s) => !habilitadas || habilitadas.includes(s));
  if (!lista.length) return null;
  const i = lista.indexOf(actual);
  return lista[(i + 1) % lista.length];
}

/** Elige la siguiente pieza para una pantalla: rota por la lista y nunca repite la que ya está emitiendo. */
export function siguientePieza(numActual, ultimaEnviada) {
  const nums = PIEZAS.map((p) => p.num);
  let i = nums.indexOf(Number(ultimaEnviada));
  for (let k = 0; k < nums.length; k++) {
    i = (i + 1) % nums.length;
    if (nums[i] !== Number(numActual)) return PIEZAS[i];
  }
  return PIEZAS[0];
}

/** Acuse de api.admira.store/locations/cmd/ack normalizado. */
export function acuseDe(raw) {
  const a = (raw && (raw.ack || raw)) || {};
  const estado = typeof a.status === 'string' ? a.status : '';
  const ejecutado = estado === 'executed';
  const visto = ejecutado || a.seen === true || estado === 'seen';
  return { visto, ejecutado, estado: estado || (visto ? 'seen' : 'pendiente') };
}

/** Lo que el player dice estar emitiendo (api.admira.store/signage/now). */
export function emisionDe(raw) {
  const it = raw && raw.item;
  if (!it) return null;
  const bucle = it.sinc && it.sinc.bucle;
  // playat/muralat (modos Sincro y Extendido) dejan la pieza en sinc.playat; el bucle del Stream Deck anterior se queda viejo.
  const pa = it.sinc && it.sinc.playat;
  // Vale el playat si arrancó y la pieza en emisión empezó con él (startedAt cerca de su hora); un loop posterior la cambia después.
  const inicio = Number(it.startedAt) || 0;
  const usaPlayat = pa && Number.isInteger(Number(pa.num)) && pa.result === 'started' && (!bucle || !inicio || inicio <= Number(pa.at || 0) + 20000);
  return {
    id: String(it.id || ''),
    num: usaPlayat ? Number(pa.num) : (bucle && Number.isInteger(Number(bucle.num)) ? Number(bucle.num) : null),
    titulo: String(it.title || '').slice(0, 120),
    desde: Number(it.startedAt) || null,
    latido: Number(it.ts) || null,
  };
}

/**
 * Veredicto honesto de un envío. «Cambio confirmado» SOLO con las tres pruebas reales:
 * acuse «executed» del player, el player informa de que emite la pieza pedida y hay una foto nueva de la cámara
 * tomada después del acuse.
 */
export function veredicto({ acuse, emite, fotoNueva }) {
  if (!acuse || !acuse.visto) return { ok: false, estado: 'sin_acuse', texto: 'Sin acuse del player' };
  if (!acuse.ejecutado) return { ok: false, estado: 'visto', texto: 'El player la vio pero no confirmó la ejecución' };
  if (!emite) return { ok: false, estado: 'sin_emision', texto: 'Acuse recibido, pero el player no informa de la pieza' };
  if (!fotoNueva) return { ok: false, estado: 'sin_foto', texto: 'Acuse y emisión, pero sin foto nueva de la cámara' };
  return { ok: true, estado: 'confirmado', texto: 'Cambio confirmado' };
}

/** Diferencia media (0–100 %) entre dos imágenes RGBA del mismo tamaño en la mitad izquierda o derecha. */
export function diferenciaLado(a, b, ancho, alto, lado) {
  if (!a || !b || a.length !== b.length || !ancho || !alto) return null;
  const x0 = lado === 'derecha' ? Math.floor(ancho / 2) : 0;
  const x1 = lado === 'derecha' ? ancho : Math.floor(ancho / 2);
  let suma = 0, n = 0;
  for (let y = 0; y < alto; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      const i = (y * ancho + x) * 4;
      suma += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      n += 3;
    }
  }
  return n ? Math.round((suma / n / 255) * 1000) / 10 : null;
}

/** Orden de filas de una rejilla por columna (texto, número u hora), estable. */
export function ordenarFilas(filas, col, asc) {
  const v = (f) => f[col];
  return filas.slice().sort((p, q) => {
    const a = v(p), b = v(q);
    let r;
    if (typeof a === 'number' && typeof b === 'number') r = a - b;
    else r = String(a == null ? '' : a).localeCompare(String(b == null ? '' : b), 'es', { numeric: true });
    return asc ? r : -r;
  });
}
