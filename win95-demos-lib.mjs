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
 * Carlos 16-dic-2026 (desde AdmiraNeXT01): como la carpeta ya se llama «Demos», las etiquetas no empiezan por «Demo »;
 * «Demo Contenido autónomo» pasa a «Contenido Supervisado». Los id y action no cambian.
 *
 * Para añadir un proyecto, append un objeto a DEMOS ({id, label, url, ico}).
 * Los «Consejero <Nombre>» (el consejero aprende en los ventiladores) no van en Demos sino en Documentos › Universidad ›
 * Entrenos (ENTRENOS, Carlos 16-dic-2026); por voz se piden igual («demo consejero Jobs»).
 */
import { entrenos } from './win95-consejero-aprende-lib.mjs?v=20261216-universidad';

export const URL_DEMO_ADMIRANEXT = 'https://www.admiranext.com/demo/';
export const URL_DEMO_PORTAVENTURANEXT = 'https://www.admiranext.com/demo/PortAventuraNeXT/';
/** Hawkins Supply Co.: gemelo digital de la tienda de NetflixVentura (ropa, coleccionables, arcade y el portal). */
export const URL_TIENDA_HAWKINS = 'https://www.portaventuranext.com/dmz/netflixventura/store/';
export const URL_TIENDA_3D_RESERVA = 'https://tienda-3d-demo.pages.dev/';
/** Callao 3D Pixel Streaming (Unreal en AdmiraNeXT01) servido por túnel cloudflared tras Cloudflare Access. */
export const URL_CALLAO_3D_STREAMING = 'https://callao3d.admira.live/';

