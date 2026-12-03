// Lógica pura del Winamp virtual (AdmirAmp) de admira.live/windows95:
// imán/acoplamiento de los 3 bloques, escalado del interior y ecualizador.
// El page script de windows95/index.html sigue las mismas reglas.

export const MAGNET_THRESHOLD = 16;
export const AMP_IDS = ["amp", "eqw", "plw"];
export const AMP_DESIGN = {
  amp: { w: 275, h: 116 },
  eqw: { w: 275, h: 116 },
  plw: { w: 275, h: 150 },
};

export const EQ_FREQS = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];
export const EQ_LABELS = ["60", "170", "310", "600", "1K", "3K", "6K", "12K", "14K", "16K"];
export const EQ_Q = 1.4;
export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;

/** Presets clásicos (10 bandas, dB). */
export const EQ_PRESETS = [
  ["PLANO", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  ["ROCK", [8, 5, -5, -8, -3, 4, 9, 11, 11, 11]],
  ["POP", [-2, 5, 7, 8, 5, 0, -2, -2, -2, -2]],
  ["CLÁSICA", [0, 0, 0, 0, 0, 0, -3, -4, -4, -5]],
  ["CLUB", [0, 0, 4, 6, 6, 6, 4, 0, 0, 0]],
  ["GRAVES", [10, 10, 10, 5, 1, -4, -8, -10, -11, -11]],
  ["AGUDOS", [-10, -10, -8, -4, 0, 5, 9, 11, 12, 12]],
  ["TECHNO", [8, 6, 0, -6, -5, 0, 8, 10, 10, 9]],
  ["SUAVE", [-2, 0, 2, 3, 4, 5, 4, 2, 1, 0]],
];

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function clampDb(db) {
  return clamp(Number(db) || 0, EQ_MIN_DB, EQ_MAX_DB);
}

/** Slider vertical 0 (arriba, +12 dB) … 1 (abajo, -12 dB). */
export function sliderToDb(v) {
  return clampDb(12 - 24 * clamp(Number(v) || 0, 0, 1));
}

export function dbToSlider(db) {
  return clamp((12 - clampDb(db)) / 24, 0, 1);
}

export function preGainFromDb(db, on) {
  if (!on) return 1;
  return Math.pow(10, clampDb(db) / 20);
}

export function bandGains(values, on) {
  const src = Array.isArray(values) ? values : [];
  const out = [];
  for (let i = 0; i < 10; i++) out.push(on ? clampDb(src[i]) : 0);
  return out;
}

export function eqCurveValues(values, on) {
  return bandGains(values, on);
}

export function nextPresetIndex(i, len = EQ_PRESETS.length) {
  const n = Math.max(1, len | 0);
  return ((Number(i) || 0) + 1 + n) % n;
}

export function presetByName(name) {
  const n = String(name || "").trim().toUpperCase();
  return EQ_PRESETS.find((p) => p[0] === n) || null;
}

export function box(id, l, t, w, h) {
  const left = Number(l) || 0;
  const top = Number(t) || 0;
  const width = Math.max(1, Number(w) || 0);
  const height = Math.max(1, Number(h) || 0);
  return { id, l: left, t: top, w: width, h: height, r: left + width, b: top + height };
}

export function placeAgainst(parent, child, side, align = 0) {
  const p = parent;
  const pr = p.r != null ? p.r : p.l + p.w;
  const pb = p.b != null ? p.b : p.t + p.h;
  if (side === "bottom") return { l: p.l + align, t: pb };
  if (side === "top") return { l: p.l + align, t: p.t - child.h };
  if (side === "right") return { l: pr, t: p.t + align };
  if (side === "left") return { l: p.l - child.w, t: p.t + align };
  return { l: child.l, t: child.t };
}

export function snapWindow(moving, others, threshold = MAGNET_THRESHOLD) {
  const orig = box(moving.id, moving.l, moving.t, moving.w, moving.h);
  const list = Array.isArray(others) ? others : [];
  let bestDock = null;
  let bestDist = threshold + 0.0001;
  let snappedL = orig.l;
  let snappedT = orig.t;

  for (const raw of list) {
    if (!raw || raw.id === orig.id) continue;
    const o = box(raw.id, raw.l, raw.t, raw.w, raw.h);
    const overlapX = Math.min(orig.r, o.r) - Math.max(orig.l, o.l);
    const overlapY = Math.min(orig.b, o.b) - Math.max(orig.t, o.t);
    const candidates = [];
    if (overlapX > -threshold) {
      candidates.push({ side: "bottom", dist: orig.t - o.b, l: orig.l, t: o.b });
      candidates.push({ side: "top", dist: orig.b - o.t, l: orig.l, t: o.t - orig.h });
    }
    if (overlapY > -threshold) {
      candidates.push({ side: "right", dist: orig.l - o.r, l: o.r, t: orig.t });
      candidates.push({ side: "left", dist: orig.r - o.l, l: o.l - orig.w, t: orig.t });
    }
    for (const c of candidates) {
      const d = Math.abs(c.dist);
      if (d <= threshold && d < bestDist) {
        bestDist = d;
        bestDock = { parentId: o.id, side: c.side, align: 0 };
        snappedL = c.l;
        snappedT = c.t;
      }
    }
  }

  if (bestDock) {
    const o = box(
      bestDock.parentId,
      list.find((x) => x && x.id === bestDock.parentId).l,
      list.find((x) => x && x.id === bestDock.parentId).t,
      list.find((x) => x && x.id === bestDock.parentId).w,
      list.find((x) => x && x.id === bestDock.parentId).h,
    );
    if (bestDock.side === "bottom" || bestDock.side === "top") {
      if (Math.abs(snappedL - o.l) <= threshold) snappedL = o.l;
      else if (Math.abs(snappedL + orig.w - o.r) <= threshold) snappedL = o.r - orig.w;
      bestDock.align = snappedL - o.l;
    } else {
      if (Math.abs(snappedT - o.t) <= threshold) snappedT = o.t;
      else if (Math.abs(snappedT + orig.h - o.b) <= threshold) snappedT = o.b - orig.h;
      bestDock.align = snappedT - o.t;
    }
  }

  return { l: snappedL, t: snappedT, dock: bestDock };
}

export function descendants(docks, rootId) {
  const out = [];
  const seen = new Set([rootId]);
  function walk(parent) {
    for (const [child, d] of Object.entries(docks || {})) {
      if (d && d.parentId === parent && !seen.has(child)) {
        seen.add(child);
        out.push(child);
        walk(child);
      }
    }
  }
  walk(rootId);
  return out;
}

export function connectedCluster(docks, id) {
  const graph = {};
  function add(a, b) {
    if (!a || !b) return;
    (graph[a] ||= new Set()).add(b);
    (graph[b] ||= new Set()).add(a);
  }
  for (const [child, d] of Object.entries(docks || {})) {
    if (d && d.parentId) add(child, d.parentId);
  }
  const out = [];
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const n = stack.pop();
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
    for (const m of graph[n] || []) stack.push(m);
  }
  return out;
}

