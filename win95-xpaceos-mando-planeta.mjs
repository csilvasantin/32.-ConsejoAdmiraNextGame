/** Mando remoto de la playlist de los players admira.tv de Planeta (Carlos, 29-12-2026 13:28). */
import { canalPlayer, grupoMando, resumenMando, nombreCorto } from "./win95-xpaceos-emision-lib.mjs?v=20261229-mando1";
import { pedirMando, leerMando, leerHashtags } from "./win95-xpaceos-emision.mjs?v=20261229-mando1";

const BOTONES = [["anterior", "|◀ Anterior", "Contenido anterior de la playlist"], ["pausa", "❚❚ Pausa", "Pausar o reanudar"], ["siguiente", "Siguiente ▶|", "Contenido siguiente de la playlist"]];
const controles = BOTONES.map(([id, t, a]) => '<button type="button" class="btn" data-remoto="' + id + '" title="' + a + '" disabled>' + t + "</button>").join("");
export const controlesRemoto = controles + '<button type="button" class="btn" data-remoto="lista" aria-haspopup="dialog" title="Ver la playlist y saltar a un contenido" disabled>Playlist…</button>';
const RECIENTE_MS = 90000;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dur = (s) => (s ? " · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "");

/** Destino del mando: el grupo de un Clonado/Extendido vigente o la pantalla seleccionada. */
export function destinoRemoto(em, sel) {
  const o = em?.orden, g = grupoMando(o);
  const x = sel && em?.players?.[sel];
  if (g.length && (!sel || g.includes(sel) || !x?.vivo)) return { id: g.includes(o.referencia) ? o.referencia : g[0], grupo: o.id, n: g.length, modo: o.modo, clave: "g" + o.id };
  if (!sel) return { motivo: "Elige una pantalla para moverte por su playlist." };
  if (!canalPlayer(sel)) return { motivo: "Este monitor no tiene player de admira.tv propio." };
  if (em?.sinPermiso) return { motivo: "El mando requiere una sesión con permiso." };
  if (!em?.players) return { motivo: "Consultando los players…" };
  if (!x?.vivo) return { motivo: "No hay un player de admira.tv emitiendo en esta pantalla." };
  return { id: sel, grupo: null, n: 1, modo: "normal", clave: sel };
}
const rotulo = (t) => (t.grupo ? (t.modo === "extendido" ? "Extendido" : "Clonado") + " · " + t.n + " pantallas" : nombreCorto(t.id));

function estado(p) { return (p.remoto ||= { datos: {}, orden: null, enviando: false, error: "", dlg: null, sel: null, cargando: {} }); }
const memoria = (m, id) => (m.datos[id] ||= {});

async function cargar(p, f, id) {
  const m = estado(p);
  if (m.cargando[id]) return m.cargando[id];
  const mem = memoria(m, id);
  mem.pedido = Date.now();
  m.cargando[id] = leerMando(f, id).then((r) => {
    delete m.cargando[id];
    if (r.ok) { mem.lista = r.d; mem.fallo = ""; } else mem.fallo = r.d.motivo || "No se pudo leer la playlist.";
    pintar(p);
  });
  return m.cargando[id];
}
const reciente = (x) => !!x && Date.now() - x.t < RECIENTE_MS;
function pausado(p, t) {
  const mem = memoria(estado(p), t.id);
  return reciente(mem.pausa) ? mem.pausa.v : !!p.emision.players?.[t.id]?.pausa;
}
function actual(p, t, l) {
  const mem = memoria(estado(p), t.id);
  if (!t.grupo && reciente(mem.pos) && l.items[mem.pos.i]?.id === mem.pos.id) return mem.pos.i;
  return l.actual;
}

async function enviar(p, f, op, item) {
  const m = estado(p), t = destinoRemoto(p.emision, m.sel);
  if (!t.id || m.enviando || p.emision.enviando) return;
  if (op === "pausa" && pausado(p, t)) op = "reanudar";
  const mem = memoria(m, t.id);
  const cuerpo = { accion: "mando", op, pantalla: t.id, grupo: t.grupo };
  if (item) { cuerpo.i = item.i; cuerpo.item = item.id; }
  if (!t.grupo && reciente(mem.pos)) { cuerpo.desde = mem.pos.i; cuerpo.desdeId = mem.pos.id; }
  m.enviando = true; m.error = ""; m.orden = null; pintar(p);
  const r = await pedirMando(p.emision, f, cuerpo);
  m.enviando = false;
  if (p.emision.parado) return;
  if (!r.ok) {
    m.error = r.d.motivo || (r.status === 401 || r.status === 403 ? "El mando requiere una sesión con permiso." : "No se pudo enviar la orden (" + r.status + ").");
    if (r.status === 409) { p.repintar?.(); cargar(p, f, t.id); }
    pintar(p); return;
  }
  const o = (m.orden = { ...r.d.mando, clave: destinoRemoto(p.emision, m.sel).clave });
  if (op === "pausa" || op === "reanudar") mem.pausa = { v: op === "pausa", t: Date.now() };
  else {
    if (o.destino != null) mem.pos = { i: o.destino, id: o.destinoId, t: Date.now() };
    if (pausado(p, t)) mem.pausa = { v: false, t: Date.now() };
  }
  if (r.d.orden) { p.repintar?.(); cargar(p, f, t.id); }
  pintar(p);
  await seguirAcuses(p, f, o, mem);
}
async function seguirAcuses(p, f, o, mem) {
  const m = estado(p);
  const fin = Date.now() + 40000;
  while (m.orden === o && !p.emision.parado && o.recibo && Object.values(o.acuses).some((a) => a.estado === "enviado")) {
    await new Promise((ok) => setTimeout(ok, 1500));
    if (m.orden !== o || p.emision.parado) return;
    const a = await pedirMando(p.emision, f, { accion: "acuses", recibo: o.recibo });
    if (a.ok) o.acuses = a.d.acuses;
    else if (Date.now() > fin) for (const x of Object.values(o.acuses)) if (x.estado === "enviado") { x.estado = "fallo"; x.motivo = "Sin respuesta del servidor"; }
    pintar(p);
  }
  if (m.orden === o && !Object.values(o.acuses).some((a) => a.estado === "ok")) { delete mem.pos; delete mem.pausa; pintar(p); }
}

function mensaje(p, t) {
  const m = estado(p);
  if (!t.id) return m.orden && m.orden.hashtag != null && m.orden.sel === m.sel ? resumenMando(m.orden) : t.motivo;
  if (m.enviando) return rotulo(t) + ": enviando orden…";
  if (m.error) return "No enviado: " + m.error;
  if (vigente(m, t)) return (t.grupo ? rotulo(t) + " — " : "") + resumenMando(m.orden);
  const mem = memoria(m, t.id), l = mem.lista;
  const i = l ? actual(p, t, l) : -1;
  const titulo = i >= 0 ? l.items[i].titulo : l?.titulo || p.emision.players?.[t.id]?.titulo || "";
  return rotulo(t) + (titulo ? " · " + (pausado(p, t) ? "❚❚ " : "▶ ") + titulo : "");
}
const vigente = (m, t) => !!m.orden && (m.orden.clave === t.clave || (m.orden.hashtag != null && m.orden.sel === m.sel));
const chips = (o) => Object.values(o.acuses).map((a) => '<span data-acuse="' + a.estado + '" title="' + esc(a.motivo) + '">' + ({ ok: "✓ ", fallo: "✗ ", enviado: "… " }[a.estado]) + esc(a.nombre) + (a.estado === "fallo" ? ": " + esc(a.motivo) : "") + "</span>").join("");
const poner = (el, k, html) => { if (el && el._k !== k) { el._k = k; el.innerHTML = html; } };

function pintar(p) {
  const m = estado(p), t = destinoRemoto(p.emision, m.sel);
  const msg = mensaje(p, t), pausa = !!t.id && pausado(p, t);
  const bar = p.cuerpo?.querySelector(".xo-mando");
  if (m.dlg && !t.id) cerrar(m);
  for (const z of [bar, m.dlg].filter(Boolean)) {
    const info = z.querySelector(".xo-respuesta");
    if (info && info.textContent !== msg) { info.textContent = msg; info.title = msg; }
    for (const b of z.querySelectorAll("[data-remoto]")) {
      b.disabled = !t.id || (b.dataset.remoto !== "lista" && (m.enviando || !!p.emision.enviando));
      if (b.dataset.remoto === "pausa") { const x = pausa ? "▶ Reanudar" : "❚❚ Pausa"; if (b.textContent !== x) b.textContent = x; }
    }
  }
  pintarTags(p);
  const d = m.dlg;
  if (!d) return;
  d.querySelector("header b").textContent = "Mando · " + rotulo(t);
  const mem = memoria(m, t.id), l = mem.lista;
  const i = l ? actual(p, t, l) : -1;
  d.querySelector(".xo-asignada").textContent = l ? (l.nombre || "Playlist") + " · " + l.items.length + (l.items.length === 1 ? " contenido" : " contenidos") + (t.grupo ? " (playlist de " + nombreCorto(t.id) + ")" : "") : "Playlist";
  const lista = d.querySelector(".xo-canciones");
  const fuera = l && i < 0 && l.titulo ? '<div class="xo-remoto-fuera">▶ ' + esc(l.titulo) + " <small>(pieza fuera de esta playlist)</small></div>" : "";
  const html = !l ? esc(mem.fallo || "Cargando playlist…") : fuera + (l.items.length ? l.items.map((x) => '<button type="button" data-i="' + x.i + '"' + (x.i === i ? ' class="actual" aria-current="true"' : "") + ' title="Saltar a «' + esc(x.titulo) + '»">' + (x.i + 1) + " · " + esc(x.titulo) + dur(x.dur) + "</button>").join("") : esc(l.publicada ? "Esta playlist está vacía." : "El player no ha publicado su playlist."));
  if (lista._k !== html) {
    const primera = !lista.querySelector("button");
    poner(lista, html, html);
    if (primera) lista.querySelector(".actual")?.scrollIntoView?.({ block: "nearest" });
  }
  for (const b of lista.querySelectorAll("button")) b.disabled = m.enviando;
  const acuses = vigente(m, t) ? chips(m.orden) : "";
  poner(d.querySelector(".xo-remoto-acuses"), acuses, acuses);
  d.querySelector("footer").textContent = t.grupo ? "Cada salto cambia la pieza en las " + t.n + " pantallas del grupo. Normal devuelve a cada una su contenido." : l?.bucle ? "Al moverte por la playlist se suelta la pieza que estaba fija en bucle." : "";
}
function cerrar(m) { const d = m.dlg; m.dlg = null; clearInterval(m.reloj); if (d) { if (d.open) d.close(); d.remove(); } }
function abrir(p, f) {
  const m = estado(p), t = destinoRemoto(p.emision, m.sel);
  if (!t.id) return;
  cerrar(m);
  const d = (m.dlg = document.createElement("dialog"));
  d.className = "xo-playlist xo-remoto";
  d.setAttribute("aria-label", "Mando y playlist");
  d.innerHTML = '<header><b></b><button type="button" class="btn" aria-label="Cerrar playlist">×</button></header><div class="xo-acciones">' + controles + '</div><div class="xo-respuesta" role="status"></div><div class="xo-remoto-acuses"></div><div class="xo-asignada"></div><div class="xo-canciones" aria-label="Contenidos"></div><footer></footer>';
  d.querySelector("header button").onclick = () => cerrar(m);
  d.oncancel = (ev) => { ev.preventDefault(); cerrar(m); };
  d.addEventListener("keydown", (ev) => ev.stopPropagation());
  d.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("button");
    if (!b) return;
    if (b.dataset.remoto) return void enviar(p, f, b.dataset.remoto);
    if (b.dataset.i != null) { const x = memoria(m, destinoRemoto(p.emision, m.sel).id).lista?.items[+b.dataset.i]; if (x) enviar(p, f, "ir", x); }
  });
  document.body.append(d);
  d.showModal();
  m.reloj = setInterval(() => { if (p.emision.parado) return cerrar(m); const x = destinoRemoto(p.emision, m.sel); if (x.id) cargar(p, f, x.id); }, 10000);
  cargar(p, f, t.id);
  pintar(p);
}
export function pintarRemoto(p, cuerpo, f, sel) {
  if (!p || typeof document === "undefined") return;
  const m = estado(p);
  p.cuerpo = cuerpo;
  if (m.sel !== sel) { m.sel = sel; m.error = ""; }
  const bar = cuerpo.querySelector(".xo-mando");
  if (bar && !bar._remoto) {
    bar._remoto = true;
    bar.addEventListener("click", (ev) => { const b = ev.target.closest?.("[data-remoto]"); if (b) b.dataset.remoto === "lista" ? abrir(p, f) : enviar(p, f, b.dataset.remoto); });
  }
  const t = destinoRemoto(p.emision, sel);
  if (t.id) { const mem = memoria(m, t.id); if (mem.clave !== t.clave || Date.now() - (mem.pedido || 0) > 30000) { mem.clave = t.clave; cargar(p, f, t.id); } }
  pintar(p);
}
export function cerrarRemoto(p) { if (p?.remoto) { cerrar(p.remoto); cerrarTags(p.remoto); } }

