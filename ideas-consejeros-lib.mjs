import { calcularTiempoDesarrollo } from './ideas-desarrollo-tiempo.mjs';
import { EXTRA } from './ideas-consejeros-extra.mjs';
import { origenIdea, normalizarOrigen } from './ideas-origen-lib.mjs';
/**
 * ideas-consejeros-lib.mjs — «Ideas de los consejeros» en la pestaña Ideas de admira.live
 * (Carlos, 30-dic-2026 08:43, pt1421u): «en lugar de Escuchar su idea, será un texto resumen de la idea
 * (audio y texto) y debajo la opción de Desarrollar la idea, que al pulsarla la ejecutaremos y la
 * implementaremos, esto es todos los consejeros tanto actuales como leyendas».
 *
 * Fuente de datos: cada consejero tiene su ÚLTIMA idea #ideaIA del entrenamiento nocturno.
 *   · Semilla: las ideas de la noche del 29→30-dic-2026 (Stock #3292–#3301), en SEMILLA.
 *   · KV (RECORTE_KV) clave «ideas-consejeros:v1»: { v:1, ideas:[ … ] } con las ideas que registre cada noche
 *     la rutina «Entrenamiento nocturno #ideaIA». Por consejero gana la de «hora» más reciente.
 *   · KV clave «ideas-consejeros:desarrollo:v1»: { v:1, porPieza:{ "<pieza>": { encargo, etiqueta, estado, … } } }.
 * Lógica pura, sin DOM ni red, para poder probarla con node --test.
 */

export const KV_IDEAS = 'ideas-consejeros:v1';
export const KV_DESARROLLO = 'ideas-consejeros:desarrollo:v1';
export const PDF_BASE = '/windows95/presentaciones/ideaia/';
export const STOCK_BASE = 'https://www.admira.studio/stock.html?highlight=';

/** Consejeros de las dos mesas. mesa: actuales (coetáneos) | leyendas. */
export const CONSEJEROS = Object.freeze([
  { id: 'musk', persona: 'Elon Musk', corto: 'Elon', mesa: 'actuales', alias: ['musk', 'elon', 'elon musk', 'musk grokbot'] },
  { id: 'huang', persona: 'Jensen Huang', corto: 'Jensen', mesa: 'actuales', alias: ['huang', 'jensen', 'jensen huang'] },
  { id: 'murati', persona: 'Mira Murati', corto: 'Mira', mesa: 'actuales', alias: ['murati', 'mira', 'mira murati'] },
  { id: 'ive', persona: 'Jony Ive', corto: 'Jony', mesa: 'actuales', alias: ['ive', 'jony', 'jony ive'] },
  { id: 'lasseter', persona: 'John Lasseter', corto: 'Lasseter', mesa: 'actuales', alias: ['lasseter', 'john lasseter'] },
  { id: 'reynolds', persona: 'Ryan Reynolds', corto: 'Reynolds', mesa: 'actuales', alias: ['reynolds', 'ryan reynolds'] },
  { id: 'jobs', persona: 'Steve Jobs', corto: 'Jobs', mesa: 'leyendas', alias: ['jobs', 'steve jobs'] },
  { id: 'wozniak', persona: 'Steve Wozniak', corto: 'Wozniak', mesa: 'leyendas', alias: ['wozniak', 'woz', 'steve wozniak'] },
  { id: 'disney', persona: 'Walt Disney', corto: 'Disney', mesa: 'leyendas', alias: ['disney', 'walt disney'] },
  { id: 'lucas', persona: 'George Lucas', corto: 'Lucas', mesa: 'leyendas', alias: ['lucas', 'george lucas'] },
  { id: 'buffett', persona: 'Warren Buffett', corto: 'Buffett', mesa: 'leyendas', alias: ['buffett', 'warren buffett'] },
  { id: 'rams', persona: 'Dieter Rams', corto: 'Rams', mesa: 'leyendas', alias: ['rams', 'dieter rams'] },
  // Carlos, 30-dic-2026 10:57: la décima idea diaria es de Carlos Silva, «el Arquitecto» (CXO · Coetáneos), siempre sobre la plataforma IoT.
  { id: 'carlos', persona: 'Carlos Silva', corto: 'Carlos', mesa: 'arquitecto', alias: ['carlos', 'carlos silva', 'carlos silva santin', 'arquitecto', 'el arquitecto'] },
]);

const plano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function consejeroPorNombre(nombre) {
  const k = plano(nombre);
  if (!k) return null;
  return CONSEJEROS.find((c) => c.id === k || plano(c.persona) === k || c.alias.includes(k)) || null;
}

const pdf = (f) => PDF_BASE + f;
export const videoStock = (stockId) => stockId ? 'https://stock.admira.store/stock/' + stockId + '/asset.mp4' : '';

