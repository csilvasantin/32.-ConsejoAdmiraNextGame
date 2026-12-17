/**
 * Inicio → Documentos → Presentaciones (Carlos, 16-dic-2026 9:12, desde AdmiraNeXT03, t523u):
 * «tenemos que ser capaces de asignarlo a cada uno de los consejeros para que hagan ellos la presentación sin mí;
 * en Documentos una nueva subcarpeta Presentaciones y allí seleccionar AdmiraNeXT y empieza la escaleta explicada
 * por nuestros consejeros».
 *
 * Datos puros (sin DOM): la carpeta, las presentaciones y sus bloques. Win95 (windows95/index.html) las lista y las
 * reproduce: retrato + nombre + texto del consejero, su voz (AdmiraVoces: Mira solo con voz femenina es-ES; si no la hay,
 * solo texto) y la web del bloque. Para añadir otra presentación, se añade un objeto a PRESENTACIONES.
 *
 * Los textos salen SOLO de lo que muestran las webs (pre-flight de Mira del 16-dic-2026 a las 9:00, hora de Madrid).
 * Las webs con puerta de Google (admira.store) se enseñan con su captura: la presentación nunca se queda en un login.
 */

export const CARPETA = 'Presentaciones';
export const BASE_CAPTURAS = '/windows95/presentaciones/';
/* admira.tv: ?intro=0 quita la intro de vídeo y ?lang=es fuerza el castellano (assets/intro-tv/intro.js de admira.tv). */
/** Pausa tras la voz antes de pasar al bloque siguiente (ms). */
export const PAUSA_TRAS_VOZ_MS = 2500;
/** Cada cuánto cambia de vista un bloque con varias webs (ms). */
export const ROTACION_VISTAS_MS = 12000;

/** Retrato del consejero: las fotos de las mesas del Consejo (assets/consejo-vacio). */
export const RETRATOS = Object.freeze({
  'Elon Musk': '/assets/consejo-vacio/coetaneos-elon-musk.webp',
  'Jensen Huang': '/assets/consejo-vacio/coetaneos-jensen-huang.webp',
  'Mira Murati': '/assets/consejo-vacio/coetaneos-mira-murati.webp',
  'Jony Ive': '/assets/consejo-vacio/coetaneos-jony-ive.webp',
  'John Lasseter': '/assets/consejo-vacio/coetaneos-john-lasseter.webp',
  'Ryan Reynolds': '/assets/consejo-vacio/coetaneos-ryan-reynolds.webp',
  'Steve Wozniak': '/assets/consejo-vacio/leyendas-steve-wozniak.webp',
  'Warren Buffett': '/assets/consejo-vacio/leyendas-warren-buffett.webp',
  'Walt Disney': '/assets/consejo-vacio/leyendas-walt-disney.webp',
  'George Lucas': '/assets/consejo-vacio/leyendas-george-lucas.webp',
  'Dieter Rams': '/assets/consejo-vacio/leyendas-dieter-rams.webp',
});

/** Cargo y mesa de cada consejero que puede presentar. genero: 'f' solo Mira (única mujer del Consejo). */
export const CONSEJEROS = Object.freeze({
  'Elon Musk': Object.freeze({ rol: 'CEO', mesa: 'Coetáneos', genero: 'm' }),
  'Jensen Huang': Object.freeze({ rol: 'CTO', mesa: 'Coetáneos', genero: 'm' }),
  'Mira Murati': Object.freeze({ rol: 'COO', mesa: 'Coetáneos', genero: 'f' }),
  'Jony Ive': Object.freeze({ rol: 'CDO', mesa: 'Coetáneos', genero: 'm' }),
  'John Lasseter': Object.freeze({ rol: 'CCO', mesa: 'Coetáneos', genero: 'm' }),
  'Ryan Reynolds': Object.freeze({ rol: 'CSO', mesa: 'Coetáneos', genero: 'm' }),
  'Steve Wozniak': Object.freeze({ rol: 'CTO', mesa: 'Leyendas', genero: 'm' }),
  'Warren Buffett': Object.freeze({ rol: 'CFO', mesa: 'Leyendas', genero: 'm' }),
  'Walt Disney': Object.freeze({ rol: 'CCO', mesa: 'Leyendas', genero: 'm' }),
  'George Lucas': Object.freeze({ rol: 'CSO', mesa: 'Leyendas', genero: 'm' }),
  'Dieter Rams': Object.freeze({ rol: 'CDO', mesa: 'Leyendas', genero: 'm' }),
});

const C = (id) => BASE_CAPTURAS + 'admiranext/' + id + '.jpg';
const v = (url, captura, etiqueta, vivo) => Object.freeze({ url, captura, etiqueta, vivo: vivo !== false });

