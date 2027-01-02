/** Cola privada de instrucciones de FoldPhones. Solo la confirmación del móvil cambia a ejecutada. */
import { sesion, kv } from "../../_lanzadera.js";
import { estadoDuo, estadoFold } from "./monitores.js";
import { onRequestGet as leerMando } from "./mando-iot.js";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { FP_DISPOSITIVOS, fpOrden, fpInterpretar, fpUrl } from "../../../win95-foldphones-lib.mjs";

const PREFIJO = "foldphones:orden:";
const CMD = "https://api.admira.store/locations/cmd";
const DUO = "iphone-duo-fisico", FOLD = "samsung-fold";
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const respuesta = (d, status = 200) => Response.json(d, { status, headers: {
  "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
} });
const opts = () => ({ credentials: "omit", redirect: "manual", signal: AbortSignal.timeout(6000) });
async function leer(f, url) {
  try { const r = await f(url, opts()); return r.ok ? await r.json() : null; } catch { return null; }
}
let cadena = Promise.resolve();
function exclusivo(fn) {
  const p = cadena.then(fn, fn);
  cadena = p.catch(() => {});
  return p;
}

async function lista(store) {
  const keys = [];
  let cursor;
  do {
    const r = await store.list({ prefix: PREFIJO, ...(cursor ? { cursor } : {}) });
    keys.push(...r.keys);
    cursor = r.list_complete === false ? r.cursor : null;
  } while (cursor);
  keys.sort((a, b) => a.name.localeCompare(b.name));
  const out = [];
  // Las entradas guardan también metadata para reducir lecturas; el valor es la fuente principal.
  for (let i = 0; i < keys.length; i += 20) {
    const grupo = await Promise.all(keys.slice(i, i + 20).map(async (k) => {
      const raw = await store.get(k.name);
      try { return raw ? { clave: k.name, ...JSON.parse(raw) } : null; } catch { return null; }
    }));
    for (const x of grupo) if (x) out.push(x);
  }
  return out;
}
async function guardar(store, o) {
  const { clave, ...d } = o;
  // Las pendientes no caducan. El historial terminado se conserva 30 días.
  const fin = ["ejecutada", "fallida", "cancelada"].includes(d.estado);
  await store.put(clave, JSON.stringify(d), fin ? { expirationTtl: 30 * 86400 } : undefined);
}
function publica({ clave, orden, acuse, ...d }) { return d; }

async function dispositivos(f) {
  const [duo, fold, censo] = await Promise.all([
    leer(f, "https://admira.tv/api/twin-sync?screen=iphone-duo"),
    leer(f, "https://mcp-tv.admira.store/now?screens=samsung-galaxy-fold-8-mupi,samsung-fold,fold-carlos-pruebas"),
    leer(f, "https://api.admira.store/signage/screens"),
  ]);
  let ds = estadoDuo(duo, null);
  const ev = duo?.state;
  if (ev?.from === "duo" && ev?.kind === "state" && ev.state?.source === "win95" &&
      Number.isFinite(duo.now) && duo.now - ev.at <= 45000 && duo.now - ev.at >= -2000 && ev.state.on && !ev.state.stopped)
    ds = { estado: "conectado", pantalla: "iphone-duo" };
  const fs = estadoFold(fold, FOLD, censo);
  const online = (s) => ["emitiendo", "pausa", "conectado"].includes(s?.estado);
  return {
    [DUO]: { conectado: online(ds), estado: ds.estado, pantalla: "iphone-duo", ack: ev?.from === "duo" && Number.isInteger(ev.ack) ? ev.ack : null },
    [FOLD]: { conectado: online(fs), estado: fs.estado, pantalla: online(fs) && ["samsung-fold", "fold-carlos-pruebas"].includes(fs.pantalla) ? fs.pantalla : "samsung-galaxy-fold-8-mupi" },
  };
}

/** Capacidades reales según el player registrado. El player web del Fold admite más órdenes que su app Android. */
export function resolver(equipo, accion, valor, pantalla) {
  let a = accion, v = String(valor ?? "");
  if (a === "instruccion") {
    const i = fpInterpretar(equipo, v);
    if (!i) return { accion: a, orden: null, motivo: "El player de este móvil no admite texto libre. La instrucción queda guardada sin enviar." };
    a = i.accion; v = i.valor;
  }
  const orden = fpOrden(equipo, a, v);
  if (!orden) return { accion: a, orden: null, motivo: "El player de este móvil no admite esta acción con el valor indicado. La instrucción queda guardada sin enviar." };
  if (equipo === FOLD && pantalla !== "samsung-fold" && ["captura", "girar", "url", "pause"].includes(a))
    return { accion: a, orden: null, motivo: "La app Android del Fold no admite esta acción. La instrucción queda guardada sin enviar." };
  if (equipo === FOLD && pantalla !== "samsung-fold" && ["next", "prev", "play"].includes(a))
    return { accion: a, orden: null, motivo: "La app Android del Fold no admite esta acción. La instrucción queda guardada sin enviar." };
  return { accion: a, valor: v, orden };
}

