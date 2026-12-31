import test from "node:test";
import assert from "node:assert/strict";
import { pantallaAPcLado, validarEntrada, encolarEntrada, tomarEntrada, resultadoEntrada, estadoEntrada } from "./functions/_entrada-monitor.js";

function envMem() { const m = new Map(); return { RECORTE_KV: { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); } } }; }

test("pantallas de Planeta", () => {
  assert.deepEqual(pantallaAPcLado("planeta-admiranext04-a"), { pc: "04", lado: "izq" });
  assert.deepEqual(pantallaAPcLado("planeta-admiranext02-b"), { pc: "02", lado: "der" });
  assert.deepEqual(pantallaAPcLado("planeta-admiranext05-v"), { pc: "05", lado: "vertical" });
  assert.deepEqual(pantallaAPcLado("planeta-admiranext03"), { pc: "03", lado: "principal" });
  assert.equal(pantallaAPcLado("otra"), null);
});

test("validación", () => {
  assert.equal(validarEntrada({ accion: "cambiar_entrada", pantalla: "planeta-admiranext04-a" }).lado, "izq");
  assert.equal(validarEntrada({ accion: "cambiar_entrada", pc: "admiranext04", lado: "todos" }).pc, "04");
  assert.equal(validarEntrada({ accion: "apagar", pc: "04" }).ok, false);
  assert.equal(validarEntrada({ accion: "cambiar_entrada", pc: "09" }).ok, false);
});

test("cola por PC", async () => {
  const env = envMem(); const t = Date.now();
  const r = await encolarEntrada(env, { pc: "04", lado: "izq" }, "Carlos", t);
  assert.equal(r.ok, true);
  assert.equal((await encolarEntrada(env, { pc: "04", lado: "der" }, "Carlos", t)).status, 409);
  const o = await tomarEntrada(env, "04", t);
  assert.equal(o.lado, "izq");
  assert.equal(await tomarEntrada(env, "02", t), null);
  assert.equal(await resultadoEntrada(env, "04", { id: o.id, ok: true, detalle: "izq ya en DisplayPort" }), true);
  assert.equal((await estadoEntrada(env, "04", t)).orden.estado, "hecha");
  assert.equal(await tomarEntrada(env, "04", t), null);
});
