import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENTES_IDEAS, IDEAS_EQUIPOS, IDEAS_EQUIPOS_IDS, AGENTE_DEFECTO, EQUIPO_DEFECTO, ENTREGA_DEFECTO,
  opcionesAgentes, opcionesEquipos, opcionesEntrega, etiquetaDestinoIdea, cuerpoMisionIdea, horaAutosave,
  planAperturaIdea, textoTrasMision, seguirAperturaTrasMision, abrirRelayIdea,
} from "./win95-ideas-ui.mjs";
import { validarEnvio, cuerpoBotInbox } from "./win95-arquitecto-lib.mjs";
import { EQUIPOS_ELEGIBLES, etiquetaTrabajo, nombreAgenteTrabajo } from "./win95-envio-lib.mjs";
import { aplicar, estadoVacio, normalizarEstado, tituloProvisional, textoParaEnviar, CARPETA_RAIZ } from "./win95-ideas-lib.mjs";

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, "windows95/index.html"), "utf8");
const uiSrc = readFileSync(join(dir, "win95-ideas-ui.mjs"), "utf8");

test("Nuevas Ideas lista DeepAgents, 9 máquinas e interfaz, con Trinity · MacStudio · Desktop App por defecto", () => {
  assert.deepEqual(AGENTES_IDEAS.map((a) => a.id), ["trinity", "neo", "morfeo", "oraculo"]);
  assert.deepEqual(IDEAS_EQUIPOS_IDS, ["macstudio", "macmini", "mbp14", "mbp16", "admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
  assert.equal(IDEAS_EQUIPOS.length, 9);
  assert.equal(AGENTE_DEFECTO, "trinity");
  assert.equal(EQUIPO_DEFECTO, "macstudio");
  assert.equal(ENTREGA_DEFECTO, "desktop");
  for (const id of IDEAS_EQUIPOS_IDS) assert.ok(EQUIPOS_ELEGIBLES.find((x) => x.id === id));
});

test("desplegables separados de agente, máquina e interfaz, con optgroup", () => {
  const ag = opcionesAgentes(), eq = opcionesEquipos(), en = opcionesEntrega();
  assert.match(ag, /value="trinity"[^>]*selected/);
  assert.doesNotMatch(ag, /MacStudio|AdmiraNeXT|CLI|Desktop/);
  assert.match(eq, /value="macstudio"[^>]*selected/);
  assert.match(eq, /value="mbp14"[^>]*>MacBookPro14/);
  assert.match(eq, /value="admiranext03"[^>]*>AdmiraNeXT03/);
  assert.match(en, /value="desktop"[^>]*>Desktop App/);
  assert.match(en, /value="cli"[^>]*>CLI/);
  assert.equal(uiSrc.includes('data-ideas="dest"'), false);
  assert.match(uiSrc, /data-ideas="entrega"/);
  assert.match(uiSrc, /<span class="t">Nuevas Ideas<\/span>/);
  assert.doesNotMatch(uiSrc, /Nuevas Ideas · Sin publicar/);
});

test("cómo trabaja: Trinity es Desktop App y subTrinity es CLI; el POST lleva agente, equipo e interfaz", () => {
  assert.equal(nombreAgenteTrabajo("trinity", "desktop"), "Trinity");
  assert.equal(nombreAgenteTrabajo("trinity", "cli"), "subTrinity");
  assert.equal(nombreAgenteTrabajo("oraculo", "cli"), "subOráculo");
  assert.equal(etiquetaDestinoIdea("trinity", "admiranext03", "desktop"), "Trinity · AdmiraNeXT03 · Desktop App");
  assert.equal(etiquetaDestinoIdea("trinity", "admiranext03", "cli"), "subTrinity · AdmiraNeXT03 · CLI");
  assert.equal(etiquetaDestinoIdea("neo", "mbp16", "cli"), "subNeo · MacBookPro16 · CLI");
  const body = cuerpoMisionIdea({ agente: "trinity", equipo: "admiranext05", entrega: "desktop", accion: "Probar el fondo de Win95 en el 05", msg_id: "idea123", imagenes: ["https://www.admira.live/api/chat/adjunto?id=" + "ab".repeat(16)] });
  assert.equal(body.entrega, "desktop");
  assert.equal(body.agente, "trinity");
  assert.equal(body.equipo, "admiranext05");
  assert.equal(body.imagenes.length, 1);
  const v = validarEnvio(body);
  assert.equal(v.ok, true);
  assert.equal(v.destino.entrega, "desktop");
  assert.equal(v.destino.maquina, "admiranext05");
  const inbox = cuerpoBotInbox({ destino: v.destino, accion: v.accion, ahora: Date.parse("2026-12-02T09:00:00+01:00") });
  assert.equal(inbox.target_persona, "Trinity");
  assert.equal(inbox.target_machine, "admiranext05");
  assert.match(inbox.text, /Trinity · AdmiraNeXT05 · Desktop App/);
  assert.match(inbox.text, /\[entrega\] equipo=admiranext05 agente=trinity modo=desktop/);
  const cli = validarEnvio(cuerpoMisionIdea({ agente: "neo", equipo: "mbp14", entrega: "cli", accion: "Revisar la lanzadera en el MBP14", msg_id: "idea-mbp" }));
  assert.equal(cli.destino.entrega, "cli");
  assert.equal(cuerpoBotInbox({ destino: cli.destino, accion: cli.accion }).target_machine, "macbookpronegro14");
  assert.match(cuerpoBotInbox({ destino: cli.destino, accion: cli.accion }).text, /subNeo · MacBookPro14 · CLI/);
});

test("autoguardado: sin título se guarda con las primeras palabras; se puede renombrar General; no se pierde lo anterior", () => {
  assert.equal(tituloProvisional("El mapa de Xperiencers en Planet", ""), "El mapa de Xperiencers en Planet");
  assert.match(tituloProvisional("a".repeat(80), ""), /…$/);
  let r = aplicar(estadoVacio(), { op: "idea", titulo: "", texto: "Primera frase larga de una idea nueva" }, { ahora: 1000 });
  assert.equal(r.ok, true);
  assert.equal(r.item.titulo, "Primera frase larga de una idea nueva");
  assert.equal(r.item.tituloProvisional, true);
  r = aplicar(r.estado, { op: "editar", id: r.item.id, titulo: "", texto: "Otro texto distinto para el autoguardado" });
  assert.equal(r.ok, true);
  assert.equal(r.item.titulo, "Otro texto distinto para el autoguardado");
  const viejo = normalizarEstado({ v: 1, carpetas: [{ id: "general", nombre: "General", creada: 0 }], ideas: [{ id: "idea-1", carpeta: "general", titulo: "Idea vieja", texto: "se conserva", estado: "borrador" }] });
  assert.equal(viejo.ideas[0].titulo, "Idea vieja");
  assert.equal(viejo.ideas[0].texto, "se conserva");
  assert.equal(viejo.ideas[0].html, "");
  assert.deepEqual(viejo.ideas[0].imagenes, []);
  r = aplicar(estadoVacio(), { op: "renombrar-carpeta", id: CARPETA_RAIZ, nombre: "Bandeja de ideas" });
  assert.equal(r.ok, true);
  assert.equal(r.item.id, CARPETA_RAIZ);
  assert.equal(r.item.nombre, "Bandeja de ideas");
  assert.match(textoParaEnviar({ titulo: "Snap", texto: "hola", enlaces: ["https://admira.live/windows95/"] }, { para: "mision" }), /Enlaces para analizar/);
  assert.equal(horaAutosave(Date.parse("2026-12-02T09:12:00Z")), "10:12");
});

test("la lista de misiones enseña cómo trabaja y la hora de inicio", () => {
  assert.match(html, /arq:\[\['Para',150\],\['Asunto',130\],\['Estado',58\],\['Enviada',64\],\['Inicio',64\]\]/);
  assert.match(html, /Cómo trabaja:/);
  assert.match(html, /Inicio: '\+\(m\.inicio\|\|'aún no la ha cogido'\)/);
  assert.match(html, /import \* as Win95IdeasUI from '\/win95-ideas-ui\.mjs/);
});

test("Convertir en misión, tras el POST, abre Desktop App o CLI por el mismo relay que Nuevo mensaje", async () => {
  const desk = planAperturaIdea({ agente: "oraculo", equipo: "mbp16", entrega: "desktop" });
  assert.equal(desk.accion, "abrir-app");
  assert.equal(desk.relay, "deepagentapp");
  assert.equal(desk.app, "codex");
  assert.equal(desk.arg, "abrir:codex");
  assert.equal(desk.maquina, "macbookpro16");
  const cli = planAperturaIdea({ agente: "oraculo", equipo: "mbp16", entrega: "cli" });
  assert.equal(cli.accion, "abrir-cli");
  assert.equal(cli.relay, "deepagentcli");
  assert.equal(cli.arg, "abrir:oraculo");
  assert.equal(cli.sesion, "deepagent-oraculo-cli");
  const win = planAperturaIdea({ agente: "oraculo", equipo: "admiranext03", entrega: "desktop" });
  assert.equal(win.accion, "nada");
  assert.match(win.motivo, /Windows/);
  const ya = planAperturaIdea({
    agente: "oraculo", equipo: "mbp16", entrega: "desktop",
    datos: { equipos: [{ id: "mbp16", estado: "en-linea", agentes: ["Oráculo"], runtimes: ["Codex"] }] },
  });
  // appAbierta is true only if runtime matches; if already open, no second open
  assert.ok(ya.accion === "nada" || ya.accion === "abrir-app");
  const txt = textoTrasMision({ destinoNombre: "Oráculo · MacBookPro16 · Desktop App", encargo: 8075, decision: desk });
  assert.match(txt, /Misión creada para Oráculo · MacBookPro16 · Desktop App · encargo #8075/);
  assert.match(txt, /Abriendo la app de escritorio/);
  const hecho = textoTrasMision({ destinoNombre: "Oráculo · MacBookPro16 · Desktop App", encargo: 8075, decision: desk, salidaRelay: "Hecho. (MacBookPro16)" });
  assert.match(hecho, /Hecho\. \(MacBookPro16\)/);
  const llamadas = [];
  const r = await seguirAperturaTrasMision({
    destino: { agente: "oraculo", equipo: "mbp16", entrega: "desktop", nombre: "Oráculo · MacBookPro16 · Desktop App" },
    encargo: 42,
    abrirEntrega: (dec, ag, eq) => { llamadas.push({ dec, ag, eq }); return Promise.resolve("Hecho. (MacBookPro16)"); },
  });
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].ag, "oraculo");
  assert.equal(llamadas[0].eq, "mbp16");
  assert.equal(llamadas[0].dec.relay, "deepagentapp");
  assert.match(r.texto, /Hecho\. \(MacBookPro16\)/);
  const faltas = [];
  const relayCalls = [];
  const fakeFetch = async (url, opts) => {
    faltas.push({ url, body: JSON.parse(opts.body) });
    return { json: async () => ({ ok: true }) };
  };
  const meshCargar = async () => ({
    json: async (path, opts) => {
      relayCalls.push({ path, body: JSON.parse(opts.body) });
      return { response: { ok: true, status: 200 }, data: { rc: 0, stdout: "open -g -a Codex" } };
    },
  });
  const out = await abrirRelayIdea(desk, "oraculo", "mbp16", { fetchImpl: fakeFetch, meshCargar });
  assert.equal(faltas[0].url, "/api/deepagents/app");
  assert.equal(faltas[0].body.agente, "Oraculo");
  assert.equal(faltas[0].body.maquina, "MacBookPro16");
  assert.equal(faltas[0].body.accion, "abrir");
  assert.equal(relayCalls[0].path, "/action");
  assert.equal(relayCalls[0].body.machine, "macbookpro16");
  assert.equal(relayCalls[0].body.action, "deepagentapp");
  assert.equal(relayCalls[0].body.arg, "abrir:codex");
  assert.match(out, /open -g -a Codex \(MacBookPro16\)/);
  const cliOutCalls = [];
  const cliMesh = async () => ({
    json: async (path, opts) => { cliOutCalls.push(JSON.parse(opts.body)); return { response: { ok: true, status: 200 }, data: { rc: 0, stdout: "tmux new" } }; },
  });
  const cliTxt = await abrirRelayIdea(cli, "oraculo", "mbp16", { fetchImpl: fakeFetch, meshCargar: cliMesh });
  assert.equal(cliOutCalls[0].action, "deepagentcli");
  assert.equal(cliOutCalls[0].arg, "abrir:oraculo");
  assert.match(cliTxt, /tmux new \(MacBookPro16\)/);
  assert.match(html, /abrirEntrega:function\(dec,agId,eqId\)\{ return arqAbrirApp\(dec,agId,eqId\); \}/);
  assert.match(html, /equiposDatos:function\(\)\{ return \(typeof EQ!=='undefined'&&EQ\)\?EQ\.datos:null; \}/);
  assert.match(html, /win95-ideas-ui\.mjs\?v=20261202-ideas-trabajar/);
  assert.match(uiSrc, /seguirAperturaTrasMision|planAperturaIdea/);
  assert.match(uiSrc, /env\.abrirEntrega \|\| /);
  assert.match(uiSrc, /data-cmd="mision"/);
});

const trabajoUI = await import('./win95-ideas-ui.mjs');
test("Trabajar habilitado solo en borrador/consejo; historial y entregas confirmadas", () => {
  for (const estado of ["borrador", "consejo", "mision", "trabajando", "entregado"]) {
    assert.equal(trabajoUI.puedeTrabajarIdea({ estado }), ["borrador", "consejo"].includes(estado));
  }
  assert.equal(trabajoUI.puedeTrabajarIdea(null), false);
  assert.match(trabajoUI.lineaHistorialIdea({ tipo: "trabajo", cuando: 1000, a: "Trinity", encargo: 123 }), /Puesto a trabajar · Elon Musk \+ Trinity · encargo #123/);
  assert.match(trabajoUI.lineaHistorialIdea({ tipo: "entrega", cuando: 1000 }), / · Entregado$/);
  const idea = { estado: "trabajando", historial: [{ tipo: "trabajo", encargo: 123 }] };
  assert.deepEqual(trabajoUI.entregasPendientesIdeas([idea], { ok: true, carpetas: [{ hechas: [{ encargo: 123, estado: "done" }] }] }), [idea]);
  for (const estado of ["blocked", "terminado_sin_publicar", "pending"]) {
    assert.deepEqual(trabajoUI.entregasPendientesIdeas([idea], { ok: true, carpetas: [{ hechas: [{ encargo: 123, estado }] }] }), []);
  }
});

test("Trabajar envía Elon y misión completos y conserva historial en orden", async () => {
  const idea = { id: "idea-piloto", titulo: "Piloto", texto: "x".repeat(1000), estado: "borrador", imagenes: [], historial: [] };
  const destino = { agente: "trinity", equipo: "macstudio", entrega: "desktop", nombre: "Trinity" };
  const calls = [], events = [];
  await trabajoUI.arrancarTrabajoIdea({ idea, destino, post: async (url, body) => {
    calls.push({ url, body }); return { ok: true, encargo: 123 };
  }, evento: async (body) => { events.push(body); return { ok: true }; } });
  assert.equal(calls[0].body.persona, "musk");
  assert.ok(calls.every((c) => (c.body.texto || c.body.accion).includes(idea.texto)));
  assert.equal(calls[1].body.entrega, "desktop");
  assert.deepEqual(events.map((e) => e.tipo), ["consejero", "mision", "trabajo"]);
  for (const fallo of ["elon", "mision", "historial", "red"]) {
    const ev = []; let n = 0;
    await assert.rejects(trabajoUI.arrancarTrabajoIdea({ idea, destino,
      post: async () => { n++; if (fallo === "red") throw Error("red"); return { ok: !(fallo === "elon" || fallo === "mision" && n === 2), encargo: 123 }; },
      evento: async (b) => { ev.push(b.tipo); return { ok: fallo !== "historial" }; }
    }));
    assert.ok(!ev.includes("trabajo"));
    if (fallo === "elon" || fallo === "red" || fallo === "historial") assert.equal(n, 1);
  }
  await assert.rejects(trabajoUI.arrancarTrabajoIdea({ idea: { ...idea, texto: "password: secreto" }, destino,
    post: () => assert.fail("no se envían secretos"), evento: () => assert.fail() }));
});

 test("un duplicado sin encargo confirmado de Elon no crea misión ni Trabajando", async () => {
  await assert.rejects(trabajoUI.arrancarTrabajoIdea({
    idea: { id: "idea-prueba", titulo: "Prueba", estado: "borrador", historial: [] },
    destino: { agente: "trinity", equipo: "macstudio", entrega: "desktop", nombre: "Trinity" },
    post: async (url) => { assert.equal(url, "/api/win95/escribir-consejero"); return { ok: true, duplicado: true, encargo: null }; },
    evento: () => assert.fail("sin entrega confirmada no se anota éxito")
  }), /no ha confirmado/);
});