/* ── Cambio de hashtag de la playlist (botón derecho en la columna Playlist) ── */
const MAX_TAGS = 150;
const llano = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/^#/, "").replace(/\s+/g, "-");

/** Destino del cambio: el grupo al que pertenece esa pantalla o solo ella. */
export function destinoHashtag(em, id) {
  if (!canalPlayer(id)) return { motivo: "Este monitor no tiene player de admira.tv propio." };
  return destinoRemoto(em, id);
}
/** Hashtag en uso, contando con que la telemetría llega tarde. */
export function hashtagReciente(p, id) {
  const x = p?.remoto?.datos?.[id]?.tag;
  return reciente(x) ? x : null;
}
function cerrarTags(m) { const d = m.tags?.dlg; m.tags = null; if (d) { if (d.open) d.close(); d.remove(); } }

async function enviarHashtag(p, f, tag) {
  const m = estado(p), z = m.tags;
  if (!z || m.enviando || p.emision.enviando) return;
  const t = destinoHashtag(p.emision, z.id);
  if (!t.id) return;
  m.enviando = true; m.error = ""; m.orden = null; z.error = ""; z.orden = null; pintar(p);
  const r = await pedirMando(p.emision, f, { accion: "hashtag", pantalla: z.id, grupo: t.grupo, tag });
  m.enviando = false;
  if (p.emision.parado) return;
  if (!r.ok) { z.error = r.d.motivo || "No se pudo cambiar el hashtag (" + r.status + ")."; pintar(p); return; }
  const o = (m.orden = z.orden = { ...r.d.mando, clave: destinoRemoto(p.emision, m.sel).clave, sel: m.sel });
  for (const k of Object.keys(o.acuses)) { const mem = memoria(m, k); mem.tag = { v: tag, t: Date.now() }; delete mem.pos; delete mem.lista; mem.pedido = 0; }
  if (r.d.orden) z.alTerminarGrupo?.();
  p.repintar?.(); pintar(p);
  await seguirAcuses(p, f, o, {});
  for (const [k, a] of Object.entries(o.acuses)) { if (a.estado !== "ok") delete memoria(m, k).tag; else setTimeout(() => { if (!p.emision.parado) cargar(p, f, k); }, 4000); }
  p.repintar?.(); pintar(p);
}

