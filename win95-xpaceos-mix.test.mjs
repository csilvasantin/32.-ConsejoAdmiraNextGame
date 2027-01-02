import test from "node:test";
import assert from "node:assert/strict";
import * as D from "./win95-xpaceos-lib.mjs";
import * as EM from "./win95-xpaceos-emision-lib.mjs";
import * as M from "./win95-xpaceos-mix.mjs";
import { listaXpacios, elegirActivo } from "./win95-xpacio-lib.mjs";
import { destinosArrastre } from "./win95-xpaceos-arrastrar.mjs";
import { estadoMix } from "./win95-xpaceos-mix-ui.mjs";
import * as P from "./functions/api/win95/xpaceos-emision.js";
import * as X from "./functions/api/win95/xpaceos-emision-mix.js";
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
    else if ((m = /^goto-(\d+)$/.exec(o.cmd))) Object.assign(p, { num: [1033, 2203, 2859][+m[1]], bucle: false, idx: +m[1] });
    else if (o.cmd === "pause" || o.cmd === "resume") p.pausa = o.cmd === "pause";
    else if (o.cmd.startsWith("tag-")) Object.assign(p, { tag: o.cmd.slice(4), bucle: false });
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
        sinc: { ...(p.bucle ? { bucle: { num: p.num, id: z.id } } : {}), ...(p.playat ? { playat: p.playat } : {}) }, playback: { state: p.pausa ? "paused" : "playing" }, playlist: { name: p.tag ? "#" + p.tag : "Zona 0 · Previa", requestedTag: p.tag || "", total: 3, ready: 3, index: p.idx ?? 0 } }, device: { display: { width: 3840, height: 1080 } } });
    }
    if (u.pathname === "/control/playlist/") return J({ ok: true, ts: t, items: [1033, 2203, 2859].map((n) => ({ id: "default:" + piezas[n].id, title: piezas[n].title, type: "video", dur: 95 })) });
    if (u.pathname === "/stock/index.json") return J({ items: [["música", "good", "16:9"], ["music", "callaofnac"], ["starbucks", "starbucks-bcn"], ["alsea", "musica"]].map((tags, i) => ({ id: "s" + i, type: "video", url: "https://stock.admira.store/x", tags })) });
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
  P._olvidarEmision(); _olvidarDispositivos();
  const kv = new Map([[KEY_DISPOSITIVOS, JSON.stringify({ "03": { h: "a".repeat(64), gen: 1 } })]]);
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  const tv = falsoAdmiraTv();
  const reloj = { t: Date.now() }; tv.ahora = () => reloj.t;
  const c = await cookie("persona", "arquitecto");
  const get = (ck = c) => P.onRequestGet({ request: new Request(URLB, { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: tv.fetch, ahora: reloj.t });
  const post = (b, ck = c, origin = "https://www.admira.live") => P.onRequestPost({ request: new Request(URLB, { method: "POST", headers: { ...(ck ? { Cookie: ck } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl: tv.fetch, ahora: reloj.t });
  const tags = (ck = c) => P.onRequestGet({ request: new Request(URLB + "?hashtags=1&skin=next", { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: tv.fetch, ahora: reloj.t });
  return { tv, reloj, get, post, kv, tags };
}

async function mix() {
  P.servicioMix._olvidarEmision();
  const e = await entorno();
  const { tv, kv, reloj } = e;
  tv.poner("macbookpronegro14", 2859);
  tv.poner("galaxy-z-fold5", 2203);
  tv.poner("fold-carlos-pruebas", 1033);
  const original = tv.fetch;
  tv.acusesCanales = [];
  const f = async (url, init) => {
    const u = new URL(String(url));
    if (u.pathname === "/locations/cmd/ack") {
      const o = tv.enviadas.find((x) => x.action === u.searchParams.get("action"));
      tv.acusesCanales.push(u.searchParams.get("id"));
      if (o && o.screen !== u.searchParams.get("id")) return Response.json({ ok: true, seen: false });
    }
    return original(url, init);
  };
  const env = { PUERTA_FIRMA: FIRMA, CHAT_KV: { get: async (k) => kv.get(k) ?? null, put: async (k, v) => { kv.set(k, v); } } };
  const c = await cookie("persona", "arquitecto");
  const base = "https://www.admira.live/api/win95/xpaceos-emision-mix";
  const get = (ck = c, q = "") => X.onRequestGet({ request: new Request(base + q, { headers: ck ? { Cookie: ck } : {} }), env, fetchImpl: f, ahora: reloj.t });
  const post = (b, ck = c, origin = "https://www.admira.live") => {
    reloj.t += 1000;
    return X.onRequestPost({ request: new Request(base, { method: "POST", headers: { ...(ck ? { Cookie: ck } : {}), Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(b) }), env, fetchImpl: f, ahora: reloj.t });
  };
  return { ...e, getMix: get, postMix: post };
}

test("Mix aparece en el selector sin sacar dispositivos de otros Xpace", () => {
  const l = listaXpacios({ ancho: 1280, alto: 720 }, [{ id: "mix", nombre: "Otro", elementos: [{ tipo: "pantalla", nombre: "Otro" }] }]);
  assert.deepEqual(l.map((x) => x.id), ["planeta", "foldphones", "mix", "navegador", "custom"]);
  assert.equal(elegirActivo(l, "mix").nombre, "Mix");
  assert.ok(l.find((x) => x.id === "foldphones").elementos.some((e) => e.gemelo === "samsung-fold"));
  assert.equal(l.find((x) => x.id === "planeta").elementos.length, 5);
  const d = D.disposicionInicial("mix");
  assert.deepEqual(d.elementos.map((e) => e.id), ["mix-mbp14", "mix-fold5", "mix-fold8"]);
  const [mac, f5, f8] = d.elementos;
  assert.ok(f5.x + f5.ancho < mac.x && mac.x + mac.ancho < f8.x);
  assert.equal(mac.principal, true);
  assert.equal(mac.resolucion, null);
  assert.equal(D.quitar(d, mac.id), d);
});

test("Mix conserva su disposición y recupera los dispositivos fijos", () => {
  const m = new Map(), st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const d = D.disposicionInicial("mix");
  d.elementos[1] = { ...d.elementos[1], x: 20, y: 30, nombre: "Mi Fold" };
  d.elementos.pop();
  D.guardarDisposicion(st, d);
  const r = D.leerDisposicion(st, "mix");
  assert.equal(r.elementos.length, 3);
  assert.equal(r.elementos[1].nombre, "Mi Fold");
  assert.equal(r.elementos[1].x, 20);
  assert.equal(m.size, 1);
});

test("el contexto de Mix solo redirige las órdenes de emisión", async () => {
  const urls = [];
  const c = M.contextoMix({ activo: { id: "mix" }, fetch: async (u) => { urls.push(u); } });
  await c.fetch("/api/win95/xpaceos-emision");
  await c.fetch("/api/win95/xpaceos-emision?arrastrar=1");
  await c.fetch("/api/win95/equipos");
  assert.deepEqual(urls, ["/api/win95/xpaceos-emision-mix", "/api/win95/xpaceos-emision-mix?arrastrar=1", "/api/win95/equipos"]);
  const p = { activo: { id: "planeta" } };
  assert.equal(M.contextoMix(p), p);
});

test("Mix exige sesión y muestra telemetría real sin direcciones ni secretos", async () => {
  const e = await mix();
  assert.equal((await e.getMix(null)).status, 401);
  assert.equal((await e.postMix({ accion: "arrastrar" }, null)).status, 401);
  assert.equal((await e.postMix({ accion: "estado" }, undefined, "https://malo.example")).status, 403);
  const r = await e.getMix();
  assert.equal(r.status, 200);
  const txt = await r.text(), d = JSON.parse(txt);
  assert.deepEqual(Object.keys(d.players), ["mix-mbp14", "mix-fold5", "mix-fold8"]);
  assert.ok(Object.values(d.players).every((p) => p.vivo));
  assert.equal(d.players["mix-fold8"].titulo, "Beat It");
  assert.ok(!txt.includes("10.1.2.3") && !txt.includes("p-secreto"));
  assert.equal(estadoMix({ id: "mix-mbp14" }, { equiposCargados: true, equipos: { mbp14: { estado: "en-linea" } } }).texto, "En línea");
  assert.equal(estadoMix({ id: "mix-fold5" }, { equiposCargados: true, emision: { sinPermiso: true } }).texto, "Requiere sesión");
});

test("arrastrar contenido a cada pantalla de Mix envía a su player y confirma el alias del Fold 8", async () => {
  const e = await mix();
  const original = e.tv.fetch;
  e.tv.fetch = original;
  const esperado = { "mix-mbp14": "macbookpronegro14", "mix-fold5": "galaxy-z-fold5", "mix-fold8": "fold-carlos-pruebas" };
  for (const [pantalla, canal] of Object.entries(esperado)) {
    assert.deepEqual(destinosArrastre(pantalla, null, []), [pantalla]);
    const r = await e.postMix({ accion: "arrastrar", pantalla, pieza: "1795536004413-q5erbp" });
    const d = await r.json();
    assert.equal(r.status, 200, JSON.stringify(d));
    assert.equal(e.tv.enviadas.at(-1).screen, canal);
    assert.match(e.tv.enviadas.at(-1).cmd, /^muralat-drop-2203-/);
    const o = e.tv.enviadas.at(-1);
    e.tv.acuses[o.action].status = "executed";
    const a = await (await e.postMix({ accion: "arrastrar-acuses", recibo: d.arrastre.recibo })).json();
    assert.equal(a.acuses[pantalla].entregado, true, JSON.stringify(a));
  }
  assert.equal(e.tv.enviadas.length, 3);
  const cruzado = await e.postMix({ accion: "arrastrar", pantalla: "planeta-admiranext01", pieza: "1795536004413-q5erbp" });
  assert.equal(cruzado.status, 400);
  const inverso = await e.post({ accion: "arrastrar", pantalla: "mix-mbp14", pieza: "1795536004413-q5erbp" });
  assert.equal(inverso.status, 400);
  assert.equal(e.tv.enviadas.length, 3);
});

for (const modo of ["clonado", "extendido"]) {
  test("Mix: " + modo + " agrupa sus pantallas sin modificar Planeta y Normal restaura", async () => {
    const e = await mix();
    const todas = Object.keys(M.CANALES_MIX);
    const r = await e.postMix({ modo, referencia: "mix-mbp14", pantallas: [...todas, "planeta-admiranext01"] });
    const d = await r.json();
    assert.equal(r.status, 200, JSON.stringify(d));
    assert.deepEqual(e.tv.enviadas.map((o) => o.screen).sort(), ["fold-carlos-pruebas", "galaxy-z-fold5", "macbookpronegro14"]);
    assert.ok(e.kv.has("win95:xpaceos-emision:mix"));
    assert.ok(!e.kv.has("win95:xpaceos-emision:planeta"));
    const p = await (await e.post({ accion: "estado", copia: d.copia })).json();
    assert.equal(p.orden, null);
    const g = await (await e.getMix(undefined, "?arrastrar=1")).json();
    assert.equal(g.grupo.modo, modo);
    assert.deepEqual(destinosArrastre("mix-fold5", g.grupo, []), todas);
    const pg = await (await e.get()).json();
    assert.equal(pg.orden, null);
    e.reloj.t += 5000;
    const n = await (await e.postMix({ modo: "normal" })).json();
    assert.equal(n.orden.modo, "normal");
  });
}
