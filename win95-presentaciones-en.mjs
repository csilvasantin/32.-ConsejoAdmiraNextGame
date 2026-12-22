/**
 * Presentaciones interactivas de Win95 en inglés (Carlos, 18-dic-2026 10:19, desde AdmiraNeXT03, pt549u):
 * «tenemos que tener la opción de selección de idioma (mínimo siempre castellano e inglés)».
 * Traducción al inglés de títulos, actos y guiones de cada bloque, rótulos de las vistas y enlaces, y textos de la
 * interfaz de la ventana «Presentación». El castellano sigue siendo el original de win95-presentaciones-lib.mjs.
 * Datos puros, sin DOM.
 */
export const IDIOMAS = Object.freeze(['es', 'ca', 'en']);
export const CLAVE_IDIOMA = 'admira-win95-pres-idioma';
export const CALIDADES_AUDIO = Object.freeze(['good', 'better', 'best']);
export const CLAVE_CALIDAD_AUDIO = 'admira-win95-pres-calidad-audio';

/** Normaliza «good», «better» o «best»; '' si no es ninguno. */
export function normalizaCalidadAudio(v) {
  const s = String(v == null ? '' : v).toLowerCase().trim();
  return (s === 'good' || s === 'better' || s === 'best') ? s : '';
}

/** Calidad de audio elegida: ?audio= / ?calidad= en URL manda; si no, lo guardado; por defecto 'best' (Grok). */
export function calidadAudioElegida(busqueda, guardado) {
  let q = '';
  try {
    const sp = new URLSearchParams(String(busqueda || ''));
    q = sp.get('audio') || sp.get('calidad') || '';
  } catch (_) {}
  return normalizaCalidadAudio(q) || normalizaCalidadAudio(guardado) || 'best';
}

/** Idioma de la presentación: ?lang=en|ca|es de la URL manda; si no, lo guardado; por defecto castellano. */
/** Normaliza «ca», «ca-ES», «en-US»… a es | ca | en; '' si no es ninguno. */
export function normalizaIdioma(v) {
  const s = String(v == null ? '' : v).toLowerCase().trim();
  return /^ca([-_]|$)/.test(s) ? 'ca' : /^en([-_]|$)/.test(s) ? 'en' : /^es([-_]|$)/.test(s) ? 'es' : '';
}

/** Código BCP-47 para la voz: ca-ES, en-US o es-ES. */
export function langVoz(idioma) { return idioma === 'ca' ? 'ca-ES' : idioma === 'en' ? 'en-US' : 'es-ES'; }

export function idiomaElegido(busqueda, guardado) {
  let q = '';
  try { q = String(new URLSearchParams(String(busqueda || '')).get('lang') || '').toLowerCase(); } catch (_) {}
  const qn = normalizaIdioma(q);
  return qn || normalizaIdioma(guardado) || 'es';
}