function wouldCycle(docks, id) {
  const seen = new Set();
  let cur = id;
  while (docks[cur] && docks[cur].parentId) {
    if (seen.has(cur)) return true;
    seen.add(cur);
    cur = docks[cur].parentId;
    if (cur === id) return true;
  }
  return false;
}

export function undock(docks, id) {
  const next = { ...(docks || {}) };
  delete next[id];
  return next;
}

export function setDock(docks, id, dock) {
  const next = { ...(docks || {}) };
  if (!id) return next;
  if (!dock || !dock.parentId || dock.parentId === id) {
    delete next[id];
    return next;
  }
  next[id] = { parentId: dock.parentId, side: dock.side, align: Number(dock.align) || 0 };
  if (wouldCycle(next, id)) delete next[id];
  return next;
}

export function moveGroup(positions, id, l, t, docks, mode = "cluster") {
  const cur = positions[id];
  if (!cur) return positions;
  const dx = l - cur.l;
  const dy = t - cur.t;
  const ids = mode === "cluster" ? connectedCluster(docks, id) : [id, ...descendants(docks, id)];
  const next = { ...positions };
  for (const k of ids) {
    const p = next[k];
    if (!p) continue;
    const nl = k === id ? l : p.l + dx;
    const nt = k === id ? t : p.t + dy;
    next[k] = box(k, nl, nt, p.w, p.h);
  }
  return next;
}

export function reflowDocks(positions, docks) {
  const next = { ...positions };
  const placed = new Set(Object.keys(positions).filter((id) => !docks || !docks[id]));
  let guard = 0;
  while (placed.size < Object.keys(next).length && guard++ < 20) {
    let progress = false;
    for (const [child, d] of Object.entries(docks || {})) {
      if (placed.has(child) || !next[child] || !d || !next[d.parentId]) continue;
      if (!placed.has(d.parentId) && docks[d.parentId]) continue;
      const p = next[d.parentId];
      const c = next[child];
      const pos = placeAgainst(p, c, d.side, d.align || 0);
      next[child] = box(child, pos.l, pos.t, c.w, c.h);
      placed.add(child);
      progress = true;
    }
    if (!progress) break;
  }
  return next;
}

export function initialAmpLayout(originL = 182, originT = 16, sizes = AMP_DESIGN) {
  const amp = box("amp", originL, originT, sizes.amp.w, sizes.amp.h);
  const eqw = box("eqw", originL, amp.b, sizes.eqw.w, sizes.eqw.h);
  const plw = box("plw", originL, eqw.b, sizes.plw.w, sizes.plw.h);
  return {
    positions: { amp, eqw, plw },
    docks: {
      eqw: { parentId: "amp", side: "bottom", align: 0 },
      plw: { parentId: "eqw", side: "bottom", align: 0 },
    },
  };
}

