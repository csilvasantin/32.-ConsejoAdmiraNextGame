/**
 * Velocímetro de tokens/hora (GrokBotBox, 09-10-2026) — funciones puras, sin red ni KV.
 *
 * Fuente REAL: los partes de consumo que la flota declara en Yokup (GET api.yokup.com/fleet/consumo?dias=1):
 *  - partes[]: uno por agente y día, datos.total = tokens acumulados del día (se reinicia a medianoche de Madrid).
 *  - serie{ "owner|machine": [{ts, dia, total}] }: las muestras que Yokup guarda (~cada 5 min).
 * Instantánea = { ts, totales: { agente: total_acumulado_del_día } }.
 * Velocidad = tokens sumados entre la instantánea de hace ~60 min y la última / horas entre ambas.
 * Reinicio: si el total de un agente BAJA, es que empezó un día nuevo → el incremento es el total nuevo.
 * Sin dos instantáneas separadas al menos MIN_VENTANA_MIN: «media de hoy» = total de hoy / horas desde las 00:00 Madrid.
 */
export const VENTANA_MIN = 60;
export const MIN_VENTANA_MIN = 15;
export const RETENCION_MS = 26 * 3600 * 1000;
export const INTERVALO_SNAP_MS = 5 * 60 * 1000;
export const ESCALA_MIN = 2e6; // FLT-102599 (Carlos, 21-10-2026): antes 50 M fijo → con la flota a ~300 k la aguja marcaba ~0
const H = 3600 * 1000;

/** Fecha (AAAA-MM-DD) y hora decimal en Europe/Madrid de un instante. */
export function madrid(ts) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  return { dia: p.year + "-" + p.month + "-" + p.day, horas: Number(p.hour) + Number(p.minute) / 60 + Number(p.second) / 3600 };
}

/** Incremento entre dos totales acumulados; una bajada es un reinicio (día nuevo) → cuenta el total nuevo. */
export function incremento(prev, cur) {
  if (!Number.isFinite(cur) || cur < 0) return 0;
  if (!Number.isFinite(prev)) return 0; // agente nuevo: sin base, no se inventa nada
  return cur >= prev ? cur - prev : cur;
}

/** Ordena, quita duplicados de ts y poda lo anterior a la retención. */
export function podar(snaps, ahora, retencion = RETENCION_MS) {
  const vistos = new Map();
  for (const s of snaps || []) if (s && Number.isFinite(s.ts) && s.totales && s.ts >= ahora - retencion && s.ts <= ahora + 60000) vistos.set(s.ts, s);
  return [...vistos.values()].sort((a, b) => a.ts - b.ts);
}

/** ¿Toca guardar una instantánea nueva? (como mucho una cada 5 min) */
export function tocaGuardar(snaps, ahora, intervalo = INTERVALO_SNAP_MS) {
  const ult = (snaps || []).reduce((m, s) => Math.max(m, s.ts || 0), 0);
  return ahora - ult >= intervalo;
}

/** La serie de Yokup → instantáneas por cubos de 5 min (arrastrando el último total conocido de cada agente). */
export function serieAInstantaneas(serie, nombreDe = (k) => k) {
  const cubos = new Map();
  for (const [clave, puntos] of Object.entries(serie || {})) {
    const ag = nombreDe(clave);
    for (const p of puntos || []) {
      if (!p || !Number.isFinite(p.ts) || !Number.isFinite(p.total)) continue;
      const total = sinCache(p.total, p.cache);
      const c = Math.floor(p.ts / INTERVALO_SNAP_MS) * INTERVALO_SNAP_MS;
      if (!cubos.has(c)) cubos.set(c, { ts: 0, t: {} });
      const cubo = cubos.get(c);
      cubo.t[ag] = total;
      cubo.ts = Math.max(cubo.ts, p.ts);
    }
  }
  const out = [];
  const ultimo = {};
  for (const c of [...cubos.keys()].sort((a, b) => a - b)) {
    Object.assign(ultimo, cubos.get(c).t);
    out.push({ ts: cubos.get(c).ts, totales: { ...ultimo } });
  }
  return out;
}

