import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  normalizarEntrada, fusionarDia, cerrarPaso, pasosAbiertos, entradaDeRelease, contextoMarkdown, urlSegura, idDe, indiceBitacoraCon, ultimosDias,
  keyBitacora, KEY_BIT_INDICE,
} from "./win95-calendario-bitacora-lib.mjs";
import { entradasBitacora, entradasPublicaciones, entradasCambios, unirEntradas } from "./win95-calendario-diario-lib.mjs";
import { diarioHtml, mesHtml } from "./win95-calendario-ui.mjs";
import { onRequestGet as bitGet, onRequestPost as bitPost } from "./functions/api/win95/calendario/bitacora.js";
import { onRequestGet as ctxGet } from "./functions/api/win95/calendario/contexto.js";
import { onRequestGet as diarioGet } from "./functions/api/win95/calendario/diario.js";
import { onRequestGet as mesGet } from "./functions/api/win95/calendario.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const FIRMA = "x".repeat(48);
const TOKEN = "token-del-consejo-de-prueba-[REDACTED]567890";
const cookie = async () => COOKIE + "=" + (await emitir(FIRMA, "persona", "carlos")).valor;
function kvMem() { const m = new Map(); return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, v); } }; }
const AHORA = Date.parse("2026-12-13T19:30:00+01:00");
const UUID = "5311734b-452d-4cb4-a2b2-e4182640b4f5";
const SHA = "674cbde2" + "a".repeat(32);
const BASE = "https://www.admira.live/api/win95/calendario/bitacora";
const post = (env, body, extra = {}) => bitPost({ request: new Request(BASE, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: JSON.stringify(body) }), env, ahora: AHORA, ...extra });
// fleet.yokup.com/machines/beat: 401 = token de flota inválido; 404 = válido (máquina de comprobación inexistente).
const flota401 = async () => new Response("{}", { status: 401 });
const flota404 = async () => new Response("{}", { status: 404 });
const fetchVacio = async (u) => { const s = String(u && u.url ? u.url : u); return new Response(s.endsWith("/releases.json") ? "[]" : "{}", { status: s.endsWith("/releases.json") ? 200 : 500 }); };

test("bitácora: normalizar valida, limpia y respeta ids de despliegue y commits (pt69u)", () => {
  const n = normalizarEntrada({
    tipo: "nota", titulo: "Gemelo del Fold 8", autor: "Trinity", maquina: "AdmiraNeXT01", estado: "en curso",
    resumen: "Hecho en el commit " + SHA + " de la rama. Escríbeme a alguien@correo.com. Gasté el 85 % de tokens.",
    siguientePaso: "Revisar el exterior 1080×2520", rollback: "Volver a " + UUID + " si falla",
    enlaces: [{ etiqueta: "PR", url: "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/870" }, "http://mala.com/x", "javascript:alert(1)", "https://usuario:clave@github.com/a", "https://evil.example/x", "https://www.admira.live/version.json"],
    fecha: "2026-12-13", hora: "09:16",
  }, AHORA);
  assert.equal(n.ok, true);
  const e = n.entrada;
  assert.equal(e.fecha, "2026-12-13"); assert.equal(e.hora, "09:16");
  assert.ok(e.resumen.includes(SHA), "el sha completo no se tapa");
  assert.ok(e.rollback.includes(UUID), "el id de despliegue no se tapa");
  assert.doesNotMatch(JSON.stringify(e), /correo\.com|%|tokens/);
  assert.deepEqual(e.enlaces.map((x) => x.url), ["https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/870", "https://www.admira.live/version.json"]);
  assert.equal(e.estado, "en curso"); assert.equal(e.id, "nota-2026-12-13-gemelo-del-fold-8");
  assert.equal(normalizarEntrada({ tipo: "x", titulo: "a", autor: "b" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "", autor: "b" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "a" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "a", autor: "b", estado: "raro" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "a", autor: "b", commit: "zz" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "a", autor: "b", despliegue: "no-uuid" }, AHORA).ok, false);
  assert.equal(normalizarEntrada({ tipo: "nota", titulo: "a", autor: "b", fecha: "2030-01-01" }, AHORA).ok, false);
  assert.equal(urlSegura("https://github.com/a/b"), "https://github.com/a/b");
  assert.equal(urlSegura("https://github.com.evil.com/a"), "");
  assert.equal(idDe({ tipo: "release", version: "v.13.12.2026.r600.18:35" }, "2026-12-13"), "release-r600-2026-12-13");
  assert.equal(idDe({ tipo: "pr", pr: 870 }, "2026-12-13"), "pr-870");
});