/** Ideas de la noche 29→30-dic-2026. La #3292 es de Elon (22:22); su última es la #3301 (07:18). */
export const SEMILLA = Object.freeze([
  {
    pieza: 3292, dia: '2026-12-29', consejero: 'Elon Musk', hora: '2026-12-29T22:22:00+01:00', stockId: '1798579333679-8qemw6',
    titulo: 'Digital signage en el idioma de cada tienda', lema: 'una orden, una versión por tienda, un OK antes de emitir',
    resumen: 'Que un encargado de cadena escriba una frase en Win95 o en el chat y AdmiraNeXT prepare la campaña en el idioma, la moneda y el calendario de cada tienda, la enseñe en una vista previa comparada y, solo tras un OK humano, la programe en las pantallas que la cadena ya tiene, con vuelta atrás por tienda.',
    pdf: pdf('ideaia-3292-digital-signage-idiomas.pdf'),
    primerEncargo: { agente: 'oraculo', equipo: '', entrega: 'cli', de: 'Elon Musk', pata: 'admira.store (XpaceOS)', desde: '7-ene-2027', hasta: '12-ene-2027',
      texto: '«Cada tienda, su idioma» · ficha de localización · piloto de la idea #ideaIA del Stock #3292. Crea en Cloudflare, dentro de XpaceOS, una ficha por tienda con idioma, escritura, moneda, zona horaria y calendario comercial, editable desde admira.store y legible por API para que admira.studio genere las versiones. Carga una cadena de prueba con 6 tiendas y al menos 4 idiomas y escrituras distintas. Marca un punto de rollback antes de empezar. No uses datos reales de clientes sin permiso, no programes nada en pantallas y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con la ficha desplegada en vista previa, la cadena de prueba cargada, la respuesta de la API por tienda capturada y el punto de rollback anotado.' },
  },
  {
    pieza: 3293, dia: '2026-12-29', consejero: 'Jensen Huang', hora: '2026-12-29T23:13:38+01:00', stockId: '1798582418511-v1wh44',
    titulo: 'Imágenes generadas en la propia pantalla', lema: 'la GPU local crea bocetos dentro de la marca',
    resumen: 'Empezar por un modo de boceto local en Pixeria (admira.studio), para que el equipo de contenido pruebe fondos de campaña sin esperar al servidor ni gastar créditos. Después, llevarlo solo a pantallas interactivas con GPU suficiente, con opciones cerradas de marca. Las pantallas ligeras de admira.tv seguirán reproduciendo piezas aprobadas, y Cloudflare o una imagen guardada actuarán de respaldo.',
    pdf: pdf('ideaia-3293-imagenes-locales-webgpu.pdf'),
    primerEncargo: { agente: 'trinity', equipo: '', entrega: 'cli', de: 'Jensen Huang', pata: 'admira.store (XpaceOS)', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Bocetos locales con WebGPU» · banco de pruebas · idea #ideaIA del Stock #3293. Prepara una prueba interna, protegida tras login, que genere con Diffusers.js y WebGPU cinco fondos de campaña a partir de presets de marca. Mide, en un equipo con GPU, un Mac y un reproductor ligero, el tamaño y tiempo de descarga, el tiempo hasta la primera imagen, el tiempo por imagen y la memoria disponible. Anota la versión de la biblioteca y la licencia del modelo. Marca un punto de rollback antes de empezar. No uses datos de clientes, no emitas nada en pantallas de tienda y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con la prueba en vista previa, tabla de mediciones de los tres equipos (o constancia de que un equipo no admite WebGPU), captura de los resultados y recomendación de seguir o no con el modelo probado.' },
  },
  {
    pieza: 3294, dia: '2026-12-29', consejero: 'Mira Murati', hora: '2026-12-30T00:17:23+01:00', stockId: '1798586107934-de6a2n',
    titulo: 'Miniaplicaciones de Pixeria', lema: 'una herramienta sencilla para cada tarea de tienda',
    resumen: 'Sustituir el cuadro de texto abierto de Pixeria por herramientas específicas para tareas repetidas. Primero, una sola miniapp muy cuidada: el encargado de tienda sube la foto de un producto y obtiene un cartel con la marca en vertical y horizontal. Cuando las pruebas de uso funcionen, marketing podrá definir nuevas miniapps describiéndolas. Todo resultado queda como borrador hasta que una persona lo apruebe.',
    pdf: pdf('ideaia-3294-miniaplicaciones-pixeria.pdf'),
    primerEncargo: { agente: 'neo', equipo: 'admiranext02', entrega: 'cli', de: 'Mira Murati', pata: 'admira.studio (Pixeria)', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Cartel de tienda desde una foto» · primera miniapp de Pixeria · idea #ideaIA del Stock #3294. Prepara un prototipo interno, protegido tras login, en el que el usuario sube la foto de un producto, elige ocasión, idioma y formato, y obtiene borradores de cartel en 9:16 y 16:9 con una plantilla de marca fija. Conserva la foto real del producto y añade precio, logo y texto como capas separadas. Guarda la definición de la miniapp como un manifiesto JSON. Mide el tiempo y el coste de cada borrador y marca un punto de rollback antes de empezar. Usa solo fotos de prueba, no emitas nada en pantallas de tienda y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el prototipo en vista previa tras login, seis borradores generados a partir de tres fotos de prueba, manifiesto JSON, tabla de tiempos y costes, y captura del flujo completo.' },
  },
  {
    pieza: 3295, dia: '2026-12-29', consejero: 'Jony Ive', hora: '2026-12-30T01:08:26+01:00', stockId: '1798589116601-iogikk',
    titulo: 'Terminal táctil de pared', lema: 'una sola pantalla, un solo cable, tres acciones',
    resumen: 'Diseñar un terminal táctil estándar para tienda, con frontal sobrio, electrónica oculta y apertura trasera para mantenimiento. El mismo anclaje servirá para pared, estantería y mostrador. En reposo muestra contenido de admira.tv; con un toque ofrece tres acciones: buscar un producto, ver su ficha y llamar a un empleado. La carcasa impresa servirá solo para el prototipo interno.',
    pdf: pdf('ideaia-3295-terminal-tactil-pared.pdf'),
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli', de: 'Jony Ive', pata: 'admira.store', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Terminal táctil de pared» · diseño inicial · idea #ideaIA del Stock #3295. Prepara un diseño interno, protegido tras login, de un terminal táctil de 7 pulgadas con bisagra orientable, electrónica oculta, tapa trasera de mantenimiento y un anclaje común para pared, estantería y mostrador. Añade una maqueta navegable: en reposo muestra contenido de admira.tv y al tocarla ofrece buscar un producto, ver su ficha y llamar a un empleado. Incluye la lista de piezas y los riesgos de calor, sujeción y cables. Marca un punto de rollback antes de empezar. No compres ni fabriques nada, no instales nada en tienda y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con modelo 3D, tres renders (pared, estantería y mostrador), lista de piezas y riesgos, y maqueta navegable accesible tras login con capturas de las cuatro vistas.' },
  },
  {
    pieza: 3296, dia: '2026-12-29', consejero: 'John Lasseter', hora: '2026-12-30T02:17:31+01:00', stockId: '1798593249759-xqrd1h',
    titulo: 'Admiritos que hablan', lema: 'una imagen, el mismo personaje en cada vídeo',
    resumen: 'Crear en digitalavatar.ai y Pixeria una biblioteca reutilizable de poses y bocas, empezando por los Admiritos dibujados (Admirito, Bugito y Angelito). La boca original se elimina y se repinta para cada sílaba, como en la animación clásica; cada pose llevará anticipación, parpadeo y gestos. Un único reproductor servirá para admira.live y todas las demás superficies, y admira.studio generará anuncios cortos en español e inglés.',
    pdf: pdf('ideaia-3296-admiritos-lipsync.pdf'),
    primerEncargo: { agente: 'neo', equipo: 'admiranext02', entrega: 'cli', de: 'John Lasseter', pata: 'digitalavatar.ai · Pixeria', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Admirito habla a partir de una imagen» · prototipo interno · idea #ideaIA del Stock #3296. Parte del lip-sync actual de los consejeros y del método del vídeo. Con una imagen de Admirito, prepara tres poses, elimina la boca original de cada una y repinta la boca para cada sílaba. Genera una frase en español y otra en inglés, con parpadeo y gestos. Compáralo con el lip-sync actual e indica la licencia de cualquier código ajeno y el coste medido; inspírate en el método y no copies código sin comprobar su licencia. Marca un punto de rollback antes de empezar. Mantén la demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con los recursos de Admirito, dos vídeos verticales con audio y subtítulos, una comparación con el lip-sync actual accesible tras login y capturas de fotogramas que muestren una sola boca integrada en la cara.' },
  },
  {
    pieza: 3297, dia: '2026-12-29', consejero: 'Steve Jobs', hora: '2026-12-30T03:11:36+01:00', stockId: '1798596450946-9ihyfz',
    titulo: 'Dime qué buscas', lema: 'una pregunta, tres productos y a probarlos',
    resumen: 'Crear en admira.store un asesor de tienda con una sola pregunta: «¿Qué te gustaría encontrar hoy?». El cliente responde por voz, escribiendo o desde su móvil mediante un QR. Recibe como máximo tres productos disponibles, una frase sobre por qué encajan y la invitación a probarlos en tienda; puede pedir ayuda a un dependiente o guardar la selección en el móvil. La marca aprueba el catálogo en admira.studio. Empezaremos con un rincón de café y catálogo de ejemplo.',
    pdf: pdf('ideaia-3297-asesor-dime-que-buscas.pdf'),
    primerEncargo: { agente: 'neo', equipo: 'admiranext02', entrega: 'cli', de: 'Steve Jobs', pata: 'admira.store', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Dime qué buscas» · prototipo interno · idea #ideaIA del Stock #3297. Crea un asesor vertical para un rincón de café con 12 productos de ejemplo, dos de ellos agotados. La pantalla pregunta solo «¿Qué te gustaría encontrar hoy?». El modelo traduce el texto libre del cliente a preferencias y el sistema devuelve como máximo tres productos disponibles, cada uno con una frase basada en su ficha y su ubicación. Añade filtros manuales para cuando no haya red y borra la consulta al terminar. Prueba 20 frases coloquiales, incluidas peticiones sobre alérgenos y productos inexistentes. Mide tiempo y coste por consulta. Marca un punto de rollback antes de empezar. Mantén la demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el prototipo, enlace a la demo tras login, capturas de la pregunta y del resultado, e informe de las 20 pruebas que confirme que no se recomienda ningún producto agotado o inexistente y que la demo funciona sin red.' },
  },
  {
    pieza: 3298, dia: '2026-12-29', consejero: 'Steve Wozniak', hora: '2026-12-30T04:16:04+01:00', stockId: '1798600403959-p1nyib',
    titulo: 'Ojo de pantalla', lema: 'vigilar las pantallas con una webcam barata',
    resumen: 'Crear «Ojo de pantalla» para XpaceOS y admira.tv. Una webcam barata apuntada solo a la pantalla toma una foto cada minuto. Con tres fotos de cada fallo (pantalla negra, franjas o colores alterados, apagada), Pixeria genera variaciones de luz, ángulo y reflejos para entrenar un clasificador que se ejecuta en el player. Si el fallo se repite en varias capturas, guarda el aviso sin conexión y lo envía a admira.app al recuperar la red. No almacena imágenes de personas ni envía vídeo continuo.',
    pdf: pdf('ideaia-3298-ojo-de-pantalla.pdf'),
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli', de: 'Steve Wozniak', pata: 'admira.tv · XpaceOS', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Ojo de pantalla» · conjunto de datos y línea base interna · idea #ideaIA del Stock #3298. Monta en laboratorio una webcam fija que encuadre solo una pantalla de prueba. Recoge fotos de funcionamiento normal, incluidas escenas oscuras, y provoca con contenido de prueba tres fallos: pantalla en negro, franjas o colores alterados y pantalla apagada. Reserva tres fotos por fallo para generar datos sintéticos y guarda las demás para entrenamiento y pruebas separadas. Crea una línea base local con reglas de brillo, diferencia de color y comparación con el contenido que reproduce el player. Guarda las anomalías en una cola local y comprueba que sobrevive a un reinicio sin red. Marca un punto de rollback antes de empezar. Mantén la demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el prototipo, enlace a la demo tras login, manifiesto del conjunto de datos sin imágenes de personas e informe con aciertos, falsas alarmas y uso de CPU de la línea base, que confirme que la cola de avisos funciona sin red.' },
  },
  {
    pieza: 3299, dia: '2026-12-29', consejero: 'Walt Disney', hora: '2026-12-30T05:15:02+01:00', stockId: '1798603942843-kaxdck',
    titulo: 'Escaparate de luz', lema: 'un cuento en ocho capas que cobra vida',
    resumen: 'Crear «Escaparate de luz». En reposo solo respira una pequeña semilla luminosa. Cuando alguien se acerca, un sensor de presencia sin cámara inicia un espectáculo de 15 segundos: las capas se iluminan una a una al ritmo de la música, brota un bosque y, al final, aparece el producto físico colocado en la vitrina. Pixeria diseña los dibujos, admira.studio guarda las escenas y el player XpaceOS de admira.tv las reproduce. El piloto renuncia a la pantalla trasera, como propone Jobs; solo se añadirá si el espectáculo emociona con la luz y el sonido.',
    pdf: pdf('ideaia-3299-escaparate-de-luz.pdf'),
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli', de: 'Walt Disney', pata: 'admira.studio · Pixeria', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Escaparate de luz» · guion y simulador de ocho capas · idea #ideaIA del Stock #3299. Escribe el guion de un espectáculo de 15 segundos en el que una semilla brota y al final revela un producto de prueba. Dibuja ocho capas vectoriales provisionales del mismo tamaño y crea un simulador local con reposo animado, activación manual o por botón simulado, secuencia de luz con marcas de audio y vuelta al reposo. Exporta la secuencia a un fichero JSON que pueda leer el player XpaceOS. No compres material. Marca un punto de rollback antes de empezar. Mantén la demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el simulador, ocho SVG, fichero JSON de secuencia y enlace a la demo tras login, con una captura que muestre las ocho capas y el ciclo completo de 15 segundos.' },
  },
  {
    pieza: 3300, dia: '2026-12-29', consejero: 'George Lucas', hora: '2026-12-30T06:16:39+01:00', stockId: '1798607614596-daykwd',
    titulo: 'Toma maestra', lema: 'una sola historia, un producto por tienda',
    resumen: 'Crear «Toma maestra». Pixeria produce una sola mini historia de 15 segundos, por ejemplo la de una persona que comparte una bebida con otra al final del día. De esa toma salen variantes en las que solo cambia el producto protagonista. Se mantienen los personajes, el montaje y el sonido. Admira.studio guarda el original y las variantes vinculadas a cada producto; tras aprobarlas, el player XpaceOS de admira.tv emite en cada tienda únicamente las de productos disponibles.',
    pdf: pdf('ideaia-3300-toma-maestra.pdf'),
    primerEncargo: { agente: 'trinity', equipo: 'admiranext01', entrega: 'cli', de: 'George Lucas', pata: 'admira.studio · Pixeria', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Toma maestra» · guion y prototipo de variantes de producto · idea #ideaIA del Stock #3300. Escribe el guion y el storyboard de una mini historia de 15 segundos en la que una persona comparte una bebida, para una marca ficticia con tres productos. Crea un prototipo local y gratuito que, a partir de una toma de prueba, genere tres variantes sustituyendo solo el producto mediante máscaras, y una cuarta versión genérica sin producto. Guarda cada variante en un fichero JSON con la huella del original, el producto, el estado de aprobación y la caducidad, y simula qué variante emite el player XpaceOS según unas existencias de prueba. No uses servicios de pago. Marca un punto de rollback antes de empezar. Mantén la demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el guion, el prototipo, los vídeos de prueba, el fichero JSON y enlace a la demo tras login, con capturas de las tres variantes y del caso en que todos los productos están agotados.' },
  },
  {
    pieza: 3301, dia: '2026-12-29', consejero: 'Elon Musk', hora: '2026-12-30T07:18:00+01:00', stockId: '1798610822582-0bsan2',
    titulo: 'Inspector de flota', lema: 'ninguna pantalla rota llega a la calle',
    resumen: 'Crear «Inspector de flota». Antes de publicar desde admira.studio a admira.tv, cada playlist o plantilla se reproduce en el player XpaceOS real con todos los perfiles de pantalla de la flota del cliente (tótem 9:16, 16:9, ultrapanorámica, tira LED, 4K). Primero pasan comprobaciones deterministas baratas (fotograma negro, texto fuera de su caja, idioma) y después críticos de visión solo sobre lo dudoso. Los fallos de plantilla se corrigen de forma versionada y reversible; el resto bloquea la publicación con un semáforo rojo y la captura del fallo hasta el visto bueno humano.',
    pdf: pdf('ideaia-3301-inspector-de-flota.pdf'),
    primerEncargo: { agente: 'oraculo', equipo: 'admiranext04', entrega: 'cli', de: 'Elon Musk', pata: 'admira.tv · XpaceOS', desde: '7-ene-2027', hasta: '8-ene-2027',
      texto: '«Inspector de flota» · perfiles de pantalla y juego de pruebas · idea #ideaIA del Stock #3301. Crea un fichero JSON con los perfiles de pantalla de la flota tipo (tótem 9:16, 16:9, ultrapanorámica, tira LED y 4K: resolución, orientación y zona segura) y la lista de fallos que detectará el inspector (fotograma negro, texto cortado o desbordado, solapes, idioma equivocado, contraste ilegible). Prepara 20 piezas de prueba con plantillas propias, diez correctas y diez con un fallo provocado cada una, etiquetadas con el tipo de fallo. No uses servicios de pago ni contenidos de clientes. Marca un punto de rollback antes de empezar. Mantén cualquier demo tras login y no publiques nada sin la aprobación de Carlos.',
      hechoCuando: 'PR con el JSON de perfiles, las 20 piezas etiquetadas y una tabla que muestre cada pieza en los cinco perfiles, con capturas de los diez fallos provocados.' },
  },
]);

const limpio = (s, max) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max);
const marca = (h) => { const t = Date.parse(String(h || '')); return Number.isFinite(t) ? t : 0; };

/** Día de la tanda si no viene «dia»: la noche (desde las 22:00 de Madrid) pertenece a la mañana siguiente. */
export function diaPorHora(hora) {
  const t = marca(hora);
  if (!t) return '';
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t))) p[x.type] = x.value;
  const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  if (+p.hour >= 22) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Todas las ideas (semilla + KV), con su día de tanda resuelto. */