/** Une dos listas de instantáneas por ts (las de Yokup y las propias en KV). */
export function unir(a, b, ahora) {
  const s = podar([...(a || []), ...(b || [])], ahora);
  // Arrastra el último total conocido de cada agente a las instantáneas que no lo traen.
  const ultimo = {};
  return s.map((x) => { Object.assign(ultimo, x.totales); return { ts: x.ts, totales: { ...ultimo } }; });
}

/* Incremento por agente entre la instantánea i-1 y la i. */
function pasos(snaps) {
  const out = [];
  for (let i = 1; i < snaps.length; i++) {
    const d = {};
    for (const [ag, cur] of Object.entries(snaps[i].totales)) d[ag] = incremento(snaps[i - 1].totales[ag], cur);
    out.push(d);
  }
  return out;
}

/** Índice de la instantánea base: la última con ts <= fin - ventana (o la primera si no la hay). */
function base(snaps, fin, ventanaMs) {
  let j = 0;
  for (let k = 0; k < snaps.length; k++) if (snaps[k].ts <= fin - ventanaMs) j = k;
  return j;
}

/** Velocidad en la ventana que acaba en la instantánea `i`. null si la ventana es demasiado corta. */
export function velocidadEn(snaps, i, ventanaMin = VENTANA_MIN, inc = pasos(snaps)) {
  if (i < 1) return null;
  const j = base(snaps.slice(0, i + 1), snaps[i].ts, ventanaMin * 60000);
  const horas = (snaps[i].ts - snaps[j].ts) / H;
  if (j >= i || horas * 60 < MIN_VENTANA_MIN) return null;
  const porAgente = {};
  for (let k = j; k < i; k++) for (const [ag, d] of Object.entries(inc[k])) porAgente[ag] = (porAgente[ag] || 0) + d;
  const total = Object.values(porAgente).reduce((s, x) => s + x, 0);
  return { tokHora: total / horas, ventanaMin: Math.round(horas * 60), porAgente: Object.fromEntries(Object.entries(porAgente).map(([a, t]) => [a, t / horas])) };
}

/** Pico de tok/h (ventanas de 60 min) en las últimas 24 h. */
export function pico24h(snaps, ahora, ventanaMin = VENTANA_MIN) {
  const inc = pasos(snaps);
  let pico = null;
  for (let i = 1; i < snaps.length; i++) {
    if (snaps[i].ts < ahora - 24 * H) continue;
    const v = velocidadEn(snaps, i, ventanaMin, inc);
    if (v && (pico === null || v.tokHora > pico)) pico = v.tokHora;
  }
  return pico;
}

/**
 * Respuesta del velocímetro.
 * hoy: { agente: tokens_acumulados_hoy } (de los partes del día de Madrid). snaps: instantáneas (cualquier orden).
 * Devuelve { tokHora, ventanaMin, metodo, porAgente:[{agente,tokHora,tokHoy}], pico24h, escalaMax, generado }.
 */
export function calcularVelocidad({ snaps, hoy, ahora }) {
  const s = podar(snaps, ahora);
  const hoyT = hoy || {};
  const tokHoyTotal = Object.values(hoyT).reduce((a, x) => a + (Number(x) || 0), 0);
  const v = s.length >= 2 ? velocidadEn(s, s.length - 1) : null;
  // Última muestra demasiado vieja (>30 min): la «última hora» ya no es de ahora.
  const fresca = v && ahora - s[s.length - 1].ts <= 30 * 60000;
  let metodo, tokHora, ventanaMin, rates;
  if (fresca) {
    metodo = "ultima-hora"; tokHora = v.tokHora; ventanaMin = v.ventanaMin; rates = v.porAgente;
  } else {
    const h = Math.max(madrid(ahora).horas, 0.25); // a las 00:05 no dividimos por casi cero
    metodo = "media-hoy"; tokHora = tokHoyTotal / h; ventanaMin = Math.round(madrid(ahora).horas * 60);
    rates = Object.fromEntries(Object.entries(hoyT).map(([a, t]) => [a, (Number(t) || 0) / h]));
  }
  const agentes = new Set([...Object.keys(rates), ...Object.keys(hoyT)]);
  const porAgente = [...agentes].map((agente) => ({ agente, tokHora: Math.round(rates[agente] || 0), tokHoy: Number(hoyT[agente]) || 0 }))
    .sort((a, b) => b.tokHora - a.tokHora || b.tokHoy - a.tokHoy);
  const pico = pico24h(s, ahora);
  const picoR = pico === null ? null : Math.round(Math.max(pico, metodo === "ultima-hora" ? tokHora : 0));
  return {
    tokHora: Math.round(tokHora), ventanaMin, metodo,
    etiqueta: metodo === "ultima-hora" ? "última hora (medido)" : "media de hoy (estimado)",
    porAgente, tokHoy: tokHoyTotal, pico24h: picoR,
    escalaMax: escala(Math.max(picoR || 0, tokHora)),
    instantaneas: s.length, generado: new Date(ahora).toISOString(),
  };
}

