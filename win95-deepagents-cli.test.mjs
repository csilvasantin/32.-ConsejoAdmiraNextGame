import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  agenteDe, asMs, consejeroDe, maquinaDe, nombreConsejeroCarpeta, etiquetaParejaDe, remitenteVisible, REMITENTE_CARLOS, parejaDeCom, parejasDeCom, agruparParejas, desdeDirectaDA,
  equipoCarpetaDe, equipoDeCom, consejeroCarpetaDe, consejerosDeCom, agruparVistasDA, esComDeVista, mailsDeVista, appDeCom, tipoAppDe,
  EQUIPOS_DACOM, CONSEJEROS_DACOM_ACTUALES, CONSEJEROS_DACOM_LEYENDAS, DEEPAGENTS_DACOM_CARPETA, ARQUITECTO_CARPETA,
  desdeEncargoDA, desdeMensajeDA, latidosDe, bolitaDe,
  lineasCli, nombreFicheroCom, textoFicheroCom, construirComunicacionesDA, contieneSecretoDA, NOTA_STREAM, CC_CARLOS,
  aplicarLeidosDA, noLeidosPorPareja, totalNoLeidosDA, etiquetaCarpetaDA, guardarIdLeidoDA, guardarLeidosParejaDA,

} from "./win95-deepagents-cli-lib.mjs";
import { onRequestGet, construir } from "./functions/api/win95/deepagents-comunicaciones.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = Date.parse("2026-11-27T10:05:00Z"); // 11:05 Madrid

const ENC_ORACULO = { id: "7749", ts: "1795773565", from_name: "status-web · JobsGrokBot", target_persona: "Oraculo", target_machine: "macmini", status: "pending", done_at: "None", ack_at: "None", project_id: "admira-live", etiqueta: "#7749.11.27", text: "Jobs (CEO): construye el poller de flota. token=abcd1234efgh y IP 192.168.1.20" };
const ENC_NEO = { id: "7621", ts: "1795505400", from_name: "status-web · JobsGrokBot", target_persona: "Neo", target_machine: "macstudio", status: "in_progress", ack_at: "1795505760", done_at: "None", project_id: "admira-live", etiqueta: "#7621.11.19", text: "Screen sync AdmiraNeXT01–05" };
const ENC_TRIN = { id: "7700", ts: "1795400000", from_name: "status-web · Jensen Huang (por orden de Carlos Silva,", target_persona: "Trinity", target_machine: "macbookairrosa", status: "done", ack_at: "1795400100", done_at: "1795409000", project_id: "admira-live", text: "Algo hecho" };

test("agenteDe, asMs, consejeroDe y maquinaDe normalizan sin inventar", () => {
  assert.equal(agenteDe("oráculo").persona, "Oraculo");
  assert.equal(agenteDe("OraculoAdmiraNeXT03").nombre, "Oráculo");
  assert.equal(agenteDe("Jobs"), null);
  assert.equal(asMs("1795773565"), 1795773565000);
  assert.equal(asMs("None"), 0);
  assert.equal(consejeroDe("status-web · JobsGrokBot"), "Jobs");
  assert.equal(consejeroDe("status-web · Jensen Huang (por orden de Carlos Silva,"), "Jensen Huang");
  assert.equal(consejeroDe(""), "Consejo de Silicio");
  assert.equal(maquinaDe("192.168.1.4"), "");
  assert.equal(maquinaDe("macmini"), "macmini");
});

test("desdeEncargoDA: todos los estados, eventos reales y texto saneado", () => {
  const c = desdeEncargoDA(ENC_ORACULO, "Oraculo");
  assert.equal(c.encargo, 7749);
  assert.equal(c.estado, "pending");
  assert.equal(c.de, "Jobs");
  assert.equal(c.para, "Oráculo");
  assert.equal(c.maquina, "macmini");
  assert.equal(c.proyecto, "admira-live");
  assert.ok(!/192\.168/.test(c.texto) && !/abcd1234efgh/.test(c.texto));
  assert.deepEqual(c.eventos.map((e) => e.tipo), ["orden"]);
  const t = desdeEncargoDA(ENC_TRIN, "Trinity");
  assert.deepEqual(t.eventos.map((e) => e.tipo), ["orden", "acuse", "cierre"]);
  assert.equal(t.estadoEs, "hecho");
});

