import { crearReproductorIdeas, indicadorIdea } from './mac-idea.js?v=20261213-tags-arrastra';
/*
 * Macintosh 1984 en la mesa del Consejo — SmithMacMini.
 * HOY <fecha> + las 3 últimas misiones completadas (#FLT + persona).
 */
export function todayMadrid(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
}

export function isHoy(mission, day = todayMadrid()) {
  if (!mission) return false;
  const stamped = String(mission.display_day || '').slice(0, 10);
  if (stamped) return stamped === day;
  const ts = Number(mission.created_at || mission.updated_at || 0);
  if (!ts) return false;
  const ms = ts > 1e12 ? ts : ts * 1000;
  return todayMadrid(ms) === day;
}

export function seatOf(mission) {
  let persona = String(mission.persona || mission.assignee || '');
  persona = persona.replace(/GrokBot$/i, '').replace(/MacMini$/i, '').replace(/MacBook.*$/i, '').trim();
  const role = String(mission.role || '').split('·')[0].trim();
  const bits = [persona, role].filter(Boolean);
  return bits.join(' · ') || 'sin silla';
}

export const IDLE_COPY = 'HOY\n…';
export const ERROR_COPY = 'HOY\nsin cable';
export const SCREEN_JPEG = 'https://fleet.admira.live/api/grokbot/screen.jpg';
export const EVIDENCE_URL = '/api/council/evidence';
export const EVIDENCE_POLL_MS = 5000;
export const CHAIR_ALIAS = {
  'Steve Jobs': 'Jobs', Jobs: 'Jobs',
  'Steve Wozniak': 'Wozniak', Wozniak: 'Wozniak',
  'George Lucas': 'Lucas', Lucas: 'Lucas',
  'Walt Disney': 'Disney', Disney: 'Disney',
  'Elon Musk': 'Musk', Musk: 'Musk',
  'Jensen Huang': 'Huang', Huang: 'Huang',
};
export function chairAlias(persona) {
  const s = String(persona || '').trim();
  if (CHAIR_ALIAS[s]) return CHAIR_ALIAS[s];
  const last = s.split(/\s+/).pop();
  return CHAIR_ALIAS[last] || null;
}

/* La pantalla tiene tres modos, y los periféricos del dibujo son los mandos:
   el TECLADO enciende el logo de Admira y el RATÓN saca la última misión con
   detalle. Volver a pulsar devuelve a HOY. */
export const MODOS = ['hoy', 'detalle', 'logo', 'pong', 'remote', 'idea'];

/* PANTALLA DE INICIO (Carlos, 12-dic-2026): el Mac1984 del Consejo enseña SIEMPRE la playlist del hashtag #idea —
   arranca por el vídeo de la última idea y recorre las anteriores— para que se sepa en qué se trabajó lo último.
   Es otro player virtual (assets/mac-idea.js). El logo con el mosaico de las 6 pantallas sigue a un paso:
   teclado/ratón recorren idea → fichas de misión → mosaico → idea. */
export const MODO_INICIO = 'idea';

export function envolver(txt, ancho, maxLineas) {
  const palabras = String(txt == null ? '' : txt).trim().split(/\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  for (const p of palabras) {
    const cand = cur ? cur + ' ' + p : p;
    if (cand.length <= ancho) { cur = cand; continue; }
    if (cur) out.push(cur);
    if (out.length >= maxLineas) { cur = ''; break; }
    cur = p.length > ancho ? p.slice(0, ancho - 1) + '…' : p;
  }
  if (cur && out.length < maxLineas) out.push(cur);
  return out.slice(0, maxLineas);
}

export const DETALLE_ANCHO = 20;   // caracteres por línea con la tipo pequeña

export function ultimasMisiones(missions, day = todayMadrid(), n = 3) {
  return (Array.isArray(missions) ? missions : [])
    .filter((m) => m && m.status === 'resolved' && isHoy(m, day))
    .sort((a, b) => Number(b.updated_at || b.created_at || 0) - Number(a.updated_at || a.created_at || 0))
    .slice(0, n);
}

export function ultimaMision(missions, day = todayMadrid()) {
  return ultimasMisiones(missions, day, 1)[0] || null;
}


export function tituloCorto(text, max = 8) {
  const words = String(text == null ? '' : text).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'sin titulo';
  return words.slice(0, Math.max(1, Math.min(max, words.length))).join(' ');
}

/** Match counselor chair (Jobs…) against mission persona/assignee/role (…GrokBot). */
/* Agentes que se sientan en cada silla además de «<Alias>GrokBot» (consejo/estado):
   Musk → Merovingio (deepagent), Huang → Cypher. Sin esto, Musk/Huang nunca tenían
   «proyecto anterior» aunque su agente hubiera cerrado misiones. */
export const CHAIR_AGENTS = {
  Jobs: ['jobs'], Wozniak: ['wozniak'], Lucas: ['lucas'], Disney: ['disney'],
  Musk: ['musk', 'elon', 'merovingio'], Huang: ['huang', 'jensen', 'cypher'],
};
export function matchesChair(mission, alias) {
  const a = chairAlias(alias) || String(alias || '').trim();
  if (!a || !mission) return false;
  const who = [mission.persona, mission.assignee, mission.role].map((x) => String(x || '')).join(' ');
  const n = who.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const keys = CHAIR_AGENTS[a] || [a.toLowerCase()];
  return keys.some((key) => n.includes(key));
}

/** Last resolved encargo for a chair (any day). Bare id never alone: keep subject words. */
export function ultimaCerrada(missions, alias = null) {
  const rows = (Array.isArray(missions) ? missions : [])
    .filter((m) => m && m.status === 'resolved' && (!alias || matchesChair(m, alias)))
    .sort((a, b) => Number(b.updated_at || b.created_at || 0) - Number(a.updated_at || a.created_at || 0));
  return rows[0] || null;
}

export function proyectoAnteriorLineas(mission) {
  if (!mission) return ['SIN HISTORIAL', '', 'nada cerrado'];
  const id = String(mission.id || '????').replace(/^FLT-/, '');
  const frase = tituloCorto(mission.subject || mission.title || '', 8);
  const quien = seatOf(mission).split('·')[0].trim().slice(0, DETALLE_ANCHO) || '—';
  const hora = horaDe(mission);
  const day = String(mission.display_day || '').slice(0, 10);
  const fecha = day ? (day.slice(8, 10) + '-' + day.slice(5, 7)) : '';
  // doctrina «ningún número va solo»: #id + frase corta en la cabecera
  const head = ('#' + id + ' ' + frase).trim();
  return [
    'PROYECTO ANTERIOR',
    ...envolver(head, DETALLE_ANCHO, 3),
    quien + (hora ? '  ' + hora : ''),
    fecha ? ('cerrado ' + fecha) : '',
  ].filter((l, i, arr) => l || i < arr.length - 1);
}

export function missionCaptureUrl(mission) {
  if (!mission) return '';
  return String(mission.proof_image || mission.process_image || mission.live_shot || '').trim();
}

/** Pure: should mosaic avoid empty SIN SEÑAL given evidence JSON? */
export function mosaicHasWork(data) {
  if (!data || !data.ok) return false;
  if (data.image) return true;
  if (data.encargo && (data.encargo.etiqueta || data.encargo.titulo || data.encargo.numero)) return true;
  if (data.mission && (data.mission.subject || data.mission.id)) return true;
  return false;
}


function horaDe(m) {
  const ts = Number(m.updated_at || m.created_at || 0);
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .format(new Date(ts > 1e12 ? ts : ts * 1000));
  } catch (_) { return ''; }
}

// Una misión por pantalla, con su ficha entera. El ratón pasa a la siguiente y
// el teclado a la anterior (Carlos, 2026-09-19), así que la cabecera dice
// SIEMPRE por cuál vas: sin ese 2/3 no se sabe si quedan más.
export function detalleLineas(missions, day = todayMadrid(), idx = 0) {
  const rows = ultimasMisiones(missions, day);
  if (!rows.length) return ['SIN MISIONES', '', 'cerradas hoy'];
  const n = rows.length;
  const i = ((Math.trunc(idx) % n) + n) % n;
  const m = rows[i];
  const id = String(m.id || 'FLT-????').replace(/^FLT-/, '');
  const quien = seatOf(m).split('·')[0].trim().slice(0, DETALLE_ANCHO) || '—';
  const hora = horaDe(m);
  return [
    'MISION ' + (i + 1) + '/' + n,
    '#' + id + (hora ? '  ' + hora : ''),
    quien,
    '--------------------'.slice(0, DETALLE_ANCHO),
    // El asunto ya no se recorta a lo que cabe: se escribe entero y la pantalla
    // lo pasea sola (Carlos, 2026-09-19). Antes se cortaba en la cuarta línea y
    // te quedabas sin saber de qué iba la misión.
  ].concat(envolver(m.subject || m.title || '', DETALLE_ANCHO, 12));
}

export function linesFor(missions, day = todayMadrid()) {
  const rows = (Array.isArray(missions) ? missions : [])
    .filter((m) => m && m.status === 'resolved' && isHoy(m, day))
    .sort((a, b) => Number(b.updated_at || b.created_at || 0) - Number(a.updated_at || a.created_at || 0))
    .slice(0, 3);
  const head = `HOY ${day.slice(8, 10)}-${day.slice(5, 7)}`;
  if (!rows.length) return [head, 'sin FLT done'];
  return [head].concat(rows.map((m) => {
    const id = String(m.id || 'FLT-????').replace(/^FLT-/, '');
    const nick = seatOf(m).split('·')[0].trim().slice(0, 10) || '—';
    return `#${id} ${nick}`;
  }));
}

export function paintCrt(el, text) {
  if (!el) return Promise.resolve();
  // Testigo de relevo: el tecleado va letra a letra, y al pasar de ficha rápido
  // dos escrituras se pisaban sobre el mismo elemento y salía el texto a medias.
  // La última que entra manda; la anterior se retira en su siguiente tic.
  const turno = (el.__crtTurno = (el.__crtTurno || 0) + 1);
  el.textContent = '';
  // El paso se ajusta al largo para que CUALQUIER pantalla tarde lo mismo en
  // escribirse. A dos caracteres fijos, una ficha de detalle (el triple de texto
  // que «HOY») tardaba el triple y se quedaba a medias.
  const paso = Math.max(2, Math.ceil(text.length / 60));
  const t0 = Date.now();
  let i = 0;
  return new Promise((resolve) => {
    const tick = () => {
      if (el.__crtTurno !== turno) return resolve();
      // PLAZO. En una pestaña de fondo el navegador estrangula los
      // temporizadores a ~1 tic por segundo: el tecleo no acababa nunca, el
      // latido lo encontraba a medias y lo reiniciaba, así que la pantalla se
      // quedaba clavada en cuatro letras. Pasado el plazo se renuncia al efecto
      // y se escribe entera: mejor sin animación que a medias.
      if (Date.now() - t0 > 3000) { el.textContent = text; return resolve(); }
      i += paso;
      el.textContent = text.slice(0, i);
      // Antes saltaba al final en cada tic. Con fichas que no caben, eso escribía
      // la ficha por el final; ahora se lee desde arriba y al acabar la pasea
      // paseaTexto().
      el.scrollTop = 0;
      if (i >= text.length) resolve();
      else setTimeout(tick, 12);
    };
    tick();
  });
}

export async function fetchHoy(fetchImpl = fetch) {
  const res = await fetchImpl('https://api.yokup.com/fleet/missions?limit=80', { cache: 'no-store' });
  const data = await res.json();
  return data.missions || data.items || [];
}

/* #5113b — `missions?limit=80` solo trae abiertas/en curso (0 resolved), así que
   ultimaCerrada() nunca encontraba nada: ratón «SIN HISTORIAL» y mosaico sin
   último cerrado. Las cerradas se piden aparte (públicas, sin cookies de flota). */
export const CERRADAS_URL = 'https://api.yokup.com/fleet/missions?status=resolved&limit=120';
export const CERRADAS_TTL_MS = 5 * 60 * 1000;
let cerradasCache = [];
let cerradasAt = 0;
let cerradasPending = null;
export async function fetchCerradas(fetchImpl = fetch, force = false) {
  if (!force && cerradasCache.length && Date.now() - cerradasAt < CERRADAS_TTL_MS) return cerradasCache;
  if (cerradasPending) return cerradasPending;
  cerradasPending = (async () => {
    try {
      const res = await fetchImpl(CERRADAS_URL, { cache: 'no-store' });
      if (!res || !res.ok) return cerradasCache;
      const data = await res.json();
      const rows = data.missions || data.items || [];
      if (Array.isArray(rows) && rows.length) { cerradasCache = rows; cerradasAt = Date.now(); }
      return cerradasCache;
    } catch (_) { return cerradasCache; }
    finally { cerradasPending = null; }
  })();
  return cerradasPending;
}

let visible = false;
let focused = false;
// Arranca con el LOGO (Carlos, 2026-09-19): encender el Mac enseña la marca.
// Desde ahí, el ratón avanza y el teclado retrocede por las 3 últimas misiones;
// al pasarse por cualquiera de los dos extremos se vuelve al logo, así que la
// marca siempre está a un clic y nadie se queda encerrado en las fichas.
let modo = MODO_INICIO;
let detalleIdx = 0;
let misionesCache = [];
let beatTimer = null;
let lastRoot = null;
let lastFetch = fetch;
let lastText = IDLE_COPY;
let reproductorIdeas = null;
/* 13-dic-2026 (Carlos): «quitamos el segundo Mac, el que tienen en la mesa». Reversible: MAC_EN_MESA = true, o ?macmesa=1 en la
   dirección, y vuelve el Mac de la mesa. Con false el Mac de la mesa sigue montado en el DOM (el reproductor, el Pong, el modo
   remote y la vista de cerca dependen de sus elementos) pero NO se muestra: nunca recibe la clase «on» y body.sin-mac-mesa lo
   oculta también por CSS. La vista de cerca y la barra SCUMM siguen igual (mismo comportamiento que ya tenía Coetáneos). */
export const MAC_EN_MESA = (() => { try { return typeof location !== 'undefined' && /[?&]macmesa=1(?:&|$)/.test(location.search || ''); } catch (_) { return false; } })();
function mesaSinMac(root) { return mesaGeneration(root) === 'coetaneos' || !MAC_EN_MESA; }
/* Escritorio remoto SIN imagen (placa «sin actividad» / «sin captura»): Carlos, 12-dic-2026 «no veo la playlist #idea».
   Al elegir un consejero (Examinar, Preguntar, pestaña Escritorio) el Mac pasa a modo 'remote' y, si ese consejero no tiene
   captura viva, solo enseñaba una placa casi en blanco. Mientras no haya imagen de actividad, la pantalla vuelve a ser el
   player de #idea (misma clase modo-idea que la pantalla de inicio); en cuanto llega una captura real, se ve la captura. */
let remoteSinImagen = false;
export function remotoEnReposo() { return modo === 'remote' && remoteSinImagen; }

/* Ancho natural de mac-1984-mesa.png. El plano del CRT se compone en 512x342
   —los píxeles reales del Macintosh 128K— y la matriz --mac-scr lo proyecta
   sobre el tubo de ESE dibujo, a tamaño natural. --mac-k reduce el resultado al
   ancho al que la mesa esté pintando el Mac, así que la proyección sigue siendo
   exacta a cualquier resolución. La traslación de una matrix3d va en px: no hay
   forma de escribirla en % y por eso este factor se mide, no se supone. */
export const MAC_ART_W = 967;          // mac-1984-mesa.png
export const MAC_FRONT_W = 918;        // mac-1984-front.png

function fitOne(el, natural, prop) {
  if (!el) return 0;
  const w = el.clientWidth || (el.getBoundingClientRect ? el.getBoundingClientRect().width : 0) || 0;
  if (!w) return 0;                    // oculto (display:none) -> no pisamos el valor bueno
  const k = w / natural;
  el.style.setProperty(prop, String(k));
  return k;
}

export function fitScreen(root = lastRoot || (typeof document !== 'undefined' ? document : null)) {
  if (!root || !root.querySelector) return 0;
  const k = fitOne(root.querySelector('#mac-hoy-prop'), MAC_ART_W, '--mac-k');
  // TODAS las vistas frontales, no sólo la primera: cada una mide distinto (la
  // grande del centro y la pequeña de la barra SCUMM) y cada una guarda su
  // propio factor, porque la traslación de la matriz va en píxeles.
  root.querySelectorAll('.mac-hoy-front-stage').forEach((el) => fitOne(el, MAC_FRONT_W, '--mac-front-k'));
  return k;
}

function watchScreen(root) {
  const prop = root && root.querySelector ? root.querySelector('#mac-hoy-prop') : null;
  if (!prop || prop.__macFit) return;
  prop.__macFit = true;
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => fitScreen(root));
    ro.observe(prop);
    const stages = Array.from(root.querySelectorAll('.mac-hoy-front-stage'));
    stages.forEach((s) => ro.observe(s));
    [prop.querySelector('img'), ...stages.map((s) => s.querySelector('img'))].forEach((img) => {
      if (!img) return;
      ro.observe(img);
      if (!img.complete) img.addEventListener('load', () => fitScreen(root), { once: true });
    });
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', () => fitScreen(root));
  }
}

function emitScreen(root, name, detail) {
  if(root?.dispatchEvent && typeof CustomEvent!=='undefined')root.dispatchEvent(new CustomEvent(name,{detail}));
}

function aplicarModo(root) {
  if (!root || !root.querySelectorAll) return;
  // Todas las entradas (disquetera, teclado, menú) pasan por aquí. Salir del
  // escritorio invalida también selecciones y errores de imagen en vuelo.
  if (modo !== 'remote') stopRemotePoll();
  if (modo !== 'pong') paraPong();
  if (modo !== 'remote') remoteSinImagen = false;
  const reposo = remotoEnReposo();
  root.querySelectorAll('#mac-hoy-prop, .mac-hoy-front-stage').forEach((el) => {
    MODOS.forEach((m) => el.classList.toggle('modo-' + m, m === modo || (m === 'idea' && reposo)));
    el.classList.toggle('modo-remote-reposo', reposo);
  });
  remoteImgs(root).forEach((img) => {
    // No depender de reglas genéricas para las imágenes de la carcasa:
    // captura y Pong nunca deben quedar visibles simultáneamente.
    // Sin imagen de actividad (reposo) manda el player de #idea.
    if (img.style) img.style.display = modo === 'remote' && !reposo ? 'block' : 'none';
  });
  emitScreen(root,'mac-screen-mode',{mode:modo,persona:remotePersona,reposo});
  if (reproductorIdeas) reproductorIdeas.aplicar();
}