function numOr(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Caja de una ventana AdmirAmp. Si está oculta, offsetLeft/Width son 0;
 * hay que usar left/top/width/height del estilo para no saltar a (0,0).
 */
export function ampLayoutBox(id, raw = {}, sizes = AMP_DESIGN) {
  const fallbackW = (sizes[id] && sizes[id].w) || 275;
  const fallbackH = (sizes[id] && sizes[id].h) || 116;
  const hidden = !!raw.hidden;
  const offsetW = numOr(raw.offsetW, 0);
  const offsetH = numOr(raw.offsetH, 0);
  const useStyle = hidden || offsetW < 1 || offsetH < 1;
  const l = useStyle ? numOr(raw.styleL, numOr(raw.offsetL, 0)) : numOr(raw.offsetL, 0);
  const t = useStyle ? numOr(raw.styleT, numOr(raw.offsetT, 0)) : numOr(raw.offsetT, 0);
  const w = useStyle ? (numOr(raw.styleW, 0) || offsetW || fallbackW) : offsetW;
  const h = useStyle ? (numOr(raw.styleH, 0) || offsetH || fallbackH) : offsetH;
  return box(id, l, t, w, h);
}

/** Ancestro visible para reflow: si el padre está oculto, sube hasta WINAMP. */
export function visibleDockParent(docks, id, visible = {}) {
  const d = docks && docks[id];
  if (!d) return null;
  let cur = d.parentId;
  const seen = new Set();
  while (cur) {
    if (seen.has(cur)) return "amp";
    seen.add(cur);
    if (visible[cur] !== false) return cur;
    cur = (docks[cur] && docks[cur].parentId) || (cur === "amp" ? null : "amp");
  }
  return "amp";
}

/**
 * Pila por defecto, siempre respecto a la posición ACTUAL de WINAMP:
 * EQ visible justo debajo, PL debajo de EQ si EQ está visible, o debajo de WINAMP si no.
 * Las ocultas se guardan ya alineadas (sin ocupar hueco) para reabrirlas en el sitio correcto.
 */
export function restackAmpWindows(positions, visible = {}, sizes = AMP_DESIGN) {
  const amp = positions && positions.amp;
  if (!amp) return { positions: { ...(positions || {}) }, docks: {} };
  const visEq = !!visible.eqw;
  const visPl = !!visible.plw;
  const eqSize = positions.eqw || sizes.eqw;
  const plSize = positions.plw || sizes.plw;
  const next = { ...positions, amp: box("amp", amp.l, amp.t, amp.w, amp.h) };
  const docks = {};
  const x = amp.l;
  let y = amp.b;
  docks.eqw = { parentId: "amp", side: "bottom", align: 0 };
  next.eqw = box("eqw", x, y, eqSize.w, eqSize.h);
  if (visEq) y = next.eqw.b;
  docks.plw = { parentId: visEq ? "eqw" : "amp", side: "bottom", align: 0 };
  next.plw = box("plw", x, y, plSize.w, plSize.h);
  return { positions: next, docks };
}

export function reflowVisibleDocks(positions, docks, visible = {}) {
  const next = { ...positions };
  const placed = new Set();
  for (const id of Object.keys(next)) {
    if (!docks || !docks[id] || visible[id] === false) placed.add(id);
  }
  if (next.amp) placed.add("amp");
  let guard = 0;
  while (guard++ < 20) {
    let progress = false;
    for (const [child, d] of Object.entries(docks || {})) {
      if (placed.has(child) || !next[child] || !d) continue;
      if (visible[child] === false) { placed.add(child); continue; }
      const parentId = visibleDockParent(docks, child, visible) || d.parentId;
      if (!next[parentId]) continue;
      if (!placed.has(parentId) && docks[parentId] && visible[parentId] !== false) continue;
      const same = parentId === d.parentId;
      const pos = placeAgainst(next[parentId], next[child], same ? d.side : "bottom", same ? (d.align || 0) : 0);
      next[child] = box(child, pos.l, pos.t, next[child].w, next[child].h);
      placed.add(child);
      progress = true;
    }
    if (!progress) break;
  }
  return next;
}

/** Un clic en la barra no desenchufa; solo un arrastre real. */
export function shouldUndockOnPointer(dx, dy, threshold = 4) {
  return Math.abs(Number(dx) || 0) >= threshold || Math.abs(Number(dy) || 0) >= threshold;
}

export function detectDocks(positions, threshold = MAGNET_THRESHOLD, ids = AMP_IDS) {
  let docks = {};
  const boxes = ids.map((id) => positions[id]).filter(Boolean);
  for (const id of ids) {
    if (id === "amp" || !positions[id]) continue;
    const others = boxes.filter((b) => b.id !== id);
    const snapped = snapWindow(positions[id], others, threshold);
    if (snapped.dock) docks = setDock(docks, id, snapped.dock);
  }
  return docks;
}

export function layoutPlaylist(w, h) {
  const title = 14, pad = 10, footer = 23, sb = 7, sbGap = 9, btnH = 13, bottom = 7;
  const width = Math.max(AMP_DESIGN.plw.w, Number(w) || 0);
  const height = Math.max(AMP_DESIGN.plw.h - 10, Number(h) || 0);
  const listTop = 18;
  const listH = Math.max(24, height - footer - listTop);
  const listW = Math.max(40, width - pad - sbGap - sb);
  return {
    title: { l: 0, t: 0, w: width, h: title },
    list: { l: pad, t: listTop, w: listW, h: listH, r: sbGap + sb },
    scrollbar: { l: width - sbGap - sb, t: listTop, w: sb, h: listH },
    tools: { l: pad, t: height - bottom - btnH, w: width - pad * 2, h: btnH },
    fontPx: Math.min(14, Math.max(9, Math.round(9 * (width / AMP_DESIGN.plw.w)))),
  };
}

export function skinScale(w, h, designW = AMP_DESIGN.amp.w, designH = AMP_DESIGN.amp.h, title = 14) {
  const width = Math.max(designW, Number(w) || 0);
  const height = Math.max(designH, Number(h) || 0);
  return {
    sx: width / designW,
    sy: (height - title) / (designH - title),
    bodyW: designW,
    bodyH: designH - title,
    title,
  };
}

const AUDIO_HOST_EXACT = new Set([
  "stock.admira.store",
  "api.admira.store",
  "admira.store",
  "admira.tv",
  "www.admira.tv",
  "admira.studio",
  "www.admira.studio",
  "admira.live",
  "www.admira.live",
]);

export function hostPermitido(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/\.$/, "");
  if (AUDIO_HOST_EXACT.has(h)) return true;
  return /\.admira\.(store|tv|studio|live)$/.test(h);
}