export const BLOQUES_EN = Object.freeze({
  admiranext: Object.freeze({
    apertura: { titulo: 'Opening · the AdmiraNeXT vision', texto: 'Good morning. I am Elon Musk and I open the Council presentation. AdmiraNeXT is a single platform with five legs: admira.studio to create, admira.store to distribute, admira.tv to play, admira.app to coordinate and admira.biz to monetise. On admira.tv you can see it at a glance: twenty connected solutions that make spaces respond. Then come the digital twins and the avatars. Let us begin.' },
    studio: { titulo: 'admira.studio · create', texto: 'I am Walt Disney. Every story starts with content, and this is where it is born: admira.studio. Its home page says it clearly: create content with artificial intelligence, videos, images, audio and campaigns for your screens. Inside, with Admira’s Google account, you create voice-overs, music, images and videos, and each piece adapts to the format of each screen. What is created is tagged, and those tags are used to find it and send it to the screens.' },
    store: { titulo: 'admira.store · distribute', texto: 'I am Jony Ive. admira.store is where what is created is stored and distributed. Here you see its Xpacios: your venues as isometric twins, managed remotely, without going through any login gate. The inside is still protected: you sign in with Admira’s Google account, the session is kept for thirty days in the browser and permissions are checked in AdmiraNeXT.' },
    tv: { titulo: 'admira.tv · player and signage', texto: 'I am Jensen Huang. This is admira.tv, the channel on air. The vertical player plays the playlist live, and on the left you have the menu: Apps, Playlists, Conditional, Channel and Wall. What is scheduled on the platform reaches the screens of the network and is seen here instantly. Digital signage that never switches off.' },
    app: { titulo: 'admira.app · coordinate', texto: 'I am Steve Wozniak. Screens also have to be installed and looked after, and that is what admira.app is for: your local talent, a global network of installers. Each technician creates a profile, chooses an area and specialities, such as screens, networks, players, audio or IoT equipment, and accepts the jobs that suit them. Registration is already open; automatic notifications are not active yet.' },
    biz: { titulo: 'admira.biz · monetise', texto: 'I am Warren Buffett. What can be measured can be sold. admira.biz is the map of commercial spaces: a globe with the points of the network, a search box to find each Xpacio and its screens, and circuits such as Xtanco, Alcampo or Starbucks to plan campaigns. It is retail media in the real world.' },
    ainimation: { titulo: 'ainimation.studio · digital twins', texto: 'I am John Lasseter. In ainimation.studio, Admira Director with artificial intelligence, every physical object has its digital twin. The Corsair Galleon 100 keyboard shows on its screen and its twelve keys the same signal as the player. And the Stream Deck XL of AdmiraNeXT01 mirrors its thirty-two keys live from the Elgato profile; when it rests, it shows the playlist. The real and the digital, at the same time.' },
    avatares: { titulo: 'digitalavatar.ai · the Admiritos', texto: 'I am George Lucas. Every good story needs characters, and ours are born in digitalavatar.ai. This is Admirito, the AdmiraNeXT cloud: it talks by text or by voice and assists in every Xpacio. From it come the Admiritos: Bugito, the little devil of incidents, who causes failures to put us to the test, and Angelito, who helps us. Bots with personality that work for Admira’s clients.' },
    cierre: { titulo: 'Closing and questions', texto: 'I am Mira Murati, COO of the Council. Let us recap: admira.studio creates, admira.store distributes, admira.tv plays, admira.app coordinates and admira.biz monetises; ainimation.studio gives objects a digital twin and digitalavatar.ai gives the Admiritos a face and a voice. Vision without execution is hallucination, and everything you have seen is up and running. Now, your questions.' },
  }),
  portaventuranext: Object.freeze({
    'consejo-jobs': { titulo: 'The Council introduces itself · business model', texto: 'The Council introduces itself: six councillors accompany this presentation. I am Steve Jobs, business model. I bring the why and the model: a healthy asset that multiplies without new concrete.' },
    'consejo-wozniak': { titulo: 'The Council introduces itself · platform', texto: 'I am Steve Wozniak, platform. I bring how it is operated: a twin with a remote control, not a dashboard.' },
    'consejo-lucas': { titulo: 'The Council introduces itself · Netflix storyworld', texto: 'I am George Lucas, Netflix storyworld. I bring the story: a season lived across Xpacios with a single passport.' },
    'consejo-disney': { titulo: 'The Council introduces itself · Xperience', texto: 'I am Walt Disney, Xperience. I bring the experience: first move people, then the machine.' },
    'consejo-lasseter': { titulo: 'The Council introduces itself · story and characters', texto: 'I am John Lasseter, story and characters. I bring the characters: skinned assistants that know each visitor’s mission.' },
    'consejo-elon': { titulo: 'The Council introduces itself · scale and operation', texto: 'I am Elon Musk, scale and operation. I bring the scale: what works in one Xpacio is replicated across the whole resort. These are script lines written for each councillor, not real quotes from any person.' },
    intro: { titulo: 'Start · NetflixVentura', texto: 'I am Walt Disney and I open NetflixVentura. One season, a single passport: four Xpacios, a tokenised model and an AI that makes every visit personal, every operation more efficient and every screen profitable. Three focuses: improving the park’s Xperience, saving through digitised management and new revenue with Retail Media+. First the experience. Then the machine.' },
    mapa: { titulo: 'Map · Hawkins, connected by a passport', texto: 'I am George Lucas. The heart of the model is a circuit between Xpacios: the lines are rights that travel, and what you earn in one can be redeemed in another. Two rules: time rewards only in off-peak slots, and every redemption leads to another Xpacio. Four Xpacios, a single story. The 3D twin of the park opens in another tab.' },
    pasaporte: { titulo: 'Hawkins Passport · layer 1, the token', texto: 'I am Steve Wozniak. Layer one, the token: a single credential, whether the app, an NFC wristband, the entrance QR code or the room card of the Hotel Creel. Each token is a specific right, never an abstract value: no crypto, no secondary market, no yields.' },
    ia: { titulo: 'The AI that moves Hawkins · layer 2', texto: 'Layer two, shared by the four Xpacios: the AI that moves Hawkins. Skinned assistants, Dustin in the Store, Robin at reception and Steve at Benny’s, that know the passport, the missions and the live status. It proposes the next best step for each visitor according to crowds and weather, and never touches the base ticket price. An operational twin: a remote control, not a dashboard.' },
    retail: { titulo: 'Retail Media+ · focus 3 in detail', texto: 'I am Steve Jobs. In Retail Media+ the ad is chosen by what the visitor is doing, not by who they are: audiences measured with anonymous vision and an attribution circuit closed by the token, from impression to sale. F1, the biggest lever. F2, the most controllable. F3, the one that pays for the platform.' },
    ingresos: { titulo: 'Revenue · who earns what', texto: 'Who earns what, with three players: Netflix as licensor, PortAventura as operator and AdmiraNeXT as technology provider of the passport, the AI, the twin and admira.tv. These are our proposals. A concept, not agreements.' },
    piloto: { titulo: 'Pilot · the signal of the four chimes', texto: 'I am George Lucas. The pilot, eight to twelve weeks and hypothetical: a mission in three stages, Attraction, Restaurant and Store, measured against a control group by the percentage that completes all three stages and by NPS.' },
    ruta: { titulo: 'Roadmap · Signal, Season, Platform', texto: 'I am Walt Disney. The roadmap, with hypothetical timelines: Signal, zero to three months; Season, three to nine; and Platform, nine to eighteen. Only what moves people and can be measured is scaled.' },
    escenario: { titulo: 'Tokenised · PortAventura today → Tokenised PortAventura', texto: 'I am Steve Jobs. The climax: we start from the 2024 accounts of Port Aventura Entertainment, with an EBITDA of 96.9 million euros. Base scenario: EBITDA rises to 107.5 million, plus 10.6. Conservative: plus 3.2, to 100.1. Ambitious: plus 22.4, to 119.3. These are hypotheses to structure the conversation. The pilot is what measures them.' },
    decisiones: { titulo: 'Decisions · to decide together', texto: 'I am Walt Disney and I close. To decide together, three decisions open the pilot: who owns the passport, how brands come in, and the scheme. Thank you. Now, your questions.' },
  }),
  portaventuranextsala: Object.freeze({
    'consejo-jobs': { titulo: 'Council Room · Steve Jobs', texto: 'In the Council Room, with the Macintosh 1984 on the table. I am Steve Jobs, business model: I bring the why and the model, a healthy asset that multiplies without new concrete.' },
    'consejo-wozniak': { titulo: 'Council Room · Steve Wozniak', texto: 'I am Steve Wozniak, platform. I bring how it is operated: a twin with a remote control, not a dashboard.' },
    'consejo-lucas': { titulo: 'Council Room · George Lucas', texto: 'I am George Lucas, Netflix storyworld. I bring the story: a season lived across Xpacios with a single passport.' },
    'consejo-disney': { titulo: 'Council Room · Walt Disney', texto: 'I am Walt Disney, Xperience. I bring the experience: first move people, then the machine.' },
    'consejo-lasseter': { titulo: 'Council Room · John Lasseter', texto: 'I am John Lasseter, story and characters. I bring the characters: skinned assistants that know each visitor’s mission.' },
    'consejo-elon': { titulo: 'Council Room · Elon Musk', texto: 'I am Elon Musk, scale and operation. I bring the scale: what works in one Xpacio is replicated across the whole resort.' },
    intro: { titulo: 'Start on the Mac 1984 · NetflixVentura', texto: 'I am Walt Disney. On the screen of the Macintosh 1984: NetflixVentura, one season and a single passport. First the experience; then the machine.' },
    mapa: { titulo: 'Map · 3D interface on the Macintosh 1984', texto: 'I am George Lucas. The Macintosh 1984 switches to the live 3D interface of PortAventuraNeXT: four Xpacios, a single story, where what you earn in one can be redeemed in another.' },
    pasaporte: { titulo: 'Hawkins Passport · layer 1', texto: 'I am Steve Wozniak. Every shop, table, ride and visitor has a digital identity: specific rights with no crypto and no secondary market.' },
    ia: { titulo: 'The AI that moves Hawkins · layer 2', texto: 'Layer two: skinned assistants that know the passport and the live status. An operational twin: a remote control, not a dashboard.' },
    retail: { titulo: 'Retail Media+ · focus 3', texto: 'I am Steve Jobs. F1, the biggest lever. F2, the most controllable. F3, Retail Media+, the one that pays for the platform with attribution closed by the token.' },
    ingresos: { titulo: 'Revenue · who earns what', texto: 'Three players: Netflix as licensor, PortAventura as operator and AdmiraNeXT as technology provider. These are our proposals: a concept, not agreements.' },
    piloto: { titulo: 'Pilot · 3D interface of Ferrari Land on the Mac 1984', texto: 'I am George Lucas. We go back to the 3D interface on the Macintosh 1984 over Ferrari Land: a mission in three stages, Attraction, Restaurant and Store, measured against a control group.' },
    ruta: { titulo: 'Roadmap · Signal, Season, Platform', texto: 'I am Walt Disney. Signal, Season, Platform: only what moves people and can be measured is scaled.' },
    escenario: { titulo: 'Tokenised · figures on the Mac 1984', texto: 'I am Steve Jobs. From the 2024 accounts (EBITDA of 96.9 million euros): base scenario 107.5 (+10.6), conservative 100.1 (+3.2) and ambitious 119.3 (+22.4). All of them are hypotheses.' },
    decisiones: { titulo: 'Decisions · to decide together', texto: 'I am Walt Disney and I close from the Council Room. Three decisions open the pilot: who owns the passport, how brands come in, and the scheme. Thank you.' },
  }),
  alsea: Object.freeze({
    'intro-reto': { titulo: 'Act 1 · From isolated screens to a living space', texto: 'I am Walt Disney. XpaceOS, the Silicon Council and our live tools turn isolated screens into a single organism telling one story.' },
    'intro-piloto': { titulo: 'Act 1 · Flagship pilot alsea-sbux-021', texto: 'I am Jony Ive. A real pilot: alsea-sbux-021, Paseo de Gràcia 103, under the neutral COFFEE & ROASTERY · ALSEA DEMO identity until Alsea authorises its brand.' },
    'nudo-skus': { titulo: 'Act 2 · Hyperreal PBR twin: 223 SKUs across 7 zones', texto: 'I am John Lasseter. A Hyperreal PBR twin: 223 clickable SKUs across seven zones: shelving, showcase, bar, checkout, six menu boards, seating and facade.' },
    'nudo-sync': { titulo: 'Act 2 · 8/8 SYNC across three dayparts and Guided Tour', texto: 'I am Steve Wozniak. Eight screens in 8/8 SYNC across Morning, Afternoon and Campaign, with live 3D lighting and a three-act, seven-stop Guided Tour.' },
    'desenlace-escala': { titulo: 'Act 3 · Scaling to the 10-store Alsea Mexico circuit', texto: 'I am Steve Jobs. From admira.app we scale the pilot, with centralised governance, to the ten-store Alsea Mexico circuit and the rest of the estate.' },
    'desenlace-decisiones': { titulo: 'Act 3 · Three decisions to move forward together', texto: 'I am Walt Disney. We close with three decisions: official brand assets, daypart campaigns on the eight screens and the first pilot store.' },
  }),
  callao: Object.freeze({
    'callao-intro-mente': { titulo: 'Act 1 · Spain’s most viewed square deserves fresh minds', texto: 'I am Walt Disney. Gustavo, on 4 December you told us: "I need help, I need support and I need fresh minds". We bring four concrete answers: technical support on smooth special actions, clear scope coverage, unified certification per client, campaign, dates and screen without crossing Scala with another tool, and this live demo built on XpaceOS, the Council on key H and our 3D twin.' },
    'callao-intro-mapa': { titulo: 'Act 1 · Strategic map: ECI is already ours; next Prensa & FNAC', texto: 'I am Steve Jobs. El Corte Inglés (#CallaoECI) is already ours and operated by Admira. Our goal with Gustavo Cantatore, Aroa González and Agustín Latienda is to bring Palacio de la Prensa and FNAC Callao 5 onto the same operating system, opening the path to Total Dominance of the square including Cines Callao.' },
    'callao-nudo-prensa': { titulo: 'Act 2 · Palacio de la Prensa: 74 m², 4096×2160 and 5 surfaces', texto: 'I am Jony Ive. Palacio de la Prensa on Gran Vía spans 74 square metres at 3.9 mm pitch on a 4096 by 2160 canvas across five seamless surfaces: Frontal 4096×512, Left Up 1024×512, Right Up 1024×512, Left Down 1024×768 and Right Down 1024×768, supporting MP4 H.264 10 Mb/s, JPEG RGB and HTML with rotation, schedule and weather variables.' },
    'callao-nudo-fnac': { titulo: 'Act 2 · FNAC Callao 5: frame-accurate 120 s cycle + Hivestack/Broadsign', texto: 'I am Steve Wozniak. On FNAC Callao 5 —1008 by 4156 pixels, 6 mm pitch, MP4 H.264 20 Mb/s— we lock the 120-second cycle to the frame: 100 seconds of top advertising with two 9:16 programmatic frames (1008×1792) and four 25-second City Council slots below (1008×1780), closing with 20 seconds of full-screen anamorphic 3D with zero drift, integrated with Hivestack and Broadsign versus seventy per cent manual today.' },
    'callao-nudo-infra': { titulo: 'Act 2 · Real infrastructure, DataMiner and Unreal Engine 5.7', texto: 'I am Jensen Huang. We run primary local management with Windows VM backup, dedicated fibre tunnel, DataMiner alarms, camera verification and black JPEG off-air. Below you can launch Palacio de la Prensa, FNAC, live MP4 video and the interactive web viewer directly.' },
    'callao-desenlace-dominio': { titulo: 'Act 3 · Total Dominance of 9 screens and 3 risk-free steps', texto: 'I am Walt Disney. We close with Total Dominance of Callao’s nine screens from one brain and a transparent test plan: Windows player specs, HTML smoothness above 4000 px, streaming and games, zero-frame sync on FNAC and grouped certification. Three steps for tomorrow: share player specs and mockup assets, run the live FNAC 120 s plus Palacio 5-piece test, and close a clear-scope proposal.' },
  }),
});

