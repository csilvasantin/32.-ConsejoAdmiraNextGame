/** TeamAdmirer phase 1: a read-only projection of Cloudflare inventories.
 * Presence, configured inventory and measured playback are independent facts.
 * No local Fleet relay, device address, source URL or free-form diagnostic is returned.
 */
import { EQUIPOS, equipoDe } from "../win95-equipos-lib.mjs";
import { estadoConsola, estadoTinta, estadoDirecto, estadoGalleon } from "./api/win95/iot.js";
import { estadoDuo, estadoFold } from "./api/win95/monitores.js";

export const PLAYBACK_TTL_MS = 330000;
export const SOURCE_URLS = Object.freeze({
  presence: "https://bot.yokup.com/api/presence",
  fleet: "https://fleet.yokup.com/machines",
  signage: "https://api.admira.store/signage/screens",
  grid: "https://api.admira.store/grid/screens",
  biz: "https://brain.digitalavatar.ai/locations?slim=1",
});
// The same four source channels as admira.store's /api/reproduccion, extended
// below with every registered screen. Routing identities remain server-side.
const ORIGINAL = ["macbookpro16", "macbookpronegro14", "iphone17-mupi", "macstudio-playback"];
const MUSIC_SCREEN = "iphone17-mupi"; // admira.tv /envivo: physical Starbucks music binding.
const IOT = Object.freeze([
  { id: "iphone-14-pro-max-macstudio", screen: "iphone14", name: "iPhone 14 Pro Max" },
  { id: "iphone-duo-fisico", screen: "iphone-duo", name: "iPhone Duo" },
  { id: "samsung-fold", screen: "samsung-galaxy-fold-8-mupi", name: "Samsung Fold 8" },
  { id: "galaxy-z-fold5", screen: "galaxy-z-fold5", name: "Samsung Fold 5" },
  { id: "iphone-pro-max", screen: "iphone-pro-max", name: "iPhone Pro Max" },
  { id: "apple-watch-ultra", screen: "apple-watch-ultra", name: "Apple Watch Ultra" },
  { id: "galleon-100", screen: "corsair-galleon-100", name: "Corsair Galleon 100" },
  { id: "eink-sy11-ab", screen: "eink-sy11-ab", name: "E-ink SY11-ab" },
]);
const IOT_BY_SCREEN = new Map(IOT.map(d => [d.screen, d]));
IOT_BY_SCREEN.set("samsung-fold", IOT.find(d => d.id === "samsung-fold"));
IOT_BY_SCREEN.set("fold-carlos-pruebas", IOT.find(d => d.id === "samsung-fold"));
const CONSOLES = Object.freeze([
  { id: "stream-deck", name: "Stream Deck XL", url: "https://www.admira.store/objeto/stream-deck/api/estado" },
  { id: "admiranext01", name: "AdmiraNeXT01", fans: 7, url: "https://www.admira.store/supercomputer/api/estado" },
  { id: "admiranext05", name: "AdmiraNeXT05", fans: 7, url: "https://www.admira.store/supercomputer/pc-cocina/api/estado" },
]);
const STATES = new Set(["playing", "paused", "stalled", "standby", "online", "offline", "unknown"]);
const PROTECTED = /https?:\/\/|\bBearer\s|[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+|\b(?:\d{1,3}\.){3}\d{1,3}\b|\b[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}\b|\b(?:token|secret|password|api[_-]?key)\s*[:=]/i;
export function safeText(value, max = 120) {
  if (typeof value !== "string" || PROTECTED.test(value) || /\b(?:[a-f0-9]{0,4}:){2,}[a-f0-9]{0,4}\b/i.test(value)) return "";
  return value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const screenId = value => typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,99}$/i.test(value) && safeText(value) ? value : null;
export function timestamp(value, now = Date.now()) {
  let t = typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value) ? Date.parse(value) : Number(value);
  if (t > 0 && t < 1e11) t *= 1000;
  return Number.isFinite(t) && t > 0 && t <= now + 30000 ? Math.round(t) : null;
}
const fresh = (value, now, max = PLAYBACK_TTL_MS) => value !== null && value <= now + 30000 && now - value <= max;
const greatest = (...values) => Math.max(0, ...values.filter(Number.isFinite)) || null;
const safeName = (value, fallback) => safeText(value) || fallback;

