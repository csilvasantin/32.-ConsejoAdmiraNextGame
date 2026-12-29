/**
 * Previo EN VIVO de cada pantalla en su tecla del Stream Deck (Carlos t1319u, 11-dic-2026):
 * «debajo del 01 el contenido que emite la pantalla 01, el 02 la pantalla del pc AdmiraNeXT02…» para comprobar
 * en tiempo real que el gemelo digital y el real están sincronizados.
 *
 *   AdmiraNeXT0N (tarea oculta previo_captura.py, cookie de DISPOSITIVO) ──POST /api/win95/previo──▶ admira.live
 *   admira.live ──X-Previo-Key (secreto de Pages)──▶ Worker «supercomputer» (Durable Object, SOLO el último fotograma, en memoria)
 *   Win95 (sesión) y el deck físico del 01 (cookie de dispositivo del 01) ──GET /api/win95/previo──▶ estado + imagen
 *
 * Nada es público: sin sesión o cookie de dispositivo, 401. Un equipo solo sube SUS pantallas (el 02 no firma el 03).
 * Sin IPs, MACs, llaves ni correos en las respuestas. Sin historial: cada fotograma pisa al anterior.
 */
export const VERSION = '20261211-previo';
export const PANTALLAS = Object.freeze(['01', '02', '03', '04', '05', '01V', '05V']);
export const ESTADOS = Object.freeze(['vivo', 'minimizado', 'sin_player', 'sin_captura']);
export const MAX_CUERPO = 160000;      // JSON con el JPEG en base64 (un previo normal: 6–15 KB)
export const NUBE = 'https://supercomputer.csilvasantin.workers.dev';
export const REFRESCO_MS = 3000;       // cada cuánto pinta Win95 los previos
export const VIEJO_MS = 15000;         // > 15 s: la imagen ya no es «en vivo»

/** Pantallas que puede firmar cada equipo: el 01 también su vertical (01V). */
export function pantallasDe(pc) {
  return PANTALLAS.filter((p) => p.slice(0, 2) === String(pc || ''));
}

/** Quién puede LEER previos: personas con sesión (cookie o Google) y los AdmiraNeXT01–05 con credencial de dispositivo
 * vigente (29-12-2026: XpaceOS se usa desde el Win95 de equipo de cualquiera de ellos). Solo es la ventana del player
 * (PrintWindow), nunca el escritorio. Nunca invitados ni kiosco. */
export function puedeLeer(s) {
  if (!s || !s.ok) return false;
  if (s.tipo === 'dispositivo') return /^0[1-5]$/.test(String(s.pc || ''));
  return s.tipo === 'persona' || s.tipo === 'google';
}

/** Comprobación barata antes de reenviar al Worker (que vuelve a validar todo). */
export function validarEnvio(b, pc) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) return 'cuerpo';
  if (!PANTALLAS.includes(String(b.pantalla || ''))) return 'pantalla';
  if (!pantallasDe(pc).includes(String(b.pantalla))) return 'equipo';
  if (!ESTADOS.includes(String(b.estado || ''))) return 'estado';
  if (b.imagenB64 != null && typeof b.imagenB64 !== 'string') return 'imagen';
  return null;
}

/** Tecla del Mando de Win95 (admiranext01…05) → pantalla del previo. */
export function pantallaDeEquipo(id) {
  const m = /^admiranext(0[1-5])$/.exec(String(id || ''));
  return m ? m[1] : null;
}

/** Tecla del deck físico (ficha del puente: título «01», «02»… y acción com.admira.previos.destino) → pantalla. */
export function pantallaDeTecla(k) {
  if (!k || typeof k !== 'object') return null;
  if (!/previos\.destino$/.test(String(k.u || ''))) return null;
  const t = String(k.t || '').trim();
  return PANTALLAS.includes(t) ? t : null;
}

/** Texto y clase de la tecla con su previo. r = resumen del Worker para esa pantalla. */
export function rotuloPrevio(r) {
  if (!r || r.estado === 'sin_dato') return { clase: 'rojo', texto: 'sin señal', imagen: false };
  const seg = (ms) => (ms == null ? '' : ms < 60000 ? Math.round(ms / 1000) + ' s' : Math.round(ms / 60000) + ' min');
  switch (r.estado) {
    case 'vivo': return { clase: 'verde', texto: 'EN VIVO · ' + seg(r.edadImagenMs), imagen: true };
    case 'imagen_vieja': return { clase: 'amarillo', texto: 'imagen de hace ' + seg(r.edadImagenMs), imagen: false };
    case 'minimizado': return { clase: 'amarillo', texto: 'player minimizado', imagen: false };
    case 'sin_player': return { clase: 'amarillo', texto: 'sin player', imagen: false };
    case 'sin_captura': return { clase: 'amarillo', texto: 'sin captura', imagen: false };
    case 'fuera_de_linea': return { clase: 'rojo', texto: 'fuera de línea · ' + seg(r.edadMs), imagen: false };
    default: return { clase: 'amarillo', texto: 'sin dato', imagen: false };
  }
}

/** Limpia la respuesta del Worker: solo campos conocidos (nada de cabeceras ni rutas internas). */
export function limpiarEstado(d) {
  const out = {};
  const p = (d && d.pantallas) || {};
  for (const id of PANTALLAS) {
    const r = p[id] || {};
    const n = (v) => (Number.isFinite(Number(v)) && v !== null ? Number(v) : null);
    out[id] = {
      estado: String(r.estado || 'sin_dato').slice(0, 20), semaforo: ['verde', 'amarillo', 'rojo'].includes(r.semaforo) ? r.semaforo : 'rojo',
      vivo: r.vivo === true, imagen: r.imagen === true, edadMs: n(r.edadMs), edadImagenMs: n(r.edadImagenMs),
      hash: /^[0-9a-f]{16}$/.test(String(r.hash || '')) ? r.hash : null, titulo: String(r.titulo || '').slice(0, 80),
      w: n(r.w) || 0, h: n(r.h) || 0,
    };
  }
  return { ok: true, ahora: Number(d && d.ahora) || Date.now(), pantallas: out };
}