export const PRESENTACIONES_EN = Object.freeze({
  admiranext: Object.freeze({ titulo: 'AdmiraNeXT · the five legs, the twins and the Admiritos', franja: '9:00–10:00' }),
  portaventuranext: Object.freeze({ titulo: 'PortAventuraNeXT · NetflixVentura, investor presentation in three acts', franja: '0:00–15:00 · Friday 18 Dec 2026' }),
  portaventuranextsala: Object.freeze({ titulo: 'PortAventuraNeXT · Council Room (Macintosh 1984 · 15 min)', franja: '0:00–15:00 · Council Room + Mac 1984' }),
  alsea: Object.freeze({ titulo: 'Alsea · Hyperreal PBR 3D Coffee Shop in three acts', franja: '0:00–15:00 · 3 acts (Intro, Nudo, Desenlace)' }),
  callao: Object.freeze({ titulo: 'Callao Project · Palacio de la Prensa, FNAC & Total Dominance (3 acts)', franja: '0:00–15:00 · Tue 22 Dec 2026 · 10:30 CET · 3 acts' }),
});

export const ETIQUETAS_EN = Object.freeze({
  'Gemelo Corsair Galleon 100 SD': 'Corsair Galleon 100 SD twin',
  'Gemelo Stream Deck XL': 'Stream Deck XL twin',
  'Presentación · Consejo': 'Presentation · Council',
  'Presentación · Inicio': 'Presentation · Start',
  'Presentación · Mapa': 'Presentation · Map',
  'Presentación · Pasaporte': 'Presentation · Passport',
  'Presentación · IA': 'Presentation · AI',
  'Presentación · Retail Media+': 'Presentation · Retail Media+',
  'Presentación · Ingresos': 'Presentation · Revenue',
  'Presentación · Piloto': 'Presentation · Pilot',
  'Presentación · Hoja de ruta': 'Presentation · Roadmap',
  'Presentación · Tokenizada': 'Presentation · Tokenised',
  'Presentación · Decisiones': 'Presentation · Decisions',
  'Sala · Consejo': 'Room · Council',
  'Mac 1984 · Inicio': 'Mac 1984 · Start',
  'Mac 1984 · Interfaz 3D': 'Mac 1984 · 3D interface',
  'Mac 1984 · Pasaporte': 'Mac 1984 · Passport',
  'Mac 1984 · IA': 'Mac 1984 · AI',
  'Mac 1984 · Retail Media+': 'Mac 1984 · Retail Media+',
  'Mac 1984 · Ingresos': 'Mac 1984 · Revenue',
  'Mac 1984 · Piloto 3D': 'Mac 1984 · 3D pilot',
  'Mac 1984 · Hoja de ruta': 'Mac 1984 · Roadmap',
  'Mac 1984 · Tokenizada': 'Mac 1984 · Tokenised',
  'Mac 1984 · Decisiones': 'Mac 1984 · Decisions',
  'Presentación oficial · 15 min': 'Official presentation · 15 min',
  'Demo Win95 · guion hablado del Consejo': 'Win95 demo · Council spoken script',
  'Sala del consejo (ES) · Mac 1984': 'Council Room (ES) · Mac 1984',
  'Presentación clásica · 15 min': 'Classic presentation · 15 min',
});

