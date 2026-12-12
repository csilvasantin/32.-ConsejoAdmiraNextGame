
import test from "node:test";
import assert from "node:assert/strict";
import { contieneSecreto, retenerSecretos, construirBandeja } from "./win95-bandeja-lib.mjs";
import { validarEnvio, cuerpoBotInbox, asuntoDeTexto, construirArq } from "./win95-arquitecto-lib.mjs";

test("contieneSecreto: la etiqueta de un encargo terminado en 10 no es una IP (12-dic-2026)", () => {
  assert.equal(contieneSecreto("Misión #8210.12.12 · subNeo"), false);
  assert.equal(contieneSecreto("#8110.12.03 y #8010.11.30"), false);
  assert.equal(contieneSecreto("codex-cli 0.177.10 y build 10.2"), false);
  assert.equal(contieneSecreto("ip 10.0.0.1"), true);
  assert.equal(contieneSecreto("192.168.1.20"), true);
  assert.equal(contieneSecreto("tailscale 100.101.2.3"), true);
  assert.equal(contieneSecreto("Bearer abcdefghijkl"), true);
});

test("retenerSecretos: solo quita el correo con secreto, no la bandeja entera", () => {
  const mk = (id, extra = "") => ({ id: "x-" + id, encargo: id, cuerpo: "ok " + extra });
  const cuerpo = { ok: true, aviso: "", emails: [mk(1), mk(2, "10.0.0.7")], carpetas: { entrada: [mk(1), mk(2, "10.0.0.7")], salida: [mk(3)], enviados: [mk(1), mk(3)], eliminados: [], sin_publicar: [], conteo: { entrada: 2, salida: 1, enviados: 2, eliminados: 0, sin_publicar: 0 } } };
  const { cuerpo: c, retenidos } = retenerSecretos(cuerpo);
  assert.equal(retenidos, 1);
  assert.deepEqual(c.carpetas.entrada.map((m) => m.encargo), [1]);
  assert.equal(c.carpetas.salida.length, 1);
  assert.equal(c.carpetas.enviados.length, 2);
  assert.equal(c.carpetas.conteo.entrada, 1);
  assert.match(c.aviso, /1 correo retenido/);
  assert.equal(contieneSecreto(JSON.stringify(c)), false);
  assert.equal(retenerSecretos({ ...cuerpo, carpetas: { ...cuerpo.carpetas, entrada: [mk(1)] } }).retenidos, 0);
});

test("Nuevo mensaje: asunto opcional viaja en el encargo y vuelve como asunto del correo", () => {
  const v = validarEnvio({ agente: "neo", equipo: "macstudio", entrega: "cli", accion: "Responde con pong Win95 y la hora", asunto: "  Ping   de prueba\n" });
  assert.equal(v.ok, true);
  assert.equal(v.asunto, "Ping de prueba");
  const b = cuerpoBotInbox({ destino: v.destino, accion: v.accion, asunto: v.asunto, ahora: Date.UTC(2026, 11, 12, 6, 0) });
  assert.ok(b.text.startsWith("[win95-arquitecto] Responde con pong Win95"));
  assert.equal(b.target_persona, "Neo");
  assert.equal(b.target_machine, "macstudio");
  assert.equal(asuntoDeTexto(b.text), "Ping de prueba");
  const d = construirArq({ bandejas: { Neo: [{ id: 8210, ts: 1797055237, status: "done", done_at: 1797055276, ack_at: 1797055270, target_persona: "Neo", target_machine: "macstudio", text: b.text, note: "pong Win95 · 07:01:16" }] } });
  assert.equal(d.items[0].asunto, "Misión realizada · Ping de prueba");
  assert.match(d.items[0].cuerpo, /Asunto: Ping de prueba/);
  assert.ok(d.items[0].inicio);
  const sin = validarEnvio({ agente: "trinity", equipo: "macstudio", accion: "Responde con pong Win95" });
  assert.equal(sin.asunto, undefined);
  assert.equal(asuntoDeTexto(cuerpoBotInbox({ destino: sin.destino, accion: sin.accion }).text), "");
  assert.equal(validarEnvio({ agente: "trinity", equipo: "macstudio", accion: "Responde con pong", asunto: "ip 10.0.0.1" }).ok, false);
});

test("Elementos enviados: el asunto no enseña la marca [win95-arquitecto]", async () => {
  const { asuntoCarpeta } = await import("./win95-bandeja-lib.mjs");
  const a = asuntoCarpeta("enviados", 8209, "[win95-arquitecto] Responde con pong Win95 y la hora", "done");
  assert.ok(a.startsWith("Encargo · #8209 "), a);
  assert.ok(!a.includes("[win95-arquitecto]"), a);
});

test("sanear: oculta la firma de una URL firmada pegada en la nota del agente", async () => {
  const { sanear } = await import("./win95-misiones-lib.mjs");
  const s = sanear("Captura: https://api.yokup.com/media/fleet/cfd6.png?yk_exp=1797145200&yk_firma=2nMHmWvlfRabc. Fin");
  assert.ok(!s.includes("2nMHmWvlfR"), s);
  assert.ok(s.includes("yk_firma=[oculto]"), s);
  assert.equal(sanear("pong Win95 · 07:20:29 (Madrid)"), "pong Win95 · 07:20:29 (Madrid)");
});
