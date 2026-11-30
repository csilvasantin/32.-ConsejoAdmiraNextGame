import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  tituloCorto, textoAvisoAuto, snapshotAuto, alternativasAviso, avisoAutoDe, marcarCambioAuto,
  nuevaTanda, cerrarTanda, docVacio, keyDoc, PLAZO_MS,
} from "./win95-contador-lib.mjs";
import { sugerenciasPara, SECCIONES_DEFECTO } from "./win95-sugerencias-lib.mjs";
import { tick } from "./functions/_win95-contador.js";
import { onRequestGet as getCnt } from "./functions/api/win95/contador.js";
import { onRequestPost as postArq } from "./functions/api/win95/arquitecto.js";

// Aviso en la bandeja Win95 cuando el cron elige por ti (30-11-2026).
const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");
const T0 = Date.parse("2026-11-29T12:10:00Z"); // 13:10 Madrid
const T_NEO = T0 + 5 * 60e3 + 30e3; // 13:15:30 Madrid

function kvMem() {
  const m = new Map();
  return { m, get: async (k) => (m.has(k) ? m.get(k) : null), put: async (k, v) => { m.set(k, String(v)); }, delete: async (k) => { m.delete(k); } };
}
async function sesionPersona() {
  const { emitir, COOKIE } = await import("./functions/_puerta.js");
  const firma = "firma-de-prueba-aviso-auto-0123456789abcdef";
  return { firma, cookie: `${COOKIE}=${(await emitir(firma, "persona", "arquitecto")).valor}` };
}
function red({ bandejas = {}, falloBuzon = null } = {}) {
  const enviados = [];
  let n = 9100;
  const f = async (url, o = {}) => {
    const u = String(url);
    if (u.includes("/api/public/inbox")) {
      const p = new URL(u).searchParams.get("persona");
      return new Response(JSON.stringify({ items: bandejas[p] || [] }), { status: 200 });
    }
    if (u.endsWith("/api/bot-inbox") && o.method === "POST") {
      if (falloBuzon === "red") throw new Error("timeout");
      if (falloBuzon === "500") return new Response("{}", { status: 500 });
      const b = JSON.parse(o.body); n += 1; enviados.push({ id: n, ...b });
      return new Response(JSON.stringify({ ok: true, id: n, etiqueta: "#" + n }), { status: 200 });
    }
    return new Response("{}", { status: 404 });
  };
  return { f, enviados };
}
const envBase = (kv, firma) => ({ CHAT_KV: kv, CONSUMOS_KV: kvMem(), ADMIRA_TELEGRAM_PANEL_KEY: "k-test", PUERTA_FIRMA: firma, WIN95_TICK_SECRET: "llave-del-cron-de-prueba-0123456789abcdefXYZ" });

test("formatea «Elegí <título corto> por ti a las HH:MM · cambiar» en hora de Madrid", () => {
  assert.equal(tituloCorto(""), "la misión 1");
  assert.equal(tituloCorto("WinAmp: modo Windowshade"), "WinAmp: modo Windowshade");
  assert.equal(tituloCorto("Media Player: menú Escala funcional"), "Media Player: menú Escala funcional");
  assert.equal(tituloCorto("x".repeat(40)), "x".repeat(40));
  assert.equal(tituloCorto("x".repeat(41)), "x".repeat(39) + "…");
  assert.equal(tituloCorto("  un   título   muy   largo para la bandeja de Windows 95  "), "un título muy largo para la bandeja de…");
  const t = Date.parse("2026-11-29T12:15:30Z"); // 13:15 Madrid
  assert.equal(textoAvisoAuto({ titulo: "WinAmp: modo Windowshade", cuando: t }), "Elegí WinAmp: modo Windowshade por ti a las 13:15 · cambiar");
  assert.equal(textoAvisoAuto({ titulo: "", cuando: t }), "Elegí la misión 1 por ti a las 13:15 · cambiar");
});