export const MESAS_EN = Object.freeze({ 'Coetáneos': 'Contemporaries table', 'Leyendas': 'Legends table' });

/** Textos de la interfaz de la ventana de presentación. */
export const UI = Object.freeze({
  es: Object.freeze({
    presentacion: 'Presentación', anterior: '◀ Anterior', anteriorT: 'Bloque anterior (←)', pausa: '❚❚ Pausa', seguir: '▶ Seguir',
    pausaT: 'Pausa / Seguir (Espacio)', siguiente: 'Siguiente ▶', siguienteT: 'Bloque siguiente (→)', salir: 'Salir', salirT: 'Salir de la presentación',
    inicio: 'Inicio de la misión: ', madrid: ' (hora de Madrid)', bloque: 'Bloque', de: 'de', escaleta: 'escaleta', mesa: 'mesa de',
    vista: 'Vista', vivo: 'web en vivo', captura: 'captura (la web pide iniciar sesión)', capturaDe: 'Captura de ',
    preparando: 'preparando la voz…', vozGrok: 'voz del Consejo (Grok)', vozNavegador: 'voz del navegador', soloTexto: 'solo texto',
    sinVozMira: 'no hay voz femenina en español de España', sinVoz: 'no hay voz para ', miraSolo: 'Mira solo habla con voz femenina en español de España',
    noMasculina: 'la voz del navegador no es masculina', noArranco: 'la voz no arrancó',
    sinSonido: 'el navegador no dejó sonar la voz; haz clic en la ventana para permitir el sonido',
    pausadoInicio: 'pulsa «Seguir» para que ', empiece: ' empiece', enPausa: 'En pausa', retoma: '«Seguir» retoma el bloque ', desdeElPrincipio: ' desde el principio',
    siguienteEn: 'Siguiente bloque en ', s: ' s: ', fin: 'Fin de la presentación · ', bloques: ' bloques · turno de preguntas. Empezó a las ',
    idiomaT: 'Idioma de la presentación', compactarGuion: 'Compactar el guion', expandirGuion: 'Mostrar el guion',
    calidadAudioT: 'Calidad de audio', calidadGoodT: 'Good · Solo texto (sin voz)',
    calidadBetterT: 'Better · Texto + voz del sistema', calidadBestT: 'Best · Texto + voz de Grok',
    modoGood: 'Good · solo texto',
    retratoDblT: 'Doble clic: poner al consejero a pantalla completa con audio (tecla H para menú, interactuar o volver)',
    fsVolver: '← Volver a la presentación', fsMenuH: 'Menú (H)',
    fsAyuda: 'Pulsa H para abrir el menú e interactuar · Esc para volver a la presentación',
    fsMenuTit: 'Consejero en pantalla completa · Tecla H',
    fsPreguntarPh: 'Escribe una pregunta o frase para el consejero…',
    fsPreguntarBtn: 'Preguntar', fsDecirBtn: 'Decir',
    fsRepetir: '↻ Repetir audio', fsSilenciar: '⏹ Parar audio',
    fsAnt: '◀ Bloque ant.', fsSig: 'Bloque sig. ▶',
    fsAudioLbl: 'Calidad de audio e idioma',
    fsInteractuar: 'Interactuar con el consejero',
    fsCambiarCons: 'Cambiar consejero en pantalla completa',
    fsConsultando: 'consultando al Consejo…',
  }),
  en: Object.freeze({
    presentacion: 'Presentation', anterior: '◀ Previous', anteriorT: 'Previous block (←)', pausa: '❚❚ Pause', seguir: '▶ Resume',
    pausaT: 'Pause / Resume (Space)', siguiente: 'Next ▶', siguienteT: 'Next block (→)', salir: 'Exit', salirT: 'Exit the presentation',
    inicio: 'Mission start: ', madrid: ' (Madrid time)', bloque: 'Block', de: 'of', escaleta: 'schedule', mesa: 'table:',
    vista: 'View', vivo: 'live web', captura: 'screenshot (the site asks for sign-in)', capturaDe: 'Screenshot of ',
    preparando: 'preparing the voice…', vozGrok: 'Council voice (Grok)', vozNavegador: 'browser voice', soloTexto: 'text only',
    sinVozMira: 'no female English voice available', sinVoz: 'no voice for ', miraSolo: 'Mira only speaks with a female English voice',
    noMasculina: 'the browser voice is not male', noArranco: 'the voice did not start',
    sinSonido: 'the browser did not allow the voice to play; click the window to allow sound',
    pausadoInicio: 'press “Resume” so that ', empiece: ' can start', enPausa: 'Paused', retoma: '“Resume” restarts block ', desdeElPrincipio: ' from the beginning',
    siguienteEn: 'Next block in ', s: ' s: ', fin: 'End of the presentation · ', bloques: ' blocks · questions welcome. It started at ',
    idiomaT: 'Presentation language', compactarGuion: 'Compact the script', expandirGuion: 'Show the script',
    calidadAudioT: 'Audio quality', calidadGoodT: 'Good · Text only (no voice)',
    calidadBetterT: 'Better · Text + system voice', calidadBestT: 'Best · Text + Grok voice',
    modoGood: 'Good · text only',
    retratoDblT: 'Double-click: show counselor fullscreen with audio (H key for menu, interact or go back)',
    fsVolver: '← Back to presentation', fsMenuH: 'Menu (H)',
    fsAyuda: 'Press H to open menu & interact · Esc to return to presentation',
    fsMenuTit: 'Fullscreen counselor · H key',
    fsPreguntarPh: 'Type a question or line for the counselor…',
    fsPreguntarBtn: 'Ask', fsDecirBtn: 'Speak',
    fsRepetir: '↻ Replay audio', fsSilenciar: '⏹ Stop audio',
    fsAnt: '◀ Prev block', fsSig: 'Next block ▶',
    fsAudioLbl: 'Audio quality & language',
    fsInteractuar: 'Interact with counselor',
    fsCambiarCons: 'Switch fullscreen counselor',
    fsConsultando: 'asking the Council…',
  }),
});
export function ui(idioma) { return idioma === 'ca' ? UI_CA : UI[idioma === 'en' ? 'en' : 'es']; }

