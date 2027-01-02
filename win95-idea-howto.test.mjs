import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  disparoPieza,
  leerEtiqueta,
  detectar,
  elaborarPlan,
  humanizarEtiqueta,
} from "./win95-idea-tag-lib.mjs";
import {
  completarIdeaIA,
  howtoSvg,
  geometria,
  planPdf,
  accionesPdf,
  MAX_PDF,
  CARPETA_IA,
} from "./win95-idea-howto-lib.mjs";
import { leerAccionesPdf, accionesDeTexto } from "./win95-idea-howto-pdf.mjs";
import {
  contieneSecretoIdea,
  KV_KEY as IDEAS_KEY,
  normalizarEstado,
} from "./win95-ideas-lib.mjs";
import {
  onRequestGet,
  onRequestPut,
  escanear,
  _olvidarMemoria,
} from "./functions/api/win95/ideas-tag.js";
import { emitir, COOKIE } from "./functions/_puerta.js";
import { botonesHowto } from "./win95-idea-howto-ui.mjs";
import { detalleHtml } from "./win95-idea-tag-ui.mjs";
import { extractText } from "unpdf";
const items = JSON.parse(
  readFileSync(
    new URL("./test/fixtures/ideas-howto/stock.json", import.meta.url),
  ),
);
const plan = (i) => completarIdeaIA(elaborarPlan(i, { ahora: 100 }), i);
const mk = () => {
  const m = new Map();
  return {
    get: async (k) => m.get(k) ?? null,
    put: async (k, v) => m.set(k, v),
    m,
  };
};
const firma = "z".repeat(48);
const cookie = async () =>
  COOKIE + "=" + (await emitir(firma, "persona", "carlos")).valor;
const f = async (url) =>
  String(url).includes("/stock/index.json")
    ? Response.json({ items })
    : new Response("{}", { status: 404 });
const req = (q, headers = {}, method = "GET", body) =>
  new Request("https://www.admira.live/api/win95/ideas-tag?" + q, {
    method,
    headers,
    body,
  });