export function combinarIdeas(docKv) {
  const guardadas = (docKv && docKv.ideas) || [];
  const editadas = new Map();
  for (const i of guardadas) if (i && i.edicion) editadas.set(Number(i.pieza), i);
  if (!editadas.size) return [...SEMILLA, ...guardadas];
  const semillas = SEMILLA.map((s) => {
    const e = editadas.get(Number(s.pieza));
    if (!e) return s;
    return { ...s, titulo: e.titulo, lema: e.lema, adaptacion: e.adaptacion, resumen: e.resumen, plan: e.plan,
      primerEncargo: { ...(s.primerEncargo || {}), ...e.primerEncargo }, edicion: e.edicion };
  });
  return [...semillas, ...guardadas];
}

export function todasLasIdeas(docKv) {
  return combinarIdeas(docKv).map((i) => ({ ...i, dia: /^\d{4}-\d{2}-\d{2}$/.test(String(i.dia || '')) ? i.dia : diaPorHora(i.hora) }));
}

function normalizarPlanRegistro(plan) {
  const lista = Array.isArray(plan) ? plan : [];
  return lista.slice(0, 30).map((p) => {
    const o = typeof p === 'string' ? { accion: p } : (p && typeof p === 'object' ? p : {});
    return { accion: limpio(o.accion || o.texto, 800), pata: limpio(o.pata, 150), responsable: limpio(o.responsable, 150),
      desde: limpio(o.desde, 30), hasta: limpio(o.hasta, 30), hechoCuando: limpio(o.hechoCuando, 800) };
  }).filter((p) => p.accion);
}

