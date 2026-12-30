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
 * Las webs con puerta de Google (admira.store) se enseñan con una vista pública que no pide sesión (Xpacios): la presentación nunca se queda en un login.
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
  'Steve Jobs': '/assets/consejo-vacio/leyendas-steve-jobs.webp',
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
  'Steve Jobs': Object.freeze({ rol: 'CEO', mesa: 'Leyendas', genero: 'm' }),
});

const C = (id) => BASE_CAPTURAS + 'admiranext/' + id + '.jpg';
const v = (url, captura, etiqueta, vivo) => Object.freeze({ url, captura, etiqueta, vivo: vivo !== false });

/** Presentación a inversores de PortAventuraNeXT (viernes 18-dic-2026): reloj de 15 min desde la apertura del Consejo. */
export const URL_PRESENTACION_PAN = '/pan/presentacion/?demo=15#consejo';
export const URL_PRESENTACION_PAN_EN = '/pan/presentation/?demo=15#consejo';
/** Versión 2 «Sala del consejo» con Macintosh 1984 sobre la mesa (Carlos, 18-dic-2026): 15 min + interfaz 3D en el Mac. */
export const URL_PRESENTACION_PAN_SALA = '/pan/presentacion/sala/?demo=15';
export const URL_PRESENTACION_PAN_SALA_EN = '/pan/presentation/sala/?demo=15';
const vps = (t0, img, etiqueta) => v('/pan/presentacion/sala/?demo=15&t0=' + t0, BASE_CAPTURAS + 'portaventuranext-sala/' + img + '.jpg', etiqueta, true);
/* Web interactiva real vía proxy autenticado same-origin /pan/* (Carlos, 18-dic-2026: «la presentación tiene que ser interactiva como si abriese la pagina web que hemos creado»); la captura queda solo como póster mientras carga. */
const vp = (cap, etiqueta) => v('/pan/presentacion/#' + cap, BASE_CAPTURAS + 'portaventuranext/' + cap + '.jpg', 'Presentación · ' + etiqueta, true);
export const URL_VISOR_CALLAO = 'https://www.admiranext.com/demo/clientes/callao-city-lights/';
const vc = (img, etiqueta, vivo) => v(URL_VISOR_CALLAO, '/windows95/media/callao/' + img + '.png', etiqueta, vivo);
export const URL_PRESENTACION_ALSEA = 'https://www.admiranext.com/presentaciones/alsea-cafeteria-3d-3actos/presentacion';
export const URL_GEMELO_ALSEA = 'https://www.admira.store/admira-xp/previews/cafeteria-starbucks/';
export const URL_VITRINA_ALSEA = 'https://www.admira.store/admira-xp/previews/vitrina-starbucks/';
const va = (url, img, etiqueta, vivo) => v(url, BASE_CAPTURAS + 'alsea-cafeteria/' + img + '.jpg', etiqueta, vivo);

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
        // Carlos 18-dic-2026 (pt547u): «que no tengamos que loginarnos 7 veces». admira.store/ pide Google: se enseña en vivo
        // la portada pública de Xpacios (admira.store/xpacios/), que no pide sesión.
        vistas: Object.freeze([v('https://www.admira.store/xpacios/', C('admira-store'), 'admira.store · Xpacios')]),
        texto: 'Soy Jony Ive. admira.store es donde se guarda y se distribuye lo que se crea. Aquí veis sus Xpacios: vuestros locales como gemelos isométricos, gestionables en remoto, sin pasar por ninguna puerta de acceso. El interior sigue protegido: se entra con la cuenta de Google de Admira, la sesión se conserva treinta días en el navegador y los permisos se comprueban en AdmiraNeXT.',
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
  // Carlos 17-dic-2026 (t1346u): «siempre deja las presentaciones en su sitio dentro de win95 de admira.live».
  // Presentación a inversores del viernes 18-dic-2026 (portaventura-next, /dmz/presentacion/?demo=15): tres actos
  // (Intro 0:00–3:00 · Nudo 3:00–11:00 · Desenlace 11:00–15:00), 11 capítulos y la apertura «El Consejo se presenta»
  // (seis consejeros, 7,5 s cada uno). Textos SOLO de esa presentación (capítulos y líneas de consejero.js) y de su
  // escaleta demo-15min-viernes.md. Las páginas están tras Cloudflare Access: se enseñan con su captura (vivo=false).
  Object.freeze({
    id: 'portaventuranext',
    label: 'PortAventuraNeXT',
    ico: 'demoPan',
    marca: 'portaventuranext',
    titulo: 'PortAventuraNeXT · NetflixVentura, presentación a inversores en tres actos',
    franja: '0:00–15:00 · viernes 18-dic-2026',
    enlaces: Object.freeze([
      Object.freeze({ etiqueta: 'Presentación oficial · 15 min', url: URL_PRESENTACION_PAN }),
      Object.freeze({ etiqueta: 'Demo Win95 · guion hablado del Consejo', demo: 'portaventuranext' }),
    ]),
    bloques: Object.freeze([
      Object.freeze({
        id: 'consejo-jobs', inicio: '0:00', fin: '0:07', acto: 'Intro', titulo: 'El Consejo se presenta · modelo de negocio', consejero: 'Steve Jobs',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'El Consejo se presenta: seis consejeros acompañan esta presentación. Soy Steve Jobs, modelo de negocio. Traigo el porqué y el modelo: un activo sano que se multiplica sin hormigón nuevo.',
      }),
      Object.freeze({
        id: 'consejo-wozniak', inicio: '0:07', fin: '0:15', acto: 'Intro', titulo: 'El Consejo se presenta · plataforma', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'Soy Steve Wozniak, plataforma. Traigo cómo se opera: un gemelo con mando a distancia, no un dashboard.',
      }),
      Object.freeze({
        id: 'consejo-lucas', inicio: '0:15', fin: '0:22', acto: 'Intro', titulo: 'El Consejo se presenta · storyworld Netflix', consejero: 'George Lucas',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'Soy George Lucas, storyworld Netflix. Traigo la historia: una temporada que se vive entre Xpacios con un solo pasaporte.',
      }),
      Object.freeze({
        id: 'consejo-disney', inicio: '0:22', fin: '0:30', acto: 'Intro', titulo: 'El Consejo se presenta · Xperiencia', consejero: 'Walt Disney',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'Soy Walt Disney, Xperiencia. Traigo la experiencia: primero emocionar, después la máquina.',
      }),
      Object.freeze({
        id: 'consejo-lasseter', inicio: '0:30', fin: '0:37', acto: 'Intro', titulo: 'El Consejo se presenta · historia y personajes', consejero: 'John Lasseter',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'Soy John Lasseter, historia y personajes. Traigo los personajes: asistentes con skin que conocen la misión de cada visitante.',
      }),
      Object.freeze({
        id: 'consejo-elon', inicio: '0:37', fin: '0:45', acto: 'Intro', titulo: 'El Consejo se presenta · escala y operación', consejero: 'Elon Musk',
        vistas: Object.freeze([vp('consejo', 'Consejo')]),
        texto: 'Soy Elon Musk, escala y operación. Traigo la escala: lo que funciona en un Xpacio se replica en todo el resort. Son líneas de guion escritas para cada consejero, no citas reales de ninguna persona.',
      }),
      Object.freeze({
        id: 'intro', inicio: '0:45', fin: '3:00', acto: 'Intro', titulo: 'Inicio · NetflixVentura', consejero: 'Walt Disney',
        vistas: Object.freeze([vp('intro', 'Inicio')]),
        texto: 'Soy Walt Disney y abro NetflixVentura. Una temporada, un solo pasaporte: cuatro Xpacios, un modelo tokenizado y una IA que hace cada visita personal, cada operación más eficiente y cada pantalla rentable. Tres focos: mejorar la Xperiencia del parque, ahorrar con gestión digitalizada y nuevos ingresos con Retail Media+. Primero la experiencia. Después la máquina.',
      }),
      Object.freeze({
        id: 'mapa', inicio: '3:00', fin: '5:30', acto: 'Nudo', titulo: 'Mapa · Hawkins, conectado por un pasaporte', consejero: 'George Lucas',
        vistas: Object.freeze([vp('mapa', 'Mapa')]),
        texto: 'Soy George Lucas. El corazón del modelo es un circuito entre Xpacios: las líneas son derechos que viajan, y lo que consigues en uno se canjea en otro. Dos reglas: las recompensas de tiempo solo en franjas valle y cada canje lleva a otro Xpacio. Cuatro Xpacios, una sola historia. El gemelo 3D del parque se abre en otra pestaña.',
      }),
      Object.freeze({
        id: 'pasaporte', inicio: '5:30', fin: '6:00', acto: 'Nudo', titulo: 'Pasaporte Hawkins · capa 1, el token', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vp('pasaporte', 'Pasaporte')]),
        texto: 'Soy Steve Wozniak. Capa uno, el token: una credencial única, sea la app, una pulsera NFC, el QR de entrada o la tarjeta de la habitación del Hotel Creel. Cada token es un derecho concreto, nunca un valor abstracto: sin cripto, sin mercado secundario, sin rendimientos.',
      }),
      Object.freeze({
        id: 'ia', inicio: '6:00', fin: '8:30', acto: 'Nudo', titulo: 'La IA que mueve Hawkins · capa 2', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vp('ia', 'IA')]),
        texto: 'Capa dos, común a los cuatro Xpacios: la IA que mueve Hawkins. Asistentes con skin, Dustin en la Store, Robin en recepción y Steve en Benny\'s, que conocen el pasaporte, las misiones y el estado en directo. Propone el siguiente mejor paso para cada visitante según aforo y clima, y nunca toca el precio base de la entrada. Un gemelo operativo: un mando a distancia, no un dashboard.',
      }),
      Object.freeze({
        id: 'retail', inicio: '8:30', fin: '9:30', acto: 'Nudo', titulo: 'Retail Media+ · foco 3 en detalle', consejero: 'Steve Jobs',
        vistas: Object.freeze([vp('retail', 'Retail Media+')]),
        texto: 'Soy Steve Jobs. En Retail Media+ el anuncio se elige por lo que el visitante está haciendo, no por quién es: audiencias medidas con visión anónima y un circuito de atribución que el token cierra, de la impresión a la venta. F1, la palanca mayor. F2, la más controlable. F3, la que paga la plataforma.',
      }),
      Object.freeze({
        id: 'ingresos', inicio: '9:30', fin: '10:00', acto: 'Nudo', titulo: 'Ingresos · quién gana qué', consejero: 'Steve Jobs',
        vistas: Object.freeze([vp('ingresos', 'Ingresos')]),
        texto: 'Quién gana qué, con tres actores: Netflix como licenciante, PortAventura como operador y AdmiraNeXT como proveedor tecnológico del pasaporte, la IA, el gemelo y admira.tv. Son propuestas nuestras. Concepto, no acuerdos.',
      }),
      Object.freeze({
        id: 'piloto', inicio: '10:00', fin: '10:40', acto: 'Nudo', titulo: 'Piloto · la señal de las cuatro campanadas', consejero: 'George Lucas',
        vistas: Object.freeze([vp('piloto', 'Piloto')]),
        texto: 'Soy George Lucas. El piloto, de ocho a doce semanas y en hipótesis: una misión en tres etapas, Atracción, Restaurante y Store, medida contra un grupo de control con el porcentaje que completa las tres etapas y el NPS.',
      }),
      Object.freeze({
        id: 'ruta', inicio: '10:40', fin: '11:00', acto: 'Nudo', titulo: 'Hoja de ruta · Señal, Temporada, Plataforma', consejero: 'Walt Disney',
        vistas: Object.freeze([vp('ruta', 'Hoja de ruta')]),
        texto: 'Soy Walt Disney. La hoja de ruta, con plazos de hipótesis: Señal, de cero a tres meses; Temporada, de tres a nueve; y Plataforma, de nueve a dieciocho. Solo se escala lo que emociona y se mide.',
      }),
      Object.freeze({
        id: 'escenario', inicio: '11:00', fin: '13:30', acto: 'Desenlace', titulo: 'Tokenizada · PortAventura hoy → PortAventura Tokenizada', consejero: 'Steve Jobs',
        vistas: Object.freeze([vp('escenario', 'Tokenizada')]),
        texto: 'Soy Steve Jobs. El clímax: partimos de las cuentas de 2024 de Port Aventura Entertainment, con un EBITDA de 96,9 millones de euros. Escenario base: el EBITDA pasa a 107,5 millones, más 10,6. Conservador: más 3,2, hasta 100,1. Ambicioso: más 22,4, hasta 119,3. Son hipótesis para ordenar la conversación. El piloto es quien las mide.',
      }),
      Object.freeze({
        id: 'decisiones', inicio: '13:30', fin: '15:00', acto: 'Desenlace', titulo: 'Decisiones · para decidir juntos', consejero: 'Walt Disney',
        vistas: Object.freeze([vp('decisiones', 'Decisiones')]),
        texto: 'Soy Walt Disney y cierro. Para decidir juntos, tres decisiones abren el piloto: el dueño del pasaporte, la entrada de marcas y el esquema. Gracias. Ahora, vuestras preguntas.',
      }),
    ]),
  }),
  // Carlos 18-dic-2026 (pt1353u): segunda versión de la presentación de PortAventuraNeXT en la Sala del consejo
  // con los 6 consejeros hablando alrededor de la mesa y un Macintosh 1984 encima mostrando diapositivas e interfaz 3D.
  Object.freeze({
    id: 'portaventuranextsala',
    label: 'PortAventuraNeXT · Sala del consejo',
    ico: 'demoPan',
    marca: 'portaventuranext',
    titulo: 'PortAventuraNeXT · Sala del consejo (Macintosh 1984 · 15 min)',
    franja: '0:00–15:00 · Sala del consejo + Mac 1984',
    enlaces: Object.freeze([
      Object.freeze({ etiqueta: 'Sala del consejo (ES) · Mac 1984', url: URL_PRESENTACION_PAN_SALA }),
      Object.freeze({ etiqueta: 'Council Room (EN) · Mac 1984', url: URL_PRESENTACION_PAN_SALA_EN }),
      Object.freeze({ etiqueta: 'Presentación clásica · 15 min', url: URL_PRESENTACION_PAN }),
    ]),
    bloques: Object.freeze([
      Object.freeze({
        id: 'consejo-jobs', inicio: '0:00', fin: '0:07', acto: 'Intro', titulo: 'Sala del consejo · Steve Jobs', consejero: 'Steve Jobs',
        vistas: Object.freeze([vps('0:00', 'inicio', 'Sala · Consejo')]),
        texto: 'En la Sala del consejo, con el Macintosh 1984 sobre la mesa. Soy Steve Jobs, modelo de negocio: traigo el porqué y el modelo, un activo sano que se multiplica sin hormigón nuevo.',
      }),
      Object.freeze({
        id: 'consejo-wozniak', inicio: '0:07', fin: '0:15', acto: 'Intro', titulo: 'Sala del consejo · Steve Wozniak', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vps('0:08', 'inicio', 'Sala · Consejo')]),
        texto: 'Soy Steve Wozniak, plataforma. Traigo cómo se opera: un gemelo con mando a distancia, no un dashboard.',
      }),
      Object.freeze({
        id: 'consejo-lucas', inicio: '0:15', fin: '0:22', acto: 'Intro', titulo: 'Sala del consejo · George Lucas', consejero: 'George Lucas',
        vistas: Object.freeze([vps('0:16', 'inicio', 'Sala · Consejo')]),
        texto: 'Soy George Lucas, storyworld Netflix. Traigo la historia: una temporada que se vive entre Xpacios con un solo pasaporte.',
      }),
      Object.freeze({
        id: 'consejo-disney', inicio: '0:22', fin: '0:30', acto: 'Intro', titulo: 'Sala del consejo · Walt Disney', consejero: 'Walt Disney',
        vistas: Object.freeze([vps('0:23', 'inicio', 'Sala · Consejo')]),
        texto: 'Soy Walt Disney, Xperiencia. Traigo la experiencia: primero emocionar, después la máquina.',
      }),
      Object.freeze({
        id: 'consejo-lasseter', inicio: '0:30', fin: '0:37', acto: 'Intro', titulo: 'Sala del consejo · John Lasseter', consejero: 'John Lasseter',
        vistas: Object.freeze([vps('0:31', 'inicio', 'Sala · Consejo')]),
        texto: 'Soy John Lasseter, historia y personajes. Traigo los personajes: asistentes con skin que conocen la misión de cada visitante.',
      }),
      Object.freeze({
        id: 'consejo-elon', inicio: '0:37', fin: '0:45', acto: 'Intro', titulo: 'Sala del consejo · Elon Musk', consejero: 'Elon Musk',
        vistas: Object.freeze([vps('0:38', 'inicio', 'Sala · Consejo')]),
        texto: 'Soy Elon Musk, escala y operación. Traigo la escala: lo que funciona en un Xpacio se replica en todo el resort.',
      }),
      Object.freeze({
        id: 'intro', inicio: '0:45', fin: '3:00', acto: 'Intro', titulo: 'Inicio en el Mac 1984 · NetflixVentura', consejero: 'Walt Disney',
        vistas: Object.freeze([vps('0:45', 'intro', 'Mac 1984 · Inicio')]),
        texto: 'Soy Walt Disney. En la pantalla del Macintosh 1984: NetflixVentura, una temporada y un solo pasaporte. Primero la experiencia; después la máquina.',
      }),
      Object.freeze({
        id: 'mapa', inicio: '3:00', fin: '5:30', acto: 'Nudo', titulo: 'Mapa · Interfaz 3D en el Macintosh 1984', consejero: 'George Lucas',
        vistas: Object.freeze([vps('3:00', 'mapa3d', 'Mac 1984 · Interfaz 3D')]),
        texto: 'Soy George Lucas. El Macintosh 1984 cambia a la interfaz 3D en vivo de PortAventuraNeXT: cuatro Xpacios, una sola historia, donde lo que se gana en uno se canjea en otro.',
      }),
      Object.freeze({
        id: 'pasaporte', inicio: '5:30', fin: '6:00', acto: 'Nudo', titulo: 'Pasaporte Hawkins · capa 1', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vps('5:30', 'intro', 'Mac 1984 · Pasaporte')]),
        texto: 'Soy Steve Wozniak. Cada tienda, mesa, atracción y visitante tiene una identidad digital: derechos concretos sin cripto ni mercado secundario.',
      }),
      Object.freeze({
        id: 'ia', inicio: '6:00', fin: '8:30', acto: 'Nudo', titulo: 'La IA que mueve Hawkins · capa 2', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vps('6:00', 'intro', 'Mac 1984 · IA')]),
        texto: 'Capa dos: asistentes con skin que conocen el pasaporte y el estado en directo. Un gemelo operativo: un mando a distancia, no un dashboard.',
      }),
      Object.freeze({
        id: 'retail', inicio: '8:30', fin: '9:30', acto: 'Nudo', titulo: 'Retail Media+ · foco 3', consejero: 'Steve Jobs',
        vistas: Object.freeze([vps('8:30', 'escenario', 'Mac 1984 · Retail Media+')]),
        texto: 'Soy Steve Jobs. F1, la palanca mayor. F2, la más controlable. F3, Retail Media+, la que paga la plataforma con atribución cerrada por el token.',
      }),
      Object.freeze({
        id: 'ingresos', inicio: '9:30', fin: '10:00', acto: 'Nudo', titulo: 'Ingresos · quién gana qué', consejero: 'Steve Jobs',
        vistas: Object.freeze([vps('9:30', 'escenario', 'Mac 1984 · Ingresos')]),
        texto: 'Tres actores: Netflix como licenciante, PortAventura como operador y AdmiraNeXT como proveedor tecnológico. Son propuestas nuestras: concepto, no acuerdos.',
      }),
      Object.freeze({
        id: 'piloto', inicio: '10:00', fin: '10:40', acto: 'Nudo', titulo: 'Piloto · Interfaz 3D Ferrari Land en el Mac 1984', consejero: 'George Lucas',
        vistas: Object.freeze([vps('10:00', 'mapa3d', 'Mac 1984 · Piloto 3D')]),
        texto: 'Soy George Lucas. Volvemos a la interfaz 3D en el Macintosh 1984 sobre Ferrari Land: una misión en tres etapas, Atracción, Restaurante y Store, medida contra grupo de control.',
      }),
      Object.freeze({
        id: 'ruta', inicio: '10:40', fin: '11:00', acto: 'Nudo', titulo: 'Hoja de ruta · Señal, Temporada, Plataforma', consejero: 'Walt Disney',
        vistas: Object.freeze([vps('10:40', 'intro', 'Mac 1984 · Hoja de ruta')]),
        texto: 'Soy Walt Disney. Señal, Temporada, Plataforma: solo se escala lo que emociona y se mide.',
      }),
      Object.freeze({
        id: 'escenario', inicio: '11:00', fin: '13:30', acto: 'Desenlace', titulo: 'Tokenizada · cifras en el Mac 1984', consejero: 'Steve Jobs',
        vistas: Object.freeze([vps('11:26', 'escenario', 'Mac 1984 · Tokenizada')]),
        texto: 'Soy Steve Jobs. Desde las cuentas de 2024 (EBITDA de 96,9 millones de euros): escenario base 107,5 (+10,6), conservador 100,1 (+3,2) y ambicioso 119,3 (+22,4). Todo son hipótesis.',
      }),
      Object.freeze({
        id: 'decisiones', inicio: '13:30', fin: '15:00', acto: 'Desenlace', titulo: 'Decisiones · para decidir juntos', consejero: 'Walt Disney',
        vistas: Object.freeze([vps('13:30', 'escenario', 'Mac 1984 · Decisiones')]),
        texto: 'Soy Walt Disney y cierro desde la Sala del consejo. Tres decisiones abren el piloto: el dueño del pasaporte, la entrada de marcas y el esquema. Gracias.',
      }),
    ]),
  }),
  // Presentación en 3 actos de la cafetería 3D Hiperreal PBR para Alsea (21-dic-2026).
  // Identidad neutra COFFEE & ROASTERY · ALSEA DEMO, cero logos de Starbucks y cero precios inventados.
  Object.freeze({
    id: 'alsea',
    label: 'Alsea · Cafetería 3D (3 actos)',
    ico: 'demoAdmira',
    marca: 'admiranext',
    titulo: 'Alsea · Cafetería 3D Hiperreal PBR en tres actos',
    franja: '0:00–15:00 · 3 actos (Intro, Nudo, Desenlace)',
    enlaces: Object.freeze([
      Object.freeze({ etiqueta: 'Sala web AdmiraNeXT · Alsea (3 actos)', url: URL_PRESENTACION_ALSEA }),
      Object.freeze({ etiqueta: 'Gemelo 3D abierto · Visita Guiada', url: URL_GEMELO_ALSEA }),
    ]),
    bloques: Object.freeze([
      Object.freeze({
        id: 'intro-reto', inicio: '0:00', fin: '2:30', acto: 'Intro', titulo: 'Acto 1 · De pantallas aisladas a un espacio vivo', consejero: 'Walt Disney',
        vistas: Object.freeze([va(URL_GEMELO_ALSEA, 'intro', 'Alsea · Gemelo 3D en vivo', true)]),
        texto: 'Soy Walt Disney. XpaceOS, el Consejo de Silicio y nuestras herramientas en vivo convierten pantallas aisladas en un solo organismo que cuenta una única historia.',
      }),
      Object.freeze({
        id: 'intro-piloto', inicio: '2:30', fin: '5:00', acto: 'Intro', titulo: 'Acto 1 · Piloto insignia alsea-sbux-021', consejero: 'Jony Ive',
        vistas: Object.freeze([va(URL_VITRINA_ALSEA, 'vitrina', 'Gemelo 3D · Piloto alsea-sbux-021 · Vitrina', true)]),
        texto: 'Soy Jony Ive. Piloto real: alsea-sbux-021, Paseo de Gràcia 103, con la identidad neutra COFFEE & ROASTERY · ALSEA DEMO hasta que Alsea autorice su marca.',
      }),
      Object.freeze({
        id: 'nudo-skus', inicio: '5:00', fin: '8:00', acto: 'Nudo', titulo: 'Acto 2 · Gemelo Hiperreal PBR: 223 SKUs en 7 zonas', consejero: 'John Lasseter',
        vistas: Object.freeze([va(URL_GEMELO_ALSEA, 'vitrina', 'Gemelo 3D · 223 SKUs clicables', true)]),
        texto: 'Soy John Lasseter. Gemelo Hiperreal PBR: 223 SKUs clicables en siete zonas: estantería, vitrina, barra, caja, seis menú boards, sala y fachada.',
      }),
      Object.freeze({
        id: 'nudo-sync', inicio: '8:00', fin: '10:30', acto: 'Nudo', titulo: 'Acto 2 · 8/8 SYNC en tres franjas y Visita Guiada', consejero: 'Steve Wozniak',
        vistas: Object.freeze([va(URL_GEMELO_ALSEA, 'campana', 'Gemelo 3D · 8/8 SYNC Campaña', true)]),
        texto: 'Soy Steve Wozniak. Ocho pantallas en 8/8 SYNC entre Mañana, Tarde y Campaña, con luz 3D en vivo y una Visita Guiada de tres actos y siete paradas.',
      }),
      Object.freeze({
        id: 'desenlace-escala', inicio: '10:30', fin: '13:00', acto: 'Desenlace', titulo: 'Acto 3 · Escalado al circuito de 10 tiendas Alsea México', consejero: 'Steve Jobs',
        vistas: Object.freeze([va(URL_GEMELO_ALSEA, 'sala', 'Gemelo 3D · Escalado y gobierno', true)]),
        texto: 'Soy Steve Jobs. Desde admira.app escalamos el piloto, con gobierno centralizado, al circuito de diez tiendas de Alsea México y al resto del parque.',
      }),
      Object.freeze({
        id: 'desenlace-decisiones', inicio: '13:00', fin: '15:00', acto: 'Desenlace', titulo: 'Acto 3 · Tres decisiones para avanzar juntos', consejero: 'Walt Disney',
        vistas: Object.freeze([va(URL_GEMELO_ALSEA, 'sala', 'Gemelo 3D · Decisiones', true)]),
        texto: 'Soy Walt Disney. Cerramos con tres decisiones: activos oficiales de marca, campañas por franja en las ocho pantallas y la primera tienda piloto.',
      }),
    ]),
  }),
  // Presentación en 3 actos de Proyecto Callao para Gustavo Cantatore (martes 22-dic-2026 · 10:30 CET).
  // 100 % fiel al PDF de Gustavo Cantatore (4-dic-2026), sin inventar cifras ni clientes.
  Object.freeze({
    id: 'callao',
    label: 'Proyecto Callao · Gustavo Cantatore (3 actos)',
    ico: 'callaocitylights',
    marca: 'admiranext',
    titulo: 'Proyecto Callao · Palacio de la Prensa, FNAC y Dominio Total (3 actos)',
    franja: '0:00–15:00 · Martes 22-dic-2026 · 10:30 CET · 3 actos (Intro, Nudo, Desenlace)',
    enlaces: Object.freeze([
      Object.freeze({ etiqueta: 'Palacio de la Prensa (Unreal)', url: 'callaocitylights://prensa/' }),
      Object.freeze({ etiqueta: 'FNAC · Callao 5 (Unreal)', url: 'callaocitylights://fnac/' }),
      Object.freeze({ etiqueta: 'Vídeo MP4 en vivo (Unreal)', url: 'callaocitylights://video/' }),
      Object.freeze({ etiqueta: 'Pase guiado 90 s (Unreal)', url: 'callaocitylights://guia/' }),
      Object.freeze({ etiqueta: 'Visor web Callao', url: URL_VISOR_CALLAO }),
    ]),
    intervenciones: Object.freeze({
      'Walt Disney': 'Soy Walt Disney. La Plaza del Callao es un escenario vivo: cuando las nueve pantallas cuentan una misma historia desde XpaceOS, el transeúnte no ve publicidad, vive un espectáculo.',
      'Steve Jobs': 'Soy Steve Jobs. Ya operamos El Corte Inglés en Callao. Integrar Palacio de la Prensa y FNAC Callao 5 en un solo sistema elimina fricción y prepara el Dominio Total de la plaza.',
      'Jony Ive': 'Soy Jony Ive. En Palacio de la Prensa componemos 74 metros cuadrados en 4096 por 2160 píxeles sobre cinco superficies exactas sin costuras visibles, respetando la arquitectura de Gran Vía.',
      'Steve Wozniak': 'Soy Steve Wozniak. En FNAC Callao 5 sincronizamos el ciclo de 120 segundos al fotograma: 100 segundos de convivencia publicidad, programática 9:16 y Ayuntamiento, más 20 segundos de trampantojo íntegro.',
      'Jensen Huang': 'Soy Jensen Huang. Gestión local principal, respaldo en máquinas virtuales Windows, fibra dedicada, alarmas DataMiner y gemelo 3D en Unreal Engine 5.7 corriendo en tiempo real.',
      'John Lasseter': 'Soy John Lasseter. El trampantojo de 20 segundos a pantalla completa en FNAC y las cinco caras de Palacio de la Prensa permiten coreografías 3D memorables sin perder ni un fotograma.',
      'Elon Musk': 'Soy Elon Musk. Automatizar con Hivestack y Broadsign frente al setenta por ciento manual actual reduce errores operativos y dispara la capacidad comercial de la plaza.',
      'Mira Murati': 'Soy Mira Murati. La certificación unificada por cliente, campaña, fechas y pantalla elimina el cruce manual entre Scala y otras herramientas y da trazabilidad inmediata.',
      'George Lucas': 'Soy George Lucas. Las acciones especiales y juegos interactivos en gran formato necesitan narrativa fluida y rendimiento real por encima de 4000 píxeles; por eso los probamos desde el día uno.',
      'Dieter Rams': 'Soy Dieter Rams. Menos herramientas inconexas, más claridad: qué cubrimos, qué validamos en pruebas y un JPEG negro limpio fuera de emisión.',
      'Warren Buffett': 'Soy Warren Buffett. Un plan de pruebas transparente antes de cerrar alcance protege el presupuesto, elimina sorpresas técnicas y asegura retorno comercial en la plaza más vista de España.',
      'Ryan Reynolds': 'Soy Ryan Reynolds. Gustavo pidió mente fresca: tener al Consejo de Consejeros en vivo en la tecla H y el gemelo 3D de Callao delante convierte una reunión técnica en un momento inolvidable.',
    }),
    bloques: Object.freeze([
      Object.freeze({
        id: 'callao-intro-mente', inicio: '0:00', fin: '2:30', acto: 'Intro', titulo: 'Acto 1 · La plaza más vista de España merece mente fresca', consejero: 'Walt Disney',
        vistas: Object.freeze([vc('plaza', 'Plaza del Callao · 9 pantallas en vivo', true)]),
        texto: 'Soy Walt Disney. Gustavo, el 4 de diciembre nos dijiste: «Necesito ayuda, necesito apoyo y necesito mente fresca». Respondemos a tus cuatro expectativas: apoyo técnico en acciones especiales fluidas, cobertura clara de qué cubrimos y qué no, certificación unificada por cliente, campaña, fechas y pantalla sin cruzar Scala con otra herramienta, y esta demo desde cero con XpaceOS, el Consejo en la tecla H y nuestro gemelo 3D.',
      }),
      Object.freeze({
        id: 'callao-intro-mapa', inicio: '2:30', fin: '5:00', acto: 'Intro', titulo: 'Acto 1 · Mapa estratégico: ECI ya es nuestra; objetivo Prensa y FNAC', consejero: 'Steve Jobs',
        vistas: Object.freeze([vc('eci', 'El Corte Inglés (#CallaoECI) · Plaza del Callao', true)]),
        texto: 'Soy Steve Jobs. El Corte Inglés (#CallaoECI) ya es nuestra y la operamos con Admira. El objetivo de esta reunión con Gustavo Cantatore, Aroa González y Agustín Latienda es incorporar Palacio de la Prensa y FNAC Callao 5, trazando el horizonte del Dominio Total de la Plaza incluyendo Cines Callao.',
      }),
      Object.freeze({
        id: 'callao-nudo-prensa', inicio: '5:00', fin: '7:30', acto: 'Nudo', titulo: 'Acto 2 · Palacio de la Prensa: 74 m², 4096×2160 y 5 superficies', consejero: 'Jony Ive',
        vistas: Object.freeze([vc('prensa', 'Palacio de la Prensa · 74 m² · 5 superficies', true)]),
        texto: 'Soy Jony Ive. Palacio de la Prensa en Gran Vía cubre 74 metros cuadrados en pitch 3,9 milímetros sobre un lienzo de 4096 por 2160 píxeles con cinco superficies sin costura: Frontal 4096×512, Left Up 1024×512, Right Up 1024×512, Left Down 1024×768 y Right Down 1024×768, en MP4 H.264 a 10 Mb/s, JPEG RGB y HTML con variables de rotación, horarios y clima.',
      }),
      Object.freeze({
        id: 'callao-nudo-fnac', inicio: '7:30', fin: '10:30', acto: 'Nudo', titulo: 'Acto 2 · FNAC Callao 5: ciclo 120 s al fotograma + Hivestack/Broadsign', consejero: 'Steve Wozniak',
        vistas: Object.freeze([vc('fnac', 'FNAC · Callao 5 · 1008×4156 px', true)]),
        texto: 'Soy Steve Wozniak. En FNAC Callao 5 —1008 por 4156 píxeles, pitch 6 milímetros, MP4 H.264 a 20 Mb/s— resolvemos el ciclo de 120 segundos al fotograma: 100 segundos de publicidad arriba con propuesta de dos marcos programáticos 9:16 de 1008×1792 y Ayuntamiento abajo en cuatro bloques de 25 segundos (1008×1780), cerrando con 20 segundos de trampantojo a pantalla completa sin desfase ni cortes, e integrando Hivestack y Broadsign frente al setenta por ciento manual actual.',
      }),
      Object.freeze({
        id: 'callao-nudo-infra', inicio: '10:30', fin: '12:30', acto: 'Nudo', titulo: 'Acto 2 · Infraestructura real, DataMiner y Unreal Engine 5.7', consejero: 'Jensen Huang',
        vistas: Object.freeze([vc('cines', 'Cines Callao · Infraestructura y gemelo 3D', true)]),
        texto: 'Soy Jensen Huang. Operamos con gestión local principal y respaldo en máquinas virtuales Windows, túnel de fibra dedicado, alarmas en DataMiner, comprobación por cámaras y JPEG negro fuera de emisión. Abajo tenéis acceso directo en Unreal 5.7 a Palacio de la Prensa, FNAC, vídeo MP4 en vivo y el visor web interactivo.',
      }),
      Object.freeze({
        id: 'callao-desenlace-dominio', inicio: '12:30', fin: '15:00', acto: 'Desenlace', titulo: 'Acto 3 · Dominio Total de las 9 pantallas y 3 pasos sin riesgo', consejero: 'Walt Disney',
        vistas: Object.freeze([vc('plaza', 'Dominio Total · 9 pantallas de Callao', true)]),
        texto: 'Soy Walt Disney. Cerramos con el Dominio Total de las nueve pantallas de Callao desde un solo cerebro y un plan de pruebas transparente: fichas de reproductores Windows, fluidez HTML sobre 4000 píxeles, streaming y juegos, cero fotogramas en FNAC y certificación agrupada. Tres pasos para decidir mañana: compartir fichas y maqueta, prueba real FNAC 120 s más Palacio 5 piezas, y propuesta cerrada con alcance claro.',
      }),
    ]),
  }),
]);