export const PRESENTACIONES = Object.freeze([
  Object.freeze({
    id: 'admiranext',
    label: 'AdmiraNeXT',
    ico: 'demoAdmira',
    titulo: 'AdmiraNeXT · las cinco patas, los gemelos y los Admiritos',
    franja: '9:00–10:00',
    bloques: Object.freeze([
      Object.freeze({
        id: 'apertura', inicio: '9:00', fin: '9:05', titulo: 'Apertura · la visión AdmiraNeXT', consejero: 'Elon Musk',
        vistas: Object.freeze([v('https://admira.tv/?intro=0&lang=es', C('apertura'), 'admira.tv')]),
        texto: 'Buenos días. Soy Elon Musk y abro la presentación del Consejo. AdmiraNeXT es una sola plataforma con cinco patas: admira.studio para crear, admira.store para distribuir, admira.tv para reproducir, admira.app para coordinar y admira.biz para monetizar. En admira.tv lo veis de un vistazo: veinte soluciones conectadas para que los espacios respondan. Después vendrán los gemelos digitales y los avatares. Empezamos.',
      }),
      Object.freeze({
        id: 'studio', inicio: '9:05', fin: '9:12', titulo: 'admira.studio · crear', consejero: 'Walt Disney',
        vistas: Object.freeze([v('https://admira.studio/', C('admira-studio'), 'admira.studio')]),
        texto: 'Soy Walt Disney. Toda historia empieza por el contenido, y aquí nace: admira.studio. Su portada lo dice claro: crea contenidos con inteligencia artificial, vídeos, imágenes, audio y campañas para tus pantallas. Dentro, con la cuenta de Google de Admira, se crean locuciones, música, imágenes y vídeos, y cada pieza se adapta al formato de cada pantalla. Lo que se crea se etiqueta, y con esas etiquetas se busca y se envía a las pantallas.',
      }),
      Object.freeze({
        id: 'store', inicio: '9:12', fin: '9:18', titulo: 'admira.store · distribuir', consejero: 'Jony Ive',
        // Puerta de Google: se enseña la captura, nunca el login en vivo.
        vistas: Object.freeze([v('https://admira.store/', C('admira-store'), 'admira.store', false)]),
        texto: 'Soy Jony Ive. admira.store es donde se guarda y se distribuye lo que se crea. Lo primero que veis es su perímetro de seguridad: se entra con la cuenta de Google de Admira, la sesión se conserva treinta días en el navegador y los permisos se comprueban en AdmiraNeXT. Por eso os enseño la puerta y no el interior: lo importante no siempre se ve, pero está protegido.',
      }),
      Object.freeze({
        id: 'tv', inicio: '9:18', fin: '9:24', titulo: 'admira.tv · player y cartelería', consejero: 'Jensen Huang',
        vistas: Object.freeze([v('https://admira.tv/canal', C('admira-tv-canal'), 'admira.tv/canal')]),
        texto: 'Soy Jensen Huang. Esto es admira.tv, el canal en antena. El player vertical reproduce la playlist en directo y a la izquierda tenéis el menú: Apps, Playlists, Condicional, Canal y Mural. Lo que se programa en la plataforma llega a las pantallas de la red y se ve aquí al momento. Cartelería digital que no se apaga nunca.',
      }),
      Object.freeze({
        id: 'app', inicio: '9:24', fin: '9:30', titulo: 'admira.app · coordinar', consejero: 'Steve Wozniak',
        vistas: Object.freeze([v('https://admira.app/', C('admira-app'), 'admira.app')]),
        texto: 'Soy Steve Wozniak. Las pantallas también hay que instalarlas y cuidarlas, y para eso está admira.app: tu talento local, una red global de instaladores. Cada técnico crea su perfil, elige su zona y sus especialidades, como pantallas, redes, players, audio o equipos IoT, y acepta las intervenciones que le encajan. El registro ya está abierto; los avisos automáticos todavía no están activos.',
      }),
      Object.freeze({
        id: 'biz', inicio: '9:30', fin: '9:36', titulo: 'admira.biz · monetizar', consejero: 'Warren Buffett',
        vistas: Object.freeze([v('https://admira.biz/', C('admira-biz'), 'admira.biz')]),
        texto: 'Soy Warren Buffett. Lo que se puede medir se puede vender. admira.biz es el mapa de espacios comerciales: un globo con los puntos de la red, un buscador para encontrar cada Xpacio y sus pantallas, y circuitos como Xtanco, Alcampo o Starbucks para planificar campañas. Es retail media en el mundo real.',
      }),
      Object.freeze({
        id: 'ainimation', inicio: '9:36', fin: '9:44', titulo: 'ainimation.studio · gemelos digitales', consejero: 'John Lasseter',
        vistas: Object.freeze([
          v('https://www.ainimation.studio/', C('ainimation-studio'), 'ainimation.studio'),
          v('https://www.ainimation.studio/digital-twins/galleon-100/', C('gemelo-galleon-100'), 'Gemelo Corsair Galleon 100 SD'),
          v('https://www.ainimation.studio/digital-twins/stream-deck/', C('gemelo-stream-deck'), 'Gemelo Stream Deck XL'),
        ]),
        texto: 'Soy John Lasseter. En ainimation.studio, Admira Director con inteligencia artificial, cada objeto físico tiene su gemelo digital. El teclado Corsair Galleon 100 muestra en su pantalla y en sus doce teclas la misma señal que el player. Y el Stream Deck XL del AdmiraNeXT01 refleja en vivo sus treinta y dos teclas desde el perfil de Elgato; cuando descansa, enseña la playlist. Lo real y lo digital, a la vez.',
      }),
      Object.freeze({
        id: 'avatares', inicio: '9:44', fin: '9:50', titulo: 'digitalavatar.ai · los Admiritos', consejero: 'George Lucas',
        vistas: Object.freeze([
          v('https://digitalavatar.ai/', C('admirito'), 'digitalavatar.ai · Admirito'),
          v('https://digitalavatar.ai/nube.html?personaje=bugito', C('bugito'), 'Bugito'),
          v('https://digitalavatar.ai/nube.html?personaje=angelito', C('angelito'), 'Angelito'),
        ]),
        texto: 'Soy George Lucas. Todo buen relato necesita personajes, y en digitalavatar.ai nacen los nuestros. Este es Admirito, la nube de AdmiraNeXT: conversa por texto o por voz y atiende en cada Xpacio. De él salen los Admiritos: Bugito, el diablillo de las incidencias, que provoca fallos para ponernos a prueba, y Angelito, que nos ayuda. Bots con personalidad que trabajan para los clientes de Admira.',
      }),
      Object.freeze({
        id: 'cierre', inicio: '9:50', fin: '10:00', titulo: 'Cierre y preguntas', consejero: 'Mira Murati',
        vistas: Object.freeze([v('https://admira.tv/?intro=0&lang=es', C('apertura'), 'admira.tv')]),
        texto: 'Soy Mira Murati, COO del Consejo. Repasamos: admira.studio crea, admira.store distribuye, admira.tv reproduce, admira.app coordina y admira.biz monetiza; ainimation.studio da un gemelo digital a los objetos y digitalavatar.ai pone cara y voz a los Admiritos. La visión sin ejecución es alucinación, y todo lo que habéis visto está funcionando. Ahora, vuestras preguntas.',
      }),
    ]),
  }),
]);