export function modoActual() { return modo; }

export function setModo(nuevo, root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (MODOS.indexOf(nuevo) < 0) return modo;
  modo = nuevo;
  if (!root) return modo;
  lastRoot = root;
  aplicarModo(root);
  if (modo !== 'logo' && modo !== 'remote' && modo !== 'pong' && modo !== 'idea') draw(root, fetchImpl);
  return modo;
}

/* ── El texto largo se pasea solo ───────────────────────────────────────────
   Una ficha entera no cabe en el tubo. En vez de recortarla, la pantalla la
   recorre de arriba abajo y vuelve, con una pausa en cada extremo para poder
   leer. Si cabe entera no se mueve: nada de movimiento gratuito. */
function paseaTexto(el) {
  if (!el) return;
  if (el.__paseo) { clearInterval(el.__paseo); el.__paseo = null; }
  el.scrollTop = 0;
  const alcance = el.scrollHeight - el.clientHeight;
  if (alcance <= 2) return;
  let dir = 1, pausa = 16;
  el.__paseo = setInterval(() => {
    if (pausa > 0) { pausa--; return; }
    el.scrollTop += dir;
    if (el.scrollTop >= alcance) { dir = -1; pausa = 16; }
    else if (el.scrollTop <= 0) { dir = 1; pausa = 16; }
  }, 90);
}

/* Todos los tubos del mismo Mac —el de la mesa, el de la vista frontal y el de
   la barra SCUMM— se escriben a la vez: son dibujos distintos del mismo cacharro
   y, si sólo se pintara uno, abrir otro lo encontraba en negro. Por CLASE y no
   por id, para que añadir una vista más no obligue a volver aquí a alargar una
   lista (que es justo lo que pasó al meter el Mac en la barra). */
const TUBOS = '.mac-hoy-crt, .mac-hoy-crt-front';
function tubos(root) {
  return root && root.querySelectorAll ? Array.from(root.querySelectorAll(TUBOS)) : [];
}

function paraPaseo(root) {
  tubos(root).forEach((el) => {
    if (el && el.__paseo) { clearInterval(el.__paseo); el.__paseo = null; }
  });
}

/* ── Pong en la pantalla, al pulsar la disquetera ───────────────────────────
   Se juega solo: es un cacharro sobre una mesa, no un mando. Las palas siguen
   la bola SÓLO cuando viene hacia ellas y con velocidad tope; si siguieran
   siempre no fallarían nunca y el peloteo no acabaría jamás. */
let pongRaf = null;
let jugador = 0;          // -1 sube, +1 baja, 0 quieto — lo mueven teclado y ratón
export function paraPong() {
  if (pongRaf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(pongRaf);
  pongRaf = null;
  jugador = 0;
}
export function mandoPong(dir) { jugador = dir; }
export function estadoPong() { return { jugando: !!pongRaf, jugador }; }

function arrancaPong(root) {
  // El juego se pinta en TODOS los tubos a la vez —la mesa y la vista frontal—
  // porque son dos dibujos del mismo Mac: si sólo se pintara en uno, abrir el
  // frontal dejaba la pantalla en negro con la partida corriendo por detrás.
  const lienzos = root && root.querySelectorAll
    ? Array.from(root.querySelectorAll('.mac-hoy-pong')).filter((c) => c && c.getContext)
    : [];
  if (!lienzos.length) return;
  const ctxs = lienzos.map((c) => c.getContext('2d'));
  const cv = lienzos[0];
  const W = cv.width, H = cv.height;
  const PW = 12, PH = 68, BOLA = 12, TOPE = 5.4, BORDE = 26;
  let izq = (H - PH) / 2, der = (H - PH) / 2;
  let bx = W / 2, by = H / 2, vx = 5, vy = 3.2, marcaI = 0, marcaD = 0;
  const saca = (hacia) => { bx = W / 2; by = H / 2; vx = 5 * hacia; vy = (Math.random() * 4 - 2) || 2; };
  const sigue = (y, objetivo) => {
    const d = objetivo - (y + PH / 2);
    return Math.max(BORDE, Math.min(H - PH - BORDE, y + Math.max(-TOPE, Math.min(TOPE, d))));
  };
  paraPong();
  const cuadro = () => {
    bx += vx; by += vy;
    if (by <= BORDE) { by = BORDE; vy = -vy; }
    if (by + BOLA >= H - BORDE) { by = H - BORDE - BOLA; vy = -vy; }
    // La pala IZQUIERDA es tuya: la mueven el teclado (arriba) y el ratón (abajo)
    // del propio dibujo. La derecha la lleva la máquina, y sólo persigue la bola
    // cuando viene hacia ella: si la siguiera siempre no fallaría nunca.
    izq = Math.max(BORDE, Math.min(H - PH - BORDE, izq + jugador * (TOPE + 1.6)));
    der = sigue(der, vx > 0 ? by : H / 2);
    const xI = BORDE + 8, xD = W - BORDE - 8 - PW;
    if (vx < 0 && bx <= xI + PW && bx >= xI - 6 && by + BOLA >= izq && by <= izq + PH) { bx = xI + PW; vx = -vx; vy += (by - (izq + PH / 2)) * 0.05; }
    if (vx > 0 && bx + BOLA >= xD && bx + BOLA <= xD + PW + 6 && by + BOLA >= der && by <= der + PH) { bx = xD - BOLA; vx = -vx; vy += (by - (der + PH / 2)) * 0.05; }
    vy = Math.max(-6, Math.min(6, vy));
    if (bx < -30) { marcaD++; saca(1); }
    if (bx > W + 30) { marcaI++; saca(-1); }

    ctxs.forEach((ctx) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#7fe28d';
      for (let y = BORDE; y < H - BORDE; y += 26) ctx.fillRect(W / 2 - 3, y, 6, 14);
      ctx.fillRect(xI, izq, PW, PH);
      ctx.fillRect(xD, der, PW, PH);
      ctx.fillRect(bx, by, BOLA, BOLA);
      ctx.font = '30px "Press Start 2P", monospace';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'right'; ctx.fillText(String(marcaI), W / 2 - 34, BORDE + 6);
      ctx.textAlign = 'left';  ctx.fillText(String(marcaD), W / 2 + 34, BORDE + 6);
    });
    pongRaf = requestAnimationFrame(cuadro);
  };
  cuadro();
}

export function alternaPong(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!root || !visible) return modo;
  lastRoot = root;
  if (modo === 'pong') { modo = MODO_INICIO; detalleIdx = 0; paraPong(); aplicarModo(root); if (focused) pintarDetalle(root); return modo; }
  modo = 'pong';
  paraPaseo(root);
  aplicarModo(root);
  pararDetalle();
  arrancaPong(root);
  return modo;
}

function textoDelModo() {
  if (modo === 'hoy') return linesFor(misionesCache).join('\n');
  return detalleLineas(misionesCache, todayMadrid(), detalleIdx).join('\n');
}

// Repinta SIN volver a la red: navegar entre fichas no debe costar una petición
// por clic. La caché la refresca draw() cada 45 s o al encender el Mac.
function repinta(root) {
  const ts = tubos(root);
  if (!ts.length) return;
  paraPaseo(root);
  lastText = textoDelModo();
  ts.forEach((t) => paintCrt(t, lastText).then(() => paseaTexto(t)));
}

export function avanzaPantalla(delta, root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!root || !visible) return modo;
  lastRoot = root;
  const n = misionesCache.length;
  if (modo === 'pong') paraPong();
  if (modo === 'idea' || modo === 'pong') {
    modo = 'detalle';
    detalleIdx = (n && delta < 0) ? n - 1 : 0;
  } else if (modo === 'logo') {
    // el mosaico es el último paso del anillo: el siguiente es la pantalla de inicio (#idea)
    modo = MODO_INICIO;
    detalleIdx = 0;
  } else if (!n) {
    // Todavía se están pidiendo: navegar a ciegas con n=1 hacía que el segundo
    // clic se desbordara y volviera al logo. Mejor no moverse hasta que lleguen.
    return modo;
  } else {
    detalleIdx += (delta >= 0 ? 1 : -1);
    if (detalleIdx >= n || detalleIdx < 0) { modo = 'logo'; detalleIdx = 0; }
  }
  aplicarModo(root);
  if (modo !== 'logo' && modo !== 'idea') {
    if (!misionesCache.length) draw(root, fetchImpl);   // primera vez: hay que pedirlas
    else repinta(root);
  }
  return modo;
}

async function draw(root, fetchImpl) {
  const ts = tubos(root);
  const prop = root.querySelector('#mac-hoy-prop');
  if (!ts.length || !prop || !visible) return;
  aplicarModo(root);
  if (modo === 'logo' || modo === 'pong' || modo === 'remote' || modo === 'idea') return;
  paraPaseo(root);
  prop.classList.add('refreshing');
  // El comodín de carga dice en qué pantalla estás: poner «HOY …» mientras se
  // pide una ficha de detalle despistaba.
  const cargando = modo === 'detalle' ? 'MISION\n…' : IDLE_COPY;
  ts.forEach((t) => { t.textContent = cargando; });
  try {
    const ms = await fetchHoy(fetchImpl);
    misionesCacheFull = Array.isArray(ms) ? ms : [];
    misionesCache = ultimasMisiones(ms);
    lastText = textoDelModo();
    // Si la pantalla ya dice exactamente eso, no se vuelve a teclear: el latido
    // de 45 s reescribía la ficha que estabas leyendo, y en una pestaña de fondo
    // —donde el navegador estrangula los temporizadores— no llegaba a acabarla
    // nunca, así que el texto se quedaba siempre a medias.
    // A la vez, no en fila: cada tubo se teclea con su propio temporizador y
    // paintCrt se rinde a los 3 s. Encadenándolos, el tercero —el de la barra—
    // empezaba con el plazo ya medio gastado y se quedaba en «HOY …».
    await Promise.all(ts.map((t) => (t.textContent !== lastText ? paintCrt(t, lastText) : null)));
    ts.forEach(paseaTexto);
  } catch (_) {
    lastText = ERROR_COPY;
    await Promise.all(ts.map((t) => paintCrt(t, ERROR_COPY)));
  }
  prop.classList.remove('refreshing');
}

/* MOSAICO DEL CONSEJO (#5109/#5113). Rejilla 3×2 en el Mac de la mesa (#mac-hoy-glass),
   modo logo. Live = SCREEN_JPEG con credentials:'include' (misma sesión que Computadora);
   si falla → evidencia (imagen aunque no live) → último cerrado yokup → placard.
   Nunca baldosa vacía «SIN SEÑAL». */
export const MOSAIC_SEATS = ['Jobs', 'Wozniak', 'Lucas', 'Disney', 'Musk', 'Huang'];
export const MOSAIC_POLL_MS = 12000;
export const MOSAIC_NO_SIGNAL = 'SIN\nSEÑAL'; // legacy; mosaico ya no pinta esto vacío
let mosaicTimer = null;
let mosaicBusy = false;
const mosaicObjectUrls = new Map(); // alias -> blob: URL
let misionesCacheFull = [];

function mosaicHost(root) {
  return root && root.querySelector ? root.querySelector('#mac-hoy-glass') : null;
}
export function buildMosaic(root = lastRoot || (typeof document !== 'undefined' ? document : null)) {
  const host = mosaicHost(root);
  if (!host) return null;
  let grid = host.querySelector('.mac-hoy-mosaic');
  if (grid) return grid;
  const doc = host.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc || !doc.createElement) return null;
  grid = doc.createElement('div');
  grid.className = 'mac-hoy-mosaic';
  grid.setAttribute('aria-hidden', 'true');
  MOSAIC_SEATS.forEach((alias) => {
    const tile = doc.createElement('div');
    tile.className = 'mac-hoy-tile';
    tile.setAttribute('data-seat', alias);
    const img = doc.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    const ns = doc.createElement('pre');
    ns.className = 'mac-hoy-tile-ns';
    ns.textContent = '';
    const name = doc.createElement('span');
    name.className = 'mac-hoy-tile-name';
    name.textContent = alias.toUpperCase();
    tile.appendChild(img); tile.appendChild(ns); tile.appendChild(name); tile.appendChild(mosaicTimeEl(doc));
    grid.appendChild(tile);
  });
  host.appendChild(grid);
  return grid;
}
function mosaicRevoke(alias) {
  const prev = mosaicObjectUrls.get(alias);
  if (prev && typeof URL !== 'undefined' && URL.revokeObjectURL) {
    try { URL.revokeObjectURL(prev); } catch (_) {}
  }
  mosaicObjectUrls.delete(alias);
}
function mosaicShow(tile, src) {
  if (!tile) return false;
  const img = tile.querySelector('img');
  if (img) img.src = src;
  tile.classList.remove('sin-senal');
  return true;
}
/** Último recurso visual: placard SVG, NUNCA el CRT vacío «SIN SEÑAL». */
function mosaicPlacard(tile, alias, title, subtitle) {
  mosaicRevoke(alias);
  mosaicSetTime(tile, null);
  return mosaicShow(tile, evidencePlacard(title || 'sin historial', subtitle || String(alias || '')));
}
/* #5114 — Imagen EN VIVO de la Computadora. Fuente real del ultradetalle/Computadora
   (assets/mac-remote.js): POST fleet.admira.live/api/grokbot/remote con
   credentials:'include' + X-Fleet-CSRF, {action:'open'|'frame'} → JSON
   {frame:{jpeg base64}}. Ese canal NO se sondea desde el mosaico: 'open' activa la
   app GrokBot en el Mac mini, borra las demás sesiones remotas del mismo usuario
   (cerraría el ultradetalle abierto) y solo sirve para la silla seleccionada en
   GrokBot (remote_selection_changed). Por eso el mosaico REUTILIZA los fotogramas
   que mac-remote.js ya recibe (evento 'mac-remote-frame') y, si no hay, pide el
   proxy pasivo GET screen.jpg (misma cookie de sesión, GET sin CSRF). */
export const LIVE_FRAME_TTL_MS = 30000;
const liveFrames = new Map(); // alias -> { src, at }
export function noteLiveFrame(persona, src, at = Date.now()) {
  const alias = chairAlias(persona) || (persona ? String(persona).trim() : '');
  if (!alias || !src) return false;
  liveFrames.set(alias, { src: String(src), at: Number(at) || Date.now() });
  return true;
}
export function liveFrameFor(alias, now = Date.now()) {
  const f = liveFrames.get(chairAlias(alias) || alias);
  return f && now - f.at <= LIVE_FRAME_TTL_MS ? f : null;
}
export function imagenRecibida(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return '';
  try {
    return 'Imagen recibida ' + new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(n));
  } catch (_) { return ''; }
}
function mosaicTimeEl(doc) {
  const t = doc.createElement('span');
  t.className = 'mac-hoy-tile-time';
  t.hidden = true;
  return t;
}
function mosaicSetTime(tile, ms) {
  const el = tile && tile.querySelector ? tile.querySelector('.mac-hoy-tile-time') : null;
  const txt = imagenRecibida(ms);
  if (tile && tile.classList && typeof tile.classList.toggle === 'function') tile.classList.toggle('en-vivo', !!txt);
  if (!el) return;
  el.textContent = txt;
  el.hidden = !txt;
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('mac-remote-frame', (e) => {
    const d = e && e.detail;
    if (d && noteLiveFrame(d.persona, d.src, d.at)) {
      const grid = mosaicHost(lastRoot || document);
      const tile = grid && grid.querySelector ? grid.querySelector('.mac-hoy-tile[data-seat="' + (chairAlias(d.persona) || d.persona) + '"]') : null;
      if (tile) { mosaicRevoke(chairAlias(d.persona)); mosaicShow(tile, d.src); mosaicSetTime(tile, d.at); }
    }
  });
}
/* Sin cookies de flota screen.jpg da 401 (y 404 a sillas sin máquina): no
   martillear cada 12 s llenando la consola; reintentar al cabo de 5 min. */
