// Importador Stock de ICQGram → Stock de admira.studio (Carlos, 13-12-2026 13:27 y 13:53): «escribiendo una url … empiece la descarga
// automáticamente pero desde dentro de ICQGram … para que cualquiera que quiera hacer una petición de contenido
// … se vea dentro de admira.studio en Stock y posteriormente se pueda reproducir en admira.tv».
//
// Solo dispara el contacto propio «Importador Stock»; los mensajes a consejeros no descargan nada.
// Flujo: ICQGram (navegador, sesión de Google de admira.live) → POST /api/win95/pedido-url (esta casa: verifica
// la sesión, pone quién lo pide y limita por persona) → POST {worker}/stock/pedido firmado con el secret
// PEDIDO_URL_KEY (cabecera X-Admira-Pedido). El navegador nunca ve el secret ni la dirección de los importadores.
// El worker reutiliza el importador de Telegram: registro en Enlaces, descarga en el Mac sano, publicación en Stock.

export const PEDIDO_WORKER_DEFECTO = "https://api.admira.store";
export const PEDIDO_MAX_HORA = 10;               // por persona

/** Primera URL http(s) del texto (sin la puntuación final pegada) o null. */
export function extraerUrl(texto) {
  const m = String(texto || "").match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[).,;:!?»]+$/, "") : null;
}

/** ¿Este mensaje trae una URL que pedir? (El endpoint solo lo llama el contacto «Importador Stock» de ICQGram.) */
export function quiereImportar(texto) {
  return !!extraerUrl(texto);
}

/** Cuerpo para el worker: la identidad sale SIEMPRE de la sesión del servidor, nunca del cliente. */
export function cuerpoPedido({ texto, msgId, identidad }) {
  const url = extraerUrl(texto);
  return {
    origen: "icqgram",
    msgId: String(msgId || ""),
    url,
    texto: String(texto || "").slice(0, 2000),
    pedidoPor: { email: (identidad && identidad.email) || null, nombre: (identidad && (identidad.completo || identidad.corto)) || "Carlos" },
  };
}

/** Enlace a la ficha en Stock de admira.studio (o null). */
export function enlaceStock(r) {
  const id = r && (r.assetId || (r.estado === "publicado" ? r.id : null));
  return id ? "https://admira.studio/stock.html?highlight=" + encodeURIComponent(id) : null;
}

/** Línea que ICQGram enseña en el hilo para cada estado. */
export function textoEstado(r) {
  const e = r && r.estado;
  const num = r && r.num ? " #" + r.num : "";
  const titulo = r && r.titulo ? " · " + String(r.titulo).slice(0, 80) : "";
  if (e === "en-cola") return "📥 Pedido en cola para Stock de admira.studio" + ((r.intentos || 0) > 0 ? " (reintentando, intento " + r.intentos + ")" : "") + ". Te aviso aquí al publicarlo.";
  if (e === "descargando") return "⬇️ Descargando en el importador… te aviso aquí al publicarlo en Stock.";
  if (e === "publicado") return "✅ Publicado en Stock de admira.studio" + num + titulo + ". Ya puede reproducirse en admira.tv (y se guarda para verlo sin conexión).";
  if (e === "ya-en-stock") return "♻️ Ya estaba en Stock de admira.studio" + num + titulo + ": no lo vuelvo a descargar.";
  if (e === "fallido" && r.mensaje) return "⚠️ " + String(r.mensaje).slice(0, 220);
  if (e === "fallido") return "⚠️ La descarga falló" + (r.detalle ? " (" + String(r.detalle).slice(0, 120) + ")" : "") + ". Queda en Enlaces de Stock para revisarlo.";
  return "📥 Pedido enviado a Stock.";
}

export const estadoFinal = (e) => e === "publicado" || e === "ya-en-stock" || e === "fallido";

export const claveRatePedido = (quien, ahora = Date.now()) => "pedido-url:rate:v1:" + quien + ":" + Math.floor(ahora / 3600000);

const ADMITIDAS = "YouTube, Vimeo, X, TikTok, Instagram, LinkedIn, Suno o Telegram";

/** Aviso legible para un error de la petición (POST) o de la consulta, según el código HTTP y el error. */
export function avisoError(status, error) {
  const e = String(error || "");
  if (/url-no-publica/.test(e)) return "⚠️ Esa dirección no es una web pública: no se puede descargar.";
  if (/no trae una URL/.test(e)) return "⚠️ Necesito una URL (http o https) para pedirla a Stock.";
  if (status === 429 || /demasiados-pedidos|máximo \d+ pedidos/.test(e)) return "⚠️ Se ha superado el cupo de pedidos por hora. Vuelve a probar más tarde.";
  if (/no responde/.test(e)) return "⚠️ El importador de Stock no responde ahora mismo. Vuelve a pedirlo en unos minutos.";
  if (status === 503 || /no-configurado|no activados|unauthorized/.test(e)) return "⚠️ Los pedidos a Stock aún no están activados o el servicio no está disponible.";
  if (/origen-no-admitido|msgId|cuerpo|json/.test(e)) return "⚠️ No pude entender el pedido. Vuelve a enviar la URL.";
  return "⚠️ No se pudo pedir a Stock" + (e ? ": " + e.slice(0, 120) : status ? " (" + status + ")" : "") + ".";
}
export { ADMITIDAS };