/** Lista para la carpeta (copias: el menú no muta el módulo). */
export function listPresentaciones() {
  return PRESENTACIONES.map((p) => ({ id: p.id, label: p.label, ico: p.ico, titulo: p.titulo, franja: p.franja, bloques: p.bloques.length }));
}

export function presentacionById(id) {
  const k = String(id || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  return PRESENTACIONES.find((p) => p.id === k || p.label.toLowerCase().replace(/[^a-z0-9]/g, '') === k) || null;
}

export function consejeroDe(persona) {
  const c = CONSEJEROS[persona];
  return c ? { persona, rol: c.rol, mesa: c.mesa, genero: c.genero, retrato: RETRATOS[persona] || '' } : null;
}

/** Índice siguiente / anterior dentro de la presentación (null = fin). */
export function siguiente(p, i) { return p && i + 1 < p.bloques.length ? i + 1 : null; }
export function anterior(p, i) { return Math.max(0, (Number(i) || 0) - 1); }

/** Segundos que tarda en decirse un texto en castellano (~14 caracteres/s, como el guion del Consejo). */
export function estimarSegundos(texto) {
  const n = String(texto || '').trim().length;
  return n ? Math.round((n / 14 + 0.8) * 10) / 10 : 0;
}

/**
 * ¿Puede sonar esta voz para este consejero? Normas de Carlos: Mira es la única mujer y solo habla con voz femenina
 * es-ES; los consejeros hombres, con voz masculina. genero: 'f' | 'm' | '' (desconocido), lang: de la voz.
 * motor 'grok': el servidor ya garantiza la voz (Mira solo con voz Grok femenina); motor 'navegador': se comprueba.
 */
export function vozPermitida(persona, { motor, genero, lang } = {}) {
  const c = CONSEJEROS[persona];
  if (!c) return false;
  if (motor === 'grok') return true;
  if (c.genero === 'f') return genero === 'f' && /^es([-_]|$)/i.test(String(lang || ''));
  return genero !== 'f';
}

/** «09:12» en hora de Madrid. */
export function horaMadrid(ms) {
  try {
    return new Date(ms).toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch (e) { return ''; }
}

/** Comprobación de las normas de marca y de reparto (la usan los tests). */
export function validar(p) {
  const errores = [];
  if (!p || !p.bloques || !p.bloques.length) return ['sin bloques'];
  const txt = JSON.stringify(p);
  if (/portaventura/i.test(txt)) errores.push('marca: no puede salir PortAventuraNeXT');
  p.bloques.forEach((b, i) => {
    if (!CONSEJEROS[b.consejero]) errores.push('bloque ' + (i + 1) + ': consejero desconocido');
    if (!RETRATOS[b.consejero]) errores.push('bloque ' + (i + 1) + ': sin retrato');
    if (!b.vistas || !b.vistas.length) errores.push('bloque ' + (i + 1) + ': sin web');
    (b.vistas || []).forEach((w) => { if (!/^https:\/\//.test(w.url)) errores.push('bloque ' + (i + 1) + ': url no https'); if (!w.captura) errores.push('bloque ' + (i + 1) + ': sin captura'); });
    if (!b.texto || b.texto.length < 40) errores.push('bloque ' + (i + 1) + ': texto corto');
  });
  return errores;
}