export const LIVE_BACKOFF_MS = 5 * 60 * 1000;   // persona no soportada (400)
export const LIVE_RETRY_MS = 60 * 1000;         // 401/403 (sin sesión) o 404/424/503 (silla sin escritorio abierto)
const liveBackoff = new Map(); // alias|'*' -> until ms
async function mosaicFetchLiveBlob(alias, request) {
  if (!request) return null;
  const now = Date.now();
  if ((liveBackoff.get('*') || 0) > now || (liveBackoff.get(alias) || 0) > now) return null;
  // Sin sesión de la verja (admiraGateCsrf vacío) el proxy solo daría 401.
  if (typeof window !== 'undefined' && typeof window.admiraGateCsrf === 'function') {
    let csrf = '';
    try { csrf = String(window.admiraGateCsrf() || ''); } catch (_) { csrf = ''; }
    if (!csrf) return null;
  }
  const url = SCREEN_JPEG + '?persona=' + encodeURIComponent(alias) + '&t=' + now;
  try {
    const r = await request(url, { credentials: 'include', cache: 'no-store' });
    if (r && (r.status === 401 || r.status === 403)) liveBackoff.set('*', now + LIVE_RETRY_MS);
    else if (r && r.status === 400) liveBackoff.set(alias, now + LIVE_BACKOFF_MS);
    else if (r && (r.status === 404 || r.status === 424 || r.status >= 500)) liveBackoff.set(alias, now + LIVE_RETRY_MS);
    if (!r || !r.ok) return null;
    const ct = String((r.headers && r.headers.get && r.headers.get('content-type')) || '');
    if (ct && /json|text\//i.test(ct)) return null;
    if (ct && !/image\//i.test(ct) && !/octet-stream/i.test(ct)) return null;
    const blob = await r.blob();
    if (!blob || blob.size < 64) return null;
    if (blob.type && /json|text\//i.test(blob.type)) return null;
    return blob;
  } catch (_) { return null; }
}
function mosaicShowBlob(tile, alias, blob) {
  mosaicRevoke(alias);
  if (typeof URL === 'undefined' || !URL.createObjectURL) return false;
  const obj = URL.createObjectURL(blob);
  mosaicObjectUrls.set(alias, obj);
  return mosaicShow(tile, obj);
}
function mosaicEvidenceTitle(data, alias) {
  const enc = data && data.encargo;
  const mis = data && data.mission;
  const raw = (enc && (enc.etiqueta || enc.titulo)) || (mis && mis.subject) || '';
  const frase = tituloCorto(raw, 8);
  if (enc && enc.numero != null && frase && frase !== 'sin titulo') return '#' + enc.numero + ' ' + frase;
  if (mis && mis.id && frase && frase !== 'sin titulo') {
    const id = String(mis.id).replace(/^FLT-/, '');
    return '#' + id + ' ' + frase;
  }
  if (frase && frase !== 'sin titulo') return frase;
  return 'ultimo trabajo';
}
// 0º fotograma vivo del ultradetalle (evento mac-remote-frame, <30 s)
// 1º SCREEN_JPEG con credentials (misma sesión que Computadora / remote)
// 2º evidencia (imagen aunque live=false = último trabajo)
// 3º placard con metadatos / misión cerrada
// NUNCA baldosa vacía SIN SEÑAL.
async function mosaicTile(tile, alias, request) {
  // 0º fotograma vivo que el ultradetalle/Computadora (mac-remote.js) ya recibió
  const live = liveFrameFor(alias);
  if (live) {
    mosaicRevoke(alias);
    mosaicShow(tile, live.src);
    mosaicSetTime(tile, live.at);
    return true;
  }
  const blob = await mosaicFetchLiveBlob(alias, request);
  if (blob && mosaicShowBlob(tile, alias, blob)) { mosaicSetTime(tile, Date.now()); return true; }
  mosaicSetTime(tile, null);

  const url = EVIDENCE_URL + '?persona=' + encodeURIComponent(alias) + '&t=' + Date.now();
  let data = null;
  try {
    const r = await request(url, { cache: 'no-store', credentials: 'include', headers: { accept: 'application/json' } });
    data = await r.json().catch(() => null);
  } catch (_) { data = null; }

  if (data && data.ok && data.image) {
    mosaicRevoke(alias);
    const src = data.image + (String(data.image).includes('?') ? '&' : '?') + 't=' + Date.now();
    return mosaicShow(tile, src);
  }

  // Última misión cerrada de esa silla (yokup, pública): su captura gana a un
  // placard de texto; si no hay captura, el placard de la evidencia en curso.
  let closed = null;
  try { closed = ultimaCerrada(await fetchCerradas(request), alias); } catch (_) { closed = null; }
  const cap = closed ? missionCaptureUrl(closed) : '';
  if (cap) {
    mosaicRevoke(alias);
    return mosaicShow(tile, cap);
  }

  if (mosaicHasWork(data)) {
    const sub = formatCaptureAt(data.capturedAt) || (data.live ? 'en curso' : 'cerrado');
    return mosaicPlacard(tile, alias, mosaicEvidenceTitle(data, alias), sub);
  }

  if (closed) {
    const day = String(closed.display_day || '').slice(0, 10);
    const sub = day ? ('cerrado ' + day.slice(8, 10) + '-' + day.slice(5, 7)) : 'cerrado';
    const id = String(closed.id || '').replace(/^FLT-/, '');
    const title = ('#' + id + ' ' + tituloCorto(closed.subject || closed.title || '', 6)).trim();
    return mosaicPlacard(tile, alias, title, sub);
  }

  return mosaicPlacard(tile, alias, 'sin historial', alias);
}
export function refreshMosaic(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!visible || modo !== 'logo' || mosaicBusy) return Promise.resolve(false);
  if (typeof document !== 'undefined' && document.hidden) return Promise.resolve(false);
  const grid = buildMosaic(root);
  const request = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!grid || !request) return Promise.resolve(false);
  mosaicBusy = true;
  const tiles = Array.from(grid.querySelectorAll('.mac-hoy-tile'));
  return Promise.all(tiles.map((t) => mosaicTile(t, t.getAttribute('data-seat'), request)))
    .then(() => true)
    .finally(() => { mosaicBusy = false; });
}
export function startMosaic(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!buildMosaic(root)) return false;
  if (!mosaicTimer) mosaicTimer = setInterval(() => refreshMosaic(lastRoot, lastFetch), MOSAIC_POLL_MS);
  root.addEventListener && root.addEventListener('mac-screen-mode', (e) => {
    if (e.detail && e.detail.mode === 'logo') refreshMosaic(lastRoot, lastFetch);
  });
  const prop = root.querySelector('#mac-hoy-prop');
  if (prop && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => { if (prop.classList.contains('on')) refreshMosaic(lastRoot, lastFetch); })
      .observe(prop, { attributes: true, attributeFilter: ['class'] });
  }
  return true;
}

/* Vista de cerca (#5110/#5113). El tubo frontal usa la MISMA celda que el mosaico
   (mosaicTile): live con credentials, evidencia/último cerrado, placard — nunca
   SIN SEÑAL vacío. Con consejero elegido, una sola; si no, las seis. */
let detalleTimer = null;
let detalleGen = 0;

function detalleHost(root) {
  return root && root.querySelector ? root.querySelector('#mac-hoy-pantalla') : null;
}

function pararDetalle() {
  detalleGen++;
  if (detalleTimer) { clearInterval(detalleTimer); detalleTimer = null; }
}

function celdaPantalla(doc, alias) {
  const tile = doc.createElement('div');
  tile.className = 'mac-hoy-tile';
  if (alias) tile.setAttribute('data-seat', alias);
  tile.setAttribute('role', 'button');
  tile.tabIndex = 0;
  tile.setAttribute('aria-label', alias ? ('Abrir computadora de ' + alias) : 'sin historial');
  const img = doc.createElement('img');
  img.alt = alias ? ('Pantalla de ' + alias) : '';
  img.decoding = 'async';
  const ns = doc.createElement('pre');
  ns.className = 'mac-hoy-tile-ns';
  ns.textContent = '';
  const name = doc.createElement('span');
  name.className = 'mac-hoy-tile-name';
  name.textContent = alias ? alias.toUpperCase() : '';
  tile.appendChild(img); tile.appendChild(ns); tile.appendChild(name); tile.appendChild(mosaicTimeEl(doc));
  if (alias) {
    const abrir = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      if (typeof window !== 'undefined' && window.MacRemote && window.MacRemote.open) window.MacRemote.open(alias);
    };
    tile.addEventListener('click', abrir);
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') abrir(e); });
  }
  return tile;
}

export function pintarPantallaCrt(host, opts = {}) {
  if (!host || !host.ownerDocument || !host.ownerDocument.createElement) return false;
  const doc = host.ownerDocument;
  const raw = opts.persona == null ? '' : String(opts.persona).trim();
  const alias = raw ? chairAlias(raw) : '';
  const sillas = !raw ? MOSAIC_SEATS.slice() : (alias ? [alias] : []);
  const firma = (sillas.length === 1 ? 'una:' + sillas[0] : (sillas.length ? 'mosaico' : 'sin'));
  if (host.getAttribute('data-firma') !== firma) {
    host.textContent = '';
    host.classList.add('mac-hoy-mosaic', 'mac-hoy-mosaic-frente');
    host.setAttribute('data-tipo', sillas.length === 1 ? 'una' : 'mosaico');
    host.setAttribute('data-firma', firma);
    const celdas = sillas.length ? sillas : [null];
    celdas.forEach((s) => host.appendChild(celdaPantalla(doc, s)));
  }
  const request = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const tiles = host.querySelectorAll ? Array.from(host.querySelectorAll('.mac-hoy-tile')) : (host.children || []);
  Array.from(tiles).forEach((t) => {
    const seat = t.getAttribute && t.getAttribute('data-seat');
    if (seat && request) mosaicTile(t, seat, request);
    else mosaicPlacard(t, seat || 'mesa', 'sin historial', '');
  });
  return true;
}

function pintarDetalle(root) {
  const front = root && root.querySelector ? root.querySelector('#mac-hoy-front') : null;
  const host = detalleHost(root);
  if (!front || !host || !front.classList || !front.classList.contains('on') || modo === 'pong' || modo === 'idea') {
    pararDetalle();
    return;
  }
  const token = ++detalleGen;
  if (detalleTimer) { clearInterval(detalleTimer); detalleTimer = null; }
  const paso = () => {
    if (token !== detalleGen) return;
    const persona = (modo === 'remote' && remotePersona) ? remotePersona : null;
    pintarPantallaCrt(host, { persona, fetchImpl: lastFetch });
  };
  paso();
  detalleTimer = setInterval(paso, MOSAIC_POLL_MS);
}

export function isVisible() { return visible; }
export function isFocused() { return focused; }

let remoteTimer = null;
let remotePersona = null;
let remoteGeneration = 0;

function remoteImgs(root) {
  return root && root.querySelectorAll ? Array.from(root.querySelectorAll('.mac-hoy-remote')) : [];
}

function stopRemotePoll() {
  remoteGeneration++;
  if (remoteTimer) { clearInterval(remoteTimer); remoteTimer = null; }
}

const lastRemoteFrames = new Map();
export function remoteErrorMessage(code) {
  const messages={
    session_expired:'Inicia sesión para abrir el escritorio.',
    desktop_draft_present:'Hay un borrador en GrokBot. No se ha cambiado de consejero.',
    desktop_busy:'GrokBot está ocupado. Vuelve a intentarlo.',
    desktop_application_not_running:'GrokBot no está abierto en el Mac Mini.',
    desktop_accessibility_required:'Falta el permiso de Accesibilidad del puente en el Mac Mini.',
    desktop_selection_mismatch:'No se pudo confirmar el consejero en GrokBot.',
    unsupported_persona:'Este consejero aún no tiene escritorio conectado.',
    capture_unavailable:'No se ha podido cargar la captura. El chat tiene una conexión independiente.'
  };
  return messages[code]||'No se pudo abrir el escritorio. Reintenta la conexión con GrokBot.';
}
function remoteStatus(root,alias,code,message,retry=false){
  emitScreen(root,'mac-remote-status',{persona:alias,code,message,retry,lastFrameAt:lastRemoteFrames.get(alias)?.at||null});
}
function paintRemoteError(root, alias, code='capture_unavailable') {
  const frame=lastRemoteFrames.get(alias);
  if(!frame){
    // Keep the selected desktop clickable when the passive preview fails.
    // Ultradetail has its own authenticated capture and must not be closed by it.
    if(code!=='capture_unavailable'){modo='hoy';aplicarModo(root);}
    const msg='CAPTURA\nNO DISPONIBLE\n'+String(alias||'SILLA').toUpperCase().slice(0,12);
    lastText=msg;tubos(root).forEach(t=>paintCrt(t,msg));
  }
  remoteStatus(root,alias,code,(frame?'Imagen anterior · ':'')+remoteErrorMessage(code),true);
}

export function remoteSeat() { return remotePersona; }

/* Cambia «hay / no hay imagen de actividad» y repinta solo si cambia (el sondeo corre cada 5 s). */
function fijarRemotoSinImagen(root, valor) {
  const v = !!valor;
  if (remoteSinImagen === v) return;
  remoteSinImagen = v;
  if (modo === 'remote') aplicarModo(root);
}

export function evidencePlacard(title, subtitle = '') {
  const esc = (v) => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const head = esc(String(title || 'sin actividad').slice(0, 40));
  const sub = esc(String(subtitle || '').slice(0, 48));
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="342"><rect width="100%" height="100%" fill="#1a1208"/><text x="50%" y="46%" fill="#c8a060" font-family="Menlo,monospace" font-size="26" text-anchor="middle">' + head + '</text><text x="50%" y="62%" fill="#886633" font-family="Menlo,monospace" font-size="14" text-anchor="middle">' + sub + '</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function formatCaptureAt(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return '';
  try {
    return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(n));
  } catch (_) { return ''; }
}

export async function mostrarProyectoAnterior(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch, persona = remotePersona) {
  if (!root || !visible) return false;
  lastRoot = root;
  lastFetch = fetchImpl;
  const request = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  const alias = chairAlias(persona) || (persona ? String(persona) : null);
  paraPong();
  paraPaseo(root);
  stopRemotePoll();
  let cerradas = [];
  try { if (request) cerradas = await fetchCerradas(request); } catch (_) { cerradas = []; }
  const closed = ultimaCerrada(cerradas, alias);
  if (!closed) {
    // Sin selección: el mosaico ya lleva el último trabajo por silla
    if (!alias && modo === 'logo') {
      refreshMosaic(root, fetchImpl);
      return true;
    }
    modo = 'detalle';
    aplicarModo(root);
    lastText = ['SIN HISTORIAL', '', (alias || 'consejo').slice(0, DETALLE_ANCHO), 'nada cerrado'].join('\n');
    tubos(root).forEach((t) => paintCrt(t, lastText));
    return false;
  }
  const cap = missionCaptureUrl(closed);
  const frase = tituloCorto(closed.subject || closed.title || '', 8);
  const id = String(closed.id || '').replace(/^FLT-/, '');
  const label = ('#' + id + ' ' + frase).trim();
  if (cap) {
    if (alias) remotePersona = alias;
    else remotePersona = chairAlias(closed.persona) || chairAlias(String(closed.role || '').split('·').pop()) || remotePersona;
    modo = 'remote';
    remoteSinImagen = false;
    aplicarModo(root);
    fitScreen(root);
    remoteImgs(root).forEach((img) => {
      img.crossOrigin = 'anonymous';
      img.src = cap;
      img.alt = label;
      if (img.style) img.style.display = 'block';
    });
    lastRemoteFrames.set(remotePersona || 'prev', { url: cap, at: Date.now(), label });
    remoteStatus(root, remotePersona || alias || 'prev', 'frame', label + ' · proyecto anterior');
    return true;
  }
  modo = 'detalle';
  detalleIdx = 0;
  aplicarModo(root);
  lastText = proyectoAnteriorLineas(closed).join('\n');
  tubos(root).forEach((t) => paintCrt(t, lastText).then(() => paseaTexto(t)));
  return true;
}

export function showRemote(persona, root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!root) return false;
  lastRoot = root;
  lastFetch = fetchImpl;
  const alias = chairAlias(persona);
  paraPong();
  paraPaseo(root);
  stopRemotePoll();
  if (!alias) {
    if (!visible) setVisible(true, root, fetchImpl);
    paintRemoteError(root, persona, 'unsupported_persona');
    return false;
  }
  remotePersona = alias;
  modo = 'remote';
  // Sin captura anterior de este consejero (o la anterior era una placa), mientras conecta se ve #idea y no una pantalla en blanco.
  const anterior = lastRemoteFrames.get(alias);
  remoteSinImagen = !anterior || !!anterior.reposo;
  if (!visible) setVisible(true, root, fetchImpl);
  // Encender el Mac no aplica el modo: también el PRIMER Examinar debe
  // sustituir el logo por la captura en las tres superficies.
  aplicarModo(root);
  fitScreen(root);
  const generation = remoteGeneration;
  const isCurrent = () => generation === remoteGeneration && remotePersona === alias && modo === 'remote';
  remoteStatus(root, alias, 'connecting', 'Buscando evidencia de ' + alias + '…');
  const previous = lastRemoteFrames.get(alias);
  remoteImgs(root).forEach(img => {
    img.crossOrigin = 'anonymous';
    if (previous) img.src = previous.url;
    else if (img.removeAttribute) img.removeAttribute('src');
  });
  let loading = false;
  const showUrl = (url, meta) => {
    loading = false;
    if (!isCurrent()) return;
    lastRemoteFrames.set(alias, { url, at: meta?.capturedAt || Date.now(), label: meta?.label || '', reposo: !!meta?.reposo });
    remoteImgs(root).forEach(img => {
      img.src = url;
      img.alt = meta?.alt || ('Pantalla de ' + alias);
      if (img.style) img.style.display = meta?.reposo ? 'none' : 'block';   // la placa «sin actividad» no tapa el player de #idea
    });
    const hora = formatCaptureAt(meta?.capturedAt);
    fijarRemotoSinImagen(root, !!meta?.reposo);
    remoteStatus(root, alias, meta?.code || 'frame', meta?.message || (hora ? ('Captura ' + hora + ' Madrid') : ('Evidencia de ' + alias)));
  };
  const showIdle = (label, detail) => {
    const url = evidencePlacard(label, detail || '');
    showUrl(url, { label, code: label === 'sin actividad' ? 'idle' : 'waiting', message: detail ? (label + ' · ' + detail) : label, alt: label, capturedAt: Date.now(), reposo: true });
  };
  const tick = () => {
    if (!isCurrent() || loading || (typeof document !== 'undefined' && document.querySelector('.mac-ultra'))) return;
    const request = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!request) { showIdle('sin actividad', 'sin red'); return; }
    loading = true;
    const url = EVIDENCE_URL + '?persona=' + encodeURIComponent(alias) + '&t=' + Date.now();
    Promise.resolve()
      .then(() => request(url, { cache: 'no-store', headers: { accept: 'application/json' } }))
      .then(async response => {
        const data = await response.json().catch(() => null);
        if (!isCurrent()) { loading = false; return; }
        if (!response.ok || !data?.ok) {
          loading = false;
          showIdle('sin actividad', data?.error || ('HTTP ' + response.status));
          return;
        }
        if (!data.live) {
          showIdle('sin actividad', data.encargo ? String(data.encargo.etiqueta || '') : '');
          return;
        }
        if (!data.image) {
          const ref = data.encargo?.etiqueta || data.mission?.id || 'encargo vivo';
          showIdle('sin captura', ref);
          return;
        }
        const imgUrl = data.image + (data.image.includes('?') ? '&' : '?') + 't=' + Date.now();
        const hora = formatCaptureAt(data.capturedAt);
        const accept = () => showUrl(imgUrl, {
          capturedAt: data.capturedAt,
          label: 'evidencia',
          code: 'frame',
          message: hora ? ('Captura ' + hora + ' Madrid') : ('Evidencia de ' + alias),
          alt: 'Evidencia de ' + alias,
        });
        const fail = () => { loading = false; if (isCurrent()) showIdle('sin captura', 'imagen rota'); };
        if (typeof Image === 'function') {
          const next = new Image();
          next.crossOrigin = 'anonymous';
          next.onload = accept;
          next.onerror = fail;
          next.src = imgUrl;
        } else accept();
      })
      .catch(() => { loading = false; if (isCurrent()) showIdle('sin actividad', 'sin cable'); });
  };
  remoteImgs(root).forEach(img => {
    img.onerror = () => { if (isCurrent() && !String(img.src || '').startsWith('data:')) showIdle('sin captura', 'imagen rota'); };
  });
  if (!remoteImgs(root).length) return true;
  tick();
  remoteTimer = setInterval(tick, EVIDENCE_POLL_MS);
  return true;
}

export function clearRemote(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  stopRemotePoll();
  remotePersona = null;
  if (!root) return;
  lastRoot = root;
  lastFetch = fetchImpl;
  if (modo === 'remote') {
    modo = MODO_INICIO;
    aplicarModo(root);
    if (visible) draw(root, fetchImpl);
  }
}