async function transmitir(store, o, dev, f) {
  const web = dev.pantalla === "samsung-fold";
  let orden = o.orden;
  if (o.equipo === FOLD) {
    const r = resolver(o.equipo, o.accionOriginal, o.valorOriginal, dev.pantalla);
    if (!r.orden) {
      if (o.motivo !== r.motivo) { o.motivo = r.motivo; await guardar(store, o); }
      return false;
    }
    if (o.accionOriginal === "contenido" && !web) {
      const nuevo = await etiquetaContenido(o.idContenido, f);
      orden = nuevo;
    } else orden = o.accionOriginal === "contenido" ? o.orden : r.orden;
    if (o.accionOriginal === "contenido" && !web) {
      // La app nativa reproduce contenidos mediante etiquetas únicas.
      if (!orden) {
        const motivo = "Este contenido no tiene una etiqueta exclusiva que pueda reproducir la app Android del Fold.";
        if (o.motivo !== motivo) { o.motivo = motivo; await guardar(store, o); }
        return false;
      }
    }
  }
  if (!orden) return false;
  const pantalla = dev.pantalla;
  o.estado = "enviando";
  o.pantalla = pantalla;
  o.motivo = "";
  o.enviado = Date.now();
  await guardar(store, o);
  try {
    const duo = o.equipo === DUO;
    const payload = duo ? { screen: pantalla, from: "twin", kind: "cmd", client: "xpaceos-win95", ...orden }
      : { screen: pantalla, id: pantalla, ...orden };
    const r = await f(duo ? "https://admira.tv/api/twin-sync" : CMD, {
      ...opts(), method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (r.status === 429) {
      o.estado = "en_cola"; o.motivo = "El canal está ocupado; se volverá a intentar.";
    } else if (r.status >= 400 && r.status < 500) {
      o.estado = "fallida"; o.motivo = "El canal rechazó la instrucción.";
    } else if (!r.ok) {
      o.estado = "incierta"; o.motivo = "No se pudo confirmar si el canal recibió la instrucción. No se reenvía automáticamente para evitar duplicados.";
    } else {
      const d = await r.json();
      if (duo ? d?.accepted !== true : d?.ok !== true) {
        o.estado = "incierta"; o.motivo = "El canal no confirmó la recepción.";
      } else {
        // Aceptada por la cola del canal: todavía no es una entrega al móvil.
        o.estado = "en_cola";
        o.transferida = true;
        o.acuse = duo ? { seq: d.seq } : { action: d.action, cid: d.cid, cmd: orden.cmd };
        o.motivo = "En la cola del canal real; esperando confirmación del móvil.";
      }
    }
  } catch {
    o.estado = "incierta";
    o.motivo = "No se pudo confirmar si el canal recibió la instrucción. No se reenvía automáticamente para evitar duplicados.";
  }
  await guardar(store, o);
  return true;
}

async function inventarioStock(f) {
  const d = await leer(f, "https://stock.admira.store/stock/index.json");
  return Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.assets) ? d.assets : [];
}
const idStock = (x) => String(x?.stockId || x?.id || "").replace(/^(?:stock-|default:)/, "");
function etiquetaExclusiva(items, id) {
  const x = items.find((y) => idStock(y) === id);
  if (!x || !Array.isArray(x.tags)) return null;
  for (const raw of x.tags) {
    if (typeof raw !== "string") continue;
    const tag = raw.replace(/^#/, "").toLowerCase();
    if (!/^[a-z0-9_]{3,70}$/.test(tag)) continue;
    const n = items.filter((y) => Array.isArray(y.tags) && y.tags.some((t) => String(t).replace(/^#/, "").toLowerCase() === tag)).length;
    if (n === 1) return { cmd: "tag-" + tag };
  }
  return null;
}
async function etiquetaContenido(id, f) {
  if (!id) return null;
  return etiquetaExclusiva(await inventarioStock(f), id);
}

async function procesar(ctx, f, escribir) {
  const { env, request } = ctx;
  const store = kv(env);
  const [todas, devs] = await Promise.all([lista(store), dispositivos(f)]);
  for (const o of todas) {
    if (!escribir) break;
    if (o.transferida && ["en_cola", "entregada"].includes(o.estado)) {
      let estado = null;
      if (o.equipo === DUO) {
        const d = devs[DUO];
        if (Number.isInteger(o.acuse?.seq) && o.acuse.seq > 0 && d.ack === o.acuse.seq) estado = "executed";
      } else if (o.acuse && UUID.test(String(o.acuse.action || ""))) {
        const r = await leer(f, CMD + "/ack?id=" + encodeURIComponent(o.pantalla) + "&action=" + o.acuse.action + "&_=" + Date.now());
        const a = r?.seen && r.ack;
        if (a && a.cid === o.acuse.cid && a.action === o.acuse.action && a.screen === o.pantalla && a.cmd === o.acuse.cmd)
          estado = a.status;
      }
      if (estado === "executed" || estado === "failed") {
        o.estado = estado === "executed" ? "ejecutada" : "fallida";
        o.motivo = estado === "executed" ? "Confirmado por el móvil." : "El móvil indica que la instrucción falló.";
        o.fin = Date.now();
        await guardar(store, o);
      }
    }
  }
  if (escribir) {
    for (const p of FP_DISPOSITIVOS) {
      const d = devs[p.gemelo];
      if (!d.conectado) continue;
      for (const o of todas.filter((x) => x.equipo === p.gemelo && x.estado === "en_cola" && !x.transferida && x.soportada)) {
        await transmitir(store, o, d, f);
      }
    }
  }
  return {
    ok: true,
    dispositivos: Object.fromEntries(Object.entries(devs).map(([k, d]) => [k, { conectado: d.conectado, estado: d.estado, pantalla: d.pantalla }])),
    ordenes: todas.map(publica).reverse(),
  };
}

async function contenido(request, env, f, equipo) {
  const u = new URL("/api/win95/mando-iot", request.url);
  u.searchParams.set("equipo", equipo);
  const r = await leerMando({ request: new Request(u, { headers: request.headers }), env, fetchImpl: f });
  if (!r.ok) return null;
  return await r.json();
}

export async function onRequestGet(ctx) {
  const { request, env, fetchImpl: f = fetch } = ctx;
  const u = await sesion(request, env, f);
  if (!u.ok) return respuesta({ ok: false }, u.status);
  const store = kv(env);
  if (!store) return respuesta({ ok: false, error: "No hay almacenamiento disponible para la cola." }, 503);
  try {
    const q = new URL(request.url).searchParams;
    if (q.has("contenido")) {
      const equipo = q.get("contenido");
      if (!FP_DISPOSITIVOS.some((d) => d.gemelo === equipo)) return respuesta({ ok: false }, 400);
      const d = await contenido(request, env, f, equipo);
      if (!d) return respuesta({ ok: false, error: "No se pudo consultar la playlist." }, 502);
      return respuesta({ ok: true, nombre: d.nombre, items: d.items.map((x, i) => ({
        indice: i, id: x.id, titulo: x.titulo,
        elegible: equipo === DUO ? !!x.tecla : true,
        valor: equipo === DUO ? (x.tecla ? String(x.tecla) : "") : String(i),
      })) });
    }
    if (q.has("captura")) {
      const equipo = q.get("captura");
      const p = FP_DISPOSITIVOS.find((d) => d.gemelo === equipo);
      if (!p) return respuesta({ ok: false }, 400);
      const pantalla = p.gemelo === FOLD && q.get("web") === "1" ? "samsung-fold" : p.canal;
      const r = await f("https://api.admira.store/signage/shot?screen=" + encodeURIComponent(pantalla), opts());
      const tipo = r.headers.get("content-type") || "";
      if (!r.ok || !/^image\/(jpeg|png|webp)/.test(tipo)) return respuesta({ ok: false, error: "No hay una captura disponible." }, 404);
      return new Response(r.body, { headers: { "Content-Type": tipo, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" } });
    }
    const escribir = await sesion(request, env, f, { escritura: true });
    return respuesta(await exclusivo(() => procesar(ctx, f, escribir.ok)));
  } catch {
    return respuesta({ ok: false, error: "No se pudo leer la cola de instrucciones." }, 503);
  }
}

export async function onRequestPost(ctx) {
  const { request, env, fetchImpl: f = fetch } = ctx;
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return respuesta({ ok: false }, 403);
  const u = await sesion(request, env, f, { escritura: true });
  if (!u.ok) return respuesta({ ok: false }, u.status);
  const store = kv(env);
  if (!store) return respuesta({ ok: false, error: "No hay almacenamiento disponible para la cola." }, 503);
  const raw = await request.text();
  if (raw.length > 4000) return respuesta({ ok: false, error: "La instrucción es demasiado larga." }, 413);
  let b;
  try { b = JSON.parse(raw); } catch { return respuesta({ ok: false }, 400); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return respuesta({ ok: false }, 400);
  return exclusivo(async () => {
    try {
      const todas = await lista(store);
      if (b.cancelar) {
        const o = todas.find((x) => x.id === b.cancelar);
        if (!o || o.transferida || !["en_cola", "incierta"].includes(o.estado))
          return respuesta({ ok: false, error: "Esta instrucción ya no se puede cancelar." }, 409);
        o.estado = "cancelada"; o.motivo = "Cancelada en Win95.";
        await guardar(store, o);
        return respuesta({ ok: true, orden: publica(o) });
      }
      const equipo = b.equipo;
      if (!FP_DISPOSITIVOS.some((d) => d.gemelo === equipo)) return respuesta({ ok: false, error: "Móvil desconocido." }, 400);
      const accion = b.accion;
      if (!["instruccion", "url", "contenido", "mute", "unmute", "captura", "girar", "etiqueta"].includes(accion))
        return respuesta({ ok: false, error: "Acción desconocida." }, 400);
      const valor = b.valor == null ? "" : b.valor;
      if (typeof valor !== "string" || valor.length > 1000) return respuesta({ ok: false, error: "Texto no válido (máximo 1000 caracteres)." }, 400);
      const v = valor.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
      if (["instruccion", "url", "contenido", "girar"].includes(accion) && !v)
        return respuesta({ ok: false, error: "Escribe una instrucción o elige un valor." }, 400);
      if (contieneSecretoArq(v)) return respuesta({ ok: false, error: "No envíes contraseñas ni datos secretos." }, 400);
      if (accion === "url" && !fpUrl(v)) return respuesta({ ok: false, error: "Escribe una URL HTTPS pública válida." }, 400);
      if (b.id != null && !UUID.test(String(b.id))) return respuesta({ ok: false }, 400);
      if (b.id && todas.some((x) => x.id === b.id)) return respuesta({ ok: true, orden: publica(todas.find((x) => x.id === b.id)) });
      if (todas.filter((x) => ["en_cola", "entregada", "enviando"].includes(x.estado)).length >= 60)
        return respuesta({ ok: false, error: "La cola está llena. Cancela alguna instrucción pendiente." }, 409);

      const devs = await dispositivos(f);
      const d = devs[equipo];
      const r = resolver(equipo, accion, v, d.pantalla);
      let texto = v, idContenido = null, orden = r.orden;
      const nombres = { mute: "Silenciar", unmute: "Activar sonido", captura: "Captura", girar: "Girar " + v + "°", url: "Abrir URL: " + v, etiqueta: "Reproducir etiqueta: " + v };
      if (accion !== "instruccion") texto = nombres[accion] || v;
      if (accion === "contenido") {
        const datos = await contenido(request, env, f, equipo);
        if (!datos) return respuesta({ ok: false, error: "No se pudo consultar la playlist." }, 502);
        const item = datos.items?.[b.indice];
        if (!Number.isInteger(b.indice) || !item || item.id !== b.idContenido)
          return respuesta({ ok: false, error: "La playlist ha cambiado. Vuelve a abrirla." }, 409);
        const esperado = equipo === DUO ? String(item.tecla || "") : String(b.indice);
        if (esperado !== v) return respuesta({ ok: false, error: "La playlist ha cambiado. Vuelve a abrirla." }, 409);
        texto = "Reproducir: " + item.titulo;
        idContenido = item.id;
      }
      const id = b.id || crypto.randomUUID();
      const creado = Date.now();
      const o = {
        clave: PREFIJO + String(creado).padStart(13, "0") + "-" + String(todas.length).padStart(5, "0") + "-" + id,
        id, equipo, accion: r.accion, accionOriginal: accion, valorOriginal: v,
        texto, idContenido, orden, soportada: !!orden || (equipo === FOLD && !!fpOrden(equipo,
          accion === "instruccion" ? fpInterpretar(equipo, v)?.accion : accion,
          accion === "instruccion" ? fpInterpretar(equipo, v)?.valor : v)),
        estado: "en_cola", transferida: false, creado, motivo: r.motivo || "",
      };
      await guardar(store, o);
      if (d.conectado && o.soportada) {
        // Respeta el orden de las instrucciones anteriores del mismo móvil.
        const previas = todas.filter((x) => x.equipo === equipo && x.estado === "en_cola" && !x.transferida && x.soportada);
        for (const p of previas) await transmitir(store, p, d, f);
        await transmitir(store, o, d, f);
      } else if (!d.conectado && o.soportada) {
        o.motivo = "Móvil sin conexión. Se enviará cuando vuelva a estar conectado y Win95 consulte la cola.";
        await guardar(store, o);
      }
      return respuesta({ ok: true, orden: publica(o) }, 202);
    } catch {
      return respuesta({ ok: false, error: "No se pudo completar la operación. Comprueba la cola antes de repetirla." }, 503);
    }
  });
}
