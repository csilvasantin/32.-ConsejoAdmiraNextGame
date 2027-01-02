/**
 * Winamp (AdmirAmp) · canciones indexadas dentro de cada recopilatorio (24-12-2026, Carlos: «por defecto sale el conjunto de
 * canciones pero si pulso se despliegan las que ya hemos analizado y las puedo seleccionar directamente»).
 *
 * - Por defecto cada recopilatorio sigue siendo UNA línea, con un indicador «▸ N» si tiene canciones indexadas.
 * - Al pulsar «▸ N» se despliegan debajo sus canciones (nombre, artista y MM:SS–MM:SS); «▾» las pliega.
 * - Doble clic en la línea del recopilatorio: el conjunto desde el principio (como siempre).
 * - Clic / doble clic en una canción desplegada: carga el recopilatorio si hace falta y salta a su inicioSeg.
 * No cambia el orden ni los índices de CONFIG.tracks: las sub-filas son solo presentación.
 */
import { esRecopilatorio } from "./win95-musicologo-escucha-lib.mjs";
import { idContenidoDePista, etiquetaRango } from "./win95-musicologo-indice-lib.mjs";
import { indiceLocal, cargarTodos, alCambiarIndice } from "./win95-musicologo-indice-cliente.mjs";

const abiertos = new Set();
const H = () => window.Win95WinampIndiceHost || {};
let instalado = false;
let pendiente = 0;

const estilo = `
#plist .prow .ix{flex:none;margin-left:4px;padding:0 2px;color:#ffb000;font-weight:bold;cursor:pointer}
#plist .prow .ix:hover,#plist .prow.ixab .ix{color:#ffe44a}
#plist .prow-idx{height:12px;padding:0 8px 0 16px;display:flex;white-space:nowrap;min-width:0;overflow:hidden;box-sizing:border-box;color:#7fe07f;cursor:pointer}
#plist .prow-idx .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
#plist .prow-idx .d{padding-left:6px;color:#c8a64a}
#plist .prow-idx:hover{background:#003300}
#plist .prow-idx.sonando{color:#fff}
#plist .prow-idx.sonando .n::before{content:"► "}
`;

function duracionDe(i, t) {
  try { if (typeof H().trackDur === "function") { const d = Number(H().trackDur(i)); if (d > 0) return d; } } catch { /* noop */ }
  return Number(t && t.duration) || 0;
}

function cancionesDe(i, t) {
  if (!t) return null;
  const id = idContenidoDePista(t);
  if (!id) return null;
  const idx = indiceLocal(id);
  if (!idx || !idx.canciones.length) return null;
  if (idx.canciones.length < 2 && !esRecopilatorio(t, duracionDe(i, t))) return null;
  return { id, idx };
}

function saltarA(i, seg) {
  const PL = H().PL, A = H().A;
  if (!PL || typeof H().play !== "function") return false;
  const yaSuena = PL.cur === i && PL.state !== "stop" && A && A.el;
  if (!yaSuena) H().play(i);
  else if (PL.state === "pause" && typeof H().pause === "function") H().pause();
  const el = A && A.el;
  if (!el) return true;
  try { window.__winampSaltoUnidad = { i, seg: Math.max(0, Number(seg) || 0), at: Date.now() }; } catch { /* noop */ }
  const poner = () => { try { el.currentTime = Math.max(0, Number(seg) || 0); } catch { /* noop */ } if (el.paused) { const p = el.play(); if (p && p.catch) p.catch(() => {}); } };
  if (yaSuena || el.readyState >= 1) poner();
  else el.addEventListener("loadedmetadata", poner, { once: true });
  // play() pone currentTime = 0 y la reanudación puede moverlo: se reafirma un instante después.
  setTimeout(poner, 350);
  return true;
}

function segundoActual() {
  try { return typeof H().elapsed === "function" ? Number(H().elapsed()) || 0 : 0; } catch { return 0; }
}