/** Bloque con título y texto en el idioma pedido (en inglés, si hay traducción; si no, el original). */
export function bloqueEnIdioma(pid, b, idioma) {
  if ((idioma !== 'en' && idioma !== 'ca') || !b) return b;
  const tabla = idioma === 'ca' ? BLOQUES_CA : BLOQUES_EN;
  const tr = tabla[pid] && tabla[pid][b.id];
  return tr ? Object.assign({}, b, { titulo: tr.titulo || b.titulo, texto: tr.texto || b.texto }) : b;
}
export function presentacionEnIdioma(p, idioma) {
  if ((idioma !== 'en' && idioma !== 'ca') || !p) return p;
  const tr = (idioma === 'ca' ? PRESENTACIONES_CA : PRESENTACIONES_EN)[p.id];
  return tr ? Object.assign({}, p, tr) : p;
}
/** Idioma detectado a partir de la URL de una presentación ('es' | 'ca' | 'en' | ''). */
export function idiomaDeUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s, 'https://www.admira.live');
    const q = String(u.searchParams.get('lang') || '').toLowerCase().slice(0, 2);
    if (q === 'es' || q === 'ca' || q === 'en') return q;
    if (/^\/(?:pan|dmz)\/presentation(?:\/|$)/i.test(u.pathname)) return 'en';
    if (/^\/(?:pan|dmz)\/presentacion(?:\/|$)/i.test(u.pathname)) return 'es';
  } catch (_) {}
  return '';
}

/** URL de la vista en el idioma pedido (ES | CA | EN): /pan/* (clásica y Sala) y webs AdmiraNeXT con ?lang=. */
export function urlEnIdioma(url, idioma) {
  const s = String(url || '');
  const lang = (idioma === 'en' || idioma === 'ca') ? idioma : 'es';
  if (!s) return s;

  // Presentaciones PortAventuraNeXT vía proxy same-origin /pan/*
  if (/^\/pan\/(?:presentacion|presentation)(?:\/|$)/.test(s)) {
    try {
      const u = new URL(s, 'https://www.admira.live');
      const isSala = /^\/pan\/(?:presentacion|presentation)\/sala(?:\/|$)/.test(u.pathname);
      if (lang === 'en') {
        u.pathname = isSala ? '/pan/presentation/sala/' : '/pan/presentation/';
        u.searchParams.delete('lang');
      } else if (lang === 'ca') {
        u.pathname = isSala ? '/pan/presentacion/sala/' : '/pan/presentacion/';
        u.searchParams.set('lang', 'ca');
      } else {
        u.pathname = isSala ? '/pan/presentacion/sala/' : '/pan/presentacion/';
        u.searchParams.delete('lang');
      }
      return u.pathname + u.search + u.hash;
    } catch (_) {
      return s;
    }
  }

  // Webs externas de AdmiraNeXT (admira.tv, admira.studio, admira.app, admira.biz, ainimation.studio, digitalavatar.ai, admira.store)
  if (/^https:\/\/(?:www\.)?(?:admira\.(?:tv|studio|store|app|biz)|ainimation\.studio|digitalavatar\.ai)(?:\/|$)/i.test(s)) {
    try {
      const u = new URL(s);
      if (u.searchParams.has('lang') || lang !== 'es') {
        u.searchParams.set('lang', lang);
      }
      return u.toString();
    } catch (_) {
      return s;
    }
  }

  return s;
}
export function etiquetaEnIdioma(etiqueta, idioma) {
  if (idioma === 'ca') return ETIQUETAS_CA[etiqueta] || etiqueta;
  if (idioma !== 'en') return etiqueta;
  return ETIQUETAS_EN[etiqueta] || etiqueta;
}


/**
 * Presentaciones interactivas de Win95 en catalán (Carlos, 18-dic-2026 10:43, desde AdmiraNeXT03, pt551u):
 * «podemos añadir el catalan en los consejeros».
 * Traducción al catalán de títulos y guiones de cada bloque, rótulos de las vistas y enlaces, y textos de la interfaz
 * de la ventana «Presentació». Datos puros, sin DOM.
 */
