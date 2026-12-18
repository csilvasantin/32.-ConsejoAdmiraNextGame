/**
 * Demo Ventiladores (Inicio > Documentos) · Carlos, 2-dic-2026 (t154u):
 * «cuando la activemos que meta en el Superordenador del 01 los consejeros leyendas en cada ventilador
 *  y en el 05 los consejeros actuales».
 *
 * Cada ventilador (UNI FAN TL LCD, pantalla redonda 400×400) recibe un retrato del Consejo de Silicio
 * (recortes de assets/consejo-vacio/, ya en el Stock con el tag demo-ventiladores) en modo «independiente»:
 * ids = { "1": [pieza], …, "7": [pieza] }. Al desactivar vuelve lo que había antes (se guarda al activar).
 * Mandar pide el pase de 1 h de admira.store «consejo» (enlace?o=…&m=consejo), que vale para los dos
 * superordenadores; mirar el estado es lo mismo que ya enseña el gemelo. Sin secretos en el navegador.
 * Sillas: consejo-sillas-lib.mjs (Howard Schultz no tiene arte; COO de Leyendas y CFO de Coetáneos, vacantes; en la mesa de Leyendas preside
 * Carlos Silva, que ocupa el 7.º ventilador del 01, y desde el 10-dic-2026 también el 7.º del 05, cabecera de Coetáneos).
 */
export const DEMO_VENTILADORES_LABEL = 'Demo Ventiladores';
export const STORE = 'https://www.admira.store';
export const CLAVE_PREVIO = 'admira.demoVentiladores.previo';

/** Id en el Stock del retrato redondo de Carlo Bonomi (ventilador 7 del 05). */
export const BONOMI_STOCK_ID = '1797591948642-71bklg';
/** Id en el Stock del retrato redondo de Jensen Huang con pelo (18-dic-2026). */
export const JENSEN_STOCK_ID = '1797596590882-ru7hz7';
const f = (n, persona, rol, id, img) => Object.freeze({ n, persona, rol, id, img: '/assets/demo-ventiladores/' + img + '.png' });

export const MAQUINAS = Object.freeze([
  Object.freeze({
    clave: '01', nombre: 'AdmiraNeXT01', generacion: 'leyendas', titulo: 'Leyendas',
    api: STORE + '/supercomputer/api',
    gemelo: STORE + '/supercomputer/',
    fans: Object.freeze([
      f(1, 'Steve Jobs', 'CEO', '1796206165728-5fyc2a', 'leyendas-steve-jobs'),
      f(2, 'Steve Wozniak', 'CTO', '1796206170150-m70i0j', 'leyendas-steve-wozniak'),
      f(3, 'Warren Buffett', 'CFO', '1796206174879-hvuckj', 'leyendas-warren-buffett'),
      f(4, 'Dieter Rams', 'CDO', '1796206182971-l01u53', 'leyendas-dieter-rams'),
      f(5, 'Walt Disney', 'CCO', '1796206186825-uszlnl', 'leyendas-walt-disney'),
      f(6, 'George Lucas', 'CSO', '1796206191762-dojve2', 'leyendas-george-lucas'),
      f(7, 'Carlos Silva', 'Presidente', '1796206179013-2xy6hv', 'leyendas-carlos-silva'),
    ]),
  }),
  Object.freeze({
    clave: '05', nombre: 'AdmiraNeXT05', generacion: 'coetaneos', titulo: 'Coetáneos',
    api: STORE + '/supercomputer/pc-cocina/api',
    gemelo: STORE + '/supercomputer/pc-cocina/',
    fans: Object.freeze([
      f(1, 'Elon Musk', 'CEO', '1796206195841-hv6xa8', 'coetaneos-elon-musk'),
      f(2, 'Jensen Huang', 'CTO', JENSEN_STOCK_ID, 'coetaneos-jensen-huang'),
      f(3, 'Mira Murati', 'COO', '1796206204804-n1wi9l', 'coetaneos-mira-murati'),
      f(4, 'Jony Ive', 'CDO', '1796206209127-ubc9xv', 'coetaneos-jony-ive'),
      f(5, 'John Lasseter', 'CCO', '1796206213376-nqzsg8', 'coetaneos-john-lasseter'),
      f(6, 'Ryan Reynolds', 'CSO', '1796206217528-mb8s87', 'coetaneos-ryan-reynolds'),
      // 18-dic-2026 (Carlos: «añadir a Carlo Bonomi en los coetáneos» · «Entra en el ventilador 7 del 05 (en lugar de Carlos)»):
      // el invitado Carlo Bonomi ocupa el 7.º ventilador del 05, la silla del fondo (la misma posición que Carlos en el Consejo).
      // Retrato redondo generado con tools/ventilador-retrato.py desde assets/cabecera/carlo-bonomi-sentado.webp.
      f(7, 'Carlo Bonomi', 'Invitado', BONOMI_STOCK_ID, 'coetaneos-carlo-bonomi'),
    ]),
  }),
]);

