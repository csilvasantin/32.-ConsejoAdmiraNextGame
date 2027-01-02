/** Canal privado por Fold. Solo accesible desde Pages mediante service binding. */
const EQUIPOS = new Set(["mix-fold5", "mix-fold8", "mix-prueba"]);
const ACCIONES = new Set(["play", "next", "mute", "wake"]);
const ENC = new TextEncoder();
const J = (d, status = 200) => new Response(JSON.stringify(d), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" }
});
const b64 = bytes => {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function hash(t) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", ENC.encode(String(t))))]
    .map(x => x.toString(16).padStart(2, "0")).join("");
}
function aleatorio() { return [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, "0")).join(""); }
function limpio(v, n = 140) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .replace(/\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, "[mac]").slice(0, n);
}
export function pushPermitido(endpoint) {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.username || u.password || u.port || endpoint.length > 2048) return false;
    return u.hostname === "fcm.googleapis.com" || u.hostname === "updates.push.services.mozilla.com" ||
      u.hostname === "web.push.apple.com" || u.hostname.endsWith(".notify.windows.com");
  } catch { return false; }
}
function inicial() {
  return { creds: [], pares: [], seq: 0, ordenes: [], acuses: {}, visto: 0, lista: null, push: [], idioma: "es" };
}

export class FoldCanal {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.cola = Promise.resolve();
    this.esperas = new Set();
  }
  serial(fn) {
    const p = this.cola.then(fn, fn);
    this.cola = p.catch(() => {});
    return p;
  }
  async estado() { return (await this.ctx.storage.get("estado")) || inicial(); }
  guardar(s) { return this.ctx.storage.put("estado", s); }
  sockets() {
    try { return this.ctx.getWebSockets?.() || []; } catch { return []; }
  }
  async credencial(s, token, equipo) {
    if (typeof token !== "string" || !/^[a-z0-9-]+\.[a-f0-9]{64}$/.test(token)) return null;
    if (token.split(".")[0] !== equipo) return null;
    const h = await hash(token);
    return s.creds.find(c => c.hash === h) || null;
  }
  pendientes(s, ahora = Date.now()) {
    return s.ordenes.filter(o => o.caduca > ahora);
  }
  mensaje(s) {
    return { ok: true, seq: s.seq, ordenes: this.pendientes(s) };
  }
  avisar(s, revocado = false) {
    for (const ws of this.sockets()) {
      try {
        const a = ws.deserializeAttachment?.() || {};
        if (!s.creds.some(c => c.id === a.cred)) { ws.close(1008, "revocado"); continue; }
        if (!revocado) ws.send(JSON.stringify(this.mensaje(s)));
      } catch {}
    }
    for (const f of [...this.esperas]) f();
  }
  async vapid() {
    let v = await this.ctx.storage.get("vapid");
    if (!v) {
      const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
      v = { publica: b64(await crypto.subtle.exportKey("raw", k.publicKey)), privada: await crypto.subtle.exportKey("jwk", k.privateKey) };
      await this.ctx.storage.put("vapid", v);
    }
    return v;
  }
  async enviarPush(s, equipo) {
    if (!s.push.length) return { enviadas: 0, fallidas: 0 };
    const v = await this.vapid();
    const key = await crypto.subtle.importKey("jwk", v.privada, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    let enviadas = 0, fallidas = 0;
    const borrar = new Set();
    await Promise.all(s.push.map(async p => {
      if (!pushPermitido(p.endpoint)) { borrar.add(p.endpoint); return; }
      try {
        const h = b64(ENC.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
        const d = b64(ENC.encode(JSON.stringify({ aud: new URL(p.endpoint).origin,
          exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "https://www.admira.live" })));
        const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, ENC.encode(h + "." + d));
        const r = await (this.env.fetchImpl || fetch)(p.endpoint, {
          method: "POST", redirect: "manual", signal: AbortSignal.timeout(5000),
          headers: { Authorization: "vapid t=" + h + "." + d + "." + b64(sig) + ", k=" + v.publica,
            TTL: "600", Urgency: "high", Topic: equipo.replace(/[^a-zA-Z0-9]/g, ""), "Content-Length": "0" }
        });
        if (r.status === 404 || r.status === 410) borrar.add(p.endpoint);
        if (r.ok) enviadas++; else fallidas++;
      } catch { fallidas++; }
    }));
    if (borrar.size) await this.serial(async () => {
      const actual = await this.estado();
      actual.push = actual.push.filter(p => !borrar.has(p.endpoint));
      await this.guardar(actual);
    });
    return { enviadas, fallidas };
  }
  async nuevaCredencial(s, equipo, tipo) {
    const token = equipo + "." + aleatorio();
    const c = { id: crypto.randomUUID(), hash: await hash(token), tipo: tipo === "android" ? "android" : "web", alta: Date.now(), visto: Date.now() };
    s.creds.push(c);
    while (s.creds.length > 4) {
      const quitada = s.creds.shift();
      s.push = s.push.filter(p => p.cred !== quitada.id);
    }
    await this.guardar(s);
    this.avisar(s, true);
    return { ok: true, token };
  }
  publico(s, cred = null) {
    const ahora = Date.now();
    const ultima = s.ordenes[s.ordenes.length - 1];
    const acuse = ultima ? s.acuses[ultima.id] || null : null;
    const conectado = this.sockets().some(ws => {
      const a = ws.deserializeAttachment?.() || {};
      return s.creds.some(c => c.id === a.cred) && a.tipo === "web";
    });
    return {
      ok: true, vinculado: s.creds.length > 0, conectado,
      notificaciones: s.push.length > 0,
      android: s.creds.some(c => c.tipo === "android"),
      visto: s.visto || 0,
      ...(cred ? { dispositivo: true, tipo: cred.tipo } : {}),
      orden: ultima ? { id: ultima.id, accion: ultima.accion, inicio: ultima.inicio } : null,
      acuse: acuse ? { ...acuse, fresco: ahora - acuse.ts <= 45000 } : null,
      pushResultado: s.pushResultado || null
    };
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const equipo = url.searchParams.get("equipo");
      const token = request.headers.get("X-Fold-Token") || "";
      const s = await this.estado();
      const c = await this.credencial(s, token, equipo);
      if (!c) return J({ ok: false }, 401);
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      const anteriores = this.sockets();
      for (const ws of anteriores.slice(0, Math.max(0, anteriores.length - 7))) { try { ws.close(1000, "reemplazado"); } catch {} }
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ cred: c.id, tipo: c.tipo });
      server.send(JSON.stringify(this.mensaje(s)));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (request.method !== "POST") return J({ ok: false }, 405);
    let b;
    try { b = await request.json(); } catch { return J({ ok: false }, 400); }
    const equipo = b.equipo;
    if (!EQUIPOS.has(equipo)) return J({ ok: false }, 400);

    if (b.op === "esperar") {
      const s = await this.estado();
      const c = await this.credencial(s, b.token, equipo);
      if (!c) return J({ ok: false }, 401);
      await this.serial(async () => {
        const x = await this.estado(), actual = await this.credencial(x, b.token, equipo);
        if (actual && Date.now() - (actual.visto || 0) > 60000) {
          actual.visto = Date.now(); x.visto = Date.now(); await this.guardar(x);
        }
      });
      if (b.esperar && Number(b.desde) === s.seq) {
        await new Promise(resolve => {
          let t;
          const done = () => { clearTimeout(t); this.esperas.delete(done); resolve(); };
          this.esperas.add(done);
          t = setTimeout(done, 20000);
          // Comprobar de nuevo por si llegó una orden entre la lectura y la espera.
          this.serial(async () => { const x = await this.estado(); if (x.seq !== Number(b.desde) || !(await this.credencial(x, b.token, equipo))) done(); });
        });
      }
      const actual = await this.estado();
      if (!(await this.credencial(actual, b.token, equipo))) return J({ ok: false }, 401);
      return J(this.mensaje(actual));
    }

    const r = await this.serial(async () => {
      const s = await this.estado();
      const ahora = Date.now();
      if (b.admin === true) {
        switch (b.op) {
          case "estado": {
            let acuse = null;
            if (b.orden) {
              const o = s.ordenes.find(x => x.id === b.orden);
              if (o) {
                const posteriores = s.ordenes.filter(x => x.seq >= o.seq);
                for (const x of posteriores) if (s.acuses[x.id] && (!acuse || s.acuses[x.id].ts >= acuse.ts)) acuse = s.acuses[x.id];
              }
            }
            const p = this.publico(s);
            if (b.orden) p.acuse = acuse ? { ...acuse, fresco: ahora - acuse.ts <= 45000 } : null;
            return { status: 200, d: p };
          }
          case "par": {
            const codigo = equipo + "." + aleatorio();
            s.pares = s.pares.filter(p => p.caduca > ahora).slice(-3);
            s.pares.push({ hash: await hash(codigo), caduca: ahora + 5 * 60000 });
            await this.guardar(s);
            return { status: 200, d: { ok: true, codigo } };
          }
          case "vincular":
            return { status: 200, d: await this.nuevaCredencial(s, equipo, b.tipo) };
          case "revocar":
            s.creds = []; s.push = []; s.pares = []; s.ordenes = []; s.acuses = {}; s.seq++;
            await this.guardar(s); this.avisar(s, true);
            return { status: 200, d: { ok: true } };
          case "enviar": {
            if (!ACCIONES.has(b.accion)) return { status: 400, d: { ok: false } };
            if (b.accion === "mute" && typeof b.silenciado !== "boolean") return { status: 400, d: { ok: false } };
            const id = typeof b.id === "string" && /^[a-f0-9-]{36}$/.test(b.id) ? b.id : crypto.randomUUID();
            const o = { id, seq: ++s.seq, accion: b.accion, inicio: ahora, caduca: ahora + 10 * 60000 };
            if (b.accion === "mute") o.silenciado = b.silenciado;
            if (b.accion === "play" && b.pieza) {
              if (!s.lista?.items?.some(x => x.id === b.pieza)) { s.seq--; return { status: 400, d: { ok: false, error: "pieza" } }; }
              o.pieza = b.pieza;
            }
            const anteriores = this.pendientes(s, ahora);
            const ultimaAnterior = s.ordenes[s.ordenes.length - 1];
            if (!anteriores.length && ultimaAnterior) anteriores.push(ultimaAnterior);
            s.ordenes = [...anteriores, o].slice(-30);
            const vivos = new Set(s.ordenes.map(x => x.id));
            for (const k of Object.keys(s.acuses)) if (!vivos.has(k)) delete s.acuses[k];
            await this.guardar(s);
            this.avisar(s);
            return { status: 200, d: { ok: true, orden: o }, push: b.accion === "wake" || b.accion === "play" };
          }
          default: return { status: 400, d: { ok: false } };
        }
      }

      if (b.op === "canjear") {
        if (typeof b.codigo !== "string" || !b.codigo.startsWith(equipo + ".")) return { status: 401, d: { ok: false } };
        const h = await hash(b.codigo);
        const p = s.pares.find(x => x.hash === h && x.caduca > ahora);
        if (!p) return { status: 401, d: { ok: false } };
        s.pares = s.pares.filter(x => x !== p);
        return { status: 200, d: await this.nuevaCredencial(s, equipo, "android") };
      }

      const c = await this.credencial(s, b.token, equipo);
      if (!c) return { status: 401, d: { ok: false } };
      switch (b.op) {
        case "yo": {
          const v = await this.vapid();
          return { status: 200, d: { ok: true, equipo, tipo: c.tipo, vapid: v.publica,
            notificaciones: s.push.some(p => p.cred === c.id), seq: s.seq } };
        }
        case "lista":
          if (Array.isArray(b.items)) {
            s.lista = { version: b.version, items: b.items, ts: ahora };
            await this.guardar(s);
          }
          return { status: 200, d: { ok: true, lista: s.lista } };
        case "acuse": {
          const o = s.ordenes.find(x => x.id === b.orden && x.inicio <= ahora + 3000);
          if (!o || ahora - o.inicio > 86400000) return { status: 409, d: { ok: false } };
          // Los latidos pueden referirse a la última orden ya reproducida mientras siga dentro de la cola.
          if (!["descargando", "reproduciendo", "fallo", "cerrado"].includes(b.estado)) return { status: 400, d: { ok: false } };
          if (b.estado === "reproduciendo" && (!b.id || b.local !== true || b.fullscreen !== true)) return { status: 400, d: { ok: false } };
          s.acuses[o.id] = { orden: o.id, estado: b.estado, id: limpio(b.id, 120), titulo: limpio(b.titulo),
            silenciado: b.silenciado !== false, ts: ahora };
          s.visto = ahora; c.visto = ahora;
          await this.guardar(s);
          return { status: 200, d: { ok: true } };
        }
        case "push": {
          const endpoint = b.endpoint;
          if (!pushPermitido(endpoint)) return { status: 400, d: { ok: false } };
          s.push = s.push.filter(p => p.endpoint !== endpoint && p.cred !== c.id);
          s.push.push({ endpoint, cred: c.id });
          if (b.idioma === "en" || b.idioma === "es") s.idioma = b.idioma;
          await this.guardar(s);
          return { status: 200, d: { ok: true } };
        }
        case "salir":
          s.creds = s.creds.filter(x => x.id !== c.id);
          s.push = s.push.filter(p => p.cred !== c.id);
          await this.guardar(s); this.avisar(s, true);
          return { status: 200, d: { ok: true } };
        default: return { status: 400, d: { ok: false } };
      }
    });

    if (r.push) {
      const s = await this.estado();
      const navegadorVisible = Object.values(s.acuses).some(a => a.estado === "reproduciendo" && Date.now() - a.ts < 20000);
      const androidActivo = s.creds.some(c => c.tipo === "android" && Date.now() - c.visto < 120000);
      let resultado = { enviadas: 0, fallidas: 0 };
      if (!navegadorVisible && !androidActivo) resultado = await this.enviarPush(s, equipo);
      await this.serial(async () => {
        const x = await this.estado(); x.pushResultado = resultado; await this.guardar(x);
      });
      r.d.push = resultado;
    }
    return J(r.d, r.status);
  }
  async webSocketMessage(ws, message) {
    if (message === "ping") { try { ws.send("pong"); } catch {} }
  }
  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 || code === 1006 ? 1000 : code, "cerrado"); } catch {}
  }
  async webSocketError(ws) { try { ws.close(1011, "error"); } catch {} }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      const e = url.searchParams.get("equipo");
      if (!EQUIPOS.has(e)) return J({ ok: false }, 400);
      return env.FOLD_CANAL.get(env.FOLD_CANAL.idFromName(e)).fetch(request);
    }
    if (request.method !== "POST") return J({ ok: false }, 404);
    let b;
    try { b = await request.clone().json(); } catch { return J({ ok: false }, 400); }
    if (!b || !EQUIPOS.has(b.equipo)) return J({ ok: false }, 400);
    return env.FOLD_CANAL.get(env.FOLD_CANAL.idFromName(b.equipo)).fetch(request);
  }
};
