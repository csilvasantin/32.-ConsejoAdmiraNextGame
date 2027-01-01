// t1421u (Carlos, 28-11-2026 20:48) + t1422u (21:29): grupo «Fuera de línea x/13» = equipos de AdmiraNeXT en 4 grupos, solo con datos reales, con control remoto (el de /control).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { equipos, equipoDe, agenteDe, runtimeDe, EQUIPOS, GRUPOS, FRESCO_PRESENCIA_S, FRESCO_REGISTRO_S } from "./win95-equipos-lib.mjs";
import { construir } from "./functions/api/win95/equipos.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = 1795895000;
const pres = (machine, persona, hace) => ({ machine, persona, updated: AHORA - hace, runtime: "x", host: "app" });

test("la lista son los 13 equipos de Carlos (t1422u), en sus 4 grupos y su orden", () => {
  assert.equal(EQUIPOS.length, 13);
  assert.deepEqual(GRUPOS, ["Pilares AdmiraNeXT Lab", "Pilares portátiles", "Superordenadores", "MacBook Air"]);
  const por = (g) => EQUIPOS.filter((e) => e.grupo === g).map((e) => e.etiqueta);
  assert.deepEqual(por(0), ["MacStudio", "MacMini"]);
  assert.deepEqual(por(1), ["MBP14", "MBP16"]);
  assert.deepEqual(por(2), ["AdmiraNeXT01", "AdmiraNeXT02", "AdmiraNeXT03", "AdmiraNeXT04", "AdmiraNeXT05"]);
  assert.deepEqual(por(3), ["MBARosa", "MBACrema", "MBAPlata", "MBAAzul"]);
  assert.deepEqual(EQUIPOS.map((e) => e.grupo), [0, 0, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3], "orden por grupos");
});

test("nombres de las fuentes → equipo canónico (incluida MABPlata = MBAPlata = MacBookAir16plata)", () => {
  assert.equal(equipoDe("MacBookProNegro14"), "mbp14");
  assert.equal(equipoDe("MacBook Pro 16"), "mbp16");
  assert.equal(equipoDe("MacStudio"), "macstudio");
  assert.equal(equipoDe("admira-macstudio"), "macstudio");
  assert.equal(equipoDe("MacBookAir16plata"), "mbaplata");
  assert.equal(equipoDe("MABPlata"), "mbaplata");
  assert.equal(equipoDe("admira-macbookairplata"), "mbaplata");
  assert.equal(equipoDe("admira-admiranext05"), "admiranext05");
  assert.equal(equipoDe("AdmiraNeXT06"), null, "solo hay 5 superordenadores");
  assert.equal(equipoDe("AdmiraNeXT15"), null);
  assert.equal(equipoDe("METAHUMAN"), "admiranext01");
  assert.equal(equipoDe("GrokBotBox"), null);
  assert.equal(equipoDe("PC Bot 01"), null);
});

test("agenteDe: solo agentes conocidos; sufijos de máquina fuera", () => {
  assert.equal(agenteDe("NeoMBP16"), "Neo"); assert.equal(agenteDe("Oraculo"), "Oráculo"); assert.equal(agenteDe("Smith"), "Smith");
  assert.equal(agenteDe("Cualquiera"), null);
  assert.equal(agenteDe("GrokBot"), null, "Grok Bot no es un DeepAgent de la bandeja");
  assert.equal(agenteDe("Latido"), null);
});

test("runtimeDe: Claude, Codex y Grok Bot, con app o CLI; ignora runtimes desconocidos", () => {
  assert.deepEqual(runtimeDe("Claude", "Latido", "app", "app de escritorio"), { runtime: "Claude", superficie: "desktop" });
  assert.deepEqual(runtimeDe("Codex", "Oraculo", "cli", "sesion Oraculo · CLI"), { runtime: "Codex", superficie: "cli" });
  assert.deepEqual(runtimeDe("Grok", "GrokBot", "app", "app de escritorio"), { runtime: "Grok Bot", superficie: "desktop" });
  assert.equal(runtimeDe("x", "Neo", "app", ""), null);
  assert.equal(runtimeDe("Windows", "Latido", "app", "aviso de encendido"), null);
});