/** Ventana de admira.store que entrega el pase «consejo» por postMessage al origen que la abre. */
export function enlaceConsejo(origen) {
  return STORE + '/supercomputer/pc-cocina/api/enlace?o=' + encodeURIComponent(origen) + '&m=consejo';
}

/** Escena de la demo para una máquina: un retrato por ventilador; el audio se queda como estaba. */
export function escenaDemo(maquina, actual) {
  const ids = {};
  for (const x of maquina.fans) ids[String(x.n)] = [x.id];
  const out = { modo: 'independiente', ids };
  if (actual && actual.audio) out.audio = actual.audio;
  return out;
}

/** ¿La escena es ya la de la demo? (para no guardar la demo como «lo de antes»). */
export function esDemo(maquina, escena) {
  if (!escena || escena.modo !== 'independiente' || !escena.ids) return false;
  return maquina.fans.every((x) => {
    const v = escena.ids[String(x.n)];
    return Array.isArray(v) && v.length === 1 && v[0] === x.id;
  });
}

/** Lo que había antes de activar: solo se guarda si no era ya la demo. */
export function guardarPrevio(previo, maquina, escena) {
  const out = { ...(previo || {}) };
  if (escena && !esDemo(maquina, escena)) out[maquina.clave] = escena;
  return out;
}

/** Motivo corto si la orden no llegó (Win95, t156u). */
export function motivoFallo(r) {
  if (r && r.status === 401) return 'pase caducado: vuelve a pulsar';
  if (r && r.error) return String(r.error);
  if (r && r.status) return 'error ' + r.status;
  return 'sin red';
}

/** Acuse inmediato: «Orden enviada a AdmiraNeXT01 ✓ · AdmiraNeXT05 ✓». */
export function textoOrden(rs) {
  return (rs || []).map((r) => r.ok
    ? 'Orden enviada a ' + r.nombre + ' ✓'
    : 'Orden a ' + r.nombre + ' ✗ (' + motivoFallo(r) + ')').join(' · ');
}

/** ¿El /estado confirma que activar (demo.activa) o desactivar (!demo.activa) quedó aplicado? */
export function confirmaEstado(accion, estado) {
  if (!estado || typeof estado !== 'object') return { aplicada: false, activa: false, error: 'sin estado' };
  const activa = !!(estado.demo && estado.demo.activa);
  return { aplicada: accion === 'activar' ? activa : !activa, activa };
}

/** Tras comprobar /estado: confirma por máquina o avisa si la orden llegó y el estado aún no. */
export function textoAplicada(accion, rs) {
  const filas = rs || [];
  const verbo = accion === 'activar' ? 'la demo está activa' : 'la playlist anterior ha vuelto';
  if (filas.length && filas.every((r) => r.ok && r.aplicada)) {
    const nombres = filas.map((r) => r.nombre).join(' y ');
    const cola = accion === 'activar' ? ' · llega a los ventiladores en unos segundos' : '';
    return textoOrden(filas) + ' · ' + verbo + ' en ' + nombres + cola;
  }
  return filas.map((r) => {
    if (!r.ok) return 'Orden a ' + r.nombre + ' ✗ (' + motivoFallo(r) + ')';
    if (r.aplicada) return r.nombre + ' ✓ (' + (accion === 'activar' ? 'demo activa' : 'playlist restaurada') + ')';
    return 'Orden enviada a ' + r.nombre + ' ✓, pero el estado aún no lo confirma';
  }).join(' · ');
}

/** Menú de consejeros (Carlos, 10-dic-2026: «deja que salga el menú de opciones de los consejeros al pulsar la letra H
 *  y pueda volver a poner a Carlo cuando sea oportuno»). Tecla H con la ventana Demo Ventiladores delante: un desplegable
 *  por ventilador. La elección se guarda en localStorage y la usa «Activar». Solo consejeros con pieza en el Stock.
 *  05 · ventilador 7: Carlos Silva (Presidente). */