export const DEMOS = Object.freeze([
  Object.freeze({
    id: 'admiranext',
    label: 'AdmiraNeXT',
    url: URL_DEMO_ADMIRANEXT,
    ico: 'demoAdmira',
  }),
  // Carlos 3-dic-2026 (t157u): abre la ventana de la demo: intro de los consejeros con guion editable
  // (guion-pan-lib.mjs) y, después, el control. La URL queda como respaldo.
  Object.freeze({
    id: 'portaventuranext',
    label: 'PortAventuraNeXT',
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
    label: 'Tienda Virtual Stranger Things',
    url: URL_TIENDA_HAWKINS,
    ico: 'demoPan',
  }),
  Object.freeze({
    id: 'xtore-segmentado',
    label: 'Zapatillas',
    url: 'https://admira.tv/videoanalytics/xtore/',
    action: 'demo-zapatillas',
    ico: 'demoAdmira',
  }),
  Object.freeze({
    id: 'matrix',
    label: 'Matrix',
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
    label: 'Ventiladores',
    url: null,
    action: 'demo-ventiladores',
    ico: 'demoVent',
  }),
  // Carlos 2-dic-2026 (t700u): historia DOOH Gràcia en 3 actos (kioskos de prensa de Gràcia en admira.biz →
  // Jardinets con segmentación por transeúnte → paseo hasta Starbucks Paseo de Gràcia 103, Retail Media Platform).
  // El Acto 1 abre admira.biz/?circuit=kioskos_gracia (clearchannel-tv PR #169).
  Object.freeze({
    id: 'dooh-gracia',
    label: 'DOOH Gràcia',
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
    label: 'StreamDeck',
    url: null,
    action: 'demo-streamdeck',
    ico: 'demoSD',
  }),
  Object.freeze({
    id: 'callaocitylights',
    label: 'CallaoCityLights',
    url: null,
    action: 'demo-callao',
    ico: 'callaocitylights',
  }),
  // Carlos 22-dic-2026: lanzamiento directo en red de la demo 3D de Unreal en AdmiraNeXT01 desde cualquier equipo.
  Object.freeze({
    id: 'callao-3d-unreal',
    label: 'Callao 3D (Unreal · AdmiraNeXT01)',
    url: null,
    action: 'demo-callao-3d',
    ico: 'callaocitylights',
  }),
  // Carlos 23-dic-2026: Pixel Streaming de Callao 3D (Unreal en AdmiraNeXT01) en navegador, protegido con Cloudflare Access.
  Object.freeze({
    id: 'callao-3d-streaming',
    label: 'Callao 3D (Navegador · Pixel Streaming)',
    url: URL_CALLAO_3D_STREAMING,
    action: 'open-tab',
    ico: 'callaocitylights',
  }),
  // Carlos 21-dic-2026: demo independiente de Palacio de la Prensa, sin renombrar Callao.
  Object.freeze({
    id: 'palacioprensa4d',
    label: 'PalacioPrensa4D',
    url: 'https://admira.tv/adcelerate/callao/?demo=palacioprensa4d',
    action: 'demo-palacioprensa4d',
    ico: 'callaocitylights',
  }),
  // Carlos 21-dic-2026: Fnac y las cinco superficies segmentadas de Palacio.
  Object.freeze({
    id: 'fnacpalacio4d',
    label: 'Fnac&Palacio4d',
    url: 'https://admira.tv/adcelerate/callao/?demo=fnacpalacio4d',
    action: 'demo-fnacpalacio4d',
    ico: 'callaocitylights',
  }),
  // Carlos 16-dic-2026 (t1334u): demo sin intervención humana: elige piezas, las manda a las verticales del 01 y del 05
  // por la cola del Stream Deck y lo comprueba con los ojos remotos del AdmiraNeXT01 (win95-contenido-autonomo-lib.mjs).
  Object.freeze({
    id: 'contenido-autonomo',
    label: 'Modo Supervisión',   // Carlos 16-dic-2026 12:41: antes «Contenido autónomo», luego «Contenido Supervisado»
    url: '/windows95/demo-contenido-autonomo.html',
    ico: 'demoAuto',
  }),
  // Carlos 18-dic-2026 (t249u, desde AdmiraNeXT04): «guárdame la demo de PortAventuraNeXT de este AdmiraNeXT04 en Demo
  // y que automáticamente abra el navegador partido en el segundo monitor con la segmentación de calle y el mapa 3D sincronizado».
  // Entrada propia en Demos (no dentro de Demo Zapatillas): al lanzarla abre su ventana y pide al puente del AdmiraNeXT04
  // (/api/win95/setup-derecha-04, cola admiranext04-win95-setup-derecha) dejar Firefox maximizado en el segundo monitor
  // (el derecho, primario) con vista dividida: Xtore a la izquierda y el mapa 3D de PortAventuraNeXT a la derecha.
  Object.freeze({
    id: 'portaventuranext-04',
    label: 'PortAventuraNeXT (AdmiraNeXT04)',
    url: null,
    action: 'demo-portaventuranext-04',
    ico: 'demoPan',
  }),
  // Carlos 22-dic-2026 (t259u): Tour DOOH CanalKiosk completo (Vila de Gràcia, Starbucks, Jardinets, Lesseps,
  // PortAventura y Callao) en admira.tv/adcelerate/demo, acceso propio sin tocar «Demo DOOH Gràcia».
  Object.freeze({
    id: 'tour-dooh-canalkiosk',
    label: 'Tour DOOH CanalKiosk',
    url: 'https://admira.tv/adcelerate/demo/?view=human',
    action: 'demo-tour-dooh-canalkiosk', // también pone la Philips07 en el canal segmentado (cartela EN LA CALLE · HOY)
    ico: 'demoAdmira',
  }),
  // Carlos 22-dic-2026 16:48 (t566u): «Modo Hackeo» = www.admira.live/hackeo (panel de Control con todos los programas
  // en desarrollo y sus líneas de código). Se abre como web interactiva real dentro de Win95 (navegador, maximizable).
  Object.freeze({
    id: 'modo-hackeo',
    label: 'Modo Hackeo',
    url: '/hackeo',
    ico: 'demoHack',
  }),
  // Carlos 22-dic-2026 (t261u): demo de un clic para visitas de Planeta 7 (planta de Terminator).
  // Pone la Philips07 en el canal segmentado y el segundo monitor del AdmiraNeXT04 dividido 50/50
  // con «La calle activa la Xtore.» (izquierda) y PortAventuraNeXT 3D (derecha).
  Object.freeze({
    id: 'visitas-planeta7',
    label: 'Visitas Planeta 7 · Terminator',
    url: 'https://www.portaventuranext.com/dmz/3d/visor/?modo=interactivo',
    action: 'demo-visitas-planeta7',
    ico: 'demoPan',
  }),
  // Carlos 27-dic-2026: el recopilatorio de los 80 en el Admira Media Player (mitad izquierda) y Cuñao contando
  // el «¿Sabías que…?» de lo que suena (mitad derecha). win95-demo-cunao-lib.mjs.
  Object.freeze({
    id: 'cunao-80s',
    label: 'Cuñao · Música de los 80',
    url: null,
    action: 'demo-cunao',
    ico: 'media',
  }),
  // Carlos 30-dic-2026: pase automático de las ideas de la última noche, consejero a consejero. Solo lectura.
  Object.freeze({
    id: 'consejo',
    label: 'Consejo',
    url: '/windows95/demo-consejo.html',
    action: 'demo-consejo',
    ico: 'demoConsejo',
  }),
  // Carlos 30-dic-2026 (Idea #3298 de Steve Wozniak): vigilancia visual por cámara de Palacio de la Prensa y FNAC.
  Object.freeze({
    id: 'ideas-email-stock',
    label: 'Ideas desde email (Stock)',
    url: '/windows95/demo-ideas-email.html',
    action: 'demo-ideas-email',
    ico: 'demoAdmira',
  }),
  Object.freeze({
    id: 'icqgram-telegram',
    label: 'ICQGram estilo Telegram',
    url: '/windows95/demo-icqgram-telegram.html',
    action: 'demo-icqgram-telegram',
    ico: 'chat',
  }),
  Object.freeze({
    id: 'ojo-pantalla',
    label: 'Ojo de pantalla',
    url: '/windows95/demo-ojo-pantalla.html',
    action: 'demo-ojo-pantalla',
    ico: 'demoOjoPantalla',
  }),
  Object.freeze({id:'pong-callao-hourly',label:'Pong Callao · cada hora',labelEn:'Pong Callao · hourly',url:'https://admira.tv/demo/pong-callao/',action:'open-tab',ico:'demoAdmira'}),
  // #8611 (Trinity, 30-dic-2026): cola en la nube del Stream Deck guardada en el repositorio. Demo explicativa de solo lectura.
  Object.freeze({id:'streamdeck-nube',label:'Stream Deck · cola en la nube',labelEn:'Stream Deck · cloud queue',url:'/windows95/demo-streamdeck-nube.html',action:'demo-streamdeck-nube',ico:'demoSD'}),
  Object.freeze({
    id: 'gemelos-verticales-directo',
    action: 'demo-gemelos-verticales',
    label: 'Gemelos verticales · Vertical twins',
    url: 'https://admira.tv/demo/gemelos-verticales/',
    ico: 'demoAdmira',
  }),
  // Contenidos (Carlos, 1-ene-2027, pt1459u): Inicio › Documentos › Contenidos, por mes y día. Demo explicativa de solo lectura.
  Object.freeze({id:'contenidos-documentos',label:'Contenidos · por mes y día',labelEn:'Contents · by month and day',url:'/windows95/demo-contenidos.html',action:'demo-contenidos',ico:'folder'}),
  // Presentaciones (Carlos, 1-ene-2027): proyectos fijos, hoy y archivo por mes y día.
  Object.freeze({id:'presentaciones-fecha',label:'Presentaciones · por mes y día',labelEn:'Presentations · by month and day',url:'/windows95/demo-presentaciones-fecha.html',action:'demo-presentaciones-fecha',ico:'folder'}),
  // Carlos 2-ene-2027: demo aislada del Xpacio FoldPhones.
  Object.freeze({id:'xpacio-custom-iot',label:'Xpacio Custom IoT',labelEn:'Custom IoT Xpacio',url:null,action:'demo-xpacio-custom-iot',ico:'demoAdmira'}),
  Object.freeze({id:'xpacio-foldphones',label:'Xpacio FoldPhones',labelEn:'Xpacio FoldPhones',url:null,action:'demo-xpacio-foldphones',ico:'demoAdmira'}),
]);