export function urlPublicaAudio(u) {
  if (typeof u !== "string" || !u || u.length > 1024) return "";
  try {
    const x = new URL(u);
    if (x.protocol !== "https:") return "";
    if (!hostPermitido(x.hostname)) return "";
    if (x.username || x.password) return "";
    return x.toString();
  } catch {
    return "";
  }
}

export function proxyAudioPath(url) {
  const u = urlPublicaAudio(url);
  if (!u) return "";
  return "/api/win95/audio?u=" + encodeURIComponent(u);
}

export function corsAllowsOrigin(allowOrigin, origin = "https://www.admira.live") {
  const a = String(allowOrigin || "").trim();
  if (!a) return false;
  if (a === "*") return true;
  return a === origin;
}

export function audioPlaybackSrc(url, opts = {}) {
  const u = urlPublicaAudio(url);
  if (!u) return "";
  if (opts.useProxy) return proxyAudioPath(u);
  return u;
}

export function isProxySrc(src) {
  return typeof src === "string" && src.startsWith("/api/win95/audio?");
}

/* ---------- Lista: quitar, añadir local, importar, refresco ---------- */

export function trackKey(t) {
  if (!t) return "";
  if (t.localId) return "local:" + String(t.localId);
  if (t.stockId) return "stock:" + String(t.stockId);
  if (t.src) return "src:" + String(t.src);
  return "";
}

export function shouldProxyAudio(url) {
  if (typeof url !== "string" || !url) return false;
  if (/^(blob:|file:|data:)/i.test(url)) return false;
  if (isProxySrc(url)) return false;
  if (url.startsWith("/")) return false;
  return !!urlPublicaAudio(url);
}

export function cleanLocalName(filename) {
  let name = String(filename || "Audio").replace(/\\/g, "/");
  name = name.slice(name.lastIndexOf("/") + 1);
  name = name.replace(/\.[A-Za-z0-9]{1,5}$/, "").trim() || "Audio";
  const k = name.indexOf(" - ");
  if (k > 0) return { artist: name.slice(0, k).trim(), title: name.slice(k + 3).trim() };
  return { artist: "Local", title: name };
}

export function removeSelected(tracks, sel, cur, state) {
  const list = Array.isArray(tracks) ? tracks.slice() : [];
  if (!list.length) {
    return { tracks: [], sel: 0, cur: 0, state: "stop", removed: null, playIndex: null };
  }
  const i = clamp(sel | 0, 0, list.length - 1);
  const removed = list.splice(i, 1)[0];
  if (!list.length) {
    return { tracks: [], sel: 0, cur: 0, state: "stop", removed, playIndex: null };
  }
  let newSel = Math.min(i, list.length - 1);
  let newCur = cur | 0;
  let playIndex = null;
  let newState = state || "stop";
  if (newCur === i) {
    newCur = newSel;
    if (state === "play") playIndex = newCur;
    else newState = "stop";
  } else if (newCur > i) {
    newCur -= 1;
  }
  if (sel > i) newSel = Math.min(sel - 1, list.length - 1);
  return { tracks: list, sel: newSel, cur: newCur, state: newState, removed, playIndex };
}

export function mergePlaylist({ stock = [], extras = [], hiddenKeys = [] } = {}) {
  const hidden = new Set((hiddenKeys || []).filter(Boolean));
  const out = [];
  const seen = new Set();
  for (const t of [...(stock || []), ...(extras || [])]) {
    if (!t) continue;
    const k = trackKey(t);
    if (k && hidden.has(k)) continue;
    if (k && seen.has(k)) continue;
    if (k) seen.add(k);
    out.push(t);
  }
  return out;
}

/** Barras 0..1 de las 10 bandas del EQ a partir de getByteFrequencyData. */
export function eqLiveBars(freq, sampleRate = 44100, n = 10) {
  const bins = freq && freq.length ? freq : [];
  const count = bins.length || 512;
  const nyquist = (Number(sampleRate) || 44100) / 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = EQ_FREQS[i] || 0;
    const idx = Math.min(count - 1, Math.round((f / nyquist) * count));
    const lo = Math.max(0, idx - 2);
    const hi = Math.min(count - 1, idx + 2);
    let m = 0;
    for (let b = lo; b <= hi; b++) if ((bins[b] || 0) > m) m = bins[b] || 0;
    out.push(m / 255);
  }
  return out;
}

/** Solo se inventa un pulso en pistas sintéticas (sin src). Con audio real, o hay analizador o barras a 0. */
export function useFakeSpectrum(track) {
  return !(track && track.src);
}

export function importStatus(wroteTag) {
  if (wroteTag) return "Importada a #winamp en Stock y en la lista de esta sesión.";
  return "Importada a la lista de Winamp de esta sesión. En este sitio no hay un API para escribir la etiqueta #winamp en el catálogo de Stock.";
}

