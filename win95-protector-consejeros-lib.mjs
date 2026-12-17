/** Protectores de pantalla de los consejeros LEYENDA (Carlos, 12-dic-2026, t1577u):
 *  «creamos un screensaver de cada consejero leyenda y al activarlo nos explican lo último que han hecho».
 *  Lógica pura (sin red): la lista de leyendas con su retrato y el guion en primera persona, construido SOLO con
 *  datos reales de su bandeja pública de Yokup (bot.yokup.com/api/public/inbox?persona=…) y su latido
 *  (mcp.admira.live/consejeros/latido). Nada inventado: si no hay nada, se dice tal cual.
 *  Sillas de Leyendas: consejo-sillas-lib.mjs. Howard Schultz (CXO) no tiene retrato todavía: no entra. */

export const INBOX_URL = 'https://bot.yokup.com/api/public/inbox';
export const LATIDO_URL = 'https://mcp.admira.live/consejeros/latido';
const IMG = (s) => '/assets/protector-leyendas/' + s.replace(/^leyendas-/, '') + '.png';   // t32u: retratos reencuadrados 256x256 solo para el protector

/** id = sufijo del protector (leyenda-<id>); persona = nombre en bandeja y latido; voz = nombre en AdmiraVoces (consejeros-voces.js). */
export const LEYENDAS_PROTECTOR = Object.freeze([
  Object.freeze({ id: 'jobs', nombre: 'Steve Jobs', persona: 'Jobs', rol: 'CEO', img: IMG('steve-jobs'), voz: 'Steve Jobs' }),
  Object.freeze({ id: 'wozniak', nombre: 'Steve Wozniak', persona: 'Wozniak', rol: 'CTO', img: IMG('steve-wozniak'), voz: 'Steve Wozniak' }),
  Object.freeze({ id: 'buffett', nombre: 'Warren Buffett', persona: 'Buffett', rol: 'CFO', img: IMG('warren-buffett'), voz: 'Warren Buffett' }),
  Object.freeze({ id: 'disney', nombre: 'Walt Disney', persona: 'Disney', rol: 'CCO', img: IMG('walt-disney'), voz: 'Walt Disney' }),
  Object.freeze({ id: 'rams', nombre: 'Dieter Rams', persona: 'Rams', rol: 'CDO', img: IMG('dieter-rams'), voz: 'Dieter Rams' }),
  Object.freeze({ id: 'lucas', nombre: 'George Lucas', persona: 'Lucas', rol: 'CSO', img: IMG('george-lucas'), voz: 'George Lucas' }),
]);
export const PREFIJO = 'leyenda-';
export const CARGOS = Object.freeze({ CEO: 'consejero delegado', CTO: 'director de tecnología', CFO: 'director financiero', CCO: 'director creativo', CDO: 'director de diseño', CSO: 'director de narrativa' });

export function leyendaPorSaver(id) {
  const k = String(id || '');
  if (!k.startsWith(PREFIJO)) return null;
  return LEYENDAS_PROTECTOR.find((l) => PREFIJO + l.id === k) || null;
}
export function urlBandeja(leyenda) { return INBOX_URL + '?persona=' + encodeURIComponent(leyenda.persona); }

const PRIVADO = /192\.168\.|\b10\.\d+\.\d+\.\d+|\b100\.\d+\.\d+\.\d+|[\w.+-]+@[\w-]+\.[\w.]+|ssh-ed25519|ghp_|sk-[A-Za-z0-9]{12,}|Bearer\s|\b[0-9a-f]{2}(:[0-9a-f]{2}){5}\b|token|clave|contraseña|password|\bPIN\b/i;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Fecha y hora en Madrid de un instante en segundos → { dia: 'AAAA-MM-DD', d, m, hhmm }. */
export function enMadrid(ts) {
  const f = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  const p = {}; for (const x of f.formatToParts(new Date(Number(ts) * 1000))) p[x.type] = x.value;
  const hh = p.hour === '24' ? '00' : p.hour;
  return { dia: p.year + '-' + p.month + '-' + p.day, d: Number(p.day), m: Number(p.month), hhmm: hh + ':' + p.minute };
}
/** «hoy a las 00:18», «ayer a las 00:19», «el 9 de diciembre». */
export function cuando(ts, ahoraS) {
  if (!(Number(ts) > 0)) return '';
  const a = enMadrid(ts), h = enMadrid(ahoraS), ay = enMadrid(Number(ahoraS) - 86400);
  if (a.dia === h.dia) return 'hoy a las ' + a.hhmm;
  if (a.dia === ay.dia) return 'ayer a las ' + a.hhmm;
  return 'el ' + a.d + ' de ' + MESES[a.m - 1];
}

