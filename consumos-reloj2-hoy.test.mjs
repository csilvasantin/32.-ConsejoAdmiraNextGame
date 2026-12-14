// r230 (Carlos, 21-11 21:07): «cambiar el segundo reloj para que ponga los tokens consumidos por un proyecto en concreto o
// por todos por defecto … en el reloj digital siempre estaran lo de todos los proyectos … elimina la frase de debajo de agentes».
// r254 (Carlos, 26-11): misma cifra en todos los equipos (sin techo local).
// r255 (Carlos, 26-11): «estan fluctuando… 6,09 y a veces 6,08»: sin estimado especulativo; nunca baja.
// #8239 (Carlos, 14-12): fuera la base fija de 1 M: solo tokens medidos.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const js = readFileSync(new URL("./assets/consumos-velocimetro.js", import.meta.url), "utf8");
const html = readFileSync(new URL("./consumos.html", import.meta.url), "utf8");

function cargar(lsInicial = {}) {
  const store = { ...lsInicial };
  const w = {
    document: { readyState: "complete", getElementById: () => null, documentElement: { lang: "es" }, addEventListener() {} },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    Date, Math, Intl,
  };
  w.window = w;
  vm.runInNewContext(js, w);
  return { w, store };
}

test("reloj 2 = tokens hoy: aguja y cifra leen el acumulado en vivo (r231: acumulado propio, el odómetro es de ayer)", () => {
  assert.match(js, /Dial\.prototype\.pintaHoy = function \(o\)/);
  assert.match(js, /estado\.acT\.pon\(odoN, 'vg2:todos', tsRef\)/);
  assert.match(js, /valor: function \(\) \{ return estado\.acT\.valor\(\); \}/);
  assert.match(js, /if \(this\.vivoFn\) \{ var vv = this\.vivoFn\(\);/);
  assert.match(js, /T\('tokens hoy', 'tokens today'\)/);
  assert.match(js, /this\.rotuloEscala = 'TOKENS HOY';/);
});

test("con un proyecto elegido la aguja lleva su propio acumulado; los odómetros los pinta pintaOdosAyer tras cada repintado", () => {
  assert.match(js, /estado\.acP\.pon\(hoyP, 'vg2v:p:' \+ nombre, tsRef\)/);
  assert.match(js, /function pintaProyecto\(d, sin\) \{ pintaProyecto0\(d, sin\); pintaOdosAyer\(d, sin\); \}/);
  assert.match(js, /function pintaIzquierdo\(d, sin\) \{ var m = pintaIzquierdo0\(d, sin\); pintaOdosAyer\(d, sin\); return m; \}/);
});

test("acumulado del proyecto: escala de millones; tokensHoyVivo es determinista y sin estimado", () => {
  const { w } = cargar();
  const f = w.ConsumosVelocimetroAguja.tokensHoyVivo;
  const ahora = Date.parse("2026-11-26T11:00:00+01:00");
  assert.equal(f(4e6, ahora, ahora + 10_000), 4e6);
  assert.match(js, /function escalaHoy\(v\) \{ return escala\(\(Number\(v\) \|\| 0\) \* 1\.25 \/ 1\.5, 1e6\); \}/);
});

test("sin la línea «DeepAgents trabajando / abiertos» bajo Agentes", () => {
  assert.doesNotMatch(html, /vel-ag-nota|DeepAgents trabajando \/ abiertos/);
});

test("r255: tras 10 s y un refresco donde el medido no sube, tokens hoy NO baja jamás", () => {
  const { w } = cargar();
  const t0 = Date.parse("2026-11-26T11:00:00+01:00"), medido = 5_093_679;
  const ac = new w.ConsumosOdometro.Acumulado();
  ac.pon(medido, "vg2:todos", t0);
  assert.equal(ac.valor(t0), medido);
  assert.equal(ac.valor(t0 + 10_000), medido, "el paso del tiempo no infla ni reduce la cifra");
  ac.pon(medido, "vg2:todos", t0 + 10_000);
  assert.equal(ac.valor(t0 + 10_000), medido);
  // Caché de borde con un medido menor: se ignora la regresión (techo de sesión, no localStorage).
  ac.pon(medido - 20_000, "vg2:todos", t0 + 20_000);
  assert.equal(ac.valor(t0 + 20_000), medido);
});

test("r254: dos navegadores con distinto localStorage ven la misma cifra, que es la medida", () => {
  const AHORA = Date.parse("2026-11-26T11:00:00+01:00"), real = 4_720_000;
  const a = cargar({ "consumos.odo.v1": JSON.stringify({ dia: "2026-11-26", k: { "vg2:todos": 6_730_000 } }) });
  const b = cargar({});
  assert.equal(a.store["consumos.odo.v1"], undefined, "al cargar se borra el techo local antiguo");
  const ac1 = new a.w.ConsumosOdometro.Acumulado(), ac2 = new b.w.ConsumosOdometro.Acumulado();
  ac1.pon(real, "vg2:todos", AHORA - 15_000); ac2.pon(real, "vg2:todos", AHORA);
  assert.equal(ac1.valor(AHORA), real);
  assert.equal(ac2.valor(AHORA), real);
});

test("#8239: el día arranca en 0 y la cifra es exactamente lo medido (caso real: 3.756, no 1,00 M)", () => {
  const { w } = cargar();
  const f = w.ConsumosVelocimetroAguja.tokensHoyVivo;
  const medianoche = Date.parse("2026-12-14T00:00:00+01:00");
  assert.equal(f(0, medianoche, medianoche), 0);
  assert.equal(f(3756, medianoche, medianoche + 10_000), 3756);
  assert.equal(f(null, medianoche, medianoche), null, "sin medición no hay 0 inventado");
  assert.equal(f(4_720_000, medianoche - 60_000, medianoche), 0, "lo de ayer no pasa a hoy");
  assert.equal(w.ConsumosVelocimetroAguja.BASE_DIA_TOKENS, undefined);
  assert.doesNotMatch(js, /BASE_DIA_TOKENS|arranca el día en/);
  assert.match(js, /solo lo medido desde las 00:00/);
  assert.match(js, /localStorage\.removeItem\(LS_ODO\)/);
  assert.match(html, /consumos-velocimetro\.js\?v=20261214-8239-medido/);
});
