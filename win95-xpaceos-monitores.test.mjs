import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { estadoDuo, estadoFold, onRequestGet } from "./functions/api/win95/monitores.js";
import * as D from "./win95-xpaceos-lib.mjs";

const duo = { now: 1797189778927, state: { kind: "state", from: "duo", at: 1797189778358, client: "privado",
  state: { source: "tv", on: true, stopped: false, paused: false, muted: true, time: 19, title: "BEST SONGS OF 1993" } } };
const fold = { ok: true, screens: [
  { screen: "samsung-fold", online: false, playing: null },
  { screen: "samsung-galaxy-fold-8-mupi", online: true, age_s: 6, playing: { title: "Me at the zoo", url: "privado" } },
] };
const cat = D.normalizarCatalogo(JSON.parse(readFileSync(new URL("./windows95/xpaceos-gemelos-copia.json", import.meta.url))));
const estados = { "iphone-duo-fisico": estadoDuo(duo), "samsung-fold": estadoFold(fold), "galaxy-z-fold5": estadoFold(fold,"galaxy-z-fold5") };
test("Cada Samsung conserva su señal y solo se reutiliza el previo de la misma pieza",()=>{
  const modelo5 = {...fold.screens[1],screen:"fold-carlos-pruebas"};
  const ambos = {ok:true,screens:[modelo5,...fold.screens]};
  assert.equal(estadoFold(ambos,"galaxy-z-fold5").pantalla,modelo5.screen);
  assert.equal(estadoFold({ok:true,screens:[modelo5]}).estado,"desconectado");
  assert.equal(estados["galaxy-z-fold5"].estado,"desconectado");
  const pieza = "1797366321107-71zuvh";
  const senal = {ok:true,screens:[{...fold.screens[1],online:false,age_s:200,playing:{id:pieza,kind:"video"}}]};
  const f = {screen:fold.screens[1].screen,online:true,age_seconds:5,showing_id:pieza};
  assert.equal(estadoFold(senal,"samsung-fold",{screens:[f]}).pieza.id,pieza);
  assert.equal(estadoFold(senal,"samsung-fold",{screens:[{...f,showing_id:"otra"}]}).pieza,undefined);
  assert.equal(estadoFold(senal,"galaxy-z-fold5",{screens:[f]}).estado,"desconectado");
});

test("El Duo físico emite aunque esté silenciado. Ignora gemelos, Win95 y señales antiguas", () => {
  assert.equal(estadoDuo(duo).estado, "emitiendo");
  assert.equal(estadoDuo({ ...duo, now: duo.now + 50000 }).estado, "desconectado");
  assert.equal(estadoDuo({ ...duo, state: { ...duo.state, from: "twin" } }).estado, "desconectado");
  const cambiar = (c) => estadoDuo({ ...duo, state: { ...duo.state, state: { ...duo.state.state, ...c } } }).estado;
  assert.equal(cambiar({ source: "win95" }), "desconectado");
  assert.equal(cambiar({ paused: true }), "pausa");
  assert.equal(cambiar({ stopped: true }), "desconectado");
  assert.equal(estadoDuo(null).estado, "desconocido");
});

test("El Fold tiene una sola ficha para el player nativo y el web, con prioridad para el nativo", () => {
  const web = { screen: "samsung-fold", online: true, age_s: 10, playing: { title: "Web" } };
  const fisico = fold.screens[1];
  assert.equal(estadoFold({ ok: true, screens: [web, fisico] }).pantalla, "samsung-galaxy-fold-8-mupi");
  assert.equal(estadoFold({ ok: true, screens: [web, { ...fisico, age_s: 171 }] }).pantalla, "samsung-fold");
  assert.equal(estadoFold({ ok: true, screens: [{ ...fisico, age_s: null }] }).estado, "desconectado");
  assert.equal(estadoFold(null).estado, "desconocido");
});

test("Se añaden al navegador sin duplicar, respetan posición, giro, principal, panel y bajas", () => {
  const inicial = D.disposicionInicial("navegador", { ancho: 1440, alto: 1159 });
  const aplicar = (d, datos = estados, ocultos) => D.incorporarMonitores(d, cat.gemelos, datos, ocultos);
  const base = aplicar(inicial);
  assert.deepEqual(base.elementos.map(e => e.gemelo), [null, "iphone-duo-fisico", "samsung-fold"]);
  const f = base.elementos[2].id;
  const movida = D.mover(base, f, -2600, 0, 0);
  assert.equal(movida.ok, true);
  const editada = D.girar(D.marcarPrincipal(D.cambiarFold(movida, f, "cerrado", cat.gemelos.find(g => g.id === "samsung-fold")), f), f);
  assert.equal(aplicar(editada), editada);
  assert.equal(aplicar(editada, {}), editada);
  const sin = D.quitar(editada, f);
  assert.equal(aplicar(sin, estados, ["samsung-fold"]), sin);
  assert.equal(aplicar(sin).elementos.length, 3);
  assert.equal(aplicar({ ...inicial, xpace: "tienda" }).elementos.length, 1);
  assert.equal(aplicar(inicial, { "samsung-fold": estadoFold(null) }), inicial);
});

test("La API solo da datos mínimos con sesión y aísla los fallos por player", async () => {
  const env = { PUERTA_FIRMA: crypto.randomUUID() };
  const url = "https://www.admira.live/api/win95/monitores";
  let llamadas = 0;
  const fetchImpl = async (u, o) => {
    llamadas++;
    assert.equal(o.redirect, "manual", "compatible con workerd sin fetch_redirect_error");
    assert.equal(o.credentials, "omit");
    assert.equal(new Headers(o.headers).get("cookie"), null);
    return Response.json(u.includes("twin-sync") ? duo : fold);
  };
  assert.equal((await onRequestGet({ env, fetchImpl, request: new Request(url) })).status, 401);
  assert.equal(llamadas, 0);
  const { valor } = await emitir(env.PUERTA_FIRMA, "agente", "Prueba");
  const request = new Request(url, { headers: { Cookie: COOKIE + "=" + valor } });
  const r = await onRequestGet({ env, request, fetchImpl });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const json = await r.json();
  assert.equal(llamadas, 3);
  assert.deepEqual(json.monitores, estados);
  assert.doesNotMatch(JSON.stringify(json), /privado/);
  const parcial = await onRequestGet({ env, request, fetchImpl: async (u) => {
    if (u.includes("twin-sync")) throw Error("offline");
    return Response.json(fold);
  } });
  const m = (await parcial.json()).monitores;
  assert.equal(m["samsung-fold"].estado, "emitiendo");
  assert.equal(m["iphone-duo-fisico"].estado, "desconocido");
});
