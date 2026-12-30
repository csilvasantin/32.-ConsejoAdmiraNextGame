import test from "node:test";
import assert from "node:assert/strict";
import {
  IDENTIDADES_ENTRENABLES,
  MAX_HISTORIAL,
  MAX_LECCIONES,
  aplicarActualizacionEstilo,
  claveKvEstilo,
  construirPromptEntrenamientoEstilo,
  crearGuiaSemilla,
  destilarEstiloDeterminista,
  normalizarGuia,
  resumenDeGuia,
} from "./consejeros-estilo-lib.mjs";
import { onRequestGet as getEstilo } from "./functions/api/consejeros/estilo.js";
import { onRequestPost as postEntrenarEstilo } from "./functions/api/consejeros/entrenar-estilo.js";
import { ejecutarEntrenoDiario } from "./workers/consejeros-estilo-cron/src/index.js";

function makeKv() {
  const store = new Map();
  return {
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, String(v)); },
    store,
  };
}

test("todos los 14 consejeros entrenables (incluyendo Carlo Bonomi #cbonomi) tienen guía semilla completa", () => {
  assert.ok(IDENTIDADES_ENTRENABLES.length >= 14);
  const slugs = new Set(IDENTIDADES_ENTRENABLES.map((i) => i.slug));
  assert.ok(slugs.has("john-lasseter"));
  assert.ok(slugs.has("carlo-bonomi"));
  for (const id of IDENTIDADES_ENTRENABLES) {
    const g = crearGuiaSemilla(id.slug);
    assert.equal(g.slug, id.slug);
    assert.equal(g.version, 1);
    assert.ok(g.tono.length > 20);
    assert.ok(g.ritmo.length > 15);
    assert.ok(g.composicion.length > 15);
    assert.ok(g.paletaVisual.length > 15);
    assert.ok(g.ganchos.length >= 2);
    assert.ok(g.siHacer.length >= 2);
    assert.ok(g.noHacer.length >= 2);
    assert.ok(g.frasesFirma.length >= 1);
  }
});

test("aplicarActualizacionEstilo sube versión, guarda lecciones y mantiene cotas", () => {
  let g = crearGuiaSemilla("john-lasseter", "2026-12-30T06:00:00.000Z");
  for (let i = 1; i <= 15; i++) {
    g = aplicarActualizacionEstilo(
      g,
      {
        lecciones: [`Lección concreta ${i} para titulares breves en tinta electrónica.`],
        resumenCambio: `Ajuste ${i} tras entreno y valoración`,
        tono: g.tono,
        ritmo: g.ritmo,
        composicion: g.composicion,
        paletaVisual: g.paletaVisual,
        ganchos: g.ganchos,
        siHacer: g.siHacer,
        noHacer: g.noHacer,
        frasesFirma: g.frasesFirma,
      },
      { fecha: `2026-12-30T0${Math.min(9, i)}:00:00.000Z`, entrenosUsados: 1, valoracionesUsadas: 1 }
    );
  }
  assert.equal(g.version, 16);
  assert.equal(g.ultimaFuente, "entreno+valoracion");
  assert.ok(g.leccionesRecientes.length <= MAX_LECCIONES);
  assert.ok(g.historial.length <= MAX_HISTORIAL);
  assert.equal(g.leccionesRecientes[0].leccion, "Lección concreta 15 para titulares breves en tinta electrónica.");
});

test("construirPromptEntrenamientoEstilo incluye entrenos y valoraciones 👍/👎 con notas", () => {
  const g = crearGuiaSemilla("carlo-bonomi");
  const { system, user } = construirPromptEntrenamientoEstilo(
    g,
    [{ accion: "importar_shorts", expertise: "Economía real", tema: "Retail", piezas: [{ titulo: "Short 1" }] }],
    [
      { voto: "up", titulo: "Escaparate con pulso local", nota: "Muy concreto y visual" },
      { voto: "down", titulo: "Gráfica aburrida", nota: "Demasiado técnico" },
    ]
  );
  assert.match(system, /español de España/i);
  assert.match(user, /Carlo Bonomi/);
  assert.match(user, /Economía real/);
  assert.match(user, /👍/);
  assert.match(user, /Muy concreto y visual/);
  assert.match(user, /👎/);
  assert.match(user, /Demasiado técnico/);
});