/** Lista para la carpeta (copias: el menú no muta el módulo). */
/** PDF de los planes #ideaIA del entrenamiento nocturno (Carlos, 30-dic-2026, pt1421u): cada presentación vive en
 *  Inicio › Documentos › Presentaciones. Se abren como PDF en una pestaña (solo con sesión). */
export const PDF_IDEAIA = Object.freeze([
  ['3292', 'Elon', 'Digital signage en el idioma de cada tienda'],
  ['3293', 'Jensen', 'Imágenes generadas en la propia pantalla'],
  ['3294', 'Mira', 'Miniaplicaciones de Pixeria'],
  ['3295', 'Jony', 'Terminal táctil de pared'],
  ['3296', 'Lasseter', 'Admiritos que hablan'],
  ['3297', 'Jobs', 'Dime qué buscas'],
  ['3298', 'Wozniak', 'Ojo de pantalla'],
  ['3299', 'Disney', 'Escaparate de luz'],
  ['3300', 'Lucas', 'Toma maestra'],
  ['3301', 'Elon', 'Inspector de flota'],
  ['3302', 'Elon', 'Puerta determinista'],
  ['3303', 'Jensen', 'Respuestas estructuradas en el navegador'],
  ['3304', 'Mira', 'Decisiones al instante'],
  ['3305', 'Jony', 'Mac clásico en miniatura'],
  ['3310', 'Lasseter', 'Arena de luz'],
  ['3306', 'Jobs', 'Descubrimiento personal'],
  ['3307', 'Wozniak', 'Conteo por zonas'],
  ['3308', 'Disney', 'Escena que reacciona'],
  ['3309', 'Lucas', 'Marca una vez'],
  ['3311', 'Carlos', 'Mando IoT de tienda'],
  ["3322", "Elon", "Arnés de agentes en cuatro capas"],
  ["3321", "Jensen", "Visión ligera en el player"],
  ["3314", "Mira", "Contenido que siempre cumple las reglas"],
  ["3323", "Jony", "Carcasa clásica, pantalla de hoy"],
  ["3315", "Lasseter", "Hoja de personaje para los Admiritos"],
  ["3317", "Jobs", "Marca una vez, anuncio al momento"],
  ["3318", "Wozniak", "Distancia entre personas ante la pantalla"],
  ["3319", "Disney", "Escaparate redondo de historias"],
  ["3320", "Lucas", "Mismo anuncio, otro vestuario y otro escenario"],
  ["3316", "Carlos", "Panel IoT de tienda"],
  ["3331", "Elon", "Candado de pruebas para agentes"],
  ["3324", "Jensen", "Modelo local en el player"],
  ["3325", "Mira", "Buscar el Stock por lo que se ve"],
  ["3326", "Jony", "Teclas gigantes para la tienda"],
  ["3327", "Lasseter", "Hoja de expresiones"],
  ["3328", "Jobs", "Mostrador que traduce en vivo"],
  ["3329", "Wozniak", "Mapa de calor de la tienda"],
  ["3330", "Disney", "Árbol de luz sincronizado"],
  ["3333", "Lucas", "Una imagen, todos los formatos"],
  ["3332", "Carlos", "Sensor ambiental de tienda"],
].map(([pieza, quien, titulo]) => Object.freeze({ id: 'ideaia' + pieza, label: '#ideaIA ' + pieza + ' · ' + quien + ' · ' + titulo, ico: 'txt', pdf: '/windows95/presentaciones/ideaia/ideaia-' + pieza + '-' + ({ '3292': 'digital-signage-idiomas', '3293': 'imagenes-locales-webgpu', '3294': 'miniaplicaciones-pixeria', '3295': 'terminal-tactil-pared', '3296': 'admiritos-lipsync', '3297': 'asesor-dime-que-buscas', '3298': 'ojo-de-pantalla', '3299': 'escaparate-de-luz', '3300': 'toma-maestra', '3301': 'inspector-de-flota', '3302': 'puerta-determinista', '3303': 'respuestas-estructuradas-navegador', '3304': 'decisiones-al-instante', '3305': 'mac-clasico-miniatura', '3306': 'descubrimiento-personal', '3307': 'conteo-por-zonas', '3308': 'escena-que-reacciona', '3309': 'marca-una-vez', '3310': 'arena-de-luz', '3311': 'mando-iot-tienda', '3314': 'contenido-que-siempre-cumple-las-reglas', '3315': 'hoja-de-personaje-para-los-admiritos', '3316': 'panel-iot-de-tienda', '3317': 'marca-una-vez-anuncio-al-momento', '3318': 'distancia-entre-personas-ante-la-pantalla', '3319': 'escaparate-redondo-de-historias', '3320': 'mismo-anuncio-otro-vestuario-y-otro-escenario', '3321': 'vision-ligera-en-el-player', '3322': 'arnes-de-agentes-en-cuatro-capas', '3323': 'carcasa-clasica-pantalla-de-hoy', '3324': 'modelo-local-en-el-player', '3325': 'buscar-el-stock-por-lo-que-se-ve', '3326': 'teclas-gigantes-para-la-tienda', '3327': 'hoja-de-expresiones', '3328': 'mostrador-que-traduce-en-vivo', '3329': 'mapa-de-calor-de-la-tienda', '3330': 'arbol-de-luz-sincronizado', '3331': 'candado-de-pruebas-para-agentes', '3332': 'sensor-ambiental-de-tienda', '3333': 'una-imagen-todos-los-formatos' }[pieza]) + '.pdf' })));

