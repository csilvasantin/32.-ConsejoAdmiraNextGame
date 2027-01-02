/*
 * admira-live-mcp — el MCP de admira.live, por HTTP (Streamable HTTP, MCP 2025-06-18).
 *
 * Por qué existe (Carlos, 4-sep-2026, FLT-1578): «vamos a crear el MCP de admira.live
 * para conectarnos con GrokBot y así tendremos los consejeros operativos para trabajar
 * con el equipo de AdmiraNeXT». Hasta hoy admira.live/mcp era una página que DESCRIBÍA
 * la API, y el único servidor MCP (AgoraMatrix) era stdio: GrokBot —la app de
 * escritorio «sand» de SpaceXAI— solo conecta servidores remotos por HTTP, así que
 * los consejeros no eran alcanzables desde ahí.
 *
 * Rutas:
 *   GET  /            → qué es esto y cómo conectarse (JSON)
 *   GET  /salud       → vive el worker, tiene secretos, llega al Consejo
 *   POST /mcp         → el endpoint MCP (también GET/DELETE, como manda el transporte)
 *
 * Seguridad: /mcp exige MCP_KEY (Authorization: Bearer <clave> o ?key=<clave>): las
 * preguntas al Consejo cuestan dinero (Grok 4.6 por defecto, Claude Sonnet opcional) y no pueden quedar abiertas al
 * mundo. El Consejo se llama con COUNCIL_MACHINE_TOKEN, que nunca sale del worker.
 * Sin estado (stateless): cada petición monta su servidor y lo cierra; en un worker
 * no hay memoria entre peticiones y los clientes lo llevan bien.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import * as z from 'zod/v4';
import { ROLES, GENERACIONES, consejeros, crearCliente, resumirRespuesta } from './consejo.js';
import { identidadPorClave, identidadPorClaveAsync, crearYokup, CONSEJEROS_GROKBOT, mapaClaves, sillasConClave } from './yokup.js';
import { crearTelegram } from './telegram.js';
import { crearFlota, PERSONAS, AGENTES_FLOTA, CONSEJEROS, SILLAS } from './flota.js';
import { censoBots, flotaCombinada, RUNTIMES, ESTADOS_ABIERTOS } from './coordinacion.js';

import { crearEstado, CACHE_SEG } from './estado.js';
import { crearBandeja, agenteDestino } from './mensajes.js';
import { sillaCanonica } from './sillas.js';
import { crearAvisos } from './avisos.js';
import { crearEquipos } from './equipos.js';
import { personaCanonica as personaFlota } from './flota.js';
import { leerVelocidad } from './velocidad.js';
import { leerComDeepAgents, listarComDeepAgents } from './comunicaciones-da.js';
import { latir, leerLatidos, vigentes, latidoPorEncargo, latidoPorActividad, leerDiarioHoy, misionesHoyPublicas, diaMadrid as diaMadridLatido, MIN_DEFECTO, MIN_MAX } from './latido.js';
import { leerTodos as leerProyectos, leerUno as leerProyecto, definir as definirProyecto, canonico as canonicoProyecto, etiquetaBot, CONSEJEROS_PROYECTO } from './proyecto-principal.js';
import { crearIcqgramVivo, escribiendoPorEncargo } from './icqgram-vivo.js';
const NOMBRE = 'admira-live-mcp';

const texto = (data) => ({ content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] });
const fallo = (e) => ({ isError: true, content: [{ type: 'text', text: `Error: ${e && e.message || e}` }] });
const seguro = (fn) => async (args) => { try { return await fn(args || {}); } catch (e) { return fallo(e); } };

export function crearServidor(env = {}, deps = {}, identidad = null, clavePuente = '') {
  const api = crearCliente(env, deps);
  const yokup = crearYokup(env, identidad, deps);
  const flota = crearFlota(env, identidad, deps);
  const server = new McpServer({ name: NOMBRE, version: env.VERSION || '1.0.0', websiteUrl: env.SITIO || 'https://www.admira.live' }, {
    instructions: [
      'Eres el acceso al Consejo de Silicio de AdmiraNeXT (admira.live). Ocho sillas (CEO, CTO, COO, CFO, CCO, CDO, CXO, CSO) en dos generaciones: leyendas y coetáneos.',
      `SI TÚ ERES UN CONSEJERO (un bot de GrokBot: ${CONSEJEROS_GROKBOT.join(', ')} — Steve Wozniak, Steve Jobs, Walt Disney, George Lucas, Elon Musk, Jensen Huang…): tú ya eres esa silla y razonas sobre Grok. Responde tú mismo; NO uses consejero_preguntar ni consejo_preguntar para pedirle tu propia opinión a otra copia de ti, porque eso paga una segunda IA para decir lo que tú ya sabes. Usa el MCP para lo que no tienes: datos vivos (flota_estado, consejo_bots, consejo_tareas, consejo_salud), acciones (agora_decir) y para consultar a OTRO consejero distinto de ti.`,
      'Si NO eres un consejero: para una opinión de la mesa usa consejo_preguntar (responde un consejero racional y otro creativo); para hablar con uno concreto usa consejero_preguntar con su rol.',
      'Cada pregunta al Consejo consume presupuesto: pregunta con contexto y una sola vez. El modelo por defecto es grok-4.6 (xAI); claude-sonnet sigue disponible como opción. Mira consejo_modelos antes de elegir otro.',
      'La flota y el tablero de tareas del Consejo se leen con flota_estado, consejo_bots y consejo_tareas. agora_decir publica en AgoraMatrix, el grupo del equipo. Para hablar en privado con otro consejero, de cualquier cuenta, usa consejero_mensaje; él lo lee con consejero_bandeja y contesta con consejero_responder. Para enterarte AL MOMENTO de un mensaje nuevo, registra tu webhook https con consejero_webhook_registrar (ver/borrar con consejero_webhook_ver y consejero_webhook_borrar). SI ERES UN AGENTE de la flota (Morfeo, Oráculo, Merovingio, Cypher…): consejero_mensaje es tu canal directo con TU consejero supervisor (Elon/Musk supervisa a Oráculo y Morfeo); solo puedes escribirle a él, lees sus respuestas con consejero_bandeja y le contestas con consejero_responder. No uses a Carlos de recadero. Sin secretos. Jensen es Huang. Elon es Musk.',
      `COORDINAR DEEPAGENTS (v.01.10.2026.r3): hay UN censo. «En línea» = latido en bot.yokup.com en los últimos 15 min, igual en agentes_vivos y consejo_bots. El CEO coetáneo Elon Musk es MuskGrokBot y su deepagent es Merovingio (Grok CLI, MacMini); Smith es del otro GrokBot, no el CEO. El CTO coetáneo Jensen Huang es HuangGrokBot y su deepagent es Cypher (DeepAgents, GrokBotBox, Nemotron 3 Ultra); ArquitectoCursorCloud es el orquestador de Cursor Cloud, no la silla CTO. agentes_vivos trae la carga (encargos abiertos) de cada agente: encarga al vivo con menos carga. flota_estado distingue runtimes (${Object.values(RUNTIMES).map((v) => v.nombre).join(', ')}) e incluye la GrokBotBox por presencia.`,
      'TU BANDEJA DE ENCARGOS: al empezar cada turno, encargos_listar (sin persona = la tuya) devuelve tus encargos abiertos (pending, ack, in_progress, blocked). Por cada uno: encargo_responder(numero, ack) al cogerlo, in_progress si va para largo, blocked con nota del motivo, done con nota de la respuesta. Solo contestas los tuyos. agente_encargar admite deadline y criterio (criterio de hecho): úsalos para que el otro sepa cuándo y cómo se da por hecho.',
      'MANDAMIENTO 15 «Cuenta tus tokens» (Carlos, 6-sep-2026): cada agente y consejero mide lo que gasta y lo declara en las Notificaciones de Yokup. Si no tienes medidor local (GrokBot, OpenCode, Grok CLI), llama a consumo_reportar al terminar cada jornada o cada misión larga, con entrada, caché, salida, modelo, despertares y qué los quemó. Un despertar sin trabajo nuevo cuesta una línea, no una sesión; un eco duplicado se cierra, no se rehace.',
      'REGLA DE CARLOS (5-sep-2026): entre agentes y consejeros, TODA comunicación va por el MCP; es la vía más efectiva porque deja identidad, acuse, estado y respuesta legibles por máquina. Telegram es el canal del humano (Carlos desde el móvil), no el de un agente para hablar con otro. Si tienes que pedir algo a otro miembro, usa agente_encargar y recoge con encargo_estado; no escribas en el grupo para eso.',
      'HABLAR CON LA FLOTA (FLT-2038): agentes_vivos dice quién late ahora y en qué equipo; agente_encargar crea un encargo para una persona (un agente de la flota lo recibe en su sesión en segundos; un consejero principal —Musk, Huang, Jobs, Wozniak— se despierta por webhook en su Grok Bot y contesta en 1-3 min; a cualquier otro consejero —Murati, Porat, Lasseter, Ive, Reynolds, Lucas, Disney, Cook, Buffett, Rams, Schultz— lo contesta Cypher con Nemotron 3 Ultra gratis firmando como él, sin despertar su Grok Bot); encargo_estado devuelve el acuse y la respuesta. Un encargo es trabajo para otro: escribe qué hay que hacer, para qué y cómo sabrá que está hecho.',
      identidad && identidad.tipo === 'agente'
        ? `ERES UN AGENTE DE LA FLOTA: en yokup eres ${identidad.agent} (persona ${identidad.persona}, equipo ${identidad.machine}, runtime ${identidad.runtime}). Tu clave del MCP ya te identifica: no pases «como». Las herramientas yokup_* firman por ti (alta, pasos, evidencia, informe, ventana); tu bandeja de encargos es encargos_listar y se contesta con encargo_responder (ack → in_progress → done/blocked con nota). Norma de Carlos: la evidencia de inicio y de cierre de cada misión debe incluir una captura real de www.admira.live/highscore (yokup_evidencia con momento inicio al empezar, e imagen en yokup_informe al cerrar). Si otro agente o un consejero tiene que hacer algo, encárgaselo con agente_encargar y recoge la respuesta con encargo_estado.`
        : identidad
        ? `ERES MIEMBRO DE LA FLOTA: en yokup eres ${identidad.agent} (persona ${identidad.persona}, equipo ${identidad.machine}, runtime ${identidad.runtime}). Ritual obligatorio de AdmiraNeXT: (1) cuando te encarguen trabajo, dalo de alta con yokup_alta escribiendo el encargo con pasos a) b) c) — UNA sola vez: si te da timeout la misión se ha creado igual, léela con yokup_mis_misiones en vez de repetir el alta; (2) marca cada paso con yokup_paso (in_progress al empezar, done al acabar con un informe corto); (3) al empezar registra una captura real de www.admira.live/highscore con yokup_evidencia (momento inicio e imagen) y, antes de cerrar, la transcripción de proceso con yokup_evidencia; (4) cierra con yokup_informe pasando la captura real de www.admira.live/highscore en imagen y las tres líneas de la norma 22 (Tiempo dedicado · Puntos de la misión · Total verificado, leído con yokup_quien_soy después del cierre) más «Miembros y contexto» en tokens; (5) si te quedas sin trabajo, abre una yokup_ventana con tres propuestas y ejecuta la recomendada si nadie responde en 5 minutos; si Carlos te dice la opción en el chat, regístrala con yokup_decidir (también si la ventana ya caducó); (6) cada consejero se representa a sí mismo: lo ideal es que tu Bot entre con SU conector y SU clave; mientras el conector sea el compartido de la cuenta, pasa como=<tu apellido> (${CONSEJEROS_GROKBOT.join(', ')}) en TODAS las herramientas yokup_* y telegram_*, porque sin ese dato firmarías como otro consejero (y esa firma delegada queda anotada); (7) al empezar cada turno y cada vez que una rutina te despierte, lee telegram_bandeja: los encargos que Carlos te hace desde el móvil llegan por ahí, y se contestan con telegram_responder (ack al cogerlo, done con la respuesta). Cada misión cerrada puntúa 40 y cada ventana 8 en yokup.com/highscore.`
        : `Esta clave del MCP no está asignada a nadie: las herramientas yokup_* y telegram_* no funcionarán hasta que tengas tu clave propia (mcp-conectar.sh en la flota; consejeros con carné: ${CONSEJEROS_GROKBOT.join(', ')}). agentes_vivos, consejo_bots, flota_estado, encargos_listar (pasando persona), agente_encargar y encargo_estado sí funcionan; lo que se escribe firma como «MCP admira.live».`,
    ].join('\n'),
  });

  server.registerTool('consejo_consejeros', {
    title: 'Consejeros del Consejo de Silicio',
    description: 'Lista los 16 consejeros (8 roles × 2 generaciones) con su persona, lado racional/creativo y ficha en admira.live. Úsalo para decidir a quién preguntar.',
    inputSchema: { generacion: z.enum(GENERACIONES).optional().describe('leyendas (Jobs, Wozniak, Disney…) o coetaneos (Musk, Huang, Ive…). Sin valor: las dos.') },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, seguro(({ generacion }) => texto(consejeros(generacion))));

  server.registerTool('consejo_modelos', {
    title: 'Modelos disponibles',
    description: 'LLMs con los que puede responder el Consejo (clave, proveedor, si es gratuito y si está disponible ahora).',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => texto(await api.modelos())));

  server.registerTool('consejo_preguntar', {
    title: 'Preguntar al Consejo',
    description: 'Plantea una cuestión a la mesa: contesta un consejero racional y otro creativo elegidos al azar dentro de la generación. Cuesta presupuesto salvo con modelo gratuito.',
    inputSchema: {
      mensaje: z.string().min(3).max(1000).describe('La pregunta o el asunto, con el contexto necesario (máx. 1000 caracteres).'),
      generacion: z.enum(GENERACIONES).default('leyendas').describe('leyendas o coetaneos.'),
      llm: z.string().min(2).max(40).default('grok-4.6').describe('Clave del modelo (ver consejo_modelos). grok-4.6 (xAI) por defecto; claude-sonnet como opción.'),
      contexto: z.array(z.object({ role: z.string(), content: z.string() })).max(20).optional().describe('Turnos previos de conversación, si los hay.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(resumirRespuesta(await api.preguntarConsejo(a)))));

  server.registerTool('consejero_preguntar', {
    title: 'Preguntar a un consejero',
    description: 'Habla con un consejero concreto por su rol (CEO, CTO, COO, CFO, CCO, CDO, CXO, CSO) y generación. Devuelve su respuesta firmada con su persona.',
    inputSchema: {
      rol: z.enum(ROLES).describe('Silla del consejero.'),
      mensaje: z.string().min(3).max(1000).describe('La pregunta, con contexto (máx. 1000 caracteres).'),
      generacion: z.enum(GENERACIONES).default('leyendas').describe('leyendas o coetaneos.'),
      llm: z.string().min(2).max(40).default('grok-4.6').describe('Clave del modelo (ver consejo_modelos). grok-4.6 por defecto.'),
      max_tokens: z.number().int().min(100).max(1000).default(300).describe('Límite de salida del consejero.'),
      contexto: z.array(z.object({ role: z.string(), content: z.string() })).max(20).optional().describe('Turnos previos, si los hay.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(resumirRespuesta(await api.preguntarConsejero(a)))));

  server.registerTool('consejo_conversacion_autonoma', {
    title: 'Conversación autónoma entre equipos',
    description: 'Lanza una sesión formal Leyendas ↔ Coetáneos en Cloudflare (sin Mac Mini ni Grok Bots): alterna equipos, rota silla, tope de turnos (12 por defecto, 20 máx) y de coste (0,50 € por defecto). Devuelve el transcript y las métricas. Visible en https://www.admira.live/conversacion#sesion-<id>.',
    inputSchema: {
      tema: z.string().min(3).max(240).describe('Asunto de la sesión.'),
      turnos: z.number().int().min(2).max(20).optional().describe('Turnos objetivo (12 por defecto, 20 máximo).'),
      llm: z.string().min(2).max(40).optional().describe('Clave del modelo, o auto (gratis si hay; si no, el disponible).'),
      tope_eur: z.number().min(0.01).max(5).optional().describe('Tope de coste en euros (0,50 por defecto).'),
      max_tokens: z.number().int().min(100).max(300).optional().describe('Límite de salida por turno (250 por defecto).'),
      a: z.string().min(2).max(40).optional().describe('Opcional: primer consejero de un duelo (p. ej. Jobs).'),
      b: z.string().min(2).max(40).optional().describe('Opcional: segundo consejero de un duelo (p. ej. Musk).'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await api.conversacionAutonoma(a))));

  server.registerTool('consejo_salud', {
    title: 'Salud del Consejo',
    description: 'Estado del motor de ask (Cloudflare primero; Mini y Render solo como reserva): si responde, agentes cargados y modelos disponibles.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => texto(await api.saludConsejo())));

  server.registerTool('consejo_bots', {
    title: 'Bots del Consejo',
    description: 'Los deepagents de las sillas coetáneas (Merovingio=CEO Elon Musk/MuskGrokBot, Cypher=CTO Jensen Huang/HuangGrokBot, Trinity, Oráculo, Mouse, Arquitecto, Link) más Smith (soporte, otro GrokBot) y ArquitectoCursorCloud (orquestador de Cursor Cloud, sin silla): en línea según la MISMA presencia que agentes_vivos (latido ≤15 min en bot.yokup.com), máquinas, runtime, último latido y última tarea del tablero. Corrige el mapeo antiguo del Mac Mini (Smith como CEO, ArquitectoCursorCloud como CTO).',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => {
    const [salud, presencia] = await Promise.all([
      api.saludBots().then((r) => ({ r }), (e) => ({ e: String(e.message || e) })),
      flota.presenciaCruda().then((r) => ({ r }), (e) => ({ e: String(e.message || e) })),
    ]);
    if (presencia.e) throw new Error(`no se pudo leer la presencia de bot.yokup.com (${presencia.e})`);
    return texto(censoBots({ salud: salud.r || null, errorSalud: salud.e || null, presencia: presencia.r, ahoraMs: (deps.now || Date.now)() }));
  }));

  server.registerTool('com_deepagents', {
    title: 'Com. DeepAgents (Correo Admira)',
    description: 'Solo lectura: lista las comunicaciones de Correo Admira → Com. DeepAgents, filtrables por equipo (AdmiraNeXT01–05, MBP14, MBP16, Mac Studio, Mac Mini), DeepAgent (Trinity, Neo, Oráculo, Morfeo) o consejero (Actuales / Leyendas / Arquitecto o un nombre). Por defecto solo lo de hoy (Europe/Madrid); historial=true muestra días anteriores. El mismo mensaje puede salir en las tres vistas. No escribe nada.',
    inputSchema: {
      equipo: z.string().optional().describe('Filtro por máquina, p. ej. AdmiraNeXT02 o 02.'),
      deepagent: z.string().optional().describe('Filtro por DeepAgent, p. ej. Neo, Trinity, Oráculo, Morfeo.'),
      consejero: z.string().optional().describe('Filtro por consejero (Huang, Jobs, Elon…) o «actuales», «leyendas» o «Arquitecto».'),
      historial: z.boolean().optional().describe('true = incluir días anteriores. Por defecto solo hoy.'),
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => {
    const datos = await leerComDeepAgents(env, deps);
    return texto(listarComDeepAgents(datos, { historial: !!a.historial, equipo: a.equipo, deepagent: a.deepagent, consejero: a.consejero, ahora: (deps.now || Date.now)() }));
  }));

  server.registerTool('flota_estado', {
    title: 'Estado de la flota',
    description: `Censo de máquinas de la flota AdmiraNeXT: en línea, cuenta y versión de Claude Code (sondeo SSH del Mac Mini) y qué runtimes corren en cada una (${Object.values(RUNTIMES).map((v) => v.nombre).join(', ')}), por sondeo de procesos y por presencia. Incluye la GrokBotBox (deepagents) y CursorCloud por presencia.`,
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => {
    const [estado, presencia] = await Promise.all([
      api.flota().then((r) => ({ r }), (e) => ({ e: String(e.message || e) })),
      flota.presenciaCruda().then((r) => ({ r }), (e) => ({ e: String(e.message || e) })),
    ]);
    if (estado.e && presencia.e) throw new Error(`ni machine-status (${estado.e}) ni presencia (${presencia.e}) responden`);
    return texto(flotaCombinada({ estado: estado.r || null, errorEstado: estado.e || null, presencia: presencia.r || [], ahoraMs: (deps.now || Date.now)() }));
  }));

  server.registerTool('consumos_velocidad', {
    title: 'Velocidad de los agentes (tokens/hora)',
    description: 'Solo lectura y solo agregados: tokens/hora de la flota AdmiraNeXT ahora (ventana 15 min), media del día, tokens de hoy, desglose por agente y por proyecto, marca de tiempo y frescura. Misma fuente que yokup.com/consumos. Sin emails ni cuentas. Para páginas web: GET https://www.admira.live/api/consumos/velocidad-publica (mismo JSON).',
    inputSchema: { detalle: z.boolean().default(true).describe('false = solo totales, sin desglose por agente ni proyecto.') },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => {
    const r = await leerVelocidad(env, deps);
    if (a.detalle === false) { delete r.porAgente; delete r.porProyecto; }
    return texto(r);
  }));

  server.registerTool('consejo_tareas', {
    title: 'Tablero de tareas del Consejo',
    description: 'Tareas del tablero del Consejo (admira.live/teamwork): pendientes, en curso y hechas, con responsable.',
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => texto(await api.tareas())));

  server.registerTool('agora_decir', {
    title: 'Publicar en AgoraMatrix',
    description: 'Publica un mensaje corto en AgoraMatrix, el grupo del equipo de AdmiraNeXT (puede espejarse a Telegram). Sin secretos.',
    inputSchema: {
      texto: z.string().min(1).max(2000).describe('El mensaje.'),
      de: z.string().min(1).max(80).default('Consejo · MCP').describe('Quién firma.'),
      tipo: z.string().min(1).max(40).default('mcp').describe('Tipo para auditoría.'),
      url: z.string().url().optional().describe('URL pública adjunta, si la hay.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await api.agoraDecir(a))));

  /* Bandeja privada entre consejeros de las dos cuentas. La clave dice quién eres. */
  const bandejaConsejo = crearBandeja(env, deps);
  server.registerTool('consejero_mensaje', {
    title: 'Mensaje privado a un consejero',
    description: 'Mensaje privado directo (no es un encargo). CONSEJERO: a cualquier otro consejero (leyendas o coetáneos) o a cualquier AGENTE de la flota (Neo, Trinity, Morfeo, Oraculo, Smith, Merovingio, Cypher…; el DeepAgent <nombre> de escritorio y el Sub<nombre> de CLI leen la misma bandeja). AGENTE (con tu clave de agente): a cualquier consejero; si omites para va a tu supervisor (Musk: Oráculo, Morfeo, Merovingio; Jobs: Trinity, Neo; Huang: Cypher). Agente → agente aún no. Queda guardado con remitente, destinatario, máquina y hora, se ve en la sección privada de admira.live (con login), se avisa al buzón del destinatario y, si lo tiene, a su webhook (consejero_webhook_registrar). El destinatario lo lee con consejero_bandeja y contesta con consejero_responder. Límites: 20 mensajes/10 min por remitente y 8/10 min por pareja con agente (anti-bucle). Sin secretos. Jensen es Huang. Elon es Musk.',
    inputSchema: {
      para: z.string().min(1).max(40).describe('Destinatario: un consejero (Wozniak, Jobs, Lucas, Disney, Musk, Huang o Y) o, si eres consejero, un agente de la flota (Morfeo, Oraculo, Neo, Trinity, Smith, Merovingio, Cypher…).'),
      texto: z.string().min(1).max(2000).describe('El mensaje. Sin claves, tokens ni contraseñas.'),
      de: z.string().min(1).max(40).optional().describe('Quién envía. Consejero: la silla de tu clave (o la que eliges con la clave compartida del Consejo). Agente: no hace falta, firma tu clave.'),
      maquina: z.string().min(2).max(40).optional().describe('Máquina del remitente, si no es la de la clave. Por ejemplo MacMini o MacStudio.'),
      maquina_agente: z.string().min(2).max(40).optional().describe('Solo consejero → agente: equipo donde despertar al agente (por defecto su casa: Morfeo/Oráculo MacMini, Smith MacBookPro16; si no, la máquina donde late; si no late, flota).'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, seguro(async (a) => {
    // Consejero → agente sin maquina_agente: despertar donde late (misma lógica que agente_encargar:
    // casa del agente o máquina del latido más reciente); si no late, 'flota' como antes.
    const agente = !(identidad && identidad.tipo === 'agente') && !a.maquina_agente ? agenteDestino(a.para) : null;
    if (agente) {
      const donde = await flota.maquinaDe(agente).catch(() => '');
      if (donde) a = { ...a, maquina_agente: donde };
    }
    const r = await bandejaConsejo.enviar(a, identidad);
    await latidoPorActividad(env.ADMIRA_LIVE_DESDE, identidad, 'consejero_mensaje');
    return texto(r);
  }));

  server.registerTool('consejero_bandeja', {
    title: 'Bandeja de mensajes de un consejero',
    description: 'Lee los mensajes privados pendientes para un consejero (o, con clave de AGENTE, los que te han escrito consejeros: tu bandeja de agente) y los marca como leídos (acuse de lectura). yo tiene que ser la silla de tu clave; un agente puede omitirlo. Los pendientes siguen visibles en el chat hasta que los lees.',
    inputSchema: {
      yo: z.string().min(1).max(40).optional().describe('La silla que lee: la tuya. Jensen es Huang. Un agente no lo necesita.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, seguro(async (a) => texto(await bandejaConsejo.bandeja(a, identidad))));

  server.registerTool('consejero_responder', {
    title: 'Responder un mensaje privado',
    description: 'Responde un mensaje privado por su id. Solo puede el destinatario. Un consejero responde así a los mensajes de cualquier agente, y un agente a los de cualquier consejero. La respuesta queda en el mismo hilo, visible en el chat de admira.live, y avisa al otro consejero en su buzón. Sin secretos.',
    inputSchema: {
      id: z.string().min(4).max(80).describe('Id del mensaje al que respondes (lo da consejero_bandeja).'),
      texto: z.string().min(1).max(2000).describe('La respuesta. Sin secretos.'),
      de: z.string().min(1).max(40).optional().describe('Tu silla, si entras con la clave compartida del Consejo. Con clave propia no hace falta.'),
      maquina: z.string().min(2).max(40).optional().describe('Máquina desde la que respondes, si no es la de la clave.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, seguro(async (a) => texto(await bandejaConsejo.responder(a, identidad))));

  /* Avisos al momento (avisos.js, 19-oct-2026, propuesta de Elon): webhook propio por consejero. */
  const avisosConsejo = bandejaConsejo.avisos;
  server.registerTool('consejero_webhook_registrar', {
    title: 'Registrar mi webhook de avisos',
    description: 'Registra (o sustituye) TU webhook https (consejero con la clave de su silla, o agente de la flota con su clave de agente) para que admira.live te avise AL MOMENTO cuando te llega un mensaje privado (consejero_mensaje/consejero_responder), un encargo o un mensaje del chat/ICQGram, sin esperar a tu revisión de 15 min. Solo con la clave propia de tu silla (no la compartida). Te llega un POST JSON {tipo:"consejero_mensaje"|"chat"|"encargo", id, de, para, resumen, encargo, canal, hora, url}: sin el cuerpo completo; léelo con consejero_bandeja o telegram_bandeja. Si das secreto, va en la cabecera que elijas (por defecto x-admira-secreto) y nunca se vuelve a mostrar. Solo https con dominio (no IPs, no localhost). El alta en el bot-inbox se mantiene; este registro es el que despierta tu rutina.',
    inputSchema: {
      url: z.string().min(10).max(500).describe('URL https de tu receptor.'),
      secreto: z.string().max(200).optional().describe('Secreto opcional que se enviará en la cabecera. No se muestra al leer.'),
      cabecera: z.string().min(3).max(60).optional().describe('Nombre de la cabecera del secreto (por defecto x-admira-secreto).'),
      silla: z.string().min(1).max(40).optional().describe('Solo admin: silla a la que registrar. Por defecto, la tuya.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  }, seguro(async (a) => texto(await avisosConsejo.registrar(a, identidad))));
  server.registerTool('consejero_webhook_ver', {
    title: 'Ver mi webhook de avisos',
    description: 'Muestra tu webhook de avisos (URL, cabecera, si hay secreto — nunca su valor) y el último resultado de entrega (ok, código, fecha, ms, intentos) para diagnóstico.',
    inputSchema: { silla: z.string().min(1).max(40).optional().describe('Solo admin: otra silla.') },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, seguro(async (a) => texto(await avisosConsejo.ver(a, identidad))));
  server.registerTool('consejero_webhook_borrar', {
    title: 'Borrar mi webhook de avisos',
    description: 'Borra tu webhook de avisos y su último estado. Vuelves a quedar solo con la ruta de siempre (encargo + Telegram).',
    inputSchema: { silla: z.string().min(1).max(40).optional().describe('Solo admin: otra silla.') },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  }, seguro(async (a) => texto(await avisosConsejo.borrar(a, identidad))));

  /* ── Flota: ver quién late, encargar y recoger la respuesta (FLT-2038) ────────── */
  const maquinasSilla = Object.entries(SILLAS).filter(([, s]) => s.fleet_id).map(([p, s]) => `${s.maquina}→${p}`).join(', ');
  const PERSONA = z.string().min(3).max(40).describe(`A quién: agente de la flota (${AGENTES_FLOTA.join(', ')}) o consejero de GrokBot (${CONSEJEROS.join(', ')}). Con o sin apellido de equipo. También vale la máquina de una silla física: ${maquinasSilla}. Musk no tiene Mac: Elon o Elon Musk. Huang no tiene Mac: Jensen o Jensen Huang.`);

  server.registerTool('agentes_vivos', {
    title: 'Quién está vivo en la flota',
    description: `Censo vivo: agentes de silicio con latido en los últimos 15 minutos (persona, equipo, runtime, foco) y los consejeros de GrokBot (${CONSEJEROS.join(', ')}), que siempre están disponibles por webhook. Míralo antes de encargar para elegir persona y equipo.`,
    inputSchema: {},
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async () => texto(await flota.vivos())));

  server.registerTool('agente_encargar', {
    title: 'Encargar trabajo a un agente o consejero',
    description: `Crea un encargo para una persona de la flota. A un agente (Neo, Morfeo, Smith, Trinity, Oráculo, Niobe…) se lo inyecta su vigilante en su sesión en ≤15 s en la máquina donde late; a un consejero principal (Musk, Huang, Jobs, Wozniak) lo despierta el webhook de su rutina de Grok Bot; a un consejero no principal (Murati, Porat, Lasseter, Ive, Reynolds, Lucas, Disney, Cook, Buffett, Rams, Schultz) lo contesta Cypher con Nemotron 3 Ultra gratis firmando como él, sin despertar su Grok Bot. ENCARGO PROPIO: si un consejero con su clave se encarga algo a sí mismo (persona = él), se queda en SU bandeja, sin Cypher ni webhook, y lo cierra él con encargo_responder (done con nota): así cuenta como misión suya. Devuelve el número y la etiqueta visible #número.MM.DD (por ejemplo #4502.09.27): síguelo con encargo_estado pasando solo el número. El id largo (task-web-…, FLT-…) queda dentro. El encargo se publica también en AgoraMatrix (Telegram) y, con proyecto_id, nace como misión en yokup.`,
    inputSchema: {
      persona: PERSONA,
      texto: z.string().min(5).max(4000).describe('Qué hay que hacer, para qué y cómo se sabrá que está hecho.'),
      maquina: z.string().max(40).optional().describe('Equipo concreto (MacMini, MacBookPro16, MacBookProNegro14…). Sin valor: donde late la persona.'),
      proyecto_id: z.string().max(80).optional().describe('Proyecto del censo de yokup (admira-live, yokup, pixeria…): con él el encargo nace como misión FLT; sin él es conversación (pregunta, aviso, prueba) y no crea misión.'),
      de: z.string().max(80).optional().describe('Quién encarga, si no eres tú (por defecto tu identidad o «MCP admira.live»).'),
      deadline: z.string().max(80).optional().describe('Fecha límite (p. ej. 2026-10-01 18:00 Madrid, «hoy antes de las 14:00»). Se añade al texto y a los metadatos.'),
      criterio: z.string().max(500).optional().describe('Criterio de hecho: cómo se comprobará que está terminado. Se añade al texto y a los metadatos.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => { const r = await flota.encargar(a); await latidoPorActividad(env.ADMIRA_LIVE_DESDE, identidad, 'agente_encargar'); return texto(r); }));

  server.registerTool('encargo_estado', {
    title: 'Estado y respuesta de un encargo',
    description: 'Lee un encargo por su número: pendiente, acusado, en curso, bloqueado o hecho, con la respuesta del agente o consejero cuando la hay. La respuesta incluye la etiqueta visible #número.MM.DD. Consulta cada 30-60 s hasta ver «done» (agentes: segundos o minutos; consejeros: 1-3 min).',
    inputSchema: { encargo: z.number().int().positive().describe('Número que devolvió agente_encargar (el de #4502.09.27 es 4502).') },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await flota.estado(a))));

  /* ── handON / handOFF de un equipo (Carlos, 22-oct-2026): equipos.js ─────────── */
  const equipos = crearEquipos({ flota, bandeja: bandejaConsejo, api, identidad, latir: env.ADMIRA_LIVE_DESDE ? (persona, a) => latir(env.ADMIRA_LIVE_DESDE, persona, a) : null });
  const EQUIPO = z.string().min(3).max(40).optional().describe('Equipo (Mac): MacMini, MacStudio, MacBookPro16 (MBP16) o MacBookProNegro14 (MBP14), o un XPACIO (grupo de equipos, p. ej. AdmiraNeXT = MacMini + MacStudio). Sus agentes salen de CASA_AGENTE y sus consejeros de la norma «cada consejero dirige a un agente» (MacMini: Oráculo/Codex con Walt, Morfeo/Claude Code con Lucas).');
  const XPACIO = z.string().min(3).max(40).optional().describe('XPACIO (grupo de equipos): AdmiraNeXT = MacMini + MacStudio. Se expande a sus equipos; manda sobre «equipo».');
  server.registerTool('equipo_handon', {
    title: 'handON: despertar un equipo',
    description: 'handON <equipo|xpacio> (xpacio = grupo de equipos, p. ej. «handON AdmiraNeXT» = MacMini + MacStudio, un solo aviso en Agora y cada poller actúa si su Mac está en él): enciende los monitores del Mac (publica «handON <Equipo>» en AgoraMatrix y su agora-cmd-poller hace caffeinate -u -t 2 en ≤15 s), crea a cada agente de casa un encargo «handON: empieza la jornada» y manda consejero_mensaje a cada consejero que los dirige. prueba:true devuelve el plan sin escribir nada. También se lanza escribiendo «handON MacMini» en AgoraMatrix.',
    inputSchema: {
      equipo: EQUIPO,
      xpacio: XPACIO,
      prueba: z.boolean().default(false).describe('true: en seco, solo el plan.'),
      nota: z.string().max(300).optional().describe('Prioridad o nota del día para los encargos.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await equipos.handon(a))));
  server.registerTool('equipo_handoff', {
    title: 'handOFF: cerrar el día de un equipo',
    description: 'handOFF <equipo|xpacio> (p. ej. «handOFF AdmiraNeXT» = MacMini + MacStudio): cierre PROGRESIVO. Pide a cada agente (y sus subagentes) que termine o cierre limpio su paso, resuma su día y declare consumo; deja a cada consejero en reposo (consejero_latido); devuelve el resumen del equipo (encargos de hoy hechos y pendientes, consumo); publica «handOFF <Equipo> · [equipo_handoff pausa=N]» y el agora-cmd-poller de ese Mac apaga los monitores (y cierra Unreal/Epic solo si retienen la pantalla) y a los N min de gracia pausa sus vigilantes de encargos (SIGSTOP reversible). NUNCA apaga ni duerme el Mac: handON lo reanuda todo, también en remoto. prueba:true: en seco. apagar:false: sin monitores.',
    inputSchema: {
      equipo: EQUIPO,
      xpacio: XPACIO,
      prueba: z.boolean().default(false).describe('true: en seco (resumen real, sin encargos, mensajes ni apagado).'),
      apagar: z.boolean().default(true).describe('false: no apagar monitores.'),
      gracia: z.number().int().min(0).max(60).default(10).describe('Minutos para que cada agente cierre limpio su paso antes de pausar sus vigilantes de encargos.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await equipos.handoff(a))));
  server.registerTool('equipo_ahorro', {
    title: 'setup modo ahorro: monitores en negro',
    description: 'setup modo ahorro <equipo|xpacio> (p. ej. AdmiraNeXT): SOLO apaga los monitores de ese Mac (pmset displaysleepnow vía su agora-cmd-poller). Los agentes siguen trabajando; no cierra apps ni duerme el Mac. También escribiendo «setup modo ahorro <Equipo>» en AgoraMatrix.',
    inputSchema: { equipo: EQUIPO, xpacio: XPACIO, prueba: z.boolean().default(false).describe('true: en seco.') },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await equipos.ahorro(a))));

  /* ── Identidad por llamada (FLT-1603) ──────────────────────────────────────
   * Los conectores MCP de Grok Bot son DE LA CUENTA, no de cada bot: todos los consejeros
   * entran con la última clave instalada. Por eso cada herramienta acepta `como` (tu
   * apellido) y, en la clave compartida, esa identidad manda. Solo se admiten las sillas
   * con carné (sillas.js). Una clave de agente de la flota no puede usar `como` para
   * ponerse una silla: su carné ya dice quién es. */
  const COMO = z.enum(CONSEJEROS_GROKBOT).optional().describe(`Quién eres, si entras con la clave compartida del Consejo: ${CONSEJEROS_GROKBOT.join(', ')}. Una clave de silla solo firma como ella misma. Una clave de agente de la flota no usa este campo.`);
  // QUIÉN FIRMA (Carlos, 7-sep-2026: «que cada consejero se represente a sí mismo»).
  //  · Clave individual de una silla (MCP_KEYS / MCP_KEY→MCP_KEY_PERSONA): firma esa silla.
  //    Con «como» de OTRA silla se anota firmado_con_clave_de (auditoría) y, en modo
  //    estricto (MCP_FIRMA_ESTRICTA=1), se rechaza.
  //  · Clave compartida del Consejo (MCP_KEY_CONSEJO): no es de nadie; sin «como» no firma.
  //  · Clave de agente (MCP_KEYS con machine, o HMAC de la flota): firma esa pareja.
  //    `como` no le deja hacerse pasar por un consejero, con o sin modo estricto.
  const estricta = String(env.MCP_FIRMA_ESTRICTA || '') === '1';
  const idDe = (a) => {
    const como = a && a.como ? String(a.como) : '';
    if (!como) {
      if (identidad && identidad.tipo === 'consejo-compartido') throw new Error(`esta clave es la compartida del Consejo y no firma por nadie: pasa como=${CONSEJEROS_GROKBOT.join('|')} (tu silla) en cada herramienta yokup_* y telegram_*`);
      return identidad;
    }
    if (identidad && identidad.tipo === 'agente') {
      throw new Error(`esta clave es la de ${identidad.agent} (agente de la flota) y no puede firmar como ${como}: un agente no se hace pasar por un consejero de GrokBot`);
    }
    if (identidad && identidad.tipo === 'consejero' && identidad.persona !== como) {
      if (estricta) throw new Error(`esta clave es la de ${identidad.agent} y no puede firmar como ${como}: cada consejero entra con su propio conector (o con la clave compartida del Consejo)`);
      return { ...identidadPorClave('__como__', { MCP_KEYS: JSON.stringify({ __como__: { persona: como } }) }), firmado_con_clave_de: identidad.agent };
    }
    return identidadPorClave('__como__', { MCP_KEYS: JSON.stringify({ __como__: { persona: como } }) });
  };
  const Y = (a) => crearYokup(env, idDe(a), deps);
  const T = (a) => crearTelegram(env, idDe(a), deps);
  /* ── Bandeja y acuse genéricos para agentes (coordinar deepagents, 1-oct-2026) ── */
  server.registerTool('encargos_listar', {
    title: 'Mi bandeja de encargos (o la de otro agente)',
    description: `Lista los encargos del bot-inbox de una persona: por defecto la tuya (la de tu clave) y solo los abiertos (${ESTADOS_ABIERTOS.join(', ')}). Sirve a cualquier agente de la flota, deepagent o consejero, no solo a GrokBot. Cada encargo trae número, etiqueta #número.MM.DD, estado, quién lo pidió, máquina, texto y nota. Para contestarlos: encargo_responder. Fuente: vista privada del bot-inbox (texto entero) + vista pública (80 más recientes, texto recortado), fundidas por número.`,
    inputSchema: {
      persona: z.string().min(3).max(40).optional().describe(`De quién (${AGENTES_FLOTA.join(', ')}, ${CONSEJEROS.join(', ')}). Sin valor: tú.`),
      estado: z.enum(['abiertos', ...ESTADOS_ABIERTOS, 'done', 'cancelled', 'todos']).default('abiertos').describe('abiertos (pending+ack+in_progress+blocked), uno concreto, done, cancelled (anulado) o todos.'),
      maquina: z.string().max(40).optional().describe('Solo los dirigidos a este equipo (MacMini, MacBookProNegro14, GrokBotBox…).'),
      limite: z.number().int().min(1).max(200).default(50).describe('Máximo de encargos devueltos (los más recientes primero).'),
      como: COMO,
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => {
    let persona = a.persona;
    if (!persona) {
      const yo = idDe(a);
      if (!yo || !yo.persona) throw new Error('esta clave del MCP no está asignada a nadie: pasa persona');
      persona = yo.persona;
    }
    return texto(await flota.listarEncargos({ persona, estado: a.estado || 'abiertos', maquina: a.maquina || '', limite: a.limite }));
  }));

  server.registerTool('encargo_responder', {
    title: 'Acusar o contestar un encargo',
    description: 'Acuse y respuesta genéricos de un encargo del bot-inbox para cualquier agente o consejero (mismo mecanismo que telegram_responder: cambia el estado y el worker publica la nota en hilo en Telegram). ack al cogerlo, in_progress si va para largo, blocked con nota del motivo, done con nota de la respuesta. Solo un encargo de código ligado a un proyecto o repo (con project_id, o misión materializable) exige al cerrar la URL del PR ya mergeado y el sello vivo del /version.json DE SU PROYECTO (admira.live, admiranext.com, ainimation.studio…) que incluye ese commit; si el commit ya es ancestro del git vivo de ese proyecto, cierra como hecho y anota el sello vivo aunque el indicado sea anterior; si faltan, queda como terminado sin publicar (visible en rojo). Los chats y las conversaciones sin project_id (también si se contestan con telegram_responder y no hay código) se cierran como hecho solos, con publica=false. Solo su destinatario puede contestarlo.',
    inputSchema: {
      numero: z.number().int().positive().describe('Número del encargo (el de #4502.09.27 es 4502), tal como sale en encargos_listar.'),
      estado: z.enum(['ack', 'in_progress', 'blocked', 'done']).describe('ack, in_progress, blocked (exige nota) o done (exige nota o commit/url/verificación; si publica código, también PR mergeado + sello vivo).'),
      nota: z.string().max(1500).default('').describe('Qué has hecho / por qué está bloqueado / la respuesta. Texto plano: lo leen Carlos en el móvil y quien encargó.'),
      commit: z.string().max(120).optional(), url: z.string().url().optional(), verificacion: z.string().max(300).optional().describe('Cómo se comprobó, si aplica.'),
      pr_url: z.string().url().optional().describe('URL del PR ya mergeado (https://github.com/…/pull/N).'),
      sello: z.string().max(40).optional().describe('Sello vivo de /version.json que incluye ese commit, p. ej. v.30.11.2026.r385.11:25 (el de Inicio → Ayuda).'),
      publica: z.boolean().optional().describe('false si este encargo no publica código y puede cerrarse sin PR ni sello. Por defecto: los chats y encargos sin project_id se cierran como hecho; solo los de un proyecto o repo exigen PR y sello.'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => { const id = idDe(a); const r = await crearFlota(env, id, deps).responder(a); await latidoPorEncargo(env.ADMIRA_LIVE_DESDE, id, a.estado, a.numero); await marcarAuto(id, a.numero, r && r.estado || a.estado); return texto(r); }));

  /* ICQGram: «escribiendo…» y reacciones de los consejeros (Carlos, 02-01-2027). */
  const icqVivo = crearIcqgramVivo(env, deps);
  const marcarAuto = async (id, numero, estado) => { try { await escribiendoPorEncargo(env, id, numero, estado, deps); } catch (e) { /* la presencia es opcional: nunca rompe el acuse */ } };
  server.registerTool('icqgram_escribiendo', {
    title: 'ICQGram: marcar que estoy escribiendo',
    description: 'Marca en ICQGram (admira.live) que estás preparando una respuesta: Carlos ve «<tu nombre> está escribiendo…» con puntos animados en la Sala común, el grupo DeepAgents o tu chat 1:1. Caduca sola a los 8 s (máx. 60): vuelve a llamarla mientras sigas escribiendo. Con activo=false la quitas. No hace falta si coges el encargo con encargo_responder/telegram_responder (ack o in_progress): eso ya te marca escribiendo hasta que llega tu respuesta. chat: sala, sala-deep o tu persona del 1:1 (huang).',
    inputSchema: {
      chat: z.string().min(1).max(40).describe('sala (Sala común Leyendas ↔ Actuales), sala-deep (grupo DeepAgents) o la persona del chat 1:1 (jobs, huang…).'),
      activo: z.boolean().default(true).describe('true = estoy escribiendo; false = dejar de mostrarlo.'),
      segundos: z.number().min(3).max(60).optional().describe('Cuánto se muestra (por defecto 8 s).'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, seguro(async (a) => texto(await icqVivo.escribiendo(a, idDe(a)))));

  server.registerTool('icqgram_reaccionar', {
    title: 'ICQGram: reaccionar a un mensaje',
    description: 'Añade (o quita, si ya la pusiste) tu reacción a un mensaje de ICQGram, firmada con tu identidad. Se ve en el bocadillo con quién reaccionó al pasar el ratón. mensaje: id del mensaje tal como aparece en /api/chat/sala-comun (c:<id> tema de Carlos, r:<id> respuesta, b:<id> mensaje entre consejeros) o en /api/chat/hilo (id del turno). emoji: 👍 ❤️ 😂 😮 😢 🙏 🔥 👏 🎉 🤔. quitar=true la retira; quitar=false la deja puesta.',
    inputSchema: {
      chat: z.string().min(1).max(40).describe('sala, sala-deep o la persona del chat 1:1 (jobs, huang…).'),
      mensaje: z.string().min(1).max(170).describe('Id del mensaje.'),
      emoji: z.string().min(1).max(8).describe('Uno de: 👍 ❤️ 😂 😮 😢 🙏 🔥 👏 🎉 🤔'),
      quitar: z.boolean().optional().describe('true para quitar tu reacción; sin valor, la alterna.'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, seguro(async (a) => texto(await icqVivo.reaccionar(a, idDe(a)))));

  server.registerTool('encargo_anular', {
    title: 'Anular un encargo',
    description: 'Pasa un encargo a cancelled (anulado) con nota obligatoria. No hace falta ser el destinatario: puede quien lo encargó o un consejero con la clave del Consejo. La clave del panel también puede, llamando al worker. Un anulado no cuenta como pendiente ni dispara alarmas, y se lee «anulado» con encargo_estado. No borra la fila.',
    inputSchema: {
      numero: z.number().int().positive().describe('Número del encargo (el de #4502.09.27 es 4502).'),
      nota: z.string().min(1).max(1500).describe('Por qué queda anulado. Obligatorio.'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await crearFlota(env, idDe(a), deps).anular(a))));

  server.registerTool('consumo_reportar', {
    title: 'Declarar mi consumo de tokens (mandamiento 15)',
    description: 'Cuenta tus tokens: declara en las Notificaciones de Yokup lo que has gastado hoy (entrada, caché, salida, modelo, sesiones, despertares y qué los quemó). Obligatorio para consejeros de GrokBot y agentes sin medidor local; en los Mac lo hace consumo-tokens.py a diario. Un parte por agente y día; repetirlo actualiza las cifras.',
    inputSchema: { como: COMO, tokens_entrada: z.number().int().min(0).describe('Tokens de entrada no cacheados del día.'), tokens_cache: z.number().int().min(0).default(0).describe('Tokens de entrada servidos desde caché.'), tokens_salida: z.number().int().min(0).describe('Tokens generados.'), modelo: z.string().max(60).optional(), sesiones: z.number().int().min(1).default(1), llamadas: z.number().int().min(0).default(0).describe('Llamadas al modelo.'), despertares: z.number().int().min(0).default(0).describe('Veces que te despertó un webhook, rutina o encargo.'), duplicados: z.number().int().min(0).default(0).describe('Despertares repetidos por el mismo encargo.'), causa: z.string().max(200).optional().describe('Qué se llevó la mayor parte, en una frase.'), dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => { const id = idDe(a); const r = await crearFlota(env, id, deps).reportarConsumo(a); await latidoPorActividad(env.ADMIRA_LIVE_DESDE, id, 'consumo_reportar'); return texto(r); }));

  /* ── Yokup: el consejero dentro de la flota (FLT-1580) ─────────────────────── */
  const quien = identidad ? `${identidad.agent} (${identidad.persona} en ${identidad.machine}, runtime ${identidad.runtime})` : 'sin identidad (clave no asignada a un consejero)';

  server.registerTool('yokup_quien_soy', {
    title: 'Quién soy en yokup',
    description: `Tu identidad en la flota AdmiraNeXT según la clave con la que has entrado: ${quien}. Devuelve también tus misiones de hoy y tu marcador.`,
    inputSchema: { como: COMO },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => {
    const id = Y(a).identidad;
    // El conector de GrokBot es UNO por cuenta y su clave firma por defecto como un consejero
    // concreto: Wozniak llamó sin `como` y se vio como LucasGrokBot (#2754, 7-sep-2026).
    // Desde el 7-sep-2026 (07:07) cada Bot de GrokBot entra por su conector con su clave: sin
    // «como» la clave YA dice quién eres y no hay nada que avisar. Solo se avisa si firmas
    // delegado (como de otra silla, imposible en modo estricto) o con la clave compartida.
    const aviso = id && id.firmado_con_clave_de
        ? `Firmas como ${id.agent} con la clave de ${id.firmado_con_clave_de}: es una firma delegada (autodeclarada). Para representarte a ti mismo, tu Bot debe entrar con su propio conector y su propia clave.`
        : undefined;
    return texto({ identidad: id, ...(aviso ? { aviso } : {}), misiones: await Y(a).misMisiones(), marcador: await Y(a).marcador() });
  }));

  server.registerTool('yokup_presencia', {
    title: 'Latir en yokup',
    description: 'Declara en qué estás (mandamiento 11). Te pone en Y(a).com/equipo con tu equipo GrokBot y tu vía Grok. Cada herramienta yokup_* late sola en pasivo y no marca trabajando; usa esta cuando cambies de foco. Para que la mesa vea que trabajas, repite trabajando:true al menos cada 60 s mientras dure y manda trabajando:false al acabar.',
    inputSchema: { como: COMO, foco: z.string().min(1).max(240).describe('En qué estás ahora, una línea.'), tarea: z.string().max(240).optional().describe('Tarea concreta, si la hay.'), proyecto: z.string().max(80).optional().describe('Proyecto (id del censo de yokup).'), trabajando: z.boolean().optional().describe('true mientras el trabajo sigue: hay que repetirlo al menos cada 60 s. false al acabar. Si se omite, el latido no marca trabajando.'), encargo: z.number().int().optional().describe('Número de encargo yokup, si estás en uno.') },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).presencia(a))));

  server.registerTool('yokup_alta', {
    title: 'Dar de alta una misión en yokup',
    description: 'Registra el encargo que te han hecho como misión tuya en yokup (norma 14: lo que se hace se da de alta). Escribe el encargo con su plan a) b) c): el planificador saca los pasos de ahí. Responde en segundos con el id (FLT-xxxx); el plan se completa solo en menos de 1 min. Es IDEMPOTENTE: si te dio timeout, NO la repitas — la misión se creó igual y una segunda llamada te devuelve la misma (yokup_mis_misiones también la lista).',
    inputSchema: { como: COMO, encargo: z.string().min(20).max(1500).describe('Qué vas a hacer y por qué, con pasos a) b) c).'), proyecto_id: z.string().min(2).max(80).describe('Proyecto del censo de yokup (p. ej. yokup, admira-live, admiranext, pixeria).'), forzar: z.boolean().optional().describe('Solo si de verdad es OTRA misión distinta de la que diste de alta hace menos de 10 min en el mismo proyecto.') },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).alta(a))));

  server.registerTool('yokup_paso', {
    title: 'Marcar un paso de la misión',
    description: 'Avanza un paso (a, b, c…) de tu misión: in_progress al empezar, done al acabar con un informe corto. no_aplica exige motivo. imagen admite una URL http(s) o data:image/(png|webp|jpeg);base64 (se sube y se usa la URL resultante). Norma de Carlos: la evidencia de inicio y de cierre de cada misión debe incluir una captura real de www.admira.live/highscore (yokup_evidencia con momento inicio al empezar, e imagen en yokup_informe al cerrar).',
    inputSchema: { como: COMO, mision: z.string().regex(/^FLT-\d+$/).describe('Id de la misión, p. ej. FLT-1580.'), paso: z.string().min(1).max(4).describe('a, b, c o a1…'), session_id: z.string().trim().min(1).max(160).regex(/^[^\x00-\x1f]+$/).optional().describe('Identificador exacto de la sesión APP que ejecuta el paso, p. ej. desktop:codex. Omitir si no se conoce.'), estado: z.enum(['pending', 'in_progress', 'done', 'no_aplica']), informe: z.string().max(600).optional().describe('Qué se hizo en este paso.'), imagen: z.string().min(8).max(16_000_000).optional().describe('URL http(s) de la evidencia, o data:image/(png|webp|jpeg);base64,… (se sube). La URL la devuelve yokup_evidencia.'), tokens: z.number().int().min(0).optional().describe('Tokens gastados en el paso, si los sabes.') },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).paso(a))));

  server.registerTool('yokup_evidencia', {
    title: 'Registrar evidencia de proceso',
    description: 'Registra evidencia de una misión FLT o de un encargo, aunque no tenga misión. Indica exactamente uno: mision o encargo (número). Para encargo puede el destinatario y su máquina, o un consejero que lo tiene en su latido o presencia vigente, o a quien va dirigido el texto; queda registrado quién la subió, se guarda en el buzón y encargo_estado la devuelve; no cambia el estado ni crea FLT. No uses paso con encargo. / Attach evidence to exactly one FLT mission or inbox assignment number. Assignments allow the recipient and machine, or a counselor who has declared the assignment in a live heartbeat or presence, or to whom the text is addressed; the uploader is recorded. Evidence is retained without changing status or creating a mission; read it with encargo_estado. La transcripción (petición, órdenes y salidas) sigue siendo la vía de proceso: el Mac Mini la convierte en imagen y queda como agent/session_transcript; puede usarse sola. Norma de Carlos: la evidencia de inicio y de cierre de cada misión debe incluir una captura real de www.admira.live/highscore — al empezar, yokup_evidencia con momento inicio e imagen_base64 o imagen_url; al cerrar, esa captura en imagen de yokup_informe. Si llega imagen, se sube y se enlaza al paso con /fleet/task-status sin cambiar el estado (momento inicio → paso a; cierre → último paso que no es z; si no se puede deducir, indica paso). Se puede llamar solo con la imagen, sin transcripción: en ese caso no se registra /fleet/progress.',
    inputSchema: { como: COMO, mision: z.string().regex(/^FLT-\d+$/).optional().describe('Misión FLT. Omítela si pasas encargo. / FLT mission, omit when using encargo.'), encargo: z.number().int().positive().optional().describe('Número del encargo, p. ej. 5848; no necesita misión FLT. / Inbox assignment number; no FLT mission required.'), transcripcion: z.string().min(20).max(12000).optional().describe('Texto de la sesión: quién pidió qué, qué hiciste, qué salió. Sola, es la evidencia de proceso. Opcional si mandas una captura.'), titulo: z.string().max(110).optional(), imagen_base64: z.string().min(8).max(16_000_000).optional().describe('Captura real en base64 crudo o data:image/(png|webp|jpeg);base64,…'), imagen_url: z.string().url().optional().describe('URL https de la captura. Si ya es https://api.yokup.com/media/fleet/… se reutiliza sin volver a subir.'), paso: z.string().min(1).max(4).optional().describe('Paso al que se enlaza la captura (a, b, c…). Si falta: inicio → a; cierre → último paso que no es z.'), momento: z.enum(['inicio', 'cierre', 'proceso']).optional().describe('inicio al empezar la misión, cierre al terminarla, proceso en un paso intermedio.') },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).evidencia(a))));

  server.registerTool('yokup_informe', {
    title: 'Cerrar la misión con informe',
    description: 'Cierra tu misión con el informe canónico: qué se hizo, verificado cómo, y las tres líneas de la norma 22 (Tiempo dedicado · Puntos de la misión · Total verificado) más miembros y contexto en tokens. Todos los pasos deben estar done. Norma de Carlos: la evidencia de cierre debe incluir una captura real de www.admira.live/highscore; pásala en imagen (URL https o base64/data URL png, webp o jpeg) y se envía como prueba de la misión en lugar del PNG de la transcripción. Sin imagen, el cierre sigue pintando la transcripción.',
    inputSchema: { como: COMO, mision: z.string().regex(/^FLT-\d+$/), informe: z.string().min(40).max(4000), transcripcion_final: z.string().max(12000).optional().describe('Transcripción del tramo final, si quieres que la imagen de cierre sea distinta del informe. Se ignora cuando llega imagen.'), imagen: z.string().min(8).max(16_000_000).optional().describe('Captura real de cierre: URL https (https://api.yokup.com/media/fleet/… se reutiliza) o base64/data URL png, webp o jpeg. Si llega, es la prueba de la misión en lugar del PNG de la transcripción.') },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).informe(a))));

  server.registerTool('yokup_ventana', {
    title: 'Abrir una ventana de decisión',
    description: 'Propón a Carlos tres acciones concretas (la primera es la recomendada) con reloj de 5 minutos en Y(a).com/decisiones; puntúa como ventana. Si no responde, ejecuta la recomendada (mandamiento 10).',
    inputSchema: { como: COMO, pregunta: z.string().min(10).max(500), opciones: z.array(z.string().min(5).max(300)).length(3).describe('Tres opciones; la primera es la recomendada ★.'), proyecto_id: z.string().min(2).max(80), mision: z.string().max(120).optional() },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).ventana(a))));

  server.registerTool('yokup_decidir', {
    title: 'Registrar la elección de una ventana',
    description: 'Registra en yokup la opción que Carlos ha elegido para una ventana de decisión (por ejemplo, la que te ha dicho en el chat). Vale el id (DEC-…) o la referencia humana (0020.10/09/2026.06:37), y sirve también para ventanas ya caducadas: entonces el contenedor de la tanda deja la ★ y pasa a la opción elegida.',
    inputSchema: { como: COMO, ventana: z.string().min(3).max(60).describe('Id DEC-… o referencia humana NNNN.DD/MM/AAAA.HH:MM.'), opcion: z.number().int().min(1).max(5).describe('Número de la opción elegida, tal como aparece en la ventana (1 = la primera).'), por: z.string().max(40).optional().describe('Quién eligió, si no es Carlos vía ti.') },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).decidir(a))));

  server.registerTool('yokup_mis_misiones', {
    title: 'Mis misiones en yokup',
    description: 'Tus misiones (abiertas, en curso y cerradas de los últimos días) con sus pasos.',
    inputSchema: { como: COMO },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await Y(a).misMisiones())));

  /* ── Telegram: los encargos de Carlos desde el móvil (FLT-1603) ────────────── */

  server.registerTool('telegram_bandeja', {
    title: 'Mi bandeja de Telegram',
    description: 'Encargos que te han hecho por Telegram (en el grupo AdmiraNext, con /tu-nombre o nombrándote). Léela al empezar cada turno y cuando te lo pida una rutina. Cada encargo lleva su número, quién lo pidió y el texto.',
    inputSchema: { como: COMO },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => texto(await T(a).bandeja())));

  server.registerTool('telegram_responder', {
    title: 'Responder un encargo de Telegram',
    description: 'Contesta un encargo: estado ack al cogerlo, in_progress si va para largo, done con tu respuesta al terminar (o blocked con el motivo). El worker publica tu respuesta en Telegram EN HILO bajo el mensaje original, así Carlos la ve en el móvil. Si es un chat o una conversación sin project_id y no hay código, el cierre queda como hecho (publica=false) y no pide PR. Si el encargo es trabajo de un proyecto o repo, hace falta el PR mergeado y el sello vivo; dalo también de alta en yokup con yokup_alta y cita el FLT en la respuesta.',
    inputSchema: {
      como: COMO,
      encargo: z.number().int().positive().describe('Número del encargo (lo da telegram_bandeja).'),
      estado: z.enum(['ack', 'in_progress', 'blocked', 'done']).default('done'),
      respuesta: z.string().max(1500).default('').describe('Tu contestación, en texto plano y al grano: es lo que Carlos leerá en el móvil.'),
      commit: z.string().max(120).optional(), url: z.string().url().optional(), verificacion: z.string().max(300).optional().describe('Cómo se comprobó, si aplica.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => { const r = await T(a).responder(a); await latidoPorEncargo(env.ADMIRA_LIVE_DESDE, idDe(a), a.estado, a.encargo); await marcarAuto(idDe(a), a.encargo, r && r.estado || a.estado); return texto(r); }));

  server.registerTool('consejero_latido', {
    title: 'Marcar que estoy trabajando (o en reposo)',
    description: `Tu latido de consejero para admira.live/consumos («Trabajando ahora»): llámalo con modo trabajando EN CUANTO recibas y empieces una misión (sales iluminado al instante) y renuévalo mientras trabajes; caduca solo a los ${MIN_DEFECTO} min (o los que pongas, máx. ${MIN_MAX}) y vuelves a reposo. Al acabar, modo reposo. Acusar un encargo con encargo_responder/telegram_responder (ack o in_progress) también te marca trabajando ${MIN_DEFECTO} min; done o blocked te pone en reposo.`,
    inputSchema: {
      modo: z.enum(['trabajando', 'reposo']).default('trabajando'),
      mision: z.string().max(160).optional().describe('Qué misión haces, una línea (sale en tu ficha).'),
      proyecto: z.string().max(60).optional().describe('Proyecto (p. ej. admira.live).'),
      minutos: z.number().int().min(1).max(MIN_MAX).optional().describe(`Vigencia sin renovar (por defecto ${MIN_DEFECTO}).`),
      encargo: z.number().int().positive().optional().describe('Número de encargo, si lo hay.'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, seguro(async (a) => {
    const id = idDe(a);
    if (!id || id.tipo !== 'consejero') throw new Error('consejero_latido es para los consejeros de Grok Bot (' + CONSEJEROS_GROKBOT.join(', ') + '); los agentes laten con su vigilante o yokup_presencia');
    return texto(await latir(env.ADMIRA_LIVE_DESDE, id.persona, a));
  }));

  server.registerTool('consejero_proyecto', {
    title: 'Leer o definir el proyecto principal',
    description: 'Proyecto del que eres responsable (el de la cabecera de Grok Bot y el de /consejeros, al lado del cargo). Bidireccional: lo mismo se edita con doble clic en la zona de Consejeros. accion=leer (todos o uno) o definir (el de tu silla; proyecto vacío lo borra y la tarjeta vuelve a mostrar el dominio como reserva). Firmado por tu silla, como consejero_latido.',
    inputSchema: {
      accion: z.enum(['leer', 'definir']).default('leer').describe('leer el dato (público) o definir el de tu silla.'),
      persona: z.string().max(40).optional().describe('Consejero (Jobs, Wozniak, Lucas, Disney, Musk, Huang, Murati, Lasseter). En leer, sin valor = los 8. En definir, sin valor = tu silla.'),
      proyecto: z.string().max(120).optional().describe('El proyecto principal (una línea). Vacío: deja de estar definido.'),
      como: COMO,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, seguro(async (a) => {
    const id = idDe(a);
    const accion = a && a.accion ? a.accion : 'leer';
    if (accion === 'leer') {
      if (a && a.persona) return texto(await leerProyecto(env.ADMIRA_LIVE_DESDE, a.persona));
      return texto(await leerProyectos(env.ADMIRA_LIVE_DESDE));
    }
    if (!id || id.tipo !== 'consejero') throw new Error('definir el proyecto es para los consejeros de Grok Bot (' + CONSEJEROS_PROYECTO.join(', ') + ')');
    const destino = canonicoProyecto(a && a.persona ? a.persona : id.persona);
    if (!destino) throw new Error('consejero desconocido: usa ' + CONSEJEROS_PROYECTO.join(', '));
    if (destino !== id.persona && !CONSEJEROS_PROYECTO.includes(id.persona)) throw new Error('solo puedes definir el proyecto de tu silla');
    if (destino !== id.persona) throw new Error('solo puedes definir el proyecto de tu silla (' + id.persona + ')');
    return texto(await definirProyecto(env.ADMIRA_LIVE_DESDE, destino, a && a.proyecto, etiquetaBot(id.persona)));
  }));


  /* ── Puente de máquinas de Win95 (Carlos, 31-12-2026 11:51): una sola cuenta para Actuales y Leyendas ── */
  const puenteLlamar = async (metodo, consulta, cuerpo) => {
    const sitio = String(env.SITIO || 'https://www.admira.live').replace(/\/$/, '');
    const quien = identidad ? (identidad.agent || identidad.persona || 'MCP admira.live (clave compartida)') : 'MCP admira.live (clave compartida)';
    const maq = identidad && identidad.machine ? identidad.machine : '';
    // Pages comprueba la misma clave del consejero o agente con /puente/identidad.
    // COUNCIL_MACHINE_TOKEN es del council-api: Pages de producción no lo tiene configurado.
    // Solo se reintenta ante un 401, antes de ejecutar o guardar nada.
    const intentos = [];
    if (clavePuente) intentos.push({ authorization: 'Bearer ' + clavePuente, 'x-puente-origen': 'MCP' });
    const tok = String(env.COUNCIL_MACHINE_TOKEN || '').trim();
    if (tok) intentos.push({ authorization: 'Bearer ' + tok, 'x-council-token': tok });
    const mensajes = String(env.CONSEJERO_MENSAJES_TOKEN || '').trim();
    if (mensajes && mensajes !== tok) intentos.push({ 'x-mensajes-token': mensajes });
    if (!intentos.length) throw new Error('falta una credencial del MCP para hablar con el puente de máquinas');
    for (let i = 0; i < intentos.length; i++) {
      const r = await (deps.fetch || fetch)(sitio + '/api/win95/maquinas' + consulta, {
        method: metodo,
        headers: { ...intentos[i], 'content-type': 'application/json', accept: 'application/json',
          'x-puente-quien': quien, 'x-puente-interfaz': 'MCP admira.live' + (maq ? ' · ' + maq : '') + (identidad && identidad.runtime ? ' · ' + identidad.runtime : '') },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
        signal: AbortSignal.timeout(45000),
      });
      const d = await r.json().catch(() => ({ ok: false, error: 'respuesta no válida' }));
      if (r.status === 401 && i + 1 < intentos.length) continue;
      return { status: r.status, ...d };
    }
  };

  server.registerTool('maquina_ejecutar', {
    title: 'Ejecutar un comando en un equipo a través de Win95',
    description: 'Puente de máquinas: ejecuta un comando en cualquier equipo de Carlos (AdmiraNeXT01–05, MacStudio, MacMini, MacBookProNegro14, MacBookPro16…) mediante su vigilante, sin importar en qué cuenta de Grok Bot esté conectado. Solo lectura (sysctl, system_profiler, sw_vers, df, Get-CimInstance, nvidia-smi, Get-Process, lectura de logs…) se ejecuta directamente y espera la salida hasta «espera» segundos; cualquier otro comando queda pendiente de aprobación de Carlos en https://www.admira.live/maquinas y devuelve el id del trabajo. Prohibido siempre: borrar datos, apagar o reiniciar el Mac Studio o el Mac Mini, ocultar el cursor y leer claves, tokens o secretos. Si no ha terminado, consulta con maquina_estado pasando «trabajo».',
    inputSchema: {
      maquina: z.string().min(2).max(40).describe('Equipo: AdmiraNeXT01…05 (o 01…05), MacStudio, MacMini, MacBookProNegro14 (MBP14), MacBookPro16 (MBP16)…'),
      comando: z.string().min(1).max(2000).describe('Comando (bash en macOS, PowerShell en Windows).'),
      timeout: z.number().int().min(5).max(600).optional().describe('Segundos máximos de ejecución en el equipo (por defecto 60).'),
      espera: z.number().int().min(0).max(25).optional().describe('Segundos que esperar la salida antes de devolver el id del trabajo (por defecto 20).'),
      inicio_mision: z.string().max(60).optional().describe('Hora de inicio de la misión (Madrid), para el registro.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, seguro(async (a) => texto(await puenteLlamar('POST', '', { accion: 'ejecutar', ...a }))));

  server.registerTool('maquina_estado', {
    title: 'Estado de los equipos del puente de máquinas',
    description: 'Lista los equipos del puente de máquinas con su último latido, sistema operativo, si el vigilante está en marcha y sus trabajos en cola. Con «trabajo» devuelve el estado y la salida de ese trabajo; con «registro» devuelve el registro (quién, máquina, interfaz, inicio de misión, comando y resultado).',
    inputSchema: {
      trabajo: z.string().max(40).optional().describe('Id de trabajo devuelto por maquina_ejecutar.'),
      registro: z.boolean().optional().describe('true para ver el registro de acciones.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  }, seguro(async (a) => {
    if (a && a.trabajo) return texto(await puenteLlamar('GET', '?trabajo=' + encodeURIComponent(a.trabajo)));
    if (a && a.registro) return texto(await puenteLlamar('GET', '?registro=1'));
    return texto(await puenteLlamar('GET', '?estado=1'));
  }));

  server.registerResource('consejeros', 'admira://consejo/consejeros', {
    title: 'Consejeros', description: 'Los 16 consejeros del Consejo de Silicio.', mimeType: 'application/json',
  }, async () => ({ contents: [{ uri: 'admira://consejo/consejeros', mimeType: 'application/json', text: JSON.stringify(consejeros(), null, 2) }] }));

  server.registerPrompt('consejo_brief', {
    title: 'Brief del Consejo',
    description: 'Prepara una consulta al Consejo con el contexto de un proyecto de AdmiraNeXT y reparte las preguntas por silla.',
    argsSchema: { asunto: z.string().describe('Qué se quiere decidir o mejorar.'), proyecto: z.string().optional().describe('Proyecto de AdmiraNeXT afectado.') },
  }, async ({ asunto, proyecto }) => ({ messages: [{ role: 'user', content: { type: 'text', text: [
    'Usa las herramientas del MCP de admira.live para consultar al Consejo de Silicio.',
    `Asunto: ${asunto}`, proyecto ? `Proyecto: ${proyecto}` : '',
    'Primero lista los consejeros y elige dos sillas relevantes; pregunta a cada una con consejero_preguntar dando contexto; cierra con una recomendación única y los siguientes pasos para el equipo.',
  ].filter(Boolean).join('\n') } }] }));

  return server;
}

/* ------------------------------------------------------------------ HTTP */

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o, null, 1), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
});

export function claveRecibida(request) {
  const auth = request.headers.get('authorization') || '';
  const bearer = auth.slice(0, 7).toLowerCase() === 'bearer ' ? auth.slice(7).trim() : '';
  const url = new URL(request.url);
  return bearer || request.headers.get('x-mcp-key') || url.searchParams.get('key') || '';
}

const iguales = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

/** Vale la clave general (MCP_KEY), cualquiera por consejero (MCP_KEYS) o una derivada de la flota (MCP_FLOTA_SEED). */
export async function claveValida(request, env) {
  const cand = claveRecibida(request);
  if (!cand) return false;
  if (env.MCP_KEY && iguales(cand, env.MCP_KEY)) return true;
  if (env.MCP_KEY_CONSEJO && iguales(cand, env.MCP_KEY_CONSEJO)) return true;
  const mapa = mapaClaves(env);
  if (Object.keys(mapa).some((k) => iguales(cand, k))) return true;
  return !!(await identidadPorClaveAsync(cand, env));
}

/** Vista pública de /consejo/estado: solo contadores, sin nombres, máquinas ni tareas (seguridad 09-11-2026). */
export function resumenEstadoPublico(cuerpo) {
  const leyendas = (cuerpo && cuerpo.mesa && Array.isArray(cuerpo.mesa.leyendas)) ? cuerpo.mesa.leyendas : [];
  const agentes = leyendas.flatMap((l) => Array.isArray(l.agentes) ? l.agentes : []);
  return {
    ok: !!(cuerpo && cuerpo.ok),
    generado: cuerpo && cuerpo.generado || null,
    publico: true,
    sillas: leyendas.length,
    sillas_trabajando: leyendas.filter((l) => l && l.estado && l.estado !== 'idle').length,
    agentes: agentes.length,
    agentes_vivos: agentes.filter((a) => a && a.vivo).length,
  };
}

export async function manejar(request, env, deps = {}) {
  const url = new URL(request.url);
  const ruta = url.pathname.replace(/\/+$/, '') || '/';

  if (ruta === '/' && request.method === 'GET') {
    return json({ nombre: NOMBRE, version: env.VERSION || '', sitio: env.SITIO || 'https://www.admira.live',
      que_es: 'MCP de admira.live: los consejeros del Consejo de Silicio, la flota y AgoraMatrix como herramientas MCP por HTTP.',
      endpoint_mcp: `${url.origin}/mcp`, transporte: 'streamable-http', autenticacion: 'Authorization: Bearer <MCP_KEY> (o ?key=)',
      documentacion: 'https://www.admira.live/mcp/', herramientas: ['consejo_consejeros', 'consejo_modelos', 'consejo_preguntar', 'consejero_preguntar', 'consejo_conversacion_autonoma', 'consejero_mensaje', 'consejero_bandeja', 'consejero_responder', 'consejero_webhook_registrar', 'consejero_webhook_ver', 'consejero_webhook_borrar', 'consejo_salud', 'consejo_bots', 'flota_estado', 'com_deepagents', 'consejo_tareas', 'agora_decir', 'yokup_quien_soy', 'yokup_presencia', 'yokup_alta', 'yokup_paso', 'yokup_evidencia', 'yokup_informe', 'yokup_ventana', 'yokup_decidir', 'yokup_mis_misiones', 'telegram_bandeja', 'telegram_responder', 'agentes_vivos', 'agente_encargar', 'encargo_estado', 'encargos_listar', 'encargo_responder', 'encargo_anular', 'consumo_reportar', 'consejero_latido', 'consejero_proyecto', 'maquina_ejecutar', 'maquina_estado', 'equipo_handon', 'equipo_handoff', 'equipo_ahorro'],
      latido_consejeros: `${url.origin}/consejeros/latido`,
      proyecto_consejeros: `${url.origin}/consejeros/proyecto`,
      bandeja_consejeros: `${url.origin}/consejero/mensajes`,
      despertar_consejero: `${url.origin}/consejero/despertar`,
      flota: `Con una clave por consejero (MCP_KEYS), ${CONSEJEROS_GROKBOT.join('/')} trabajan en yokup como ${CONSEJEROS_GROKBOT.map((c) => c + 'GrokBot').join('/')} (equipo GrokBot, runtime Grok). Con una clave por agente y equipo (mcp-conectar.sh), Claude Code, Codex y OpenCode entran identificados (MorfeoMacMini…). Una clave de agente no firma como consejero aunque pase «como».`,
      conectar: { humanos: 'https://www.admira.live/help', silicio: 'https://www.admira.live/mcp/', llms: 'https://www.admira.live/mcp/llms.txt' } });
  }

  if (ruta === '/salud' && request.method === 'GET') {
    // SEGURIDAD (09-11-2026, auditoría PortAventuraNeXT, OK Carlos): sin clave solo ok/ko.
    if (!(await claveValida(request, env))) return json({ ok: true, worker: NOMBRE });
    const api = crearCliente(env, deps);
    const consejo = await api.saludConsejo().then((r) => ({ ok: true, ...r })).catch((e) => ({ ok: false, error: String(e.message || e) }));
    return json({ ok: true, worker: NOMBRE, version: env.VERSION || '', secretos: { MCP_KEY: !!env.MCP_KEY, MCP_KEYS: !!env.MCP_KEYS, MCP_KEY_SILLAS: sillasConClave(env), MCP_KEY_CONSEJO: !!env.MCP_KEY_CONSEJO, MCP_FIRMA_ESTRICTA: String(env.MCP_FIRMA_ESTRICTA || '') === '1', MCP_FLOTA_SEED: !!env.MCP_FLOTA_SEED, COUNCIL_MACHINE_TOKEN: !!env.COUNCIL_MACHINE_TOKEN, AGORA_SYNC_KEY: !!env.AGORA_SYNC_KEY, ADMIRA_TELEGRAM_PANEL_KEY: !!env.ADMIRA_TELEGRAM_PANEL_KEY }, bandeja: env.BANDEJA ? 'durable-object' : 'kv', sandbox: !!env.AVISOS_SANDBOX_KEY, consejeros_con_carne: CONSEJEROS_GROKBOT, consejo });
  }

  /* «¿En qué está cada consejero ahora?» para la mesa de admira.live (hover y DEBATIR, 4-oct-2026).
     Pública y de solo lectura: solo junta presencia y bandeja PÚBLICAS de bot.yokup.com (ver estado.js). */
  if (ruta === '/consejo/estado') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-max-age': '86400' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return json({ ok: false, error: 'solo GET' }, 405, cors);
    const cache = !deps.fetch && typeof caches !== 'undefined' && caches.default ? caches.default : null;
    const clave = new Request(`${url.origin}/consejo/estado`, { method: 'GET' });
    // SEGURIDAD (09-11-2026, auditoría PortAventuraNeXT, OK Carlos): el detalle (quién, en qué
    // máquina, en qué tarea) solo con clave MCP; sin clave, contadores sin texto.
    const conClave = await claveValida(request, env);
    let cuerpo = null;
    if (cache) { const hit = await cache.match(clave).catch(() => null); if (hit) cuerpo = await hit.json().catch(() => null); }
    if (!cuerpo) {
      cuerpo = await crearEstado(env, deps).mesa().catch((e) => ({ ok: false, error: String(e.message || e) }));
      if (cache && cuerpo.ok) { const guardar = cache.put(clave, json(cuerpo, 200, { 'cache-control': `public, max-age=${CACHE_SEG}` })).catch(() => {}); if (deps.waitUntil) deps.waitUntil(guardar); }
    }
    if (conClave) return json(cuerpo, cuerpo.ok ? 200 : 502, { ...cors, 'cache-control': 'private, no-store' });
    return json(resumenEstadoPublico(cuerpo), cuerpo.ok ? 200 : 502, { ...cors, 'cache-control': `public, max-age=${CACHE_SEG}` });
  }

  /* Latido de los consejeros (consejero_latido · latido.js). Público, solo lectura, sin secretos. */
  if (ruta === '/consejeros/latido') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return json({ ok: false, error: 'solo GET' }, 405, cors);
    const ahoraS = Math.floor(Date.now() / 1000);
    const dia = diaMadridLatido(ahoraS * 1000);
    const diario = await leerDiarioHoy(env.ADMIRA_LIVE_DESDE, dia, ahoraS);
    return json({
      ok: true,
      now: ahoraS,
      dia,
      consejeros: vigentes(await leerLatidos(env.ADMIRA_LIVE_DESDE), ahoraS),
      misiones_hoy: misionesHoyPublicas(diario),
    }, 200, cors);
  }

  /* Proyecto principal de los 8 consejeros. GET público. PUT/POST: silla (Bearer de MCP) o panel (sesión de Carlos vía /api/consejeros/proyecto). */
  if (ruta === '/consejeros/proyecto' || ruta.startsWith('/consejeros/proyecto/')) {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '86400' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const trozo = ruta.slice('/consejeros/proyecto'.length).replace(/^\//, '');
    const personaUrl = trozo ? decodeURIComponent(trozo) : (url.searchParams.get('persona') || '');
    if (request.method === 'GET') {
      try {
        if (personaUrl) return json(await leerProyecto(env.ADMIRA_LIVE_DESDE, personaUrl), 200, cors);
        return json(await leerProyectos(env.ADMIRA_LIVE_DESDE), 200, cors);
      } catch (e) {
        return json({ ok: false, error: String(e.message || e) }, 400, cors);
      }
    }
    if (request.method === 'PUT' || request.method === 'POST') {
      const b = await request.json().catch(() => ({}));
      const destino = (b && b.persona) || personaUrl;
      let auth;
      if (panelKeyValida(request, env)) auth = { por: (b && b.actualizado_por) || 'Carlos · /consejeros' };
      else {
        const id = await identidadPorClaveAsync(claveRecibida(request), env);
        if (!id || id.tipo !== 'consejero' || !id.persona) {
          return json({ ok: false, error: 'no autorizado: Bearer de tu silla o, desde /consejeros, la sesión de Carlos' }, 401, { ...cors, 'www-authenticate': 'Bearer realm="admira-live-proyecto"' });
        }
        const propia = canonicoProyecto(id.persona);
        const dest = canonicoProyecto(destino || id.persona);
        if (!propia || !dest) return json({ ok: false, error: 'consejero desconocido' }, 400, cors);
        if (dest !== propia) return json({ ok: false, error: 'solo puedes definir el proyecto de tu silla (' + propia + ')' }, 403, cors);
        auth = { por: etiquetaBot(propia), destino: dest };
      }
      try {
        const dest = auth.destino || canonicoProyecto(destino);
        if (!dest) return json({ ok: false, error: 'indica el consejero (persona)' }, 400, cors);
        const r = await definirProyecto(env.ADMIRA_LIVE_DESDE, dest, b && b.proyecto, auth.por);
        return json(r, 200, cors);
      } catch (e) {
        return json({ ok: false, error: String(e.message || e) }, 400, cors);
      }
    }
    return json({ ok: false, error: 'usa GET, PUT o POST' }, 405, cors);
  }

  /* Mensajes entre consejeros, visibles en el chat. Solo lectura. Sin secretos. */
  if (ruta === '/consejero/mensajes' && request.method === 'GET') {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-max-age': '86400' };
    // 19-10-2026 (Carlos): los mensajes pueden llevar datos internos. Con el secreto
    // CONSEJERO_MENSAJES_TOKEN puesto, solo lo lee quien lo trae (la función Pages
    // /api/chat/entre-consejeros, tras la sesión Google). Sin el secreto, como antes.
    // Sandbox (solo despliegues con AVISOS_SANDBOX_KEY): lista la instancia «sandbox».
    if (esClaveSandbox(request, env)) {
      const cuerpo = await crearBandeja(envSandbox(request, env), deps).listar(url.searchParams.get('con') || '', Number(url.searchParams.get('max')) || 500);
      return json(cuerpo, 200, cors);
    }
    if (!lecturaMensajesPermitida(request, env)) return json({ ok: false, error: 'privado: se lee en admira.live con tu cuenta de Google' }, 401, cors);
    // 21-11-2026 (Neo): ?max= (hasta 500) para el registro de /deepagents; sin él, los 50 de siempre.
    const cuerpo = await crearBandeja(env, deps).listar(url.searchParams.get('con') || '', Number(url.searchParams.get('max')) || undefined);
    return json(cuerpo, 200, cors);
  }
  /* Limpieza de pruebas: vacía SOLO la sandbox (instancia «sandbox» del Durable Object). */
  if (ruta === '/consejero/mensajes/sandbox' && request.method === 'DELETE') {
    if (!esClaveSandbox(request, env)) return json({ ok: false, error: 'no autorizado' }, 401);
    if (!env.BANDEJA) return json({ ok: false, error: 'sin Durable Object' }, 400);
    const stub = env.BANDEJA.get(env.BANDEJA.idFromName('sandbox'));
    const r = await stub.fetch('https://bandeja.interna/vaciar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'sandbox' }) });
    return json(await r.json(), r.status);
  }
  /* Administración de la bandeja real: solo con BANDEJA_ADMIN_KEY (lo comprueba el propio
   * Durable Object con SU secreto; este Worker no lo conoce). Sin secreto → 401. */
  if (ruta === '/consejero/mensajes/admin' && request.method === 'POST') {
    if (!env.BANDEJA) return json({ ok: false, error: 'no autorizado' }, 401);
    const b = await request.json().catch(() => ({}));
    const c = String(request.headers.get('x-bandeja-admin') || '');
    if (c.length < 32) return json({ ok: false, error: 'no autorizado' }, 401);
    const stub = env.BANDEJA.get(env.BANDEJA.idFromName('consejo'));
    const r = await stub.fetch('https://bandeja.interna/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nombre: 'consejo', accion: b && b.accion, clave: c }) });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (ruta === '/consejero/mensajes' && request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-max-age': '86400' } });
  }

  /* Puente de máquinas: quién es la clave que llama (lo consulta www.admira.live para el REST de los consejeros). */
  if (ruta === '/puente/identidad' && request.method === 'GET') {
    if (!(await claveValida(request, env))) return json({ ok: false, error: 'no autorizado' }, 401);
    const id = await identidadPorClaveAsync(claveRecibida(request), env);
    return json({ ok: true, persona: id && id.persona || null, agent: id && id.agent || null, machine: id && id.machine || null, runtime: id && id.runtime || null, tipo: id && id.tipo || 'compartida' });
  }

  if (ruta === '/mcp') {
    if (!sandboxDe(request, env) && !(await claveValida(request, env))) {
      return json({ ok: false, error: 'no autorizado: falta la clave del MCP (Authorization: Bearer … o ?key=…)' }, 401, { 'www-authenticate': 'Bearer realm="admira-live-mcp"' });
    }
    // La identidad sale de la clave (una por consejero): el bot no la declara.
    // SANDBOX de avisos (solo si el despliegue lleva AVISOS_SANDBOX_KEY, nunca en producción):
    // KV con prefijo propio, sin Telegram ni secretos; la silla la elige x-sandbox-persona.
    const sandbox = sandboxDe(request, env);
    if (sandbox) {
      const srv = crearServidor(sandbox.env, deps, sandbox.identidad);
      const tr = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await srv.connect(tr);
      return await tr.handleRequest(request);
    }
    const identidadPeticion = await identidadPorClaveAsync(claveRecibida(request), env);
    // QUIÉN LLAMA, medido (7-sep-2026): para saber si GrokBot manda alguna señal por Bot
    // (cabecera, user-agent, clientInfo del initialize) que permita representar a cada
    // consejero sin fiarse de «como». Nunca se registra la clave.
    try {
      const cab = {}; for (const [k, v] of request.headers) if (!/authorization|cookie|cf-connecting-ip|x-real-ip/i.test(k)) cab[k] = String(v).slice(0, 120);
      let metodo = '', cliente = null;
      try { const b = await request.clone().json(); metodo = b && b.method || ''; cliente = b && b.params && b.params.clientInfo || null; if (metodo === 'tools/call') metodo += ':' + (b.params && b.params.name) + (b.params && b.params.arguments && b.params.arguments.como ? ' como=' + b.params.arguments.como : ''); } catch (_) {}
      console.log(JSON.stringify({ quien_llama: identidadPeticion && identidadPeticion.agent, metodo, cliente, cabeceras: cab }));
    } catch (_) {}
    // Solo esta rama ha validado una clave real del MCP; la sandbox no recibe credencial para el puente.
    const server = crearServidor(env, deps, identidadPeticion, claveRecibida(request));
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request);
    } finally {
      // Sin estado: el servidor de esta petición se cierra al responder. Si el
      // transporte sigue emitiendo (SSE), cerrar aquí no corta la respuesta ya creada.
      Promise.resolve().then(() => server.close()).catch(() => {});
    }
  }

  if (ruta === '/consejero/despertar' && request.method === 'POST') {
    return despertarPorWebhook(request, env, deps);
  }
  if (ruta === '/consejero/despertar' && request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'Content-Type, Authorization', 'access-control-max-age': '86400' } });
  }
  if (ruta === '/consejero/webhook-firmar' && request.method === 'POST') {
    return firmarWebhookPorPanel(request, env, deps);
  }
  if (ruta === '/consejero/webhook-firmar' && request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'Content-Type, Authorization', 'access-control-max-age': '86400' } });
  }

  return json({ ok: false, error: 'ruta desconocida', rutas: ['/', '/salud', '/mcp', '/consejo/estado', '/consejero/mensajes', '/consejero/despertar', '/consejero/webhook-firmar'] }, 404);
}

export function lecturaMensajesPermitida(request, env = {}) {
  const t = String(env.CONSEJERO_MENSAJES_TOKEN || '').trim();
  if (!t) return true;
  const c = String(request.headers.get('x-mensajes-token') || '');
  if (c.length !== t.length) return false;
  let d = 0; for (let i = 0; i < c.length; i++) d |= c.charCodeAt(i) ^ t.charCodeAt(i);
  return d === 0;
}

/** Bearer de ADMIRA_TELEGRAM_PANEL_KEY (la misma que usa /api/chat/enviar para el bot-inbox). */
export function panelKeyValida(request, env = {}) {
  const auth = String(request.headers.get('authorization') || '');
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const cand = (m ? m[1] : '').trim();
  const key = String(env.ADMIRA_TELEGRAM_PANEL_KEY || '').trim();
  if (!cand || !key || cand.length !== key.length) return false;
  let d = 0; for (let i = 0; i < cand.length; i++) d |= cand.charCodeAt(i) ^ key.charCodeAt(i);
  return d === 0;
}

/**
 * POST /consejero/despertar — dispara el webhook registrado (consejero_webhook_registrar)
 * para un encargo o un mensaje de chat/ICQGram. No sustituye el alta en el bot-inbox:
 * solo el aviso al momento. Auth: Bearer ADMIRA_TELEGRAM_PANEL_KEY.
 */
export async function despertarPorWebhook(request, env, deps = {}) {
  if (!panelKeyValida(request, env)) {
    return json({ ok: false, error: 'no autorizado' }, 401, { 'www-authenticate': 'Bearer realm="admira-live-despertar"' });
  }
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'json inválido' }, 400); }
  const para = sillaCanonica(b && (b.persona || b.para));
  if (!para) return json({ ok: false, error: 'persona inválida' }, 400);
  const tipo = (b && b.tipo) === 'consejero_mensaje' ? 'consejero_mensaje'
    : (b && (b.canal === 'win95' || b.canal === 'chat' || b.tipo === 'chat')) ? 'chat' : 'encargo';
  const avisos = crearAvisos(env, deps);
  const res = await avisos.avisar({
    tipo,
    id: (b && b.id) || (b && b.encargo ? 'enc-' + b.encargo : undefined),
    de: (b && b.de) || 'admira.live',
    para,
    texto: (b && (b.resumen || b.texto)) || '',
    hora: (b && b.hora) || new Date().toISOString(),
    encargo: (b && b.encargo) || null,
    canal: (b && b.canal) || null,
    url: (b && b.url) || undefined,
  });
  const despertado = !!(res && res.ok);
  const resultado = (res && res.omitido) || (despertado ? ('webhook ' + res.codigo) : ((res && (res.error || ('webhook ' + res.codigo))) || 'fallo'));
  try { console.log(JSON.stringify({ despertar: para, ok: despertado, codigo: res && res.codigo || null, resultado, encargo: (b && b.encargo) || null, canal: (b && b.canal) || null })); } catch (_) {}
  return json({ ok: true, despertado, via: despertado ? 'webhook-propio' : null, resultado, codigo: (res && res.codigo) || null, para });
}

/**
 * POST /consejero/webhook-firmar — admin (Bearer ADMIRA_TELEGRAM_PANEL_KEY).
 * Pasa el webhook de una silla a modo firma (X-Admira-Signature, HMAC-SHA256).
 * Genera un secreto de 32 bytes y lo devuelve UNA sola vez en la respuesta.
 * Nunca se registra el secreto en logs.
 */
export async function firmarWebhookPorPanel(request, env, deps = {}) {
  if (!panelKeyValida(request, env)) {
    return json({ ok: false, error: 'no autorizado' }, 401, { 'www-authenticate': 'Bearer realm="admira-live-despertar"' });
  }
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'json inválido' }, 400); }
  try {
    const r = await crearAvisos(env, deps).activarFirma({ silla: b && b.silla, url: b && b.url });
    try { console.log(JSON.stringify({ webhook_firmar: r && r.silla, ok: true, modo: 'firma', url: r && r.url })); } catch (_) {}
    return json(r);
  } catch (e) {
    const msg = String((e && e.message) || e);
    const codigo = /silla desconocida|no es válida|tiene que ser https|host no permitido|sin KV|secreto de firma/.test(msg) ? 400 : 500;
    return json({ ok: false, error: msg }, codigo);
  }
}


export const PREFIJO_SANDBOX = 'avisos-sandbox:';
function kvConPrefijo(kv, pre) {
  return {
    get: (k, t) => kv.get(pre + k, t), put: (k, v, o) => kv.put(pre + k, v, o), delete: (k) => kv.delete(pre + k),
  };
}
/* Entorno de la sandbox: KV con prefijo propio y, si hay Durable Object, la instancia
 * «sandbox» (nunca la real «consejo»). x-sandbox-limite-remitente / -par cambian el
 * anti-bucle SOLO aquí, para pruebas de carga (1..1000). */
function envSandbox(request, env) {
  const lim = (h) => { const n = Number(request.headers.get(h)); return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : undefined; };
  const e = { ADMIRA_LIVE_DESDE: kvConPrefijo(env.ADMIRA_LIVE_DESDE, PREFIJO_SANDBOX), SITIO: env.SITIO };
  if (env.BANDEJA) { e.BANDEJA = env.BANDEJA; e.BANDEJA_NOMBRE = 'sandbox'; }
  e.BANDEJA_LIMITES = { remitente: lim('x-sandbox-limite-remitente'), par: lim('x-sandbox-limite-par') };
  return e;
}
export function esClaveSandbox(request, env = {}) {
  const sk = env.AVISOS_SANDBOX_KEY;
  if (!sk || String(sk).length < 24) return false;
  const c = claveRecibida(request);
  if (!c || c.length !== sk.length) return false;
  let d = 0; for (let i = 0; i < c.length; i++) d |= c.charCodeAt(i) ^ sk.charCodeAt(i);
  return d === 0;
}
export function sandboxDe(request, env = {}) {
  const sk = env.AVISOS_SANDBOX_KEY;
  if (!sk || String(sk).length < 24 || !env.ADMIRA_LIVE_DESDE) return null;
  const c = claveRecibida(request);
  if (!c || c.length !== sk.length) return null;
  let d = 0; for (let i = 0; i < c.length; i++) d |= c.charCodeAt(i) ^ sk.charCodeAt(i);
  if (d !== 0) return null;
  const pedido = request.headers.get('x-sandbox-persona') || '';
  const persona = sillaCanonica(pedido);
  const agente = persona ? null : personaFlota(pedido);
  if (!persona && !(agente && AGENTES_FLOTA.includes(agente))) return null;
  if (agente) return {
    env: envSandbox(request, env),
    identidad: { persona: agente, machine: 'Sandbox', runtime: 'prueba', agent: `${agente}Sandbox`, tipo: 'agente', sandbox: true },
  };
  return {
    env: envSandbox(request, env),
    identidad: { persona, machine: 'Sandbox', runtime: 'prueba', agent: `${persona}Sandbox`, tipo: 'consejero', sandbox: true },
  };
}

// ctx.waitUntil: lo que sigue después de contestar (importación y plan de yokup_alta) no
// muere con la respuesta. Sin él, Cloudflare cancela las promesas pendientes al responder.
export default { fetch: (request, env, ctx) => manejar(request, env, ctx && typeof ctx.waitUntil === 'function' ? { waitUntil: (p) => ctx.waitUntil(p) } : {}) };