export function isAudioResult(p) {
  const typ = String((p && (p.tipo || p.type)) || "").toLowerCase();
  if (typ && /video|imagen|image|html/.test(typ)) return false;
  const url = String((p && p.url) || "");
  if (/\.(mp4|webm|mov|mkv|avi)(\?|$)/i.test(url)) return false;
  return true;
}

/** El visor del player (LCD, espectro, reloj, título, seek) se rige por el audio real, no solo por PL.state. */
export function ampIsPlaying({ state, elPaused, elEnded, elSrc, seqPlaying } = {}) {
  if (seqPlaying) return true;
  const src = elSrc == null ? "" : String(elSrc);
  if (src && elPaused === false && elEnded !== true) return true;
  return state === "play";
}

export function ampVisorState(opts = {}) {
  return ampIsPlaying(opts) ? "play" : (opts.state || "stop");
}

/** El analizador del player WINAMP debe vivir con el mismo criterio que el bloque EQ. */
export function playerSpectrumActive(opts = {}) {
  return ampIsPlaying(opts);
}

/** drawImage(null) en el marquee mataba el requestAnimationFrame del visor. */
export function marqueeCanDraw(img) {
  return !!(img && (img.width || img.height));
}

function defaultFmt(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m) + ":" + String(r).padStart(2, "0");
}

/** Texto del pie de la lista. Nunca "1/0": sin pistas es "0/0". Sin duración medida, "--:--". */
export function playlistCounterText(cur, n, elapsedSec = 0, totalSec = 0, fmt = defaultFmt) {
  const total = Math.max(0, n | 0);
  const idx = total === 0 ? 0 : Math.min(Math.max((cur | 0) + 1, 1), total);
  const totTxt = Number.isFinite(totalSec) && totalSec > 0 ? fmt(totalSec) : "--:--";
  return idx + "/" + total + " " + fmt(elapsedSec || 0) + "/" + totTxt;
}

export function playlistCount(tracksLength, domRows = 0) {
  const n = Math.max(0, tracksLength | 0);
  if (n > 0) return n;
  return Math.max(0, domRows | 0);
}

/** Modo inicial del visor del player WINAMP: 0 = barras de espectro. */
export function playerVisorDefaultMode() {
  return 0;
}

/**
 * Muestras -1..1 del osciloscopio del EQ a partir de getByteTimeDomainData.
 * Silencio (128) o sin datos → ceros (línea plana centrada).
 */
export function eqWaveSamples(wave, width = 113) {
  const n = Math.max(1, width | 0);
  const out = new Array(n).fill(0);
  const bins = wave && wave.length ? wave : [];
  if (!bins.length) return out;
  const last = bins.length - 1;
  for (let i = 0; i < n; i++) {
    const idx = n === 1 ? 0 : Math.round((i * last) / (n - 1));
    out[i] = ((bins[idx] || 0) - 128) / 128;
  }
  return out;
}

/**
 * Atajos de teclado clásicos de Winamp cuando la ventana del player (o su EQ/lista) está activa:
 * Z ⏮ · X ▶ · C ⏸ · V ⏹ · B ⏭ · ←/→ ±5 s · ↑/↓ volumen ±5 % · S mezcla · R repetir.
 * Devuelve null si la tecla no es un atajo o lleva Ctrl/Alt/Cmd (no robar atajos del sistema).
 */
export const AMP_KEYS = {
  z: "prev", x: "play", c: "pause", v: "stop", b: "next", s: "shuffle", r: "repeat",
  arrowleft: "back", arrowright: "fwd", arrowup: "volup", arrowdown: "voldown", j: "jump", q: "queue",
};
export function ampKeyAction(key, mods = {}) {
  if (!key || mods.ctrlKey || mods.altKey || mods.metaKey) return null;
  return AMP_KEYS[String(key).toLowerCase()] || null;
}

/**
 * Tiempo del visor LCD de Winamp: transcurrido «MM:SS» o, en modo restante (clic sobre los dígitos),
 * lo que falta con signo «-». Sin duración conocida el restante cae a transcurrido.
 */
export function lcdTimeText(elapsedSec, durationSec, remaining = false) {
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  const e = Math.max(0, Number(elapsedSec) || 0);
  const d = Number(durationSec) || 0;
  if (remaining && d > 0) {
    const r = Math.max(0, d - e);
    return { neg: true, text: pad(r / 60) + ":" + pad(r % 60) };
  }
  return { neg: false, text: pad(e / 60) + ":" + pad(e % 60) };
}
/** El clic cae sobre los dígitos del tiempo (franja superior del LCD 93×42) y no sobre el visualizador. */
export function lcdHitsTime(y, canvasH = 42) {
  return Number(y) >= 0 && Number(y) < canvasH * 0.45;
}

/**
 * Rueda del ratón sobre la ventana del player: volumen ±5 % por muesca, como en Winamp (#7900).
 * deltaY < 0 (rueda arriba) sube; el resultado queda en 0..1 y redondeado a centésimas.
 */
export function wheelVolume(v, deltaY, step = 0.05) {
  const d = Number(deltaY) || 0;
  const cur = Math.min(1, Math.max(0, Number(v) || 0));
  if (!d) return cur;
  const next = cur + (d < 0 ? step : -step);
  return Math.round(Math.min(1, Math.max(0, next)) * 100) / 100;
}

