import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGENTES_IDEAS, IDEAS_EQUIPOS, IDEAS_EQUIPOS_IDS, AGENTE_DEFECTO, EQUIPO_DEFECTO,
  opcionesAgentes, opcionesEquipos, etiquetaDestinoIdea, cuerpoMisionIdea,
} from "./win95-ideas-ui.mjs";
import { validarEnvio, destinoManual, cuerpoBotInbox } from "./win95-arquitecto-lib.mjs";
import { EQUIPOS_ELEGIBLES } from "./win95-envio-lib.mjs";

const dir = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(dir, "windows95/index.html"), "utf8");
const uiSrc = readFileSync(join(dir, "win95-ideas-ui.mjs"), "utf8");

test("Nuevas Ideas lista los 4 DeepAgents y las 9 máquinas pedidas, con Trinity · MacStudio por defecto", () => {
  assert.deepEqual(AGENTES_IDEAS.map((a) => a.id), ["trinity", "neo", "morfeo", "oraculo"]);
  assert.deepEqual(IDEAS_EQUIPOS_IDS, ["macstudio", "macmini", "mbp14", "mbp16", "admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
  assert.equal(IDEAS_EQUIPOS.length, 9);
  assert.equal(AGENTE_DEFECTO, "trinity");
  assert.equal(EQUIPO_DEFECTO, "macstudio");
  for (const id of IDEAS_EQUIPOS_IDS) {
    const e = EQUIPOS_ELEGIBLES.find((x) => x.id === id);
    assert.ok(e, "id de flota desconocido: " + id);
    assert.equal(IDEAS_EQUIPOS.find((x) => x.id === id).maquina, e.maquina);
  }
  assert.equal(IDEAS_EQUIPOS.find((e) => e.id === "mbp14").maquina, "macbookpronegro14");
  assert.equal(IDEAS_EQUIPOS.find((e) => e.id === "mbp16").maquina, "macbookpro16");
  assert.equal(IDEAS_EQUIPOS.find((e) => e.id === "admiranext03").etiqueta, "AdmiraNeXT03");
});

test("los desplegables tienen optgroup por grupo y no mezclan agente con máquina en una sola opción", () => {
  const ag = opcionesAgentes();
  const eq = opcionesEquipos();
  assert.match(ag, /value="trinity"[^>]*selected/);
  assert.match(ag, /value="oraculo"[^>]*>Oráculo/);
  assert.doesNotMatch(ag, /MacStudio|AdmiraNeXT|MBP/);
  assert.match(eq, /value="macstudio"[^>]*selected/);
  assert.match(eq, /<optgroup label="Lab AdmiraNeXT">/);
  assert.match(eq, /<optgroup label="Portátiles">/);
  assert.match(eq, /<optgroup label="Planeta">/);
  assert.match(eq, /value="mbp14"[^>]*>MacBookPro14/);
  assert.match(eq, /value="mbp16"[^>]*>MacBookPro16/);
  for (const n of ["01", "02", "03", "04", "05"]) assert.match(eq, new RegExp(`value="admiranext${n}"[^>]*>AdmiraNeXT${n}`));
  assert.equal(uiSrc.includes('data-ideas="dest"'), false, "el select combinado dest ya no existe");
  assert.match(uiSrc, /data-ideas="agente"/);
  assert.match(uiSrc, /data-ideas="equipo"/);
});

test("Convertir en misión manda agente + equipo y el arquitecto lo traduce a target_persona / target_machine", () => {
  assert.equal(etiquetaDestinoIdea("trinity", "admiranext03"), "Trinity · AdmiraNeXT03");
  assert.equal(etiquetaDestinoIdea("neo", "mbp16"), "Neo · MacBookPro16");
  assert.equal(etiquetaDestinoIdea("morfeo", "mbp14"), "Morfeo · MacBookPro14");
  assert.equal(etiquetaDestinoIdea("oraculo", "macmini"), "Oráculo · MacMini");
  const body = cuerpoMisionIdea({ agente: "trinity", equipo: "admiranext05", accion: "Probar el fondo de Win95 en el 05", msg_id: "idea123" });
  assert.deepEqual(body, { agente: "trinity", equipo: "admiranext05", accion: "Probar el fondo de Win95 en el 05", msg_id: "idea123" });
  const v = validarEnvio(body);
  assert.equal(v.ok, true);
  assert.equal(v.manual, true);
  assert.equal(v.destino.persona, "Trinity");
  assert.equal(v.destino.maquina, "admiranext05");
  assert.equal(v.destino.equipo, "AdmiraNeXT05");
  const inbox = cuerpoBotInbox({ destino: v.destino, accion: v.accion, ahora: Date.parse("2026-12-02T09:00:00+01:00") });
  assert.equal(inbox.target_persona, "Trinity");
  assert.equal(inbox.target_machine, "admiranext05");
  assert.match(inbox.text, /Trinity · AdmiraNeXT05/);
  assert.match(inbox.text, /\[entrega\] equipo=admiranext05 agente=trinity/);

  const mbp = validarEnvio(cuerpoMisionIdea({ agente: "neo", equipo: "mbp14", accion: "Revisar la lanzadera en el MBP14", msg_id: "idea-mbp" }));
  assert.equal(mbp.ok, true);
  assert.equal(mbp.destino.maquina, "macbookpronegro14");
  assert.equal(cuerpoBotInbox({ destino: mbp.destino, accion: mbp.accion }).target_machine, "macbookpronegro14");

  const def = destinoManual({ agente: AGENTE_DEFECTO, equipo: EQUIPO_DEFECTO });
  assert.equal(def.persona, "Trinity");
  assert.equal(def.maquina, "macstudio");
  assert.equal(def.entrega, "cli");
});

test("index.html carga la UI de Nuevas Ideas", () => {
  assert.match(html, /import \* as Win95IdeasUI from '\/win95-ideas-ui\.mjs/);
});