/**
 * Documentos › Universidad › Entrenos (Carlos, 16-dic-2026): un «Consejero <Nombre>» por consejero. Al elegirlo empieza a
 * aprender: la Demo Ventiladores en Entreno con ese consejero en el ventilador 1 del 05 y, en los otros 6, lo de
 * #consejero<Nombre>/<Apellido>, lo ya suyo del Stock y, si falta, los últimos; cada pieza nueva con su hashtag sustituye
 * a una que no lo lleva (win95-consejero-aprende-lib.mjs, que hace la lista desde HASHTAGS_CONSEJEROS).
 */
export const ENTRENOS = Object.freeze(entrenos().map((e) => Object.freeze({ ...e, alias: Object.freeze(e.alias) })));

/** Copia de los entrenos para el menú Universidad › Entrenos. */
export function listEntrenos() {
  return ENTRENOS.map((e) => ({ id: e.id, label: e.label, url: null, ico: e.ico, action: e.action, persona: e.persona, maquina: e.maquina }));
}

/** Copia superficial de la lista, para que el menú no mute el módulo. */
export function listDemos() {
  return DEMOS.map(function (d) {
    const o = { id: d.id, label: d.label, ...(d.labelEn ? {labelEn:d.labelEn} : {}), url: d.url, ico: d.ico, action: d.action || null };
    if (d.persona) { o.persona = d.persona; o.maquina = d.maquina || null; }
    return o;
  });
}

