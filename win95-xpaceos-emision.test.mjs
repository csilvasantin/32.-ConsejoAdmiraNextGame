import test from "node:test";
import assert from "node:assert/strict";
import * as D from "./win95-xpaceos-lib.mjs";
import * as EM from "./win95-xpaceos-emision-lib.mjs";
import { crearEmision, enviarEmision, consultarEmision, pararEmision } from "./win95-xpaceos-emision.mjs";
import { onRequestGet, onRequestPost, _olvidarEmision } from "./functions/api/win95/xpaceos-emision.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { _olvidarDispositivos, KEY_DISPOSITIVOS } from "./functions/_dispositivos.js";

function falsoAdmiraTv() {
  const piezas = { 2859: { id: "1797949729708-hsgdu2", title: "Elon Musk", tags: ["par-1795535727744-vaxe3f"] }, 2203: { id: "1795536004413-q5erbp", title: "Honda The Cog", tags: [] }, 1033: { id: "1789552590273-md8zll", title: "Beat It", tags: [] } };
  const st = { players: {}, enviadas: [], acuses: {}, auto: true, rechaza: {}, reloj: true, n: 0, ahora: () => Date.now() };
  const poner = (s, num, bucle = true) => { st.players[s] = { num, bucle, playat: null }; };
  poner("admiranext01-a", 2859); for (const s of ["admiranext01-b", "admiranext02-a", "admiranext04-a", "admiranext05-a"]) poner(s, 2203);
  st.poner = poner;
  st.aplicar = (o) => {
    const p = st.players[o.screen]; if (!p) return;
    let m;
    if (st.rechaza[o.cmd.split("-")[0]]) { st.acuses[o.action].status = "failed"; return; }
    if ((m = /^(?:playat|muralat)-(\d+)-(\d+)/.exec(o.cmd))) Object.assign(p, { num: +m[1], bucle: true, playat: { num: +m[1], at: +m[2], result: "started" } });
    else if ((m = /^loop(\d+)$/.exec(o.cmd))) Object.assign(p, { num: +m[1], bucle: true });
    else if (o.cmd === "generico") Object.assign(p, { num: 1033, bucle: false });
    st.acuses[o.action].status = "executed";
  };
  const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  st.fetch = async (url, init = {}) => {
    const u = new URL(String(url)); const t = st.ahora();
    if (u.pathname === "/signage/screens") return J({ screens: Object.keys(st.players).map((screen) => ({ screen, last_seen: t })) });
    if (u.pathname === "/signage/now") {
      const screen = u.searchParams.get("screen"), p = st.players[screen];
      if (!p) return J({ ok: true, screen, item: null, lastSeen: null });
      const z = piezas[p.num];
      return J({ ok: true, screen, ip: "10.1.2.3", producer: "p-secreto", lastSeen: t, item: { id: z.id, title: z.title, type: "video", url: "https://stock.admira.store/stock/" + z.id + "/asset.mp4", ts: t,
        sinc: { ...(p.bucle ? { bucle: { num: p.num, id: z.id } } : {}), ...(p.playat ? { playat: p.playat } : {}) }, playlist: { name: "Zona 0 · Previa", total: 5, ready: 5 } }, device: { display: { width: 3840, height: 1080 } } });
    }
    if (u.pathname === "/sync/clock") return st.reloj ? J({ ok: true, protocol: "admira-clock-v1", serverSentAt: t }) : J({}, 500);
    if (u.pathname === "/locations/cmd") {
      const b = JSON.parse(init.body); const action = "accion-" + (++st.n);
      const o = { ...b, action }; st.enviadas.push(o); st.acuses[action] = { cmd: b.cmd, status: "" };
      if (st.auto) st.aplicar(o);
      return J({ ok: true, cid: st.n, action });
    }
    if (u.pathname === "/locations/cmd/ack") { const a = st.acuses[u.searchParams.get("action")]; return J(a && a.status ? { ok: true, seen: true, ack: a } : { ok: true, seen: false, ack: null }); }
    const m = /^\/stock\/([^/]+)\/meta\.json$/.exec(u.pathname);
    if (m) { const k = Object.keys(piezas).find((k) => piezas[k].id === m[1]); return k ? J({ ...piezas[k], num: +k, type: "video" }) : J({}, 404); }
    return J({}, 404);
  };
  return st;
}

