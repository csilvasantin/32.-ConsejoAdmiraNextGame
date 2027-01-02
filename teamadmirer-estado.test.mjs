import test from "node:test";
import assert from "node:assert/strict";
import { buildSnapshot, projectScreen, projectFleet, safeText, timestamp, SOURCE_URLS, PLAYBACK_TTL_MS } from "./functions/_teamadmirer.mjs";
import { onRequest } from "./functions/api/win95/teamadmirer/estado.js";
import { emitir, COOKIE } from "./functions/_puerta.js";

const NOW = Date.parse("2026-12-24T11:00:00Z");
const SECRET = "teamadmirer-test-session-signature-0123456789";
const playback = (state, extra = {}) => ({ ok: true, screen: "test-screen", lastSeen: NOW - 1000,
  item: { title: "Observed clip", playlist: { name: "Display queue" }, playback: {
    state, observedAt: NOW - 1000, progressAt: NOW - 1500, ...extra,
  } }, health: { status: state }, device: { software: { player: "Admira TV" } } });
const presence = { last_seen: NOW - 1000 };

function fixtureFetch(overrides = {}) {
  const calls = [];
  const data = {
    [SOURCE_URLS.presence]: { presence: [{ machine: "MacBookPro16", updated: NOW / 1000 - 20, persona: "Trinity", email: "private@example.com", ip: "10.0.0.7" }] },
    [SOURCE_URLS.fleet]: { machines: [{ id: "macstudio", lastSeen: NOW - 1000, mac: "aa:bb:cc:dd:ee:ff", fqdn: "private.local" }] },
    [SOURCE_URLS.signage]: { screens: [
      { screen: "macbookpro16", last_seen: NOW - 1000, ip: "192.168.1.3", role: "canal" },
      { screen: "expanded-five", last_seen: NOW - 1000, role: "canal" },
      { screen: "stalled-six", last_seen: NOW - 1000, role: "canal" },
    ] },
    [SOURCE_URLS.grid]: { ok: true, screens: [{ screen: "configured-only", name: "Configured venue", circuit: "Inventory circuit" }, { screen: "expanded-five", name: "Fifth screen" }] },
    "https://api.admira.store/signage/now?screen=macbookpro16": { ...playback("playing"), screen: "macbookpro16" },
    "https://api.admira.store/signage/now?screen=expanded-five": { ...playback("paused"), screen: "expanded-five" },
    "https://api.admira.store/signage/now?screen=stalled-six": { ...playback("stalled"), screen: "stalled-six" },
    "https://www.admira.store/supercomputer/api/estado": { ok: true, enLinea: true, visto: NOW - 1000, miniaturas: [1, 3], private: "10.1.2.3", token: "never-return" },
    "https://www.admira.store/supercomputer/pc-cocina/api/estado": { ok: true, enLinea: true, visto: NOW - 40000, miniaturas: [1, 2, 3, 4, 5, 6, 7] },
    "https://www.admira.store/objeto/stream-deck/api/estado": { ok: true, enLinea: true, visto: NOW - 1000, hash: "safe-hash" },
    "https://admira.tv/api/playlist?screen=iphone17-mupi&player=1&lang=es": { ok: true, draft: { screen: "iphone17-mupi", name: "Venue music", items: [] } },
    "https://www.ainimation.studio/taza/api/mug-status": { ok: true, gif_at: NOW, status: { text: "private@example.com" } },
    ...overrides,
  };
  const fetcher = async (url, init = {}) => {
    const key = String(url); calls.push({ url: key, init });
    if (Object.hasOwn(data, key)) {
      if (data[key] === null) return new Response(null, { status: 503 });
      if (data[key] instanceof Response) return data[key].clone();
      return Response.json(data[key]);
    }
    if (key.startsWith("https://api.admira.store/signage/now?screen=")) {
      const screen = new URL(key).searchParams.get("screen");
      return Response.json({ ok: true, screen, lastSeen: null });
    }
    return new Response(null, { status: 404 });
  };
  return { fetcher, calls };
}