export const BLOQUES_CA = Object.freeze({
  admiranext: Object.freeze({
    apertura: { titulo: 'Obertura · la visió AdmiraNeXT', texto: 'Bon dia. Soc l’Elon Musk i obro la presentació del Consell. AdmiraNeXT és una sola plataforma amb cinc potes: admira.studio per crear, admira.store per distribuir, admira.tv per reproduir, admira.app per coordinar i admira.biz per monetitzar. A admira.tv ho veieu d’un cop d’ull: vint solucions connectades perquè els espais responguin. Després vindran els bessons digitals i els avatar. Comencem.' },
    studio: { titulo: 'admira.studio · crear', texto: 'Soc el Walt Disney. Tota història comença pel contingut, i aquí neix: admira.studio. La seva portada ho diu clar: crea continguts amb intel·ligència artificial, vídeos, imatges, àudio i campanyes per a les teves pantalles. A dins, amb el compte de Google d’Admira, es creen locucions, música, imatges i vídeos, i cada peça s’adapta al format de cada pantalla. El que es crea s’etiqueta, i amb aquestes etiquetes es cerca i s’envia a les pantalles.' },
    store: { titulo: 'admira.store · distribuir', texto: 'Soc el Jony Ive. admira.store és on es guarda i es distribueix el que es crea. Aquí veieu els seus Xpacios: els vostres locals com a bessons isomètrics, gestionables en remot, sense passar per cap porta d’accés. L’interior continua protegit: s’hi entra amb el compte de Google d’Admira, la sessió es conserva trenta dies al navegador i els permisos es comproven a AdmiraNeXT.' },
    tv: { titulo: 'admira.tv · reproductor i cartelleria', texto: 'Soc el Jensen Huang. Això és admira.tv, el canal en antena. El reproductor vertical reprodueix la llista de reproducció en directe i a l’esquerra teniu el menú: Apps, Playlists, Condicional, Canal i Mural. El que es programa a la plataforma arriba a les pantalles de la xarxa i es veu aquí a l’instant. Cartelleria digital que no s’apaga mai.' },
    app: { titulo: 'admira.app · coordinar', texto: 'Soc el Steve Wozniak. Les pantalles també s’han d’instal·lar i cuidar, i per això hi ha admira.app: el teu talent local, una xarxa global d’instal·ladors. Cada tècnic crea el seu perfil, tria la seva zona i les seves especialitats, com pantalles, xarxes, reproductors, àudio o equips IoT, i accepta les intervencions que li encaixen. El registre ja és obert; els avisos automàtics encara no estan actius.' },
    biz: { titulo: 'admira.biz · monetitzar', texto: 'Soc el Warren Buffett. El que es pot mesurar es pot vendre. admira.biz és el mapa d’espais comercials: un globus amb els punts de la xarxa, un cercador per trobar cada Xpacio i les seves pantalles, i circuits com Xtanco, Alcampo o Starbucks per planificar campanyes. És retail media al món real.' },
    ainimation: { titulo: 'ainimation.studio · bessons digitals', texto: 'Soc el John Lasseter. A ainimation.studio, Admira Director amb intel·ligència artificial, cada objecte físic té el seu bessó digital. El teclat Corsair Galleon 100 mostra a la seva pantalla i a les seves dotze tecles el mateix senyal que el reproductor. I el Stream Deck XL de l’AdmiraNeXT01 reflecteix en viu les seves trenta-dues tecles des del perfil d’Elgato; quan descansa, ensenya la llista de reproducció. El real i el digital, alhora.' },
    avatares: { titulo: 'digitalavatar.ai · els Admiritos', texto: 'Soc el George Lucas. Tot bon relat necessita personatges, i a digitalavatar.ai neixen els nostres. Aquest és l’Admirito, el núvol d’AdmiraNeXT: conversa per text o per veu i atén a cada Xpacio. D’ell surten els Admiritos: el Bugito, el dimoniet de les incidències, que provoca fallades per posar-nos a prova, i l’Angelito, que ens ajuda. Bots amb personalitat que treballen per als clients d’Admira.' },
    cierre: { titulo: 'Tancament i preguntes', texto: 'Soc la Mira Murati, COO del Consell. Repassem: admira.studio crea, admira.store distribueix, admira.tv reprodueix, admira.app coordina i admira.biz monetitza; ainimation.studio dona un bessó digital als objectes i digitalavatar.ai posa cara i veu als Admiritos. La visió sense execució és al·lucinació, i tot el que heu vist està funcionant. Ara, les vostres preguntes.' },
  }),
  portaventuranext: Object.freeze({
    'consejo-jobs': { titulo: 'El Consell es presenta · model de negoci', texto: 'El Consell es presenta: sis consellers acompanyen aquesta presentació. Soc el Steve Jobs, model de negoci. Porto el perquè i el model: un actiu sa que es multiplica sense formigó nou.' },
    'consejo-wozniak': { titulo: 'El Consell es presenta · plataforma', texto: 'Soc el Steve Wozniak, plataforma. Porto com s’opera: un bessó amb comandament a distància, no un dashboard.' },
    'consejo-lucas': { titulo: 'El Consell es presenta · storyworld Netflix', texto: 'Soc el George Lucas, storyworld Netflix. Porto la història: una temporada que es viu entre Xpacios amb un sol passaport.' },
    'consejo-disney': { titulo: 'El Consell es presenta · Xperiència', texto: 'Soc el Walt Disney, Xperiència. Porto l’experiència: primer emocionar, després la màquina.' },
    'consejo-lasseter': { titulo: 'El Consell es presenta · història i personatges', texto: 'Soc el John Lasseter, història i personatges. Porto els personatges: assistents amb skin que coneixen la missió de cada visitant.' },
    'consejo-elon': { titulo: 'El Consell es presenta · escala i operació', texto: 'Soc l’Elon Musk, escala i operació. Porto l’escala: el que funciona en un Xpacio es replica a tot el resort. Són línies de guió escrites per a cada conseller, no cites reals de cap persona.' },
    intro: { titulo: 'Inici · NetflixVentura', texto: 'Soc el Walt Disney i obro NetflixVentura. Una temporada, un sol passaport: quatre Xpacios, un model tokenitzat i una IA que fa cada visita personal, cada operació més eficient i cada pantalla rendible. Tres focus: millorar l’Xperiència del parc, estalviar amb gestió digitalitzada i nous ingressos amb Retail Media+. Primer l’experiència. Després la màquina.' },
    mapa: { titulo: 'Mapa · Hawkins, connectat per un passaport', texto: 'Soc el George Lucas. El cor del model és un circuit entre Xpacios: les línies són drets que viatgen, i el que aconsegueixes en un es bescanvia en un altre. Dues regles: les recompenses de temps només en franges vall i cada bescanvi porta a un altre Xpacio. Quatre Xpacios, una sola història. El bessó 3D del parc s’obre en una altra pestanya.' },
    pasaporte: { titulo: 'Passaport Hawkins · capa 1, el token', texto: 'Soc el Steve Wozniak. Capa u, el token: una credencial única, sigui l’app, una polsera NFC, el QR d’entrada o la targeta de l’habitació de l’Hotel Creel. Cada token és un dret concret, mai un valor abstracte: sense cripto, sense mercat secundari, sense rendiments.' },
    ia: { titulo: 'La IA que mou Hawkins · capa 2', texto: 'Capa dos, comuna als quatre Xpacios: la IA que mou Hawkins. Assistents amb skin, el Dustin a la Store, la Robin a recepció i el Steve a Benny’s, que coneixen el passaport, les missions i l’estat en directe. Proposa el següent millor pas per a cada visitant segons l’aforament i el clima, i mai no toca el preu base de l’entrada. Un bessó operatiu: un comandament a distància, no un dashboard.' },
    retail: { titulo: 'Retail Media+ · focus 3 en detall', texto: 'Soc el Steve Jobs. A Retail Media+ l’anunci es tria pel que el visitant està fent, no per qui és: audiències mesurades amb visió anònima i un circuit d’atribució que el token tanca, de la impressió a la venda. F1, la palanca més gran. F2, la més controlable. F3, la que paga la plataforma.' },
    ingresos: { titulo: 'Ingressos · qui guanya què', texto: 'Qui guanya què, amb tres actors: Netflix com a llicenciador, PortAventura com a operador i AdmiraNeXT com a proveïdor tecnològic del passaport, la IA, el bessó i admira.tv. Són propostes nostres. Concepte, no acords.' },
    piloto: { titulo: 'Pilot · el senyal de les quatre campanades', texto: 'Soc el George Lucas. El pilot, de vuit a dotze setmanes i en hipòtesi: una missió en tres etapes, Atracció, Restaurant i Store, mesurada contra un grup de control amb el percentatge que completa les tres etapes i l’NPS.' },
    ruta: { titulo: 'Full de ruta · Senyal, Temporada, Plataforma', texto: 'Soc el Walt Disney. El full de ruta, amb terminis d’hipòtesi: Senyal, de zero a tres mesos; Temporada, de tres a nou; i Plataforma, de nou a divuit. Només s’escala el que emociona i es mesura.' },
    escenario: { titulo: 'Tokenitzada · PortAventura avui → PortAventura Tokenitzada', texto: 'Soc el Steve Jobs. El clímax: partim dels comptes de 2024 de Port Aventura Entertainment, amb un EBITDA de 96,9 milions d’euros. Escenari base: l’EBITDA passa a 107,5 milions, més 10,6. Conservador: més 3,2, fins a 100,1. Ambiciós: més 22,4, fins a 119,3. Són hipòtesis per ordenar la conversa. El pilot és qui les mesura.' },
    decisiones: { titulo: 'Decisions · per decidir junts', texto: 'Soc el Walt Disney i tanco. Per decidir junts, tres decisions obren el pilot: el propietari del passaport, l’entrada de marques i l’esquema. Gràcies. Ara, les vostres preguntes.' },
  }),
  portaventuranextsala: Object.freeze({
    'consejo-jobs': { titulo: 'Sala del consell · Steve Jobs', texto: 'A la Sala del consell, amb el Macintosh 1984 sobre la taula. Soc el Steve Jobs, model de negoci: porto el perquè i el model, un actiu sa que es multiplica sense formigó nou.' },
    'consejo-wozniak': { titulo: 'Sala del consell · Steve Wozniak', texto: 'Soc el Steve Wozniak, plataforma. Porto com s’opera: un bessó amb comandament a distància, no un dashboard.' },
    'consejo-lucas': { titulo: 'Sala del consell · George Lucas', texto: 'Soc el George Lucas, storyworld Netflix. Porto la història: una temporada que es viu entre Xpacios amb un sol passaport.' },
    'consejo-disney': { titulo: 'Sala del consell · Walt Disney', texto: 'Soc el Walt Disney, Xperiència. Porto l’experiència: primer emocionar, després la màquina.' },
    'consejo-lasseter': { titulo: 'Sala del consell · John Lasseter', texto: 'Soc el John Lasseter, història i personatges. Porto els personatges: assistents amb skin que coneixen la missió de cada visitant.' },
    'consejo-elon': { titulo: 'Sala del consell · Elon Musk', texto: 'Soc l’Elon Musk, escala i operació. Porto l’escala: el que funciona en un Xpacio es replica a tot el resort.' },
    intro: { titulo: 'Inici al Mac 1984 · NetflixVentura', texto: 'Soc el Walt Disney. A la pantalla del Macintosh 1984: NetflixVentura, una temporada i un sol passaport. Primer l’experiència; després la màquina.' },
    mapa: { titulo: 'Mapa · Interfície 3D al Macintosh 1984', texto: 'Soc el George Lucas. El Macintosh 1984 canvia a la interfície 3D en viu de PortAventuraNeXT: quatre Xpacios, una sola història, on el que es guanya en un es bescanvia en un altre.' },
    pasaporte: { titulo: 'Passaport Hawkins · capa 1', texto: 'Soc el Steve Wozniak. Cada botiga, taula, atracció i visitant té una identitat digital: drets concrets sense cripto ni mercat secundari.' },
    ia: { titulo: 'La IA que mou Hawkins · capa 2', texto: 'Capa dos: assistents amb skin que coneixen el passaport i l’estat en directe. Un bessó operatiu: un comandament a distància, no un dashboard.' },
    retail: { titulo: 'Retail Media+ · focus 3', texto: 'Soc el Steve Jobs. F1, la palanca més gran. F2, la més controlable. F3, Retail Media+, la que paga la plataforma amb atribució tancada pel token.' },
    ingresos: { titulo: 'Ingressos · qui guanya què', texto: 'Tres actors: Netflix com a llicenciador, PortAventura com a operador i AdmiraNeXT com a proveïdor tecnològic. Són propostes nostres: concepte, no acords.' },
    piloto: { titulo: 'Pilot · Interfície 3D Ferrari Land al Mac 1984', texto: 'Soc el George Lucas. Tornem a la interfície 3D al Macintosh 1984 sobre Ferrari Land: una missió en tres etapes, Atracció, Restaurant i Store, mesurada contra un grup de control.' },
    ruta: { titulo: 'Full de ruta · Senyal, Temporada, Plataforma', texto: 'Soc el Walt Disney. Senyal, Temporada, Plataforma: només s’escala el que emociona i es mesura.' },
    escenario: { titulo: 'Tokenitzada · xifres al Mac 1984', texto: 'Soc el Steve Jobs. Des dels comptes de 2024 (EBITDA de 96,9 milions d’euros): escenari base 107,5 (+10,6), conservador 100,1 (+3,2) i ambiciós 119,3 (+22,4). Tot són hipòtesis.' },
    decisiones: { titulo: 'Decisions · per decidir junts', texto: 'Soc el Walt Disney i tanco des de la Sala del consell. Tres decisions obren el pilot: el propietari del passaport, l’entrada de marques i l’esquema. Gràcies.' },
  }),
  alsea: Object.freeze({
    'intro-reto': { titulo: 'Acte 1 · De pantalles aïllades a un espai viu', texto: 'Soc el Walt Disney. XpaceOS, el Consell de Silici i les nostres eines en viu converteixen pantalles aïllades en un sol organisme que explica una única història.' },
    'intro-piloto': { titulo: 'Acte 1 · Pilot insígnia alsea-sbux-021', texto: 'Soc el Jony Ive. Pilot real: alsea-sbux-021, Passeig de Gràcia 103, amb la identitat neutra COFFEE & ROASTERY · ALSEA DEMO fins que Alsea autoritzi la seva marca.' },
    'nudo-skus': { titulo: 'Acte 2 · Bessó Hiperreal PBR: 223 SKUs en 7 zones', texto: 'Soc el John Lasseter. Bessó Hiperreal PBR: 223 SKUs clicables en set zones: prestatgeria, vitrina, barra, caixa, sis menú boards, sala i façana.' },
    'nudo-sync': { titulo: 'Acte 2 · 8/8 SYNC en tres franges i Visita Guiada', texto: 'Soc el Steve Wozniak. Vuit pantalles en 8/8 SYNC entre Matí, Tarda i Campanya, amb llum 3D en viu i una Visita Guiada de tres actes i set parades.' },
    'desenlace-escala': { titulo: 'Acte 3 · Escalat al circuit de 10 botigues Alsea Mèxic', texto: 'Soc el Steve Jobs. Des d\'admira.app escalem el pilot, amb govern centralitzat, al circuit de deu botigues d\'Alsea Mèxic i a la resta del parc.' },
    'desenlace-decisiones': { titulo: 'Acte 3 · Tres decisions per avançar junts', texto: 'Soc el Walt Disney. Tanquem amb tres decisions: actius oficials de marca, campanyes per franja a les vuit pantalles i la primera botiga pilot.' },
  }),
  callao: Object.freeze({
    'callao-intro-mente': { titulo: 'Acte 1 · La plaça més vista d’Espanya mereix ment fresca', texto: 'Soc el Walt Disney. Gustavo, el 4 de desembre ens vas dir: «Necessito ajuda, necessito suport i necessito ment fresca». Portem quatre respostes concretes: suport tècnic en accions especials fluides, cobertura clara, certificació unificada per client, campanya, dates i pantalla sense creuar Scala amb una altra eina, i aquesta demo des de zero amb XpaceOS, el Consell a la tecla H i el nostre bessó 3D.' },
    'callao-intro-mapa': { titulo: 'Acte 1 · Mapa estratègic: ECI ja és nostra; objectiu Prensa i FNAC', texto: 'Soc el Steve Jobs. El Corte Inglés (#CallaoECI) ja és nostra i l’operem amb Admira. L’objectiu amb Gustavo Cantatore, Aroa González i Agustín Latienda és incorporar Palacio de la Prensa i FNAC Callao 5, obrint el camí al Domini Total de la plaça incloent Cines Callao.' },
    'callao-nudo-prensa': { titulo: 'Acte 2 · Palacio de la Prensa: 74 m², 4096×2160 i 5 superfícies', texto: 'Soc el Jony Ive. Palacio de la Prensa a Gran Via suma 74 metres quadrats en pitch 3,9 mm sobre un llenç de 4096 per 2160 píxels amb cinc superfícies sense costura: Frontal 4096×512, Left Up 1024×512, Right Up 1024×512, Left Down 1024×768 i Right Down 1024×768, en MP4 H.264 a 10 Mb/s, JPEG RGB i HTML amb variables.' },
    'callao-nudo-fnac': { titulo: 'Acte 2 · FNAC Callao 5: cicle 120 s al fotograma + Hivestack/Broadsign', texto: 'Soc el Steve Wozniak. A FNAC Callao 5 —1008 per 4156 píxels, pitch 6 mm, MP4 H.264 a 20 Mb/s— resolem el cicle de 120 segons al fotograma: 100 segons de publicitat a dalt amb dos marcs programàtics 9:16 (1008×1792) i Ajuntament a baix (4×25 s, 1008×1780), tancant amb 20 segons de trampantojo a pantalla completa sense desfasament, integrat amb Hivestack i Broadsign.' },
    'callao-nudo-infra': { titulo: 'Acte 2 · Infraestructura real, DataMiner i Unreal Engine 5.7', texto: 'Soc el Jensen Huang. Operem amb gestió local principal i còpia en màquines virtuals Windows, túnel de fibra dedicat, alarmes DataMiner, comprovació per càmeres i JPEG negre fora d’emissió. A baix teniu accés directe a Unreal 5.7 i al visor web interactiu.' },
    'callao-desenlace-dominio': { titulo: 'Acte 3 · Domini Total de les 9 pantalles i 3 passos sense risc', texto: 'Soc el Walt Disney. Tanquem amb el Domini Total de les nou pantalles de Callao des d’un sol cervell i un pla de proves transparent: fitxes de reproductors Windows, fluïdesa HTML per sobre de 4000 píxels, streaming i jocs, zero fotogrames a FNAC i certificació agrupada. Tres passos per decidir demà: compartir fitxes i maqueta, prova real FNAC 120 s més Palacio 5 peces, i proposta tancada.' },
  }),
});