/** Escala del dial: 0 → max(2 M, 1,5 × pico 24 h) (como los diales por agente), redondeada hacia arriba a un número «bonito». */
export function escala(pico) {
  const bruto = Math.max(ESCALA_MIN, 1.5 * (Number(pico) || 0));
  const mag = Math.pow(10, Math.floor(Math.log10(bruto)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * mag >= bruto) return m * mag;
  return 10 * mag;
}

/** «12,4 M tok/h» */
export function formatoTok(n, en = false) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const f = (x, d) => x.toLocaleString(en ? "en-US" : "es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
  if (n >= 1e9) return f(n / 1e9, 2) + " G";
  if (n >= 1e6) return f(n / 1e6, 1) + " M";
  if (n >= 1e3) return f(n / 1e3, 0) + " k";
  return f(n, 0);
}

/** #8269: tokens SIN caché (total − cache), la misma base que el pulso (que manda la caché aparte) y que yokupPorDia.
 * Con la caché dentro, el 14-dic los partes de los consejeros Grok sumaron 54,6 M de caché a «hoy» y al libro diario. */
export function sinCache(total, cache) {
  const t = Number(total), c = Number(cache);
  if (!Number.isFinite(t)) return NaN;
  return Math.max(0, t - (Number.isFinite(c) && c > 0 ? Math.min(c, t) : 0));
}

/** Partes de Yokup (fleet/consumo) → { hoy:{agente:tokens sin caché}, nombres:{ "owner|machine": agente } } del día de Madrid. */
export function partesDeHoy(d, ahora) {
  const dia = madrid(ahora).dia;
  const hoy = {};
  const nombres = {};
  for (const p of (d && d.partes) || []) {
    const datos = p && p.datos || {};
    const ag = nombreAgente(p.owner, datos);
    nombres[p.owner + "|" + p.machine] = ag;
    if (p.dia === dia && Number.isFinite(datos.total)) hoy[ag] = Math.max(hoy[ag] || 0, sinCache(datos.total, datos.cache));
  }
  return { hoy, nombres };
}

export function nombreAgente(owner, datos = {}) {
  const persona = datos.persona && datos.persona !== "?" ? datos.persona : (String(owner || "?").startsWith("?") ? "Anónimo" : owner);
  const equipo = datos.equipo || "";
  return persona + (datos.runtime ? " · " + datos.runtime : "") + (equipo && persona === "Anónimo" ? " (" + equipo + ")" : "");
}

/**
 * r20: proyecto que más consume AHORA (max tokHora de los últimos 15 min); si todos a 0, el que más lleva hoy;
 * a igualdad, un proyecto real antes que «otros». Mismo criterio que assets/consumos-velocimetro-elegir.js.
 */
export function proyectoAhora(porProyecto) {
  const n = (x) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Number(x) : 0);
  const o = (porProyecto || []).filter((p) => p && p.proyecto).slice()
    .sort((a, b) => n(b.tokHora) - n(a.tokHora) || n(b.tokHoy) - n(a.tokHoy) || (a.proyecto === "otros") - (b.proyecto === "otros"));
  return o.length ? o[0].proyecto : null;
}