test("measured playback matches /api/reproduccion's observation and progress contract", () => {
  assert.equal(PLAYBACK_TTL_MS, 330000);
  for (const state of ["playing", "paused", "stalled", "standby"]) {
    assert.equal(projectScreen("test-screen", playback(state), presence, NOW).state, state);
  }
  for (const change of [{ progressAt: null }, { progressAt: NOW - 400000 }, { progressAt: NOW + 1000 }, { observedAt: null }, { observedAt: NOW + 40000 }]) {
    assert.equal(projectScreen("test-screen", playback("playing", change), presence, NOW).state, "online");
  }
  const contradictory = playback("paused"); contradictory.health.status = "playing";
  assert.equal(projectScreen("test-screen", contradictory, presence, NOW).state, "online");
});

test("presence never substitutes for measured playback; failure never makes a device offline", () => {
  const p = projectScreen("test-screen", { ok: true, screen: "test-screen", lastSeen: NOW - 1000 }, presence, NOW);
  assert.equal(p.state, "online"); assert.ok(p.alerts.includes("playback_unconfirmed"));
  const stale = { ...playback("playing"), lastSeen: NOW - 400000 };
  const old = { last_seen: NOW - 400000 };
  assert.equal(projectScreen("test-screen", stale, old, NOW).state, "offline");
  assert.equal(projectScreen("test-screen", stale, old, NOW, { signalAvailable: false }).state, "unknown");
  assert.equal(projectScreen("test-screen", stale, old, NOW, { inventoryAvailable: false }).state, "unknown");
  const configured = projectScreen("configured", null, null, NOW, { configured: true, signalAvailable: false, signalRequested: false });
  assert.equal(configured.state, "unknown");
  assert.deepEqual(configured.alerts, ["configured_no_signal"]);
});

test("Fold legacy adapters cannot promote stale measured playback or overwrite paused/stalled/standby", async () => {
  for (const [screen, id] of [["samsung-galaxy-fold-8-mupi", "iot:samsung-fold"], ["fold-carlos-pruebas", "iot:samsung-fold"], ["galaxy-z-fold5", "iot:galaxy-z-fold5"]]) {
    for (const [state, changes, expected] of [
      ["playing", { observedAt: NOW - 600000, progressAt: NOW - 600000 }, "online"],
      ["playing", { progressAt: NOW - 600000 }, "online"],
      ["playing", { progressAt: null }, "online"],
      ["playing", {}, "playing"],
      ["paused", {}, "paused"],
      ["stalled", {}, "stalled"],
      ["standby", {}, "standby"],
    ]) {
      const signal = { ...playback(state, changes), screen };
      // Real stock IDs exercise the legacy adapter's otherwise valid preview.
      signal.item.id = "1798100000000-example";
      signal.item.type = "video";
      const { fetcher } = fixtureFetch({
        [SOURCE_URLS.signage]: { screens: [{ screen, last_seen: NOW - 1000, online: true, age_seconds: 1 }] },
        ["https://api.admira.store/signage/now?screen=" + screen]: signal,
      });
      const data = await buildSnapshot({ fetchImpl: fetcher, now: NOW });
      const out = data.devices.find(d => d.id === id);
      assert.equal(out.state, expected, screen + " " + state + " " + JSON.stringify(changes));
      if (expected === "online") assert.ok(out.alerts.includes("playback_unconfirmed"));
      if (expected === "paused") assert.ok(out.alerts.includes("player_stopped"));
      if (expected === "stalled") assert.ok(out.alerts.includes("playback_stalled"));
    }
  }
});