test("bitácora: la misma id se sustituye (idempotente) y el paso se cierra y reabre", () => {
  const a = normalizarEntrada({ tipo: "pr", pr: 870, titulo: "XpaceOS", autor: "Carlos Silva (Grok Bot)", siguientePaso: "Probar en el Fold", fecha: "2026-12-13", hora: "18:35" }, AHORA);
  let r = fusionarDia([], a, 1000);
  assert.equal(r.nueva, true);
  const b = normalizarEntrada({ tipo: "pr", pr: 870, titulo: "XpaceOS y atajos", autor: "Carlos Silva (Grok Bot)", siguientePaso: "Probar en el Fold", fecha: "2026-12-13", hora: "18:35" }, AHORA);
  r = fusionarDia(r.lista, b, 2000);
  assert.equal(r.nueva, false); assert.equal(r.lista.length, 1); assert.equal(r.lista[0].titulo, "XpaceOS y atajos"); assert.equal(r.lista[0].creado, 1000);
  assert.equal(pasosAbiertos(r.lista).length, 1);
  const c = cerrarPaso(r.lista, "pr-870", { por: "Neo", ahora: 3000, nota: "probado" });
  assert.equal(pasosAbiertos(c.lista).length, 0); assert.equal(c.entrada.pasoHechoPor, "Neo");
  const r2 = fusionarDia(c.lista, b, 4000); // un re-anotado automático no reabre un paso ya hecho
  assert.equal(r2.lista[0].pasoHecho, true);
  assert.equal(pasosAbiertos(cerrarPaso(c.lista, "pr-870", { hecho: false }).lista).length, 1);
  assert.equal(cerrarPaso(r.lista, "no-existe"), null);
  assert.deepEqual(indiceBitacoraCon(["2026-12-12", "mala"], "2026-12-13"), ["2026-12-12", "2026-12-13"]);
});

