import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listDemos, demoById } from "./win95-demos-lib.mjs";
import { onRequest } from "./functions/hackeo/index.js";

test("Modo Hackeo está en Demos de Win95 y apunta a /hackeo", () => {
  const d = listDemos().find((x) => x.id === "modo-hackeo");
  assert.ok(d);
  assert.equal(d.label, "Modo Hackeo");
  assert.equal(d.url, "/hackeo");
  assert.equal(d.ico, "demoHack");
  assert.equal(demoById("modo-hackeo").url, "/hackeo");
  assert.equal(demoById("hackeo").action, "demo-hackeo");
});

test("/hackeo existe y lleva al panel de Control con HACKEO", () => {
  const r = onRequest({ request: new Request("https://www.admira.live/hackeo") });
  assert.equal(r.headers.get("location"), "/control/?hackeo=1");
  const h = readFileSync(new URL("./control/index.html", import.meta.url), "utf8");
  assert.match(h, /id="hackOpen"/);
});

test("_headers no impide cargar /control en iframe del mismo origen", () => {
  const h = readFileSync(new URL("./_headers", import.meta.url), "utf8");
  const blk = h.split(/\n(?=\/)/).find((b) => b.startsWith("/control/*")) || "";
  assert.doesNotMatch(blk, /X-Frame-Options:\s*DENY|frame-ancestors 'none'/i);
});
