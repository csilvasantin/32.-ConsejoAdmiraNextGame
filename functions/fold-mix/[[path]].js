/** Player y configuración de los Fold. Ninguna ruta se entrega sin una sesión válida. */
import { sesion } from "../_lanzadera.js";
import { MIX_DISPOSITIVOS } from "../../win95-xpaceos-mix.mjs";
import { lista } from "../api/win95/xpaceos-despertar-mix.js";
import { FOLD_EQUIPOS, FOLD_CABECERAS as H, foldRespuesta as J, canalFold, tokenFold, foldAutenticado, cookieFold, huellaFold } from "../_fold-nube.js";
import { htmlFold } from "./_pagina.js";
import { appFold } from "./_app.js";
import { swFold } from "./_sw.js";
import qrcode from "./_qrcode.js";

const persona = u => !!u?.ok && (u.tipo === "persona" || u.tipo === "google");
const idioma = url => url.searchParams.get("lang") === "en" || url.pathname === "/fold-mix/en" ? "en" : "es";

function medioSeguro(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
    const h = u.hostname.toLowerCase();
    if (!h.includes(".") || h.includes(":") || h.startsWith("[") || /^[\d.]+$/.test(h)) return false;
    return !/(^|\.)(localhost|local|internal|ts\.net)$/.test(h);
  } catch { return false; }
}
async function obtenerLista(env, dev, f, forzar = false) {
  const previo = await canalFold(env, dev.equipo, "lista", { token: dev.token });
  if (previo.status !== 200) return previo;
  const l = previo.d.lista;
  if (!forzar && l && Date.now() - l.ts < 60000) return previo;
  let items;
  if (dev.equipo === "mix-prueba") {
    const muestras = [
      { titulo: "Mix · prueba 1", color: "#164e63" },
      { titulo: "Mix · prueba 2", color: "#3f3f80" }
    ];
    items = [];
    for (let i = 0; i < muestras.length; i++) {
      const x = muestras[i];
      items.push({ id: "prueba-" + (i + 1), titulo: x.titulo, tipo: "image", segundos: 12,
        url: "https://www.admira.live/fold-mix/api/media?pieza=prueba-" + (i + 1),
        version: await huellaFold(x.titulo + x.color) });
    }
  } else {
    const d = MIX_DISPOSITIVOS.find(x => x.id === dev.equipo);
    items = (await lista(f, d)).filter(x => medioSeguro(x.url)).slice(0, 30);
    items = await Promise.all(items.map(async x => ({
      id: x.id || await huellaFold(x.url), titulo: x.titulo, tipo: x.tipo, segundos: x.segundos,
      url: x.url, version: await huellaFold(x.url + "|" + x.tipo)
    })));
  }
  if (!items.length && l?.items?.length) return previo;
  const version = await huellaFold(JSON.stringify(items.map(x => [x.id, x.version, x.titulo, x.segundos])));
  return canalFold(env, dev.equipo, "lista", { token: dev.token, items, version });
}
function publica(l) {
  return { ok: true, version: l?.version || "", items: (l?.items || []).map(x => ({
    id: x.id, titulo: x.titulo, tipo: x.tipo, segundos: x.segundos,
    descarga: "pendiente",
    url: "/fold-mix/api/media?pieza=" + encodeURIComponent(x.id) + "&v=" + encodeURIComponent(x.version)
  })) };
}