test("runtimes frescos salen en el equipo en línea; no se inventan si el runtime no se reconoce", () => {
  const r = equipos({
    ahoraS: AHORA,
    presence: [
      { machine: "AdmiraNeXT05", persona: "Morfeo", runtime: "Claude", host: "app", focus: "sesion Morfeo · app de escritorio", updated: AHORA - 8 },
      { machine: "AdmiraNeXT05", persona: "GrokBot", runtime: "Grok", host: "app", focus: "app de escritorio", updated: AHORA - 8 },
      { machine: "AdmiraNeXT05", persona: "Latido", runtime: "Codex", host: "app", focus: "app de escritorio", updated: AHORA - 8 },
      { machine: "AdmiraNeXT01", persona: "Latido", runtime: "x", host: "app", focus: "aviso de encendido", updated: AHORA - 8 },
    ],
  });
  const e = Object.fromEntries(r.equipos.map((x) => [x.id, x]));
  assert.equal(e.admiranext05.estado, "en-linea");
  assert.deepEqual(e.admiranext05.agentes, ["Morfeo"]);
  assert.deepEqual(e.admiranext05.runtimes.map((x) => x.runtime + ":" + x.superficie).sort(), ["Claude:desktop", "Codex:desktop", "Grok Bot:desktop"]);
  assert.equal(e.admiranext01.estado, "en-linea");
  assert.deepEqual(e.admiranext01.runtimes, []);
  assert.deepEqual(e.admiranext01.agentes, []);
});

test("estado: en línea con latido < 3 min o registro < 5 min; viejo = fuera con su hora; ninguno = sin dato", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MacMini", "Smith", 12), pres("MacMini", "Oraculo", 12), pres("MBP16", "NeoMBP16", 1800), pres("MacBookAirPlata", "Neo", 500)],
    registro: [{ id: "admira-macstudio", name: "Mac Studio", lastSeen: AHORA - 19 }, { id: "admira-macbookairrosa", name: "MacBook Air Rosa", lastSeen: AHORA - 194641 }, { id: "admira-macbookaircrema", name: "x", lastSeen: AHORA - FRESCO_REGISTRO_S + 10 }] });
  const e = Object.fromEntries(r.equipos.map((x) => [x.id, x]));
  assert.equal(e.macmini.estado, "en-linea");
  assert.deepEqual([...e.macmini.agentes].sort(), ["Oráculo", "Smith"]);
  assert.equal(e.macstudio.estado, "en-linea"); assert.deepEqual(e.macstudio.agentes, [], "registro sin latido de agentes: no se inventa ninguno");
  assert.equal(e.mbp16.estado, "fuera"); assert.deepEqual(e.mbp16.agentes, []); assert.deepEqual(e.mbp16.ultimosAgentes, ["Neo"]);
  assert.equal(e.mbaplata.estado, "fuera", "latido de hace 8 min 20 s ya no cuenta (agente activo < 8 min, como /control)");
  assert.equal(e.mbarosa.estado, "fuera"); assert.equal(e.mbacrema.estado, "en-linea");
  assert.equal(e.admiranext03.estado, "sin-dato"); assert.equal(e.admiranext03.haceS, null); assert.deepEqual(e.admiranext03.agentes, []);
  assert.equal(r.total, 13);
  assert.equal(r.enLinea, 3 + 0); assert.equal(r.fueraDeLinea, 10); assert.equal(r.enLinea + r.fueraDeLinea, r.total);
  assert.equal(r.sinDato, r.equipos.filter((x) => x.estado === "sin-dato").length);
  assert.equal(r.fueraDeLinea, r.equipos.filter((x) => x.estado !== "en-linea").length, "x coincide con lo que se pinta");
});

test("un equipo fuera de línea no tiene agentes «corriendo» aunque su latido de agente tenga < 8 min", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MBP16", "NeoMBP16", 600), pres("MBP16", "TrinityMBP16", 610)] });
  const e = r.equipos.find((x) => x.id === "mbp16");
  assert.equal(e.estado, "fuera"); assert.deepEqual(e.agentes, []); assert.deepEqual([...e.ultimosAgentes].sort(), ["Neo", "Trinity"]);
});

test("sin ninguna fuente: nada en línea, todo «sin dato» (jamás verde)", () => {
  const r = equipos({ ahoraS: AHORA, presenciaOk: false, registroOk: false });
  assert.equal(r.enLinea, 0); assert.equal(r.fueraDeLinea, 13); assert.equal(r.sinDato, 13); assert.equal(r.ok, false);
});

