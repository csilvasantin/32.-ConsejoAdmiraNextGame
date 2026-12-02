// Netscape de Win95: la conexión (cuando no está online) muestra el vídeo «Dialing Progress» con su sonido, sin controles ni marco de YouTube.
// Encargo de Carlos t704u (02-12-2026): Short vCruM_HL1I8, recortado a la ventana. node --test win95-netscape-dialing-progress.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

function fuente(nombre) {
  const i = html.search(new RegExp("(async )?function " + nombre + "\\("));
  assert.ok(i >= 0, "falta " + nombre);
  let d = 0, j = html.indexOf("{", i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === "{") d++;
    else if (html[k] === "}" && --d === 0) return html.slice(i, k + 1);
  }
  throw new Error("sin cierre " + nombre);
}

test("el asset es un MP4 H.264 + AAC y pesa poco", () => {
  const f = join(raiz, "windows95/media/dialing-progress.mp4");
  const b = readFileSync(f);
  assert.equal(b.subarray(4, 8).toString(), "ftyp");
  assert.ok(b.includes(Buffer.from("avc1")), "pista H.264");
  assert.ok(b.includes(Buffer.from("mp4a")), "pista de audio AAC");
  assert.ok(statSync(f).size < 400 * 1024, "tamaño razonable");
});

test("#dun lleva el vídeo sin controles, sin marco de YouTube y con la X sobre el vídeo", () => {
  const dun = html.slice(html.indexOf('<div id="dun"'), html.indexOf('id="dunVid"'));
  const v = /<video id="dunVideo"[^>]*>/.exec(html)[0];
  assert.match(v, /src="\/windows95\/media\/dialing-progress\.mp4"/);
  assert.doesNotMatch(v, /\bcontrols(\s|>|=)/);
  assert.doesNotMatch(html, /youtube\.com\/embed[^"']*dialing/i);
  assert.match(html, /id="dunVx"/);
  assert.match(html, /qs\('#dunVx'\)\.addEventListener\('click',cancelDial\)/);
  assert.match(html, /vCruM_HL1I8/);
  assert.doesNotMatch(html, /t-lEezejkPM/);
  assert.ok(dun.includes("dunCancel"), "el diálogo de fallback sigue ahí");
});

function montar({ play }) {
  const log = [];
  const el = () => ({ style: {}, classList: { toggle(c, on) { this[c] = !!on; } } });
  const dun = el(), vid = {
    listeners: {}, muted: false, volume: 1, currentTime: 0, duration: 6.24, paused: true,
    addEventListener(e, f) { this.listeners[e] = f; }, removeEventListener(e) { delete this.listeners[e]; },
    pause() { this.paused = true; log.push("pause"); }, play() { this.paused = false; log.push("play"); return play(this); },
  };
  const st = {};
  const BR = { dialId: 0, dialing: false, online: false, open: true, pend: null };
  const ctx = {
    BR, SYSVOL: { v: 0.8, muted: false }, PAGES: { home: {} }, DUNV: undefined, setTimeout, clearTimeout, isFinite,
    qs: (s) => (s === "#dun" ? dun : s === "#dunVideo" ? vid : s === "#dunSt" ? st : s === "#brw" ? el() : el()),
    clamp: (x, a, b) => Math.min(b, Math.max(a, x)), focusWin() {}, brStatus: (t) => log.push("status:" + t),
    sfxModem: () => log.push("sfxModem"), sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5))),
    brGo: (k) => log.push("brGo:" + k), console,
  };
  vm.createContext(ctx);
  vm.runInContext("var DUNV={fin:null};" + ["dunVideoPlay", "dunVideoStop", "dunMode", "dialUp", "cancelDial"].map(fuente).join("\n"), ctx);
  return { ctx, log, vid, dun, BR, st };
}

test("con vídeo: play() sin sfxModem, al terminar queda online y entra en la página", async () => {
  const m = montar({ play: (v) => { setTimeout(() => { v.listeners.playing?.(); setTimeout(() => v.listeners.ended?.(), 20); }, 5); return Promise.resolve(); } });
  await vm.runInContext("dialUp()", m.ctx);
  assert.ok(m.log.includes("play"));
  assert.ok(!m.log.includes("sfxModem"), "el sonido es el del vídeo");
  assert.equal(m.vid.volume, 0.8);
  assert.equal(m.BR.online, true);
  assert.equal(m.BR.dialing, false);
  assert.equal(m.dun.style.display, "none");
  assert.ok(m.log.includes("brGo:home"));
});

test("si el navegador bloquea el sonido: fallback al diálogo y módem sintético", async () => {
  const m = montar({ play: () => Promise.reject(new Error("NotAllowedError")) });
  await vm.runInContext("dialUp()", m.ctx);
  assert.ok(m.log.includes("sfxModem"));
  assert.equal(m.dun.classList.dunv, false);
  assert.equal(m.dun.style.left, "180px");
  assert.equal(m.BR.online, true);
  assert.ok(m.log.includes("brGo:home"));
});

test("Cancelar detiene el vídeo y no deja Netscape online", async () => {
  const m = montar({ play: (v) => { setTimeout(() => v.listeners.playing?.(), 5); return Promise.resolve(); } });
  const p = vm.runInContext("dialUp()", m.ctx);
  await new Promise((r) => setTimeout(r, 30));
  vm.runInContext("cancelDial()", m.ctx);
  await p;
  assert.ok(m.log.includes("pause"));
  assert.equal(m.vid.currentTime, 0);
  assert.equal(m.BR.online, false);
  assert.equal(m.BR.dialing, false);
  assert.equal(m.dun.style.display, "none");
  assert.ok(!m.log.includes("brGo:home"));
});

test("closeBrowser para el vídeo y openBrowser sigue marcando si no está online", () => {
  assert.match(fuente("closeBrowser"), /BR\.dialId\+\+; dunVideoStop\(\);/);
  assert.match(fuente("openBrowser"), /else if\(!BR\.dialing\) dialUp\(\)/);
  assert.ok(!/localStorage/.test(fuente("dialUp")), "no es una «primera vez de la vida»");
});
