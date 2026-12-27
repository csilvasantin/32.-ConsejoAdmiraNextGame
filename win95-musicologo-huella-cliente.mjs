/** Huella acústica propia en el navegador: descarga el índice una vez y compara aquí; el audio no sale del equipo. */
import { abrirIndice, buscarHuella, SR_HUELLA } from "./win95-musicologo-huella-lib.mjs?v=20261227-h2";
import { submuestrear } from "./win95-musicologo-escucha-lib.mjs?v=20261227-b4";

export const HUELLA_VERSION = "20261227-1";
let promesa = null, indice = null;

export function prepararHuella() {
  if (!promesa) {
    promesa = (async () => {
      const r = await fetch("/huella/canciones.bin.gz?v=" + HUELLA_VERSION, { credentials: "same-origin" });
      if (!r.ok) throw new Error("huella " + r.status);
      const b = new Uint8Array(await r.arrayBuffer());
      // Según el servidor puede llegar ya descomprimido.
      const plano = b[0] === 0x1f && b[1] === 0x8b
        ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()
        : b.buffer;
      indice = abrirIndice(plano);
      return indice;
    })().catch(() => { setTimeout(() => { promesa = null; }, 60000); return null; }); // sin índice se sigue por la letra
  }
  return promesa;
}

export const huellaLista = () => !!indice;

/** Compara los últimos `segundos` de lo grabado. Null si el índice aún no está o no hay coincidencia. */
export function reconocerHuella(g, segundos = 8) {
  if (!indice || !g || !g.muestras) return null;
  const n = Math.min(g.muestras.length, Math.round(segundos * g.sampleRate));
  return buscarHuella(submuestrear(g.muestras.subarray(g.muestras.length - n), g.sampleRate, SR_HUELLA), indice);
}
