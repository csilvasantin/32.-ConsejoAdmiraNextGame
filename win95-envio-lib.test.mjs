import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EQUIPOS_ELEGIBLES, AGENTES_ENVIO, MODOS_ENVIO, estadoEquipo, decidirApertura, pistaEnvio, appAbierta, etiquetaOpcionEquipo, equipoElegible,
} from "./win95-envio-lib.mjs";
import { EQUIPOS } from "./win95-equipos-lib.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const datos = (equipos) => ({ ok: true, equipos });
const D = datos([
  { id: "macstudio", estado: "en-linea", haceS: 20, runtimes: [{ runtime: "Claude", superficie: "desktop" }] },
  { id: "macmini", estado: "en-linea", haceS: 30, runtimes: [{ runtime: "Codex", superficie: "cli" }] },
  { id: "mbp16", estado: "fuera", haceS: 9000, runtimes: [] },
  { id: "admiranext01", estado: "en-linea", haceS: 10, runtimes: [] },
]);

test("equipos elegibles: los 13 con los mismos ids que el estado en vivo", () => {
  assert.equal(EQUIPOS_ELEGIBLES.length, 13);
  const vivos = new Set(EQUIPOS.map((e) => e.id));
  for (const e of EQUIPOS_ELEGIBLES) assert.ok(vivos.has(e.id), "id sin estado en vivo: " + e.id);
  assert.deepEqual(EQUIPOS_ELEGIBLES.filter((e) => e.so === "windows").map((e) => e.id), ["admiranext01", "admiranext02", "admiranext03", "admiranext04", "admiranext05"]);
  assert.equal(AGENTES_ENVIO.length, 4);
  assert.deepEqual(MODOS_ENVIO.map((m) => m.id).sort(), ["cli", "desktop"]);
});

test("estado en vivo: en línea / fuera / sin dato / sin lectura", () => {
  assert.equal(estadoEquipo("macstudio", D).estado, "en-linea");
  assert.equal(estadoEquipo("mbp16", D).estado, "fuera");
  assert.equal(estadoEquipo("mbaazul", D).estado, "sin-dato");
  assert.equal(estadoEquipo("macstudio", null).estado, "sin-lectura");
  assert.match(etiquetaOpcionEquipo(equipoElegible("macstudio"), estadoEquipo("macstudio", D)), /^● MacStudio — en línea/);
  assert.match(etiquetaOpcionEquipo(equipoElegible("mbp16"), estadoEquipo("mbp16", D)), /^○ MacBookPro16 — fuera de línea/);
});

test("decidirApertura: solo abre la app de escritorio de un Mac en línea con la app cerrada o sin saber", () => {
  const base = { abrir: true, datos: D };
  assert.equal(appAbierta("macstudio", "neo", D), true);
  assert.equal(appAbierta("macstudio", "trinity", D), false);
  assert.equal(decidirApertura({ ...base, agente: "neo", equipo: "macstudio", modo: "desktop" }).accion, "nada"); // ya abierta
  const a = decidirApertura({ ...base, agente: "trinity", equipo: "macstudio", modo: "desktop" });
  assert.equal(a.accion, "abrir-app"); assert.equal(a.arg, "abrir:codex"); assert.equal(a.maquina, "macstudio");
  const n = decidirApertura({ ...base, agente: "neo", equipo: "macmini", modo: "desktop" });
  assert.equal(n.accion, "abrir-app"); assert.equal(n.arg, "abrir:claude");
  assert.equal(decidirApertura({ ...base, agente: "morfeo", equipo: "mbarosa", modo: "desktop", datos: null }).accion, "abrir-app"); // sin lectura: se intenta
  assert.equal(decidirApertura({ ...base, agente: "oraculo", equipo: "mbarosa", modo: "desktop", datos: D }).accion, "nada"); // sin dato = no se sabe → ver motivo
});

test("decidirApertura: CLI abre tmux propio solo si el agente no corre ya en otro sitio; Windows, fuera de línea y casilla desmarcada no abren", () => {
  const base = { abrir: true, datos: D };
  const cli = decidirApertura({ ...base, agente: "neo", equipo: "macmini", modo: "cli" });
  assert.equal(cli.accion, "abrir-cli"); assert.equal(cli.relay, "deepagentcli"); assert.equal(cli.arg, "abrir:neo"); assert.equal(cli.sesion, "deepagent-neo-cli");
  const conLatido = datos([{ id: "macstudio", estado: "en-linea", agentes: ["Neo", "Trinity"], runtimes: [] }, { id: "macmini", estado: "en-linea", agentes: ["Morfeo", "Oráculo"], runtimes: [] }]);
  const otro = decidirApertura({ abrir: true, datos: conLatido, agente: "neo", equipo: "macmini", modo: "cli" });
  assert.equal(otro.accion, "nada"); assert.match(otro.motivo, /un solo sitio/);
  assert.equal(decidirApertura({ abrir: true, datos: conLatido, agente: "oraculo", equipo: "macmini", modo: "cli" }).accion, "nada");
  assert.equal(decidirApertura({ abrir: true, datos: conLatido, agente: "oraculo", equipo: "macstudio", modo: "cli" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "neo", equipo: "admiranext01", modo: "desktop" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "neo", equipo: "admiranext01", modo: "cli" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "neo", equipo: "mbp16", modo: "desktop" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "neo", equipo: "mbp16", modo: "cli" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, abrir: false, agente: "neo", equipo: "macmini", modo: "desktop" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "nadie", equipo: "macmini", modo: "desktop" }).accion, "nada");
  assert.equal(decidirApertura({ ...base, agente: "trinity", equipo: "macstudio", modo: "desktop" }).relay, "deepagentapp");
});

test("pistaEnvio: dice la verdad sobre CLI y Windows", () => {
  assert.match(pistaEnvio({ agente: "neo", equipo: "macmini", modo: "cli", abrir: true, datos: D }), /tmux deepagent-neo-cli/);
  assert.match(pistaEnvio({ agente: "neo", equipo: "admiranext01", modo: "desktop", abrir: true, datos: D }), /Windows/);
});

test("página: el selector, el recuerdo y el módulo con versión", () => {
  for (const id of ["arqAg", "arqEq", "arqModo", "arqAbrir", "arqPista"]) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /win95-envio-lib\.mjs\?v=20261201-lanzador-cli/);
  assert.match(html, /cuerpo\.abrir_si_cerrada=envAbrir/);
  assert.match(html, /action:relay,arg:dec\.arg/);
  assert.match(html, /decision\.accion==='abrir-cli'/);
  assert.match(html, /var ARQMAILSV=mailList\(\);/, "Misiones debe pasar por la lista ordenada");
});
