// Encargo #8078 (2-dic-2026): #AdmiraMediaPlayer traducida a «#admirador» en el Stock. El Media Player de Win95 la
// acepta igual, con alias en minúsculas y sin #: admiramediaplayer, admira-media-player y admirador.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("./windows95/apps/mediaplayer.js", import.meta.url), "utf8");
const pick = (re, name) => { const m = src.match(re); assert.ok(m, name); return m[0]; };

test("mpIsMediaTag acepta los alias del Admira Media Player", () => {
  const f = new Function(pick(/function mpIsMediaTag\(tag\)\{[\s\S]*?\n\}\n/, "mpIsMediaTag") + "return mpIsMediaTag;")();
  for (const t of ["AdmiraMediaPlayer", "#admiramediaplayer", "admira-media-player", "#Admira-Media-Player", "admira media player", "admirador", "#Admirador", "win95"]) assert.equal(f(t), true, t);
  for (const t of ["winamp", "admira", "admiradora", "admiranext05"]) assert.equal(f(t), false, t);
});

test("mpNormTag lleva los alias a admiramediaplayer", () => {
  const f = new Function(pick(/var MP_TAG_ALIAS=\{[^\n]*\n/, "alias") + pick(/function mpNormTag\(t\)\{[^\n]*\n/, "mpNormTag") + "return mpNormTag;")();
  for (const t of ["#AdmiraMediaPlayer", "admira-media-player", "Admira Media Player", "#admirador"]) assert.equal(f(t), "admiramediaplayer", t);
  assert.equal(f("#WindowsMediaPlayer"), "windowsmediaplayer");
});