test("Galleon fallback preserves measured state and only fresh validated USB can supersede it", async () => {
  const screen = "corsair-galleon-100", id = "1798100000000-testing";
  for (const [state, changes, usb, expected] of [
    ["playing", { observedAt: NOW - 600000, progressAt: NOW - 600000 }, null, "online"],
    ["playing", { progressAt: NOW - 600000 }, null, "online"],
    ["paused", {}, null, "paused"],
    ["stalled", {}, null, "stalled"],
    ["standby", {}, null, "standby"],
    ["paused", {}, { received: NOW - 40000, paused: false, seconds: 12, id }, "paused"],
    ["paused", {}, { received: NOW, paused: false, seconds: 12, id }, "playing"],
    ["playing", {}, { received: NOW, paused: true, seconds: 12, id }, "paused"],
    ["paused", {}, { received: NOW, paused: false, seconds: -1, id }, "paused"],
  ]) {
    const signal = { ...playback(state, changes), screen };
    signal.item.id = id; signal.item.type = "video";
    const { fetcher } = fixtureFetch({
      [SOURCE_URLS.signage]: { screens: [{ screen, last_seen: NOW - 1000, online: true, role: "galleon" }] },
      ["https://api.admira.store/signage/now?screen=" + screen]: signal,
      "https://admira.tv/api/galleon-usb-state": usb ? { state: usb } : null,
    });
    const data = await buildSnapshot({ fetchImpl: fetcher, now: NOW });
    const out = data.devices.find(d => d.id === "iot:galleon-100");
    assert.equal(out.state, expected, state + " " + JSON.stringify(changes) + " " + JSON.stringify(usb));
    if (expected === "online") assert.ok(out.alerts.includes("playback_unconfirmed"));
    if (expected === "paused") assert.ok(out.alerts.includes("player_stopped"));
    if (expected === "stalled") assert.ok(out.alerts.includes("playback_stalled"));
  }
});

test("fleet comes only from Cloudflare heartbeats, merges physical aliases and rejects future time", () => {
  const result = projectFleet([{ machine: "MacBookPro16", updated: NOW / 1000 - 10 }, { machine: "MacStudio", updated: NOW + 600000 }],
    [{ id: "macstudiodecarlos", fqdn: "MacStudio.local", lastSeen: NOW - 3000000 }], NOW, true, true);
  assert.equal(result.length, 13);
  assert.equal(result.find(d => d.id === "fleet:mbp16").state, "online");
  assert.equal(result.find(d => d.id === "fleet:macstudio").state, "offline");
  assert.equal(projectFleet([], [{ id: "macstudio", lastSeen: NOW - 3000000 }], NOW, false, true).find(d => d.id === "fleet:macstudio").state, "unknown");
  assert.equal(timestamp(NOW + 600000, NOW), null);
});

test("unified inventory extends beyond d01–d04 and preserves configured inventory without probes", async () => {
  const { fetcher, calls } = fixtureFetch();
  const result = await buildSnapshot({ fetchImpl: fetcher, now: NOW });
  assert.equal(result.devices.find(d => d.id === "signage:expanded-five").state, "paused");
  assert.equal(result.devices.find(d => d.id === "signage:stalled-six").state, "stalled");
  assert.equal(result.devices.find(d => d.id === "signage:configured-only").state, "unknown");
  assert.deepEqual(result.devices.find(d => d.id === "signage:configured-only").alerts, ["configured_no_signal"]);
  assert.equal(calls.some(c => c.url.endsWith("screen=configured-only")), false);
  assert.equal(result.devices.filter(d => d.category === "fleet").length, 13);
  assert.equal(result.devices.filter(d => /-fan-/.test(d.id)).length, 14);
  assert.equal(result.devices.find(d => d.id === "iot:admiranext01-fan-1").state, "online");
  assert.equal(result.devices.find(d => d.id === "iot:admiranext01-fan-2").state, "unknown");
  assert.equal(result.devices.find(d => d.id === "iot:admiranext05-fan-1").state, "unknown");
  assert.ok(result.devices.find(d => d.id === "iot:admiranext05-fan-1").alerts.includes("executor_stale"));
  assert.equal(result.devices.find(d => d.id === "iot:taza").state, "unknown");
  assert.ok(result.devices.find(d => d.id === "iot:taza").alerts.includes("physical_unconfirmed"));
  assert.ok(result.devices.find(d => d.id === "signage:expanded-five").alerts.includes("player_stopped"));
  assert.equal(result.devices[0].state, "stalled");
  assert.ok(result.sources.some(s => s.id === "envivo"));
});

