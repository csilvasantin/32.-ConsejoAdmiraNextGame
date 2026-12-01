/** «Nuevas Ideas» de la Bandeja de Win95 (Carlos, 01-12-2026 · t1475u).
 *  Vive dentro de «Sin publicar». Carlos crea carpetas con información (ideas con título y texto),
 *  las trabaja con los consejeros (mensaje por /api/win95/escribir-consejero) y, cuando están maduras,
 *  las convierte en misión para un DeepAgent (encargo real por /api/win95/arquitecto, el mismo de
 *  «Nuevo mensaje»). Aquí: modelo, validación y operaciones puras; el endpoint es
 *  functions/api/win95/ideas.js (KV, solo con sesión). Sin secretos: se rechaza texto que lo parezca.
 */
export const KV_KEY = "win95:ideas:v1";
export const MAX_CARPETAS = 60;
export const MAX_IDEAS = 400;
export const MAX_TITULO = 120;
export const MAX_TEXTO = 6000;
export const MAX_HISTORIAL = 40;
/** Topes de los endpoints que ya existen: escribir-consejero (300) y arquitecto (1500). */
export const MAX_ENVIO_CONSEJERO = 300;
export const MAX_ENVIO_MISION = 1500;
export const CARPETA_RAIZ = "general";
export const ESTADOS_IDEA = Object.freeze({ borrador: "Borrador", consejo: "Con el Consejo", mision: "Misión enviada" });

const ID = /^[a-z0-9][a-z0-9-]{1,63}$/;

export function contieneSecretoIdea(s) {
  return /192\.168\.|\b10\.\d+\.\d+\.\d+|ssh-(ed25519|rsa)|BEGIN [A-Z ]*PRIVATE|ghp_[A-Za-z0-9]|github_pat_|xox[bap]-|sk-[A-Za-z0-9]{16,}|Bearer [A-Za-z0-9._-]{8,}|\b(password|contraseña|passwd)\s*[:=]/i.test(String(s || ""));
}

const limpiar = (s, max) => String(s == null ? "" : s).replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const linea = (s, max) => limpiar(s, max).replace(/\s*\n\s*/g, " ");

export function slug(s) {
  const base = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return base.length >= 2 ? base : "carpeta";
}

export function estadoVacio() {
  return { v: 1, carpetas: [{ id: CARPETA_RAIZ, nombre: "General", creada: 0 }], ideas: [], actualizado: 0 };
}

/** Lee lo guardado en KV (string u objeto) y lo deja en forma; nunca lanza. */
export function normalizarEstado(raw) {
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const out = estadoVacio();
  if (!d || typeof d !== "object") return out;
  const vistos = new Set([CARPETA_RAIZ]);
  for (const c of Array.isArray(d.carpetas) ? d.carpetas : []) {
    if (!c || !ID.test(String(c.id || "")) || vistos.has(c.id)) continue;
    vistos.add(c.id);
    out.carpetas.push({ id: c.id, nombre: linea(c.nombre, 60) || c.id, creada: Number(c.creada) || 0 });
    if (out.carpetas.length >= MAX_CARPETAS) break;
  }
  for (const i of Array.isArray(d.ideas) ? d.ideas : []) {
    if (!i || !ID.test(String(i.id || ""))) continue;
    out.ideas.push({
      id: i.id,
      carpeta: vistos.has(i.carpeta) ? i.carpeta : CARPETA_RAIZ,
      titulo: linea(i.titulo, MAX_TITULO) || "Sin título",
      texto: limpiar(i.texto, MAX_TEXTO),
      estado: ESTADOS_IDEA[i.estado] ? i.estado : "borrador",
      creada: Number(i.creada) || 0,
      editada: Number(i.editada) || 0,
      historial: (Array.isArray(i.historial) ? i.historial : []).slice(-MAX_HISTORIAL).map(normalizarEvento).filter(Boolean),
    });
    if (out.ideas.length >= MAX_IDEAS) break;
  }
  out.actualizado = Number(d.actualizado) || 0;
  return out;
}

function normalizarEvento(e) {
  if (!e || typeof e !== "object") return null;
  const tipo = e.tipo === "consejero" || e.tipo === "mision" || e.tipo === "nota" ? e.tipo : null;
  if (!tipo) return null;
  return {
    tipo,
    a: linea(e.a, 80),
    cuando: Number(e.cuando) || 0,
    encargo: Number(e.encargo) > 0 ? Math.floor(Number(e.encargo)) : 0,
    nota: linea(e.nota, 300),
  };
}

const idNuevo = (pref, ahora, usados) => {
  let n = 0, id;
  do { id = `${pref}-${ahora.toString(36)}${n ? "-" + n : ""}`; n += 1; } while (usados.has(id));
  return id;
};

