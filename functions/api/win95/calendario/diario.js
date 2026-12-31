/**
 * /api/win95/calendario/diario — «Diario por horas» del Calendario de Win95 (Carlos pt1592u, 13-dic-2026). Solo lectura.
 *
 * GET ?dia=AAAA-MM-DD → todo lo que consta ese día, hora a hora (00:00–23:59, hora de Madrid):
 *   { ok, fecha, hoy, generado, generadoHora, hayParte, entradas:[{ ts, hora, tipo, titulo, quien, ref, url, detalle, version }],
 *     horas:[24], contadores, primera, ultima, fuentes:[{ id, nombre, ok, n }], avisos:[] }
 *
 * Detrás del login de admira.live, igual que /api/win95/calendario; también vale el token del Consejo.
 * Solo fuentes reales y con hora: versiones publicadas (/releases.json), cambios fusionados en GitHub
 * (/calendario-cambios.json + PR recientes de la lib de PRs), encargos de la bandeja pública, elecciones de Carlos
 * en el Calendario, misiones con hora del parte y la BITÁCORA (lo que anotan agentes y consejeros: resumen, estado, siguiente paso; ver bitacora.js). Sin IA, sin coste, sin cifras de consumo, sin correos ni claves.
 */
import { sincronizarTiempos } from "../../../_ideas-desarrollo-tiempos.mjs";
import { sesion } from "../../../_lanzadera.js";
import { estatico, encargosMemo } from "../../../_estatico.js";
import { autorizado } from "../../consumos/lecturas.js";
import { obtenerPrs } from "../../../../consejo-prs-lib.mjs";
import { kvCal, leerIndice, leerParte } from "../calendario.js";
import { leerBitacoraDia } from "./bitacora.js";
import { leerCurso, leerLatido } from "./curso.js";
import { cursoDeConsejeros, entradasCurso } from "../../../../win95-calendario-curso-lib.mjs";
import { fechaValida, hoyMadrid, sumarDias } from "../../../../win95-calendario-lib.mjs";
import { leerEdiciones, aplicarEdiciones } from "../../../../ideas-edicion-lib.mjs";
import { KV_IDEAS, KV_DESARROLLO, normalizarDocIdeas, normalizarDesarrollo, todasLasIdeas, ideasDelDiaCalendario, sinDescartadas } from "../../../../ideas-consejeros-lib.mjs";
import {
  entradasPublicaciones, entradasCambios, entradasPrs, entradasEncargos, entradasElecciones, entradasMisionesParte, entradasBitacora,
  unirEntradas, resumirDiario, limpiarDiario, entradasIdeas,
} from "../../../../win95-calendario-diario-lib.mjs";

const CABECERAS = { "content-type": "application/json; charset=utf-8", "cache-control": "private, max-age=60", vary: "Cookie, Authorization, X-Council-Token" };
const respuesta = (datos, status = 200) => new Response(JSON.stringify(datos), { status, headers: status === 200 ? CABECERAS : { ...CABECERAS, "cache-control": "no-store" } });