export function demoById(id) {
  for (var i = 0; i < DEMOS.length; i++) {
    if (DEMOS[i].id === id) return DEMOS[i];
  }
  for (var j = 0; j < ENTRENOS.length; j++) {
    if (ENTRENOS[j].id === id) return ENTRENOS[j];
  }
  return null;
}

/* ---------- Orden de demo por voz o texto (Carlos, 13-dic-2026, t681u) ----------
 * «Admira Demo PortAventuraNeXT», «Admirito, lanza la demo portaventura next», «demo matrix»…
 * Tolerante a mayúsculas, acentos, signos y espacios («PortAventura NeXT» = «portaventuranext»).
 * Módulo puro: la ventana de Admirito (windows95/index.html) solo lanza lo que devuelve.
 */
const ALIAS_DEMO = Object.freeze({
  'xpacio-custom-iot': ['xpacio custom iot', 'custom iot', 'editor custom', 'xpacio custom'],
  'xpacio-foldphones': ['xpacio foldphones', 'foldphones', 'fold phones', 'moviles plegables', 'móviles plegables'],
  admiranext: ['admira next', 'admira'],
  portaventuranext: ['portaventura next', 'port aventura next', 'port aventura', 'portaventura', 'pan'],
  'portaventuranext-04': ['portaventura next admiranext04', 'portaventura next admiranext 04', 'portaventura next 04', 'portaventuranext admiranext04', 'portaventura next del admiranext04'],
  'tienda-stranger-things': ['tienda virtual stranger things', 'tienda stranger things', 'stranger things', 'tienda virtual'],
  'xtore-segmentado': ['zapatillas', 'xtore'],
  callaocitylights: ['callao', 'callao city lights', 'plaza del callao'],
  fnacpalacio4d: ['fnac palacio 4d', 'fnac y palacio 4d', 'fnac palacio', 'fnac y palacio'],
  palacioprensa4d: ['palacio prensa 4d', 'palacio de la prensa', 'palacio prensa'],
  matrix: ['matrix'],
  hackeo: ['hackeo', 'hacker'],
  ventiladores: ['ventiladores', 'universidad entreno', 'entreno'],
  'tour-dooh-canalkiosk': ['tour dooh canalkiosk', 'tour dooh canal kiosk', 'tour canalkiosk', 'canalkiosk', 'canal kiosk', 'tour dooh'],
  'visitas-planeta7': ['visitas planeta 7', 'visitas planeta 7 terminator', 'planeta 7', 'planeta 7 terminator', 'terminator', 'planta terminator', 'planta de terminator', 'visitas terminator'],
  'dooh-gracia': ['dooh gracia', 'dooh', 'gracia'],
  'sincro-philips07': ['sincro philips 07', 'sincro philips', 'philips 07', 'philips'],
  streamdeck: ['stream deck', 'streamdeck'],
  'cunao-80s': ['cuñao', 'cuñado', 'musicologo', 'musica de los 80', 'musica 80', 'los 80', 'sabias que'],
  'modo-hackeo': ['modo hackeo', 'hackeo admira live', 'hackeo control'],
  'contenido-autonomo': ['modo supervision', 'supervision', 'contenido supervisado', 'contenido autonomo', 'autonomo', 'contenido automatico', 'verticales'],
  'ojo-pantalla': ['ojo de pantalla', 'ojopantalla', 'ojo pantalla', 'woz', 'wozniak', 'control pantallas', 'camara callao'],
});