test("bitácora: una publicación se anota sola con PR, commit y vuelta atrás (deploy.sh)", () => {
  const vj = { version: "v.13.12.2026.r601.19:30", deployedAt: "2026-12-13T18:30:00Z", deployer: "Carlos Silva (Grok Bot)", machine: "Box", gitFull: SHA, novedades: ["Bitácora del Calendario"] };
  const b = entradaDeRelease(vj, { prs: [871], despliegueAnterior: UUID, versionAnterior: "v.13.12.2026.r600.18:35" });
  const n = normalizarEntrada(b, AHORA);
  assert.equal(n.ok, true, n.error);
  assert.equal(n.entrada.id, "release-r601-2026-12-13"); assert.equal(n.entrada.hora, "19:30");
  assert.equal(n.entrada.ref, "r601"); assert.equal(n.entrada.commit, SHA);
  assert.ok(n.entrada.rollback.includes(UUID) && n.entrada.rollback.includes("r600"));
  assert.ok(n.entrada.enlaces.some((x) => /pull\/871$/.test(x.url)) && n.entrada.enlaces.some((x) => /commit\//.test(x.url)));
});

test("bitácora: se une con versiones y cambios sin duplicar y los datos de la bitácora mandan", () => {
  const rel = [{ version: "v.13.12.2026.r600.18:35", deployedAt: "2026-12-13T17:35:37Z", quien: "Carlos Silva (Grok Bot)", gitFull: SHA, novedades: ["XpaceOS"] }];
  const cam = { repo: "csilvasantin/32.-ConsejoAdmiraNextGame", cambios: [{ ts: Date.parse("2026-12-13T17:30:00Z"), sha: SHA, tipo: "pr", pr: 870, titulo: "feat: XpaceOS (#870)", quien: "Carlos Silva (Grok Bot)" }] };
  const bit = [
    normalizarEntrada({ tipo: "release", version: "v.13.12.2026.r600.18:35", titulo: "r600 · XpaceOS y atajos del escritorio", autor: "Carlos Silva (Grok Bot)", maquina: "Box", resumen: "Admirito vectorial y atajos", siguientePaso: "Probar en el Fold", rollback: "Volver a r599", ts: Date.parse("2026-12-13T17:35:37Z"), pr: 870, commit: SHA }, AHORA).entrada,
    normalizarEntrada({ tipo: "nota", titulo: "Gemelo del Fold 8 (Trinity)", autor: "Carlos Silva (Grok Bot)", estado: "pendiente", siguientePaso: "Trinity ajusta SM-F976B", fecha: "2026-12-13", hora: "18:49" }, AHORA).entrada,
  ];
  const u = unirEntradas([...entradasPublicaciones(rel, "2026-12-13"), ...entradasCambios(cam, "2026-12-13"), ...entradasBitacora(bit, "2026-12-13")]);
  assert.equal(u.length, 2, "la versión, el PR y su anotación son una sola entrada; más la nota");
  const v = u.find((x) => x.tipo !== "nota");
  assert.equal(v.siguiente, "Probar en el Fold"); assert.equal(v.maquina, "Box"); assert.match(v.titulo, /atajos del escritorio/);
  assert.ok(v.enlaces.length >= 0);
  assert.equal(u.find((x) => x.tipo === "nota").estado, "pendiente");
});

test("bitácora API: escribir exige el token, es idempotente y se lee por día, rango y abiertos (pt69u)", async () => {
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, PUERTA_FIRMA: FIRMA };
  let r = await bitPost({ request: new Request(BASE, { method: "POST", body: "{}" }), env });
  assert.equal(r.status, 401);
  r = await bitPost({ request: new Request(BASE, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: "{}" }), env: { CONSUMOS_KV: KV }, fetchImpl: flota401 });
  assert.equal(r.status, 503, "sin secreto configurado las escrituras están cerradas");
  r = await bitPost({ request: new Request(BASE, { method: "POST", headers: { Cookie: await cookie() }, body: "{}" }), env });
  assert.equal(r.status, 401, "una sesión de lectura no escribe");
  r = await post(env, { tipo: "nota", titulo: "" , autor: "x" }); assert.equal(r.status, 400);
  r = await bitPost({ request: new Request(BASE, { method: "POST", headers: { "X-Council-Token": TOKEN }, body: "{" }), env }); assert.equal(r.status, 400);
  r = await post(env, { entradas: [
    { tipo: "release", version: "v.13.12.2026.r600.18:35", titulo: "r600 · XpaceOS", autor: "Carlos Silva (Grok Bot)", maquina: "Box", ts: Date.parse("2026-12-13T17:35:37Z"), pr: 870, commit: SHA, despliegue: UUID, siguientePaso: "Probar en el Fold" },
    { tipo: "encargo", titulo: "Gemelo del Fold 8", autor: "Carlos Silva (Grok Bot)", estado: "pendiente", siguientePaso: "Trinity: corregir SM-F976B (2256×2504 interior, 1080×2520 exterior)", fecha: "2026-12-13", hora: "18:49" },
    { tipo: "nota", titulo: "Ayer", autor: "Woz", fecha: "2026-12-12", hora: "10:00", resumen: "Algo de ayer" },
  ] });
  assert.equal(r.status, 200); let j = await r.json();
  assert.equal(j.guardadas.length, 3); assert.equal(j.dias, 2);
  r = await post(env, { tipo: "encargo", titulo: "Gemelo del Fold 8", autor: "Carlos Silva (Grok Bot)", estado: "en curso", siguientePaso: "Trinity: corregir SM-F976B", fecha: "2026-12-13", hora: "18:49" });
  j = await r.json(); assert.equal(j.guardadas[0].nueva, false, "mismo id: se sustituye");
  const H = { headers: { "X-Council-Token": TOKEN } };
  r = await bitGet({ request: new Request(BASE + "?dia=2026-12-13", H), env, ahora: AHORA });
  j = await r.json(); assert.equal(j.entradas.length, 2); assert.equal(j.entradas[0].hora, "18:49"); assert.equal(j.entradas.find((e) => e.tipo === "encargo").estado, "en curso");
  r = await bitGet({ request: new Request(BASE + "?dias=3", H), env, ahora: AHORA }); j = await r.json();
  assert.equal(j.total, 3); assert.equal(j.abiertos.length, 2);
  r = await bitGet({ request: new Request(BASE + "?dias=3&abiertos=1&autor=grok", H), env, ahora: AHORA }); j = await r.json();
  assert.ok(j.entradas.every((e) => e.siguientePaso));
  r = await bitGet({ request: new Request(BASE + "?dia=2026-12-12&tipo=nota", H), env, ahora: AHORA }); j = await r.json(); assert.equal(j.entradas.length, 1);
  r = await bitGet({ request: new Request(BASE + "?mes=2026-12", H), env, ahora: AHORA }); j = await r.json(); assert.equal(j.total, 3);
  r = await bitGet({ request: new Request(BASE + "?dia=mala", H), env, ahora: AHORA }); assert.equal(r.status, 400);
  r = await bitGet({ request: new Request(BASE + "?dias=3"), env, ahora: AHORA }); assert.equal(r.status, 401);
  r = await bitGet({ request: new Request(BASE + "?dias=3", { headers: { Cookie: await cookie() } }), env, ahora: AHORA }); assert.equal(r.status, 200, "con la sesión de admira.live también se lee");
  // cerrar un paso
  r = await post(env, { accion: "paso-hecho", id: "release-r600-2026-12-13", por: "Neo", nota: "probado en el Fold" });
  assert.equal(r.status, 200);
  r = await bitGet({ request: new Request(BASE + "?dias=3", H), env, ahora: AHORA }); j = await r.json(); assert.equal(j.abiertos.length, 1);
  r = await post(env, { accion: "paso-hecho", id: "nada" }); assert.equal(r.status, 404);
  // el límite del lote
  r = await post(env, { entradas: Array.from({ length: 61 }, (_, i) => ({ tipo: "nota", titulo: "n" + i, autor: "a" })) }); assert.equal(r.status, 400);
  assert.ok(KV.m.has(KEY_BIT_INDICE) && KV.m.has(keyBitacora("2026-12-13")));
});

