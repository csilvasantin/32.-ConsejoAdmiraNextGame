import test from "node:test";
import assert from "node:assert/strict";
import { darTic } from "../src/index.js";

test("cron: sin llave no llama a nadie", async () => {
  let llamado = false;
  const r = await darTic({}, async () => { llamado = true; return new Response("{}"); });
  assert.equal(r.ok, false); assert.equal(llamado, false);
});
test("cron: con llave llama al tick de admira.live por POST con Bearer", async () => {
  let vista = null;
  const r = await darTic({ WIN95_TICK_SECRET: "x".repeat(40), TICK_URL: "https://www.admira.live/api/win95/contador/tick" }, async (url, o) => { vista = { url, o }; return new Response(JSON.stringify({ ok: true, agentes: [{ agente: "Neo", accion: "autolanzada" }] }), { status: 200 }); });
  assert.equal(r.ok, true); assert.equal(vista.o.method, "POST"); assert.equal(vista.o.headers.authorization, "Bearer " + "x".repeat(40));
  assert.match(r.resumen, /Neo:autolanzada/);
});
test("cron: no manda la llave a una URL que no sea admira.live", async () => {
  let llamado = false;
  const r = await darTic({ WIN95_TICK_SECRET: "x".repeat(40), TICK_URL: "https://evil.example/api/win95/contador/tick" }, async () => { llamado = true; return new Response("{}"); });
  assert.equal(r.ok, false); assert.equal(llamado, false);
});