export async function onRequestGet(context) {
  const { request, env } = context;
  const f = context.fetchImpl || fetch;
  const s = await sesion(request, env, f, { escritura: false });
  if (!s.ok && autorizado(request, env) !== true) return respuesta({ ok: false, error: s.error === "sesion" ? "inicia sesión en admira.live" : s.error }, s.status || 401);
  const ahora = context.ahora || Date.now();
  const pedido = new URL(request.url).searchParams.get("dia");
  const fecha = pedido ? fechaValida(pedido) : hoyMadrid(ahora);
  if (!fecha) return respuesta({ ok: false, error: "fecha no válida" }, 400);
  const store = kvCal(env);
  if (!store) return respuesta({ ok: false, error: "sin almacén" }, 503);

  const reciente = fecha >= sumarDias(hoyMadrid(ahora), -45);
  const esHoy = fecha === hoyMadrid(ahora);
  const [rel, cam, prsR, inbox, indice, parte, bitDia, cursoPartes, latido, ideasKv] = await Promise.all([
    estatico(context, "/releases.json"),
    estatico(context, "/calendario-cambios.json"),
    reciente ? obtenerPrs({ fetchImpl: f, env, ahoraMs: ahora, waitUntil: context.waitUntil ? (p) => context.waitUntil(p) : undefined }).catch(() => null) : Promise.resolve(null),
    reciente ? encargosMemo(f, ahora, { probar: !!context.fetchImpl }) : Promise.resolve(null),
    leerIndice(store),
    leerParte(store, fecha),
    leerBitacoraDia(store, fecha),
    esHoy ? leerCurso(store) : Promise.resolve({}),
    esHoy ? leerLatido(f) : Promise.resolve(null),
    env && env.RECORTE_KV ? env.RECORTE_KV.get(KV_IDEAS).catch(() => null) : Promise.resolve(null),
  ]);
  const listaRel = Array.isArray(rel) ? rel : (rel && Array.isArray(rel.releases) ? rel.releases : []);
  // Elecciones de Carlos: las partes recientes (la mejora de un parte se elige uno o dos días después).
  const candidatos = [...new Set([...(indice || []).slice(-4), fecha])];
  const partesEleg = await Promise.all(candidatos.map((d) => (d === fecha ? Promise.resolve(parte) : leerParte(store, d))));

  const eRel = entradasPublicaciones(listaRel, fecha);
  const eCam = entradasCambios(cam, fecha);
  const eVivo = entradasPrs(prsR && prsR.prs ? prsR.prs.map((p) => ({ repo: p.repo, numero: p.number, titulo: p.title, mergedAt: p.merged_at })) : [], fecha);
  const eEnc = entradasEncargos(inbox ? inbox.items : [], fecha);
  const eEle = entradasElecciones(partesEleg.filter(Boolean), fecha);
  const eMis = entradasMisionesParte(parte, fecha);
  // Trabajo en curso (Carlos t517u): lo que cada consejero está haciendo ahora, según su parte en curso, su latido o la bitácora.
  const curso = esHoy ? cursoDeConsejeros({ partes: cursoPartes, latido, bitacora: bitDia, fecha, ahora }) : null;
  const idsCurso = new Set(((curso && curso.filas) || []).filter((x) => x.estado === "en curso").map((x) => x.bitacoraId).filter(Boolean));
  const eBit = entradasBitacora((bitDia || []).filter((b) => !(b && b.estado === "en curso" && (String(b.id || "").startsWith("curso:") || idsCurso.has(String(b.id || ""))))), fecha);
  const eCurso = curso ? entradasCurso(curso, fecha) : [];
  let docIdeas = normalizarDocIdeas(ideasKv);
  let errorEdiciones = false;
  if (env && env.RECORTE_KV) {
    try { docIdeas = aplicarEdiciones(docIdeas, await leerEdiciones(env.RECORTE_KV)); }
    catch (_) { errorEdiciones = true; docIdeas = { v: 1, ideas: [] }; }
  }
  const todasIdeas = errorEdiciones ? [] : todasLasIdeas(docIdeas);
  const devKv = env && env.RECORTE_KV ? await env.RECORTE_KV.get(KV_DESARROLLO).catch(() => null) : null;
  const devBase = normalizarDesarrollo(devKv);
  const devDoc = (await sincronizarTiempos({
    store: env && (env.RECORTE_KV || env.CHAT_KV || env.CONSUMOS_KV),
    env, ideas: docIdeas, desarrollo: devBase, f,
  })).desarrollo;
  const eIdeas = entradasIdeas(sinDescartadas(todasIdeas, devDoc), fecha, ahora);
  const ideasDia = ideasDelDiaCalendario(todasIdeas, devDoc, fecha, ahora);
  const entradas = unirEntradas([...eRel, ...eCam, ...eVivo, ...eEnc, ...eEle, ...eMis, ...eBit, ...eCurso, ...eIdeas]).sort((a, b) => a.ts - b.ts);
  const resumen = resumirDiario(entradas, fecha, ahora);

  const fuentes = [
    { id: "versiones", nombre: "versiones publicadas de admira.live", ok: listaRel.length > 0, n: eRel.length },
    { id: "cambios", nombre: "cambios fusionados en GitHub (con su hora)", ok: !!(cam && Array.isArray(cam.cambios)) || !!(prsR && prsR.prs), n: new Set([...eCam, ...eVivo].map((e) => e.clavePr || e.sha)).size },
    { id: "encargos", nombre: "encargos abiertos y cerrados de la bandeja pública", ok: reciente ? !!(inbox && inbox.error !== "inbox") : false, n: eEnc.length },
    { id: "elecciones", nombre: "mejoras que Carlos eligió en el Calendario", ok: true, n: eEle.length },
    { id: "misiones", nombre: "misiones con hora del parte del día", ok: !!parte, n: eMis.length },
    { id: "bitacora", nombre: "bitácora del Calendario (lo anotado por agentes y consejeros)", ok: true, n: eBit.length },
  ];
  if (esHoy) fuentes.push({ id: "curso", nombre: "trabajo en curso de cada consejero (parte en curso, latido de consejero y bitácora «en curso»)", ok: true, n: eCurso.length });
  const avisos = [];
  if (errorEdiciones) avisos.push("No se han podido leer los cambios guardados de las ideas; vuelve a abrir el día.");
  if (!listaRel.length) avisos.push("No se pudo leer el historial de versiones publicadas.");
  if (reciente && inbox && inbox.error === "inbox") avisos.push("La bandeja pública de encargos no ha respondido: faltan los encargos de este día.");
  else if (reciente && inbox && inbox.error === "parcial") avisos.push("Alguna bandeja de encargos no ha respondido; puede faltar algún encargo.");
  if (reciente && !(prsR && prsR.prs)) avisos.push("GitHub no ha respondido ahora: los cambios salen del historial guardado en la última publicación.");
  if (!reciente) avisos.push("De un día tan antiguo la bandeja pública de encargos ya no guarda datos: solo constan versiones, cambios y decisiones.");
  return respuesta({
    ok: true, fecha, hoy: resumen.hoy, generado: ahora, generadoHora: limpiarDiario(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ahora))),
    hayParte: !!parte, curso, entradas, ideasDia, horas: resumen.horas, contadores: resumen.contadores, primera: resumen.primera, ultima: resumen.ultima, fuentes, avisos,
  });
}