function pintarTags(p) {
  const m = estado(p), z = m.tags;
  if (!z) return;
  const d = z.dlg, t = destinoHashtag(p.emision, z.id);
  const x = p.emision.players?.[z.id], rec = hashtagReciente(p, z.id);
  const tag = rec ? rec.v : x?.tag || "";
  const cat = z.cat;
  d.querySelector("header b").textContent = "Hashtag · " + (t.id ? rotulo(t) : nombreCorto(z.id));
  d.querySelector(".xo-asignada").textContent = "Ahora: " + (tag ? "#" + tag : x?.playlist || "sin hashtag") + (cat ? " — " + (cat.superusuario ? "Superusuario: todos los hashtags (" + cat.hashtags.length + ")" : cat.proyecto ? "Proyecto " + cat.proyecto : "Sin proyecto asignado") : "");
  const msg = !t.id ? t.motivo : m.enviando ? "Enviando orden…" : z.error ? "No enviado: " + z.error : z.orden ? resumenMando(z.orden) : "";
  const info = d.querySelector(".xo-respuesta"); if (info.textContent !== msg) info.textContent = msg;
  const acuses = z.orden ? chips(z.orden) : "";
  poner(d.querySelector(".xo-remoto-acuses"), acuses, acuses);
  const lista = cat?.hashtags || [];
  const q = llano(z.q);
  const vis = q ? lista.filter((h) => h.tag.includes(q)).sort((a, b) => (b.tag === q) - (a.tag === q) || b.tag.startsWith(q) - a.tag.startsWith(q)) : lista;
  const vacio = (s) => '<div class="xo-tags-vacio">' + esc(s) + "</div>";
  const html = !t.id ? vacio(t.motivo) : !cat ? vacio(z.fallo || "Cargando hashtags…")
    : !lista.length ? vacio(cat.proyecto ? "Tu proyecto no tiene hashtags con contenido." : "Tu sesión no tiene un proyecto con hashtags asignado. Entra con tu cuenta personal.")
    : !vis.length ? vacio("Ningún hashtag coincide con «" + z.q + "».")
    : vis.slice(0, MAX_TAGS).map((h) => '<button type="button" data-tag="' + esc(h.tag) + '"' + (h.tag === tag ? ' class="actual" aria-current="true"' : "") + ">#" + esc(h.tag) + " <small>· " + h.n + "</small></button>").join("") + (vis.length > MAX_TAGS ? vacio("Y " + (vis.length - MAX_TAGS) + " más. Escribe para buscar.") : "");
  const box = d.querySelector(".xo-canciones");
  poner(box, html, html);
  for (const b of box.querySelectorAll("button")) b.disabled = m.enviando;
  const quitar = d.querySelector("[data-quitar]");
  quitar.hidden = !(t.id && tag && cat && (cat.superusuario || cat.proyecto));
  quitar.disabled = m.enviando;
  d.querySelector("footer").textContent = t.grupo ? "Se aplicará a las " + t.n + " pantallas del grupo. Termina el " + (t.modo === "extendido" ? "Extendido" : "Clonado") + " de una sola pieza y cada player emite la playlist del hashtag." : t.id ? "El player cambia a ese hashtag, descarga sus contenidos y los emite." + (x?.bucle ? " Se suelta la pieza que estaba fija en bucle." : "") : "";
}