test("GET /api/consejeros/estilo devuelve semilla v1 y resumen de todos los consejeros", async () => {
  const env = { CHAT_KV: makeKv() };
  const r1 = await getEstilo({ request: new Request("https://www.admira.live/api/consejeros/estilo?slug=john-lasseter"), env });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.ok, true);
  assert.equal(d1.guia.slug, "john-lasseter");
  assert.equal(d1.guia.version, 1);

  const r2 = await getEstilo({ request: new Request("https://www.admira.live/api/consejeros/estilo?resumen=1"), env });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.ok, true);
  assert.ok(d2.resumen["carlo-bonomi"]);
  assert.equal(d2.resumen["carlo-bonomi"].version, 1);
});

test("POST /api/consejeros/entrenar-estilo exige auth y entrena con Grok + valoraciones", async () => {
  const kv = makeKv();
  const nowIso = new Date().toISOString();
  await kv.put("consejeros:entrenos:v1:john-lasseter", JSON.stringify([
    { at: nowIso, accion: "importar_shorts", expertise: "Storytelling Pixar", tema: "Animación", piezas: [{ titulo: "Gesto en 3 segundos" }] },
  ]));
  const env = { CHAT_KV: kv, ESTILO_CRON_SECRET: "secret-cron-token-1234567890abcdef", XAI_API_KEY: "test-xai" };

  // Sin auth -> 401
  const unauth = await postEntrenarEstilo({
    request: new Request("https://www.admira.live/api/consejeros/entrenar-estilo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: "john-lasseter", forzar: true }),
    }),
    env,
  });
  assert.equal(unauth.status, 401);

  const mockFetch = async (url) => {
    if (String(url).includes("/api/admirito-eink/ratings")) {
      return Response.json({
        ok: true,
        ratings: [{ voto: "up", titulo: "Pinceladas de lluvia", nota: "Me encanta el toque emotivo", fecha: nowIso }],
      });
    }
    if (String(url).includes("api.x.ai")) {
      return Response.json({
        output: [{
          type: "message",
          content: [{
            type: "output_text",
            text: JSON.stringify({
              lecciones: ["Abrir cada idea con un gesto emotivo reconocible en dos segundos."],
              resumenCambio: "Reforzado el inicio emotivo tras Shorts de Pixar y valoración 👍 de Carlos.",
              tono: "Cálido, visual y cinematográfico con chispa inmediata.",
              ritmo: "Inicio con gesto humano, desarrollo nítido y cierre memorable.",
              composicion: "Un único protagonista claro y aire alrededor.",
              paletaVisual: "Negro tinta, amarillo foco cálido y rojo corazón.",
              ganchos: ["Un gesto humano en 2 segundos", "Un objeto cotidiano que cobra vida"],
              siHacer: ["Abrir con una emoción visible"],
              noHacer: ["No usar frases corporativas largas"],
              frasesFirma: ["La calidad es el mejor plan de negocio."],
            }),
          }],
        }],
      });
    }
    throw new Error("Unexpected URL: " + url);
  };

  const okRes = await postEntrenarEstilo({
    request: new Request("https://www.admira.live/api/consejeros/entrenar-estilo", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer secret-cron-token-1234567890abcdef",
      },
      body: JSON.stringify({ slug: "john-lasseter", forzar: true }),
    }),
    env,
    fetchImpl: mockFetch,
  });
  assert.equal(okRes.status, 200);
  const d = await okRes.json();
  assert.equal(d.ok, true);
  assert.equal(d.actualizados, 1);
  assert.equal(d.guia.version, 2);
  assert.equal(d.guia.leccionesRecientes[0].leccion, "Abrir cada idea con un gesto emotivo reconocible en dos segundos.");
  assert.ok(kv.store.has(claveKvEstilo("john-lasseter")));
});

test("consejeros-estilo-cron valida llave y dispara POST diario", async () => {
  const sinLlave = await ejecutarEntrenoDiario({});
  assert.equal(sinLlave.ok, false);

  let called = null;
  const r = await ejecutarEntrenoDiario(
    { ESTILO_CRON_SECRET: "secret-cron-token-1234567890abcdef" },
    async (url, init) => {
      called = { url, method: init.method, auth: init.headers.authorization, body: JSON.parse(init.body) };
      return Response.json({ ok: true, procesados: 14, actualizados: 3 });
    }
  );
  assert.equal(r.ok, true);
  assert.equal(r.procesados, 14);
  assert.equal(r.actualizados, 3);
  assert.equal(called.method, "POST");
  assert.equal(called.body.todos, true);
  assert.equal(called.body.fuente, "cron_diario");
});
