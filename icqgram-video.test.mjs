import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_VIDEO_BYTES,
  ASISTENTES_ICQ,
  buscarAsistenteIcq,
  esVideoArchivo,
  validarVideo,
  formatearDuracion,
  formatearTamano,
  parsearTiempo,
  parsearIntencionVideo,
  calcularDimensionesSalida,
  nombreArchivoProcesado,
  construirPayloadVideo,
  etiquetasVideo,
} from "./icqgram-video-lib.mjs";
import { textoEncargo, mensajeLimpio } from "./chat-hilo-lib.mjs";
import { onRequestPost, onRequestGet } from "./functions/api/chat/icqgram-archivo.js";

function fakeEnv() {
  const kvMap = new Map();
  const r2Map = new Map();
  return {
    RECORTE_KV: {
      async get(k, type) {
        const v = kvMap.get(k);
        if (v === undefined) return null;
        return type === "arrayBuffer" ? v : String(v);
      },
      async put(k, v) { kvMap.set(k, v); },
    },
    OJOS_R2: {
      async put(k, bytes) { r2Map.set(k, new Uint8Array(bytes)); },
      async get(k) {
        const b = r2Map.get(k);
        return b ? { async arrayBuffer() { return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } } : null;
      },
    },
    CONSUMOS_LECTURAS_TOKEN: "test-secret-key",
  };
}

test("validarVideo acepta MP4, MOV y WebM y rechaza vacíos, grandes o no-vídeo en ES y EN", () => {
  assert.equal(esVideoArchivo({ name: "demo.mp4", type: "video/mp4" }), true);
  assert.equal(esVideoArchivo({ name: "clip.mov", type: "" }), true);
  assert.equal(esVideoArchivo({ name: "nota.txt", type: "text/plain" }), false);

  assert.equal(validarVideo({ name: "demo.mp4", type: "video/mp4", size: 1024 }, "es").ok, true);
  assert.equal(validarVideo({ name: "clip.webm", type: "video/webm", size: 5000 }, "en").ok, true);

  const vacioEs = validarVideo({ name: "vacio.mp4", type: "video/mp4", size: 0 }, "es");
  assert.equal(vacioEs.ok, false);
  assert.match(vacioEs.error, /vacío/i);

  const grandeEn = validarVideo({ name: "largo.mp4", type: "video/mp4", size: MAX_VIDEO_BYTES + 1 }, "en");
  assert.equal(grandeEn.ok, false);
  assert.match(grandeEn.error, /20 MB/);

  const noVidEs = validarVideo({ name: "foto.png", type: "image/png", size: 1000 }, "es");
  assert.equal(noVidEs.ok, false);
  assert.match(noVidEs.error, /vídeo/i);

  const exe = validarVideo({ name: "malo.exe", type: "video/mp4", size: 1000 }, "es");
  assert.equal(exe.ok, false);
});

test("parsearIntencionVideo entiende recortar, adaptar y nueva versión en español e inglés", () => {
  assert.equal(parsearTiempo("0:06"), 6);
  assert.equal(parsearTiempo("1:02.5"), 62.5);
  assert.equal(parsearTiempo("4.5s"), 4.5);

  const r1 = parsearIntencionVideo("recórtalo de 0:02 a 0:06", { duracion: 12 });
  assert.deepEqual(r1, { accion: "recortar", inicio: 2, fin: 6 });

  const r2 = parsearIntencionVideo("trim from 1 to 4", { duracion: 10 });
  assert.deepEqual(r2, { accion: "recortar", inicio: 1, fin: 4 });

  const r3 = parsearIntencionVideo("primeros 5 segundos", { duracion: 20 });
  assert.deepEqual(r3, { accion: "recortar", inicio: 0, fin: 5 });

  assert.deepEqual(parsearIntencionVideo("adáptalo a vertical 9:16"), { accion: "adaptar", formato: "9:16" });
  assert.deepEqual(parsearIntencionVideo("make it square 1:1"), { accion: "adaptar", formato: "1:1" });
  assert.deepEqual(parsearIntencionVideo("versión horizontal 16:9"), { accion: "adaptar", formato: "16:9" });

  assert.deepEqual(parsearIntencionVideo("haz una nueva versión sin sonido"), { accion: "nueva_version", modo: "sin_sonido" });
  assert.deepEqual(parsearIntencionVideo("mute audio please"), { accion: "nueva_version", modo: "sin_sonido" });
  assert.deepEqual(parsearIntencionVideo("hazlo más rápido"), { accion: "nueva_version", modo: "velocidad", velocidad: 1.5 });
  assert.deepEqual(parsearIntencionVideo("cámara lenta"), { accion: "nueva_version", modo: "velocidad", velocidad: 0.75 });
  assert.deepEqual(parsearIntencionVideo("saca una portada"), { accion: "nueva_version", modo: "portada" });
  assert.deepEqual(parsearIntencionVideo("extract cover frame"), { accion: "nueva_version", modo: "portada" });
  assert.equal(parsearIntencionVideo("hola qué tal"), null);
});