export function abrirHashtags(p, f, id, alTerminarGrupo) {
  if (!p || typeof document === "undefined") return;
  const m = estado(p);
  cerrar(m); cerrarTags(m);
  const d = document.createElement("dialog");
  const z = (m.tags = { dlg: d, id, q: "", cat: null, fallo: "", error: "", orden: null, alTerminarGrupo });
  d.className = "xo-playlist xo-remoto xo-tags";
  d.setAttribute("aria-label", "Cambiar hashtag de la playlist");
  d.innerHTML = '<header><b></b><button type="button" class="btn" aria-label="Cerrar hashtags">×</button></header><div class="xo-asignada"></div><div class="xo-acciones"><input type="search" placeholder="Buscar hashtag, p. ej. #musica" aria-label="Buscar hashtag" autocomplete="off"><button type="button" class="btn" data-quitar hidden>Quitar hashtag</button></div><div class="xo-respuesta" role="status"></div><div class="xo-remoto-acuses"></div><div class="xo-canciones" aria-label="Hashtags"></div><footer></footer>';
  d.querySelector("header button").onclick = () => cerrarTags(m);
  d.oncancel = (ev) => { ev.preventDefault(); cerrarTags(m); };
  const inp = d.querySelector("input");
  inp.oninput = () => { z.q = inp.value; pintarTags(p); };
  d.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter" && ev.target === inp) { ev.preventDefault(); d.querySelector("[data-tag]")?.click(); } });
  d.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("button");
    if (b?.dataset.tag) enviarHashtag(p, f, b.dataset.tag);
    else if (b?.hasAttribute("data-quitar")) enviarHashtag(p, f, "");
  });
  document.body.append(d);
  d.showModal(); inp.focus();
  pintarTags(p);
  if (destinoHashtag(p.emision, id).id) leerHashtags(f).then((r) => { if (r.ok) z.cat = r.d; else z.fallo = r.d.motivo || "No se pudieron cargar los hashtags."; pintarTags(p); });
}