function mesaGeneration(root) {
  const el = root && root.querySelector && root.querySelector('.council-image');
  return (el && el.getAttribute && el.getAttribute('data-generation')) || 'leyendas';
}

export function closeFront(root = lastRoot || (typeof document !== 'undefined' ? document : null)) {
  focused = false;
  pararDetalle();
  const el = root && root.querySelector('#mac-hoy-front');
  if (el) el.classList.remove('on');
}

export function openFront(root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  /* En Coetáneos el Mac de la mesa está oculto, pero el frente (lista de hoy) puede abrirse. */
  if (!root || (!visible && !mesaSinMac(root))) return false;
  if (mesaSinMac(root) && !visible) {
    visible = true;
    lastRoot = root;
    lastFetch = fetchImpl;
  }
  lastRoot = root;
  lastFetch = fetchImpl;
  focused = true;
  const el = root.querySelector('#mac-hoy-front');
  if (el) el.classList.add('on');
  fitScreen(root);                // el escenario frontal medía 0 mientras estaba oculto
  if (modo === 'pong' || modo === 'idea') pararDetalle();
  if (modo === 'pong') { arrancaPong(root); return true; }   // el lienzo frontal acaba de aparecer
  const front = root.querySelector('#mac-hoy-crt-front');
  if (front) paintCrt(front, lastText).then(() => paseaTexto(front));
  draw(root, fetchImpl);
  pintarDetalle(root);
  return true;
}

export function setVisible(on, root = lastRoot || (typeof document !== 'undefined' ? document : null), fetchImpl = lastFetch) {
  if (!root) return false;
  lastRoot = root;
  lastFetch = fetchImpl;
  const prop = root.querySelector('#mac-hoy-prop');
  const btn = root.querySelector('#btn-mostrar');
  visible = !!on;
  const enMesa = !mesaSinMac(root);
  if (prop) prop.classList.toggle('on', visible && enMesa);
  if (btn) btn.classList.toggle('active', visible && enMesa);
  if (!visible) { stopRemotePoll(); remotePersona = null; modo = MODO_INICIO; detalleIdx = 0; paraPong(); paraPaseo(root); aplicarModo(root); closeFront(root); }
  if (visible) {
    fitScreen(root);              // oculto medía 0: el encaje se rehace al mostrarlo
    if (modo !== 'remote') draw(root, fetchImpl);
    if (!beatTimer) beatTimer = setInterval(() => { if (modo !== 'remote') draw(lastRoot, lastFetch); }, 45000);
  } else if (beatTimer) {
    clearInterval(beatTimer);
    beatTimer = null;
  }
  return visible;
}

export function toggle(root, fetchImpl) {
  root = root || lastRoot || (typeof document !== 'undefined' ? document : null);
  if (mesaSinMac(root)) {
    lastRoot = root;
    if (fetchImpl) lastFetch = fetchImpl;
    if (focused) { closeFront(root); visible = false; return false; }
    return openFront(root, fetchImpl || lastFetch);
  }
  return setVisible(!visible, root, fetchImpl);
}

export function boot(root = document, fetchImpl = fetch) {
  const prop = root.querySelector('#mac-hoy-prop');
  if (!prop) return;
  lastRoot = root;
  lastFetch = fetchImpl;
  try { const cuerpo = (root.ownerDocument || root).body; if (cuerpo && cuerpo.classList) cuerpo.classList.toggle('sin-mac-mesa', !MAC_EN_MESA); } catch (_) {}
  setVisible(false, root, fetchImpl);
  fitScreen(root);
  watchScreen(root);
  startMosaic(root, fetchImpl);   // #5109 mosaico del Consejo en la mesa
  // Pantalla de inicio: el player virtual de #idea corre aunque el Mac de la mesa esté apagado, porque el de la barra
  // SCUMM siempre está a la vista. Solo mueve las pantallas que se ven.
  if (root.querySelector('.mac-hoy-idea-plano')) {
    const doc = root.ownerDocument || root;
    reproductorIdeas = crearReproductorIdeas({
      document: doc,
      fetchImpl,
      modoIdea: (pl) => { const st = pl.closest && pl.closest('#mac-hoy-prop, .mac-hoy-front-stage'); return !st || st.classList.contains('modo-idea'); },
    }).arrancar();
    aplicarModo(root);
  }
  root.addEventListener && root.addEventListener('mac-screen-mode', () => { if (focused) pintarDetalle(root); });
  // El Mac de la barra SCUMM está SIEMPRE a la vista, así que sus mandos tienen
  // que valer también con el Mac de la mesa apagado: lo encienden y siguen. Los
  // de la mesa y los de la vista grande no lo necesitan —si está apagado, no se
  // ven—, y por eso se distingue por dónde se ha pulsado.
  const enLaBarra = (el) => !!(el && el.closest && el.closest('.mac-scumm'));
  const enciende = (el) => {
    if (visible) return true;
    if (!enLaBarra(el)) return false;
    setVisible(true, root, fetchImpl);
    return true;
  };
  root.querySelectorAll('#mac-hoy-glass, .mac-scumm-glass').forEach((glass) => {
    glass.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!enciende(glass)) return;
      if (modo === 'remote' && typeof window !== 'undefined' && window.MacRemote) { window.MacRemote.open(); return; }
      openFront(root, fetchImpl);
    });
  });
  // Los periféricos del dibujo son los mandos de la pantalla. Pulsar de nuevo
  // el mismo devuelve a HOY, así que nunca se queda uno atrapado en un modo.
  // Los dos periféricos cambian de oficio según lo que haya en pantalla: con el
  // Pong puesto JUEGAN (mantener pulsado mueve la pala) y fuera de él pasan de
  // misión. Avanzar y retroceder es cosa del detalle, no del juego
  // (Carlos, 2026-09-19).
  const mando = (sel, delta) => {
    root.querySelectorAll(sel).forEach((el) => {
      const empuja = (e) => {
        if (!visible || modo !== 'pong') return;
        e.preventDefault();
        jugador = delta;                       // ratón (+1) baja, teclado (-1) sube
      };
      const suelta = () => { if (jugador === delta) jugador = 0; };
      // Un clic de ratón no debe dejar el botón con el foco: si luego se pulsa
      // una tecla, el navegador lo pintaría con su marco encima del dibujo.
      el.addEventListener('mouseup', () => { try { el.blur(); } catch (e) {} });
      el.addEventListener('pointerdown', empuja);
      el.addEventListener('pointerup', suelta);
      el.addEventListener('pointerleave', suelta);
      el.addEventListener('pointercancel', suelta);
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!enciende(el)) return;
        if (modo === 'pong') return;           // jugando no se navega
        avanzaPantalla(delta, root, fetchImpl);
      });
    });
  };
  // Por CLASE: la mesa, la vista grande y el de la barra llevan las mismas y se
  // enganchan los tres de una vez.
  // #5113: el RATÓN enseña el proyecto anterior (última cerrada) de la silla
  // seleccionada; el TECLADO sigue pasando fichas de detalle. En Pong ambos mueven pala.
  root.querySelectorAll('.mac-hoy-mouse, .mac-hoy-front-mouse').forEach((el) => {
    const empuja = (e) => {
      if (!visible || modo !== 'pong') return;
      e.preventDefault();
      jugador = +1;
    };
    const suelta = () => { if (jugador === +1) jugador = 0; };
    el.addEventListener('mouseup', () => { try { el.blur(); } catch (e) {} });
    el.addEventListener('pointerdown', empuja);
    el.addEventListener('pointerup', suelta);
    el.addEventListener('pointerleave', suelta);
    el.addEventListener('pointercancel', suelta);
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!enciende(el)) return;
      if (modo === 'pong') return;
      mostrarProyectoAnterior(root, fetchImpl, remotePersona);
    });
  });
  mando('.mac-hoy-keys, .mac-hoy-front-keys', -1);     // teclado -> anterior  · pala arriba
  // Y con el teclado de verdad, que para eso es un Pong. Nunca mientras se
  // escribe en un campo: ahí las flechas son del texto.
  if (typeof document !== 'undefined' && !document.__macTeclas) {
    document.__macTeclas = true;
    const esCampo = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    document.addEventListener('keydown', (e) => {
      if (modo !== 'pong' || !visible || esCampo(e.target)) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { jugador = -1; e.preventDefault(); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { jugador = 1; e.preventDefault(); }
    });
    document.addEventListener('keyup', (e) => {
      if (['ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S'].includes(e.key)) jugador = 0;
    });
  }
  // Las disqueteras —la de la mesa, la del frontal y la de la barra— meten y
  // sacan el disco.
  root.querySelectorAll('.mac-hoy-floppy, .mac-hoy-front-floppy').forEach((disq) => {
    disq.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!enciende(disq)) return;
      alternaPong(root, fetchImpl);
    });
  });
  montarControlesIdea(root, enciende);
  montarRotuloYPantallaCompleta(root);
  montarEquipoIdea(root);
  montarBarraPestanas(root);
  montarCajaTags(root);
  const front = root.querySelector('#mac-hoy-front');
  const close = root.querySelector('#mac-hoy-front-close');
  if (close) close.addEventListener('click', (e) => { e.stopPropagation(); closeFront(root); });
  if (front) front.addEventListener('click', (e) => { if (e.target === front) closeFront(root); });
  const video = root.getElementById && root.getElementById('presentation-video');
  if (video) {
    video.addEventListener('play', () => { if (prop) prop.style.visibility = 'hidden'; closeFront(root); });
    video.addEventListener('pause', () => { if (prop) prop.style.visibility = ''; });
    video.addEventListener('ended', () => { if (prop) prop.style.visibility = ''; });
  }
}

/* ── Controles del Mac pequeño del PREVIEW para la playlist #idea (Carlos, 13-dic-2026) ─────────
   «en el mac pequeño hay que poner una flecha a cada lado para pasar al siguiente contenido o al previo y al pulsar el
   ratón hacemos pausa y al pulsar el teclado hacemos Mute».
   · Flechas ◀ ▶ a los lados del Mac: idea anterior / siguiente. El rótulo IDEA k/n se actualiza en las 3 pantallas
     (un solo reproductor: mesa, vista de cerca y PREVIEW comparten posición, pausa y mute).
   · Ratón dibujado del Mac pequeño: pausa / reanuda. Teclado dibujado: quita / pone el mute (arranca muteado).
   Solo mandan cuando el Mac pequeño enseña #idea (modo idea o escritorio remoto sin imagen); en otro caso el ratón y el
   teclado siguen haciendo lo de siempre. La pantalla no se toca: su clic / doble clic sigue abriendo en grande. */
export function ideaEnPantallaBarra(root = lastRoot || (typeof document !== 'undefined' ? document : null)) {
  const st = root && root.querySelector && root.querySelector('.mac-scumm-stage');
  return !!(st && st.classList && st.classList.contains('modo-idea'));
}

function montarControlesIdea(root, enciende) {
  const barra = root.querySelector && root.querySelector('#mac-scumm');
  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!barra || !doc || barra.__ideaControles) return;
  barra.__ideaControles = true;
  const flecha = (delta, simbolo, texto) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'mac-idea-flecha ' + (delta < 0 ? 'mac-idea-flecha-ant' : 'mac-idea-flecha-sig');
    b.textContent = simbolo;
    b.title = texto;
    b.setAttribute('aria-label', texto);
    b.hidden = true;
    b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const rep = reproductorIdeas;
      if (!rep) return;
      if (delta < 0) rep.anterior(); else rep.siguiente();
      try { b.blur(); } catch (_) {}
    });
    stage.appendChild(b);   // dentro del dibujo del Mac: las flechas quedan pegadas a sus lados a cualquier tamaño
    return b;
  };
  const stage = barra.querySelector('.mac-scumm-stage') || barra;
  // Indicador breve de estado, legible, sobre la esquina superior de la pantalla del Mac pequeño.
  const estado = doc.createElement('span');
  estado.className = 'mac-idea-estado';
  estado.setAttribute('aria-hidden', 'true');
  estado.hidden = true;
  stage.appendChild(estado);
  const ant = flecha(-1, '◀', '#idea anterior');
  const sig = flecha(1, '▶', '#idea siguiente');
  const raton = barra.querySelector('.mac-hoy-front-mouse');
  const teclado = barra.querySelector('.mac-hoy-front-keys');
  const tituloRaton = raton ? raton.getAttribute('title') : null;
  const tituloTeclado = teclado ? teclado.getAttribute('title') : null;
  // En captura, antes que los mandos de siempre (que escuchan en burbuja): así no cambian de misión ni de proyecto.
  const mando = (el, accion) => {
    if (!el) return;
    el.addEventListener('click', (e) => {
      if (!ideaEnPantallaBarra(root) || !reproductorIdeas) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (!enciende(el)) return;
      accion(reproductorIdeas);
      try { el.blur(); } catch (_) {}
    }, true);
  };
  mando(raton, (rep) => rep.alternarPausa());
  mando(teclado, (rep) => rep.alternarMute());
  const refrescar = () => {
    const on = ideaEnPantallaBarra(root) && !!reproductorIdeas;
    ant.hidden = !on; sig.hidden = !on;
    const rep = reproductorIdeas;
    barra.classList.toggle('con-controles-idea', on);
    estado.hidden = !on;
    if (on && rep) {
      const txt = indicadorIdea(rep.pausado, rep.mudo);
      if (estado.textContent !== txt) estado.textContent = txt;
      estado.classList.toggle('en-pausa', !!rep.pausado);
    }
    if (raton) { const t = on && rep ? (rep.pausado ? 'Ratón · reanudar el vídeo #idea' : 'Ratón · pausar el vídeo #idea') : tituloRaton; if (t) raton.setAttribute('title', t); }
    if (teclado) { const t = on && rep ? (rep.mudo ? 'Teclado · quitar el mute' : 'Teclado · poner el mute') : tituloTeclado; if (t) teclado.setAttribute('title', t); }
  };
  root.addEventListener && root.addEventListener('mac-screen-mode', refrescar);
  barra.addEventListener('click', () => setTimeout(refrescar, 0));
  const tRefresco = setInterval(refrescar, 1000);
  if (tRefresco && typeof tRefresco.unref === 'function') tRefresco.unref();
  refrescar();
}


/* ── Rótulo de #idea FUERA de la pantalla y monitor a PANTALLA COMPLETA (Carlos, 13-dic-2026) ─────────
   «la referencia que aparece en la pantalla la sacamos fuera para que no nos manche la imagen lo ponemos donde ahora esta
   sin actividad - imagen recibida y al hacer doble click en la pantalla se abre el monitor del Mac1984 a pantalla completa
   y con el boton esc o doble clic otra vez volvemos atrás».
   · El rótulo «ULTIMA IDEA / IDEA k/n · título · 🔇/PAUSA» ya no se pinta dentro de ningún tubo (CSS) ni la etiqueta de la
     esquina: sale debajo del Mac pequeño del PREVIEW, en el sitio del texto «sin actividad · Imagen recibida …», mientras
     ese Mac enseñe #idea. Con una captura real vuelve el texto de siempre.
   · Doble clic en la pantalla del Mac pequeño o del Mac de la mesa, cuando enseñan #idea: el monitor a pantalla completa
     (Fullscreen API; si falla, overlay fijo al 100 % del viewport). Vídeo grande y nítido, misma pausa y mute (un solo
     reproductor). Esc o doble clic vuelven. Dentro: ← → anterior/siguiente, espacio pausa, M mute, rótulo discreto abajo.
   · El clic simple conserva lo de antes (vista de cerca), pero espera un instante por si llega el segundo clic. */
export const IDEA_DOBLE_CLIC_MS = 280;

function pantallaIdea(el) {
  const st = el && el.closest && el.closest('#mac-hoy-prop, .mac-hoy-front-stage');
  return !!(st && st.classList && st.classList.contains('modo-idea'));
}

let pantallaCompleta = null;
let mediaPantalla = null;   // media pantalla (mitad superior de la interfaz): { cerrar, capa, video, estado }

// ── Equipo de cada idea (Carlos, 13-dic-2026 08:14): responsable a la izquierda del Mac pequeño, misión a la derecha ──
// Datos de /api/win95/idea-equipo (win95-idea-equipo-lib.mjs): responsable por etiqueta #idea+consejero, por el plan de
// «Ideas del Consejo» o, si no, por carga (el que menos ideas lleva); dos ayudantes; misión en la voz del responsable.
export const EQUIPO_URL = '/api/win95/idea-equipo';
export const MISION_WIP = 'Work in Progress';   // idea nueva que los consejeros aún no han analizado (Carlos, 13-dic-2026 15:09)
export const EQUIPO_SITIO_PX = 312;   // 66 px de hueco + 244 px de panel a cada lado del Mac
let equipoIdea = null;
const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function retratoHtml(c, clase) {
  if (!c) return '';
  const cara = c.retrato ? '<img src="' + escHtml(c.retrato) + '" alt="" loading="lazy" decoding="async">' : '<span class="mac-idea-iniciales">' + escHtml(c.iniciales || '?') + '</span>';
  return '<span class="mac-idea-cara ' + clase + '" title="' + escHtml(c.persona) + '">' + cara + '</span>';
}
/** ¿El equipo de esta idea es todavía provisional? Sin asignación, o repartido solo «por carga» (el que menos ideas lleva) y sin misión escrita:
 *  nadie ha analizado la idea, así que ese responsable no es un dato real y no se enseña (Work in Progress). Un responsable elegido por
 *  etiqueta (#ideaWoz…) o por el plan de «Ideas del Consejo» sí es real aunque la misión aún no esté. */
export function equipoProvisional(v) {
  return !v || !v.dueno || (v.via === 'carga' && !v.mision);
}
export function equipoHtml(v) {
  if (equipoProvisional(v)) return '<div class="mac-idea-eq-titulo">RESPONSABLE</div><div class="mac-idea-eq-nombre mac-idea-wip">' + MISION_WIP + '</div>';
  return '<div class="mac-idea-eq-titulo">RESPONSABLE</div>' + retratoHtml(v.dueno, 'mac-idea-cara-dueno') +
    '<div class="mac-idea-eq-nombre">' + escHtml(v.dueno.persona) + '</div>' +
    '<div class="mac-idea-eq-titulo mac-idea-eq-ayudan">COLABORADORES</div><div class="mac-idea-eq-ayudantes">' +
    (v.ayudantes || []).map((a) => '<span class="mac-idea-ayudante">' + retratoHtml(a, 'mac-idea-cara-ayuda') + '<span>' + escHtml(a.persona) + '</span></span>').join('') + '</div>';
}
export function misionHtml(v) {
  const t = v && v.mision ? v.mision : MISION_WIP;
  return '<div class="mac-idea-eq-titulo">MISIÓN' + (v && v.motor === 'grok' ? ' <span class="mac-idea-eq-motor" title="Escrita por el consejero responsable (Grok)">·</span>' : '') + '</div><div class="mac-idea-mision-texto' + (v && v.mision ? (t.length > 230 ? ' larga' : '') : ' pensando wip') + '" title="' + escHtml(t) + '">' + escHtml(t) + '</div>';
}