/** Valida una idea que registra la rutina nocturna. Devuelve { ok, idea } o { ok:false, error }. */
export function validarIdea(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'idea vacía' };
  if (raw.origen != null && raw.origen !== '' && !normalizarOrigen(raw.origen)) return { ok: false, error: 'origen debe ser video, imagen o texto' };
  const origen = origenIdea(raw);
  const c = consejeroPorNombre(raw.consejero);
  if (!c) return { ok: false, error: 'consejero desconocido' };
  const pieza = Number(raw.pieza);
  if (!Number.isInteger(pieza) || pieza <= 0) return { ok: false, error: 'pieza del Stock obligatoria' };
  const titulo = limpio(raw.titulo, 140);
  const resumen = limpio(raw.resumen, 1200);
  if (!titulo || resumen.length < 20) return { ok: false, error: 'faltan título o resumen' };
  const hora = marca(raw.hora) ? new Date(marca(raw.hora)).toISOString() : '';
  if (!hora) return { ok: false, error: 'hora ISO obligatoria' };
  const dia = String(raw.dia || '').trim();
  if (dia && !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { ok: false, error: 'dia debe ser AAAA-MM-DD (el día de la mañana en que se presenta la tanda)' };
  const pe = raw.primerEncargo && typeof raw.primerEncargo === 'object' ? raw.primerEncargo : null;
  if (!pe || !limpio(pe.texto, 4000)) return { ok: false, error: 'falta el primer encargo propuesto' };
  const agente = plano(pe.agente);
  if (!['trinity', 'neo', 'morfeo', 'oraculo'].includes(agente)) return { ok: false, error: 'agente del primer encargo: trinity | neo | morfeo | oraculo' };
  const equipo = plano(pe.equipo).replace(/ /g, '');
  if (equipo === 'admiranext03') return { ok: false, error: 'nunca AdmiraNeXT03' };
  const stockId = /^[A-Za-z0-9_-]{4,60}$/.test(String(raw.stockId || '')) ? String(raw.stockId) : '';
  const o = raw.original && typeof raw.original === 'object' ? raw.original : {};
  const sustituye = Number(raw.sustituye) > 0 ? Number(raw.sustituye) : 0;
  const original = { titulo: limpio(o.titulo, 200), canal: limpio(o.canal, 80), texto: limpio(o.texto, 900), url: /^https:\/\//.test(String(o.url || '')) ? limpio(o.url, 200) : '' };
  if (!original.texto) return { ok: false, error: 'falta la idea original (lo que muestra el Short)' };
  const adaptacion = limpio(raw.adaptacion, 900);
  if (!adaptacion) return { ok: false, error: 'falta la adaptación a AdmiraNeXT' };
  let pdfRuta = String(raw.pdf || '');
  if (!pdfRuta.startsWith(PDF_BASE) || !/\.pdf$/i.test(pdfRuta) || pdfRuta.includes('..')) pdfRuta = '';
  return { ok: true, idea: {
    pieza, dia: dia || diaPorHora(hora), consejero: c.persona, hora, stockId, titulo, origen,
    ...(typeof raw.fuente === 'string' && raw.fuente.trim() ? { fuente: limpio(raw.fuente, 80) } : {}),
    ...(raw.emailPrivado === true ? { emailPrivado: true } : {}), lema: limpio(raw.lema, 160), resumen, pdf: pdfRuta, original, adaptacion,
    ...(sustituye ? { sustituye } : {}),
    ...(raw.plan != null ? { plan: normalizarPlanRegistro(raw.plan) } : {}),
    primerEncargo: { agente, equipo, entrega: plano(pe.entrega) === 'desktop' ? 'desktop' : 'cli', de: c.persona,
      pata: limpio(pe.pata, 80), desde: limpio(pe.desde, 30), hasta: limpio(pe.hasta, 30),
      texto: limpio(pe.texto, 3000), hechoCuando: limpio(pe.hechoCuando, 800) },
  } };
}

export function normalizarDocIdeas(raw) {
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { d = null; } }
  const ideas = d && Array.isArray(d.ideas) ? d.ideas : [];
  return { v: 1, ideas: ideas.filter((i) => i && consejeroPorNombre(i.consejero) && Number(i.pieza) > 0) };
}