export const PRESENTACIONES_CA = Object.freeze({
  admiranext: Object.freeze({ titulo: 'AdmiraNeXT · les cinc potes, els bessons i els Admiritos', franja: '9:00–10:00' }),
  portaventuranext: Object.freeze({ titulo: 'PortAventuraNeXT · NetflixVentura, presentació a inversors en tres actes', franja: '0:00–15:00 · divendres 18-des-2026' }),
  portaventuranextsala: Object.freeze({ titulo: 'PortAventuraNeXT · Sala del consell (Macintosh 1984 · 15 min)', franja: '0:00–15:00 · Sala del consell + Mac 1984' }),
  alsea: Object.freeze({ titulo: 'Alsea · Cafeteria 3D Hiperreal PBR en tres actes', franja: '0:00–15:00 · 3 actes (Intro, Nus, Desenllaç)' }),
  callao: Object.freeze({ titulo: 'Projecte Callao · Palacio de la Prensa, FNAC i Domini Total (3 actes)', franja: '0:00–15:00 · Dimarts 22-des-2026 · 10:30 CET · 3 actes' }),
});

export const ETIQUETAS_CA = Object.freeze({
  'Gemelo Corsair Galleon 100 SD': 'Bessó Corsair Galleon 100 SD',
  'Gemelo Stream Deck XL': 'Bessó Stream Deck XL',
  'Presentación · Consejo': 'Presentació · Consell',
  'Presentación · Inicio': 'Presentació · Inici',
  'Presentación · Mapa': 'Presentació · Mapa',
  'Presentación · Pasaporte': 'Presentació · Passaport',
  'Presentación · IA': 'Presentació · IA',
  'Presentación · Retail Media+': 'Presentació · Retail Media+',
  'Presentación · Ingresos': 'Presentació · Ingressos',
  'Presentación · Piloto': 'Presentació · Pilot',
  'Presentación · Hoja de ruta': 'Presentació · Full de ruta',
  'Presentación · Tokenizada': 'Presentació · Tokenitzada',
  'Presentación · Decisiones': 'Presentació · Decisions',
  'Sala · Consejo': 'Sala · Consell',
  'Mac 1984 · Inicio': 'Mac 1984 · Inici',
  'Mac 1984 · Interfaz 3D': 'Mac 1984 · Interfície 3D',
  'Mac 1984 · Pasaporte': 'Mac 1984 · Passaport',
  'Mac 1984 · IA': 'Mac 1984 · IA',
  'Mac 1984 · Retail Media+': 'Mac 1984 · Retail Media+',
  'Mac 1984 · Ingresos': 'Mac 1984 · Ingressos',
  'Mac 1984 · Piloto 3D': 'Mac 1984 · Pilot 3D',
  'Mac 1984 · Hoja de ruta': 'Mac 1984 · Full de ruta',
  'Mac 1984 · Tokenizada': 'Mac 1984 · Tokenitzada',
  'Mac 1984 · Decisiones': 'Mac 1984 · Decisions',
  'Presentación oficial · 15 min': 'Presentació oficial · 15 min',
  'Demo Win95 · guion hablado del Consejo': 'Demo Win95 · guió parlat del Consell',
  'Sala del consejo (ES) · Mac 1984': 'Sala del consell (ES) · Mac 1984',
  'Presentación clásica · 15 min': 'Presentació clàssica · 15 min',
});

