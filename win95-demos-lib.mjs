/**
 * Accesos directos de demos para Inicio > Documentos (Win95).
 *
 * Norma de Carlos (9-nov-2026): las demos van en admiranext.com/demo.
 * URLs comprobadas el 28-nov-2026:
 *   - Demo AdmiraNeXT → https://www.admiranext.com/demo/ (HTTP 200, hub «Demo completa»).
 *   - Demo PortAventuraNeXT → https://www.admiranext.com/demo/PortAventuraNeXT/
 *     (HTTP 401, página de login «AdmiraNeXT · Acceso»; es la URL oficial
 *     URL_DEMO_PAN de lanzadera-lib.mjs). Alternativas 200 en
 *     portaventuranext.com no se usan como principal.
 *
 * Para añadir un proyecto, append un objeto a DEMOS ({id, label, url, ico}).
 */
export const URL_DEMO_ADMIRANEXT = 'https://www.admiranext.com/demo/';
export const URL_DEMO_PORTAVENTURANEXT = 'https://www.admiranext.com/demo/PortAventuraNeXT/';
/** Hawkins Supply Co.: gemelo digital de la tienda de NetflixVentura (ropa, coleccionables, arcade y el portal). */
export const URL_TIENDA_HAWKINS = 'https://www.portaventuranext.com/dmz/netflixventura/store/';
export const URL_TIENDA_3D_RESERVA = 'https://tienda-3d-demo.pages.dev/';

export const DEMOS = Object.freeze([
  Object.freeze({
    id: 'admiranext',
    label: 'Demo AdmiraNeXT',
    url: URL_DEMO_ADMIRANEXT,
    ico: 'demoAdmira',
  }),
  // Carlos 3-dic-2026 (t157u): abre la ventana de la demo: intro de los consejeros con guion editable
  // (guion-pan-lib.mjs) y, después, el control. La URL queda como respaldo.
  Object.freeze({
    id: 'portaventuranext',
    label: 'Demo PortAventuraNeXT',
    url: URL_DEMO_PORTAVENTURANEXT,
    action: 'demo-pan',
    ico: 'demoPan',
  }),
  // Carlos 2-dic-2026 (t701u): tienda virtual Stranger Things de la demo PortAventuraNeXT.
  // Carlos 3-dic-2026: abre Hawkins Supply Co., el gemelo digital de la tienda de NetflixVentura
  // (tercer tiempo del guion de los consejeros). Está tras el acceso de portaventuranext.com,
  // como admira.live; la tienda 3D genérica (tienda-3d-demo.pages.dev) queda como reserva.
  Object.freeze({
    id: 'tienda-stranger-things',
    label: 'Demo Tienda Virtual Stranger Things',
    url: URL_TIENDA_HAWKINS,
    ico: 'demoPan',
  }),
  Object.freeze({
    id: 'xtore-segmentado',
    label: 'Demo Zapatillas',
    url: 'https://admira.tv/videoanalytics/xtore/',
    action: 'demo-zapatillas',
    ico: 'demoAdmira',
  }),
  Object.freeze({
    id: 'matrix',
    label: 'Demo Matrix',
    url: null,
    action: 'demo-matrix',
    ico: 'demoMatrix',
  }),
  // Carlos 3-dic-2026 (t1296u): el efecto de hackeo (código verde) va a pantalla
  // completa DENTRO de Win95, en la columna central; Esc vuelve al escritorio.
  Object.freeze({
    id: 'hackeo',
    label: 'Hackeo',
    url: null,
    action: 'demo-hackeo',
    ico: 'demoHack',
  }),
  // Carlos 2-dic-2026 (t154u): Leyendas en los ventiladores del 01 y Coetáneos en los del 05 (win95-demo-ventiladores-lib.mjs).
  // Carlos 10-dic-2026: una sola ventana con dos modos, «Consejo» (lo de siempre) y «Entreno» (consejero + playlist por hashtag,
  // win95-universidad-entreno-lib.mjs). La entrada «Demo Universidad Entreno» se fundió aquí; su action antigua abre este modo.
  Object.freeze({
    id: 'ventiladores',
    label: 'Demo Ventiladores',
    url: null,
    action: 'demo-ventiladores',
    ico: 'demoVent',
  }),
  // Carlos 2-dic-2026 (t700u): historia DOOH Gràcia en 3 actos (kioskos de prensa de Gràcia en admira.biz →
  // Jardinets con segmentación por transeúnte → paseo hasta Starbucks Paseo de Gràcia 103, Retail Media Platform).
  // El Acto 1 abre admira.biz/?circuit=kioskos_gracia (clearchannel-tv PR #169).
  Object.freeze({
    id: 'dooh-gracia',
    label: 'Demo DOOH Gràcia',
    url: '/windows95/demo-dooh-gracia.html',
    ico: 'demoAdmira',
  }),
  Object.freeze({
    id: 'sincro-philips07',
    label: 'Sincro Philips07',
    url: null,
    action: 'sincro-philips07',
    ico: 'demoAdmira',
  }),
  // Carlos 2-dic-2026 (t1288u): gemelo digital del Stream Deck + telemetría en vivo del objeto físico y del digital (win95-streamdeck-lib.mjs).
  Object.freeze({
    id: 'streamdeck',
    label: 'Demo StreamDeck',
    url: null,
    action: 'demo-streamdeck',
    ico: 'demoSD',
  }),
]);

/** Copia superficial de la lista, para que el menú no mute el módulo. */
export function listDemos() {
  return DEMOS.map(function (d) {
    return { id: d.id, label: d.label, url: d.url, ico: d.ico, action: d.action || null };
  });
}

export function demoById(id) {
  for (var i = 0; i < DEMOS.length; i++) {
    if (DEMOS[i].id === id) return DEMOS[i];
  }
  return null;
}