export async function onRequest(context) {
  const { request, env, fetchImpl: f = fetch } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/fold-mix\/?/, "").replace(/\/$/, "");
  const method = request.method;
  try {
    if (!["GET", "HEAD", "POST"].includes(method)) return J({ ok: false }, 405);
    const token = tokenFold(request);
    let dev = token ? await foldAutenticado(request, env) : null;

    if (method === "POST") {
      const origen = request.headers.get("Origin");
      const bearer = (request.headers.get("Authorization") || "").startsWith("Bearer ");
      if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return J({ ok: false }, 403);
      if (origen !== url.origin && !(bearer && dev && !origen)) return J({ ok: false }, 403);
      let b;
      try {
        const t = await request.text();
        if (t.length > 4096) return J({ ok: false }, 413);
        b = JSON.parse(t);
      } catch { return J({ ok: false }, 400); }
      if (!b || typeof b !== "object" || Array.isArray(b)) return J({ ok: false }, 400);

      if (path === "api/acuse" || path === "api/push" || path === "api/salir") {
        if (!dev) return J({ ok: false }, 401);
        if (b.equipo && b.equipo !== dev.equipo) return J({ ok: false }, 403);
        let datos = { token: dev.token }, op;
        if (path === "api/acuse") {
          op = "acuse";
          datos = { ...datos, orden: b.orden, estado: b.estado, id: b.id, titulo: b.titulo,
            local: b.local, fullscreen: b.fullscreen, silenciado: b.silenciado };
        } else if (path === "api/push") {
          op = "push"; datos.endpoint = b.endpoint; datos.idioma = b.idioma === "en" ? "en" : "es";
        } else op = "salir";
        const r = await canalFold(env, dev.equipo, op, datos);
        return J(r.d, r.status, op === "salir" && r.status === 200 ? { "Set-Cookie": cookieFold() } : {});
      }

      const u = await sesion(request, env, f, { escritura: true });
      if (!u.ok) return J({ ok: false }, u.status);
      if (!persona(u)) return J({ ok: false }, 403);
      if (!FOLD_EQUIPOS.includes(b.equipo)) return J({ ok: false }, 400);
      let r;
      if (path === "api/vincular") {
        if (dev && dev.equipo === b.equipo && dev.info.tipo === "web") return J({ ok: true, equipo: b.equipo });
        if (dev) await canalFold(env, dev.equipo, "salir", { token: dev.token });
        r = await canalFold(env, b.equipo, "vincular", { tipo: "web" }, true);
        if (r.status !== 200 || !r.d.token) return J({ ok: false }, r.status === 200 ? 503 : r.status);
        // La credencial del navegador solo viaja en una cookie HttpOnly.
        return J({ ok: true, equipo: b.equipo }, 200, { "Set-Cookie": cookieFold(r.d.token) });
      }
      if (path === "api/par") {
        // Código de un solo uso para entregar la vinculación a la app Android del mismo teléfono.
        r = await canalFold(env, b.equipo, "par", {}, true);
        if (r.status !== 200) return J({ ok: false }, r.status);
        return J({ ok: true, enlace: "intent://vincular?codigo=" + encodeURIComponent(r.d.codigo) +
          "#Intent;scheme=admiramix;package=live.admira.mix;end" });
      }
      if (path === "api/prueba") {
        // Solo el canal aislado de pruebas entrega una credencial Bearer para simular un dispositivo.
        if (b.equipo !== "mix-prueba") return J({ ok: false }, 403);
        r = await canalFold(env, b.equipo, "vincular", { tipo: "web" }, true);
        return J(r.d, r.status);
      }
      if (path === "api/orden") {
        r = await canalFold(env, b.equipo, "enviar", { accion: b.accion, silenciado: b.silenciado, pieza: b.pieza }, true);
        return J(r.d, r.status);
      }
      if (path === "api/revocar") {
        r = await canalFold(env, b.equipo, "revocar", {}, true);
        return J(r.d, r.status);
      }
      return J({ ok: false }, 404);
    }

    const adminOnly = path === "configurar" || path === "api/estado" || path === "api/qr" || path === "admira-mix.apk";
    const u = (!dev || adminOnly || ["", "en", "configurar"].includes(path)) ? await sesion(request, env, f) : { ok: false, status: 401 };
    const admin = persona(u);
    if (adminOnly && !admin) return J({ ok: false }, u.ok ? 403 : u.status || 401);
    if (!dev && !admin) return J({ ok: false }, u.status || 401);

    if (path === "" || path === "en" || path === "configurar") {
      const lang = idioma(url);
      return new Response(method === "HEAD" ? null : htmlFold(lang, path === "configurar"), {
        headers: { ...H, "content-type": "text/html; charset=utf-8",
          "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' wss://" + url.host + "; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" }
      });
    }
    if (path === "app.js" || path === "sw.js" || path === "app.css") {
      const contenido = path === "app.js" ? appFold : path === "sw.js" ? swFold : (await import("./_pagina.js")).cssFold;
      return new Response(contenido, { headers: { ...H, "content-type": path === "app.css" ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8",
        ...(path === "sw.js" ? { "Service-Worker-Allowed": "/fold-mix/" } : {}) } });
    }
    if (path === "manifest.webmanifest") {
      const e = dev?.equipo || (FOLD_EQUIPOS.includes(url.searchParams.get("device")) ? url.searchParams.get("device") : "mix-fold5");
      const lang = idioma(url);
      return new Response(JSON.stringify({
        id: "/fold-mix/?device=" + e, name: "admira.tv · Mix", short_name: "Admira Mix",
        start_url: "/fold-mix/?device=" + e + "&lang=" + lang + "&iniciar=1", scope: "/fold-mix/",
        display: "fullscreen", display_override: ["fullscreen", "standalone"], orientation: "any",
        background_color: "#000000", theme_color: "#000000", lang,
        icons: [
          { src: "/windows95/icons/win95-192.png", sizes: "192x192", type: "image/png" },
          { src: "/windows95/icons/win95-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
        ]
      }), { headers: { ...H, "content-type": "application/manifest+json" } });
    }
    if (path === "admira-mix.apk") {
      if (!env.ASSETS) return J({ ok: false }, 503);
      const r = await env.ASSETS.fetch(new Request(url.origin + "/fold-mix-instalador/admira-mix.apk"));
      if (!r.ok || (r.headers.get("content-type") || "").includes("text/html")) return J({ ok: false }, 404);
      return new Response(r.body, { headers: { ...H, "content-type": "application/vnd.android.package-archive",
        "content-disposition": 'attachment; filename="Admira-Mix.apk"' } });
    }
    if (path === "api/qr") {
      const e = url.searchParams.get("device");
      if (!["mix-fold5", "mix-fold8"].includes(e)) return J({ ok: false }, 400);
      const q = qrcode(0, "M");
      q.addData("https://www.admira.live/fold-mix/?device=" + e + "&lang=" + idioma(url));
      q.make();
      const n = q.getModuleCount();
      let cells = "";
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) cells += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z";
      return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + 8) + " " + (n + 8) +
        '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + cells + '" fill="#000"/></svg>',
        { headers: { ...H, "content-type": "image/svg+xml" } });
    }
    if (path === "api/estado") {
      const pedidos = url.searchParams.get("device");
      const ids = pedidos ? [pedidos] : ["mix-fold5", "mix-fold8"];
      if (ids.some(e => !FOLD_EQUIPOS.includes(e))) return J({ ok: false }, 400);
      const rs = await Promise.all(ids.map(e => canalFold(env, e, "estado", {
        ...(url.searchParams.get("orden") ? { orden: url.searchParams.get("orden") } : {})
      }, true)));
      return J({ ok: rs.every(r => r.status === 200), dispositivos: Object.fromEntries(ids.map((e, i) => [e, rs[i].d])) },
        rs.every(r => r.status === 200) ? 200 : 503);
    }
    if (path === "api/yo") return J({ ok: true, administrador: admin, dispositivo: dev?.equipo || null,
      vapid: dev?.info.vapid || null, notificaciones: !!dev?.info.notificaciones });
    if (!dev) return J({ ok: false }, 401);
    const pedido = url.searchParams.get("equipo");
    if (pedido && pedido !== dev.equipo) return J({ ok: false }, 403);

    if (path === "api/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return J({ ok: false }, 426);
      const o = request.headers.get("Origin");
      if (o !== url.origin) return J({ ok: false }, 403);
      if (!env.FOLD_NUBE) return J({ ok: false }, 503);
      return env.FOLD_NUBE.fetch(new Request("https://fold-nube.internal/?equipo=" + dev.equipo, {
        headers: { Upgrade: "websocket", "X-Fold-Token": dev.token }
      }));
    }
    if (path === "api/ordenes") {
      const r = await canalFold(env, dev.equipo, "esperar", { token: dev.token,
        desde: Number(url.searchParams.get("desde") || 0), esperar: url.searchParams.get("esperar") === "1" });
      return J(r.d, r.status);
    }
    if (path === "api/lista") {
      const r = await obtenerLista(env, dev, f, url.searchParams.get("actualizar") === "1");
      if (r.status !== 200) return J({ ok: false }, r.status);
      const l = r.d.lista;
      if (l && url.searchParams.get("version") === l.version) return J({ ok: true, sinCambios: true, version: l.version });
      return J(publica(l));
    }
    if (path === "api/media") {
      let r = await obtenerLista(env, dev, f);
      if (r.status !== 200) return J({ ok: false }, r.status);
      const item = r.d.lista?.items.find(x => x.id === url.searchParams.get("pieza"));
      if (!item) return J({ ok: false }, 404);
      if (dev.equipo === "mix-prueba") {
        const color = item.id === "prueba-1" ? "#164e63" : "#3f3f80";
        return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280"><rect width="720" height="1280" fill="' +
          color + '"/><text x="360" y="640" fill="white" text-anchor="middle" font-family="Arial" font-size="52">' + item.titulo + '</text></svg>',
          { headers: { ...H, "content-type": "image/svg+xml" } });
      }
      if (!medioSeguro(item.url)) return J({ ok: false }, 400);
      let destino = item.url, media = null;
      for (let i = 0; i < 4; i++) {
        media = await f(destino, { credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(60000) });
        if (![301, 302, 303, 307, 308].includes(media.status)) break;
        const loc = media.headers.get("location");
        await media.body?.cancel();
        if (!loc) return J({ ok: false }, 502);
        destino = new URL(loc, destino).href;
        if (!medioSeguro(destino)) return J({ ok: false }, 502);
        media = null;
      }
      if (!media?.ok) return J({ ok: false }, 502);
      let tipo = (media.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!tipo || tipo === "application/octet-stream") {
        const ext = new URL(item.url).pathname.split(".").pop().toLowerCase();
        tipo = ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp",
          avif: "image/avif", mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4v: "video/mp4" })[ext] || "";
      }
      if (!(tipo.startsWith("image/") || tipo.startsWith("video/"))) { await media.body?.cancel(); return J({ ok: false }, 502); }
      return new Response(media.body, { headers: { ...H, "content-type": tipo,
        "content-security-policy": "default-src 'none'; sandbox" } });
    }
    return J({ ok: false }, 404);
  } catch { return J({ ok: false }, 503); }
}
