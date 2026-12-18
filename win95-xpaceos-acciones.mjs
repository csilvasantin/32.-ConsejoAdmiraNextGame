/** Acciones de un equipo físico. La fuente del mural no cambia el destino. */
const descripciones = {
  "iphone-14-pro-max-macstudio": "Player iOS del iPhone 14 Pro Max del Mac Studio",
  "iphone-duo-fisico": "Pantalla integrada del iPhone Duo",
  "samsung-fold": "Samsung Galaxy Z Fold 8 · #fold8",
  "galaxy-z-fold5": "Samsung Galaxy Z Fold 5",
  "galleon-100": "Pantalla LCD del teclado Corsair",
  "stream-deck": "Teclado de 32 teclas LCD de AdmiraNeXT01",
  "eink-sy11-ab": "Cargador de móvil con pantalla de tinta electrónica",
  taza: "Taza inteligente con pantalla LED",
  "apple-watch-ultra": "Pantalla del reloj",
  "iphone-pro-max": "Pantalla del móvil",
  admiranext01: "Pantallas de los ventiladores de AdmiraNeXT01",
  admiranext05: "Pantallas de los ventiladores de AdmiraNeXT05"
};

export function descripcion(e, canal, tipo, panel, res, estado, contenido) {
  return [e.nombre, [Object.hasOwn(descripciones,canal) ? descripciones[canal] : tipo, panel, res].filter(Boolean).join(" · "),
    [estado, contenido].filter(Boolean).join(" · ")].filter(Boolean).join("\n");
}

// El catálogo también tiene fichas fuera de /digital-twins/ (la taza).
export function enlaceGemelo(gemelos, id) {
  if (!id) return "";
  try {
    const u = new URL(gemelos?.find(g => g.id === id)?.url);
    if (!["https://www.ainimation.studio","https://ainimation.studio"].includes(u.origin) ||
        u.username || u.password || !/^\/(?:digital-twins\/[a-z0-9._-]+|taza)\/?$/i.test(u.pathname)) return "";
    return u.href;
  } catch { return ""; }
}

export function tipoArranque(id, s) {
  if (id === "eink-sy11-ab" && (s?.pausado || s?.puente === false && !s.sinLectura)) return "player";
  if (id==="iphone-14-pro-max-macstudio" && (!s||s.estado==="desconocido"||s.estado==="desconectado"))return "player";
  if (s?.estado !== "desconectado") return "";
  if (["iphone-duo-fisico","samsung-fold","eink-sy11-ab"].includes(id)) return "player";
  if (id === "stream-deck" || id === "admiranext01") return "admiranext01";
  if (id === "admiranext05") return "admiranext05";
  return "local";
}

export function instruccionLocal(id) {
  return id === "galleon-100" ? "Comprueba la conexión USB y el player Galleon del Mac Studio." :
    id === "taza" ? "Activa la taza y comprueba su puente Bluetooth." :
    "Abre el player en el dispositivo. Este modelo no admite arranque remoto.";
}

export async function solicitarArranque(f, equipo, signal) {
  const r = await f("/api/win95/arrancar-iot", {method:"POST", credentials:"same-origin", signal,
    headers:{"Content-Type":"application/json"}, body:JSON.stringify({equipo})});
  if (r.status === 401 || r.status === 403) throw Error("Necesitas una sesión con permiso de control.");
  if (r.status === 429) throw Error("Espera unos segundos antes de volver a intentarlo.");
  const respuesta=r.status===202 ? await r.json() : null;
  if (!respuesta?.ok) throw Error("El servicio de arranque no ha confirmado la solicitud.");
  return respuesta;
}

// Solo una señal posterior puede terminar la espera con éxito. Ni un 202 ni una
// imagen retenida en la tinta son una confirmación de reproducción.
export function resultadoArranque(pedido, s, ahora) {
  if (s && s.muestra > pedido.inicio && ["emitiendo","conectado","pausa"].includes(s.estado) &&
      !s.pausado && !s.retenida && (!pedido.tinta || s.puente)) return "activo";
  return ahora - pedido.inicio >= 45000 ? "agotado" : "esperando";
}
