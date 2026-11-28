// t1421u (Carlos, 28-11-2026 20:48): grupo «Fuera de línea x/y» = equipos de AdmiraNeXT, solo con datos reales.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { equipos, equipoDe, agenteDe, EQUIPOS, FRESCO_PRESENCIA_S, FRESCO_REGISTRO_S } from "./win95-equipos-lib.mjs";
import { construir } from "./functions/api/win95/equipos.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const AHORA = 1795895000;
const pres = (machine, persona, hace) => ({ machine, persona, updated: AHORA - hace, runtime: "x", host: "app" });

test("la lista son los 23 equipos de Carlos, en su orden", () => {
  assert.equal(EQUIPOS.length, 23);
  assert.deepEqual(EQUIPOS.slice(0, 8).map((e) => e.etiqueta), ["MacMini", "MacStudio", "MBP14", "MBP16", "MBARosa", "MBACrema", "MBAAzul", "MBAPlata"]);
  assert.deepEqual(EQUIPOS.slice(8).map((e) => e.etiqueta), Array.from({ length: 15 }, (_, i) => "AdmiraNeXT" + String(i + 1).padStart(2, "0")));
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
  assert.equal(equipoDe("AdmiraNeXT15"), "admiranext15");
  assert.equal(equipoDe("METAHUMAN"), "admiranext01");
  assert.equal(equipoDe("GrokBotBox"), null);
  assert.equal(equipoDe("PC Bot 01"), null);
});

test("agenteDe: solo agentes conocidos; sufijos de máquina fuera", () => {
  assert.equal(agenteDe("NeoMBP16"), "Neo"); assert.equal(agenteDe("Oraculo"), "Oráculo"); assert.equal(agenteDe("Smith"), "Smith");
  assert.equal(agenteDe("Cualquiera"), null);
});

test("estado: en línea con latido < 3 min o registro < 5 min; viejo = fuera con su hora; ninguno = sin dato", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MacMini", "Smith", 12), pres("MacMini", "Oraculo", 12), pres("MBP16", "NeoMBP16", 1800), pres("MacBookAirPlata", "Neo", FRESCO_PRESENCIA_S + 5)],
    registro: [{ id: "admira-macstudio", name: "Mac Studio", lastSeen: AHORA - 19 }, { id: "admira-macbookairrosa", name: "MacBook Air Rosa", lastSeen: AHORA - 194641 }, { id: "admira-macbookaircrema", name: "x", lastSeen: AHORA - FRESCO_REGISTRO_S + 10 }] });
  const e = Object.fromEntries(r.equipos.map((x) => [x.id, x]));
  assert.equal(e.macmini.estado, "en-linea");
  assert.deepEqual([...e.macmini.agentes].sort(), ["Oráculo", "Smith"]);
  assert.equal(e.macstudio.estado, "en-linea"); assert.deepEqual(e.macstudio.agentes, [], "registro sin latido de agentes: no se inventa ninguno");
  assert.equal(e.mbp16.estado, "fuera"); assert.deepEqual(e.mbp16.agentes, []); assert.deepEqual(e.mbp16.ultimosAgentes, ["Neo"]);
  assert.equal(e.mbaplata.estado, "fuera", "latido de hace 3 min 5 s ya no es fresco");
  assert.equal(e.mbarosa.estado, "fuera"); assert.equal(e.mbacrema.estado, "en-linea");
  assert.equal(e.admiranext07.estado, "sin-dato"); assert.equal(e.admiranext07.haceS, null); assert.deepEqual(e.admiranext07.agentes, []);
  assert.equal(r.total, 23);
  assert.equal(r.enLinea, 3 + 0); assert.equal(r.fueraDeLinea, 20); assert.equal(r.enLinea + r.fueraDeLinea, r.total);
  assert.equal(r.sinDato, r.equipos.filter((x) => x.estado === "sin-dato").length);
  assert.equal(r.fueraDeLinea, r.equipos.filter((x) => x.estado !== "en-linea").length, "x coincide con lo que se pinta");
});

test("un equipo fuera de línea no tiene agentes «corriendo» aunque su latido de agente tenga < 8 min", () => {
  const r = equipos({ ahoraS: AHORA, presence: [pres("MBP16", "NeoMBP16", 200), pres("MBP16", "TrinityMBP16", 210)] });
  const e = r.equipos.find((x) => x.id === "mbp16");
  assert.equal(e.estado, "fuera"); assert.deepEqual(e.agentes, []); assert.deepEqual([...e.ultimosAgentes].sort(), ["Neo", "Trinity"]);
});

test("sin ninguna fuente: nada en línea, todo «sin dato» (jamás verde)", () => {
  const r = equipos({ ahoraS: AHORA, presenciaOk: false, registroOk: false });
  assert.equal(r.enLinea, 0); assert.equal(r.fueraDeLinea, 23); assert.equal(r.sinDato, 23); assert.equal(r.ok, false);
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