/** Añade o sustituye (misma pieza) una idea registrada. */
export function registrarIdea(doc, idea) {
  const ideas = (doc.ideas || []).filter((i) => Number(i.pieza) !== Number(idea.pieza));
  ideas.push(idea);
  ideas.sort((a, b) => marca(a.hora) - marca(b.hora));
  return { v: 1, ideas: ideas.slice(-400) };
}

/** Última idea de cada consejero (semilla + KV), con enlaces. */
export function ultimasPorConsejero(docKv) {
  const todas = combinarIdeas(docKv);
  const porId = new Map();
  for (const i of todas) {
    const c = consejeroPorNombre(i.consejero);
    if (!c) continue;
    const prev = porId.get(c.id);
    if (!prev || marca(i.hora) >= marca(prev.hora)) porId.set(c.id, i);
  }
  return CONSEJEROS.map((c) => {
    const i = porId.get(c.id) || null;
    return {
      id: c.id, persona: c.persona, corto: c.corto, mesa: c.mesa,
      idea: i ? {
        pieza: Number(i.pieza), dia: /^\d{4}-\d{2}-\d{2}$/.test(String(i.dia || '')) ? i.dia : diaPorHora(i.hora), titulo: i.titulo, lema: i.lema || '', resumen: i.resumen, hora: i.hora,
        ...(i.edicion ? { edicion: i.edicion, plan: i.plan || [] } : {}),
        audio: textoAudio(c, i),
        pdf: i.pdf || '', pdfCarpeta: 'Inicio › Documentos › Presentaciones',
        stock: i.stockId ? STOCK_BASE + i.stockId : '',
        video: videoStock(i.stockId),
        original: originalDe(i),
        adaptacion: adaptacionDe(i),
        primerEncargo: i.primerEncargo ? { agente: i.primerEncargo.agente, equipo: i.primerEncargo.equipo || '', pata: i.primerEncargo.pata || '', desde: i.primerEncargo.desde || '', hasta: i.primerEncargo.hasta || '', hechoCuando: i.primerEncargo.hechoCuando || '' } : null,
      } : null,
    };
  });
}

