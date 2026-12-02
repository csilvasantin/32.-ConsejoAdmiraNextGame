import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENTES_IDEAS, IDEAS_EQUIPOS, IDEAS_EQUIPOS_IDS, AGENTE_DEFECTO, EQUIPO_DEFECTO, ENTREGA_DEFECTO,
  opcionesAgentes, opcionesEquipos, opcionesEntrega, etiquetaDestinoIdea, cuerpoMisionIdea, horaAutosave,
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