export function listPresentaciones() {
  return PRESENTACIONES.map((p) => ({ id: p.id, label: p.label, ico: p.ico, titulo: p.titulo, franja: p.franja, bloques: p.bloques.length, marca: p.marca || 'admiranext' }));
}

/** Lo que se lista en Inicio > Documentos > Presentaciones: las presentaciones y los PDF #ideaIA. */
export function listPresentacionesMenu() {
  return listPresentaciones().concat(PDF_IDEAIA.map((p) => ({ id: p.id, label: p.label, ico: p.ico, pdf: p.pdf })));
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
export function vozPermitida(persona, { motor, genero, lang, idioma } = {}) {
  const c = CONSEJEROS[persona];
  if (!c) return false;
  if (motor === 'grok') return true;
  // Mira: solo voz femenina; en español, de España (es-*); en inglés, una voz femenina inglesa (en-*).
  // Catalán: voz femenina ca-*.
  if (c.genero === 'f') return genero === 'f' && (idioma === 'en' ? /^en([-_]|$)/i : idioma === 'ca' ? /^ca([-_]|$)/i : /^es([-_]|$)/i).test(String(lang || ''));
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
  // Marca: una presentación de AdmiraNeXT no nombra PortAventuraNeXT; la de PortAventuraNeXT (marca propia) sí.
  if ((p.marca || 'admiranext') === 'admiranext' && /portaventura/i.test(txt)) errores.push('marca: no puede salir PortAventuraNeXT');
  (p.enlaces || []).forEach((e, i) => { if (!e.demo && !/^(?:https:\/\/|\/pan\/|callaocitylights:\/\/)/.test(String(e.url || ''))) errores.push('enlace ' + (i + 1) + ': url no https'); });
  p.bloques.forEach((b, i) => {
    if (!CONSEJEROS[b.consejero]) errores.push('bloque ' + (i + 1) + ': consejero desconocido');
    if (!RETRATOS[b.consejero]) errores.push('bloque ' + (i + 1) + ': sin retrato');
    if (!b.vistas || !b.vistas.length) errores.push('bloque ' + (i + 1) + ': sin web');
    (b.vistas || []).forEach((w) => { if (!/^(?:https:\/\/|\/pan\/)/.test(w.url)) errores.push('bloque ' + (i + 1) + ': url no https'); if (!w.captura) errores.push('bloque ' + (i + 1) + ': sin captura'); });
    if (!b.texto || b.texto.length < 40) errores.push('bloque ' + (i + 1) + ': texto corto');
  });
  return errores;
}