test("bitácora API: el token de flota de los AdmiraNeXT (fleet.token) también escribe y lee el contexto (16-dic-2026)", async () => {
  // Carlos: «para que puedas escribir siempre en el calendario». Antes, deploy.sh desde AdmiraNeXT05 daba 401.
  const FLOTA = "token-de-flota-de-prueba-" + "f".repeat(24);
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, FLEET_TOKEN: FLOTA, PUERTA_FIRMA: FIRMA };
  const conFlota = (e, cand, extra = {}) => bitPost({ request: new Request(BASE, { method: "POST", headers: { "X-Council-Token": cand },
    body: JSON.stringify({ tipo: "nota", titulo: "Publicado desde el 05", autor: "Morfeo", maquina: "AdmiraNeXT05" }) }), env: e, ahora: AHORA, ...extra });
  let r = await conFlota(env, FLOTA);
  assert.equal(r.status, 200, "FLEET_TOKEN de Pages");
  r = await conFlota({ CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN }, FLOTA, { fetchImpl: flota404 });
  assert.equal(r.status, 200, "sin FLEET_TOKEN en Pages se comprueba contra fleet.yokup.com, como misiones/directa");
  r = await conFlota({ CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN }, FLOTA.replace(/f/g, "g"), { fetchImpl: flota401 });
  assert.equal(r.status, 401, "un token que no es de flota no escribe");
  r = await bitPost({ request: new Request(BASE, { method: "POST", headers: { Bearer: "x" }, body: "{}" }), env, fetchImpl: () => { throw new Error("sin token no se pregunta a la flota"); } });
  assert.equal(r.status, 401);
  r = await bitPost({ request: new Request(BASE, { method: "POST", headers: { Authorization: "Bearer " + FLOTA }, body: JSON.stringify({ tipo: "nota", titulo: "Con Bearer", autor: "Morfeo" }) }), env, ahora: AHORA });
  assert.equal(r.status, 200, "también como Authorization: Bearer");
  const ctx = await ctxGet({ request: new Request("https://www.admira.live/api/win95/calendario/contexto?dias=1", { headers: { "X-Council-Token": FLOTA } }), env, ahora: AHORA, fetchImpl: fetchVacio });
  assert.equal(ctx.status, 200, "el contexto para retomar también se lee con el token de flota");
  assert.match(await ctx.text(), /Publicado desde el 05/);
});