/** Texto que lee el consejero con su voz (corto, para que hable su clon de voz). */
export function textoAudio(c, i) {
  const t = 'Mi idea: ' + i.titulo + '. ' + (i.lema ? i.lema.charAt(0).toUpperCase() + i.lema.slice(1) + '. ' : '') + i.resumen;
  return t.length > 390 ? t.slice(0, 387).replace(/\s+\S*$/, '') + '…' : t;
}

export function normalizarDesarrollo(raw) {
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { d = null; } }
  const porPieza = d && d.porPieza && typeof d.porPieza === 'object' ? d.porPieza : {};
  const descartes = d && d.descartes && typeof d.descartes === 'object' ? d.descartes : {};
  return { v: 1, porPieza, descartes };
}

/** Estado visible en la tarjeta a partir del estado real del encargo. */
export function estadoTarjeta(status) {
  const s = String(status || '').toLowerCase();
  if (!s) return 'encargado';
  if (['in_progress', 'ack', 'blocked'].includes(s)) return 'en curso';
  if (s === 'done' || s === 'published' || s === 'publicado') return 'publicado';
  if (s === 'terminado_sin_publicar') return 'terminado sin publicar';
  if (s === 'cancelled') return 'anulado';
  return 'encargado';
}

const NOMBRE_AGENTE = { trinity: 'Trinity', neo: 'Neo', morfeo: 'Morfeo', oraculo: 'Oráculo' };
const NOMBRE_EQUIPO = { admiranext01: 'AdmiraNeXT01', admiranext02: 'AdmiraNeXT02', admiranext04: 'AdmiraNeXT04', admiranext05: 'AdmiraNeXT05', macstudio: 'MacStudio', macmini: 'MacMini' };

