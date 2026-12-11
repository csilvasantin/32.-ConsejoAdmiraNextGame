import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as L from "./win95-netscape-importar-lib.mjs";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "windows95/index.html"), "utf8");

test("YouTube → handoff de AdmiraStudioImporter con la URL ORIGINAL (no el embed, sin tiempo ni lista)", () => {
  for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=43s&list=PLx", "https://youtu.be/dQw4w9WgXcQ?t=5", "https://www.youtube.com/shorts/dQw4w9WgXcQ", "https://m.youtube.com/watch?v=dQw4w9WgXcQ"]) {
    const p = L.planImportacion(u);
    assert.equal(p.tipo, "youtube", u);
    assert.equal(p.id, "dQw4w9WgXcQ");
    const d = new URL(p.destino);
    assert.equal(d.origin + d.pathname, "https://www.admira.studio/stock.html");
    assert.equal(d.searchParams.get("importSource"), "chrome");
    assert.equal(d.searchParams.get("importUrl"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    assert.equal(d.searchParams.get("importFormat"), "video");
    assert.equal(d.searchParams.get("importAutostart"), "1");
    assert.match(d.searchParams.get("importTags"), /win95/);
    assert.doesNotMatch(p.destino, /nocookie|embed/);
  }
});

test("otras webs → /importar-enlace sin autostart; YouTube sin vídeo, admira y no-http → nada que importar con motivo", () => {
  const e = L.planImportacion("https://example.com/video?x=1");
  assert.equal(e.tipo, "enlace");
  const d = new URL(e.destino);
  assert.equal(d.origin + d.pathname, "https://www.admira.studio/importar-enlace/");
  assert.equal(d.searchParams.get("importUrl"), "https://example.com/video?x=1");
  assert.equal(d.searchParams.get("importAutostart"), null);
  for (const u of ["https://www.youtube.com/", "https://www.admira.live/x", "about:blank", "javascript:alert(1)", "", "no es url"]) {
    const p = L.planImportacion(u); assert.equal(p.tipo, "", u); assert.ok(p.motivo.length > 10, u);
  }
});

test("avisos: solo de admira.studio, con la forma esperada y el mismo vídeo", () => {
  const ok = { source: "admira-studio-importer", type: "start", videoId: "dQw4w9WgXcQ" };
  assert.equal(L.esAviso("https://www.admira.studio", ok, "dQw4w9WgXcQ"), true);
  assert.equal(L.esAviso("https://admira.studio", ok), true);
  assert.equal(L.esAviso("https://evil.example", ok, "dQw4w9WgXcQ"), false);
  assert.equal(L.esAviso("https://www.admira.studio", ok, "aaaaaaaaaaa"), false);
  assert.equal(L.esAviso("https://www.admira.studio", { ...ok, source: "otro" }), false);
  assert.equal(L.esAviso("https://www.admira.studio", { ...ok, type: "x" }), false);
});

test("fases: enviado → sesión → importando → en Stock con enlace a la pieza; error con motivo; final no retrocede", () => {
  const plan = L.planImportacion("https://youtu.be/dQw4w9WgXcQ");
  let e = L.nueva(plan, 1000);
  assert.equal(e.fase, "enviado");
  e = L.aplicarAviso(e, { type: "session", sesion: true, videoId: e.id }); assert.equal(e.fase, "sesion");
  e = L.aplicarAviso(e, { type: "start", videoId: e.id, formato: "video" }); assert.equal(e.fase, "importando");
  e = L.aplicarAviso(e, { type: "session", sesion: true, videoId: e.id }); assert.equal(e.fase, "importando", "session tardío no retrocede");
  e = L.aplicarAviso(e, { type: "result", ok: true, id: "abc123XYZ", videoId: e.id });
  assert.equal(e.fase, "enstock"); assert.equal(L.urlPieza(e), "https://www.admira.studio/stock.html?type=video&highlight=abc123XYZ");
  assert.match(L.textoFase(e), /✓ Importado/);
  assert.equal(L.aplicarAviso(e, { type: "result", ok: false, error: "x", videoId: e.id }).fase, "enstock", "un resultado OK no se pisa");
  const f = L.aplicarAviso(L.nueva(plan, 0), { type: "result", ok: false, reason: "sesion", videoId: plan.id });
  assert.equal(f.fase, "error"); assert.match(f.error, /iniciar sesión/); assert.equal(L.urlPieza(f), "");
  const g = L.aplicarAviso(L.nueva(plan, 0), { type: "result", ok: false, reason: "importacion", error: "Video unavailable", videoId: plan.id });
  assert.match(L.textoFase(g), /Video unavailable/);
});

test("nunca en silencio: ventana bloqueada, sin aviso a tiempo y ventana cerrada se dicen tal cual", () => {
  const plan = L.planImportacion("https://youtu.be/dQw4w9WgXcQ");
  assert.equal(L.bloqueada(L.nueva(plan, 0)).fase, "bloqueada");
  assert.match(L.textoFase(L.bloqueada(L.nueva(plan, 0))), /bloqueó la ventana/);
  const e = L.nueva(plan, 0);
  assert.equal(L.alPasarElTiempo(e, 1000).fase, "enviado");
  assert.equal(L.alPasarElTiempo(e, L.ESPERA_AVISO_MS + 1).fase, "sinaviso");
  assert.match(L.textoFase(L.alPasarElTiempo(e, L.ESPERA_AVISO_MS + 1)), /no ha avisado/);
  assert.equal(L.ventanaCerrada(e).fase, "error");
  const en = L.aplicarAviso(L.aplicarAviso(e, { type: "start", videoId: e.id }), { type: "result", ok: true, id: "a1", videoId: e.id });
  assert.equal(L.ventanaCerrada(en).fase, "enstock");
  assert.match(L.textoFase(L.nueva(L.planImportacion("https://example.com/x"), 0)), /Importar en Stock/);
});

test("Win95 cableado: botón, menú Archivo, panel, aviso con origen verificado y lib importada", () => {
  assert.match(html, /id="brImpBtn"/);
  assert.match(html, /l:'Importar a admira\.studio…'/);
  assert.match(html, /id="brImp"/);
  assert.match(html, /L\.esAviso\(ev\.origin,ev\.data,BRI\.est\.id\)/);
  assert.match(html, /win95-netscape-importar-lib\.mjs/);
  assert.match(html, /window\.open\(plan\.destino,L\.VENTANA_IMPORTADOR\)/);
});