// ── Cajas redimensionables y misión maximizada (Carlos, 13-dic-2026 09:02) ──
// Todas las cajas del equipo (PREVIEW: RESPONSABLE a la izquierda y MISIÓN a la derecha; media pantalla; pantalla completa) se
// redimensionan arrastrando un tirador visible, recuerdan el tamaño en localStorage y su letra crece con la caja.
// Doble clic en el retrato del consejero (o en la caja): la explicación ocupa toda la pantalla; otro doble clic o Esc la devuelve.
export const CAJA_LS = 'admira:mac-idea:caja:';
export const CAJAS = {
  'preview-equipo': { base: { w: 244, h: 236 }, min: { w: 170, h: 130 }, max: { w: 900, h: 900 } },
  'preview-mision': { base: { w: 244, h: 236 }, min: { w: 170, h: 130 }, max: { w: 1100, h: 900 } },
  media: { base: { w: 440, h: 220 }, min: { w: 280, h: 130 }, max: { w: 1000, h: 800 } },
  completa: { base: { w: 500, h: 240 }, min: { w: 300, h: 140 }, max: { w: 1600, h: 1100 } },
  tags: { base: { w: 300, h: 220 }, min: { w: 220, h: 120 }, max: { w: 900, h: 900 } },
};
const acotar = (x, a, b) => Math.max(a, Math.min(b, x));
export function cajaLimitar(clave, w, h, vw, vh) {
  const c = CAJAS[clave];
  if (!c) return { w, h };
  const mw = Math.max(c.min.w, Math.min(c.max.w, vw ? vw - 24 : c.max.w));
  const mh = Math.max(c.min.h, Math.min(c.max.h, vh ? vh - 24 : c.max.h));
  return { w: Math.round(acotar(Number(w) || c.base.w, c.min.w, mw)), h: Math.round(acotar(Number(h) || c.base.h, c.min.h, mh)) };
}
// La letra escala con la raíz del área de la caja respecto a su tamaño base (con suelo para que nunca quede ilegible).
export function cajaEscala(clave, w, h) {
  const c = CAJAS[clave];
  if (!c) return 1;
  return Math.round(acotar(Math.sqrt((w * h) / (c.base.w * c.base.h)), 0.9, 2.6) * 1000) / 1000;
}
function almacenCajas() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (_) { return null; } }
export function cajaLeer(clave) {
  try {
    const ls = almacenCajas();
    const j = ls ? JSON.parse(ls.getItem(CAJA_LS + clave) || 'null') : null;
    return j && Number.isFinite(j.w) && Number.isFinite(j.h) ? j : null;
  } catch (_) { return null; }
}
export function cajaGuardar(clave, tam) {
  try { const ls = almacenCajas(); if (ls) { if (tam) ls.setItem(CAJA_LS + clave, JSON.stringify({ w: tam.w, h: tam.h })); else ls.removeItem(CAJA_LS + clave); } } catch (_) {}
}
// Ajusta la letra de la caja (var --esc) con una búsqueda binaria: la mayor que cabe sin scroll interno; si ni la mínima cabe, scroll.
export const ESC_MIN = 0.85, ESC_MAX = 2.4;
export function ajustarCaja(el) {
  const cont = el && el.__cont;
  if (!cont || el.hidden || !cont.clientHeight) return;
  const cabe = (e) => { el.style.setProperty('--esc', String(e)); return cont.scrollHeight <= cont.clientHeight + 1 && cont.scrollWidth <= cont.clientWidth + 1; };
  let lo = ESC_MIN, hi = ESC_MAX;
  if (cabe(hi)) return;
  if (!cabe(lo)) return;
  for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (cabe(mid)) lo = mid; else hi = mid; }
  el.style.setProperty('--esc', lo.toFixed(3));
}
// esquina del tirador: 'bi' abajo-izquierda (caja anclada a la derecha), 'bd' abajo-derecha, 'sd' arriba-derecha (caja anclada abajo-izquierda)
// opts.porDefecto: 'llenar' (el que la pinta le da todo el hueco libre mientras no se haya redimensionado a mano) o 'base' (tamaño inicial fijo)
// Tamaño a mano = se recuerda en localStorage; doble clic en el tirador vuelve al tamaño por defecto.
export function hacerCajaRedimensionable(el, clave, esquina, opts) {
  if (!el || el.__caja) return el && el.__caja;
  const o = opts || {};
  const doc = el.ownerDocument;
  const win = doc.defaultView || (typeof window !== 'undefined' ? window : {});
  el.classList.add('mac-idea-caja');
  el.dataset.caja = clave;
  const cont = doc.createElement('div'); cont.className = 'mac-idea-caja-cont';
  const tir = doc.createElement('span'); tir.className = 'mac-idea-caja-tirador'; tir.dataset.esquina = esquina;
  tir.title = 'Arrastra para cambiar el tamaño · doble clic: tamaño por defecto (todo el espacio libre)';
  el.appendChild(cont); el.appendChild(tir);
  el.__cont = cont;
  const sx = esquina === 'bi' ? -1 : 1, sy = esquina === 'sd' ? -1 : 1;
  const ajustar = () => ajustarCaja(el);
  const limites = () => {
    const pa = o.enContenedor ? el.offsetParent : null;
    return { vw: pa && pa.clientWidth ? pa.clientWidth - 14 : win.innerWidth, vh: pa && pa.clientHeight ? pa.clientHeight - 60 : win.innerHeight };
  };
  const aplicar = (w, h) => {
    const l = limites();
    const t = cajaLimitar(clave, w, h, l.vw, l.vh);
    el.style.width = t.w + 'px'; el.style.height = t.h + 'px'; el.style.maxHeight = 'none'; el.style.maxWidth = 'none';
    el.dataset.redim = '1';
    ajustar();
    return t;
  };
  const fijar = (w, h, libre) => {
    el.style.width = w + 'px'; el.style.height = h + 'px';
    if (libre) { el.style.maxHeight = 'none'; el.style.maxWidth = 'none'; }
    ajustar();
  };
  const restablecer = () => {
    el.style.width = ''; el.style.height = ''; el.style.maxHeight = ''; el.style.maxWidth = ''; delete el.dataset.redim;
    el.style.removeProperty('--esc');
    cajaGuardar(clave, null);
    if (o.porDefecto === 'llenar') { el.__lleno = null; if (o.alRestablecer) o.alRestablecer(); }
    else { const c = CAJAS[clave]; if (c) fijar(c.base.w, c.base.h, false); }
  };
  const g = cajaLeer(clave);
  if (g) aplicar(g.w, g.h);
  else if (o.porDefecto !== 'llenar' && CAJAS[clave]) fijar(CAJAS[clave].base.w, CAJAS[clave].base.h, false);
  tir.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect();
    const k = el.offsetWidth && r.width ? r.width / el.offsetWidth : 1;
    const w0 = el.offsetWidth, h0 = el.offsetHeight, x0 = e.clientX, y0 = e.clientY;
    try { tir.setPointerCapture(e.pointerId); } catch (_) {}
    const mover = (m) => { aplicar(w0 + sx * (m.clientX - x0) / k, h0 + sy * (m.clientY - y0) / k); };
    const soltar = () => {
      tir.removeEventListener('pointermove', mover); tir.removeEventListener('pointerup', soltar); tir.removeEventListener('pointercancel', soltar);
      cajaGuardar(clave, { w: el.offsetWidth, h: el.offsetHeight });
    };
    tir.addEventListener('pointermove', mover); tir.addEventListener('pointerup', soltar); tir.addEventListener('pointercancel', soltar);
  });
  tir.addEventListener('click', (e) => { e.stopPropagation(); });
  tir.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); restablecer(); });
  el.__caja = { cont, tirador: tir, aplicar, fijar, ajustar, restablecer };
  return el.__caja;
}

let misionMax = null;   // misión maximizada: { cerrar, capa }
export function maximizadaHtml(v) {
  const d = equipoProvisional(v) ? null : v.dueno;
  const resp = d ? retratoHtml(d, 'mac-idea-cara-max') + '<div class="mac-idea-max-nombre">' + escHtml(d.persona) + '</div>' : '<div class="mac-idea-max-nombre mac-idea-wip">' + MISION_WIP + '</div>';
  const cola = d ? ((v && v.ayudantes) || []).map((a) => '<span class="mac-idea-max-col">' + retratoHtml(a, 'mac-idea-cara-max-col') + '<span class="mac-idea-max-nombre">' + escHtml(a.persona) + '</span></span>').join('') : '';
  return '<div class="mac-idea-max-cab"><section class="mac-idea-max-resp"><div class="mac-idea-eq-titulo">RESPONSABLE</div>' + resp + '</section>' +
    '<section class="mac-idea-max-cola"><div class="mac-idea-eq-titulo">COLABORADORES</div><div class="mac-idea-max-colas">' + cola + '</div></section></div>' +
    '<article class="mac-idea-max-mision">' + misionHtml(v) + '</article>';
}
export function alternarMisionMax(doc, root) {
  if (misionMax) { misionMax.cerrar(); return; }
  const rep = reproductorIdeas;
  if (!rep || !doc || !rep.actual()) return;
  const dentro = pantallaCompleta ? pantallaCompleta.capa : doc.body;
  const capa = doc.createElement('div');
  capa.className = 'mac-idea-max' + (pantallaCompleta ? ' dentro' : '');
  capa.setAttribute('role', 'dialog');
  capa.setAttribute('aria-label', 'Misión de la idea, a pantalla completa');
  capa.tabIndex = -1;
  capa.innerHTML = '<div class="mac-idea-max-cuerpo"></div><div class="mac-idea-max-pie"><span class="mac-idea-max-idea"></span><span class="mac-idea-max-ayuda">Doble clic o Esc para volver</span></div><button type="button" class="mac-idea-caja-cruz mac-idea-max-cerrar" title="Cerrar (Volver)" aria-label="Cerrar (Volver)">×</button>';
  const cuerpo = capa.querySelector('.mac-idea-max-cuerpo');
  const idea = capa.querySelector('.mac-idea-max-idea');
  dentro.appendChild(capa);
  let cerrado = false, quitar = null, reloj = null;
  const pintar = () => {
    if (cerrado) return;
    const p = rep.actual();
    if (!p) { cerrar(); return; }
    const v = equipoIdea ? equipoIdea.cache.get(String(p.id)) : null;
    const h = maximizadaHtml(v);
    if (cuerpo.__html !== h) { cuerpo.innerHTML = h; cuerpo.__html = h; }
    const t = leyendaSinIcono(rep.texto());
    if (idea.textContent !== t) idea.textContent = t;
    if (equipoIdea && equipoIdea.pedir) equipoIdea.pedir(false);
  };
  const teclas = (e) => {
    if (cerrado) return;
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cerrar(); return; }
    if (pantallaCompleta || mediaPantalla) return;   // con el monitor abierto, sus flechas y teclas siguen siendo suyas
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (k === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); rep.siguiente(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); rep.anterior(); }
  };
  const cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    if (quitar) quitar();
    if (reloj) clearInterval(reloj);
    doc.removeEventListener('keydown', teclas, true);
    capa.remove();
    if (misionMax && misionMax.capa === capa) misionMax = null;
  };
  capa.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); cerrar(); });
  capa.addEventListener('click', (e) => { e.stopPropagation(); if (e.target && e.target.closest && e.target.closest('.mac-idea-max-cerrar')) cerrar(); });
  doc.addEventListener('keydown', teclas, true);
  if (rep.alCambiar) quitar = rep.alCambiar(pintar);
  reloj = setInterval(() => { if (!pantallaCompleta && !mediaPantalla && root && !ideaEnPantallaBarra(root)) { cerrar(); return; } pintar(); }, 700);
  if (reloj && typeof reloj.unref === 'function') reloj.unref();
  misionMax = { cerrar, capa };
  pintar();
  try { capa.focus({ preventScroll: true }); } catch (_) {}
}

// ── Cruz para cerrar las cajas del consejero (Carlos, 13-dic-2026 09:21) ──
// Todas las cajas RESPONSABLE / MISIÓN llevan una × retro. En el PREVIEW y en la pantalla completa la × oculta esa caja y se recuerda
// en localStorage; en su lugar queda un botoncito retro («RESPONSABLE» / «MISIÓN») para volver a mostrarla. En la misión maximizada la × = «Volver».
export const CAJA_OCULTA_LS = 'admira:mac-idea:caja-oculta:';
export function cajaOcultaLeer(k) { try { return typeof localStorage !== 'undefined' && localStorage.getItem(CAJA_OCULTA_LS + k) === '1'; } catch (_) { return false; } }
export function cajaOcultaGuardar(k, on) { try { if (typeof localStorage !== 'undefined') { if (on) localStorage.setItem(CAJA_OCULTA_LS + k, '1'); else localStorage.removeItem(CAJA_OCULTA_LS + k); } } catch (_) {} }
export function ponerCruz(el, etiqueta, alPulsar) {
  if (!el || el.__cruz) return;
  const doc = el.ownerDocument;
  const b = doc.createElement('button');
  b.type = 'button'; b.className = 'mac-idea-caja-cruz'; b.textContent = '\u00d7';
  b.title = etiqueta; b.setAttribute('aria-label', etiqueta);
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); });
  b.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); });
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); alPulsar(); });
  el.appendChild(b); el.__cruz = b;
}