export const CLAVE_ELECCION = 'admira.demoVentiladores.eleccion';
const c = (persona, rol, generacion, id, img) => Object.freeze({ persona, rol, generacion, id, img: '/assets/demo-ventiladores/' + img + '.png' });
export const CONSEJEROS_VENTILADOR = Object.freeze([
  c('Carlos Silva', 'Presidente', 'ambas', '1796206179013-2xy6hv', 'leyendas-carlos-silva'),
  c('Steve Jobs', 'CEO', 'leyendas', '1796206165728-5fyc2a', 'leyendas-steve-jobs'),
  c('Steve Wozniak', 'CTO', 'leyendas', '1796206170150-m70i0j', 'leyendas-steve-wozniak'),
  c('Warren Buffett', 'CFO', 'leyendas', '1796206174879-hvuckj', 'leyendas-warren-buffett'),
  c('Dieter Rams', 'CDO', 'leyendas', '1796206182971-l01u53', 'leyendas-dieter-rams'),
  c('Walt Disney', 'CCO', 'leyendas', '1796206186825-uszlnl', 'leyendas-walt-disney'),
  c('George Lucas', 'CSO', 'leyendas', '1796206191762-dojve2', 'leyendas-george-lucas'),
  c('Elon Musk', 'CEO', 'coetaneos', '1796206195841-hv6xa8', 'coetaneos-elon-musk'),
  c('Jensen Huang', 'CTO', 'coetaneos', JENSEN_STOCK_ID, 'coetaneos-jensen-huang'),
  c('Mira Murati', 'COO', 'coetaneos', '1796206204804-n1wi9l', 'coetaneos-mira-murati'),
  c('Jony Ive', 'CDO', 'coetaneos', '1796206209127-ubc9xv', 'coetaneos-jony-ive'),
  c('John Lasseter', 'CCO', 'coetaneos', '1796206213376-nqzsg8', 'coetaneos-john-lasseter'),
  c('Ryan Reynolds', 'CSO', 'coetaneos', '1796206217528-mb8s87', 'coetaneos-ryan-reynolds'),
  // 18-dic-2026: invitado coetáneo, 7.º ventilador del 05 (silla del fondo). Carlos sigue en el menú H para cualquier ventilador.
  c('Carlo Bonomi', 'Invitado', 'coetaneos', BONOMI_STOCK_ID, 'coetaneos-carlo-bonomi'),
]);

export function consejeroPorNombre(nombre) {
  return CONSEJEROS_VENTILADOR.find((x) => x.persona === nombre) || null;
}

/** Normaliza lo guardado: { "01": { "1": "Steve Jobs", … }, "05": { … } }; descarta máquinas, ventiladores y nombres desconocidos. */
export function leerEleccion(guardado) {
  const out = {};
  if (!guardado || typeof guardado !== 'object') return out;
  for (const m of MAQUINAS) {
    const g = guardado[m.clave];
    if (!g || typeof g !== 'object') continue;
    for (const fan of m.fans) {
      const n = String(fan.n), nombre = g[n];
      if (consejeroPorNombre(nombre) && nombre !== fan.persona) (out[m.clave] = out[m.clave] || {})[n] = nombre;
    }
  }
  return out;
}

/** Guarda la elección de un ventilador (si es la de serie, la borra). Devuelve la elección nueva. */
export function elegirConsejero(eleccion, clave, n, nombre) {
  const out = leerEleccion(eleccion);
  const m = MAQUINAS.find((x) => x.clave === clave);
  if (!m) return out;
  const fan = m.fans.find((x) => String(x.n) === String(n));
  if (!fan || !consejeroPorNombre(nombre)) return out;
  if (nombre === fan.persona) { if (out[clave]) { delete out[clave][String(n)]; if (!Object.keys(out[clave]).length) delete out[clave]; } return out; }
  (out[clave] = out[clave] || {})[String(n)] = nombre;
  return out;
}

/** Máquina con los consejeros elegidos en cada ventilador (sin elección = la de serie). */
export function maquinaConEleccion(maquina, eleccion) {
  const el = (eleccion && eleccion[maquina.clave]) || {};
  const fans = maquina.fans.map((fan) => {
    const c2 = consejeroPorNombre(el[String(fan.n)]);
    if (!c2) return fan;
    // Carlos tiene su retrato de Coetáneos en el 05.
    const img = c2.persona === 'Carlos Silva' && maquina.generacion === 'coetaneos' ? '/assets/demo-ventiladores/coetaneos-carlos-silva.png' : c2.img;
    return Object.freeze({ n: fan.n, persona: c2.persona, rol: c2.rol, id: c2.id, img });
  });
  return Object.freeze({ ...maquina, fans: Object.freeze(fans) });
}
