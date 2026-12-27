#!/usr/bin/env node
/**
 * Construye el índice de la huella acústica propia con la música del Stock (tools/huella-fuentes.json).
 *   node tools/huella-indice.mjs [--cache <carpeta>]
 * Necesita ffmpeg. Una canción que ya está (misma grabación en otra recopilación) se detecta por su huella y no se repite.
 * Tras regenerarlo hay que subir HUELLA_VERSION en win95-musicologo-huella-cliente.mjs.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { SR_HUELLA, CUADROS_SEG, DENSIDAD_INDICE, picos, parejas, construirIndice, abrirIndice, buscarHuella } from "../win95-musicologo-huella-lib.mjs";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const i = process.argv.indexOf("--cache");
const cache = i > 0 ? process.argv[i + 1] : join(tmpdir(), "huella-indice");
mkdirSync(cache, { recursive: true });
const { fuentes } = JSON.parse(readFileSync(join(raiz, "tools/huella-fuentes.json"), "utf8"));
const ejecuta = promisify(execFile);

async function audio(f) {
  const ruta = join(cache, f.id + ".f32");
  if (!existsSync(ruta)) await ejecuta("ffmpeg", ["-v", "error", "-y", "-i", f.url, "-vn", "-ac", "1", "-ar", String(SR_HUELLA), "-f", "f32le", ruta]);
  const b = readFileSync(ruta);
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + Math.floor(b.length / 4) * 4));
}

const cola = [...fuentes];
await Promise.all([1, 2, 3, 4].map(async () => { while (cola.length) { const f = cola.shift(); await audio(f).then(() => 0); } }));

const canciones = [];
const repetidas = [];
for (const f of fuentes) {
  const pcm = await audio(f);
  const idx = canciones.length ? abrirIndice(construirIndice(canciones)) : null;
  f.canciones.forEach(([ini, titulo, artista], n) => {
    const fin = Math.min(n + 1 < f.canciones.length ? f.canciones[n + 1][0] : f.hasta || Infinity, pcm.length / SR_HUELLA);
    const trozo = pcm.subarray(Math.round(ini * SR_HUELLA), Math.round(fin * SR_HUELLA));
    if (idx) {
      const dur = trozo.length / SR_HUELLA;
      const ya = [0.25, 0.4, 0.6, 0.75].map((p) => buscarHuella(trozo.subarray(Math.round(dur * p * SR_HUELLA), Math.round((dur * p + 8) * SR_HUELLA)), idx)).filter((r) => r && r.votos >= 40);
      if (ya.length >= 3 && ya.every((r) => r.titulo === ya[0].titulo)) { repetidas.push(titulo + " — " + artista + "  =  " + ya[0].titulo + " — " + ya[0].artista); return; }
    }
    canciones.push({ titulo, artista, parejas: parejas(picos(trozo, DENSIDAD_INDICE.picos), DENSIDAD_INDICE.parejas), cuadros: Math.ceil((trozo.length / SR_HUELLA) * CUADROS_SEG) });
  });
}
const buf = construirIndice(canciones);
mkdirSync(join(raiz, "huella"), { recursive: true });
const gz = gzipSync(Buffer.from(buf), { level: 9 });
writeFileSync(join(raiz, "huella/canciones.bin.gz"), gz);
console.log("repetidas (" + repetidas.length + "):\n  " + repetidas.join("\n  "));
console.log(canciones.length + " canciones · " + (gz.length / 1e6).toFixed(1) + " MB comprimido");
