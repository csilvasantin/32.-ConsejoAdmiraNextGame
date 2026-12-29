/**
 * Captura real por monitor para las pantallas de Planeta sin player (Carlos, 29-12-2026 13:28).
 * El vigía de Planeta fotografía el escritorio completo de cada PC y el ejecutor de Energía lo sube a
 * /api/win95/energia?captura=NN (solo sesión personal). Aquí se recorta el trozo de cada monitor.
 */
export const CAPTURA_REFRESCO_MS = 5 * 60 * 1000;
export const CAPTURA_VIGENTE_MS = 30 * 60 * 1000;
const cerca = (a, b, tol = 0.08) => Math.abs(a / b - 1) <= tol;

/**
 * Recorte normalizado {x,y,w,h} de un monitor dentro de la captura del escritorio, o null si ese monitor no está.
 * clave: "a" | "b" (dobles) o "principal" | "v". Sin geometría se deduce de la proporción de las disposiciones
 * conocidas de Planeta: dobles 2×16:9 en fila y ultrawide 32:9 con la vertical 9:16 a su derecha.
 */
export function recorteMonitor(clave, ancho, alto) {
  if (!(ancho > 0 && alto > 0)) return null;
  const r = ancho / alto, todo = { x: 0, y: 0, w: 1, h: 1 };
  if (clave === "a" || clave === "b") {
    if (r >= 3) return { x: clave === "a" ? 0 : 0.5, y: 0, w: 0.5, h: 1 };
    return null;   // un solo monitor: la captura no dice si es el izquierdo o el derecho
  }
  if (r < 1) return clave === "v" ? todo : null;
  if (cerca(r, 32 / 9) || cerca(r, 21 / 9) || cerca(r, 16 / 9)) return clave === "principal" ? todo : null;
  const vert = 9 / 16;
  if (cerca(r, 32 / 9 + vert)) {
    const c = 32 / 9 / (32 / 9 + vert);
    return clave === "v" ? { x: c, y: 0, w: 1 - c, h: 1 } : { x: 0, y: 0, w: c, h: 1 };
  }
  if (cerca(r, (3840 + 2160) / 3840)) {   // vertical 4K a la derecha
    const c = 3840 / 6000;
    return clave === "v" ? { x: c, y: 0, w: 1 - c, h: 1 } : { x: 0, y: 0, w: c, h: 1080 / 3840 };
  }
  return clave === "principal" ? todo : null;
}

export function horaCorta(t, ahora = Date.now()) {
  const f = (ms, o) => new Date(ms).toLocaleString("es-ES", { timeZone: "Europe/Madrid", ...o });
  const dia = { day: "2-digit", month: "2-digit" };
  const h = f(t, { hour: "2-digit", minute: "2-digit" });
  return f(t, dia) === f(ahora, dia) ? h : f(t, dia) + " " + h;
}

/**
 * Qué enseñar en una pantalla sin imagen de player.
 * c = { acceso, t, url, ausente, pidiendo }; s = estado del previo del player (o null).
 * Devuelve { url, corto, texto, nota }.
 */
export function respaldoMonitor({ c = {}, s = null, propio = false, fuera = false, ultimo = 0, ahora = Date.now() }) {
  const base = !propio ? "Sin player propio" : s?.estado === "minimizado" ? "Player minimizado" : "Sin player";
  const frame = ultimo || (s && Number.isFinite(s.edadImagenMs) && s.edadImagenMs >= 0 ? ahora - s.edadImagenMs : 0);
  const previo = base + (frame ? " · último frame " + horaCorta(frame, ahora) : "");
  const no = (corto, motivo) => ({ url: "", corto, nota: (frame ? "último frame " + horaCorta(frame, ahora) + " · " : "") + motivo, texto: previo + " · " + motivo });
  if (c.acceso === false) return no("Con sesión", "captura solo con sesión personal");
  if (c.t && ahora - c.t <= CAPTURA_VIGENTE_MS) {
    if (c.url) { const nota = "captura " + horaCorta(c.t, ahora); return { url: c.url, corto: "", nota, texto: previo + " · captura real del monitor (" + horaCorta(c.t, ahora) + ")" }; }
    if (c.ausente && c.unico) return no("Solo 1 monitor", "Windows solo ve un monitor en este PC");
    if (c.ausente) return no("No conectado", "monitor no conectado en Windows");
    return no("Cargando…", "cargando captura");
  }
  if (c.pidiendo) return no("Capturando…", "pidiendo captura al PC");
  if (fuera) return no("PC apagado", "PC fuera de línea");
  if (c.t) return no("Sin captura reciente", "última captura " + horaCorta(c.t, ahora));
  return no("PC sin captura", "PC sin captura");
}
