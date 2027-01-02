/** Cola privada de instrucciones de FoldPhones. Solo la confirmación del móvil cambia a ejecutada. */
import { sesion, kv } from "../../_lanzadera.js";
import { estadoDuo, estadoFold } from "./monitores.js";
import { onRequestGet as leerMando } from "./mando-iot.js";
import { contieneSecretoArq } from "../../../win95-arquitecto-lib.mjs";
import { FP_DISPOSITIVOS, fpOrden, fpInterpretar, fpUrl } from "../../../win95-foldphones-lib.mjs";
import { enviarMuro } from "./proyeccion-iot.js";
import { FP_VIGENCIA, fpOrdenNavegador } from "../../../win95-foldphones-navegador-lib.mjs";
import { interpretarConIA } from "../../../win95-foldphones-ia-lib.mjs";
import { FP_REMOTO_TTL, fpNormalizarEventoRemoto, fpPantallaRemota } from "../../../win95-foldphones-remoto-lib.mjs";

const NAV = "foldphones:navegador:";
const FOTO = "foldphones:captura:";
const VISTA = "foldphones:vista:";
const VISTA_MS = 45000;
const ESPERA_NAV = "En espera de que Win95 del móvil recoja la instrucción.";

/** R2 privado y de lectura inmediata; conserva las instrucciones anteriores guardadas en KV. */
function almacen(env) {
  const legacy = kv(env), r2 = env?.OJOS_R2;
  if (!r2) return legacy;
  const pref = "foldphones-privado/v1/";
  return {
    async get(k) {
      const o = await r2.get(pref + k);
      if (o) return await o.text();
      return legacy ? await legacy.get(k) : null;
    },
    async put(k, v, op = {}) {
      await r2.put(pref + k, v, { customMetadata: op.expirationTtl ? { caduca: String(Date.now() + op.expirationTtl * 1000) } : {} });
    },
    async list({ prefix }) {
      const names = new Set(), caducadas = new Set();
      let cursor;
      do {
        const r = await r2.list({ prefix: pref + prefix, cursor, limit: 1000, include: ["customMetadata"] });
        for (const o of r.objects) {
          const k = o.key.slice(pref.length);
          if (Number(o.customMetadata?.caduca) && Number(o.customMetadata.caduca) < Date.now()) {
            caducadas.add(k);
            await r2.delete(o.key);
          } else names.add(k);
        }
        cursor = r.truncated ? r.cursor : undefined;
      } while (cursor);
      if (legacy) {
        do {
          const r = await legacy.list({ prefix, ...(cursor ? { cursor } : {}) });
          for (const k of r.keys) if (!caducadas.has(k.name)) names.add(k.name);
          cursor = r.list_complete === false ? r.cursor : undefined;
        } while (cursor);
      }
      return { keys: [...names].map(name => ({ name })), list_complete: true };
    },
  };
}

async function jsonStore(store, k) {
  const raw = await store.get(k);
  return raw ? JSON.parse(raw) : null;
}
const reciente = (at, ahora = Date.now()) => Number.isFinite(at) && ahora - at <= FP_VIGENCIA;
async function huella(id) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join("");
}
function navegadorActivo(n) {
  const ahora = Date.now();
  const activos = Object.entries(n?.clientes || {}).filter(([, c]) => reciente(c.at, ahora));
  activos.sort((a, b) => Number(!!b[1].manual) - Number(!!a[1].manual) ||
    (a[1].manual && b[1].manual ? b[1].desde - a[1].desde : a[1].desde - b[1].desde));
  return activos[0]?.[0] || null;
}
function esperarNavegador(o) {
  const b = fpOrdenNavegador(o.equipo, o.accionOriginal, o.valorOriginal);
  if (!b) return false;
  o.navegadorPendiente = true;
  o.soportada = true;
  o.motivo = ESPERA_NAV;
  return true;
}
const pendiente = o => o.estado === "en_cola" && !o.transferida;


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
function publica({ clave, orden, acuse, receptor, ...d }) { return d; }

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
    [DUO]: { conectado: online(ds), estado: ds.estado, pantalla: "iphone-duo", ultimaSenal: Number.isFinite(ev?.at) ? ev.at : null, ack: ev?.from === "duo" && Number.isInteger(ev.ack) ? ev.ack : null },
    [FOLD]: { conectado: online(fs), estado: fs.estado, ultimaSenal: senalFold(fold, fs), pantalla: online(fs) && ["samsung-fold", "fold-carlos-pruebas"].includes(fs.pantalla) ? fs.pantalla : "samsung-galaxy-fold-8-mupi" },
  };
}