test("/api/win95/equipos: lee presencia y registro, sin IPs, FQDN ni textos", async () => {
  const r = await construir({ ahoraMs: AHORA * 1000,
    presencia: { ok: true, presence: [pres("MacStudio", "Neo", 3)] },
    registro: { ok: true, machines: [{ id: "admira-macmini", name: "Mac Mini", lastSeen: AHORA - 5, fqdn: "macmini.local", currentFocus: "secreto 10.0.0.1", ip: "10.0.0.1" }] } });
  assert.equal(r.enLinea, 2);
  const txt = JSON.stringify(r);
  assert.doesNotMatch(txt, /10\.0\.0\.1|secreto|\.local|fqdn/);
});

test("Win95: «Fuera de línea x/y · n en línea» con equipos reales; consejeros fuera de línea se quedan en su cuenta", () => {
  assert.match(html, /equipos:\{ url:'\/api\/win95\/equipos' \}/);
  assert.match(html, /label='Fuera de línea '\+d\.fueraDeLinea\+'\/'\+d\.total\+' · '\+d\.enLinea\+' en línea'/);
  assert.match(html, /\(live\?eqGrp\(\):grp\('Fuera de línea',off\)\)/);
  assert.match(html, /de=function\(k\)\{ return todos\.filter\(function\(c\)\{ return c\.cuenta===k; \}\); \}/);
  assert.match(html, /sin agente registrado/); assert.match(html, /sin datos/);
  assert.match(html, /equiposCargar\(\); loadMisiones\(true\);/, "mismo refresco que presencia: carga, 15 min visible y cambios");
  assert.match(html, /equipos:true\}/, "el grupo de equipos va plegado por defecto");
});

test("control remoto (t1422u): id del registro de la flota si hay ruta y el equipo está en línea; si no, deshabilitado con motivo", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MacMini", "Smith", 12), pres("MBP16", "NeoMBP16", 1800)],
    registro: [{ id: "admira-macstudio", name: "Mac Studio", lastSeen: AHORA - 19 }, { id: "admira-macbookairrosa", name: "x", lastSeen: AHORA - 194641 },
      { id: "admira-macmini", name: "Mac Mini (Carlos)", lastSeen: AHORA - 20 }, { id: "admira-macbookairplata", name: "MacBookAirPlata", lastSeen: AHORA - 9000 }, { id: "admira-macbookair16", name: "MacBook Air 16 (DG)", fqdn: "macbookair16plata.local", lastSeen: AHORA - 8000 }] });
  const e = Object.fromEntries(r.equipos.map((x) => [x.id, x]));
  assert.deepEqual(e.macstudio.control, { id: "admira-macstudio", disponible: true, motivo: "" });
  assert.deepEqual(e.macmini.control, { id: "admira-macmini", disponible: true, motivo: "" });
  assert.equal(e.mbarosa.control.id, "admira-macbookairrosa"); assert.equal(e.mbarosa.control.disponible, false); assert.match(e.mbarosa.control.motivo, /fuera de línea.*despierto/);
  assert.equal(e.mbaplata.control.id, "admira-macbookair16", "con dos fichas del mismo equipo, la más reciente");
  assert.equal(e.mbp16.control.id, null, "MBP16 sin ficha en el registro: sin ruta"); assert.match(e.mbp16.control.motivo, /sin ruta de control.*no figura/);
  assert.equal(e.admiranext01.control.id, null); assert.equal(e.admiranext01.control.disponible, false); assert.ok(e.admiranext01.control.motivo);
  assert.equal(equipos({ ahoraS: AHORA, registroOk: false }).equipos[0].control.motivo.includes("no ha llegado el registro"), true);
  assert.doesNotMatch(JSON.stringify(r), /fqdn|\.local/, "ni FQDN en la salida");
});

test("Win95: cada fila abre TeamAdmirer nativo y conserva /control?rc= como acceso paralelo; deshabilitada con motivo", () => {
  assert.match(html, /return '\/control\/\?rc='\+encodeURIComponent\(id\)\+'&name='\+encodeURIComponent\(nombre\|\|id\);/);
  assert.match(html, /id="rcw" class="win"/); assert.match(html, /id="taGrid"/); assert.doesNotMatch(html, /id="rcFrame"/);
  assert.match(html, /if\(r\.classList\.contains\('eq'\)\)\{[^]*openControlRemoto\(r\.getAttribute\('data-rc'\),r\.getAttribute\('data-rcname'\)\)/);
  assert.match(html, /control remoto no disponible: /);
  assert.match(html, /class="eqsub"/, "subencabezados de los 4 grupos");
  assert.match(html, /\|\|r\.classList\.contains\('eq'\)\) return; var id=r\.getAttribute\('data-id'\)/, "doble clic en un equipo no abre chat");
  assert.doesNotMatch(html, /\/live\/frame|openRemoteControl/, "el 95 no duplica el motor de control");
});