/** Primera línea útil del encargo, sin canal entre corchetes, fechas, enlaces, paréntesis ni criterios. */
export function lineaLimpia(texto) {
  const lineas = String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^\[entrega\]/i.test(l) && !/^✅/.test(l));
  let t = lineas[0] || '';
  t = t.replace(/^\s*(\[[^\]]{1,40}\]\s*)+/, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\([^)]*\)?/g, ' ')
    .replace(/[·—–-]?\s*\b\d{1,2}[-/](\d{1,2}|ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*[-/]\d{2,4}\b/gi, ' ')
    .replace(/#\d+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  t = t.split(/(?<=[a-záéíóúñ0-9])[.;]\s/i)[0].replace(/[\s,;:.·—–-]+$/, '').trim();
  return t;
}

const NUM = { 1: 'una', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco' };
/** Encargo → frase corta en primera persona y pasado, sin jerga. '' si no hay nada enseñable. */
export function fraseHecho(texto) {
  const crudo = String(texto || '');
  if (PRIVADO.test(crudo.split(/\r?\n/)[0] || '')) return '';
  const chat = /^\s*\[chat-[^\]]+\]\s*Carlos Silva\s*→/i.test(crudo);
  if (chat) return 'contesté a Carlos en el chat de admira.live';
  let t = lineaLimpia(crudo);
  if (!t) return '';
  let m;
  if (/^parte del d[ií]a y \d+ mejoras/i.test(t)) return 'preparé el parte del día y tres mejoras para hoy';
  if ((m = /^(\d)\s+mejoras\s+(.+?)\s+para hoy\b/i.exec(t))) return 'propuse ' + (NUM[m[1]] || m[1]) + ' mejoras para ' + m[2].trim() + ', para que Carlos elija';
  if ((m = /^petici[oó]n (?:directa )?de carlos\s*:?\s*«?\s*(.+?)»?$/i.exec(t))) {
    const p = m[1].replace(/[«»"]/g, '').split(' ').filter(Boolean);
    return 'atendí una petición directa de Carlos: «' + (p.length > 12 ? p.slice(0, 12).join(' ') + '…' : p.join(' ')) + '»';
  }
  t = t.replace(/^(woz|jobs|lucas|walt|disney|wozniak)\s*:\s*/i, '');
  const pal = t.split(' ').filter(Boolean);
  const corto = pal.length > 14 ? pal.slice(0, 14).join(' ').replace(/[\s,;:.]+$/, '') + '…' : pal.join(' ');
  return 'cerré el encargo «' + corto + '»';
}
export function fraseEnCurso(texto) {
  const f = fraseHecho(texto);
  if (!f) return '';
  return f.replace(/^cerré el encargo/, 'el encargo').replace(/^propuse/, 'proponer').replace(/^preparé/, 'preparar').replace(/^contesté/, 'contestar');
}

const hechos = (items) => (Array.isArray(items) ? items : [])
  .filter((it) => it && it.status === 'done' && Number(it.done_at || it.ts) > 0)
  .sort((a, b) => Number(b.done_at || b.ts) - Number(a.done_at || a.ts));

/**
 * Guion en primera persona. items = bandeja pública del consejero (o null si no se pudo leer);
 * latido = su entrada en el latido (o null). → { frases: [..], texto, hechos: n, fuente }
 */
export function guion(leyenda, items, latido, ahoraS) {
  const ahora = Number(ahoraS) || Math.floor(Date.now() / 1000);
  const frases = ['Hola, soy ' + leyenda.nombre + ', ' + (CARGOS[leyenda.rol] || leyenda.rol) + ' del Consejo de Leyendas.'];
  if (items == null) {
    frases.push('Ahora mismo no puedo leer mi bandeja de encargos, así que no te cuento nada que no pueda comprobar.');
    return { frases, texto: frases.join(' '), hechos: 0, fuente: 'sin-datos' };
  }
  const hs = hechos(items);
  const enCurso = (Array.isArray(items) ? items : []).filter((it) => it && (it.status === 'in_progress' || it.status === 'ack'))
    .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0));
  if (!hs.length && !enCurso.length) {
    frases.push('Todavía no tengo encargos registrados en admira.live, así que no tengo trabajo reciente que contarte.');
    return { frases, texto: frases.join(' '), hechos: 0, fuente: 'bandeja' };
  }
  const vistos = new Set();
  const lista = [];
  for (const it of hs) {
    const f = fraseHecho(it.text);
    if (!f || vistos.has(f)) continue;
    vistos.add(f); lista.push({ f, ts: Number(it.done_at || it.ts) });
    if (lista.length >= 3) break;
  }
  if (lista.length) {
    const hoy = enMadrid(ahora).dia;
    if (enMadrid(lista[0].ts).dia !== hoy) frases.push('Hoy no he cerrado nada nuevo.');
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    frases.push(cap(cuando(lista[0].ts, ahora)) + ' ' + lista[0].f + '.');
    for (const x of lista.slice(1)) frases.push('Antes, ' + cuando(x.ts, ahora) + ', ' + x.f + '.');
  } else if (hs.length) {
    frases.push('He cerrado encargos, pero ninguno se puede contar aquí sin enseñar datos privados.');
  }
  const it0 = enCurso[0];
  let ec = it0 ? fraseEnCurso(it0.text) : '';
  if (it0 && (!ec || /lo decidi[oó]|\bhoy\b|\bayer\b/i.test(ec))) ec = 'un encargo que me llegó ' + (cuando(it0.ts, ahora) || 'hace unos días');
  if (ec) frases.push('Y tengo en marcha ' + ec + '.');
  else if (latido && latido.modo === 'trabajando' && !latido.caducado) frases.push('Ahora mismo estoy trabajando.');
  return { frases, texto: frases.join(' '), hechos: lista.length, fuente: 'bandeja' };
}

/** Flechas del protector (Carlos 12-dic-2026, t31u): una a cada lado; con el ratón encima parpadea y, a los 5 s sin
 *  salir, pasa a la leyenda anterior (izq) o siguiente (der). Cualquier clic o tecla quita el protector. Lógica pura. */
export const ESPERA_FLECHA_MS = 5000;
export const FLECHA = Object.freeze({ ancho: 72, alto: 96, borde: 10, centroPct: 0.29, margen: 14 });

/** Leyenda vecina de la que se muestra (delta -1 anterior, +1 siguiente), dando la vuelta a la lista. */
export function leyendaVecina(id, delta, lista = LEYENDAS_PROTECTOR) {
  const n = lista.length; if (!n) return null;
  const i = lista.findIndex((l) => l.id === String(id || '').replace(PREFIJO, ''));
  const d = delta < 0 ? -1 : 1;
  return lista[((i < 0 ? 0 : i) + d + n) % n];
}
/** Flecha bajo el puntero (x, y relativos al protector de ancho W y alto H): 'izq' | 'der' | null. Zona algo mayor que el icono. */
export function flechaEn(x, y, W, H) {
  const { ancho, alto, borde, centroPct, margen } = FLECHA;
  const cy = H * centroPct;
  if (!(y >= cy - alto / 2 - margen && y <= cy + alto / 2 + margen)) return null;
  if (x >= 0 && x <= borde + ancho + margen) return 'izq';
  if (x <= W && x >= W - (borde + ancho + margen)) return 'der';
  return null;
}


/** Avance solo del protector (Carlos 12-dic-2026, t32u): si nadie toca en 1 minuto, pasa a la leyenda siguiente. */
export const ESPERA_AUTO_MS = 60000;