const FIRMA = "firma-de-prueba-xpaceos-emision-0123456789abcdef";
const URLB = "https://www.admira.live/api/win95/xpaceos-emision";
const id = (s) => "planeta-admiranext" + s;
const cookie = async (t, s) => COOKIE + "=" + (await emitir(FIRMA, t, s)).valor;
async function entorno() {
  _olvidarEmision(); _olvidarDispositivos();
  const kv = new Map([[KEY_DISPOSITIVOS, JSON.stringify({ "03": { h: "a".repeat(64), gen: 1 } })]]);
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  const tv = falsoAdmiraTv();
  const reloj = { t: Date.now() }; tv.ahora = () => reloj.t;
  const c = await cookie("persona", "arquitecto");
  const get = (ck = c) => onRequestGet({ request: new Request(URLB, { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: tv.fetch, ahora: reloj.t });
  const post = (b, ck = c, origin = "https://www.admira.live") => onRequestPost({ request: new Request(URLB, { method: "POST", headers: { ...(ck ? { Cookie: ck } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl: tv.fetch, ahora: reloj.t });
  return { tv, reloj, get, post, kv };
}
const todas = Object.keys(EM.CANALES_PLANETA);

test("referencia: primera seleccionada o la principal; los monitores izquierdos no tienen canal", () => {
  const d = D.disposicionPlaneta();
  assert.equal(EM.referenciaEmision(d, []), d.elementos.find((e) => e.principal).id);
  assert.equal(EM.referenciaEmision(d, [id("05"), id("01")]), id("05"));
  assert.equal(EM.canalPlayer(id("04-a")), null);
  assert.equal(EM.canalPlayer(id("04-b")), "admiranext04-a");
  assert.deepEqual(EM.participantesEmision(d, [id("05"), id("02-a"), id("01")]), [id("01"), id("05")]);
});

test("acceso: sin sesión 401, otro origen 403, kiosco 403; el AdmiraNeXT03 vigente puede", async () => {
  const { get, post, tv } = await entorno();
  assert.equal((await get(null)).status, 401);
  assert.equal((await post({ modo: "clonado" }, null)).status, 401);
  assert.equal((await post({ modo: "clonado" }, undefined, "https://malo.example")).status, 403);
  assert.equal((await get(await cookie("kiosco", "k"))).status, 403);
  const r = await get(await cookie("dispositivo", "pc-03.1"));
  assert.equal(r.status, 200);
  const cuerpo = await r.text();
  assert.ok(!cuerpo.includes("10.1.2.3") && !cuerpo.includes("p-secreto"));
  assert.equal(tv.enviadas.length, 0);
});

test("Clonado envía la pieza de la referencia con arranque común y solo confirma con prueba del player; Normal restaura", async () => {
  const { get, post, tv, reloj } = await entorno();
  tv.poner("admiranext04-a", 1033, false);
  tv.auto = false;
  let d = await (await post({ modo: "clonado", referencia: id("01"), pantallas: [...todas, id("02-a"), "otra"] })).json();
  assert.equal(tv.enviadas.length, 5);
  assert.ok(tv.enviadas.every((o) => o.cmd === "playat-2859-" + (reloj.t + EM.ADELANTO_MS)));
  assert.equal(d.orden.pantallas[id("05")].estado, "enviado");
  assert.equal(d.orden.pantallas[id("03")].estado, "sin-player");
  assert.equal(EM.resumenEmision(d.orden).tono, "curso");
  tv.enviadas.forEach(tv.aplicar); reloj.t += 10000;
  d = await (await get()).json();
  assert.equal(d.orden.pantallas[id("05")].estado, "aplicado");
  assert.equal(EM.resumenEmision(d.orden).tono, "ok");
  assert.match(EM.filaEmision(d.orden, id("05")).modoContenido, /Clonado · ✓/);
  // Repetir Clonado no pisa el contenido original guardado.
  tv.auto = true; tv.enviadas.length = 0;
  await post({ modo: "clonado", referencia: id("02-b"), pantallas: todas });
  tv.enviadas.length = 0;
  await post({ modo: "normal" });
  d = await (await get()).json();
  const cmds = Object.fromEntries(tv.enviadas.map((o) => [o.screen, o.cmd]));
  assert.equal(cmds["admiranext05-a"], "loop2203");
  assert.equal(cmds["admiranext01-a"], "loop2859");
  assert.equal(cmds["admiranext04-a"], "generico");
  assert.ok(Object.values(d.orden.pantallas).every((p) => p.estado === "aplicado"));
  assert.equal((await (await post({ modo: "normal" })).json()).sinCambios, true);
});

test("fallos con motivo: referencia sin player, silencio del player y respaldo loop", async () => {
  const { get, post, tv, reloj } = await entorno();
  let r = await post({ modo: "clonado", referencia: id("03"), pantallas: todas });
  assert.equal(r.status, 409); assert.match((await r.json()).motivo, /AdmiraNeXT03/);
  assert.equal((await post({ modo: "clonado", referencia: id("02-a"), pantallas: todas })).status, 409);
  tv.auto = false;
  await post({ modo: "clonado", referencia: id("01"), pantallas: todas });
  reloj.t += EM.ESPERA_MS + EM.ADELANTO_MS + 1000;
  let d = await (await get()).json();
  assert.equal(d.orden.pantallas[id("05")].estado, "fallo");
  assert.match(d.orden.pantallas[id("05")].motivo, /no respondió/);
  tv.auto = true; tv.rechaza.playat = true;
  d = await (await post({ modo: "clonado", referencia: id("01"), pantallas: todas })).json();
  assert.equal(d.orden.pantallas[id("05")].reintentable, true);
  await post({ accion: "respaldo", id: d.orden.id });
  d = await (await get()).json();
  assert.equal(tv.enviadas.at(-1).cmd, "loop2859");
  assert.equal(d.orden.pantallas[id("05")].estado, "aplicado");
});

test("Extendido manda columnas muralat en orden y la copia firmada cubre un KV atrasado", async () => {
  const { post, tv, kv } = await entorno();
  const d = await (await post({ modo: "extendido", referencia: id("01"), pantallas: [id("01"), id("05")] })).json();
  assert.match(tv.enviadas.find((o) => o.screen === "admiranext05-a").cmd, /^muralat-2859-\d{13}-1-2$/);
  assert.match(EM.filaEmision(d.orden, id("05")).modoContenido, /Extendido 2\/2/);
  kv.delete("win95:xpaceos-emision:planeta"); _olvidarEmision();
  const falsa = { ...d.copia, cuerpo: d.copia.cuerpo.replace("2203", "1033") };
  assert.equal((await (await post({ modo: "normal", copia: falsa })).json()).sinCambios, true);
  tv.enviadas.length = 0;
  await post({ modo: "normal", copia: d.copia });
  assert.equal(tv.enviadas.find((o) => o.screen === "admiranext05-a").cmd, "loop2203");
});

test("el cliente no envía al consultar y muestra el motivo del fallo", async () => {
  const em = crearEmision(); const vistos = [];
  const f = async (u, init) => { vistos.push(init.method || "GET"); return init.method ? new Response(JSON.stringify({ ok: false, motivo: "motivo real" }), { status: 409 }) : new Response(JSON.stringify({ ok: true, players: {}, orden: null })); };
  await consultarEmision(em, f);
  assert.deepEqual(vistos, ["GET"]);
  assert.equal(await enviarEmision(em, f, { modo: "clonado" }), false);
  assert.equal(em.error, "motivo real");
  pararEmision(em);
});

test("telemetría lenta: tras el acuse se espera más y la telemetría vieja no confirma ni pisa el original", async () => {
  const { get, post, tv, reloj } = await entorno();
  tv.auto = false;
  await post({ modo: "clonado", referencia: id("01"), pantallas: todas });
  for (const a of Object.values(tv.acuses)) a.status = "executed";
  reloj.t += 70000;
  let d = await (await get()).json();
  assert.equal(d.orden.pantallas[id("05")].estado, "enviado");
  tv.auto = true;
  await post({ modo: "normal" });
  d = await (await get()).json();
  assert.equal(d.orden.pantallas[id("05")].estado, "enviado");
  reloj.t += EM.FRESCA_MS + 1000;
  d = await (await get()).json();
  assert.equal(d.orden.pantallas[id("05")].estado, "aplicado");
  // La telemetría aún enseña el clon: el original sigue siendo el de antes.
  tv.poner("admiranext05-a", 2859);
  await post({ modo: "clonado", referencia: id("01"), pantallas: todas });
  tv.enviadas.length = 0;
  await post({ modo: "normal" });
  assert.equal(tv.enviadas.find((o) => o.screen === "admiranext05-a").cmd, "loop2203");
});

test("sin selección, la referencia es la principal si emite y, si no, otra que emita", () => {
  const d = D.disposicionPlaneta(), pr = d.elementos.find((e) => e.principal).id;
  const vivo = { vivo: true, titulo: "x" };
  assert.equal(EM.referenciaEmision(d, [], { [pr]: vivo, [id("05")]: vivo }), pr);
  assert.equal(EM.referenciaEmision(d, [], { [id("05")]: vivo }), id("05"));
  assert.equal(EM.referenciaEmision(d, [id("01")], { [id("05")]: vivo }), id("01"));
});