test("aviso visible solo si hay autolanzada de hoy, no cambiada y no ocultada", () => {
  const sug = sugerenciasPara("neo-macstudio", { seccion: SECCIONES_DEFECTO.Neo });
  const tanda = nuevaTanda(sug, T0);
  let d = cerrarTanda({ ...docVacio(), actual: tanda }, { modo: "autolanzada", encargo: 9201, ids: [sug.sugerencias[0].id], ahora: T_NEO });
  assert.equal(d.ultimoAuto.titulo, "WinAmp: modo Windowshade");
  assert.equal(d.ultimoAuto.para, "neo-macstudio");
  assert.equal(d.ultimoAuto.cambiada, false);
  const aviso = avisoAutoDe([d], { ahora: T_NEO });
  assert.equal(aviso.visible, true);
  assert.equal(aviso.texto, "Elegí WinAmp: modo Windowshade por ti a las 13:15 · cambiar");
  assert.equal(aviso.hora, "13:15");
  assert.equal(aviso.tanda, tanda.id);
  assert.equal(aviso.encargo, 9201);
  assert.deepEqual(alternativasAviso(aviso).map((s) => s.id), ["prop-winamp-2", "prop-winamp-3"]);

  assert.equal(avisoAutoDe([d], { ahora: T_NEO, ocultos: [tanda.id] }), null, "oculto a mano");
  const cambiado = marcarCambioAuto(d, { tandaId: tanda.id, encargo: 9300, ahora: T_NEO + 60e3 });
  assert.equal(cambiado.ok, true);
  assert.equal(avisoAutoDe([cambiado.doc], { ahora: T_NEO + 60e3 }), null, "ya cambiada");
  assert.equal(marcarCambioAuto(cambiado.doc, { tandaId: tanda.id, encargo: 9301, ahora: T_NEO + 120e3 }).ok, false);

  const ayer = Date.parse("2026-11-28T12:15:30Z");
  const dAyer = cerrarTanda({ ...docVacio(), actual: nuevaTanda(sug, ayer - PLAZO_MS) }, { modo: "autolanzada", encargo: 1, ids: ["prop-winamp-1"], ahora: ayer });
  assert.equal(avisoAutoDe([dAyer], { ahora: T_NEO }), null, "otro día Madrid");
  assert.equal(avisoAutoDe([{ ...docVacio() }], { ahora: T_NEO }), null, "sin autolanzada");
});

test("si hay varias autolanzadas el aviso es la más reciente; una cambiada deja ver la anterior", () => {
  const neo = sugerenciasPara("neo-macstudio", { seccion: SECCIONES_DEFECTO.Neo });
  const tri = sugerenciasPara("trinity-macstudio", { seccion: SECCIONES_DEFECTO.Trinity });
  const dNeo = cerrarTanda({ ...docVacio(), actual: nuevaTanda(neo, T0) }, { modo: "autolanzada", encargo: 1, ids: ["prop-winamp-1"], ahora: T_NEO });
  const tTrinity = T0 + 50 * 60e3 + 30e3; // 14:00:30 Madrid
  const dTri = cerrarTanda({ ...docVacio(), actual: nuevaTanda(tri, T0) }, { modo: "autolanzada", encargo: 2, ids: ["prop-amp-1"], ahora: tTrinity });
  const aviso = avisoAutoDe([dNeo, dTri], { ahora: tTrinity });
  assert.match(aviso.texto, /^Elegí Media Player: menú Escala funcional por ti a las 14:00 · cambiar$/);
  assert.equal(aviso.para, "trinity-macstudio");
  const trasCambio = marcarCambioAuto(dTri, { tandaId: dTri.ultimoAuto.tanda, encargo: 99, ahora: tTrinity + 1000 });
  const siguiente = avisoAutoDe([dNeo, trasCambio.doc], { ahora: tTrinity + 1000 });
  assert.equal(siguiente.para, "neo-macstudio");
  assert.match(siguiente.texto, /WinAmp: modo Windowshade/);
});

