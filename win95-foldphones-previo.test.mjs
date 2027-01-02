import test from "node:test";
import assert from "node:assert/strict";
import { FP_DISPOSITIVOS } from "./win95-foldphones-lib.mjs";
import { esFoldPhones, urlCapturaFoldPhones, urlListaFoldPhones, idStock, fuentesPieza, pintarPrevioFoldPhones } from "./win95-foldphones-previo.mjs";

test("FoldPhones: las direcciones del previo son de solo lectura y no abren el player real", () => {
  const [duo, fold] = FP_DISPOSITIVOS;
  assert.equal(esFoldPhones({ activo: { id: "foldphones" } }), true);
  assert.equal(esFoldPhones({ activo: { id: "planeta" } }), false);
  assert.equal(urlCapturaFoldPhones(duo), "/api/win95/foldphones?captura=iphone-duo-fisico&player=1");
  assert.equal(urlCapturaFoldPhones(fold), "/api/win95/foldphones?captura=samsung-fold&player=1");
  assert.equal(urlListaFoldPhones(duo), "/api/win95/foldphones?contenido=iphone-duo-fisico");
  assert.equal(urlListaFoldPhones(fold), "/api/win95/foldphones?contenido=samsung-fold");
  for (const p of FP_DISPOSITIVOS) {
    assert.doesNotMatch(urlCapturaFoldPhones(p), /admira\.tv\/(canal|fold)/);
  }
});

test("FoldPhones: solo se aceptan piezas de Stock y el vídeo va en silencio", () => {
  assert.equal(idStock("stock-1797366295904-yrmie8"), "1797366295904-yrmie8");
  assert.equal(idStock("../secreto"), "");
  const video = fuentesPieza({ id: "1797366295904-yrmie8", tipo: "video" });
  assert.equal(video[0][0], "video");
  assert.match(video[0][1], /^https:\/\/stock\.admira\.store\/stock\/1797366295904-yrmie8\//);
  const imagen = fuentesPieza({ id: "1797366295904-yrmie8", tipo: "image" });
  assert.equal(imagen[0][0], "img");
});

function nodo(tag = "div") {
  const n = {
    tagName: tag.toUpperCase(), nodeType: 1, children: [], dataset: {}, className: "", attrs: {}, style: {},
    parentNode: null, hidden: false, complete: true, naturalWidth: 10, readyState: 4,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); n.className = [...this._s].join(" "); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); n.className = [...this._s].join(" "); },
      contains(c) { return String(n.className||"").split(/\s+/).includes(c) || this._s.has(c); },
    },
    ownerDocument: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k === "src" ? this.src : this.attrs[k] ?? null; },
    append(c) { c.parentNode = this; this.children.push(c); },
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((x) => x !== this); this.parentNode = null; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const walk = (el) => { for (const c of el.children) { if (coincide(c, sel)) out.push(c); walk(c); } };
      walk(this);
      return out;
    },
  };
  n.ownerDocument = doc;
  return n;
}
function coincide(el, sel) {
  const partes = sel.replace(":scope > ", "").split(",").map((s) => s.trim());
  return partes.some((p) => {
    if (p === "img,video,canvas") return ["IMG", "VIDEO", "CANVAS"].includes(el.tagName);
    if (p === "video,img") return ["IMG", "VIDEO"].includes(el.tagName);
    const clases = p.includes(".") ? p.split(".").filter(Boolean) : [];
    const tag = p.startsWith(".") ? "" : p.split(".")[0];
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    return clases.every((c) => el.classList.contains(c) || (" " + el.className + " ").includes(" " + c + " "));
  });
}
const doc = { createElement: (t) => nodo(t) };

function montar() {
  const cuerpo = nodo("div");
  cuerpo.isConnected = true;
  const area = nodo("div");
  area.className = "xo-area";
  area.classList.add("xo-area");
  cuerpo.append(area);
  const cajas = FP_DISPOSITIVOS.map((p) => {
    const caja = nodo("div");
    caja.className = "xo-el";
    caja.classList.add("xo-el");
    caja.dataset.el = p.id;
    area.append(caja);
    return caja;
  });
  // querySelectorAll del cuerpo debe encontrar .xo-area .xo-el
  const orig = cuerpo.querySelectorAll.bind(cuerpo);
  cuerpo.querySelectorAll = (sel) => sel === ".xo-area .xo-el" ? cajas : orig(sel);
  return { cuerpo, cajas };
}

const d = { xpace: "foldphones", elementos: FP_DISPOSITIVOS.map((p) => ({ id: p.id, gemelo: p.gemelo, nombre: p.nombre })) };

test("FoldPhones: con Previo, el Duo y el Fold 8 muestran su fotograma real", async () => {
  const { cuerpo, cajas } = montar();
  const pedidos = [];
  const f = async (url) => {
    pedidos.push(url);
    if (String(url).includes("captura=")) return new Response(new Uint8Array([255, 216, 255, 0]), { status: 200, headers: { "content-type": "image/jpeg" } });
    return Response.json({ ok: true, items: [] });
  };
  const crear = URL.createObjectURL;
  URL.createObjectURL = () => "blob:foto";
  URL.revokeObjectURL = () => {};
  try {
    pintarPrevioFoldPhones(cuerpo, d, true, f);
    await new Promise((r) => setTimeout(r, 30));
    pintarPrevioFoldPhones(cuerpo, d, true, f);
    for (const caja of cajas) {
      const capa = caja.querySelector(".xo-previo");
      assert.ok(capa, "falta la capa de previo");
      assert.equal(capa.dataset.fuente, "foto");
      assert.equal(caja.dataset.fpPrevio, "foto");
      assert.equal(capa.querySelector("img")?.getAttribute("src"), "blob:foto");
      assert.ok(capa.querySelector("img"), "falta la imagen del fotograma");
    }
    assert.ok(pedidos.some((u) => u.includes("captura=iphone-duo-fisico") && u.includes("player=1")));
    assert.ok(pedidos.some((u) => u.includes("captura=samsung-fold") && u.includes("player=1")));
    pintarPrevioFoldPhones(cuerpo, d, false, f);
    for (const caja of cajas) assert.equal(caja.querySelector(".xo-previo"), null);
  } finally { URL.createObjectURL = crear; }
});

test("FoldPhones: sin fotograma, el previo reproduce la lista asignada en silencio", async () => {
  const { cuerpo, cajas } = montar();
  const f = async (url) => {
    if (String(url).includes("captura=")) return Response.json({ ok: false }, { status: 404 });
    return Response.json({ ok: true, items: [{ id: "1797366295904-yrmie8", titulo: "Pieza", tipo: "video" }] });
  };
  pintarPrevioFoldPhones(cuerpo, d, true, f);
  await new Promise((r) => setTimeout(r, 40));
  pintarPrevioFoldPhones(cuerpo, d, true, f);
  await new Promise((r) => setTimeout(r, 40));
  pintarPrevioFoldPhones(cuerpo, d, true, f);
  for (const caja of cajas) {
    const capa = caja.querySelector(".xo-previo");
    assert.equal(capa.dataset.fuente, "lista");
    const video = capa.querySelector("video");
    assert.ok(video, "falta el vídeo de la lista");
    assert.equal(video.muted, true);
    assert.match(video.src, /stock\.admira\.store/);
  }
});
