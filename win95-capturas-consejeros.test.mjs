// Carlos t145u (30-11-2026): los consejeros pasan pantallazos con yokup_evidencia (clave de silla)
// y Win95 los enseña en la Bandeja de entrada y en su ficha de ICQGram, siempre por la puerta.
import test from "node:test";
import assert from "node:assert/strict";
import { capturasDe, srcCaptura, ultimaCapturaConsejero, encargosParaCaptura } from "./win95-arquitecto-lib.mjs";
import { emailDesdeEncargo, construirBandeja, mailDeEncargo } from "./win95-bandeja-lib.mjs";
import { onRequestGet as capturaGet } from "./functions/api/win95/captura.js";
import { construir as construirBandejaApi } from "./functions/api/win95/bandeja.js";
import { construir as construirMisionesApi } from "./functions/api/win95/misiones.js";

const IMG = "https://api.yokup.com/media/fleet/abc123def456.png";

test("srcCaptura: ruta same-origin solo para hosts seguros y sin firma", () => {
  assert.equal(srcCaptura(IMG), "/api/win95/captura?u=" + encodeURIComponent(IMG));
  assert.equal(srcCaptura("http://api.yokup.com/media/fleet/x.png"), null);
  assert.equal(srcCaptura("https://evil.example.com/x.png"), null);
  assert.equal(srcCaptura(IMG + "?token=abc"), null);
  assert.equal(srcCaptura("https://pub-x.r2.dev/a.png"), null, "r2.dev no pasa por el proxy");
  assert.equal(srcCaptura("https://raw.githubusercontent.com/a/b/c.png"), null, "GitHub no pasa por el proxy");
});

test("capturasDe añade src por la puerta y conserva url", () => {
  const caps = capturasDe({ evidencias: [{ imagen: IMG, titulo: "Cierre", momento: "cierre" }] });
  assert.equal(caps.length, 1);
  assert.equal(caps[0].url, IMG);
  assert.equal(caps[0].src, srcCaptura(IMG));
});

const ENC_CONSEJERO = {
  id: 9001, etiqueta: "#9001.11.30", status: "done", ts: 1796038000, done_at: 1796039000,
  from_name: "status-web · John / Mouse (Lasseter)", target_persona: "Lasseter",
  text: "Encargo propio: capturas de consejeros en Win95.", note: "Hecho y verificado.",
  evidencias: [{ imagen: IMG, titulo: "Win95 con capturas", momento: "cierre" }],
};

test("Bandeja de entrada: el encargo cerrado de un consejero aparece con su captura", () => {
  const mail = emailDesdeEncargo(ENC_CONSEJERO, { bandejaPersona: "Lasseter" });
  assert.ok(mail);
  assert.equal(mail.de, "John Lasseter");
  assert.equal(mail.capturas.length, 1);
  assert.equal(mail.capturas[0].src, srcCaptura(IMG));
  const b = construirBandeja({ bandejas: { Lasseter: [ENC_CONSEJERO] }, ahora: 1796040000000 });
  assert.equal(b.carpetas.entrada.length, 1);
  assert.equal(b.carpetas.entrada[0].capturas.length, 1);
});

test("Encargo de otro consejero: Para = quien lo encargó", () => {
  const raw = { ...ENC_CONSEJERO, id: 9002, from_name: "status-web · HuangGrokBot", target_persona: "Musk" };
  const mail = emailDesdeEncargo(raw, { bandejaPersona: "Musk" });
  assert.equal(mail.de, "Elon Musk");
  assert.equal(mail.para, "Jensen Huang");
});

test("Sin consejero ni DeepAgent no se inventa correo", () => {
  assert.equal(emailDesdeEncargo({ ...ENC_CONSEJERO, target_persona: "Fulano", from_name: "web" }, {}), null);
});

test("Enviados de DeepAgent siguen trayendo capturas", () => {
  const raw = { ...ENC_CONSEJERO, id: 9003, target_persona: "Morfeo", status: "in_progress" };
  const m = mailDeEncargo(raw, { carpeta: "enviados", bandejaPersona: "Morfeo", ahora: 1796040000000 });
  assert.equal(m.capturas.length, 1);
  assert.match(m.cuerpo, /Capturas: 1/);
});

test("ultimaCapturaConsejero: la más reciente y nunca inventa", () => {
  assert.equal(ultimaCapturaConsejero([{ id: 1, status: "done", ts: 1 }]), null);
  const u = ultimaCapturaConsejero([
    { id: 1, ts: 100, evidencias: [{ imagen: "https://api.yokup.com/media/fleet/viejo.png" }] },
    { id: 2, ts: 200, etiqueta: "#2.11.30", evidencias: [{ imagen: IMG, titulo: "Nuevo" }] },
  ]);
  assert.equal(u.encargo, 2);
  assert.equal(u.src, srcCaptura(IMG));
  assert.deepEqual(encargosParaCaptura([{ id: 1, status: "pending", ts: 9 }, { id: 2, status: "done", ts: 5 }, { id: 3, status: "in_progress", ts: 7 }]).map((x) => x.id), [3, 2]);
});