function senalFold(fold, fs) {
  const pantallas = Array.isArray(fold?.screens) ? fold.screens : [];
  const s = pantallas.find(x => x.screen === fs.pantalla && Number.isFinite(x.age_s)) ||
    pantallas.filter(x => Number.isFinite(x.age_s)).sort((a, b) => a.age_s - b.age_s)[0];
  const ahora = Date.parse(fold?.at || "") || Date.now();
  return s ? ahora - s.age_s * 1000 : null;
}

async function todosDispositivos(store, f) {
  const [devs, navs] = await Promise.all([
    dispositivos(f),
    Promise.all([DUO, FOLD].map(e => jsonStore(store, NAV + e))),
  ]);
  [DUO, FOLD].forEach((equipo, i) => {
    const n = navs[i], d = devs[equipo];
    d.navegadorActivo = !!navegadorActivo(n);
    if (d.navegadorActivo) {
      d.conectado = true; d.estado = "conectado"; d.ultimaSenal = n.ultimo;
    } else if (n?.ultimo && (!d.ultimaSenal || n.ultimo > d.ultimaSenal)) d.ultimaSenal = n.ultimo;
  });
  return devs;
}

/** Lectura del estado real de los móviles para el editor Custom; no entrega órdenes. */
export async function estadoCustomFoldPhones(env, f = fetch) {
  const store = almacen(env);
  return store ? await todosDispositivos(store, f) : null;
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
  const store = almacen(env);
  const [todas, devs] = await Promise.all([lista(store), todosDispositivos(store, f)]);
  for (const o of todas) {
    if (!escribir) break;
    if (!o.navegador && o.transferida && ["en_cola", "entregada"].includes(o.estado)) {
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
      for (const o of todas.filter((x) => x.equipo === p.gemelo && pendiente(x))) {
        if (d.navegadorActivo) {
          if ((!o.navegadorPendiente || !o.soportada) && esperarNavegador(o)) await guardar(store, o);
        } else if (o.soportada) {
          await transmitir(store, o, d, f);
        }
      }
    }
  }
  return {
    ok: true,
    dispositivos: Object.fromEntries(Object.entries(devs).map(([k, d]) => [k, {
      conectado: d.conectado, estado: d.estado, pantalla: d.navegadorActivo ? "win95" : d.pantalla,
      canal: d.navegadorActivo ? "win95" : "admira.tv", ultimaSenal: d.ultimaSenal || null,
    }])),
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
  const store = almacen(env);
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
    if (q.has("vista")) {
      const equipo = q.get("vista");
      if (![DUO, FOLD].includes(equipo)) return respuesta({ ok: false }, 400);
      const vista = await jsonStore(store, VISTA + equipo);
      const edad = vista?.at ? Date.now() - vista.at : Infinity;
      if (!vista?.datos || edad < -2000 || edad > VISTA_MS) {
        const devs = await todosDispositivos(store, f);
        const d = devs[equipo];
        const motivo = d?.navegadorActivo ? "sin-senal" : (d?.conectado ? "sin-senal" : "parado");
        return respuesta({ ok: false, motivo, canal: d?.navegadorActivo ? "win95" : "admira.tv" }, 404);
      }
      const bytes = Uint8Array.from(atob(vista.datos), c => c.charCodeAt(0));
      return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
        "X-FoldPhones-Vista": vista.tv ? "admira.tv" : "win95", "X-FoldPhones-Modo": vista.modo || "" } });
    }
    if (q.has("lista")) {
      const equipo = q.get("lista");
      if (![DUO, FOLD].includes(equipo)) return respuesta({ ok: false }, 400);
      const d = await contenido(request, env, f, equipo);
      if (!d) return respuesta({ ok: false, error: "No se pudo consultar la playlist." }, 502);
      const stock = await inventarioStock(f);
      const items = [];
      for (const item of d.items || []) {
        const x = stock.find(y => idStock(y) === String(item.id).replace(/^(?:stock-|default:)/, ""));
        const url = x && fpUrl(x.url);
        if (url) items.push({ id: item.id, titulo: item.titulo, tipo: x.type || "", url });
      }
      return respuesta({ ok: true, items });
    }
    if (q.has("muro")) {
      const equipo = q.get("muro");
      if (![DUO, FOLD].includes(equipo)) return respuesta({ ok: false }, 400);
      const screen = equipo === DUO ? "iphone-duo" : "fold-carlos-pruebas";
      const muro = await leer(f, "https://admira.tv/api/wall?group=xpaceos&screen=" + encodeURIComponent(screen));
      return respuesta({ ok: true, ...(muro || { active: false, mode: "own" }), screen });
    }
    if (q.has("captura")) {
      const equipo = q.get("captura");
      const p = FP_DISPOSITIVOS.find((d) => d.gemelo === equipo);
      if (!p) return respuesta({ ok: false }, 400);
      const foto = await jsonStore(store, FOTO + equipo);
      if (q.get("navegador") === "1" || (!q.has("web") && !q.has("player") && foto)) {
        if (!foto || (q.has("id") && q.get("id") !== foto.id)) return respuesta({ ok: false, error: "No hay una captura disponible." }, 404);
        const bytes = Uint8Array.from(atob(foto.datos), c => c.charCodeAt(0));
        return new Response(bytes, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow", "X-FoldPhones-Captura": foto.tipo } });
      }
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

async function medioNavegador(request, env, f, o, accion) {
  const equipo = o.equipo;
  if (accion === "contenido" || accion === "etiqueta") {
    const items = await inventarioStock(f);
    let x;
    if (accion === "contenido" && o.idContenido) x = items.find(y => idStock(y) === String(o.idContenido).replace(/^(?:stock-|default:)/, ""));
    if (accion === "etiqueta") {
      const listaTags = String(fpOrdenNavegador(equipo, o.accionOriginal, o.valorOriginal)?.valor || "").toLowerCase().split(",");
      x = items.find(y => !y.oculto && Array.isArray(y.tags) && y.tags.some(t => listaTags.includes(String(t).toLowerCase())));
    }
    const u = x && fpUrl(x.url);
    if (u) return { url: u, tipo: x.type || "", titulo: String(x.title || x.titulo || "").slice(0, 160) };
  }
  // Instrucciones numéricas: elegir de la playlist y resolver su archivo.
  if (accion === "contenido" || accion === "next" || accion === "prev") {
    const datos = await contenido(request, env, f, equipo);
    const plan = datos?.items || [];
    if (!plan.length) return null;
    let i = 0;
    if (accion === "contenido") {
      i = o.idContenido ? plan.findIndex(x => x.id === o.idContenido) :
        equipo === DUO ? plan.findIndex(x => Number(x.tecla) === Number(fpOrdenNavegador(equipo, o.accionOriginal, o.valorOriginal)?.valor)) :
        Number(fpOrdenNavegador(equipo, o.accionOriginal, o.valorOriginal)?.valor);
    } else {
      const nav = await jsonStore(almacen(env), NAV + equipo);
      const previo = Number.isInteger(nav?.indice) ? nav.indice : -1;
      i = accion === "next" ? (previo + 1) % plan.length : (previo <= 0 ? plan.length - 1 : previo - 1);
    }
    const item = plan[i];
    if (!item) return null;
    const x = (await inventarioStock(f)).find(y => idStock(y) === String(item.id).replace(/^(?:stock-|default:)/, ""));
    const u = x && fpUrl(x.url);
    if (!u) return null;
    const store = almacen(env), nav = await jsonStore(store, NAV + equipo);
    if (nav) { nav.indice = i; await store.put(NAV + equipo, JSON.stringify(nav)); }
    return { url: u, tipo: x.type || "", titulo: String(item.titulo || "").slice(0, 160) };
  }
  return null;
}

const DETALLES = {
  mensaje: "Aviso mostrado en Win95 del móvil.",
  abrir_app: "Ventana abierta en Win95 del móvil.",
  abrir_demo: "Demo abierta en Win95 del móvil.",
  win95: "Captura de la vista de Win95; el navegador no permite capturar automáticamente la pantalla real.",
  pantalla: "Captura de la pantalla real del móvil.",
  ejecutada: "Confirmado por Win95 del móvil.",
  interaccion: "Entregada a Win95; el móvil espera que pulses para reproducir el contenido.",
  enlace: "Enlace entregado a Win95 del móvil; puedes abrirlo desde el aviso.",
  url: "Página abierta en una ventana de Win95 del móvil.",
  fallo: "El móvil no pudo ejecutar la instrucción en Win95.",
};

async function canalNavegador(ctx, store, b, f) {
  const { request, env } = ctx;
  const equipo = b.equipo;
  if (![DUO, FOLD].includes(equipo) || !UUID.test(String(b.cliente || ""))) return respuesta({ ok: false }, 400);
  const cliente = await huella(b.cliente), ahora = Date.now();

  if (b.navegador === "acuse") {
    const todas = await lista(store);
    const o = todas.find(x => x.id === b.id && x.equipo === equipo);
    if (!o || !o.navegador || o.receptor !== cliente) return respuesta({ ok: false, error: "Instrucción desconocida." }, 409);
    if (!["entregada", "ejecutada", "fallida"].includes(b.estado)) return respuesta({ ok: false }, 400);
    if (["ejecutada", "fallida", "cancelada"].includes(o.estado)) {
      if (o.estado === b.estado) return respuesta({ ok: true });
      return respuesta({ ok: false, error: "La instrucción ya terminó." }, 409);
    }
    if (b.estado === "ejecutada" && o.accionNavegador === "captura") {
      const m = typeof b.captura === "string" && b.captura.length <= 1100000 && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.captura);
      if (!m) return respuesta({ ok: false, error: "Captura no válida." }, 400);
      let bytes;
      try { bytes = atob(m[1]); } catch { return respuesta({ ok: false }, 400); }
      if (bytes.length < 100 || bytes.charCodeAt(0) !== 255 || bytes.charCodeAt(1) !== 216 || bytes.charCodeAt(2) !== 255)
        return respuesta({ ok: false, error: "Captura no válida." }, 400);
      o.tipoCaptura = b.tipoCaptura === "pantalla" ? "pantalla" : "win95";
      await store.put(FOTO + equipo, JSON.stringify({ id: o.id, datos: m[1], tipo: o.tipoCaptura, at: ahora }));
    }
    o.estado = b.estado;
    if (b.estado === "entregada") {
      o.entregado ||= ahora;
      o.motivo = b.detalle === "interaccion" || b.detalle === "enlace" ? DETALLES[b.detalle] : "Entregada a Win95 del móvil.";
    } else {
      o.fin = ahora;
      const baseMotivo = b.estado === "fallida" ? DETALLES.fallo :
        o.accionNavegador === "captura" ? DETALLES[o.tipoCaptura] :
        o.accionNavegador === "abrir_app" ? DETALLES.abrir_app :
        o.accionNavegador === "abrir_demo" ? DETALLES.abrir_demo :
        o.accionNavegador === "mensaje" ? DETALLES.mensaje :
        o.accionNavegador === "url" ? DETALLES.url : DETALLES.ejecutada;
      o.motivo = o.ia?.resumen ? "IA (" + o.ia.modelo + "): " + o.ia.resumen + " · " + baseMotivo : baseMotivo;
    }
    await guardar(store, o);
    return respuesta({ ok: true });
  }

  if (b.navegador === "vista") {
    const m = typeof b.captura === "string" && b.captura.length <= 1100000 && /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.captura);
    if (!m) return respuesta({ ok: false, error: "Vista no válida." }, 400);
    let bytes;
    try { bytes = atob(m[1]); } catch { return respuesta({ ok: false }, 400); }
    if (bytes.length < 100 || bytes.charCodeAt(0) !== 255 || bytes.charCodeAt(1) !== 216 || bytes.charCodeAt(2) !== 255)
      return respuesta({ ok: false, error: "Vista no válida." }, 400);
    const n = await jsonStore(store, NAV + equipo);
    if (n && navegadorActivo(n) && navegadorActivo(n) !== cliente) return respuesta({ ok: true, ignorada: true });
    await store.put(VISTA + equipo, JSON.stringify({ datos: m[1], at: ahora, tv: b.tv === true, modo: ["sincro", "extendido", "random"].includes(b.modo) ? b.modo : "" }));
    return respuesta({ ok: true });
  }
  if (!["latido", "recoger"].includes(b.navegador)) return respuesta({ ok: false }, 400);
  let n = await jsonStore(store, NAV + equipo) || { ultimo: null, clientes: {} };
  if (b.navegador === "latido") {
    for (const otro of [DUO, FOLD]) {
      if (otro === equipo) continue;
      const prev = await jsonStore(store, NAV + otro);
      if (prev?.clientes?.[cliente]) {
        delete prev.clientes[cliente];
        await store.put(NAV + otro, JSON.stringify(prev));
      }
    }
    const antes = n.clientes[cliente];
    for (const [k, c] of Object.entries(n.clientes)) if (ahora - c.at > 86400000) delete n.clientes[k];
    const pantallaCss = typeof b.pantalla === "string" && /^\d{2,5}x\d{2,5}$/.test(b.pantalla) ? b.pantalla : "";
    n.clientes[cliente] = { at: ahora, manual: b.manual === true, ...(pantallaCss ? { pantalla: pantallaCss } : {}),
      desde: antes && antes.manual === (b.manual === true) && reciente(antes.at) ? antes.desde : ahora };
    // Limita los navegadores asociados simultáneamente.
    const ordenados = Object.entries(n.clientes).sort((a, c) => c[1].at - a[1].at);
    n.clientes = Object.fromEntries(ordenados.slice(0, 8));
    n.ultimo = ahora;
    await store.put(NAV + equipo, JSON.stringify(n));
  } else if (!reciente(n.clientes[cliente]?.at)) {
    return respuesta({ ok: true, requiereLatido: true, ordenes: [] });
  }
  if (navegadorActivo(n) !== cliente) return respuesta({ ok: true, ordenes: [] });

  const todas = await lista(store), salida = [];
  for (const o of todas) {
    if (o.equipo !== equipo) continue;
    const propia = o.navegador && o.estado === "en_cola" &&
      (o.receptor === cliente || !reciente(n.clientes[o.receptor]?.at));
    if (!pendiente(o) && !propia) continue;
    const accion = o.ia ? fpOrdenNavegador(equipo, o.ia.accion, o.ia.valor) : fpOrdenNavegador(equipo, o.accionOriginal, o.valorOriginal);
    if (!accion) continue;
    if (propia && o.receptor === cliente) {
      salida.push({ id: o.id, ...accion, ...(o.medio ? { medio: o.medio } : {}) });
    } else {
      let medio = null;
      if (["contenido", "etiqueta", "next", "prev"].includes(accion.accion)) {
        try { medio = await medioNavegador(request, env, f, o, accion.accion); } catch {}
      }
      Object.assign(o, { navegador: true, navegadorPendiente: false, transferida: true, soportada: true,
        receptor: cliente, pantalla: "win95", accionNavegador: accion.accion, enviado: ahora,
        motivo: "Recogida por Win95 del móvil; esperando confirmación.", ...(medio ? { medio } : {}) });
      await guardar(store, o);
      salida.push({ id: o.id, ...accion, ...(medio ? { medio } : {}) });
    }
    if (salida.length >= 10) break;
  }
  const remotoActivo = await remotoActivoPara(store, equipo, ahora);
  return respuesta({ ok: true, ordenes: salida, ...(remotoActivo ? { remotoActivo } : {}) });
}
const REMOTO = "foldphones:remoto:";
const REMOTO_FRAME = "foldphones:remoto-frame:";