/** Aplica una acción { op, ... } sobre el estado. Devuelve { ok, estado, item?, error? } (no muta). */
export function aplicar(estadoIn, body, { ahora = Date.now() } = {}) {
  const st = normalizarEstado(JSON.parse(JSON.stringify(estadoIn || estadoVacio())));
  const b = body && typeof body === "object" && !Array.isArray(body) ? body : {};
  const op = String(b.op || "");
  const err = (error) => ({ ok: false, error });
  const textoTodo = [b.nombre, b.titulo, b.texto, b.nota, b.a].map((x) => String(x || "")).join("\n");
  if (contieneSecretoIdea(textoTodo)) return err("parece llevar un secreto (token, IP, clave o contraseña): quítalo");
  const carpeta = (id) => st.carpetas.find((c) => c.id === id);
  const idea = (id) => st.ideas.find((i) => i.id === id);
  const fin = (item) => { st.actualizado = ahora; return { ok: true, estado: st, item }; };

  if (op === "carpeta") {
    const nombre = linea(b.nombre, 60);
    if (nombre.length < 2) return err("pon un nombre a la carpeta");
    if (st.carpetas.length >= MAX_CARPETAS) return err("demasiadas carpetas");
    if (st.carpetas.some((c) => c.nombre.toLowerCase() === nombre.toLowerCase())) return err("ya hay una carpeta con ese nombre");
    const usados = new Set(st.carpetas.map((c) => c.id));
    let id = slug(nombre); if (usados.has(id)) id = idNuevo(id.slice(0, 40), ahora, usados);
    const c = { id, nombre, creada: ahora };
    st.carpetas.push(c);
    return fin(c);
  }
  if (op === "renombrar-carpeta") {
    const c = carpeta(b.id); if (!c || c.id === CARPETA_RAIZ) return err("carpeta no encontrada");
    const nombre = linea(b.nombre, 60); if (nombre.length < 2) return err("pon un nombre a la carpeta");
    c.nombre = nombre; return fin(c);
  }
  if (op === "borrar-carpeta") {
    const c = carpeta(b.id); if (!c || c.id === CARPETA_RAIZ) return err("carpeta no encontrada");
    if (st.ideas.some((i) => i.carpeta === c.id)) return err("la carpeta no está vacía: mueve o borra sus ideas antes");
    st.carpetas = st.carpetas.filter((x) => x !== c); return fin(c);
  }
  if (op === "idea") {
    const titulo = linea(b.titulo, MAX_TITULO);
    if (titulo.length < 2) return err("pon un título a la idea");
    if (st.ideas.length >= MAX_IDEAS) return err("demasiadas ideas");
    const c = carpeta(b.carpeta) || carpeta(CARPETA_RAIZ);
    const i = { id: idNuevo("idea", ahora, new Set(st.ideas.map((x) => x.id))), carpeta: c.id, titulo, texto: limpiar(b.texto, MAX_TEXTO), estado: "borrador", creada: ahora, editada: ahora, historial: [] };
    st.ideas.push(i); return fin(i);
  }
  if (op === "editar") {
    const i = idea(b.id); if (!i) return err("idea no encontrada");
    if (b.titulo !== undefined) { const t = linea(b.titulo, MAX_TITULO); if (t.length < 2) return err("pon un título a la idea"); i.titulo = t; }
    if (b.texto !== undefined) i.texto = limpiar(b.texto, MAX_TEXTO);
    if (b.carpeta !== undefined) { const c = carpeta(b.carpeta); if (!c) return err("carpeta no encontrada"); i.carpeta = c.id; }
    i.editada = ahora; return fin(i);
  }
  if (op === "borrar") {
    const i = idea(b.id); if (!i) return err("idea no encontrada");
    st.ideas = st.ideas.filter((x) => x !== i); return fin(i);
  }
  if (op === "evento") {
    const i = idea(b.id); if (!i) return err("idea no encontrada");
    const e = normalizarEvento({ tipo: b.tipo, a: b.a, encargo: b.encargo, nota: b.nota, cuando: ahora });
    if (!e) return err("evento inválido");
    i.historial = i.historial.concat(e).slice(-MAX_HISTORIAL);
    if (e.tipo === "mision") i.estado = "mision";
    else if (e.tipo === "consejero" && i.estado === "borrador") i.estado = "consejo";
    i.editada = ahora; return fin(i);
  }
  return err("operación desconocida");
}

/** Texto que se manda al consejero o al DeepAgent a partir de la idea. */
export function textoParaEnviar(idea, { carpeta = "", para = "consejero", nota = "" } = {}) {
  if (!idea) return "";
  const cab = para === "mision" ? "Misión desde Nuevas Ideas" : "Idea para trabajar en el Consejo";
  const partes = [`${cab}: ${idea.titulo}${carpeta ? " (carpeta «" + carpeta + "»)" : ""}`];
  if (nota) partes.push(limpiar(nota, 800));
  if (idea.texto) partes.push(idea.texto);
  const max = para === "mision" ? MAX_ENVIO_MISION : MAX_ENVIO_CONSEJERO;
  const t = partes.join("\n\n");
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}

export function contarPorCarpeta(st) {
  const out = {};
  for (const i of (st && st.ideas) || []) out[i.carpeta] = (out[i.carpeta] || 0) + 1;
  return out;
}