// Quita el emoji de estado del final del texto (« · 🔇», «PAUSA · 🔊»…) para pintarlo con el altavoz retro o no pintarlo.
export function leyendaSinIcono(t) {
  return String(t == null ? '' : t).replace(/ \u00b7 (?:PAUSA(?: \u00b7 )?)?(?:\ud83d\udd07|\ud83d\udd0a|\ud83d\udd08)$/u, '');
}
export function pausaEnLeyenda(t) { return / \u00b7 PAUSA \u00b7 (?:\ud83d\udd07|\ud83d\udd0a)$/u.test(String(t || '')); }
// ── Altavoz retro de pixel art (Carlos, 13-dic-2026 09:21): sustituye al emoji del rótulo de abajo; pulsable y alterna el mute compartido ──
// Botón de la barra de tiempo (Carlos, 13-dic-2026 09:24): iconos pixel art dorados; reproduciéndose → pausa (dos barras), en pausa → ▶.
export function playPausaSvg(pausado) {
  const px = (x, y, w, h) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#ffe28c"/>';
  let d = '';
  if (pausado) { for (let i = 0; i < 5; i++) d += px(3 + i, 2 + i, 1, 10 - 2 * i); }
  else d = px(3, 2, 3, 10) + px(8, 2, 3, 10);
  return '<svg viewBox="0 0 14 14" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + d + '</svg>';
}
export function altavozSvg(mudo) {
  const px = (x, y, w, h, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>';
  const oro = '#ffe28c', verde = '#9dffb8', rojo = '#e0503a';
  let d = px(1, 5, 3, 4, oro) + px(4, 3, 2, 8, oro) + px(6, 2, 2, 10, oro);
  if (mudo) d += px(9, 4, 1, 1, rojo) + px(10, 5, 1, 1, rojo) + px(11, 6, 1, 1, rojo) + px(12, 7, 1, 1, rojo) + px(13, 8, 1, 1, rojo) + px(13, 4, 1, 1, rojo) + px(12, 5, 1, 1, rojo) + px(11, 6, 1, 1, rojo) + px(10, 7, 1, 1, rojo) + px(9, 8, 1, 1, rojo);
  else d += px(9, 4, 1, 1, verde) + px(10, 5, 1, 3, verde) + px(9, 8, 1, 1, verde) + px(12, 2, 1, 1, verde) + px(13, 3, 1, 2, verde) + px(13, 9, 1, 2, verde) + px(12, 11, 1, 1, verde) + px(14, 5, 1, 4, verde);
  return '<svg viewBox="0 0 15 14" width="22" height="20" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + d + '</svg>';
}
// Rótulo de la frase: si cabe entera se queda quieta; si no, se desplaza entera a ~40 px/s con una pausa de 2 s al principio y al final.
// Con prefers-reduced-motion no se anima: el CSS la parte en dos o más líneas (nunca se corta con «…»). Carlos, 13-dic-2026 12:22.
export const ROTULO_VELOCIDAD = 40;   // px por segundo
export function rotuloQuieto() { try { return !!(typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) { return false; } }
export function rotuloDesplazar(txt) {
  const mov = txt && txt.querySelector ? txt.querySelector('.mac-idea-rotulo-mov') : null;
  if (!mov) return false;
  if (mov._anim) { try { mov._anim.cancel(); } catch (_) {} mov._anim = null; }
  txt.classList.remove('desplaza');
  if (rotuloQuieto()) return false;
  const sobra = Math.ceil(mov.offsetWidth - txt.clientWidth);
  if (sobra <= 2 || typeof mov.animate !== 'function') return false;
  txt.classList.add('desplaza');
  const mueve = sobra / ROTULO_VELOCIDAD * 1000, pausa = 2000, total = mueve + pausa * 2;
  mov._anim = mov.animate([
    { transform: 'translateX(0)', offset: 0 },
    { transform: 'translateX(0)', offset: pausa / total },
    { transform: 'translateX(' + (-sobra) + 'px)', offset: (pausa + mueve) / total },
    { transform: 'translateX(' + (-sobra) + 'px)', offset: 1 },
  ], { duration: total, iterations: Infinity });
  return true;
}

let rotuloActualizar = null;
function aplicarOcultaMonitor(pc) {
  if (!pc) return;
  pc.classList.toggle('oculta-usuario', cajaOcultaLeer('completa'));
}

// ── Barra de pestañas del PREVIEW: «Responsable» y «Misiones» abren o cierran las cajas (Carlos, 13-dic-2026 09:48) ──
// · «Responsable» (a la izquierda del desplegable del consejero): alterna la caja RESPONSABLE; activo si está visible.
// · «Misiones»: con el Mac1984 #idea a la vista alterna la caja MISIÓN (activo si está visible). En los demás modos conserva
//   su función original (mostrar u ocultar las cajas de misiones de encima de las cabezas, council-globo.js).
// · En pantalla completa, R alterna la caja del consejero. El estado es el mismo localStorage de las cruces.
let barraPestanas = null;
function alternarCajaIdea(clave) {
  if (clave === 'completa') { cajaOcultaGuardar('completa', !cajaOcultaLeer('completa')); }
  else if (equipoIdea && equipoIdea.alternar) equipoIdea.alternar(clave);
  if (equipoIdea && equipoIdea.pintar) equipoIdea.pintar();
  if (typeof document !== 'undefined') document.querySelectorAll('.mac-idea-pc-equipo').forEach((pc) => aplicarOcultaMonitor(pc));
  if (barraPestanas) barraPestanas.sincronizar();
}
function cajaIdeaVisible(clave) { return !cajaOcultaLeer(clave); }

function montarBarraPestanas(root) {
  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc || typeof window === 'undefined' || doc.__ideaBarraPestanas) return;
  doc.__ideaBarraPestanas = true;
  const ideaALaVista = () => ideaEnPantallaBarra(root) && !!reproductorIdeas && !!reproductorIdeas.actual();
  let botonResp = null;
  const asegurar = () => {
    const vistas = doc.querySelector('.council-preview__views');
    const sel = doc.querySelector('.council-chat__destinatario');
    if (!botonResp || !botonResp.isConnected) {
      const b = doc.createElement('button');
      b.type = 'button'; b.className = 'mac-idea-tab-responsable'; b.dataset.ideaResponsable = '';
      b.textContent = 'Responsable';
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); alternarCajaIdea('preview-equipo'); });
      botonResp = b;
    }
    if (sel && sel.parentNode) { if (botonResp.nextElementSibling !== sel || botonResp.parentNode !== sel.parentNode) sel.parentNode.insertBefore(botonResp, sel); }
    else if (vistas && botonResp.parentNode !== vistas) vistas.appendChild(botonResp);
    sincronizar();
  };
  const sincronizar = () => {
    const on = ideaALaVista();
    if (botonResp) {
      if (botonResp.hidden !== !on) botonResp.hidden = !on;
      const vis = cajaIdeaVisible('preview-equipo');
      if (botonResp.getAttribute('aria-pressed') !== String(vis)) botonResp.setAttribute('aria-pressed', String(vis));
      if (botonResp.classList.contains('activo') !== vis) botonResp.classList.toggle('activo', vis);
      botonResp.title = vis ? 'Responsable: ocultar la caja del responsable' : 'Responsable: volver a mostrar la caja del responsable';
    }
    doc.querySelectorAll('[data-misiones-toggle]').forEach((b) => {
      if (on) {
        const vis = cajaIdeaVisible('preview-mision');
        b.dataset.ideaMision = '1';
        if (b.getAttribute('aria-pressed') !== String(vis)) b.setAttribute('aria-pressed', String(vis));
        if (b.classList.contains('activo') !== vis) b.classList.toggle('activo', vis);
        b.title = vis ? 'Misiones: ocultar la caja de la misión' : 'Misiones: volver a mostrar la caja de la misión';
      } else if (b.dataset.ideaMision) {
        delete b.dataset.ideaMision;
        b.classList.remove('activo');
        const off = doc.documentElement.classList.contains('misiones-off');
        b.setAttribute('aria-pressed', String(!off));
        b.title = off ? 'Misiones: mostrar las cajas de misiones encima de las cabezas' : 'Misiones: ocultar las cajas de misiones de encima de las cabezas';
      }
    });
  };
  // «Misiones» con #idea a la vista: alterna la caja MISIÓN y no toca las cajas de encima de las cabezas.
  doc.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('[data-misiones-toggle]');
    if (!b || !ideaALaVista()) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    alternarCajaIdea('preview-mision');
  }, true);
  barraPestanas = { sincronizar };
  asegurar();
  // council-globo.js reescribe aria-pressed de «Misiones» cuando cambia el DOM: se vuelve a sincronizar después.
  if (typeof MutationObserver === 'function' && doc.body) new MutationObserver(() => { if (!botonResp || !botonResp.isConnected) asegurar(); else sincronizar(); }).observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
  const t = setInterval(asegurar, 1000);
  if (t && typeof t.unref === 'function') t.unref();
}
// ── Pestaña «Tags» (Carlos, 13-dic-2026 12:34): caja retro con todas las etiquetas del contenido a la vista (la idea del Stock) y un campo
// para añadir nuevas. Lo añadido se guarda por /api/win95/idea-tags (KV de admira.live; las etiquetas del Stock solo se leen) y el reparto
// de la idea (responsable, colaboradores, misión) se rehace solo con la regla de siempre. «Pong» sigue en el botón de al lado.
export const TAGS_URL = '/api/win95/idea-tags';
export function tagsCajaHtml() {
  return '<div class="mac-idea-tags-cab"><b>TAGS</b><span class="mac-idea-tags-tit"></span></div>'
    + '<div class="mac-idea-tags-lista" aria-live="polite"></div>'
    + '<form class="mac-idea-tags-form" autocomplete="off"><input type="text" class="mac-idea-tags-input" maxlength="41" placeholder="Nueva etiqueta (p. ej. ideaWoz)" aria-label="Nueva etiqueta"><button type="submit" class="mac-idea-tags-add">Añadir</button></form>'
    + '<div class="mac-idea-tags-msg" role="status"></div>'
    + '<div class="mac-idea-tags-ayuda">Una etiqueta «#idea + consejero» (por ejemplo #ideaWoz) decide el responsable; si no, el plan de Ideas del Consejo y, si no, quien menos ideas lleva.</div>';
}
export function tagsRepartoTexto(rep) {
  if (!rep || !rep.asignada) return 'Etiqueta guardada. La idea aún no tiene reparto: lo recibirá con ella.';
  const d = rep.despues || {}, a = rep.antes || {};
  const col = (d.ayudantes || []).join(' y ');
  if (rep.cambio) return 'Reparto rehecho: responsable ' + (d.dueno || '—') + (a.dueno && a.dueno !== d.dueno ? ' (antes ' + a.dueno + ')' : '') + (col ? ' · colaboran ' + col : '') + '.';
  return 'Etiqueta guardada. El responsable sigue siendo ' + (d.dueno || '—') + '.';
}
// ── Caja Tags arrastrable (Carlos, 13-dic-2026 13:22): «tags como todas las ventanas tienen que ser arrastrable y por defecto
// aparecer en la mitad inferior izquierda donde aparece la caja de responsables para tener siempre la previa del Mac1984».
// Se arrastra por su barra de título (puntero capturado, como las ventanas de Win95 y los tiradores de las cajas), la posición se
// recuerda en localStorage con la misma familia de claves que el tamaño y el cierre de las cajas, y doble clic en el título vuelve
// a la posición por defecto. La posición se guarda en fracción del hueco libre para que encaje igual en normal, media pantalla y ampliado.
export const TAGS_POS_LS = CAJA_LS + 'tags-pos';
export function tagsPosLeer() {
  try {
    const ls = almacenCajas(); const j = ls ? JSON.parse(ls.getItem(TAGS_POS_LS) || 'null') : null;
    return j && Number.isFinite(j.fx) && Number.isFinite(j.fy) ? { fx: acotar(j.fx, 0, 1), fy: acotar(j.fy, 0, 1) } : null;
  } catch (_) { return null; }
}
export function tagsPosGuardar(pos) {
  try { const ls = almacenCajas(); if (ls) { if (pos) ls.setItem(TAGS_POS_LS, JSON.stringify({ fx: pos.fx, fy: pos.fy })); else ls.removeItem(TAGS_POS_LS); } } catch (_) {}
}
// Posición por defecto (coordenadas dentro de #mac-scumm): sobre la caja del RESPONSABLE, abajo a la izquierda,
// sin pisar nunca la pantalla del Mac. Si la caja del responsable no se ve (oculta, vista estrecha), la mitad izquierda abajo.
export function tagsPosDefecto(g) {
  const margen = 6;
  const alto = Math.min(g.cajaH, Math.max(0, g.H - 2 * margen));
  let x, w = g.resp && g.resp.w > 0 ? g.resp.w : 0;
  if (g.resp && g.resp.w > 0) { x = g.resp.x; }
  else { x = margen; w = Math.max(220, Math.floor((g.macX > 0 ? g.macX : g.W / 2) - 2 * margen)); }
  if (g.macX > 0 && x + w > g.macX - margen && g.macX - margen - x >= 220) w = g.macX - margen - x;
  const abajo = g.resp && g.resp.h > 0 ? g.resp.y + g.resp.h : g.H - margen;
  const y = Math.max(g.top0, Math.min(abajo, g.H - margen) - alto);
  return { x, y, w };
}
export function tagsPosLimitar(x, y, g) {
  const margen = 4;
  return {
    x: Math.round(acotar(x, margen, Math.max(margen, g.W - g.cajaW - margen))),
    y: Math.round(acotar(y, g.top0, Math.max(g.top0, g.H - g.cajaH - margen))),
  };
}
function montarCajaTags(root) {
  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  const barra = root.querySelector && root.querySelector('#mac-scumm');
  if (!doc || !barra || typeof window === 'undefined' || barra.__tags) return;
  const caja = doc.createElement('div');
  caja.className = 'mac-idea-tags-caja';
  caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Tags del contenido');
  caja.hidden = true;
  caja.innerHTML = tagsCajaHtml();
  barra.appendChild(caja);
  barra.__tags = caja;
  const tit = caja.querySelector('.mac-idea-tags-tit'), lista = caja.querySelector('.mac-idea-tags-lista');
  const form = caja.querySelector('.mac-idea-tags-form'), input = caja.querySelector('.mac-idea-tags-input');
  const msg = caja.querySelector('.mac-idea-tags-msg'), add = caja.querySelector('.mac-idea-tags-add');
  let abierta = false, idActual = '', turno = 0;
  const actual = () => {
    const rep = reproductorIdeas;
    return rep && ideaEnPantallaBarra(root) ? rep.actual() : null;
  };
  const aviso = (t, malo) => { msg.textContent = t || ''; msg.classList.toggle('malo', !!malo); };
  const pintarTags = (tags) => {
    lista.replaceChildren();
    if (!tags || !tags.length) { const v = doc.createElement('span'); v.className = 'mac-idea-tags-vacio'; v.textContent = 'Este contenido aún no tiene etiquetas.'; lista.appendChild(v); return; }
    for (const t of tags) {
      const chip = doc.createElement('span');
      chip.className = 'mac-idea-tag' + (t.origen === 'añadida' ? ' anadida' : '') + (t.consejero ? ' consejero' : '');
      chip.textContent = '#' + t.tag;
      chip.title = (t.origen === 'añadida' ? 'Añadida desde aquí' : 'Etiqueta del Stock') + (t.consejero ? ' · asigna a ' + t.consejero : '');
      if (t.origen === 'añadida') {
        const q = doc.createElement('button');
        q.type = 'button'; q.className = 'mac-idea-tag-quitar'; q.textContent = '×';
        q.setAttribute('aria-label', 'Quitar la etiqueta ' + t.tag); q.title = 'Quitar (pide confirmación)';
        q.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); quitarTag(t.tag); });
        chip.appendChild(q);
      }
      lista.appendChild(chip);
    }
  };
  const peticion = (metodo, url, cuerpo) => fetch(url, { method: metodo, credentials: 'same-origin', cache: 'no-store', headers: cuerpo ? { 'content-type': 'application/json', accept: 'application/json' } : { accept: 'application/json' }, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
    .then((r) => r.json().catch(() => ({ ok: false, error: 'respuesta inválida' })).then((d) => ({ status: r.status, d })));
  const cargar = () => {
    const p = actual(); const mi = ++turno;
    caja.classList.toggle('sin-idea', !p);
    form.hidden = !p;
    if (!p) { idActual = ''; tit.textContent = ''; pintarTags([]); lista.replaceChildren(); const v = doc.createElement('span'); v.className = 'mac-idea-tags-vacio'; v.textContent = 'No hay un contenido del Stock a la vista. Pon una idea en la pantalla del Mac.'; lista.appendChild(v); aviso(''); return Promise.resolve(); }
    idActual = String(p.id);
    tit.textContent = String(p.titulo || '').slice(0, 90);
    aviso('Cargando etiquetas…');
    return peticion('GET', TAGS_URL + '?id=' + encodeURIComponent(idActual)).then(({ status, d }) => {
      if (mi !== turno) return;
      if (status === 401) { pintarTags([]); aviso('Entra con tu sesión para ver y editar las etiquetas.', true); return; }
      if (!d || !d.ok) { pintarTags([]); aviso((d && d.error) || 'No se pudieron leer las etiquetas.', true); return; }
      if (d.titulo) tit.textContent = d.titulo.slice(0, 90);
      pintarTags(d.tags); aviso(d.enStock ? '' : 'El Stock no contesta ahora: no se pueden añadir etiquetas todavía.', !d.enStock);
    }).catch(() => { if (mi === turno) aviso('No se pudieron leer las etiquetas.', true); });
  };
  const tras = (d) => {
    pintarTags(d.tags);
    aviso(tagsRepartoTexto(d.reparto));
    if (d.equipo && equipoIdea && equipoIdea.refrescar) equipoIdea.refrescar(idActual, d.equipo, !!(d.reparto && d.reparto.cambio));
  };
  const enviar = (op, tag) => {
    const id = idActual; if (!id) return Promise.resolve();
    add.disabled = true; aviso('Guardando y rehaciendo el reparto…');
    return peticion('POST', TAGS_URL, { op, id, tag }).then(({ status, d }) => {
      if (id !== idActual) return;
      if (!d || !d.ok) { aviso((d && d.error) || ('Error ' + status), true); return; }
      input.value = ''; tras(d);
    }).catch(() => aviso('No se pudo guardar. Inténtalo de nuevo.', true)).finally(() => { add.disabled = false; });
  };
  const quitarTag = (tag) => {
    const ok = typeof window.confirm === 'function' ? window.confirm('¿Quitar la etiqueta #' + tag + ' de esta idea? Solo se quita la que añadiste aquí y el reparto se rehará.') : false;
    if (ok) enviar('quitar', tag);
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); const t = input.value.trim(); if (!t) { aviso('Escribe la etiqueta.', true); return; } enviar('anadir', t); });
  for (const tipo of ['click', 'dblclick', 'pointerdown', 'mousedown']) caja.addEventListener(tipo, (e) => e.stopPropagation());
  caja.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); cerrar(); } });
  const botones = () => Array.from(doc.querySelectorAll('[data-tags-toggle]'));
  const sinc = () => { for (const b of botones()) { if (b.getAttribute('aria-pressed') !== String(abierta)) b.setAttribute('aria-pressed', String(abierta)); if (b.classList.contains('activo') !== abierta) b.classList.toggle('activo', abierta); } };
  const abrir = () => { abierta = true; caja.hidden = false; colocar(); sinc(); cargar().then(() => { colocar(); try { if (!form.hidden) input.focus({ preventScroll: true }); } catch (_) {} }); };
  const cerrar = () => { abierta = false; caja.hidden = true; turno++; sinc(); };
  ponerCruz(caja, 'Cerrar los tags', cerrar);

  // Redimensionable como las cajas RESPONSABLE / MISIÓN: mismo tirador y mismo recuerdo de tamaño en localStorage.
  const hijos = Array.from(caja.childNodes);
  const cajaTags = hacerCajaRedimensionable(caja, 'tags', 'bd', { porDefecto: 'base' });
  if (cajaTags && cajaTags.cont) for (const h of hijos) cajaTags.cont.appendChild(h);
  const cab = caja.querySelector('.mac-idea-tags-cab');
  const medidas = () => {
    const k = barra.offsetWidth && barra.getBoundingClientRect ? (barra.getBoundingClientRect().width / barra.offsetWidth) || 1 : 1;
    const br = barra.getBoundingClientRect();
    const rel = (el) => { const r = el.getBoundingClientRect(); return { x: (r.left - br.left) / k - barra.clientLeft, y: (r.top - br.top) / k - barra.clientTop, w: r.width / k, h: r.height / k }; };
    const respEl = barra.querySelector('.mac-idea-equipo');
    const resp = respEl && !respEl.hidden && respEl.getBoundingClientRect && respEl.getBoundingClientRect().width > 0 ? rel(respEl) : null;
    const stage = barra.querySelector('.mac-scumm-stage');
    const macX = stage && stage.getBoundingClientRect && !stage.hidden ? rel(stage).x : 0;
    const ctl = barra.querySelector('.council-preview__controls');
    const top0 = ctl && ctl.getBoundingClientRect ? Math.max(4, rel(ctl).y + rel(ctl).h + 4) : 4;
    return { W: barra.clientWidth, H: barra.clientHeight, resp, macX, top0, cajaW: caja.offsetWidth, cajaH: caja.offsetHeight };
  };
  const colocar = () => {
    if (caja.hidden || !barra.clientWidth) return;
    const pos = tagsPosLeer();
    let g = medidas();
    const d = tagsPosDefecto(g);
    if (caja.dataset.redim !== '1' && d.w && Math.abs(d.w - caja.offsetWidth) > 1) { caja.style.width = Math.round(d.w) + 'px'; }
    g = medidas();
    if (!pos) {
      const p = tagsPosLimitar(d.x, d.y, g);
      caja.style.left = p.x + 'px'; caja.style.top = p.y + 'px';
    } else {
      const libreX = Math.max(0, g.W - g.cajaW - 8), libreY = Math.max(0, g.H - g.cajaH - 4 - g.top0);
      const p = tagsPosLimitar(4 + pos.fx * libreX, g.top0 + pos.fy * libreY, g);
      caja.style.left = p.x + 'px'; caja.style.top = p.y + 'px';
    }
    caja.classList.add('colocada');
  };
  const guardarPos = () => {
    const g = medidas();
    const libreX = Math.max(0, g.W - g.cajaW - 8), libreY = Math.max(0, g.H - g.cajaH - 4 - g.top0);
    tagsPosGuardar({ fx: libreX ? acotar((caja.offsetLeft - 4) / libreX, 0, 1) : 0, fy: libreY ? acotar((caja.offsetTop - g.top0) / libreY, 0, 1) : 0 });
  };
  if (cab) {
    cab.classList.add('mac-idea-tags-asa');
    cab.title = 'Arrastra para mover la caja · doble clic: posición por defecto (sobre el responsable)';
    cab.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault(); e.stopPropagation();
      const k = barra.offsetWidth && barra.getBoundingClientRect ? (barra.getBoundingClientRect().width / barra.offsetWidth) || 1 : 1;
      const x0 = e.clientX, y0 = e.clientY, l0 = caja.offsetLeft, t0 = caja.offsetTop;
      let movida = false;
      try { cab.setPointerCapture(e.pointerId); } catch (_) {}
      caja.classList.add('arrastrando');
      const mover = (m) => {
        const dx = (m.clientX - x0) / k, dy = (m.clientY - y0) / k;
        if (!movida && Math.abs(dx) + Math.abs(dy) < 3) return;
        movida = true;
        const p = tagsPosLimitar(l0 + dx, t0 + dy, medidas());
        caja.style.left = p.x + 'px'; caja.style.top = p.y + 'px';
      };
      const soltar = () => {
        cab.removeEventListener('pointermove', mover); cab.removeEventListener('pointerup', soltar); cab.removeEventListener('pointercancel', soltar);
        caja.classList.remove('arrastrando');
        if (movida) guardarPos();
      };
      cab.addEventListener('pointermove', mover); cab.addEventListener('pointerup', soltar); cab.addEventListener('pointercancel', soltar);
    });
    cab.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); tagsPosGuardar(null); colocar(); });
  }
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(() => { if (!caja.hidden) colocar(); }); ro.observe(barra); ro.observe(caja); }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', () => { if (!caja.hidden) colocar(); });
  const alternar = () => { if (abierta) cerrar(); else abrir(); };
  doc.addEventListener('click', (e) => {
    const b = e.target && e.target.closest && e.target.closest('[data-tags-toggle]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation(); alternar();
  }, true);
  // al cambiar de idea (flechas, siguiente automático…) la caja abierta enseña las etiquetas de la nueva
  if (reproductorIdeas && reproductorIdeas.alCambiar) reproductorIdeas.alCambiar(() => { if (abierta && (actual() ? String(actual().id) : '') !== idActual) cargar(); });
  root.addEventListener && root.addEventListener('mac-screen-mode', () => { if (abierta && (actual() ? String(actual().id) : '') !== idActual) cargar(); });
  const t = setInterval(() => { sinc(); }, 1000);
  if (t && typeof t.unref === 'function') t.unref();
  tagsCaja = { alternar, abrir, cerrar, abierta: () => abierta, recargar: cargar };
}
let tagsCaja = null;
function montarEquipoIdea(root) {
  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  const barra = root.querySelector && root.querySelector('#mac-scumm');
  const stage = barra && barra.querySelector('.mac-scumm-stage');
  if (!doc || !stage || barra.__ideaEquipo || typeof window === 'undefined') return;
  barra.__ideaEquipo = true;
  const izq = doc.createElement('div'); izq.className = 'mac-idea-equipo'; izq.hidden = true; izq.setAttribute('aria-live', 'polite');
  const der = doc.createElement('div'); der.className = 'mac-idea-mision'; der.hidden = true; der.setAttribute('aria-live', 'polite');
  stage.appendChild(izq); stage.appendChild(der);
  hacerCajaRedimensionable(izq, 'preview-equipo', 'bi', { porDefecto: 'llenar', alRestablecer: () => llenarCajas(true) });
  hacerCajaRedimensionable(der, 'preview-mision', 'bd', { porDefecto: 'llenar', alRestablecer: () => llenarCajas(true) });
  // Por defecto cada caja ocupa todo el hueco libre a su lado (hasta el borde de la barra y el rótulo de abajo) y la letra se ajusta
  // con una búsqueda binaria para llenarlo sin scroll. Si el usuario la redimensiona (se recuerda) deja de seguir el hueco.
  const llenarCajas = (forzar) => {
    if (!barra.getBoundingClientRect || !stage.getBoundingClientRect) return;
    const m = barra.getBoundingClientRect(), st = stage.getBoundingClientRect();
    if (!m.width || !st.width) return;
    const k = barra.offsetWidth ? m.width / barra.offsetWidth : 1;
    const rot = barra.querySelector('.mac-idea-rotulo-bajo');
    const rr = rot && !rot.hidden && rot.getBoundingClientRect ? rot.getBoundingClientRect() : null;
    const fondo = (rr && rr.height ? rr.top : m.bottom) - 6;
    for (const [caja, hueco] of [[izq, st.left - m.left], [der, m.right - st.right]]) {
      if (caja.hidden || !caja.__caja) continue;
      if (caja.dataset.redim === '1') { if (forzar) caja.__caja.ajustar(); continue; }
      const c = CAJAS[caja.dataset.caja];
      const w = Math.max(c.min.w, Math.floor((hueco - 66 - 8) / k));
      const h = Math.max(c.min.h, Math.floor((fondo - (st.top - 8)) / k));
      const clave = w + 'x' + h;
      if (forzar || caja.__lleno !== clave) { caja.__lleno = clave; caja.__caja.fijar(w, h, true); }
      else if (caja.__cont.scrollHeight > caja.__cont.clientHeight + 1) caja.__caja.ajustar();
    }
  };
  for (const caja of [izq, der]) {
    caja.addEventListener('click', (e) => { e.stopPropagation(); });
    caja.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); alternarMisionMax(doc, root); });
  }
  const ocultas = { 'preview-equipo': cajaOcultaLeer('preview-equipo'), 'preview-mision': cajaOcultaLeer('preview-mision') };
  // Sin botoncitos de reabrir en el escenario (Carlos, 13-dic-2026 09:48): las cajas se reabren desde la barra de pestañas
  // («Responsable» y «Misiones») o con las teclas R / I en pantalla completa.
  for (const [caja, clave, texto] of [[izq, 'preview-equipo', 'RESPONSABLE'], [der, 'preview-mision', 'MISIÓN']]) {
    ponerCruz(caja, 'Ocultar ' + texto, () => { ocultas[clave] = true; cajaOcultaGuardar(clave, true); pintar(); });
  }
  const cache = new Map();
  let pedido = null, ultimaPeticion = 0, clave = '';
  const ultimoIntento = new Map();   // por idea: cuándo se le pidió Grok por última vez desde aquí
  // Grok escribe la misión solo de la idea que se ve y de la siguiente (prefetch de 1); el servidor ya limita el resto.
  const visibleYSiguiente = () => {
    const rep = reproductorIdeas;
    const l = (rep && rep.lista) || [];
    if (!l.length) return [];
    const i = Math.max(0, Math.min(l.length - 1, rep.indice || 0));
    const a = l[i], b = l.length > 1 ? l[(i + 1) % l.length] : null;
    return [a, b].filter(Boolean).map((p) => String(p.id || '')).filter((id) => /^[A-Za-z0-9_-]{4,80}$/.test(id));
  };
  const pedir = (forzar) => {
    const rep = reproductorIdeas;
    if (!rep || pedido || typeof fetch !== 'function') return;
    const ids = rep.lista.map((p) => String((p && p.id) || '')).filter((id) => /^[A-Za-z0-9_-]{4,80}$/.test(id)).slice(0, 300);
    if (!ids.length) return;
    const k = ids.join(',');
    const ahora = Date.now();
    const quiero = visibleYSiguiente().filter((id) => {
      const v = cache.get(id);
      if (v && v.motor === 'grok' && (v.frase || v.frasePedida)) return false;   // misión de Grok y frase ya resueltas (o ya pedidas)
      if (v && v.motor === 'grok') return ahora - (ultimoIntento.get(id) || 0) > 60000;
      if (v && !v.pendiente && !v.reintentable) return false;
      return ahora - (ultimoIntento.get(id) || 0) > (v && v.pendiente ? 6000 : 120000);
    });
    const nuevas = k !== clave && ids.some((id) => !cache.has(id));
    if (!quiero.length && !nuevas) return;
    clave = k; ultimaPeticion = ahora;
    for (const id of quiero) ultimoIntento.set(id, ahora);
    pedido = fetch(EQUIPO_URL + '?ids=' + encodeURIComponent(k) + (quiero.length ? '&generar=' + encodeURIComponent(quiero.join(',')) + '&frases=1' : ''), { credentials: 'same-origin', cache: 'no-store', headers: { accept: 'application/json' } })
      .then((r) => (r && r.ok ? r.json() : null))
      .then((d) => { if (d && d.ok && d.equipos) for (const [id, v] of Object.entries(d.equipos)) { if (quiero.includes(id)) v.frasePedida = true; cache.set(id, v); } })
      .catch(() => {})
      .finally(() => { pedido = null; pintar(); });
  };
  const pintarEn = (el, p, discreto) => {
    if (!el) return;
    const v = p ? cache.get(String(p.id)) : null;
    if (!p) { el.hidden = true; return; }
    // Caja del monitor (media y completa): RESPONSABLE y COLABORADORES a la izquierda, MISIÓN a la derecha. Solo nombres.
    const html = discreto ? '<div class="mac-idea-pc-izq">' + equipoHtml(v) + '</div><div class="mac-idea-pc-der">' + misionHtml(v) + '</div>' : null;
    const dest = el.__cont || el;
    const nuevo = html != null && el.__html !== html;
    if (nuevo) { dest.innerHTML = html; el.__html = html; }
    const estabaOculta = el.hidden;
    el.hidden = false;
    if (el.__caja && (nuevo || estabaOculta || dest.scrollHeight > dest.clientHeight + 1)) el.__caja.ajustar();
  };
  const pintar = () => {
    const rep = reproductorIdeas;
    const p = rep && rep.actual();
    const on = !!p && ideaEnPantallaBarra(root);
    izq.hidden = !on || ocultas['preview-equipo']; der.hidden = !on || ocultas['preview-mision'];
    if (typeof rotuloActualizar === 'function') rotuloActualizar();
    for (const pc of doc.querySelectorAll('.mac-idea-pc-equipo')) aplicarOcultaMonitor(pc);
    barra.classList.toggle('idea-con-equipo', on);
    if (!on) return;
    // Sin sitio a los lados (PREVIEW estrecho) no se pintan los paneles: nunca tapan el Mac ni salen del marco.
    const marco = barra.getBoundingClientRect ? barra.getBoundingClientRect() : null, caja = stage.getBoundingClientRect ? stage.getBoundingClientRect() : null;
    if (marco && caja && marco.width) barra.classList.toggle('equipo-estrecho', Math.min(caja.left - marco.left, marco.right - caja.right) < EQUIPO_SITIO_PX);
    const v = cache.get(String(p.id)) || null;
    const a = equipoHtml(v), b = misionHtml(v);
    let cambio = false;
    if (izq.__html !== a) { (izq.__cont || izq).innerHTML = a; izq.__html = a; cambio = true; }
    if (der.__html !== b) { (der.__cont || der).innerHTML = b; der.__html = b; cambio = true; }
    llenarCajas(cambio);
    izq.dataset.stockId = der.dataset.stockId = String(p.id);
    pedir(false);   // pide lo que falte de la idea visible y la siguiente (Grok escribe la misión una sola vez)
  };
  // Tras añadir una etiqueta: el reparto nuevo entra en la caché y, si cambió el responsable, Grok vuelve a escribir su misión.
  const refrescar = (id, vista, pedirGrok) => {
    if (!id || !vista) return;
    if (pedirGrok) { vista.reintentable = true; ultimoIntento.delete(id); }
    cache.set(String(id), vista); pintar(); if (pedirGrok) pedir(true);
  };
  equipoIdea = { pintarEn, cache, pedir, pintar, refrescar, alternar: (clave) => { ocultas[clave] = !ocultas[clave]; cajaOcultaGuardar(clave, ocultas[clave]); } };
  if (reproductorIdeas && reproductorIdeas.alCambiar) reproductorIdeas.alCambiar(pintar);
  root.addEventListener && root.addEventListener('mac-screen-mode', pintar);
  root.addEventListener && root.addEventListener('mac-remote-status', () => setTimeout(pintar, 0));
  const t = setInterval(pintar, 1000);
  if (t && typeof t.unref === 'function') t.unref();
  pintar();
}