async function remotoActivoPara(store, equipo, ahora) {
  const s = await jsonStore(store, REMOTO + equipo);
  if (!s || s.estado === "detenido" || ahora - (s.at || 0) >= FP_REMOTO_TTL) return null;
  return { sesionId: s.sesionId, origen: s.origen || "Win95", at: s.at };
}

async function canalRemoto(ctx, store, b) {
  const equipo = b.equipo;
  if (![DUO, FOLD].includes(equipo) || !UUID.test(String(b.cliente || "")) || !UUID.test(String(b.sesionId || ""))) {
    return respuesta({ ok: false, error: "Parámetros remotos no válidos." }, 400);
  }
  const cliente = await huella(b.cliente), ahora = Date.now();
  const clave = REMOTO + equipo;
  const claveFrame = REMOTO_FRAME + equipo;

  if (b.remoto === "iniciar") {
    const origen = String(b.origen || "Win95").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 60) || "Win95";
    const oferta = typeof b.oferta === "string" && b.oferta.length <= 32000 ? b.oferta : null;
    const s = {
      sesionId: b.sesionId, equipo, controlador: cliente, origen,
      estado: "esperando", detenidoPor: null, creado: ahora, at: ahora, atDestino: 0,
      oferta, iceControlador: [], respuesta: null, iceDestino: [],
      eventos: [], pantalla: null, frameSeq: 0, frameAt: 0,
    };
    await store.put(clave, JSON.stringify(s), { expirationTtl: 180 });
    return respuesta({ ok: true, sesion: { sesionId: s.sesionId, estado: s.estado } });
  }

  const s = await jsonStore(store, clave);
  if (!s || s.sesionId !== b.sesionId) {
    return respuesta({ ok: true, detenido: true, sesion: { sesionId: b.sesionId, estado: "detenido", detenidoPor: "expirada" } });
  }

  if (b.remoto === "detener") {
    s.estado = "detenido";
    s.detenidoPor = b.por === "destino" ? "destino" : "controlador";
    s.eventos = [];
    s.at = ahora;
    await store.put(clave, JSON.stringify(s), { expirationTtl: 120 });
    return respuesta({ ok: true, detenido: true });
  }

  if (s.estado === "detenido" || ahora - (s.at || 0) >= FP_REMOTO_TTL) {
    return respuesta({ ok: true, detenido: true, sesion: { sesionId: s.sesionId, estado: "detenido", detenidoPor: s.detenidoPor || "expirada" } });
  }

  if (b.remoto === "estado") {
    if (s.controlador !== cliente) return respuesta({ ok: false, error: "Sesión remota no autorizada." }, 403);
    s.at = ahora;
    if (typeof b.oferta === "string" && b.oferta.length <= 32000) s.oferta = b.oferta;
    if (Array.isArray(b.ice)) {
      for (const c of b.ice.slice(0, 15)) {
        if (c && typeof c === "object" && s.iceControlador.length < 30) s.iceControlador.push(c);
      }
    }
    if (Array.isArray(b.eventos)) {
      for (const rawEv of b.eventos.slice(0, 30)) {
        const ev = fpNormalizarEventoRemoto(rawEv);
        if (ev) s.eventos.push(ev);
      }
      if (s.eventos.length > 40) s.eventos = s.eventos.slice(-40);
    }
    await store.put(clave, JSON.stringify(s), { expirationTtl: 180 });
    let frame = null;
    if (b.conFrame && s.frameSeq && s.frameSeq !== Number(b.ultimoSeq || 0)) {
      const fObj = await jsonStore(store, claveFrame);
      if (fObj && fObj.sesionId === s.sesionId && typeof fObj.data === "string") frame = fObj.data;
    }
    return respuesta({
      ok: true,
      sesion: {
        sesionId: s.sesionId, estado: s.estado, detenidoPor: s.detenidoPor,
        respuesta: s.respuesta, iceDestino: s.iceDestino,
        pantalla: s.pantalla, frameSeq: s.frameSeq, frameAt: s.frameAt,
      },
      ...(frame ? { frame } : {}),
    });
  }

  if (b.remoto === "destino") {
    s.atDestino = ahora;
    s.estado = "conectado";
    if (typeof b.respuesta === "string" && b.respuesta.length <= 32000) s.respuesta = b.respuesta;
    if (Array.isArray(b.ice)) {
      for (const c of b.ice.slice(0, 15)) {
        if (c && typeof c === "object" && s.iceDestino.length < 30) s.iceDestino.push(c);
      }
    }
    const p = fpPantallaRemota(b.pantalla);
    if (p) s.pantalla = p;
    if (typeof b.frame === "string" && b.frame.length <= 280000) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.frame);
      if (m) {
        let okJpg = false;
        try {
          const bytes = atob(m[1].slice(0, 16));
          okJpg = bytes.length >= 3 && bytes.charCodeAt(0) === 255 && bytes.charCodeAt(1) === 216 && bytes.charCodeAt(2) === 255;
        } catch {}
        if (okJpg) {
          s.frameSeq = (s.frameSeq || 0) + 1;
          s.frameAt = ahora;
          await store.put(claveFrame, JSON.stringify({ sesionId: s.sesionId, seq: s.frameSeq, data: b.frame, at: ahora }), { expirationTtl: 120 });
        }
      }
    }
    const eventos = s.eventos.splice(0, 40);
    await store.put(clave, JSON.stringify(s), { expirationTtl: 180 });
    return respuesta({
      ok: true, detenido: false, sesionId: s.sesionId, origen: s.origen,
      estado: s.estado, oferta: s.oferta, iceControlador: s.iceControlador, eventos,
    });
  }

  return respuesta({ ok: false }, 400);
}