/** Minúsculas, sin acentos ni signos, espacios simples. */
export function normalizarOrden(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compacta(s) {
  return normalizarOrden(s).replace(/ /g, '');
}

/** Nombres con los que se puede pedir una demo: su etiqueta sin «Demo », su id y sus alias. */
export function clavesDemo(d) {
  const claves = new Set();
  const sinDemo = String(d.label || '').replace(/^\s*demo\s+/i, '');
  [sinDemo, d.label, d.id].concat(ALIAS_DEMO[d.id] || [], d.alias || []).forEach((c) => {
    const k = compacta(c);
    if (k) claves.add(k);
  });
  return Array.from(claves);
}

/**
 * Devuelve null si el texto no pide una demo; {ok:true, demo} si la reconoce;
 * {ok:false, motivo:'desconocida', pedido} si pide «demo …» y no existe.
 */
export function parseOrdenDemo(texto, lista) {
  const demos = lista || DEMOS.concat(ENTRENOS);   // por voz también los Entrenos de Universidad
  let t = normalizarOrden(texto);
  if (!t) return null;
  t = t.replace(/^(hola |oye |vale |ok |hi |hey |hello )+/, '');
  t = t.replace(/^(admirito|admira)( |$)/, '');
  t = t.replace(/^(por favor )?(lanza|lanzar|lanzame|abre|abrir|ejecuta|ejecutar|arranca|arrancar|inicia|iniciar|pon|poner|ponme|muestra|ensename|enseña)( me)?( la| el| una| un)? /, '');
  const m = /^demo(?:stracion)?(?: (?:de|del|de la))? ?(.*)$/.exec(t);
  if (!m) return null;
  const pedido = m[1].replace(/ (por favor|ahora|gracias)$/, '').trim();
  const k = pedido.replace(/ /g, '');
  if (!k) return { ok: false, motivo: 'desconocida', pedido: '' };
  let mejor = null;
  let largo = 0;
  for (const d of demos) {
    for (const c of clavesDemo(d)) {
      if (k === c) return { ok: true, demo: d, pedido };
      if (c.length >= 4 && k.startsWith(c) && c.length > largo) { mejor = d; largo = c.length; }
    }
  }
  if (mejor) return { ok: true, demo: mejor, pedido };
  const parecida = demoParecida(k, demos);
  if (parecida) return { ok: true, demo: parecida, pedido, difusa: true };
  return { ok: false, motivo: 'desconocida', pedido };
}


/* Coincidencia difusa (Carlos, 13-12-2026 13:51): el reconocimiento, sobre todo el modelo local de Firefox,
   puede transcribir «PortAventura» como «puerta ventura», «porta bentura»… Se comparan las formas compactas
   con distancia de edición, tras igualar sonidos parecidos (b/v, c/k/q, z/s, ll/y, h muda). */
const FONETICA_DEMO = Object.freeze({
  portaventuranext: ['puerta ventura next', 'puerta aventura next', 'porta bentura next', 'portaventura next', 'puerta ventura', 'porta ventura'],
  admiranext: ['admira next', 'admira nest', 'admira necs'],
});
function fonetica(s) {
  return String(s || '').replace(/h/g, '').replace(/v/g, 'b').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/ll/g, 'y').replace(/w/g, 'u').replace(/(.)\1+/g, '$1');
}
export function distanciaEdicion(a, b) {
  a = String(a); b = String(b);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function clavesDifusas(d) {
  return clavesDemo(d).concat((FONETICA_DEMO[d.id] || []).map(compacta));
}
/** Mejor demo parecida a un nombre ya normalizado y compacto, o null. */
export function demoParecida(k, lista) {
  const demos = lista || DEMOS;
  if (!k || k.length < 4) return null;
  const fk = fonetica(k);
  let mejor = null, mejorRatio = 1;
  for (const d of demos) {
    for (const c of clavesDifusas(d)) {
      if (c.length < 4) continue;
      const fc = fonetica(c);
      const dist = Math.min(distanciaEdicion(k, c), distanciaEdicion(fk, fc));
      const ratio = dist / Math.max(fk.length, fc.length);
      const tope = Math.max(fk.length, fc.length) <= 6 ? 0.2 : 0.3;
      if (ratio <= tope && ratio < mejorRatio) { mejor = d; mejorRatio = ratio; }
    }
  }
  return mejor;
}

/* ---------- Modo Teatro de Admirito (Carlos, 13-12-2026 14:58) ----------
   Funciones puras: limpian el título de una canción y devuelven ENLACES a la letra oficial (búsqueda en Genius/Musixmatch/YouTube Music).
   Nunca se guarda ni se copia una letra: solo se enlaza. Y la demo anterior/siguiente para las flechas del teclado. */
export function limpiarTituloCancion(s) {
  return String(s == null ? '' : s)
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
    .replace(/\(([^)]*)\)|\[([^\]]*)\]/g, (m, a, b) => (/official|video|audio|\bhd\b|\bhq\b|radio|edit|lyric|remaster|mix|clip|oficial/i.test(a || b || '') ? ' ' : m))
    .replace(/\s+(HQ|HD)\s*$/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function enlacesLetra(artista, titulo) {
  const art = /^admira studio$/i.test(String(artista || '').trim()) ? '' : limpiarTituloCancion(artista);
  const tit = limpiarTituloCancion(titulo);
  const q = encodeURIComponent((art + ' ' + tit).trim());
  return {
    artista: art,
    titulo: tit,
    consulta: (art + ' ' + tit).trim(),
    genius: q ? 'https://genius.com/search?q=' + q : '',
    musixmatch: q ? 'https://www.musixmatch.com/search/' + q : '',
    youtubeMusic: q ? 'https://music.youtube.com/search?q=' + q : '',
  };
}
/** Demo vecina en la lista (circular): dir=+1 siguiente, -1 anterior. Sin actual conocida: la primera (o la última). */
export function demoVecina(lista, actualId, dir) {
  const l = Array.isArray(lista) ? lista : [];
  if (!l.length) return null;
  const i = l.findIndex((d) => d && d.id === actualId);
  if (i < 0) return dir < 0 ? l[l.length - 1] : l[0];
  return l[(i + (dir < 0 ? -1 : 1) + l.length) % l.length];
}
