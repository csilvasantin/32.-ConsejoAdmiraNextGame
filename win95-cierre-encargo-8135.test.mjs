// Encargo #8107/#8135: cerrar el encargo oficial en el mismo número, sin petición directa duplicada.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { peticionCierreEncargo, estadoBotInbox, numeroEncargo } from "./win95-cierre-encargo-lib.mjs";

test("estados y número del encargo", () => {
  assert.equal(estadoBotInbox("hecho"), "done");
  assert.equal(estadoBotInbox("en curso"), "in_progress");
  assert.equal(estadoBotInbox("bloqueado"), "blocked");
  assert.equal(estadoBotInbox("raro"), "");
  assert.equal(numeroEncargo("#8135.12.04"), 8135);
  assert.equal(numeroEncargo("8135"), 8135);
  assert.equal(numeroEncargo("dir-abc"), 0);
});

test("hecho → POST /api/bot-inbox/N/status con persona, máquina y nota", () => {
  const p = peticionCierreEncargo({ encargoId: "#8135", agente: "Neo", maquina: "MacStudio", estado: "hecho", resultado: "Listo" });
  assert.equal(p.url, "https://bot.yokup.com/api/bot-inbox/8135/status");
  assert.deepEqual(p.body, { persona: "Neo", machine: "MacStudio", status: "done", verification: "Listo" });
  assert.throws(() => peticionCierreEncargo({ encargoId: 8135, agente: "Neo", maquina: "MacStudio", estado: "hecho" }), /--resultado/);
  assert.throws(() => peticionCierreEncargo({ encargoId: "x", agente: "Neo", maquina: "MacStudio" }), /número/);
  const ack = peticionCierreEncargo({ encargoId: 7, agente: "Neo", maquina: "MacStudio", estado: "ack" });
  assert.match(ack.url, /\/7\/ack$/); assert.equal(ack.body.status, undefined);
});

test("el script con --encargo-id solo escribe en el bot-inbox (nunca en /misiones/directa) y sin token de máquina", async () => {
  const vistas = [];
  const srv = createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { vistas.push({ url: req.url, body: JSON.parse(b || "{}") }); res.setHeader("content-type", "application/json"); res.end(JSON.stringify({ ok: true, item: { status: "done" } })); }); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + srv.address().port;
  const r = await new Promise((resolve) => {
    const ch = spawn(process.execPath, ["tools/anotar-peticion-directa.mjs", "--agente", "Neo", "--maquina", "MacStudio", "--encargo-id", "8135", "--estado", "hecho", "--resultado", "ok", "--bot-inbox", base, "--url", base], { env: { PATH: process.env.PATH, HOME: "/nonexistent" } });
    let out = ""; ch.stdout.on("data", (d) => (out += d)); ch.on("close", (code) => resolve({ code, out }));
  });
  srv.close();
  assert.equal(r.code, 0);
  assert.equal(JSON.parse(r.out).peticionDirecta, false);
  assert.equal(vistas.length, 1);
  assert.equal(vistas[0].url, "/api/bot-inbox/8135/status");
  assert.equal(vistas[0].body.status, "done");
});

test("Win95 lee el sello [entrega] delante (texto recortado a 140) como CLI y no lo usa de asunto", async () => {
  const m = await import("./win95-deepagents-cli-lib.mjs");
  const texto = ("[entrega] equipo=macstudio agente=neo modo=cli abrir_si_cerrada=si\nEjemplo: Jensen pide a Neo comprobar que sale como CLI y se cierra en el mismo número con --encargo-id.").slice(0, 140);
  const c = m.completarAppDesdeLatido(m.desdeEncargoDA({ id: 8136, ts: 1796371186, from_name: "status-web · Jensen", target_persona: "Neo", target_machine: "macstudio", status: "pending", text: texto, host: "app" }, "Neo"), {});
  assert.equal(c.de, "Jensen"); assert.equal(c.para, "Neo"); assert.equal(c.app, "CLI");
  assert.match(m.primeraLineaUtil(texto), /^Ejemplo: Jensen pide/);
});

test("Com. DeepAgents: un encargo cerrado que el bot deja «terminado_sin_publicar» no sale como pendiente", async () => {
  const m = await import("./win95-deepagents-cli-lib.mjs");
  const c = m.desdeEncargoDA({ id: 8137, ts: 1796371555, done_at: 1796371574, from_name: "status-web · Jensen", target_persona: "Neo", target_machine: "macstudio", status: "terminado_sin_publicar", text: "[entrega] equipo=macstudio agente=neo modo=cli abrir_si_cerrada=si\nEjemplo 2" }, "Neo");
  assert.equal(c.estado, "terminado_sin_publicar"); assert.equal(c.estadoEs, "terminado sin publicar");
});