/** Texto del encargo de implementación que crea «Desarrollar la idea». */
export function textoDesarrollar(c, idea, origen) {
  const pe = idea.primerEncargo || {};
  const equipo = pe.equipo ? (NOMBRE_EQUIPO[pe.equipo] || pe.equipo) : 'el equipo con menos carga al lanzar';
  return [
    '#ideaIA · Desarrollar la idea de ' + c.persona + ' · pieza #ideaIA del Stock #' + idea.pieza + ' · «' + idea.titulo + '»',
    origen ? 'Origen: ' + origen + ' (aviso «¿Implementamos la idea?»), confirmado por Carlos.' : 'Origen: botón «Desarrollar la idea» de la pestaña Ideas de admira.live, pulsado por Carlos.',
    'Para: ' + (NOMBRE_AGENTE[pe.agente] || pe.agente) + ', por ' + (pe.entrega === 'desktop' ? 'la app de escritorio' : 'CLI') + ', en ' + equipo + ' (nunca AdmiraNeXT03) · De: ' + (pe.de || c.persona) + ' · Pata: ' + (pe.pata || '—') + ' · Fechas: ' + (pe.desde || '—') + ' → ' + (pe.hasta || '—'),
    '',
    ...(idea.edicion ? [
      'VERSIÓN EDITADA (' + idea.edicion.revision + '): este encargo sigue la versión editada; el PDF conserva la versión original.',
      'Adaptación: ' + adaptacionDe(idea),
      'Resumen: ' + (idea.resumen || ''),
      ...(idea.lema ? ['Lema: ' + idea.lema] : []),
      '',
    ] : []),
    pe.texto || '',
    '',
    ...(idea.edicion && Array.isArray(idea.plan) ? [
      'Plan de la versión editada:',
      ...(idea.plan.length ? idea.plan.map((p, n) => (n + 1) + '. ' + p.accion
        + (p.pata ? ' · Pata: ' + p.pata : '')
        + (p.responsable ? ' · Responsable: ' + p.responsable : '')
        + (p.desde || p.hasta ? ' · Fechas: ' + (p.desde || '—') + ' → ' + (p.hasta || '—') : '')
        + (p.hechoCuando ? ' · Hecho cuando: ' + p.hechoCuando : '')) : ['Sin pasos adicionales.']),
      '',
    ] : []),
    'Hecho cuando: ' + (pe.hechoCuando || '—'),
    'OBLIGATORIO (Carlos, 30-dic-2026): entregar LAS DOS cosas: (1) la funcionalidad funcionando y (2) una demo en Win95 › Inicio › Documentos › Demos de admira.live para que Carlos vea cómo queda. Sin la demo en Demos la idea no está terminada.',
    (idea.edicion ? 'PDF original (versión anterior a la edición): ' : 'PDF del plan: ') + 'https://www.admira.live' + (idea.pdf || '') + ' (Inicio › Documentos › Presentaciones, solo con sesión).',
    idea.stockId ? 'Stock: ' + STOCK_BASE + idea.stockId : '',
    'Abre PR, deja punto de rollback y no publiques sin la aprobación de Carlos. Toda demo, tras login.',
  ].filter((l, k, a) => l !== '' || a[k - 1] !== '').join('\n');
}

/** La idea ORIGINAL: lo que muestra el Short que la inspiró (derecha del Mac). */
export function originalDe(i) {
  const e = EXTRA[Number(i.pieza)] || {};
  const o = i.original && typeof i.original === 'object' ? i.original : {};
  return { titulo: limpio(o.titulo || i.fuenteTitulo || e.titulo || '', 200), canal: limpio(o.canal || i.fuenteCanal || e.canal || '', 80), texto: limpio(o.texto || e.original || '', 900), url: limpio(o.url || i.fuenteUrl || e.url || '', 200) };
}
/** La ADAPTACIÓN: cómo se adapta y qué aporta a AdmiraNeXT (izquierda del Mac). */
export function adaptacionDe(i) {
  const e = EXTRA[Number(i.pieza)] || {};
  return limpio(i.adaptacion || e.adaptacion || i.resumen || '', 900);
}

/**
 * Enlace idea → demo de Win95 (Carlos, 30-dic-2026 12:10).
 * Cuando la demo de una idea desarrollada está publicada en Inicio › Documentos › Demos, se pone aquí:
 *   3298: '/windows95/demo-ojo-pantalla.html',
 * o bien el campo demo: '/windows95/…' en la propia idea (semilla o KV). Solo rutas internas /windows95/.
 * Con demo enlazada, el Calendario enseña «Ver demo»; con encargo y sin demo, «en desarrollo»; si no, «Ejecutar».
 * La #3298 «Ojo de pantalla» (Steve Wozniak) se está construyendo: se enlaza cuando se publique.
 */