test("output projection drops addresses, mail, media URLs, arbitrary fields and raw diagnostics", async () => {
  const polluted = playback("playing");
  polluted.screen = "macbookpro16";
  polluted.item.title = "Display private@example.com";
  polluted.item.url = "http://192.168.1.20/private?token=hidden";
  polluted.item.playlist.name = "aa:bb:cc:dd:ee:ff";
  polluted.device.software.player = "Bearer must-not-leak";
  polluted.ip = "192.168.1.12";
  polluted.secret = "never-return-secret";
  const { fetcher } = fixtureFetch({ "https://api.admira.store/signage/now?screen=macbookpro16": polluted });
  const data = await buildSnapshot({ fetchImpl: fetcher, now: NOW });
  const text = JSON.stringify(data);
  assert.doesNotMatch(text, /private@example|192\.168|aa:bb:cc|Bearer |never-return|http:\/\/|https:\/\/|"ip"|"mac"|"email"|"token"|"secret"/);
  const d = data.devices.find(d => d.id === "signage:macbookpro16");
  assert.equal(d.content, ""); assert.equal(d.playlist, ""); assert.equal(d.player, "");
  for (const s of ["2001:db8::1", "user@private", "10.0.0.1", "aa-bb-cc-dd-ee-ff", "https://private.local/"]) assert.equal(safeText(s), "");
});

test("source failure and invalid source schemas degrade independently", async () => {
  const { fetcher } = fixtureFetch({ [SOURCE_URLS.presence]: null, [SOURCE_URLS.fleet]: { machines: "broken" }, [SOURCE_URLS.signage]: { screens: {} } });
  const data = await buildSnapshot({ fetchImpl: fetcher, now: NOW });
  assert.equal(data.ok, true);
  assert.equal(data.sources.find(s => s.id === "signage").status, "degraded");
  assert.equal(data.devices.filter(d => d.category === "fleet" && d.state === "offline").length, 0);
  assert.equal(data.devices.find(d => d.id === "signage:configured-only").state, "unknown");
});

test("upstream requests have fixed destinations, no redirects and no incoming credentials", async () => {
  const { fetcher, calls } = fixtureFetch();
  await buildSnapshot({ env: { STREAMDECK_LECTURA_KEY: "dedicated-streamdeck-only" }, fetchImpl: fetcher, now: NOW });
  assert.ok(calls.length < 50);
  for (const { url, init } of calls) {
    assert.ok(["bot.yokup.com", "fleet.yokup.com", "api.admira.store", "www.admira.store", "admira.tv", "www.ainimation.studio", "brain.digitalavatar.ai"].includes(new URL(url).hostname));
    assert.equal(init.redirect, "manual"); assert.equal(init.credentials, "omit");
    assert.equal(init.headers.Cookie, undefined); assert.equal(init.headers.Authorization, undefined);
    if (init.headers["X-Streamdeck-Lectura"]) assert.equal(url, "https://www.admira.store/objeto/stream-deck/api/estado");
  }
});

test("API requires a valid session before every method and does not read sources for guests", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; throw Error("No network for guests"); };
  for (const method of ["GET", "HEAD", "POST", "OPTIONS", "PUT"]) {
    const res = await onRequest({ request: new Request("https://www.admira.live/api/win95/teamadmirer/estado", { method }), env: { PUERTA_FIRMA: SECRET }, fetchImpl });
    assert.equal(res.status, 401, method);
    assert.equal(res.headers.get("Cache-Control"), "private, no-store");
    assert.equal(res.headers.get("Vary"), "Cookie, Authorization");
  }
  assert.equal(calls, 0);
});

test("authenticated API reads, HEAD, method guard and query guard keep private response headers", async () => {
  const cookie = `${COOKIE}=${(await emitir(SECRET, "persona", "test-user")).valor}`;
  const { fetcher } = fixtureFetch();
  const run = (method, query = "") => onRequest({ request: new Request("https://www.admira.live/api/win95/teamadmirer/estado" + query, { method, headers: { Cookie: cookie, Authorization: "never-forward" } }), env: { PUERTA_FIRMA: SECRET }, fetchImpl: fetcher, now: NOW });
  const response = await run("GET"); assert.equal(response.status, 200);
  assert.ok((await response.json()).devices.length > 30);
  assert.equal((await run("HEAD")).status, 200);
  assert.equal((await run("HEAD")).body, null);
  assert.equal((await run("POST")).status, 405);
  assert.equal((await run("GET", "?url=http://127.0.0.1")).status, 400);
  assert.equal(response.headers.get("Vary"), "Cookie, Authorization");
});