function device(id, name, category, extra = {}) {
  return { id, name, category, state: "unknown", lastSeen: null, content: "", playlist: "", player: "", alerts: [], sources: [],
    project: "", circuit: "", tags: [], location: { id: "", name: "", city: "", country: "", lat: null, lng: null }, ...extra };
}

// Only explicit metadata is projected. An inventory key may join the same key
// in admira.biz; a display name, address, IP or guessed city never creates a join.
const record = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const label = value => typeof value === "string" ? safeText(value) : safeText(value?.name || value?.title || value?.label || value?.id);
const firstLabel = (...values) => values.map(label).find(Boolean) || "";
export function safeTags(...values) {
  return [...new Set(values.flatMap(value => Array.isArray(value) ? value.slice(0, 64) : [])
    // Reject unsafe tags as a whole; never rewrite, translate, case-fold or truncate.
    .filter(value => typeof value === "string" && value.length > 0 && value.length <= 120 && value === safeText(value)))].slice(0, 64);
}
function coordinates(value) {
  const row = record(value);
  const lng = Array.isArray(row.coords) ? row.coords[0] : row.lng ?? row.lon ?? row.longitude;
  const lat = Array.isArray(row.coords) ? row.coords[1] : row.lat ?? row.latitude;
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 ? { lat, lng } : null;
}
function locationRecord(value) {
  const row = record(value), nested = record(row.location || row.ubicacion);
  return { id: firstLabel(nested.id, row.locationId, row.location_id, row.ubicacionId, row.loc),
    name: firstLabel(nested.name, nested.nombre, typeof row.location === "string" ? row.location : "", row.ubicacion, row.locName),
    city: firstLabel(nested.city, nested.ciudad, row.city, row.ciudad),
    country: firstLabel(nested.country, nested.pais, row.country, row.pais),
    ...(coordinates(nested) || coordinates(row) || { lat: null, lng: null }) };
}
export function enrichMetadata(out, inputRows = [], catalog = new Map(), inventoryId = "") {
  const rows = inputRows.flatMap(row => { const r = record(row); return [r, record(r.metadata)]; });
  const locations = rows.map(locationRecord);
  const candidates = [...locations.map(loc => loc.id), inventoryId].filter(Boolean);
  const linked = candidates.map(id => catalog.get(id)).find(Boolean);
  if (linked) {
    rows.push(linked);
    locations.push({ ...locationRecord(linked), id: safeText(linked.id), name: firstLabel(linked.name),
      ...(coordinates(linked) || { lat: null, lng: null }) });
    if (!out.sources.includes("biz")) out.sources.push("biz");
  }
  out.tags = safeTags(out.tags, ...rows.flatMap(row => [row.tags, row.etiquetas, row.screenTags, row.routingTags]));
  // These are explicit routing-taxonomy values, not guesses from screen names.
  const tagged = prefixes => out.tags.map(tag => prefixes.exec(tag)?.[1]).map(label).find(Boolean) || "";
  out.project = firstLabel(out.project, ...rows.flatMap(row => [row.project, row.proyecto, row.projectName, row.project_id]), tagged(/^(?:proyecto|project):(.+)$/));
  out.circuit = firstLabel(out.circuit, ...rows.flatMap(row => [row.circuit, row.circuito]), tagged(/^(?:circuito|circuit):(.+)$/));
  out.playlist = firstLabel(out.playlist, ...rows.flatMap(row => [row.playlist, row.playlistName, row.lista]));
  const chosenId = firstLabel(...locations.map(loc => loc.id));
  // Conflicting explicit location IDs cannot donate another venue's coordinates.
  const compatible = locations.filter(loc => !chosenId || !loc.id || loc.id === chosenId);
  const geo = compatible.map(coordinates).find(Boolean);
  out.location = { id: chosenId, name: firstLabel(...compatible.map(loc => loc.name)),
    city: firstLabel(...compatible.map(loc => loc.city)), country: firstLabel(...compatible.map(loc => loc.country)),
    lat: geo?.lat ?? null, lng: geo?.lng ?? null };
  return out;
}

/** Same measured-state rules as /api/reproduccion: a heartbeat alone never plays.
 * A fresh presence can still be displayed as online while playback is unconfirmed.
 */