function montarRotuloYPantallaCompleta(root) {
  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  const barra = root.querySelector && root.querySelector('#mac-scumm');
  if (!doc || !barra || barra.__ideaRotulo || typeof window === 'undefined') return;
  barra.__ideaRotulo = true;

  // 1) Rótulo debajo del Mac pequeño
  const rotulo = doc.createElement('div');
  rotulo.className = 'council-preview__screen-status mac-idea-rotulo-bajo';
  rotulo.setAttribute('role', 'status');
  rotulo.hidden = true;
  rotulo.innerHTML = '<span class="mac-idea-rotulo-txt"><span class="mac-idea-rotulo-mov"></span></span><span class="mac-idea-rotulo-pausa" hidden> · PAUSA</span><button type="button" class="mac-idea-altavoz"></button>';
  const rotTxt = rotulo.querySelector('.mac-idea-rotulo-txt');
  const rotMov = rotulo.querySelector('.mac-idea-rotulo-mov');
  const rotPausa = rotulo.querySelector('.mac-idea-rotulo-pausa');
  const altavoz = rotulo.querySelector('.mac-idea-altavoz');
  altavoz.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (reproductorIdeas) reproductorIdeas.alternarMute();
    try { altavoz.blur(); } catch (_) {}
  });
  altavoz.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); });
  const estado = barra.querySelector('.council-preview__screen-status');
  if (estado && estado.parentNode === barra) barra.insertBefore(rotulo, estado.nextSibling); else barra.appendChild(rotulo);
  // Frase de la idea (Carlos, 13-dic-2026 09:48): en lugar del nombre de la cápsula, una frase con la idea de la que se trata
  // (la da /api/win95/idea-equipo: plan de Ideas del Consejo o Grok). Mientras no exista, el título de siempre. Con el ratón encima 5 s,
  // el nombre del contenido; al salir, otra vez la frase. Si no cabe, se desplaza a ~40 px/s tras una pausa (salvo prefers-reduced-motion).
  let hoverT = null, mostrandoTitulo = false, claveRotulo = '';
  const fraseDe = (p) => {
    const eq = equipoIdea && p ? equipoIdea.cache.get(String(p.id)) : null;
    return eq && eq.frase ? String(eq.frase) : '';
  };
  rotulo.addEventListener('mouseenter', () => { if (hoverT) clearTimeout(hoverT); hoverT = setTimeout(() => { hoverT = null; mostrandoTitulo = true; refrescarRotulo(); }, 5000); });
  rotulo.addEventListener('mouseleave', () => { if (hoverT) { clearTimeout(hoverT); hoverT = null; } if (mostrandoTitulo) { mostrandoTitulo = false; refrescarRotulo(); } });
  const refrescarRotulo = () => {
    const rep = reproductorIdeas;
    const on = !!rep && ideaEnPantallaBarra(root) && !!rep.actual();
    rotulo.hidden = !on;
    barra.classList.toggle('idea-rotulo-fuera', on);
    if (on) {
      const t = rep.texto();
      const txt = leyendaSinIcono(t);
      const frase = mostrandoTitulo ? '' : fraseDe(rep.actual());
      const mostrar = frase ? (/^IDEA \d+\/\d+/.test(txt) || /^ULTIMA IDEA/.test(txt) ? (txt.match(/^(IDEA \d+\/\d+|ULTIMA IDEA)/) || [''])[0] + ' · ' + frase : frase) : txt;
      if (rotMov.textContent !== mostrar) {
        rotMov.textContent = mostrar;
        rotTxt.title = frase ? 'Deja el ratón 5 segundos encima para ver el nombre del contenido' : '';
        claveRotulo = '';
      }
      const ck = mostrar + '|' + rotTxt.clientWidth;
      if (ck !== claveRotulo) { claveRotulo = ck; rotuloDesplazar(rotTxt); }
      rotPausa.hidden = !pausaEnLeyenda(t);
      const mudo = !!rep.mudo;
      if (altavoz.dataset.mudo !== String(mudo)) {
        altavoz.dataset.mudo = String(mudo);
        altavoz.innerHTML = altavozSvg(mudo);
        altavoz.setAttribute('aria-pressed', String(mudo));
        const et = mudo ? 'Altavoz · quitar el mute' : 'Altavoz · poner el mute';
        altavoz.title = et; altavoz.setAttribute('aria-label', et);
      }
    }
  };
  rotuloActualizar = refrescarRotulo;
  if (reproductorIdeas && reproductorIdeas.alCambiar) reproductorIdeas.alCambiar(refrescarRotulo);
  root.addEventListener && root.addEventListener('mac-screen-mode', refrescarRotulo);
  root.addEventListener && root.addEventListener('mac-remote-status', () => setTimeout(refrescarRotulo, 0));
  const tRot = setInterval(refrescarRotulo, 1000);
  if (tRot && typeof tRot.unref === 'function') tRot.unref();
  refrescarRotulo();

  // 2) Pantalla completa
  // tipo 'completa' = monitor a pantalla completa · tipo 'media' = «media pantalla»: la mitad superior de la interfaz (la escena de los consejeros)
  const abrir = (tipo = 'completa') => {
    const rep = reproductorIdeas;
    const media = tipo === 'media';
    if (!rep || (media ? mediaPantalla : pantallaCompleta)) return;
    const escena = media ? (root.querySelector('#mac-hoy-front') || {}).parentNode : null;
    if (media && !escena) return;
    const capa = doc.createElement('div');
    capa.className = media ? 'mac-idea-media-pantalla' : 'mac-idea-pantalla-completa';
    capa.setAttribute('role', 'dialog');
    capa.setAttribute('aria-label', media ? 'Monitor del Mac 1984 · #idea a media pantalla' : 'Monitor del Mac 1984 · #idea a pantalla completa');
    capa.tabIndex = -1;
    capa.innerHTML = media
      ? '<video class="mac-idea-pc-video" muted playsinline preload="auto"></video><div class="mac-idea-pc-vacia" hidden></div><div class="mac-idea-slider" hidden><button type="button" class="mac-idea-slider-pp" aria-label="Pausar" title="Pausar"></button><span class="mac-idea-slider-t mac-idea-slider-act">0:00</span><input type="range" min="0" max="1000" step="1" value="0" aria-label="Tiempo del vídeo"><span class="mac-idea-slider-t mac-idea-slider-tot">0:00</span></div><button type="button" class="mac-idea-media-cerrar" data-en="Close">Cerrar</button>'
      : '<video class="mac-idea-pc-video" muted playsinline preload="auto"></video><div class="mac-idea-pc-vacia" hidden></div><div class="mac-idea-pc-rotulo"><span class="mac-idea-rotulo-txt"><span class="mac-idea-rotulo-mov"></span></span></div><div class="mac-idea-slider" hidden><button type="button" class="mac-idea-slider-pp" aria-label="Pausar" title="Pausar"></button><span class="mac-idea-slider-t mac-idea-slider-act">0:00</span><input type="range" min="0" max="1000" step="1" value="0" aria-label="Tiempo del vídeo"><span class="mac-idea-slider-t mac-idea-slider-tot">0:00</span></div><div class="mac-idea-pc-equipo" hidden></div><div class="mac-idea-pc-ayuda">← → idea · espacio pausa · M sonido · Esc o doble clic para volver<br>Doble clic en el consejero: la misión a pantalla completa · arrastra la esquina de la caja para cambiar su tamaño</div>';
    const v = capa.querySelector('video');
    const vacia = capa.querySelector('.mac-idea-pc-vacia');
    const rot = capa.querySelector('.mac-idea-pc-rotulo');
    let rotMostrarTitulo = false, rotHoverT = null, rotClave = '';
    const rotTxtPc = rot ? rot.querySelector('.mac-idea-rotulo-txt') : null;
    const rotMovPc = rot ? rot.querySelector('.mac-idea-rotulo-mov') : null;
    const rotReajustar = () => { if (!rotTxtPc) return; const ck = rotMovPc.textContent + '|' + rotTxtPc.clientWidth; if (ck !== rotClave) { rotClave = ck; rotuloDesplazar(rotTxtPc); } };
    if (rot) {
      rot.style.pointerEvents = 'auto';
      rot.addEventListener('mouseenter', () => { if (rotHoverT) clearTimeout(rotHoverT); rotHoverT = setTimeout(() => { rotHoverT = null; rotMostrarTitulo = true; pintar(); }, 5000); });
      rot.addEventListener('mouseleave', () => { if (rotHoverT) { clearTimeout(rotHoverT); rotHoverT = null; } if (rotMostrarTitulo) { rotMostrarTitulo = false; pintar(); } });
    }
    (media ? escena : doc.body).appendChild(capa);
    if (!media && misionMax) misionMax.cerrar();   // la misión maximizada del PREVIEW no se ve bajo el monitor: se vuelve a abrir desde él
    const cajaEq = capa.querySelector('.mac-idea-pc-equipo');
    if (cajaEq) {
      hacerCajaRedimensionable(cajaEq, media ? 'media' : 'completa', 'sd', { porDefecto: 'base', enContenedor: true });
      cajaEq.addEventListener('click', (e) => { e.stopPropagation(); });
      if (!media) {
        ponerCruz(cajaEq, 'Ocultar la caja del consejero', () => { cajaOcultaGuardar('completa', true); aplicarOcultaMonitor(cajaEq); });
        aplicarOcultaMonitor(cajaEq);
      }
      cajaEq.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); alternarMisionMax(doc, root); });
    }
    let cerrado = false, quitar = null, ultimoToque = 0, vigila = null, pendienteClic = null;
    // ── Barra de tiempo (seek): solo con el ratón encima, se desvanece a los ~2 s sin moverlo; no sale si el vídeo no admite seek ──
    const sl = capa.querySelector('.mac-idea-slider');
    const rango = sl && sl.querySelector('input');
    const tAct = sl && sl.querySelector('.mac-idea-slider-act'), tTot = sl && sl.querySelector('.mac-idea-slider-tot');
    let arrastrando = false, sobreBarra = false, ocultaT = null, relojBarra = null;
    const pp = sl && sl.querySelector('.mac-idea-slider-pp');
    const fmt = (x) => { const t = Math.max(0, Math.floor(x || 0)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sg = t % 60; const dd = (n) => (n < 10 ? '0' : '') + n; return h ? h + ':' + dd(m) + ':' + dd(sg) : m + ':' + dd(sg); };
    const buscable = () => !!v && !v.hidden && Number.isFinite(v.duration) && v.duration > 0 && !!v.seekable && v.seekable.length > 0;
    const refrescarBarra = () => {
      if (!sl || cerrado) return;
      const ok = buscable();
      sl.hidden = !ok;
      if (!ok) return;
      const dur = v.duration;
      if (!arrastrando) rango.value = String(Math.round(Math.min(1, (v.currentTime || 0) / dur) * 1000));
      const actual = arrastrando ? (Number(rango.value) / 1000) * dur : v.currentTime;
      tAct.textContent = fmt(actual); tTot.textContent = fmt(dur);
      rango.style.setProperty('--p', (Number(rango.value) / 10) + '%');
      if (pp) {
        const pausado = !!rep.pausado;
        if (pp.dataset.pausado !== String(pausado)) {
          pp.dataset.pausado = String(pausado);
          pp.innerHTML = playPausaSvg(pausado);
          const et = pausado ? 'Reproducir' : 'Pausar';
          pp.setAttribute('aria-label', et); pp.title = et; pp.setAttribute('aria-pressed', String(pausado));
        }
      }
    };
    const ocultarBarra = () => { if (rep.pausado) { ocultaT = setTimeout(ocultarBarra, 600); return; } if (arrastrando || sobreBarra) { ocultaT = setTimeout(ocultarBarra, 600); return; } ocultaT = null; capa.classList.remove('ver-barra'); if (relojBarra) { clearInterval(relojBarra); relojBarra = null; } };
    const mostrarBarra = () => {
      if (cerrado || !sl) return;
      refrescarBarra();
      if (sl.hidden) return;
      capa.classList.add('ver-barra');
      if (ocultaT) clearTimeout(ocultaT);
      ocultaT = setTimeout(ocultarBarra, 2000);
      if (!relojBarra) relojBarra = setInterval(refrescarBarra, 250);
    };
    if (sl) {
      // el seek se aplica al vídeo grande y a los pequeños de la misma idea (estado compartido entre pantallas)
      const buscar = () => {
        if (!buscable()) return;
        const t = (Number(rango.value) / 1000) * v.duration;
        try { v.currentTime = t; } catch (_) {}
        const p = rep.actual();
        if (p) doc.querySelectorAll('.mac-hoy-idea-plano video').forEach((x) => { if (x.getAttribute('data-idea-id') === String(p.id)) { try { x.currentTime = t; } catch (_) {} } });
        refrescarBarra();
      };
      const soltar = () => { if (!arrastrando) return; arrastrando = false; try { rango.blur(); } catch (_) {} try { capa.focus({ preventScroll: true }); } catch (_) {} mostrarBarra(); };
      rango.addEventListener('input', buscar);
      rango.addEventListener('pointerdown', () => { arrastrando = true; mostrarBarra(); });
      rango.addEventListener('pointerup', soltar); rango.addEventListener('pointercancel', soltar); rango.addEventListener('change', soltar);
      if (pp) pp.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); rep.alternarPausa(); refrescarBarra(); mostrarBarra(); });
      sl.addEventListener('pointerenter', () => { sobreBarra = true; });
      sl.addEventListener('pointerleave', () => { sobreBarra = false; });
      for (const ev of ['click', 'dblclick', 'pointerdown', 'mousedown']) sl.addEventListener(ev, (e) => { e.stopPropagation(); });
      capa.addEventListener('pointermove', mostrarBarra);
      capa.addEventListener('pointerleave', () => { if (!arrastrando && !sobreBarra && !rep.pausado) { if (ocultaT) clearTimeout(ocultaT); ocultaT = null; capa.classList.remove('ver-barra'); } });
    }
    if (rep.externo) rep.externo(true);

    const fuente = () => {
      const p = rep.actual();
      const planos = Array.from(doc.querySelectorAll('.mac-hoy-idea-plano'));
      const vivo = planos.map((pl) => pl.querySelector('video')).find((x) => x && p && x.getAttribute('data-idea-id') === String(p.id) && x.getClientRects().length);
      return { p, vivo };
    };
    const pintar = () => {
      if (cerrado) return;
      const { p, vivo } = fuente();
      if (rot) {
        const base = leyendaSinIcono(rep.texto());
        const eq = equipoIdea && p ? equipoIdea.cache.get(String(p.id)) : null;
        const fr = !media && !rotMostrarTitulo && eq && eq.frase ? String(eq.frase) : '';
        const pre = (base.match(/^(IDEA \d+\/\d+|ULTIMA IDEA)/) || [''])[0];
        const txtPc = (fr ? (pre ? pre + ' · ' : '') + fr : base) + (pausaEnLeyenda(rep.texto()) ? ' · PAUSA' : '');
        if (rotMovPc.textContent !== txtPc) { rotMovPc.textContent = txtPc; rotClave = ''; }
        rotReajustar();
      }
      if (equipoIdea) equipoIdea.pintarEn(capa.querySelector('.mac-idea-pc-equipo'), p, true);
      vacia.hidden = !!p;
      v.hidden = !p;
      if (!p) { vacia.textContent = leyendaSinIcono(rep.texto()); if (!v.paused) v.pause(); return; }
      if (v.getAttribute('data-idea-id') !== String(p.id)) {
        v.setAttribute('data-idea-id', String(p.id));
        if (p.miniatura) v.poster = p.miniatura; else v.removeAttribute('poster');
        v.src = p.url;
        v.load();
        if (vivo && vivo.currentTime > 0) { try { v.currentTime = vivo.currentTime; } catch (_) {} }
      } else if (vivo && Math.abs((vivo.currentTime || 0) - (v.currentTime || 0)) > 1.5) {
        try { v.currentTime = vivo.currentTime; } catch (_) {}
      }
      v.muted = !!rep.mudo || (media && !!pantallaCompleta);   // con la pantalla completa encima suena solo esa
      if (rep.pausado) { if (!v.paused) v.pause(); }
      else if (v.paused) { const r = v.play(); if (r && r.catch) r.catch(() => { if (!v.muted) { v.muted = true; const r2 = v.play(); if (r2 && r2.catch) r2.catch(() => {}); } }); }
    };
    const cerrar = () => {
      if (cerrado) return;
      cerrado = true;
      if (!media && misionMax) misionMax.cerrar();
      if (quitar) quitar();
      if (rep.externo) rep.externo(false);
      try { if (!media && navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (_) {}
      if (vigila) clearInterval(vigila);
      if (pendienteClic) clearTimeout(pendienteClic);
      if (ocultaT) clearTimeout(ocultaT);
      if (relojBarra) clearInterval(relojBarra);
      doc.removeEventListener('keydown', teclas, true);
      doc.removeEventListener('fullscreenchange', alCambiarPantalla);
      try { if (doc.fullscreenElement === capa && doc.exitFullscreen) { const r = doc.exitFullscreen(); if (r && r.catch) r.catch(() => {}); } } catch (_) {}
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch (_) {}
      capa.remove();
      if (media) mediaPantalla = null; else pantallaCompleta = null;
      // el vídeo pequeño sigue donde iba: se le pasa el punto en el que estaba el grande
    };
    const alCambiarPantalla = () => {
      if (cerrado || doc.fullscreenElement === capa || capa.dataset.nativa !== '1') return;
      // Firefox no deja interceptar Esc en pantalla completa nativa: si había una misión maximizada, Esc solo la cierra a ella
      // y el monitor se queda cubriendo la ventana (otro Esc lo cierra).
      if (!media && misionMax) { misionMax.cerrar(); capa.dataset.nativa = ''; capa.classList.add('sin-nativa'); try { capa.focus({ preventScroll: true }); } catch (_) {} return; }
      cerrar();
    };
    const teclas = (e) => {
      if (cerrado) return;
      if (media && pantallaCompleta) return;   // con la pantalla completa encima, las teclas son suyas
      if (misionMax && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); misionMax.cerrar(); return; }   // Esc cierra primero la misión maximizada
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key;
      if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cerrar(); }
      else if (k === 'ArrowRight') { e.preventDefault(); e.stopImmediatePropagation(); rep.siguiente(); }
      else if (k === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); rep.anterior(); }
      else if (k === ' ' || k === 'Spacebar') { e.preventDefault(); e.stopImmediatePropagation(); rep.alternarPausa(); }
      else if (k === 'm' || k === 'M') { e.preventDefault(); e.stopImmediatePropagation(); rep.alternarMute(); }
      else if (!media && (k === 'r' || k === 'R')) { e.preventDefault(); e.stopImmediatePropagation(); alternarCajaIdea('completa'); }   // pantalla completa: R muestra u oculta la caja del consejero
    };
    v.addEventListener('ended', () => { const a = rep.actual(); if (a && v.getAttribute('data-idea-id') !== String(a.id)) return; if (!cerrado && rep.lista.length > 1) rep.siguiente(); else if (!cerrado) { v.currentTime = 0; if (!rep.pausado) v.play()?.catch?.(() => {}); } });
    if (media) {
      // Un clic en el vídeo cierra (con el retardo que distingue clic de doble clic); el doble clic abre la pantalla completa.
      capa.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('.mac-idea-media-cerrar')) { e.preventDefault(); e.stopPropagation(); cerrar(); return; }
        if (e.detail >= 2) return;
        if (pendienteClic) clearTimeout(pendienteClic);
        pendienteClic = setTimeout(() => { pendienteClic = null; cerrar(); }, IDEA_DOBLE_CLIC_MS);
      });
      capa.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); if (pendienteClic) { clearTimeout(pendienteClic); pendienteClic = null; } abrir('completa'); });
      // Si la barra deja de enseñar #idea (llega una captura real, Pong…), la media pantalla se retira sola.
      vigila = setInterval(() => { if (!cerrado && !ideaEnPantallaBarra(root)) cerrar(); else rotReajustar(); }, 500);
      if (vigila && typeof vigila.unref === 'function') vigila.unref();
    } else capa.addEventListener('dblclick', (e) => { e.preventDefault(); e.stopPropagation(); cerrar(); });
    doc.addEventListener('keydown', teclas, true);
    doc.addEventListener('fullscreenchange', alCambiarPantalla);
    if (rep.alCambiar) quitar = rep.alCambiar(pintar);
    if (media) mediaPantalla = { cerrar, capa, video: v, estado: () => ({ abierta: !cerrado, paused: v.paused, muted: v.muted, id: v.getAttribute('data-idea-id') }) }; else pantallaCompleta = { cerrar, capa, video: v };
    pintar();
    try { capa.focus({ preventScroll: true }); } catch (_) {}
    if (media) return;
    let pedido = null;
    try { pedido = capa.requestFullscreen ? capa.requestFullscreen({ navigationUI: 'hide' }) : null; } catch (_) { pedido = null; }
    if (pedido && pedido.then) {
      pedido.then(() => {
        if (cerrado) return;
        capa.dataset.nativa = '1';
        // Chromium: con Esc capturado, el primer Esc cierra la misión maximizada y no saca de la pantalla completa
        try { if (navigator.keyboard && navigator.keyboard.lock) { const k = navigator.keyboard.lock(['Escape']); if (k && k.catch) k.catch(() => {}); } } catch (_) {}
      }).catch(() => { capa.classList.add('sin-nativa'); });
    } else capa.classList.add('sin-nativa');
  };

  const alternar = () => { if (pantallaCompleta) pantallaCompleta.cerrar(); else abrir('completa'); };
  const alternarMedia = () => { if (mediaPantalla) mediaPantalla.cerrar(); else abrir('media'); };

  // Doble clic en la pantalla: Mac pequeño del PREVIEW y Mac de la mesa.
  root.querySelectorAll('#mac-hoy-glass, .mac-scumm-glass').forEach((glass) => {
    let pendiente = null;
    const idea = () => pantallaIdea(glass) && !!reproductorIdeas;
    if (glass.classList.contains('mac-scumm-glass')) glass.title = 'Pantalla · clic: media pantalla · doble clic: pantalla completa';
    glass.addEventListener('click', (e) => {
      if (!idea()) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (e.detail >= 2) return;           // el segundo clic lo resuelve el dblclick
      if (pendiente) clearTimeout(pendiente);
      pendiente = setTimeout(() => {
        pendiente = null;
        // clic simple en el Mac pequeño: «media pantalla» (la mitad superior). En el Mac de la mesa (si se vuelve a mostrar) sigue la vista de cerca.
        if (glass.closest('.mac-scumm')) { alternarMedia(); return; }
        openFront(root, lastFetch);
      }, IDEA_DOBLE_CLIC_MS);
    }, true);
    glass.addEventListener('dblclick', (e) => {
      if (!idea()) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (pendiente) { clearTimeout(pendiente); pendiente = null; }
      alternar();
    }, true);
  });
  // Doble clic en la pantalla de la vista de cerca (el frontal grande): entra o sale.
  const frontal = root.querySelector('#mac-hoy-front .mac-hoy-front-stage');
  if (frontal) frontal.addEventListener('dblclick', (e) => {
    if (!pantallaIdea(frontal) || !reproductorIdeas) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    e.preventDefault(); e.stopPropagation();
    alternar();
  });
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.MacHoy = { todayMadrid, isHoy, seatOf, linesFor, IDLE_COPY, ERROR_COPY, paintCrt, fetchHoy, boot, setVisible, toggle, isVisible, isFocused, openFront, closeFront, fitScreen, MAC_ART_W, MODOS, setModo, modoActual, detalleLineas, ultimaMision, ultimasMisiones, envolver, avanzaPantalla, alternaPong, paraPong, mandoPong, estadoPong, DETALLE_ANCHO, chairAlias, CHAIR_ALIAS, SCREEN_JPEG, EVIDENCE_URL, EVIDENCE_POLL_MS, evidencePlacard, showRemote, clearRemote, remoteSeat, MOSAIC_SEATS, buildMosaic, refreshMosaic, pintarPantallaCrt, tituloCorto, matchesChair, ultimaCerrada, proyectoAnteriorLineas, missionCaptureUrl, mosaicHasWork, mostrarProyectoAnterior, fetchCerradas, CERRADAS_URL, CHAIR_AGENTS, MODO_INICIO, remotoEnReposo, MAC_EN_MESA, macEnMesa: () => MAC_EN_MESA, mediaPantalla: () => (mediaPantalla && mediaPantalla.estado()) || null, ideas: () => reproductorIdeas, equipoIdea: () => equipoIdea, misionMaximizada: () => !!misionMax, alternarMisionMax: () => alternarMisionMax(document, document), CAJAS, cajaLimitar, cajaEscala };
  const bootAndMaybeRemote = () => {
    boot();
    try {
      const q = new URLSearchParams(location.search);
      const who = q.get('examinar') || (location.hash.match(/^#examinar=(.+)$/i) || [])[1];
      if (who) showRemote(decodeURIComponent(who));
    } catch (_) {}
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootAndMaybeRemote);
  else bootAndMaybeRemote();
}