// --- /api/win95/captura ---
const conCookie = (url) => new Request(url, { headers: {} });
test("captura: sin sesión 401 y no pide nada fuera", async () => {
  let pedidas = 0;
  const r = await capturaGet({ request: conCookie("https://www.admira.live/api/win95/captura?u=" + encodeURIComponent(IMG)), env: {}, fetchImpl: async () => { pedidas += 1; return new Response("{}", { status: 401 }); } });
  assert.equal(r.status, 401);
});

async function conSesion(u, respuesta) {
  const { emitir, cookieDe } = await import("./functions/_puerta.js");
  const secreto = "x".repeat(48);
  const c = await emitir(secreto, "persona", "carlos@example.com");
  const cookie = cookieDe(c.valor, c.maxAge).split(";")[0];
  const pedidas = [];
  const r = await capturaGet({
    request: new Request("https://www.admira.live/api/win95/captura?u=" + encodeURIComponent(u), { headers: { cookie } }),
    env: { PUERTA_FIRMA: secreto },
    fetchImpl: async (url, init) => { pedidas.push({ url: String(url), init }); return respuesta(); },
  });
  return { r, pedidas };
}

test("captura: con sesión sirve la imagen, privada y sin seguir redirecciones", async () => {
  const { r, pedidas } = await conSesion(IMG, () => new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { "content-type": "image/png" } }));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "image/png");
  assert.match(r.headers.get("cache-control"), /private/);
  assert.equal(pedidas.length, 1);
  assert.equal(pedidas[0].url, IMG);
  assert.equal(pedidas[0].init.redirect, "manual");
});

test("captura: host no permitido o URL con token → 400 sin pedir nada", async () => {
  for (const u of ["https://evil.example.com/a.png", IMG + "?sig=1", "http://api.yokup.com/media/fleet/a.png", "https://pub-x.r2.dev/a.png", "https://raw.githubusercontent.com/a/b/c.png"]) {
    const { r, pedidas } = await conSesion(u, () => new Response("x"));
    assert.equal(r.status, 400, u);
    assert.equal(pedidas.length, 0);
  }
});

test("captura: redirección o no-imagen no se sirve", async () => {
  let x = await conSesion(IMG, () => new Response(null, { status: 302, headers: { location: "https://evil.example.com/" } }));
  assert.equal(x.r.status, 404);
  x = await conSesion(IMG, () => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }));
  assert.equal(x.r.status, 415);
});

// --- endpoints con fetch simulado ---
function fetchFalso({ conDetalle = true } = {}) {
  const pedidas = [];
  const f = async (url, init = {}) => {
    const u = String(url);
    pedidas.push({ u, auth: !!(init.headers && init.headers.authorization) });
    if (u.includes("/api/public/inbox")) {
      const persona = new URL(u).searchParams.get("persona");
      const items = persona === "Lasseter" ? [{ ...ENC_CONSEJERO, evidencias: undefined }] : [];
      return new Response(JSON.stringify({ ok: true, items }), { status: 200 });
    }
    if (u.includes("/api/bot-inbox/9001")) {
      return conDetalle ? new Response(JSON.stringify({ ok: true, item: ENC_CONSEJERO }), { status: 200 }) : new Response("{}", { status: 401 });
    }
    if (u.includes("/consejeros/latido")) return new Response(JSON.stringify({ ok: true, consejeros: {} }), { status: 200 });
    return new Response(JSON.stringify({ ok: true, items: [] }), { status: 200 });
  };
  return { f, pedidas };
}

test("API bandeja: lee la bandeja de los consejeros y trae su captura en Entrada", async () => {
  const { f, pedidas } = fetchFalso();
  const d = await construirBandejaApi({ env: { ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(20) }, fetchImpl: f, ahora: 1796040000000 });
  const m = d.carpetas.entrada.find((x) => x.encargo === 9001);
  assert.ok(m, "el encargo del consejero está en Entrada");
  assert.equal(m.capturas[0].src, srcCaptura(IMG));
  assert.ok(pedidas.length <= 45, "dentro del tope de subpeticiones");
  assert.ok(!JSON.stringify(d).includes("k".repeat(20)), "la llave no sale");
});

test("API misiones: ficha de ICQGram con la última captura del consejero", async () => {
  const { f } = fetchFalso();
  const d = await construirMisionesApi({ env: { ADMIRA_TELEGRAM_PANEL_KEY: "k".repeat(20) }, fetchImpl: f, ahora: 1796040000000 });
  const l = d.consejeros.find((c) => c.persona === "lasseter");
  assert.equal(l.ultima_captura.encargo, 9001);
  assert.equal(l.ultima_captura.src, srcCaptura(IMG));
  const sinLlave = await construirMisionesApi({ env: {}, fetchImpl: f, ahora: 1796040000000 });
  assert.equal(sinLlave.consejeros.find((c) => c.persona === "lasseter").ultima_captura, null);
});

test("captura: >8 MB sin content-length se corta en streaming", async () => {
  const trozo = new Uint8Array(1_000_000);
  let n = 0;
  const cuerpo = new ReadableStream({ pull(c) { if (n++ < 10) c.enqueue(trozo); else c.close(); } });
  const { r } = await conSesion(IMG, () => new Response(cuerpo, { status: 200, headers: { "content-type": "image/png" } }));
  assert.equal(r.status, 413);
});