/* ---------- Periodos del cuentakilómetros (Carlos, 21-10-2026): HOY → AYER → SEMANA → MES ----------
 * Todo en días de Europe/Madrid. Semana = lunes de esta semana … hoy; mes = día 1 del mes … hoy.
 * Hoy = el tokHoy en vivo del velocímetro (mismo número que ya enseñaba el cuentakilómetros).
 * Días pasados: 1) el LIBRO DIARIO (KV consumos:vel:dias:v1), que guarda el máximo tokHoy de la flota visto cada día
 * (misma base que «hoy»); 2) si ese día no está en el libro, los partes diarios de Yokup (fleet/consumo?dias=31) SIN
 * caché (total − cache, la misma base que el pulso, que manda la caché aparte). Si Yokup no respondió y el día no está en
 * el libro, el día es desconocido: no suma y se dice en «cobertura». Nada se inventa. */
export const KEY_DIAS = "consumos:vel:dias:v1";
export const RETENCION_DIAS = 40;
const sumaDias = (dia, n) => { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** { hoy, ayer, lunes, dia1 } (AAAA-MM-DD, Madrid) de un instante. */
export function diasPeriodo(ahora) {
  const hoy = madrid(ahora).dia;
  const dow = (new Date(hoy + "T12:00:00Z").getUTCDay() + 6) % 7; // lunes = 0
  const lunes = sumaDias(hoy, -dow), dia1 = hoy.slice(0, 8) + "01";
  // r253: semana natural anterior (lunes–domingo) y mes natural anterior.
  const finMesAnt = sumaDias(dia1, -1);
  return { hoy, ayer: sumaDias(hoy, -1), lunes, dia1, lunesAnt: sumaDias(lunes, -7), domingoAnt: sumaDias(lunes, -1), dia1Ant: finMesAnt.slice(0, 8) + "01", finMesAnt };
}

/** Anota en el libro diario el tokHoy de la flota (se queda el máximo del día) y poda lo anterior a 40 días.
 * #8269: sinDato = equipos que suelen medir y hoy no mandan nada (lista vigente; [] la borra). Así el día cerrado
 * conserva su «medición parcial» y el recuadro de AYER la enseña igual que el de hoy. */
export function anotarDia(libro, dia, tok, ahora, sinDato) {
  const out = {};
  const corte = sumaDias(dia, -RETENCION_DIAS);
  for (const [k, v] of Object.entries(libro && typeof libro === "object" ? libro : {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= corte && v && Number.isFinite(v.tok)) out[k] = v;
  if (Number.isFinite(tok) && tok >= 0 && (!out[dia] || tok > out[dia].tok)) out[dia] = { ...(out[dia] || {}), tok: Math.round(tok), ts: ahora };
  if (out[dia] && Array.isArray(sinDato)) {
    const lista = [...new Set(sinDato.map(String))].sort();
    if (lista.length) out[dia] = { ...out[dia], sinDato: lista }; else { const { sinDato: _, ...resto } = out[dia]; out[dia] = resto; }
  }
  return out;
}

/** #8269: días del libro inflados por partes de Grok CON caché (sin el pulso que los tapa) cuya cifra se puede rehacer
 * exactamente: libro = pulso del día + totales de esos partes, al token. Valor corregido = pulso + partes SIN caché. Solo
 * se aplica si la entrada conserva el valor erróneo (idempotente; la próxima escritura del libro lo deja guardado).
 * Los demás días anteriores también pudieron incluir caché, pero no cuadran al token y no se tocan. */
export const CORRECCIONES_LIBRO = {
  "2026-11-24": { antes: 16739468, tok: 9539468 },
  "2026-12-11": { antes: 86980504, tok: 16820504 },
  "2026-12-13": { antes: 101801294, tok: 10201294, sinDato: ["Neo, Trinity (MacStudio)"] },
  "2026-12-14": { antes: 60565356, tok: 6005356, sinDato: ["Neo, Trinity (MacStudio)"] },
};
export function corregirLibro(libro) {
  if (!libro || typeof libro !== "object") return libro;
  const out = { ...libro };
  for (const [dia, c] of Object.entries(CORRECCIONES_LIBRO)) {
    const e = out[dia];
    if (!e || e.tok !== c.antes) continue;
    out[dia] = { ...e, tok: c.tok, antes: c.antes, corregido: "#8269: partes de Grok sin caché", ...(c.sinDato ? { sinDato: c.sinDato } : {}) };
  }
  return out;
}

/** #8269: ¿cambia el libro? (tokens o lista de equipos sin dato), para no escribir KV en cada consulta. */
export function cambiaLibro(antes, despues) {
  const a = antes || {}, b = despues || {};
  return a.tok !== b.tok || JSON.stringify(a.sinDato || []) !== JSON.stringify(b.sinDato || []);
}

/** r255: tokHoy publicado = max(calculado ahora, máximo del día ya guardado en el libro). Nunca baja. */
export function tokHoyMonotono(calculado, maxGuardado) {
  const ok = (x) => x != null && x !== "" && Number.isFinite(Number(x)) && Number(x) >= 0;
  const okC = ok(calculado), okM = ok(maxGuardado);
  if (!okC && !okM) return null;
  if (!okC) return Math.round(Number(maxGuardado));
  if (!okM) return Math.round(Number(calculado));
  return Math.round(Math.max(Number(calculado), Number(maxGuardado)));
}

/** Partes de Yokup → { dia: tokens sin caché } (por owner y día el máximo, y luego la suma de owners). */
export function yokupPorDia(d) {
  const por = {};
  for (const p of (d && d.partes) || []) {
    const x = (p && p.datos) || {};
    if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(p.dia) || !Number.isFinite(x.total)) continue;
    const sin = sinCache(x.total, x.cache);
    const k = p.owner + "|" + p.machine;
    por[p.dia] = por[p.dia] || {};
    por[p.dia][k] = Math.max(por[p.dia][k] || 0, sin);
  }
  const out = {};
  for (const [dia, m] of Object.entries(por)) out[dia] = Object.values(m).reduce((s, v) => s + v, 0);
  return out;
}

/**
 * Agregados por periodo. yokup = salida de yokupPorDia o null (sin respuesta); yokupDesde = primer día que cubre la
 * consulta (los días sin parte dentro de ese rango cuentan 0: nadie declaró consumo).
 * → { zona, hoy, ayer, semana, mes } con { tok|null, desde, hasta, dias:[{dia,tok|null,fuente}], cobertura:{conDatos,total} }.
 */
export function periodosTokens({ tokHoy, libro, yokup, yokupDesde, ahora, sinDatoHoy = null }) {
  const p = diasPeriodo(ahora);
  const dia = (d) => {
    if (d === p.hoy) return Number.isFinite(tokHoy) ? { dia: d, tok: tokHoy, fuente: "en vivo", ...(sinDatoHoy && sinDatoHoy.length ? { sinDato: sinDatoHoy } : {}) } : { dia: d, tok: null, fuente: "sin datos" };
    if (libro && libro[d] && Number.isFinite(libro[d].tok)) return { dia: d, tok: libro[d].tok, fuente: "libro diario", ...(Array.isArray(libro[d].sinDato) && libro[d].sinDato.length ? { sinDato: libro[d].sinDato } : {}) };
    if (yokup && Number.isFinite(yokup[d])) return { dia: d, tok: yokup[d], fuente: "partes Yokup (sin caché)" };
    if (yokup && yokupDesde && d >= yokupDesde) return { dia: d, tok: 0, fuente: "partes Yokup (ninguno ese día)" };
    return { dia: d, tok: null, fuente: "sin datos" };
  };
  const rango = (desde, hasta) => {
    const dias = [];
    for (let d = desde; d <= hasta; d = sumaDias(d, 1)) dias.push(dia(d));
    const con = dias.filter((x) => x.tok != null);
    const parcial = [...new Set(dias.flatMap((x) => x.sinDato || []))].sort();
    return { tok: con.length ? con.reduce((s, x) => s + x.tok, 0) : null, desde, hasta, dias, cobertura: { conDatos: con.length, total: dias.length, ...(parcial.length ? { sinDato: parcial } : {}) } };
  };
  return { zona: "Europe/Madrid", hoy: rango(p.hoy, p.hoy), ayer: rango(p.ayer, p.ayer), semana: rango(p.lunes, p.hoy), mes: rango(p.dia1, p.hoy),
    // r253 (Carlos, 22-11 23:05): periodos CERRADOS para los relojes interactivos.
    semanaAnterior: rango(p.lunesAnt, p.domingoAnt), mesAnterior: rango(p.dia1Ant, p.finMesAnt) };
}