export const DEMO_DE_IDEA = Object.freeze({
  3298: '/windows95/demo-ojo-pantalla.html', // Ojo de pantalla (Steve Wozniak), demo publicada el 30-dic-2026
});
export function demoDeIdea(i) {
  const d = String((i && i.demo) || DEMO_DE_IDEA[Number(i && i.pieza)] || '');
  return /^\/windows95\/[A-Za-z0-9_./?=&%#-]+$/.test(d) && !d.includes('..') ? d : '';
}

/** Las ideas de un día (campo dia), con su estado de desarrollo y su demo, para el Calendario. */
export function ideasDelDiaCalendario(ideas, desarrollo, fecha, ahora = Date.now()) {
  const vistas = new Set(), out = [];
  const descartes = (desarrollo && desarrollo.descartes) || {};
  const todas = ideas || [];
  const fila = (i, piezaMostrada) => {
    const pieza = Number(i.pieza);
    const dev = desarrollo && desarrollo.porPieza ? desarrollo.porPieza[String(pieza)] : null;
    const demo = demoDeIdea(i);
    const c = consejeroPorNombre(i.consejero) || {};
    const tiempo = desarrollo && desarrollo.tiemposIdea && desarrollo.tiemposIdea[String(pieza)]
      ? desarrollo.tiemposIdea[String(pieza)]
      : (demo || (dev && dev.encargo) ? calcularTiempoDesarrollo({ ...i, demo }, dev, desarrollo && desarrollo.catalogoDemos) : null);
    return {
      pieza, consejero: i.consejero || '', corto: c.corto || i.consejero || '', id: c.id || '',
      titulo: i.titulo || '',
      ...(i.edicion ? { edicion: i.edicion } : {}),
      desarrollo: dev && dev.encargo ? { encargo: dev.encargo, etiqueta: dev.etiqueta || ('#' + dev.encargo), estado: estadoTarjeta(dev.estadoVisible ?? dev.estado), agente: dev.agente || '' } : null,
      demo,
      estado: demo ? 'demo' : (dev && dev.encargo ? (tiempo && tiempo.estado === 'desarrollada' ? 'desarrollada' : 'en desarrollo') : 'sin desarrollar'),
      ...(tiempo ? { tiempoDesarrollo: tiempo } : {}),
      sustituye: Number(i.sustituye) || 0,
    };
  };
  for (const i of todas) {
    if (String((i && i.dia) || '') !== fecha) continue;
    const pieza = Number(i.pieza);
    if (!pieza || vistas.has(pieza)) continue;
    if (Number(i.sustituye)) continue; // la sustituta se coloca en el sitio de la descartada
    vistas.add(pieza);
    const desc = descartes[String(pieza)];
    if (desc) {
      const sust = todas.filter((x) => Number(x.sustituye) === pieza && !descartes[String(x.pieza)]).sort((a, b) => Date.parse(b.hora) - Date.parse(a.hora))[0];
      if (sust) { vistas.add(Number(sust.pieza)); out.push({ ...fila(sust), orden: pieza }); continue; }
      const c = consejeroPorNombre(i.consejero) || {};
      out.push({ pieza, consejero: i.consejero || '', corto: c.corto || i.consejero || '', id: c.id || '', titulo: i.titulo || '', ...(i.edicion ? { edicion: i.edicion } : {}), desarrollo: null, demo: '', estado: 'descartada', orden: pieza });
      continue;
    }
    out.push({ ...fila(i), orden: pieza });
  }
  return out.sort((a, b) => a.orden - b.orden);
}

export const KV_REGENERAR = 'ideas-consejeros:regenerar:pendientes';
export const WEBHOOK_REGENERAR = 'https://api2.cursor.sh/automations/webhook/fb585487-f411-5e0d-ac96-e0e8114007fa';

/** Piezas descartadas (sin sustituta todavía o con ella). */
export function piezasDescartadas(desarrollo) {
  return new Set(Object.keys((desarrollo && desarrollo.descartes) || {}).map(Number));
}

/** Quita las ideas descartadas de una lista de ideas. */
export function sinDescartadas(ideas, desarrollo) {
  const d = piezasDescartadas(desarrollo);
  return (ideas || []).filter((i) => !d.has(Number(i && i.pieza)));
}

/** Una idea concreta (semilla + KV) con la misma forma que ultimasPorConsejero. */
export function ideaPorPieza(docKv, pieza) {
  const todas = combinarIdeas(docKv).filter((i) => Number(i.pieza) === Number(pieza));
  if (!todas.length) return null;
  const i = todas.sort((a, b) => marca(a.hora) - marca(b.hora))[todas.length - 1];
  const c = consejeroPorNombre(i.consejero);
  if (!c) return null;
  return {
    id: c.id, persona: c.persona, corto: c.corto, mesa: c.mesa,
    idea: {
      pieza: Number(i.pieza), dia: /^\d{4}-\d{2}-\d{2}$/.test(String(i.dia || '')) ? i.dia : diaPorHora(i.hora), titulo: i.titulo, lema: i.lema || '', resumen: i.resumen, hora: i.hora,
      ...(i.edicion ? { edicion: i.edicion, plan: i.plan || [] } : {}),
      audio: textoAudio(c, i), pdf: i.pdf || '', stock: i.stockId ? STOCK_BASE + i.stockId : '', video: videoStock(i.stockId),
      original: originalDe(i), adaptacion: adaptacionDe(i), sustituye: Number(i.sustituye) || 0,
    },
  };
}