/**
 * «Saltar a canción» (tecla J, como en Winamp): índices de la lista cuyo «N. Artista - Título»
 * contiene todas las palabras de la búsqueda, sin distinguir mayúsculas ni tildes (#7913).
 */
export function ampJumpMatches(tracks, query) {
  const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  const out = [];
  (tracks || []).forEach((t, i) => {
    const hay = fold((i + 1) + ". " + (t && t.artist || "") + " - " + (t && t.title || ""));
    if (words.every((w) => hay.includes(w))) out.push(i);
  });
  return out;
}

/**
 * Metadatos para la Media Session del sistema (teclas multimedia, «Ahora suena» de macOS/Windows/Android):
 * null si Winamp está parado, para no robarle las teclas al Media Player ni a otras pestañas (#7918).
 */
export function ampMediaMeta(state, idx, track) {
  if (state === "stop" || !track) return null;
  return {
    title: String(track.title || "").trim() || "Pista " + (idx + 1),
    artist: String(track.artist || "Admira Studio").trim(),
    album: "Winamp · admira.live",
    state: state === "pause" ? "paused" : "playing",
  };
}

/**
 * Lista de reproducción desplazable (#7923): scrollTop que deja visible la fila `row` (alto rowH)
 * moviendo lo mínimo, y posición del pulgar de la barra lateral.
 */
export function plScrollToRow(scrollTop, viewH, row, rowH = 12) {
  const top = Math.max(0, row) * rowH;
  if (top < scrollTop) return top;
  if (top + rowH > scrollTop + viewH) return Math.max(0, top + rowH - viewH);
  return scrollTop;
}
export function plThumbTop(scrollTop, scrollH, viewH, trackH, thumbH = 18) {
  const max = Math.max(0, scrollH - viewH);
  const room = Math.max(0, trackH - thumbH - 2);
  if (!max) return 1;
  return 1 + Math.round(Math.min(1, Math.max(0, scrollTop / max)) * room);
}

/**
 * Teclado en la lista de Winamp (#7928): con la lista como última ventana pulsada,
 * ↑/↓ · Inicio/Fin · RePág/AvPág mueven la selección (page = filas visibles) y Enter reproduce.
 * Devuelve {sel, play} o null si la tecla no es de la lista.
 */
export function plKeyNav(key, sel, n, page = 8) {
  if (!n) return null;
  const s = Math.min(n - 1, Math.max(0, sel | 0));
  const p = Math.max(1, page | 0);
  switch (key) {
    case "ArrowDown": return { sel: Math.min(n - 1, s + 1), play: false };
    case "ArrowUp": return { sel: Math.max(0, s - 1), play: false };
    case "PageDown": return { sel: Math.min(n - 1, s + p), play: false };
    case "PageUp": return { sel: Math.max(0, s - p), play: false };
    case "Home": return { sel: 0, play: false };
    case "End": return { sel: n - 1, play: false };
    case "Enter": return { sel: s, play: true };
    default: return null;
  }
}

/** Tooltip de una fila de la lista: «N. Artista - Título (m:ss)», sin duración si aún no se conoce (#7932). */
export function plRowTitle(i, t, time) {
  t = t || {};
  const n = (i + 1) + ". " + (t.artist || "Admira Studio") + " - " + (t.title || "");
  return time && /\d/.test(time) ? n + " (" + time + ")" : n;
}

/**
 * Pista que no se puede reproducir (#7937): tras los reintentos (errN > maxRetries) Winamp la marca
 * y pasa a la siguiente; para si es la última sin repetir o si ya no queda ninguna reproducible.
 */
export function ampErrorPlan({ errN = 1, maxRetries = 2, isLast = false, repeat = false, shuffle = false, playable = 1 } = {}) {
  if (errN <= maxRetries) return "retry";
  if (playable <= 0) return "stop";
  if (isLast && !repeat && !shuffle) return "stop";
  return "skip";
}

// #7946 · Arrastrar archivos a WinAmp: qué archivos valen y si suenan ya.
// Soltar en la ventana principal añade y reproduce el primero; en la lista o
// el ecualizador solo los añade al final.
export const AMP_DROP_EXT = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|weba|webm|mp4|m3u8?)$/i;
export function ampDropAccepts(file) {
  if (!file) return false;
  const type = String(file.type || "").toLowerCase();
  if (type.startsWith("audio/")) return true;
  return AMP_DROP_EXT.test(String(file.name || ""));
}
export function ampDropPlan(files, target = "amp") {
  const list = Array.from(files || []).filter(ampDropAccepts);
  return { files: list, play: target === "amp" && list.length > 0, skipped: Array.from(files || []).length - list.length };
}

// #7960 · Parar al acabar la canción actual (Ctrl+V o Ctrl+clic en ⏹, como en Winamp).
export function ampStopAfterKey(key, mods = {}) {
  return !!(mods.ctrlKey && !mods.altKey && !mods.metaKey && String(key || "").toLowerCase() === "v");
}
export function ampEndAction({ stopAfter = false, repeatOne = false } = {}) {
  return stopAfter ? "stop" : repeatOne ? "again" : "next";
}
// #8025 · REP cicla NO → TODAS → UNA
export function ampRepeatNext(repeat, one) {
  return !repeat ? { repeat: true, one: false } : !one ? { repeat: true, one: true } : { repeat: false, one: false };
}
export function ampRepeatInfo(repeat, one) {
  return repeat && one ? { label: "REP 1", marq: "REPETIR: UNA" } : repeat ? { label: "REP", marq: "REPETIR: TODAS" } : { label: "REP", marq: "REPETIR: NO" };
}