export function projectScreen(screen, signal, presence, now, { signalAvailable = true, inventoryAvailable = true, signalRequested = true, configured = false, name = "" } = {}) {
  const iot = IOT_BY_SCREEN.get(screen);
  const category = iot || ["eink", "galleon"].includes(presence?.role) ? "iot" : "signage";
  const out = device((iot ? "iot:" + iot.id : "signage:" + screen), iot?.name || safeName(name, screen), category);
  out.sources = ["signage", "reproduccion", ...(configured ? ["grid"] : []), ...(screen === MUSIC_SCREEN ? ["envivo"] : [])];
  out.lastSeen = greatest(timestamp(signal?.lastSeen, now), timestamp(presence?.last_seen ?? presence?.lastSeen, now));
  const snapshot = signal?.item?.playback;
  const observed = timestamp(snapshot?.observedAt, now);
  const progress = timestamp(snapshot?.progressAt, now);
  const reported = String(signal?.health?.status || snapshot?.state || "");
  const coherent = !snapshot?.state || snapshot.state === reported;
  const measured = reported !== "playing" || (progress && observed && progress <= observed && fresh(progress, now));
  const live = fresh(out.lastSeen, now);
  if (live) {
    out.state = "online";
    if (signalAvailable && (signal?.standby === true || reported === "standby")) out.state = "standby";
    else if (signalAvailable && STATES.has(reported) && reported !== "offline" && observed && fresh(observed, now) && observed <= out.lastSeen + 30000 && coherent && measured) out.state = reported;
    else out.alerts.push("playback_unconfirmed");
  } else if (out.lastSeen && signalAvailable && inventoryAvailable) {
    out.state = "offline";
    out.alerts.push("signal_stale");
  } else if (configured && !out.lastSeen) out.alerts.push("configured_no_signal");
  if ((!signalAvailable && signalRequested) || !inventoryAvailable) out.alerts.push("source_unavailable");
  if (out.state === "stalled") out.alerts.push("playback_stalled");
  if (out.state === "paused") out.alerts.push("player_stopped");
  // Content and player labels belong only to a currently observed device.
  if (live && signalAvailable && fresh(timestamp(signal?.lastSeen, now), now)) {
    if (out.state !== "standby") out.content = safeText(signal?.item?.title);
    out.playlist = safeText(signal?.item?.playlist?.name);
    out.player = safeText(signal?.device?.software?.player);
  }
  return out;
}

export function projectFleet(presence, registry, now, presenceOk, registryOk, catalog = new Map()) {
  const data = new Map(EQUIPOS.map(d => [d.id, { presence: null, registry: null, presenceRow: null, registryRow: null }]));
  for (const row of presence || []) {
    const id = equipoDe(row?.machine);
    const at = timestamp(row?.updated, now);
    if (id && at && at > (data.get(id).presence || 0)) { data.get(id).presence = at; data.get(id).presenceRow = row; }
  }
  for (const row of registry || []) {
    const id = equipoDe(row?.id, row?.name, row?.fqdn);
    const at = timestamp(row?.lastSeen, now);
    if (id && at && at > (data.get(id).registry || 0)) { data.get(id).registry = at; data.get(id).registryRow = row; }
  }
  return EQUIPOS.map(d => {
    const p = data.get(d.id), lastSeen = greatest(p.presence, p.registry);
    const online = fresh(p.presence, now, 480000) || fresh(p.registry, now, 300000);
    const state = online ? "online" : lastSeen && presenceOk && registryOk ? "offline" : "unknown";
    return enrichMetadata(device("fleet:" + d.id, d.etiqueta, "fleet", {
      state, lastSeen, sources: ["presence", "fleet"],
      alerts: [...(state === "offline" ? ["signal_stale"] : []), ...(!presenceOk || !registryOk ? ["source_unavailable"] : [])],
    }), [p.registryRow, p.presenceRow], catalog);
  });
}

/** Bounded JSON reads; no redirects, incoming credentials, source-controlled URLs or shared cache. */
async function getJSON(fetcher, url, headers = {}) {
  try {
    const r = await fetcher(url, { method: "GET", cache: "no-store", credentials: "omit", redirect: "manual",
      headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(4500) });
    if (!r.ok || Number(r.headers.get("Content-Length")) > 2 * 1024 * 1024) { await r.body?.cancel(); return null; }
    if (!r.body) return null;
    const reader = r.body.getReader(), chunks = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 2 * 1024 * 1024) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const data = new Uint8Array(bytes);
    let offset = 0;
    for (const part of chunks) { data.set(part, offset); offset += part.byteLength; }
    return JSON.parse(new TextDecoder().decode(data));
  } catch { return null; }
}
const source = (id, ok, now) => ({ id, status: ok ? "ok" : "degraded", updatedAt: ok ? now : null });