test("GET /api/win95/contador expone avisoAuto tras el cron; «cambiar» envía otra misión y no cierra la tanda abierta", async () => {
  const { firma, cookie } = await sesionPersona();
  const kv = kvMem();
  const net = red();
  const env = envBase(kv, firma);
  await tick({ env, f: net.f, ahora: T0 });
  const g0 = await (await getCnt({ request: new Request("https://www.admira.live/api/win95/contador", { headers: { cookie } }), env, fetchImpl: net.f, ahora: T0 })).json();
  assert.equal(g0.ok, true);
  assert.equal(g0.avisoAuto, null);

  await tick({ env, f: net.f, ahora: T_NEO });
  assert.equal(net.enviados.length, 1);
  assert.equal(net.enviados[0].target_persona, "Neo");
  const g1 = await (await getCnt({ request: new Request("https://www.admira.live/api/win95/contador", { headers: { cookie } }), env, fetchImpl: net.f, ahora: T_NEO })).json();
  assert.ok(g1.avisoAuto && g1.avisoAuto.visible);
  assert.equal(g1.avisoAuto.texto, "Elegí WinAmp: modo Windowshade por ti a las 13:15 · cambiar");
  assert.equal(g1.avisoAuto.para, "neo-macstudio");
  assert.equal(g1.avisoAuto.hora, "13:15");
  const alts = alternativasAviso(g1.avisoAuto);
  assert.equal(alts[0].id, "prop-winamp-2");

  const docAntes = JSON.parse(kv.m.get(keyDoc("Neo")));
  const tandaAbierta = docAntes.actual.id;
  assert.equal(docAntes.actual.estado, "abierta");
  assert.equal(docAntes.ultimoAuto.cambiada, false);
  assert.notEqual(tandaAbierta, docAntes.ultimoAuto.tanda, "la tanda abierta ya es la siguiente hora");

  const cuerpo = {
    para: "neo-macstudio",
    accion: alts[0].accion,
    msg_id: "t-aviso-cambio-1",
    sugerencias: [{ id: alts[0].id, tipo: alts[0].tipo, ref: alts[0].ref }],
    cambiar: g1.avisoAuto.tanda,
  };
  const r = await postArq({
    request: new Request("https://www.admira.live/api/win95/arquitecto", {
      method: "POST",
      headers: { cookie, Origin: "https://www.admira.live", "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    }),
    env, fetchImpl: net.f,
  });
  const j = await r.json();
  assert.equal(r.status, 201);
  assert.equal(j.tanda.estado, "cambiada");
  assert.match(j.tanda.aviso, /Has cambiado la misión/);
  assert.equal(net.enviados.length, 2, "la misión alternativa se envía de verdad");
  assert.match(net.enviados[1].text, /arrastrar canciones/);

  const docDesp = JSON.parse(kv.m.get(keyDoc("Neo")));
  assert.equal(docDesp.actual.id, tandaAbierta, "la tanda de esta hora sigue abierta");
  assert.equal(docDesp.actual.estado, "abierta");
  assert.equal(docDesp.ultimoAuto.cambiada, true);
  assert.equal(docDesp.ultimoAuto.encargoCambio, j.encargo);

  const g2 = await (await getCnt({ request: new Request("https://www.admira.live/api/win95/contador", { headers: { cookie } }), env, fetchImpl: net.f, ahora: T_NEO + 60e3 })).json();
  assert.equal(g2.avisoAuto, null, "el aviso se oculta tras cambiar");
});

test("Bandeja: el aviso vive en la bandeja, «cambiar» abre el selector y envía con cambiar=<tanda>", () => {
  assert.match(html, /id="trayAviso"/);
  assert.match(html, /id="trayCnt"/);
  assert.match(html, /b.id='trayAvisoCam'/);
  assert.match(html, /function cntAvisoPintar\(\)\{/);
  assert.match(html, /function cntAvisoCambiar\(\)\{/);
  assert.match(html, /cntAvisoArrancar\(\)/);
  assert.match(html, /cuerpo\.cambiar=CNT\.cambio\.tanda/);
  assert.match(html, /CNT\.cambio=\{tanda:a\.tanda,para:a\.para/);
  assert.match(html, /alternativasAviso\(a\)/);
  assert.match(html, /Elige otra y pulsa Enviar; la tanda de esta hora sigue abierta/);
  assert.match(html, /AVISO_AUTO_KEY='admira-win95-aviso-auto-ocultos'/);
});