async function ajustarMuro(request, env, f, accion, equipo) {
  if (accion !== "lanzar_sincro" && accion !== "lanzar_extendido") return;
  try {
    const actual = await leer(f, "https://admira.tv/api/wall?group=xpaceos&screen=iphone-duo");
    if (actual?.active) return;
    const d = await contenido(request, env, f, equipo);
    const stock = await inventarioStock(f);
    const item = (d?.items || [])[0];
    const x = item && stock.find(y => idStock(y) === String(item.id).replace(/^(?:stock-|default:)/, ""));
    const url = x && fpUrl(x.url);
    if (!url) return;
    await enviarMuro(env, f, {
      modo: accion === "lanzar_extendido" ? "extendido" : "sincro",
      plano: [4926, 2504],
      zonas: {
        "iphone-duo": [0, 166, 2670, 1878, 0],
        "samsung-galaxy-fold-8-mupi": [2970, 0, 2256, 2504, 0],
        "fold-carlos-pruebas": [2970, 0, 2256, 2504, 0],
      },
      media: { kind: "single", type: x.type === "image" ? "image" : "video", url, titulo: String(item.titulo || "").slice(0, 120), startedAt: Date.now() },
      ttlMs: 90000,
    });
  } catch {}
}

export async function onRequestPost(ctx) {
  const { request, env, fetchImpl: f = fetch } = ctx;
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return respuesta({ ok: false }, 403);
  const u = await sesion(request, env, f, { escritura: true });
  if (!u.ok) return respuesta({ ok: false }, u.status);
  const store = almacen(env);
  if (!store) return respuesta({ ok: false, error: "No hay almacenamiento disponible para la cola." }, 503);
  const raw = await request.text();
  if (raw.length > 1110000) return respuesta({ ok: false, error: "La instrucción es demasiado larga." }, 413);
  let b;
  try { b = JSON.parse(raw); } catch { return respuesta({ ok: false }, 400); }
  if (!b || typeof b !== "object" || Array.isArray(b)) return respuesta({ ok: false }, 400);
  if (raw.length > 4000 && !((b.navegador === "acuse" || b.navegador === "vista") && typeof b.captura === "string") && !(b.remoto != null && raw.length <= 360000))
    return respuesta({ ok: false, error: "La instrucción es demasiado larga." }, 413);
  if (b.remoto != null) {
    if (u.tipo !== "persona" && u.tipo !== "google") return respuesta({ ok: false }, 403);
    return exclusivo(async () => {
      try { return await canalRemoto(ctx, store, b); }
      catch { return respuesta({ ok: false, error: "No se pudo gestionar la sesión remota." }, 503); }
    });
  }
  if (b.navegador != null) {
    if (u.tipo !== "persona" && u.tipo !== "google") return respuesta({ ok: false }, 403);
    return exclusivo(async () => {
      try { return await canalNavegador(ctx, store, b, f); }
      catch { return respuesta({ ok: false, error: "No se pudo registrar la señal del navegador." }, 503); }
    });
  }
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
      if (!["instruccion", "url", "contenido", "mute", "unmute", "captura", "girar", "etiqueta", "lanzar_sincro", "lanzar_extendido", "lanzar_random", "matar_tv"].includes(accion))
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

      const devs = await todosDispositivos(store, f);
      const d = devs[equipo];
      const r = resolver(equipo, accion, v, d.pantalla);
      let texto = v, idContenido = null, orden = r.orden;
      const nombres = { mute: "Silenciar", unmute: "Activar sonido", captura: "Captura", girar: "Girar " + v + "°", url: "Abrir URL: " + v, etiqueta: "Reproducir etiqueta: " + v, lanzar_sincro: "Lanzar admira.tv — Sincro", lanzar_extendido: "Lanzar admira.tv — Extendido", lanzar_random: "Lanzar admira.tv — Random", matar_tv: "Matar admira.tv" };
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
      if (d.navegadorActivo && accion === "instruccion" && !fpInterpretar(equipo, v)) {
        const plan = await interpretarConIA(v, { env, fetchImpl: f });
        if (plan) {
          o.ia = { modelo: plan.modelo, accion: plan.accion, valor: plan.valor, resumen: plan.resumen };
          o.accion = plan.accion;
        }
      }
      if (["lanzar_sincro", "lanzar_extendido"].includes(accion)) await ajustarMuro(request, env, f, accion, equipo);
      if (d.navegadorActivo && (o.ia || esperarNavegador(o))) {
        o.navegadorPendiente = true;
        o.soportada = true;
        o.motivo = o.ia ? "IA (" + o.ia.modelo + "): " + o.ia.resumen + " · " + ESPERA_NAV : ESPERA_NAV;
        await guardar(store, o);
        return respuesta({ ok: true, orden: publica(o) }, 202);
      }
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
