/**
 * Presentaciones interactivas de Win95 en inglés (Carlos, 18-dic-2026 10:19, desde AdmiraNeXT03, pt549u):
 * «tenemos que tener la opción de selección de idioma (mínimo siempre castellano e inglés)».
 * Traducción al inglés de títulos, actos y guiones de cada bloque, rótulos de las vistas y enlaces, y textos de la
 * interfaz de la ventana «Presentación». El castellano sigue siendo el original de win95-presentaciones-lib.mjs.
 * Datos puros, sin DOM.
 */
export const IDIOMAS = Object.freeze(['es', 'en']);
export const CLAVE_IDIOMA = 'admira-win95-pres-idioma';

/** Idioma de la presentación: ?lang=en|es de la URL manda; si no, lo guardado; por defecto castellano. */
export function idiomaElegido(busqueda, guardado) {
  let q = '';
  try { q = String(new URLSearchParams(String(busqueda || '')).get('lang') || '').toLowerCase(); } catch (_) {}
  if (q === 'en' || q === 'es') return q;
  const g = String(guardado || '').toLowerCase();
  return g === 'en' ? 'en' : 'es';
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
});

export const PRESENTACIONES_EN = Object.freeze({
  admiranext: Object.freeze({ titulo: 'AdmiraNeXT · the five legs, the twins and the Admiritos', franja: '9:00–10:00' }),
  portaventuranext: Object.freeze({ titulo: 'PortAventuraNeXT · NetflixVentura, investor presentation in three acts', franja: '0:00–15:00 · Friday 18 Dec 2026' }),
  portaventuranextsala: Object.freeze({ titulo: 'PortAventuraNeXT · Council Room (Macintosh 1984 · 15 min)', franja: '0:00–15:00 · Council Room + Mac 1984' }),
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

export const MESAS_EN = Object.freeze({ 'Coetáneos': 'Contemporaries', 'Leyendas': 'Legends' });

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
    idiomaT: 'Idioma de la presentación',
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
    idiomaT: 'Presentation language',
  }),
});
export function ui(idioma) { return UI[idioma === 'en' ? 'en' : 'es']; }

/** Bloque con título y texto en el idioma pedido (en inglés, si hay traducción; si no, el original). */
export function bloqueEnIdioma(pid, b, idioma) {
  if (idioma !== 'en' || !b) return b;
  const tr = BLOQUES_EN[pid] && BLOQUES_EN[pid][b.id];
  return tr ? Object.assign({}, b, { titulo: tr.titulo || b.titulo, texto: tr.texto || b.texto }) : b;
}
export function presentacionEnIdioma(p, idioma) {
  if (idioma !== 'en' || !p) return p;
  const tr = PRESENTACIONES_EN[p.id];
  return tr ? Object.assign({}, p, tr) : p;
}
/** URL de la vista en el idioma pedido: admira.tv con lang=en y la Sala del consejo en su versión inglesa. */
export function urlEnIdioma(url, idioma) {
  const u = String(url || '');
  if (idioma !== 'en') return u;
  if (/^https:\/\/admira\.tv\/\?/.test(u) && /[?&]lang=es\b/.test(u)) return u.replace(/([?&])lang=es\b/, '$1lang=en');
  if (u.indexOf('/pan/presentacion/sala/') === 0) return u.replace('/pan/presentacion/sala/', '/pan/presentation/sala/');
  return u;
}
export function etiquetaEnIdioma(etiqueta, idioma) {
  if (idioma !== 'en') return etiqueta;
  return ETIQUETAS_EN[etiqueta] || etiqueta;
}