function iotState(out, state, now) {
  if (!state || state.estado === "desconocido") return out;
  const seen = timestamp(state.visto, now) || (Number.isFinite(state.edad) ? now - state.edad * 1000 : null);
  // Specialized adapters certify older player formats with their own heartbeat
  // rules (USB/iOS/e-ink). Never convert an unconfirmed physical delivery to playing.
  const map = { emitiendo: "playing", pausa: "paused", conectado: "online", desconectado: "offline" };
  if (map[state.estado]) out.state = map[state.estado];
  if (seen) out.lastSeen = greatest(out.lastSeen, seen);
  if (["online", "playing", "paused"].includes(out.state)) {
    out.content = safeText(state.titulo) || out.content;
    out.playlist = safeText(state.playlist) || out.playlist;
  }
  if (state.incidencia) { out.state = "stalled"; out.alerts.push("playback_stalled"); }
  if (state.pausado && out.state !== "offline") out.state = "paused";
  if (state.estado === "ultimo") { out.state = fresh(out.lastSeen, now) ? "online" : "unknown"; out.alerts.push("physical_unconfirmed"); }
  if (out.state === "playing") out.alerts = out.alerts.filter(x => x !== "playback_unconfirmed");
  return out;
}

export async function buildSnapshot({ env = {}, fetchImpl = fetch, now = Date.now() } = {}) {
  const entries = Object.entries(SOURCE_URLS);
  const results = await Promise.allSettled(entries.map(([, url]) => getJSON(fetchImpl, url)));
  const raw = Object.fromEntries(entries.map(([id], i) => [id, results[i].status === "fulfilled" ? results[i].value : null]));
  const presenceOk = Array.isArray(raw.presence?.presence), registryOk = Array.isArray(raw.fleet?.machines);
  const signageOk = Array.isArray(raw.signage?.screens), gridOk = raw.grid?.ok === true && Array.isArray(raw.grid.screens);
  const bizOk = Array.isArray(raw.biz?.locations);
  const catalog = new Map((bizOk ? raw.biz.locations : []).slice(0, 10000).filter(row => screenId(row?.id)).map(row => [row.id, row]));
  const rows = new Map(), configs = new Map();
  for (const row of (signageOk ? raw.signage.screens : []).slice(0, 1000)) if (screenId(row?.screen)) rows.set(row.screen, row);
  for (const row of (gridOk ? raw.grid.screens : []).slice(0, 1000)) if (screenId(row?.screen)) configs.set(row.screen, row);
  const screenSet = new Set([...ORIGINAL, ...rows.keys(), ...configs.keys(), ...IOT.map(d => d.screen), "fold-carlos-pruebas"]);
  // Configured-only inventory does not make hundreds of network probes, and does
  // not become online. Current registered channels plus known devices are read.
  const observed = [...new Set([...ORIGINAL, ...IOT.map(d => d.screen), "fold-carlos-pruebas", ...rows.keys()])].slice(0, 36);
  const work = [
    ...observed.map(screen => ({ key: "now:" + screen, url: "https://api.admira.store/signage/now?screen=" + encodeURIComponent(screen) })),
    ...CONSOLES.map(c => ({ key: "console:" + c.id, url: c.url,
      headers: c.id === "stream-deck" && env.STREAMDECK_LECTURA_KEY ? { "X-Streamdeck-Lectura": env.STREAMDECK_LECTURA_KEY } : {} })),
    { key: "duo", url: "https://admira.tv/api/twin-sync?screen=iphone-duo" },
    { key: "galleon", url: "https://admira.tv/api/galleon-usb-state" },
    { key: "envivo", url: "https://admira.tv/api/playlist?screen=" + MUSIC_SCREEN + "&player=1&lang=es" },
    { key: "taza", url: "https://www.ainimation.studio/taza/api/mug-status" },
  ];
  const read = await Promise.allSettled(work.map(w => getJSON(fetchImpl, w.url, w.headers)));
  const values = Object.fromEntries(work.map((w, i) => [w.key, read[i].status === "fulfilled" ? read[i].value : null]));
  const devices = [];
  // The installed Android player uses fold-carlos-pruebas; show one Fold 8 only.
  const foldSeen = id => {
    const d = values["now:" + id], row = rows.get(id);
    return greatest(d?.ok && d.screen === id ? timestamp(d.lastSeen, now) : null,
      timestamp(row?.last_seen ?? row?.lastSeen, now));
  };
  const nativeFold = foldSeen("samsung-galaxy-fold-8-mupi"), testFold = foldSeen("fold-carlos-pruebas");
  const foldScreen = testFold !== null && (nativeFold === null || testFold > nativeFold)
    ? "fold-carlos-pruebas" : "samsung-galaxy-fold-8-mupi";
  for (const screen of screenSet) {
    // All Fold 8 aliases identify the same physical phone, never two devices.
    if ((screen === "samsung-fold" || screen === "samsung-galaxy-fold-8-mupi" || screen === "fold-carlos-pruebas") && screen !== foldScreen) continue;
    const signal = values["now:" + screen], row = rows.get(screen), cfg = configs.get(screen);
    const signalOk = signal?.ok === true && signal.screen === screen;
    let out = projectScreen(screen, signalOk ? signal : null, row, now, {
      signalAvailable: signalOk, signalRequested: observed.includes(screen), inventoryAvailable: signageOk, configured: !!cfg, name: cfg?.name,
    });
    if (out.category === "iot") {
      if (screen === "eink-sy11-ab") out = iotState(out, estadoTinta(signalOk ? signal : null, now, raw.signage), now);
      else if (screen === "corsair-galleon-100") {
        const adapted = estadoGalleon(signalOk ? signal : null, values.galleon, raw.signage, now);
        const usb = values.galleon?.state;
        const usbFresh = Number.isFinite(usb?.received) && usb.received <= now + 3000 && now - usb.received < 30000 &&
          typeof usb.paused === "boolean" && Number.isFinite(usb.seconds) && usb.seconds >= 0 &&
          typeof usb.id === "string" && /^\d{12,14}-[a-z0-9_-]{2,64}$/i.test(usb.id);
        const usbObserved = usbFresh && adapted.visto === usb.received && ["emitiendo", "pausa"].includes(adapted.estado);
        const reportedPlayback = typeof signal?.item?.playback?.state === "string" || STATES.has(signal?.health?.status);
        if (usbObserved || !reportedPlayback) {
          // A now-document with an item is not proof of motion. Only the valid
          // physical USB sample can supersede the measured projection.
          if (!usbObserved && adapted.estado === "emitiendo") adapted.estado = "conectado";
          out = iotState(out, adapted, now);
        }
      }
      else if (screen === "iphone-duo") out = iotState(out, estadoDuo(values.duo, null), now);
      else if (screen === "samsung-galaxy-fold-8-mupi" || screen === "fold-carlos-pruebas") {
        const fold = { ok: true, screens: ["samsung-galaxy-fold-8-mupi", "samsung-fold", "fold-carlos-pruebas"].map(id => {
          const d = values["now:" + id];
          if (!d?.ok || d.screen !== id) return null;
          return { screen: id, online: fresh(timestamp(d.lastSeen, now), now, 170000), age_s: (now - (timestamp(d.lastSeen, now) || 0)) / 1000,
            playing: d.item ? { id: d.item.id, kind: d.item.type, title: d.item.title, elapsed_s: d.item.playback?.seconds ?? d.item.position, playlist: d.item.playlist } : null, standby: d.standby };
        }).filter(Boolean) };
        // A legacy Fold snapshot can identify an alias/presence, but cannot
        // override the measured state above. This also preserves rejection of
        // stale observedAt/progressAt and valid paused/stalled/standby reports.
        const reportedPlayback = typeof signal?.item?.playback?.state === "string" || STATES.has(signal?.health?.status);
        if (!reportedPlayback) {
          const adapted = estadoFold(fold, IOT_BY_SCREEN.get(screen).id, raw.signage);
          if (adapted.estado === "emitiendo") adapted.estado = "conectado";
          out = iotState(out, adapted, now);
        }
      } else if (!signal?.item?.playback?.state) {
        const adapted = estadoDirecto(signalOk ? signal : null, screen, now);
        if (adapted.estado === "emitiendo") adapted.estado = "conectado";
        out = iotState(out, adapted, now);
      }
      out.sources.push("iot");
    }
    if (screen === MUSIC_SCREEN && out.lastSeen && fresh(out.lastSeen, now) && !out.playlist) {
      const p = values.envivo?.draft;
      if (values.envivo?.ok === true && p?.screen === MUSIC_SCREEN) out.playlist = safeText(p.name);
    }
    const envivo = screen === MUSIC_SCREEN && values.envivo?.ok === true && values.envivo?.draft?.screen === MUSIC_SCREEN ? values.envivo : null;
    enrichMetadata(out, [cfg, row, signalOk ? signal : null, signalOk ? signal?.device : null,
      signalOk ? signal?.item : null, envivo, envivo?.draft ? { ...envivo.draft, playlist: { name: firstLabel(envivo.draft.name, envivo.draft.playlist) } } : null], catalog, screen);
    devices.push(out);
  }
  devices.push(...projectFleet(presenceOk ? raw.presence.presence : [], registryOk ? raw.fleet.machines : [], now, presenceOk, registryOk, catalog));
  for (const c of CONSOLES) {
    const data = values["console:" + c.id];
    const s = estadoConsola(data, c.id, now);
    if (c.fans) {
      const recentBridge = fresh(timestamp(data?.visto, now), now, 30000) && data?.enLinea === true;
      const faces = new Set((Array.isArray(data?.miniaturas) ? data.miniaturas : []).filter(n => Number.isInteger(n) && n >= 1 && n <= c.fans));
      for (let fan = 1; fan <= c.fans; fan++) {
        const observedFace = recentBridge && faces.has(fan);
        devices.push(enrichMetadata(device("iot:" + c.id + "-fan-" + fan, c.name + " · Ventilador " + fan, "iot", {
          state: observedFace ? "online" : "unknown", lastSeen: observedFace ? timestamp(data.visto, now) : null,
          player: observedFace ? "LCD bridge" : "", sources: ["iot"],
          alerts: [...(observedFace ? [] : ["physical_unconfirmed"]), ...(data?.ok === true ? [] : ["source_unavailable"]), ...(!recentBridge ? ["executor_stale"] : [])],
        }), [data], catalog));
      }
      continue;
    }
    const out = iotState(device("iot:" + c.id + (c.id.startsWith("admiranext") ? "-lcd" : ""), c.name, "iot", {
      sources: ["iot"], alerts: data?.ok === true ? [] : ["source_unavailable"],
    }), s, now);
    if (out.state === "playing" || out.state === "online") out.player = c.id === "stream-deck" ? "Stream Deck" : "LCD bridge";
    if (out.state === "offline") out.alerts.push("executor_stale");
    devices.push(enrichMetadata(out, [data], catalog));
  }
  // A published mug GIF is not proof of receipt by the physical screen.
  const mug = values.taza;
  devices.push(enrichMetadata(device("iot:taza", "PixelMug", "iot", {
    sources: ["iot"], alerts: ["physical_unconfirmed", ...(mug?.ok === true ? [] : ["source_unavailable"])],
  }), [mug], catalog));
  const telemetryOk = observed.every(screen => values["now:" + screen]?.ok === true);
  const sources = [source("presence", presenceOk, now), source("fleet", registryOk, now), source("signage", signageOk, now), source("grid", gridOk, now),
    source("reproduccion", signageOk && telemetryOk, now), source("envivo", values.envivo?.ok === true && values["now:" + MUSIC_SCREEN]?.ok === true, now),
    source("iot", CONSOLES.every(c => values["console:" + c.id]?.ok === true), now), source("biz", bizOk, now)];
  for (const out of devices) {
    if (["playing", "paused", "stalled", "standby", "offline"].includes(out.state)) out.alerts = out.alerts.filter(x => x !== "playback_unconfirmed");
    if (out.state === "paused") out.alerts.push("player_stopped");
    if (out.state === "stalled") out.alerts.push("playback_stalled");
    if (out.state === "offline") out.alerts.push("signal_stale");
    out.alerts = [...new Set(out.alerts)];
  }
  const order = { stalled: 0, paused: 1, playing: 2, online: 3, standby: 4, offline: 5, unknown: 6 };
  devices.sort((a, b) => ({ signage: 0, fleet: 1, iot: 2 }[a.category] - { signage: 0, fleet: 1, iot: 2 }[b.category]) || order[a.state] - order[b.state] || a.name.localeCompare(b.name));
  return { ok: true, updatedAt: now, devices, sources,
    summary: { total: devices.length, playing: devices.filter(d => d.state === "playing").length,
      online: devices.filter(d => ["online", "playing", "paused", "stalled", "standby"].includes(d.state)).length,
      alerts: devices.filter(d => d.alerts.length).length, degraded: sources.filter(s => s.status === "degraded").length } };
}