export function decorarListaWinamp() {
  const box = document.querySelector("#plist");
  const CONFIG = H().CONFIG, PL = H().PL;
  if (!box || !CONFIG || !Array.isArray(CONFIG.tracks) || !PL) return;
  box.querySelectorAll(".prow-idx").forEach((e) => e.remove());
  const filas = Array.from(box.querySelectorAll(":scope > .prow"));
  const t = segundoActual();
  filas.forEach((fila, i) => {
    const pista = CONFIG.tracks[i];
    const info = cancionesDe(i, pista);
    const viejo = fila.querySelector(".ix");
    if (viejo) viejo.remove();
    fila.classList.remove("ixab");
    if (!info) return;
    const abierto = abiertos.has(info.id);
    const b = document.createElement("span");
    b.className = "ix";
    b.setAttribute("role", "button");
    b.setAttribute("aria-expanded", abierto ? "true" : "false");
    b.textContent = (abierto ? "▾ " : "▸ ") + info.idx.canciones.length;
    b.title = abierto ? "Plegar las canciones indexadas" : "Desplegar las " + info.idx.canciones.length + " canciones ya indexadas";
    const alternar = (e) => {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (abiertos.has(info.id)) abiertos.delete(info.id); else abiertos.add(info.id);
      decorarListaWinamp();
    };
    b.addEventListener("pointerdown", (e) => e.stopPropagation());
    b.addEventListener("click", alternar);
    b.addEventListener("dblclick", alternar);
    fila.insertBefore(b, fila.querySelector(".d"));
    fila.classList.toggle("ixab", abierto);
    if (!abierto) return;
    let despues = fila;
    info.idx.canciones.forEach((c, k) => {
      const s = document.createElement("div");
      s.className = "prow-idx";
      s.dataset.pista = String(i);
      s.dataset.cancion = String(k);
      s.dataset.inicio = String(c.inicioSeg);
      const n = document.createElement("span"); n.className = "n";
      n.textContent = (i + 1) + "." + (k + 1) + " " + (c.titulo || "") + (c.artista ? " — " + c.artista : "");
      const d = document.createElement("span"); d.className = "d";
      d.textContent = etiquetaRango(c);
      s.append(n, d);
      s.title = n.textContent + " · " + etiquetaRango(c) + " · clic para reproducir desde " + etiquetaRango(c).split("–")[0];
      const sonando = PL.cur === i && PL.state !== "stop" && t + 0.25 >= c.inicioSeg && (c.finSeg == null || t < c.finSeg);
      s.classList.toggle("sonando", sonando);
      const ir = (e) => { e.preventDefault(); e.stopPropagation(); saltarA(i, c.inicioSeg); setTimeout(programar, 500); };
      s.addEventListener("pointerdown", (e) => e.stopPropagation());
      s.addEventListener("click", ir);
      s.addEventListener("dblclick", ir);
      despues.after(s);
      despues = s;
    });
  });
  try { if (window.Win95WinampUnidades && typeof window.Win95WinampUnidades.pintar === 'function') window.Win95WinampUnidades.pintar(); } catch { /* noop */ }
}

function programar() {
  if (pendiente) return;
  pendiente = setTimeout(() => { pendiente = 0; decorarListaWinamp(); }, 30);
}

export function instalarIndiceWinamp() {
  if (instalado || typeof document === "undefined") return;
  const box = document.querySelector("#plist");
  if (!box) return;
  instalado = true;
  if (!document.querySelector("#indiceWinampEstilo")) {
    const st = document.createElement("style");
    st.id = "indiceWinampEstilo";
    st.textContent = estilo;
    document.head.appendChild(st);
  }
  new MutationObserver((muts) => {
    if (muts.some((m) => Array.from(m.addedNodes).some((n) => n.classList && n.classList.contains("prow")))) programar();
  }).observe(box, { childList: true });
  alCambiarIndice(() => programar());
  window.addEventListener("admira-musicologo-indice", () => programar());
  setInterval(() => { if (abiertos.size && box.querySelector(".prow-idx")) decorarListaWinamp(); }, 2000);
  decorarListaWinamp();
  void cargarTodos().then(() => programar());
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => instalarIndiceWinamp());
  else instalarIndiceWinamp();
}