test("t1423u: mismas señales de «en línea» que /control — agente con latido < 8 min cuenta; 13 min (MBP16 a las 22:08) no", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MBP14", "Neo", 400), pres("MBP16", "NeoMBP16", 816), pres("MacMini", "Smith", 479), pres("MBAAzul", "Link", 481)] });
  const e = Object.fromEntries(r.equipos.map((x) => [x.id, x]));
  assert.equal(e.mbp14.estado, "en-linea", "6 min 40 s: agente activo, /control lo da por en línea (viaAgent)");
  assert.deepEqual(e.mbp14.agentes, ["Neo"]);
  assert.equal(e.macmini.estado, "en-linea"); assert.equal(e.mbp16.estado, "fuera", "13,6 min: apagado también en /control"); assert.deepEqual(e.mbp16.ultimosAgentes, ["Neo"]);
  assert.equal(e.mbaazul.estado, "fuera", "8 min 1 s: ya no cuenta");
});

test("t1423u: /control con ?rc= — espera al censo, casa por id/nombre sin admira-, abre con el id del hub, avisa visible y no lanza capturas", () => {
  const ctl = readFileSync(join(raiz, "control/index.html"), "utf8");
  assert.match(ctl, /function rcCasar\(raw, nombre\)/);
  assert.match(ctl, /function rcAviso\(msg, tipo\)/);
  assert.match(ctl, /if\(!_rcTimer\) _rcTimer=setTimeout\(\(\)=>\{ if\(_rcDeepDone\) return; if\(MACHINES\.length\)\{ deepLinkRc\(\); return; \}/, "ya no abre en el arranque con el id crudo: espera al censo 20 s");
  assert.match(ctl, /window\.openRemoteControl\(rcMachineId\(m\), m\.name\|\|q\.get\('name'\)\|\|m\.id\);/, "abre con el id del hub");
  assert.match(ctl, /try\{ if\(new URLSearchParams\(location\.search\)\.get\('rc'\)\)\{ _capArranqueHecho=true; return; \} \}catch\(e\)\{\}/, "con ?rc= no hay ráfaga de capturas de arranque");
  assert.match(ctl, /rcAviso\(\(m\.name\|\|m\.id\)\+' está fuera de línea/);
});

test("MacBookAir16 (nombre de macOS) es MBAPlata: la presencia muestra Morfeo y runtime Claude", async () => {
  assert.equal(equipoDe("MacBookAir16"), "mbaplata");
  assert.equal(equipoDe("MacBookAir16.local"), "mbaplata");
  assert.equal(equipoDe("admira-macbookair16"), "mbaplata");
  assert.equal(equipoDe("MacBookAirRosa"), "mbarosa");
  assert.equal(equipoDe("MacBookAir13"), null);
  const r = await construir({
    ahoraMs: AHORA * 1000,
    fetchImpl: async (url) => ({
      ok: true,
      json: async () => String(url).includes("/api/presence")
        ? { presence: [{ persona: "Morfeo", machine: "MacBookAir16", runtime: "Claude", host: "", mode: "pasivo", updated: AHORA - 12 }] }
        : { machines: [{ id: "admira-macbookair16", name: "MacBook Air 16 (DG)", fqdn: "macbookair16plata", lastSeen: AHORA - 18 }] },
    }),
  });
  assert.equal(r.total, 13);
  const e = r.equipos.find((x) => x.id === "mbaplata");
  assert.equal(e.estado, "en-linea");
  assert.deepEqual(e.agentes, ["Morfeo"]);
  assert.deepEqual(e.runtimes, [{ runtime: "Claude", superficie: "", haceS: 12 }]);
  assert.deepEqual([...e.fuentes].sort(), ["latido de presencia", "registro de la flota"]);
  assert.deepEqual(e.control, { id: "admira-macbookair16", disponible: true, motivo: "" });
});