test("deploy.sh: el Python de Windows escribe en UTF-8 (se paraba con «✓» en AdmiraNeXT05, 16-dic-2026)", () => {
  const d = readFileSync(new URL("./deploy.sh", import.meta.url), "utf8");
  assert.match(d, /export PYTHONUTF8=1 PYTHONIOENCODING=utf-8/);
  assert.ok(d.indexOf("PYTHONUTF8=1") < d.indexOf("python3"), "antes del primer python3");
});

test("bitácora API: el diario del día, el mes y el contexto para retomar la incluyen (pt69u)", async () => {
  const KV = kvMem(), env = { CONSUMOS_KV: KV, CONSUMOS_LECTURAS_TOKEN: TOKEN, PUERTA_FIRMA: FIRMA };
  await post(env, { entradas: [
    { tipo: "release", version: "v.13.12.2026.r600.18:35", titulo: "r600 · XpaceOS", autor: "Carlos Silva (Grok Bot)", maquina: "Box", ts: Date.parse("2026-12-13T17:35:37Z"), pr: 870, commit: SHA, rollback: "Volver a " + UUID, siguientePaso: "Probar en el Fold", enlaces: [{ etiqueta: "PR #870", url: "https://github.com/csilvasantin/32.-ConsejoAdmiraNextGame/pull/870" }] },
    { tipo: "encargo", titulo: "Gemelo del Fold 8", autor: "Carlos Silva (Grok Bot)", estado: "pendiente", siguientePaso: "Trinity: corregir SM-F976B", fecha: "2026-12-13", hora: "18:49" },
  ] });
  const rel = [{ version: "v.13.12.2026.r600.18:35", deployedAt: "2026-12-13T17:35:37Z", quien: "Carlos Silva (Grok Bot)", gitFull: SHA, novedades: ["XpaceOS"] }];
  const fetchImpl = async (u) => { const s = String(u && u.url ? u.url : u); return s.endsWith("/releases.json") ? new Response(JSON.stringify(rel), { status: 200 }) : new Response("{}", { status: 500 }); };
  const c = await cookie();
  let r = await diarioGet({ request: new Request("https://www.admira.live/api/win95/calendario/diario?dia=2026-12-13", { headers: { Cookie: c } }), env, fetchImpl, ahora: AHORA });
  let j = await r.json();
  assert.equal(r.status, 200); assert.ok(j.fuentes.some((f) => f.id === "bitacora" && f.n === 2));
  assert.equal(j.entradas.length, 2); const v = j.entradas.find((e) => e.tipo === "version");
  assert.equal(v.siguiente, "Probar en el Fold"); assert.ok(v.enlaces.length === 1);
  r = await mesGet({ request: new Request("https://www.admira.live/api/win95/calendario?mes=2026-12", { headers: { Cookie: c } }), env, fetchImpl, ahora: AHORA });
  j = await r.json(); assert.ok(j.actividad["2026-12-13"] >= 2);
  // contexto
  r = await ctxGet({ request: new Request("https://www.admira.live/api/win95/calendario/contexto?dias=2", { headers: { "X-Council-Token": TOKEN } }), env, fetchImpl, ahora: AHORA });
  assert.equal(r.status, 200); assert.match(r.headers.get("content-type"), /text\/markdown/);
  const md = await r.text();
  assert.match(md, /# Contexto para retomar/); assert.match(md, /Siguientes pasos abiertos \(2\)/);
  assert.match(md, /Trinity: corregir SM-F976B/); assert.match(md, /## 13-12-2026 \(hoy\)/); assert.match(md, /\[PR #870\]\(https:\/\/github\.com/);
  assert.match(md, new RegExp(UUID)); assert.match(md, /Probar en el Fold/);
  assert.doesNotMatch(md, /%|cuota/);
  r = await ctxGet({ request: new Request("https://www.admira.live/api/win95/calendario/contexto?dias=2&formato=json", { headers: { "X-Council-Token": TOKEN } }), env, fetchImpl, ahora: AHORA });
  j = await r.json(); assert.equal(j.ok, true); assert.equal(j.abiertos.length, 2); assert.equal(j.dias.length, 2);
  r = await ctxGet({ request: new Request("https://www.admira.live/api/win95/calendario/contexto"), env, fetchImpl, ahora: AHORA }); assert.equal(r.status, 401);
  r = await ctxGet({ request: new Request("https://www.admira.live/api/win95/calendario/contexto", { headers: { Cookie: c } }), env, fetchImpl, ahora: AHORA }); assert.equal(r.status, 200);
  // contextoMarkdown puro
  assert.match(contextoMarkdown({ dias: [], abiertos: [], ahora: AHORA }), /Ninguno/);
  assert.equal(ultimosDias(AHORA, 3).join(), "2026-12-13,2026-12-12,2026-12-11");
});

test("bitácora UI: pinta resumen, estado, máquina, siguiente paso y enlaces; solo dominios permitidos (pt69u)", () => {
  const e = { ts: Date.parse("2026-12-13T18:49:00+01:00"), hora: "18:49", tipo: "encargo", titulo: "Gemelo del Fold 8", quien: "Carlos Silva (Grok Bot)", ref: "", url: "", detalle: "", bitacoraId: "encargo-x", resumen: "Trinity ajusta el exterior", estado: "pendiente", maquina: "Box", siguiente: "Probar SM-F976B", enlaces: [{ etiqueta: "PR #870", url: "https://github.com/a/b/pull/870" }, { etiqueta: "mala", url: "https://evil.example/x" }, { etiqueta: "js", url: "javascript:alert(1)" }], clase: "silicio" };
  const n = { ts: e.ts + 1, hora: "18:50", tipo: "nota", titulo: "Una nota", quien: "Woz", bitacoraId: "nota-1", clase: "silicio", enlaces: [] };
  const h = diarioHtml({ ok: true, fecha: "2026-12-13", hoy: false, entradas: [e, n], horas: Array(24).fill(0), contadores: { total: 2 } }, { hora: "todo" });
  assert.match(h, /data-cal-resumen/); assert.match(h, /Siguiente paso: Probar SM-F976B/); assert.match(h, /cal-est e-pendiente/); assert.match(h, /href="https:\/\/github\.com\/a\/b\/pull\/870"/);
  assert.doesNotMatch(h, /evil\.example|javascript:/); assert.match(h, />Nota</); assert.match(h, />Box</);
});

test("bitácora: documentada, enlazada desde AGENTS.md y CLAUDE.md, y deploy.sh anota cada publicación (pt69u)", () => {
  const leer = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.ok(existsSync(new URL("./docs/calendario-repositorio.md", import.meta.url)));
  const doc = leer("./docs/calendario-repositorio.md");
  for (const t of ["/api/win95/calendario/bitacora", "/api/win95/calendario/contexto", "X-Council-Token", "siguiente", "tools/calendario-bitacora-anotar.mjs", "deploy.sh", "Retomar"]) assert.ok(doc.includes(t), "la doc cita " + t);
  assert.match(leer("./AGENTS.md"), /docs\/calendario-repositorio\.md/); assert.match(leer("./CLAUDE.md"), /docs\/calendario-repositorio\.md/);
  assert.match(leer("./docs/calendario-partes.md"), /calendario-repositorio\.md/);
  const d = leer("./deploy.sh");
  assert.match(d, /calendario-bitacora-anotar\.mjs --desde-release/); assert.match(d, /BIT_PREV_ID/); assert.match(d, /ADMIRA_SIN_BITACORA/);
  assert.ok(d.indexOf("calendario-bitacora-anotar.mjs") > d.indexOf("wrangler pages deploy"), "se anota después de publicar");
  assert.doesNotMatch(leer("./tools/calendario-bitacora-anotar.mjs"), /console\.(log|error)\([^)]*token\b[^)]*\+/i);
});
