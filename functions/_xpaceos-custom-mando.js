// Órdenes para dispositivos añadidos a un Xpacio Custom. El cliente nunca elige el canal.
import { onRequestPost as mandoIot } from "./api/win95/mando-iot.js";
const json = (d, s = 200) => Response.json(d, { status: s, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
export async function mandar({ request, env, f, d, accion, indice, contenido }) {
  if (d.control === "iot") {
    const origin = new URL(request.url).origin;
    const r = new Request(origin + "/api/win95/mando-iot", { method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json", Cookie: request.headers.get("Cookie") || "" },
      body: JSON.stringify(accion === "elegir" ? { equipo: d.canal, accion, indice, id: contenido } : { equipo: d.canal, accion }) });
    return await mandoIot({ request: r, env, fetchImpl: f });
  }
  if (d.control === "player") {
    const cmd = { next: "next", prev: "prev", mute: "audiooff", unmute: "audioon" }[accion];
    if (!cmd) return json({ ok: false }, 400);
    try {
      const r = await f("https://api.admira.store/locations/cmd", { method: "POST", credentials: "omit", redirect: "manual",
        signal: AbortSignal.timeout(6000), headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ screen: d.canal, id: d.canal, cmd }) });
      if (!r.ok) return json({ ok: false, error: "El player no ha aceptado la instrucción." }, r.status === 429 ? 429 : 502);
      const data = await r.json();
      return data?.ok === true ? json({ ok: true }, 202) : json({ ok: false, error: "El player no ha aceptado la instrucción." }, 502);
    } catch { return json({ ok: false, error: "No se pudo contactar con el player." }, 502); }
  }
  return json({ ok: false }, 400);
}