test("desdeMensajeDA solo acepta mensajes con un DeepAgent", () => {
  assert.equal(desdeMensajeDA({ id: 1, de: "Jobs", para: "Wozniak", texto: "hola", hora: AHORA }), null);
  const m = desdeMensajeDA({ id: 2, de: "Jobs", para: "Oraculo", para_tipo: "agente", texto: "¿Vas con el poller?", hora: AHORA });
  assert.equal(m.para, "Oráculo");
  assert.equal(m.tipo, "mensaje");
});

test("latidos y bolita: rojo trabajando, verde libre, amarillo sin señal", () => {
  const lat = latidosDe([{ persona: "Neo", machine: "MacBook Pro 16", runtime: "Claude", updated: String(AHORA / 1000 - 10), task: "algo" }, { persona: "Neo", machine: "Viejo", updated: String(AHORA / 1000 - 900) }], AHORA);
  assert.equal(lat.Neo.maquina, "MacBook Pro 16");
  assert.equal(lat.Neo.vivo, true);
  assert.equal(bolitaDe(true, lat.Neo), "rojo");
  assert.equal(bolitaDe(false, lat.Neo), "verde");
  assert.equal(bolitaDe(false, null), "amarillo");
});

test("lineasCli nunca fabrica terminal: eventos reales + nota honesta de stream", () => {
  const c = desdeEncargoDA(ENC_NEO, "Neo");
  const lines = lineasCli(c, null, AHORA);
  assert.deepEqual(lines.map((l) => l.tipo), ["orden", "acuse", "estado", "latido", "stream"]);
  assert.ok(lines.at(-1).txt.includes(NOTA_STREAM));
  assert.match(lines[0].hora, /^\d\d-11 \d\d:\d\d$/);
});