export const MESAS_CA = Object.freeze({ 'Coetáneos': 'Coetanis', 'Leyendas': 'Llegendes' });

export const UI_CA = Object.freeze({
  presentacion: 'Presentació', anterior: '◀ Anterior', anteriorT: 'Bloc anterior (←)', pausa: '❚❚ Pausa', seguir: '▶ Continuar',
  pausaT: 'Pausa / Continuar (Espai)', siguiente: 'Següent ▶', siguienteT: 'Bloc següent (→)', salir: 'Sortir', salirT: 'Sortir de la presentació',
  inicio: 'Inici de la missió: ', madrid: ' (hora de Madrid)', bloque: 'Bloc', de: 'de', escaleta: 'escaleta', mesa: 'taula de',
  vista: 'Vista', vivo: 'web en viu', captura: 'captura (el web demana iniciar sessió)', capturaDe: 'Captura de ',
  preparando: 'preparant la veu…', vozGrok: 'veu del Consell (Grok)', vozNavegador: 'veu del navegador', soloTexto: 'només text',
  sinVozMira: 'no hi ha cap veu femenina en català', sinVoz: 'no hi ha veu en català per a ', miraSolo: 'la Mira només parla amb veu femenina en català',
  noMasculina: 'la veu del navegador no és masculina', noArranco: 'la veu no ha arrencat',
  sinSonido: 'el navegador no ha deixat sonar la veu; feu clic a la finestra per permetre el so',
  pausadoInicio: 'premeu «Continuar» perquè ', empiece: ' comenci', enPausa: 'En pausa', retoma: '«Continuar» reprèn el bloc ', desdeElPrincipio: ' des del principi',
  siguienteEn: 'Bloc següent d’aquí a ', s: ' s: ', fin: 'Final de la presentació · ', bloques: ' blocs · torn de preguntes. Va començar a les ',
  idiomaT: 'Idioma de la presentació', compactarGuion: 'Compactar el guió', expandirGuion: 'Mostrar el guió',
  calidadAudioT: 'Qualitat d’àudio', calidadGoodT: 'Good · Només text (sense veu)',
  calidadBetterT: 'Better · Text + veu del sistema', calidadBestT: 'Best · Text + veu de Grok',
  modoGood: 'Good · només text',
  retratoDblT: 'Doble clic: posar el conseller a pantalla completa amb àudio (tecla H per al menú, interactuar o tornar)',
  fsVolver: '← Tornar a la presentació', fsMenuH: 'Menú (H)',
  fsAyuda: 'Prem H per obrir el menú i interactuar · Esc per tornar a la presentació',
  fsMenuTit: 'Conseller a pantalla completa · Tecla H',
  fsPreguntarPh: 'Escriu una pregunta o frase per al conseller…',
  fsPreguntarBtn: 'Preguntar', fsDecirBtn: 'Dir',
  fsRepetir: '↻ Repetir àudio', fsSilenciar: '⏹ Aturar àudio',
  fsAnt: '◀ Bloc ant.', fsSig: 'Bloc seg. ▶',
  fsAudioLbl: 'Qualitat d’àudio i idioma',
  fsInteractuar: 'Interactuar amb el conseller',
  fsCambiarCons: 'Canviar conseller a pantalla completa',
  fsConsultando: 'consultant el Consell…',
});