test("calcularDimensionesSalida devuelve dimensiones pares y recorte centrado para 9:16, 1:1 y 16:9", () => {
  const v916 = calcularDimensionesSalida(1280, 720, "9:16", 720);
  assert.equal(v916.dw % 2, 0);
  assert.equal(v916.dh % 2, 0);
  assert.ok(v916.dh > v916.dw);
  assert.ok(v916.sx > 0);

  const sq = calcularDimensionesSalida(1280, 720, "1:1", 720);
  assert.equal(sq.dw, sq.dh);
  assert.equal(sq.dw, 720);

  const w169 = calcularDimensionesSalida(720, 1280, "16:9", 720);
  assert.ok(w169.dw > w169.dh);
  assert.ok(w169.sy > 0);
});

test("construirPayloadVideo, textoEncargo y mensajeLimpio entregan referencia y metadatos a consejero, agente y asistente", () => {
  assert.ok(ASISTENTES_ICQ.length >= 4);
  assert.equal(buscarAsistenteIcq("asist-admirito")?.nombre, "Admirito");

  const pCons = construirPayloadVideo({ tipo: "hilo", persona: "jobs" }, { id: "a".repeat(32), nombre: "demo.mp4", tipo: "video/mp4", bytes: 204800, duracion: 6 }, "Mira esto");
  assert.equal(pCons.destinoTipo, "hilo");
  assert.equal(pCons.persona, "jobs");
  assert.equal(pCons.adjunto.clase, "video");
  assert.match(pCons.adjunto.url, new RegExp("/api/chat/icqgram-archivo\\?id=a{32}"));

  const pAg = construirPayloadVideo({ tipo: "hilo", persona: "trinity" }, { id: "b".repeat(32), nombre: "bug.webm", tipo: "video/webm", bytes: 51200 });
  assert.equal(pAg.persona, "trinity");
  assert.match(pAg.texto, /bug.webm/);

  const pAs = construirPayloadVideo({ tipo: "asistente", persona: "creativo" }, { nombre: "clip.mp4", tipo: "video/mp4", bytes: 102400, duracion: 4, ancho: 640, alto: 360 }, "adáptalo a 9:16");
  assert.equal(pAs.destinoTipo, "asistente");
  assert.equal(pAs.adjunto.ancho, 640);

  const turno = { id: "m1", ts: "2027-01-02T13:30:00Z", canal: "win95", texto: "Mira el vídeo", adjunto: pCons.adjunto, privado: true };
  const enc = textoEncargo("jobs", [], turno, "https://www.admira.live", { completo: "Carlos Silva", corto: "Carlos" });
  assert.ok(enc.includes("video · demo.mp4 · video/mp4 · 200 KB"));
  assert.ok(enc.includes("/api/chat/icqgram-archivo?id=" + "a".repeat(32)));

  const limpio = mensajeLimpio("trinity", turno, "csilvasantin@gmail.com");
  assert.equal(limpio.adjunto.clase, "video");
  assert.equal(limpio.adjunto.nombre, "demo.mp4");
  assert.equal(limpio.adjunto.bytes, 204800);
});

test("icqgram-archivo sube y sirve un vídeo MP4 privado (sin acceso anónimo)", async () => {
  const env = fakeEnv();
  // Cabecera MP4 válida (ftypisom)
  const mp4Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00, 0x69, 0x73, 0x6f, 0x6d]);
  const reqPost = new Request("https://www.admira.live/api/chat/icqgram-archivo", {
    method: "POST",
    headers: {
      Authorization: "Bearer test-secret-key",
      Origin: "https://www.admira.live",
      "Content-Type": "video/mp4",
      "X-ICQGram-Nombre": encodeURIComponent("prueba-icq.mp4"),
    },
    body: mp4Bytes,
  });
  const resPost = await onRequestPost({ request: reqPost, env });
  assert.equal(resPost.status, 201);
  const d = await resPost.json();
  assert.equal(d.ok, true);
  assert.equal(d.adjunto.clase, "video");
  assert.equal(d.adjunto.tipo, "video/mp4");

  const resAnon = await onRequestGet({ request: new Request("https://www.admira.live/api/chat/icqgram-archivo?id=" + d.adjunto.id), env });
  assert.equal(resAnon.status, 401);

  const resOk = await onRequestGet({
    request: new Request("https://www.admira.live/api/chat/icqgram-archivo?id=" + d.adjunto.id, {
      headers: { Authorization: "Bearer test-secret-key" },
    }),
    env,
  });
  assert.equal(resOk.status, 200);
  assert.equal(resOk.headers.get("content-type"), "video/mp4");
});

test("etiquetasVideo y utilidades son bilingües ES/EN", () => {
  const es = etiquetasVideo("es");
  const en = etiquetasVideo("en");
  assert.equal(es.grupoAsistentes, "Asistentes Win95");
  assert.equal(en.grupoAsistentes, "Win95 Assistants");
  assert.notEqual(es.recortar, en.recortar);
  assert.notEqual(es.descargar, en.descargar);
  assert.equal(formatearDuracion(65), "1:05");
  assert.equal(formatearTamano(1536 * 1024, "es"), "1,5 MB");
  assert.equal(formatearTamano(1536 * 1024, "en"), "1.5 MB");
  assert.equal(nombreArchivoProcesado("mi clip.mp4", { accion: "adaptar", formato: "9:16" }, "webm"), "mi-clip-9x16.webm");
});
