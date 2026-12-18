import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDuo, estadoFold } from "./functions/api/win95/monitores.js";
import { posicion, fuentesStock } from "./win95-xpaceos-live.mjs";

const clave = "1795546027731-quqtz1";
const duo = (p) => estadoDuo({ now: 145000, state: { kind: "state", from: "duo", at: 140000,
  state: { source: "tv", on: true, id: "default:" + clave, time: 23, ...p } } });
const fold = (p) => estadoFold({ ok: true, screens: [{ screen: "samsung-galaxy-fold-8-mupi", online: true, age_s: 30,
  playing: { id: clave, elapsed_s: 32, kind: "video", ...p } }] });

test("LIVE del Duo descuenta la antigüedad de la muestra y congela la posición en pausa", () => {
  assert.deepEqual(duo().pieza, { id: clave, segundos: 28, tipo: "video" });
  assert.equal(posicion(duo(), 1.25, 300), 29.25);
  assert.equal(posicion(duo({paused:true}), 11, 300), 23);
  assert.equal(posicion(duo({time:null}), 4, 300), null);
  assert.equal(duo({source:"win95"}).pieza, undefined);
});

test("El reloj del Fold ya incluye la edad del latido y ajusta las repeticiones", () => {
  assert.equal(posicion(fold(), 2.5, 120), 34.5);
  assert.equal(posicion(fold(), 2.5, 10), 4.5);
  assert.equal(fuentesStock(fold({kind:"image"}).pieza)[0][0], "img");
  assert.equal(fold({kind:"web"}).pieza, undefined);
});

test("LIVE solo consume el Stock de Admira. No acepta una URL ni una ruta externa del player", () => {
  for (const id of ["../otra", "https://otro", "una-cosa", "asset:/item", clave+"?t=1"]) {
    assert.equal(duo({id}).pieza, undefined);
    assert.deepEqual(fuentesStock({id, tipo:"video"}), []);
  }
  const sources = fuentesStock(duo().pieza);
  assert.equal(sources[0][1], "https://stock.admira.store/stock/"+clave+"/asset.mp4");
  assert.ok(sources.every(([,url]) => /^https:\/\/(stock|api)\.admira\.store\/stock\//.test(url)));
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  assert.match(ui, /data-xo="live" aria-pressed=/);
});

test("Plano y hoja usan el estado del mismo equipo aunque el previo esté en directo o en modo mural", async () => {
  const {runInNewContext} = await import("node:vm");
  const ui = readFileSync(new URL("./win95-xpaceos-ui.mjs", import.meta.url), "utf8");
  const html = readFileSync(new URL("./windows95/index.html", import.meta.url), "utf8");
  const rect = {dataset:{el:"equipo"},clientHeight:100,clientWidth:130};
  const crear = fila => ({
    dataset:{monitor:"m"}, style:{}, removeAttribute(){},
    closest(selector){return selector === ".xo-fila" ? fila : fila ? null : rect;}
  });
  const hoja = crear({}), plano = crear(null);
  const cuerpo = {querySelector(){return null;},querySelectorAll(q){return q==="[data-monitor]"?[hoja,plano]:[];}};
  const vista = {cuerpo,datos:{},arranques:new Map(),relojEspejo:true};
  const noop = ()=>{};
  const pintar = runInNewContext(ui.slice(ui.indexOf("function mostrarEstado("),ui.indexOf("async function consultar("))+"\nmostrarEstado", {
    vista, D:{EQUIPOS:["m"],canal:()=>"canal"}, entregaFold:noop, foco:noop, identificar:noop,
    estadoVisible:s=>s?.estado, actualizarHoja:noop,pintarPrevios:noop,actualizarMando:noop,
    actualizarMiniaturas:noop, S:{}, resultadoArranque:()=>"esperando", performance
  });
  for (const [senal,estado] of [
    [{estado:"emitiendo"},"emitiendo"], [{estado:"pausa"},"pausa"], [{estado:"conectado"},"conectado"],
    [{estado:"ultimo"},"ultimo"], [{estado:"ultimo",puente:true},"puente"], [{estado:"gemelo"},"gemelo"],
    [{estado:"gemelo",falloTaza:11303},"desconectado"], [null,"desconocido"], [{estado:"desconectado"},"solicitado"]
  ]) {
    vista.datos.canal=senal;
    if(estado==="solicitado") vista.arranques.set("canal",{aceptado:true});
    pintar(cuerpo,{elementos:[{id:"equipo",gemelo:"m"}]});
    assert.equal(hoja.dataset.estado,estado);
    assert.equal(rect.dataset.estado,hoja.dataset.estado);
    assert.equal(plano.dataset.estado,hoja.dataset.estado);
  }
  assert.match(html,/\.xo-tv::before,.*\.xo-etiqueta::before\{[^}]*background:var\(--xo-punto,/);
  assert.match(html,/data-estado=emitiendo.*--xo-punto:#3cff3c/);
  assert.match(html,/data-estado=desconectado.*--xo-punto:#f77/);
  assert.doesNotMatch(html,/\[data-(?:fase|live|senal)=[^\]]+\] \.xo-etiqueta::before/);
});