/**
 * Texto del botón de Winamp en la barra de tareas, como el original:
 * «3. Artista - Título - Winamp», con «[Pausa]» si está en pausa; parado → solo el nombre (#7905).
 */
export function ampTaskLabel(state, idx, track, base = "Winamp") {
  if (state === "stop" || !track) return base;
  const artist = String(track.artist || "Admira Studio").trim();
  const title = String(track.title || "").trim();
  const song = (idx + 1) + ". " + artist + (title ? " - " + title : "");
  return song + " - " + base + (state === "pause" ? " [Pausa]" : "");

}

// #8035 · cola de reproducción (Q)
export function ampQueueToggle(q,key){ q=(q||[]).slice(); if(!key) return q; var i=q.indexOf(key); if(i>=0) q.splice(i,1); else q.push(key); return q; }
export function ampQueueMark(q,key){ var i=key?(q||[]).indexOf(key):-1; return i+1; }
export function ampQueueNext(q,keys){ q=(q||[]).slice(); while(q.length){ var k=q.shift(), i=(keys||[]).indexOf(k); if(i>=0) return {index:i,queue:q}; } return {index:-1,queue:q}; }
// #8030 · deshacer Quitar canción
export function ampUndoPush(stack,entry,max){
  var s=(stack||[]).concat([entry]), lim=max>0?max:20, dropped=s.length>lim?s.slice(0,s.length-lim):[];
  return {stack:s.slice(-lim),dropped:dropped};
}
export function ampUndoPlace(len,index,cur){
  var at=Math.max(0,Math.min(index|0,len|0));
  return {at:at,cur:len>0&&at<=cur?cur+1:(len>0?cur:at)};
}
// #8016 · abrir listas .m3u
export function ampIsM3u(f){ return !!f&&/\.m3u8?$/i.test(String(f.name||'')); }
export function ampParseM3u(text,permit){
  var out={remote:[],local:[],skipped:0}, info=null;
  String(text||'').replace(/^﻿/,'').split(/\r?\n/).forEach(function(raw){
    var line=raw.trim(); if(!line) return;
    if(/^#EXTINF:/i.test(line)){
      var m=/^#EXTINF:\s*(-?\d+(?:\.\d+)?)[^,]*,(.*)$/i.exec(line);
      info=m?{duration:Math.max(0,+m[1]||0),name:m[2].trim()}:null; return;
    }
    if(line.charAt(0)==='#') return;
    var name=(info&&info.name)||'', k=name.indexOf(' - '), meta=k>0?{artist:name.slice(0,k).trim(),title:name.slice(k+3).trim()}:{artist:'',title:name}, dur=info?info.duration:0;
    info=null;
    if(/^[a-z][a-z0-9+.-]*:/i.test(line)&&!/^[a-z]:[\\\/]/i.test(line)){
      var ok=permit?permit(line):(/^https:\/\//i.test(line)?line:'');
      if(!ok){ out.skipped++; return; }
      var base=decodeURIComponent(ok.split(/[?#]/)[0].replace(/\/+$/,'').split('/').pop()||'').replace(/\.[A-Za-z0-9]{1,5}$/,'');
      out.remote.push({artist:meta.artist||'Lista',title:meta.title||base||'Pista',duration:dur,src:ok});
      return;
    }
    out.local.push(line.replace(/\\/g,'/').split('/').pop());
  });
  return out;
}
// #8012 · Guardar lista .m3u
export function ampM3uLine(t,base){
  var s=String((t&&t.src)||'');
  if(t&&(t.local||/^(blob:|file:|data:)/i.test(s))) return String(t.fileName||'').replace(/[\r\n]+/g,' ').trim();
  if(s.charAt(0)==='/'&&s.charAt(1)!=='/'&&base) s=String(base).replace(/\/+$/,'')+s;
  if(!/^https?:\/\//i.test(s)) return '';
  return s.split('#')[0].split('?')[0];
}
export function ampM3u(tracks,base){
  var out=['#EXTM3U'];
  (tracks||[]).forEach(function(t){
    var line=ampM3uLine(t,base); if(!line) return;
    var d=Number(t.duration), name=[t.artist,t.title].filter(function(x){ return x&&String(x).trim(); }).join(' - ').replace(/[\r\n]+/g,' ');
    out.push('#EXTINF:'+(isFinite(d)&&d>0?Math.round(d):-1)+','+(name||line));
    out.push(line);
  });
  return out.join('\r\n')+'\r\n';
}
// #8007 · visor KBPS/KHZ/STEREO con datos reales de la cabecera (WAV/MP3)
const AMP_MP3_BR={
  '3-3':[0,32,64,96,128,160,192,224,256,288,320,352,384,416,448],
  '3-2':[0,32,48,56,64,80,96,112,128,160,192,224,256,320,384],
  '3-1':[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],
  '2-3':[0,32,48,56,64,80,96,112,128,144,160,176,192,224,256],
  '2-2':[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160],
  '2-1':[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]
};
export function ampFmtNeed(b){
  if(b&&b.length>=10&&b[0]===0x49&&b[1]===0x44&&b[2]===0x33){
    var sz=((b[6]&127)<<21)|((b[7]&127)<<14)|((b[8]&127)<<7)|(b[9]&127);
    return Math.min(10+sz+(b[5]&16?10:0)+4096,1048576);
  }
  return 16384;
}
export function ampMp3Frame(b,i){
  if(i+4>b.length||b[i]!==0xFF||(b[i+1]&0xE0)!==0xE0) return null;
  var ver=(b[i+1]>>3)&3, lay=(b[i+1]>>1)&3, bri=(b[i+2]>>4)&15, sri=(b[i+2]>>2)&3, pad=(b[i+2]>>1)&1, mode=(b[i+3]>>6)&3;
  if(ver===1||lay===0||bri===0||bri===15||sri===3) return null;
  var kbps=AMP_MP3_BR[(ver===3?3:2)+'-'+lay][bri], hz=[44100,48000,32000][sri]/(ver===3?1:ver===2?2:4);
  var len=lay===3?Math.floor(12*kbps*1000/hz+pad)*4:Math.floor((ver!==3&&lay===1?72:144)*kbps*1000/hz)+pad;
  return {kbps:kbps,hz:hz,channels:mode===3?1:2,len:len,ver:ver,lay:lay};
}
export function ampAudioFormat(b){
  if(!b||b.length<12) return null;
  var s=function(o,n){ var r=''; for(var k=0;k<n;k++) r+=String.fromCharCode(b[o+k]); return r; };
  var u32=function(o){ return (b[o]|(b[o+1]<<8)|(b[o+2]<<16))+b[o+3]*16777216; };
  if(s(0,4)==='RIFF'&&s(8,4)==='WAVE'){
    for(var o=12;o+8<=b.length;){
      var id=s(o,4), n=u32(o+4);
      if(id==='fmt '&&o+24<=b.length){ var ch=b[o+10]|(b[o+11]<<8), hz=u32(o+12), bps=u32(o+16); if(!ch||!hz) return null; return {kind:'wav',kbps:Math.round(bps*8/1000),hz:hz,channels:ch,vbr:false}; }
      o+=8+n+(n&1);
    }
    return null;
  }
  var i=0;
  if(s(0,3)==='ID3'){ i=10+(((b[6]&127)<<21)|((b[7]&127)<<14)|((b[8]&127)<<7)|(b[9]&127))+(b[5]&16?10:0); }
  for(var lim=Math.min(b.length-4,i+65536);i<lim;i++){
    var f=ampMp3Frame(b,i); if(!f) continue;
    var nx=ampMp3Frame(b,i+f.len);
    if(!nx&&i+f.len+4<=b.length) continue;
    var side=f.ver===3?(f.channels===1?17:32):(f.channels===1?9:17), tag=s(i+4+side,4);
    return {kind:'mp3',kbps:f.kbps,hz:f.hz,channels:f.channels,vbr:tag==='Xing'||s(i+36,4)==='VBRI'};
  }
  return null;
}
export function ampInfoKbps(fmt,bytes,dur){
  if(!fmt) return 0;
  if(fmt.vbr&&bytes>0&&dur>0) return Math.round(bytes*8/dur/1000);
  return fmt.kbps||0;
}
export function ampInfoLayout(kbps){
  var t=kbps>0?String(Math.min(9999,Math.round(kbps))):'';
  return {text:t,x:t.length>3?0:20-6*t.length,labelX:t.length>3?25:22};
}
// #8002 · «Información de la pista» (Alt+3 o clic derecho en la lista).
export function ampTrackOrigin(t) {
  if (!t) return "";
  if (t.local) return "Archivo de este ordenador (solo esta sesión)";
  if (t.imported) return "Stock de admira.studio (añadida a mano)";
  if (t.from === "napster") return "Descarga de Napster (#winamp)";
  if (t.from === "emision") return "Emisión #winamp del player virtual-win95";
  if (t.src) return "Stock de admira.studio (#winamp)";
  return "Sintetizador de AdmirAmp";
}
// Enlace mostrable: solo http(s) y sin «?…» ni «#…» (firmas o tokens de las URL no se enseñan).
export function ampSafeLink(src) {
  const u = String(src || "");
  if (!/^https?:\/\//i.test(u)) return "";
  return u.replace(/[?#].*$/, "");
}
// #7986 · Reordenar la lista de Winamp (arrastrar una fila o Alt+↑/↓).
// Índice nuevo de una fila cuando la pista `from` pasa a `to` (para la pista actual y la seleccionada).
export function ampMoveRemap(idx, from, to) {
  if (idx === from) return to;
  if (from < idx && idx <= to) return idx - 1;
  if (to <= idx && idx < from) return idx + 1;
  return idx;
}
export function ampMoveList(list, from, to) {
  const out = list.slice();
  if (from < 0 || from >= out.length) return out;
  to = Math.max(0, Math.min(out.length - 1, to));
  const [t] = out.splice(from, 1);
  out.splice(to, 0, t);
  return out;
}
// Fila bajo el puntero: y en px de la lista (sin escala), con su desplazamiento.
export function ampRowAt(y, scrollTop, rowH = 12, n = 0) {
  if (!n) return 0;
  return Math.max(0, Math.min(n - 1, Math.floor(((+y || 0) + (+scrollTop || 0)) / (rowH || 12))));
}
