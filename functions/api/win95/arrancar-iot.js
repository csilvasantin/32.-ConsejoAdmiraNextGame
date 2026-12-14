/** POST solo desde el panel, sin aceptar enlaces, órdenes ni pantallas arbitrarias. */
import { sesion, json } from "../../_lanzadera.js";

const MANDO = "https://api.admira.store/locations/cmd";
const DUO = "https://admira.tv/api/twin-sync";

export async function onRequestPost({request, env, fetchImpl = fetch}) {
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return json({ok:false},403);
  const usuario = await sesion(request,env,fetchImpl,{escritura:true});
  if (!usuario.ok) return json({ok:false},usuario.status);
  const b = await request.json().catch(() => null);
  if (!b || typeof b.equipo !== "string" || Object.keys(b).length !== 1) return json({ok:false},400);
  const duo = b.equipo === "iphone-duo-fisico";
  const screen = b.equipo === "samsung-fold" ? "fold-carlos-pruebas" :
    b.equipo === "eink-sy11-ab" ? "eink-sy11-ab" : "";
  if (!duo && !screen) return json({ok:false},400);
  // En WindowsiOS fuente-tv elige TV y arranca incluso si estaba detenida.
  const orden = duo ? {screen:"iphone-duo", kind:"cmd", from:"twin", client:"xpaceos-win95", action:"fuente-tv"} :
    {id:screen, screen, cmd:"resume"};
  try {
    const r = await fetchImpl(duo ? DUO : MANDO, {method:"POST", credentials:"omit", redirect:"manual",
      signal:AbortSignal.timeout(6000), headers:{"Content-Type":"application/json"}, body:JSON.stringify(orden)});
    if (r.status === 429) return json({ok:false},429);
    if (!r.ok) return json({ok:false},502);
    const d = await r.json();
    if (duo ? d?.accepted !== true : d?.ok !== true) return json({ok:false},502);
    return json({ok:true},202);
  } catch { return json({ok:false},502); }
}
