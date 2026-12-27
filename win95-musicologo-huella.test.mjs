import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { SR_HUELLA, CUADROS_SEG, DENSIDAD_INDICE, picos, parejas, construirIndice, abrirIndice, buscarHuella, huellaSegura, huellaProbable, seguidorHuella } from "./win95-musicologo-huella-lib.mjs";

function azar(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/** Música sintética: notas con armónicos que cambian cada poco. */
function cancion(semilla, seg = 40) {
  const r = azar(semilla), x = new Float32Array(seg * SR_HUELLA);
  for (let t = 0; t < seg; t += 0.12 + r() * 0.15) {
    const f = 180 + r() * 1400, a = 0.2 + r() * 0.5, d = 0.15 + r() * 0.3;
    for (let i = Math.floor(t * SR_HUELLA), e = Math.min(x.length, i + d * SR_HUELLA), k = 0; i < e; i++, k++) {
      const env = a * Math.exp((-4 * k) / (d * SR_HUELLA));
      x[i] += env * (Math.sin((2 * Math.PI * f * k) / SR_HUELLA) + 0.5 * Math.sin((4 * Math.PI * f * k) / SR_HUELLA));
    }
  }
  return x;
}
const huella = (titulo, x) => ({ titulo, artista: "A", parejas: parejas(picos(x, DENSIDAD_INDICE.picos), DENSIDAD_INDICE.parejas), cuadros: Math.ceil((x.length / SR_HUELLA) * CUADROS_SEG) });
const uno = cancion(11), dos = cancion(22), idx = abrirIndice(construirIndice([huella("Uno", uno), huella("Dos", dos)]));

test("huella propia: reconoce un fragmento con ruido y dice en qué segundo va", () => {
  const r = azar(5), z = dos.slice(17 * SR_HUELLA, 22 * SR_HUELLA).map((v) => (v + (r() - 0.5) * 0.3) * 0.1);
  const h = buscarHuella(z, idx);
  assert.equal(h.titulo, "Dos");
  assert.ok(huellaSegura(h), JSON.stringify(h));
  assert.ok(Math.abs(h.segundo - 17) < 0.2);
});

test("huella propia: una canción que no está, el silencio y el ruido no dan ninguna", () => {
  const r = azar(9);
  for (const z of [cancion(33, 8), new Float32Array(6 * SR_HUELLA), Float32Array.from({ length: 6 * SR_HUELLA }, () => r() - 0.5)]) {
    const h = buscarHuella(z, idx);
    assert.ok(!huellaSegura(h) && !huellaProbable(h), JSON.stringify(h));
  }
});

test("huella propia: muchos votos en un solo tono no valen (ruido repetido)", () => {
  assert.equal(huellaSegura({ votos: 19, siguiente: 6, tonos: 1, segundos: 8 }), false);
  assert.equal(huellaProbable({ votos: 19, siguiente: 6, tonos: 3, segundos: 8 }), false);
});

test("huella propia: dos escuchas probables valen solo si avanzan con el reloj", () => {
  const p = (segundo) => ({ titulo: "X", votos: 7, siguiente: 3, tonos: 5, segundos: 3, segundo, dura: 4 });
  const a = seguidorHuella();
  assert.equal(a(p(50), 0), null);
  assert.equal(a(p(51), 1), null); // casi el mismo audio
  assert.ok(a(p(52.1), 2));
  const b = seguidorHuella();
  b(p(50), 0);
  assert.equal(b(p(50), 3), null); // no avanza: ruido repetido
});

test("huella propia: el índice publicado se abre y trae las canciones de la demo", { skip: !existsSync("huella/canciones.bin.gz") }, () => {
  const g = gunzipSync(readFileSync("huella/canciones.bin.gz"));
  const i = abrirIndice(g.buffer.slice(g.byteOffset, g.byteOffset + g.length));
  assert.ok(i.canciones.length > 100);
  assert.ok(i.canciones.some((c) => c.t === "Oh Yeah" && c.a === "Yello"));
  assert.ok(i.canciones.every((c) => c.t && c.a && c.h > c.d));
});