test("ideaIA aliases: tags, comments, titles, case and boundaries; plain idea keeps its manual rule", () => {
  for (const a of ["ideaia", "ideasai", "#ideaIA", "#IDEASAI"]) {
    assert.equal(leerEtiqueta(a).tipo, "ideaIA");
    for (const field of ["title", "comment"])
      assert.equal(
        disparoPieza({ [field]: "Texto " + a + " fin" }).tipo,
        "ideaIA",
      );
    assert.equal(disparoPieza({ tags: [a] }).tipo, "ideaIA");
  }
  assert.equal(disparoPieza({ tags: ["idea"] }).idea, false);
  assert.equal(disparoPieza({ comment: "#idea" }).idea, true);
  assert.equal(disparoPieza({ title: "ideasailing ideaially" }).idea, false);
  assert.equal(humanizarEtiqueta("#ideaIA"), "#ideaIA");
});
test("old ideas and existing pending plans upgrade once; edits update but stable data does not", () => {
  const it = { ...items[0], createdAt: "2020-01-01" };
  const d = detectar(null, [it]);
  assert.equal(d.nuevas.length, 1);
  d.estado.planes[it.id] = plan(it);
  assert.equal(detectar(d.estado, [it]).nuevas.length, 0);
  assert.equal(
    detectar(d.estado, [{ ...it, title: "Changed ideaIA" }]).nuevas.length,
    1,
  );
  d.estado.planes[it.id].estado = "pendiente";
  assert.equal(detectar(d.estado, [it]).nuevas.length, 1);
});
test("SVG ES/EN and geometry for all 4–8 step counts; complete text escaped, no active/remote content", () => {
  const p = plan(items[0]);
  for (let n = 4; n <= 8; n++) {
    const q = {
      ...p,
      acciones: Array.from({ length: n }, (_, i) => ({
        ...p.acciones[i % 5],
        accion: {
          es: "Mirar <script> & revisar",
          en: "Check <script> & review",
        },
      })),
    };
    const rects = geometria(n);
    for (let i = 0; i < n; i++) {
      const a = rects[i];
      assert.ok(a.x + a.w <= 1852);
      assert.ok(a.y + a.h < 837);
      for (let j = i + 1; j < n; j++) {
        const b = rects[j];
        assert.ok(
          a.x + a.w <= b.x ||
            b.x + b.w <= a.x ||
            a.y + a.h <= b.y ||
            b.y + b.h <= a.y,
        );
      }
    }
    for (const lang of ["es", "en"]) {
      const svg = howtoSvg(q, { lang });
      assert.match(svg, /width="1920" height="1080"/);
      assert.match(svg, /#ideaIA/);
      assert.ok(svg.includes(lang === "en" ? "Done when" : "Hecho cuando"));
      assert.ok(!svg.includes("<script>"));
      assert.ok(!/<image|<foreignObject|<script/.test(svg));
      assert.ok(svg.includes("&lt;script&gt;"));
    }
  }
  const seven = geometria(7);
  assert.equal(seven.filter((r) => r.y === 330).length, 4);
  assert.equal(seven[4].w, 584);
});
test("generated PDF is readable and round-trips the exact bilingual actions", async () => {
  const p = plan(items[0]),
    bytes = planPdf(p);
  assert.deepEqual(accionesPdf(bytes), p.acciones);
  assert.deepEqual(await leerAccionesPdf(bytes), p.acciones);
  const { text } = await extractText(bytes.slice(), { mergePages: true });
  assert.match(text, /#ideaIA/);
  assert.match(text, /Stock #3288/);
  const noManifest = bytes.slice(
    0,
    new TextDecoder().decode(bytes).indexOf("%ADMIRA-IDEAIA-V1"),
  );
  assert.equal((await leerAccionesPdf(noManifest)).length, 5);
});
test("PDF text interchange rejects incomplete actions and private data; 4–8 actions required", () => {
  const row =
    "1. Demo | studio | Creativito | 2026-12-29 | 2026-12-30 | Demo revisada";
  assert.equal(
    accionesDeTexto(
      Array.from({ length: 4 }, (_, i) => row.replace("1.", `${i + 1}.`)).join(
        "\n",
      ),
    ).length,
    4,
  );
  assert.throws(() => accionesDeTexto(row));
  for (const x of [
    "person@example.com",
    "192.168.1.1",
    "aa:bb:cc:dd:ee:ff",
    "Bearer abcdefghijkl",
  ]) {
    assert.ok(contieneSecretoIdea(x));
    assert.throws(() => howtoSvg({ ...plan(items[0]), resumen: x }));
  }
});
test("new endpoints are 401 without a session even when scan=1 is mixed in", async () => {
  for (const q of [
    "howto=abcd",
    "ideaia=abcd&pdf=1",
    "howto=abcd&escanear=1",
    "ideaia=abcd&pdf=1&escanear=1",
  ])
    assert.equal(
      (await onRequestGet({ request: req(q), env: {}, fetchImpl: f })).status,
      401,
    );
  assert.equal(
    (
      await onRequestPut({
        request: req(
          "ideaia=abcd&pdf=1",
          { "content-type": "application/pdf" },
          "PUT",
          "%PDF-1.4",
        ),
        env: {},
        fetchImpl: f,
      })
    ).status,
    401,
  );
});
test("real #3288/#3282 scan persists PDF and both lists; update does not duplicate; sheets/PDF are private", async () => {
  _olvidarMemoria();
  const store = mk(),
    env = { CHAT_KV: store, PUERTA_FIRMA: firma },
    headers = { cookie: await cookie() };
  let r = await escanear(env, f);
  assert.equal(r.hechos.length, 2);
  const st = normalizarEstado(await store.get(IDEAS_KEY));
  assert.ok(st.carpetas.some((c) => c.nombre === CARPETA_IA));
  assert.equal(st.ideas.length, 2);
  for (const p of r.hechos) {
    assert.equal(p.tipo, "ideaIA");
    assert.ok(p.pdf.bytes > 100);
    assert.ok(p.leyendas.every((x) => x.respuesta.es === "sin respuesta"));
    assert.ok(detalleHtml(p).includes("How to do it"));
    assert.ok(
      st.ideas
        .find((x) => x.id === p.ideaId)
        .enlaces.some((x) => x.includes("howto=")),
    );
    for (const lang of ["es", "en"]) {
      const svg = await onRequestGet({
        request: req(`howto=${p.stockId}&lang=${lang}`, headers),
        env,
        fetchImpl: f,
      });
      assert.equal(svg.status, 200);
      assert.equal(
        svg.headers.get("content-security-policy"),
        "default-src 'none'",
      );
      assert.equal(svg.headers.get("x-content-type-options"), "nosniff");
      assert.match(await svg.text(), /#ideaIA/);
    }
    const pdf = await onRequestGet({
      request: req(`ideaia=${p.stockId}&pdf=1&descargar=1`, headers),
      env,
      fetchImpl: f,
    });
    assert.equal(pdf.headers.get("content-type"), "application/pdf");
    assert.match(pdf.headers.get("content-disposition"), /^attachment/);
    const png = await onRequestGet({
      request: req(`howto=${p.stockId}&png=1`, headers),
      env,
      fetchImpl: f,
    });
    assert.match(png.headers.get("content-type"), /svg/);
  }
  assert.equal((await escanear(env, f)).hechos.length, 0);
  const changed = items.map((i, n) =>
    n ? i : { ...i, title: i.title + " updated" },
  );
  await escanear(env, async (url) =>
    String(url).includes("/stock/index.json")
      ? Response.json({ items: changed })
      : new Response("{}", { status: 404 }),
  );
  assert.equal(normalizarEstado(await store.get(IDEAS_KEY)).ideas.length, 2);
});
test("PUT PDF checks size, origin and PDF; uploaded actions survive a subsequent stock edit", async () => {
  const store = mk(),
    env = { CHAT_KV: store, PUERTA_FIRMA: firma },
    headers = { cookie: await cookie(), "content-type": "application/pdf" };
  const { hechos } = await escanear(env, f),
    p = hechos[0],
    q = `ideaia=${p.stockId}&pdf=1`;
  assert.equal(
    (
      await onRequestPut({
        request: req(
          q,
          { ...headers, origin: "https://evil.test" },
          "PUT",
          planPdf(p),
        ),
        env,
        fetchImpl: f,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await onRequestPut({
        request: req(
          q,
          { ...headers, "content-length": String(MAX_PDF + 1) },
          "PUT",
          "%PDF-",
        ),
        env,
        fetchImpl: f,
      })
    ).status,
    413,
  );
  assert.equal(
    (
      await onRequestPut({
        request: req(q, headers, "PUT", new Uint8Array(MAX_PDF + 1)),
        env,
        fetchImpl: f,
      })
    ).status,
    413,
  );
  assert.equal(
    (
      await onRequestPut({
        request: req(q, headers, "PUT", "not a PDF"),
        env,
        fetchImpl: f,
      })
    ).status,
    422,
  );
  const uploaded = {
    ...p,
    acciones: p.acciones.map((a) => ({ ...a, responsable: "Creativito" })),
  };
  const put = await onRequestPut({
    request: req(q, headers, "PUT", planPdf(uploaded)),
    env,
    fetchImpl: f,
  });
  assert.equal(put.status, 200);
  const changed = items.map((i) => ({ ...i, title: i.title + " modified" }));
  const r = await escanear(env, async (url) =>
    String(url).includes("/stock/index.json")
      ? Response.json({ items: changed })
      : new Response("{}", { status: 404 }),
  );
  assert.equal(
    r.hechos.find((x) => x.stockId === p.stockId).accionesFuente,
    "pdf",
  );
  assert.ok(
    r.hechos
      .find((x) => x.stockId === p.stockId)
      .acciones.every((x) => x.responsable === "Creativito"),
  );
});
test("existing R2 binding stores PDFs and GET reads it; UI labels have both languages", async () => {
  const store = mk(),
    r2 = new Map();
  const env = {
    CHAT_KV: store,
    PUERTA_FIRMA: firma,
    OJOS_R2: {
      put: async (k, v) => r2.set(k, v.slice()),
      get: async (k) =>
        r2.has(k) ? { arrayBuffer: async () => r2.get(k).buffer } : null,
    },
  };
  const { hechos } = await escanear(env, f);
  assert.equal(hechos[0].pdf.almacen, "r2");
  assert.equal(r2.size, 2);
  const res = await onRequestGet({
    request: req(`ideaia=${hechos[0].stockId}&pdf=1`, {
      cookie: await cookie(),
    }),
    env,
    fetchImpl: f,
  });
  assert.equal(res.status, 200);
  assert.match(botonesHowto(hechos[0].stockId, "en"), /Open plan PDF/);
  assert.match(botonesHowto(hechos[0].stockId), /Abrir PDF del plan/);
});
