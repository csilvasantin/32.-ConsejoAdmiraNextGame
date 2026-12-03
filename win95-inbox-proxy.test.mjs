import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { BOT_INBOX } from "./chat-hilo-lib.mjs";

const ojos = randomUUID();
const maquina = randomUUID();
const panel = randomUUID();
const env = { OJOS_REMOTOS_TOKEN: ojos, COUNCIL_MACHINE_TOKEN: maquina, ADMIRA_TELEGRAM_PANEL_KEY: panel };
const url = "https://www.admira.live/api/win95/inbox";

async function handler() {
  const { onRequestPost } = await import("./functions/api/win95/inbox.js?" + randomUUID());
  return onRequestPost;
}

function request({ token, bearer = false, body = { texto: "Registro de la misión t172u" }, origin } = {}) {
  const headers = { "content-type": "application/json" };
  if (token) headers[bearer ? "Authorization" : "X-Council-Token"] = bearer ? "Bearer " + token : token;
  if (origin) headers.Origin = origin;
  return new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
}

test("sin token responde 401 sin llamar a servicios", async () => {
  const post = await handler();
  let llamadas = 0;
  const r = await post({ request: request(), env, fetchImpl: async () => { llamadas++; } });
  assert.equal(r.status, 401);
  assert.equal(llamadas, 0);
});

for (const [nombre, token] of [["Ojos Remotos", ojos], ["máquina", maquina]]) {
  test(nombre + " autenticado sin llave de panel recibe 503", async () => {
    const post = await handler();
    const r = await post({ request: request({ token, bearer: true }), env: { ...env, ADMIRA_TELEGRAM_PANEL_KEY: "" } });
    assert.equal(r.status, 503);
  });
}

test("token incorrecto recibe 401 cuando flota lo rechaza", async () => {
  const post = await handler();
  let llamadas = 0;
  const r = await post({ request: request({ token: randomUUID() }), env, fetchImpl: async (destino) => {
    llamadas++;
    assert.equal(destino === "https://fleet.yokup.com/machines/beat", true);
    return new Response(null, { status: 401 });
  } });
  assert.equal(r.status, 401);
  assert.equal(llamadas, 1);
});

test("bloquea un texto con aspecto de secreto o con una credencial literal", async () => {
  const post = await handler();
  for (const body of [{ texto: "password: ejemplo" }, { texto: "Registro t172u", titulo: panel }]) {
    const r = await post({ request: request({ token: ojos, body }), env });
    assert.equal(r.status, 400);
  }
});

test("envía a Ive con llave de Pages y limita una segunda nota inmediata", async () => {
  const post = await handler();
  const body = { texto: "Registro de la misión t172u", titulo: "Resumen", from: "Jony / Arquitecto", msg_id: "nota-t172u", maquina: "AdmiraNeXT04" };
  const llamadas = [];
  const fetchImpl = async (destino, init) => {
    llamadas.push({ destino, metodo: init.method, bearerCorrecto: init.headers.authorization === "Bearer " + panel, cuerpo: JSON.parse(init.body) });
    return Response.json({ ok: true, id: 172, extra: panel });
  };
  const r = await post({ request: request({ token: ojos, body }), env, fetchImpl });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, id: 172, persona: "Ive", entrega: "entregado" });
  assert.equal(llamadas.length, 1);
  assert.equal(llamadas[0].destino, BOT_INBOX);
  assert.equal(llamadas[0].metodo, "POST");
  assert.equal(llamadas[0].bearerCorrecto, true);
  assert.deepEqual(llamadas[0].cuerpo, {
    text: "Resumen\nJony / Arquitecto · admiranext04\nRegistro de la misión t172u\nmsg_id: nota-t172u",
    target_persona: "Ive", target_machine: "grokbot", from: "Jony / Arquitecto", materialize_mission: false,
    mensaje: { de: "Jony / Arquitecto", para: "Ive", texto: body.texto, canal: "win95-inbox", desde: "admiranext04", titulo: "Resumen", msg_id: "nota-t172u" },
  });
  const segunda = await post({ request: request({ token: ojos }), env, fetchImpl });
  assert.equal(segunda.status, 429);
  assert.equal(llamadas.length, 1);
});

test("acepta flota y distingue un fallo de transporte de un rechazo de Yokup", async () => {
  const token = randomUUID();
  for (const entrega of ["sin_confirmar", "error"]) {
    const post = await handler();
    const destinos = [];
    const r = await post({ request: request({ token }), env, fetchImpl: async (destino) => {
      destinos.push(destino);
      if (destinos.length === 1) return new Response(null, { status: 404 });
      if (entrega === "sin_confirmar") throw new Error();
      return Response.json({ error: panel }, { status: 403 });
    } });
    assert.deepEqual(destinos, ["https://fleet.yokup.com/machines/beat", BOT_INBOX]);
    assert.equal(r.status, 502);
    assert.deepEqual(await r.json(), { ok: false, id: null, persona: "Ive", entrega });
  }
});

test("el CLI usa la credencial de máquina y filtra la respuesta", () => {
  const preload = `
    globalThis.fetch = async (url, init) => {
      const body = JSON.parse(init.body);
      if (String(url) !== ${JSON.stringify(url)} || init.method !== "POST" ||
          init.headers["X-Council-Token"] !== process.env.COUNCIL_MACHINE_TOKEN ||
          body.from !== "Jony / Arquitecto" || body.texto !== "Registro t172u") {
        return new Response(null, { status: 400 });
      }
      return Response.json({ ok: true, id: 172, entrega: "entregado", persona: "Ive", extra: process.env.COUNCIL_MACHINE_TOKEN });
    };
  `;
  const r = spawnSync(process.execPath, [
    "--import", "data:text/javascript," + encodeURIComponent(preload),
    "ops/win95-inbox-anotar.mjs", "--texto", "Registro t172u", "--de", "Jony / Arquitecto",
  ], { encoding: "utf8", env: { COUNCIL_MACHINE_TOKEN: maquina } });
  assert.equal(r.status, 0);
  assert.equal(r.stderr.length, 0);
  assert.equal(r.stdout.includes(maquina), false);
  assert.deepEqual(JSON.parse(r.stdout), { ok: true, id: 172, entrega: "entregado", persona: "Ive" });
});