test("fichero .txt legible con cabecera, acuse honesto y sin caracteres prohibidos en el nombre", () => {
  const c = desdeEncargoDA(ENC_ORACULO, "Oraculo");
  const n = nombreFicheroCom(c);
  assert.ok(n.endsWith(".txt") && !/[\\/:*?"<>|]/.test(n));
  const t = textoFicheroCom(c);
  assert.match(t, /De:\s+Jobs/);
  assert.match(t, /sin acuse todavía \(recepción en sesión real sin verificar\)/);
});

test("construirComunicacionesDA: comunicaciones, activos, cola y carpetas de Misiones", () => {
  const d = construirComunicacionesDA({
    bandejas: { Neo: [ENC_NEO], Oraculo: [ENC_ORACULO], Trinity: [ENC_TRIN] },
    mensajes: [{ id: 9, de: "Jobs", para: "Oraculo", para_tipo: "agente", texto: "ping", hora: AHORA - 1000 }],
    presence: [{ persona: "Neo", machine: "MacBook Pro 16", runtime: "Claude", updated: String(AHORA / 1000 - 5) }],
    ahora: AHORA,
  });
  assert.equal(d.total, 4);
  assert.equal(d.comunicaciones[0].tipo, "mensaje");
  assert.equal(d.activos.length, 1);
  assert.equal(d.activos[0].persona, "Neo");
  assert.equal(d.activos[0].bolita, "rojo");
  assert.equal(d.activos[0].streamEnVivo, false);
  assert.match(d.activos[0].cabecera, /^#7621\.11\.19 · Jobs → Neo · macstudio · admira-live$/);
  assert.equal(d.enCola[0].etiqueta, "#7749.11.27");
  const fo = d.carpetas.find((c) => c.persona === "Oraculo");
  assert.equal(fo.id, "fld-deep-oraculo");
  assert.equal(fo.ficheros.length, 2);
  assert.ok(d.comunicaciones.every((c) => c.textoFichero && c.nombreFichero && c.asunto));
  assert.equal(contieneSecretoDA(JSON.stringify(d)), false);
});


test("nombreConsejeroCarpeta y parejaDeCom agrupan ambos sentidos sin jerarquía fija", () => {
  assert.equal(nombreConsejeroCarpeta("status-web · Jensen Huang (por orden de Carlos Silva,"), "Huang");
  assert.equal(nombreConsejeroCarpeta("Elon Musk"), "Elon");
  assert.equal(nombreConsejeroCarpeta("JobsGrokBot"), "Jobs");
  assert.equal(nombreConsejeroCarpeta("Arquitecto"), "Arquitecto");
  assert.equal(nombreConsejeroCarpeta("Trinity"), null);
  const ida = parejaDeCom({ de: "Jobs", para: "Trinity", persona: "Trinity", agenteId: "trinity" });
  const vuelta = parejaDeCom({ de: "Trinity", para: "Jobs", persona: "Trinity", agenteId: "trinity" });
  assert.equal(ida.id, "jobs-trinity");
  assert.equal(ida.nombre, "Jobs · Trinity");
  assert.equal(vuelta.id, ida.id);
  assert.equal(parejaDeCom({ de: "Neo", para: "Trinity", persona: "Trinity", agenteId: "trinity" }), null);
});

test("el remitente visible es Carlos Silva, John / Morfeo o Jony / Arquitecto; Arquitecto a secas no se reescribe", () => {
  assert.equal(nombreConsejeroCarpeta("Carlos Silva"), "Carlos Silva");
  assert.equal(nombreConsejeroCarpeta("Carlos"), "Carlos Silva");
  assert.equal(nombreConsejeroCarpeta("Arquitecto"), "Arquitecto");
  assert.equal(nombreConsejeroCarpeta("Jony / Arquitecto"), "Jony / Arquitecto");
  assert.equal(nombreConsejeroCarpeta("John / Morfeo"), "John / Morfeo");
  assert.equal(nombreConsejeroCarpeta("jony ive"), "Ive");
  assert.equal(etiquetaParejaDe("Jony / Arquitecto"), "Jony / Arquitecto");
  assert.equal(etiquetaParejaDe("John / Morfeo"), "John / Morfeo");
  assert.equal(remitenteVisible(""), "");
  assert.equal(remitenteVisible("", { email: "csilva@admira.com" }), "Carlos Silva");
  assert.equal(remitenteVisible("", { email: "csilvasantin@gmail.com" }), "Carlos Silva");
  assert.equal(remitenteVisible("John / Morfeo", { email: "csilva@admira.com" }), "John / Morfeo");
  assert.equal(remitenteVisible("Arquitecto (Carlos) · Win95 Bandeja"), "Arquitecto");
  assert.equal(remitenteVisible("status-web · Arquitecto (por encargo de Carlos, t159u)"), "Arquitecto");
  assert.equal(consejeroCarpetaDe("Jony / Arquitecto").id, "ive");
  assert.equal(consejeroCarpetaDe("Carlos Silva").id, "arquitecto");
  assert.equal(REMITENTE_CARLOS, "Carlos Silva");
});

test("por orden de Carlos sin consejero es Carlos Silva; status-web/yokup-desk sin silla son Sistema", () => {
  assert.equal(nombreConsejeroCarpeta("por orden de Carlos"), "Carlos Silva");
  assert.equal(nombreConsejeroCarpeta("por orden de Carlos Silva"), "Carlos Silva");
  assert.equal(nombreConsejeroCarpeta("status-web · Trinity"), "Sistema");
  assert.equal(nombreConsejeroCarpeta("yokup-desk · Smith"), "Sistema");
  assert.equal(nombreConsejeroCarpeta("status-web · Jensen Huang (por orden de Carlos Silva,"), "Huang");
});

test("tipoAppDe distingue CLI y app de escritorio", async () => {
  const { tipoAppDe, equipoCarpetaDe } = await import("./win95-deepagents-cli-lib.mjs");
  assert.equal(tipoAppDe({ host: "cli" }), "CLI");
  assert.equal(tipoAppDe({ origen: "app de escritorio" }), "App");
  assert.equal(tipoAppDe({ host: "Claude-app" }), "App");
  assert.equal(tipoAppDe({ host: "Claude-cli" }), "CLI");
  assert.equal(tipoAppDe({ open: "GrokBot,Claude-app,Claude-cli" }), "App");
  assert.equal(tipoAppDe({ texto: "[entrega] equipo=macbookpronegro14 agente=trinity modo=desktop abrir_si_cerrada=si" }), "App");
  assert.equal(tipoAppDe({ texto: "[entrega] equipo=macstudio agente=neo modo=cli abrir_si_cerrada=no" }), "CLI");
  assert.equal(tipoAppDe({ texto: "Entrega pedida: app de escritorio. El vigilante…" }), "App");
  assert.equal(tipoAppDe({ texto: "una misión cualquiera sin marca de entrega" }), "");
  assert.equal(equipoCarpetaDe("MacBookAirRosa").nombre, "MBA Rosa");
  assert.equal(equipoCarpetaDe("AdmiraNeXT02").nombre, "AdmiraNeXT02");
});

test("completarAppDesdeLatido rellena CLI/App desde el latido de la misma máquina", async () => {
  const { completarAppDesdeLatido } = await import("./win95-deepagents-cli-lib.mjs");
  const lat = { Neo: { maquina: "AdmiraNeXT02", host: "cli" } };
  assert.equal(completarAppDesdeLatido({ persona: "Neo", maquina: "AdmiraNeXT02" }, lat).app, "CLI");
  assert.equal(completarAppDesdeLatido({ persona: "Neo", maquina: "AdmiraNeXT05" }, lat).app, "?");
  assert.equal(completarAppDesdeLatido({ persona: "Neo", host: "app", maquina: "AdmiraNeXT02" }, lat).app, "App");
  assert.equal(completarAppDesdeLatido({ persona: "Neo", maquina: "AdmiraNeXT02" }, { Neo: { maquina: "AdmiraNeXT02", open: "Claude-app" } }).app, "App");
});


test("desdeDirectaDA entra en Arquitecto · X con CC Carlos, estado y resultado", () => {
  const c = desdeDirectaDA({
    id: "dir-test-trinity", directa: true, de: "Arquitecto", agenteId: "trinity", persona: "Trinity",
    nombre: "Trinity", accion: "Revisa las subcarpetas de Com. DeepAgents", estado: "in_progress",
    estadoEs: "en curso", resultado: "", enviadoMs: AHORA, inicioMs: AHORA, finMs: 0,
  });
  assert.equal(c.de, "Arquitecto");
  assert.equal(c.para, "Trinity");
  assert.equal(c.tipo, "directa");
  assert.equal(c.estadoEs, "en curso");
  const p = parejaDeCom(c);
  assert.equal(p.nombre, "Arquitecto · Trinity");
});

test("construirComunicacionesDA: parejas, CC Carlos y directas en la misma lista", () => {
  const d = construirComunicacionesDA({
    bandejas: { Neo: [ENC_NEO], Oraculo: [ENC_ORACULO], Trinity: [ENC_TRIN] },
    mensajes: [{ id: 9, de: "Oraculo", de_tipo: "agente", para: "Jobs", texto: "poller listo", hora: AHORA - 500 }],
    directas: [{
      id: "dir-arq-neo", directa: true, de: "Arquitecto", agenteId: "neo", persona: "Neo",
      nombre: "Neo", accion: "Anota esto en la bandeja", estado: "done", estadoEs: "hecho",
      resultado: "Anotado", enviadoMs: AHORA - 2000, inicioMs: AHORA - 1500, finMs: AHORA - 1000,
    }],
    presence: [],
    ahora: AHORA,
  });
  assert.ok(d.comunicaciones.every((c) => c.cc === CC_CARLOS && c.textoFichero.includes("CC:")));
  const jobsNeo = d.parejas.find((p) => p.id === "jobs-neo");
  const huangTrin = d.parejas.find((p) => p.id === "huang-trinity");
  const arqNeo = d.parejas.find((p) => p.id === "arquitecto-neo");
  const jobsOra = d.parejas.find((p) => p.id === "jobs-oraculo");
  assert.equal(jobsNeo.nombre, "Jobs · Neo");
  assert.equal(huangTrin.nombre, "Huang · Trinity");
  assert.equal(arqNeo.nombre, "Arquitecto · Neo");
  assert.ok(jobsOra.total >= 2); // encargo + mensaje de vuelta
  assert.ok(d.comunicaciones.some((c) => c.tipo === "directa" && c.parejaId === "arquitecto-neo" && c.respuesta.includes("Anotado")));
  assert.equal(d.total, 5);
});


test("una directa con consejero se ve en Arquitecto · X y en Consejero · X", () => {
  const d = construirComunicacionesDA({
    bandejas: {},
    mensajes: [],
    directas: [{
      id: "dir-cc-trinity", directa: true, de: "Arquitecto", agenteId: "trinity", persona: "Trinity",
      nombre: "Trinity", accion: "Alinea las subcarpetas", estado: "in_progress",
      resultado: "", enviadoMs: AHORA, inicioMs: AHORA, finMs: 0,
      consejeroId: "jobs", consejeroNombre: "Jobs",
    }],
    presence: [],
    ahora: AHORA,
  });
  const com = d.comunicaciones.find((c) => c.tipo === "directa");
  assert.ok(com.parejaIds.includes("arquitecto-trinity"));
  assert.ok(com.parejaIds.includes("jobs-trinity"));
  assert.match(com.cc, /Jobs/);
  const nombres = d.parejas.map((p) => p.nombre);
  assert.ok(nombres.includes("Arquitecto · Trinity"));
  assert.ok(nombres.includes("Jobs · Trinity"));
  assert.equal(parejasDeCom(com).length, 2);
});


test("no leídos por pareja: recuento, marcado al abrir la carpeta y etiqueta como la Bandeja", () => {
  const mails = aplicarLeidosDA([
    { id: "a", parejaId: "huang-neo", parejaIds: ["huang-neo"] },
    { id: "b", parejaId: "huang-neo", parejaIds: ["huang-neo"] },
    { id: "c", parejaId: "jobs-trinity", parejaIds: ["jobs-trinity", "arquitecto-trinity"] },
  ], ["a"]);
  assert.equal(mails[0].unread, false);
  assert.equal(mails[1].unread, true);
  assert.equal(totalNoLeidosDA(mails), 2);
  const por = noLeidosPorPareja(mails);
  assert.equal(por["huang-neo"], 1);
  assert.equal(por["jobs-trinity"], 1);
  assert.equal(por["arquitecto-trinity"], 1);
  assert.equal(etiquetaCarpetaDA("Huang · Neo", por["huang-neo"], 10), "Huang · Neo (1)");
  assert.equal(etiquetaCarpetaDA("Com. DeepAgents", 0, 240), "Com. DeepAgents (240)");
  const after = aplicarLeidosDA(mails, guardarLeidosParejaDA(["a"], mails, "huang-neo"));
  assert.equal(noLeidosPorPareja(after)["huang-neo"], undefined);
  assert.equal(guardarIdLeidoDA(["a"], "a").join(), "a");
});

test("contieneSecretoDA detecta IPs, MACs y tokens", () => {
  assert.ok(contieneSecretoDA("10.0.0.5"));
  assert.ok(contieneSecretoDA("aa:bb:cc:dd:ee:ff"));
  assert.ok(contieneSecretoDA("ghp_xxx"));
  assert.ok(!contieneSecretoDA("#7749.11.27 macmini"));
});

test("/api/win95/deepagents-comunicaciones: 401 sin sesión", async () => {
  const r = await onRequestGet({ request: new Request("https://www.admira.live/api/win95/deepagents-comunicaciones"), env: {}, fetchImpl: async () => new Response("{}") });
  assert.equal(r.status, 401);
});

test("/api/win95/deepagents-comunicaciones: acepta token de máquina (solo lectura)", async () => {
  const token = "t".repeat(32);
  const f = async (url) => {
    const u = String(url);
    if (u.includes("/api/presence")) return new Response(JSON.stringify({ presence: [] }));
    if (u.includes("/inbox")) return new Response(JSON.stringify({ items: [] }));
    return new Response("{}", { status: 404 });
  };
  const r = await onRequestGet({
    request: new Request("https://www.admira.live/api/win95/deepagents-comunicaciones", { headers: { "X-Council-Token": token } }),
    env: { COUNCIL_MACHINE_TOKEN: token },
    fetchImpl: f,
  });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.ok, true);
});

test("construir lee bandejas y presencia reales vía fetch inyectado", async () => {
  const f = async (url) => {
    const u = String(url);
    if (u.includes("/api/presence")) return new Response(JSON.stringify({ presence: [] }));
    if (u.includes("persona=Oraculo")) return new Response(JSON.stringify({ items: [ENC_ORACULO] }));
    if (u.includes("persona=Neo")) return new Response(JSON.stringify({ items: [ENC_NEO] }));
    if (u.includes("/inbox")) return new Response(JSON.stringify({ items: [] }));
    return new Response("{}", { status: 404 });
  };
  const d = await construir({ env: {}, fetchImpl: f, ahora: AHORA });
  assert.equal(d.total, 2);
  assert.equal(d.activos[0].persona, "Neo");
});

test("windows95/index.html: CLI DeepAgents debajo de ICQGram, Bandeja con vista DeepAgents y acceso en Inicio", () => {
  assert.match(html, /<div id="dacli" class="win"/);
  assert.ok(html.indexOf('id="dacli"') > html.indexOf('id="icq" class="win"'));
  assert.match(html, /#dacli \.dterm\{[^}]*background:#0c0c0c/);
  assert.match(html, /DA_COM_URL='\/api\/win95\/deepagents-comunicaciones'/);
  assert.match(html, /id="mfDa"/);
  assert.match(html, /id="mfDaSubs"/);
  assert.match(html, /id="mfDaPm"/);
  assert.match(html, /function renderDaTree\(\)/);
  assert.match(html, /var MAIL_FOLD=176, MAIL_SPLIT_PX=null, MAIL_COLW=\{\}/);
  assert.match(html, /var bootLanzo=false/);
  assert.match(html, /da-unread-blink/);
  assert.match(html, /prefers-reduced-motion:reduce/);
  assert.match(html, /DA_LEIDOS_KEY='admira-win95-dacom-leidos'/);
  assert.match(html, /function marcarParejaLeida/);
  assert.match(html, /Win95DeepAgentsCli/);
  assert.match(html, /setTimeout\(function\(\)\{ if\(!bootLanzo\) boot\(\); \}, 3500\)/);
  assert.match(html, /label:'CLI DeepAgents'/);
  assert.match(html, /cli\.style\.top=\(4\+ih\+4\)\+'px'/);
  assert.match(html, /setInterval\(function\(\)\{ if\(!document\.hidden\) loadDaCom\(false\); \},15000\)/);
  assert.match(html, /wireDaCli\(\);/);
  assert.ok(!/stdout falso|líneas inventadas/.test(html));
});

test("agruparParejas cuenta hoy y total por el día de Madrid", () => {
  const ahora = Date.parse("2026-12-01T15:00:00+01:00");
  const ayer = Date.parse("2026-11-30T15:00:00+01:00");
  const pares = agruparParejas([
    { id: "n1", de: "Huang", para: "Neo", parejaId: "huang-neo", parejaIds: ["huang-neo"], parejaNombre: "Huang · Neo", consejero: "Huang", agente: "Neo", agenteId: "neo", persona: "Neo", cuandoMs: ahora },
    { id: "n0", de: "Huang", para: "Neo", parejaId: "huang-neo", parejaIds: ["huang-neo"], parejaNombre: "Huang · Neo", consejero: "Huang", agente: "Neo", agenteId: "neo", persona: "Neo", cuandoMs: ayer },
  ], ahora);
  const hn = pares.find((p) => p.id === "huang-neo" || /neo/i.test(p.id));
  assert.ok(hn);
  assert.equal(hn.total, 2);
  assert.equal(hn.hoy, 1);
});

test("equipoCarpetaDe normaliza las máquinas del censo sin IPs", () => {
  assert.equal(equipoCarpetaDe("AdmiraNeXT02").id, "admiranext02");
  assert.equal(equipoCarpetaDe("admiranext01").nombre, "AdmiraNeXT01");
  assert.equal(equipoCarpetaDe("macstudio").nombre, "Mac Studio");
  assert.equal(equipoCarpetaDe("Mac Mini").id, "macmini");
  assert.equal(equipoCarpetaDe("MacBookPro14").id, "mbp14");
  assert.equal(equipoCarpetaDe("MBP16").nombre, "MBP16");
  assert.equal(equipoCarpetaDe("macbookpro16").id, "mbp16");
  assert.equal(equipoCarpetaDe("macbookpronegro14").id, "mbp14");
  assert.equal(equipoCarpetaDe("macbookpron").id, "mbp14");
  assert.equal(equipoCarpetaDe("macbookpron…").id, "mbp14");
  assert.equal(equipoCarpetaDe(""), null);
  assert.equal(equipoCarpetaDe("192.168.1.10"), null);
  assert.equal(EQUIPOS_DACOM.length, 13);
  assert.deepEqual(DEEPAGENTS_DACOM_CARPETA.map((a) => a.id), ["trinity", "neo", "oraculo", "morfeo"]);
});

test("Por consejero usa las 14 sillas ocupadas: actuales y leyendas, más el Arquitecto", () => {
  assert.equal(CONSEJEROS_DACOM_ACTUALES.length, 7);
  assert.equal(CONSEJEROS_DACOM_LEYENDAS.length, 7);
  assert.ok(CONSEJEROS_DACOM_ACTUALES.some((c) => c.id === "huang"));
  assert.ok(!CONSEJEROS_DACOM_ACTUALES.some((c) => c.id === "porat"));
  assert.ok(CONSEJEROS_DACOM_ACTUALES.some((c) => c.id === "silva"));
  assert.ok(CONSEJEROS_DACOM_ACTUALES.some((c) => c.id === "reynolds"));
  assert.ok(!CONSEJEROS_DACOM_ACTUALES.some((c) => /shotwell/i.test(c.nombre + c.id)));
  assert.ok(CONSEJEROS_DACOM_LEYENDAS.some((c) => c.id === "jobs"));
  assert.ok(!CONSEJEROS_DACOM_LEYENDAS.some((c) => c.id === "cook"));
  assert.equal(consejeroCarpetaDe("Jensen Huang").id, "huang");
  assert.equal(consejeroCarpetaDe("Elon").nombre, "Musk");
  assert.equal(consejeroCarpetaDe("Arquitecto").id, "arquitecto");
  assert.equal(consejeroCarpetaDe("Carlos Silva").id, "arquitecto");
  assert.equal(consejeroCarpetaDe("Neo"), null);
  assert.equal(ARQUITECTO_CARPETA.nombre, "Carlos Silva");
  assert.equal(consejeroCarpetaDe("status-web · Trinity").id, "sistema");
  assert.equal(consejeroCarpetaDe("por orden de Carlos").id, "arquitecto");
});

test("el mismo mensaje cuenta en Por equipo, Por DeepAgent y Por consejero", () => {
  const ahora = Date.parse("2026-12-01T15:00:00+01:00");
  const ayer = Date.parse("2026-11-30T15:00:00+01:00");
  const msg = {
    id: "n1", de: "Huang", para: "Neo", persona: "Neo", agenteId: "neo",
    maquina: "AdmiraNeXT02", cuandoMs: ahora, parejaId: "huang-neo",
    parejaIds: ["huang-neo", "arquitecto-neo"], cc: "Carlos Silva · Huang",
  };
  const viejo = { ...msg, id: "n0", cuandoMs: ayer, maquina: "macstudio" };
  const vistas = agruparVistasDA([msg, viejo], ahora);
  const eq02 = vistas.equipos.find((e) => e.id === "admiranext02");
  const studio = vistas.equipos.find((e) => e.id === "macstudio");
  const neo = vistas.agentes.find((a) => a.id === "neo");
  const huang = vistas.actuales.find((c) => c.id === "huang");
  assert.equal(eq02.total, 1);
  assert.equal(eq02.hoy, 1);
  assert.equal(studio.total, 1);
  assert.equal(studio.hoy, 0);
  assert.equal(neo.total, 2);
  assert.equal(neo.hoy, 1);
  assert.equal(huang.total, 2);
  assert.equal(vistas.arquitecto.total, 2);
  assert.equal(esComDeVista(msg, { vista: "equipo", id: "admiranext02" }), true);
  assert.equal(esComDeVista(msg, { vista: "equipo", id: "macstudio" }), false);
  assert.equal(esComDeVista(msg, { vista: "agente", id: "neo" }), true);
  assert.equal(esComDeVista(msg, { vista: "consejero", id: "huang" }), true);
  assert.equal(esComDeVista(msg, { vista: "consejero", id: "arquitecto" }), true);
  assert.equal(esComDeVista(msg, { vista: "cuenta", id: "actuales" }), true);
  assert.equal(mailsDeVista([msg, viejo], { vista: "equipo", id: "admiranext02" }).map((m) => m.id).join(), "n1");
  const ids = consejerosDeCom(msg).map((c) => c.id).sort();
  assert.ok(ids.includes("huang") && ids.includes("arquitecto"));
});

test("Win95: Com. DeepAgents se organiza por equipo, DeepAgent y consejero", () => {
  assert.match(html, /Por equipo/);
  assert.match(html, /Por DeepAgent/);
  assert.match(html, /Por consejero/);
  assert.match(html, /nombre:'Actuales'/);
  assert.match(html, /nombre:'Leyendas'/);
  assert.match(html, /nombre:\(arq\.nombre\|\|'Carlos Silva'\)/);
  assert.match(html, /agruparVistasDA/);
  assert.match(html, /mf-child3/);
  assert.match(html, /data-da-vista/);
  assert.match(html, /data-da-toggle/);
  assert.match(html, /function marcarVistaLeida/);
  assert.match(html, /var MAIL_FOLD=176, MAIL_SPLIT_PX=null, MAIL_COLW=\{\}/);
  assert.match(html, /No hay mensajes hoy · pulsa Historial/);
  assert.doesNotMatch(html, /ADMIRA_TELEGRAM_PANEL_KEY|bot\.yokup\.com\/api\/bot-inbox/);
});

test("appDeCom: CLI/App del encargo o «?» si no se sabe, nunca en blanco", () => {
  assert.equal(appDeCom({ texto: "[entrega] equipo=x agente=trinity modo=desktop abrir_si_cerrada=si" }), "App");
  assert.equal(appDeCom({ texto: "[entrega] modo=cli" }), "CLI");
  assert.equal(appDeCom({ host: "cli" }), "CLI");
  assert.equal(appDeCom({ texto: "revisar el importador de consumos" }), "?");
  assert.equal(appDeCom(null), "?");
});

test("página: pulsar Por equipo despliega aunque se falle el [+] y App nunca queda vacía", () => {
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  assert.match(html, /tg==='eq'&&!DA_EQ_OPEN/);
  assert.match(html, /hojas\(vistas\.equipos,'equipo',unreadEq,2,null,true\)/);
  assert.match(html, /appDeCom|m\.app\|\|'\?'/);
  assert.match(html, /macbookpronegro14/);
});
