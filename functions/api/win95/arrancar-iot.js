/** POST solo desde el panel, sin aceptar enlaces, órdenes ni pantallas arbitrarias. */
import { sesion, json } from "../../_lanzadera.js";

import { pantalla } from "../../../win95-xpaceos-canales.mjs";
import { encolar } from "./proyeccion-iot.js";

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
  const screen = b.equipo === "samsung-fold" ? pantalla(b.equipo) :
    b.equipo === "eink-sy11-ab" ? "eink-sy11-ab" : "";
  const iphone=b.equipo==="iphone-14-pro-max-macstudio";
  if (!duo && !screen && !iphone) return json({ok:false},400);
  // Solo un servicio del Mac con los identificadores físicos configurados
  // puede abrir una aplicación cerrada. La orden remota solo reanuda.
  const usb=await encolar(env,b.equipo).catch(()=>false);
  if(iphone)return json({ok:usb,usb},usb?202:503);
  const fallo=status=>usb?json({ok:true,usb,remoto:false},202):json({ok:false},status);
  // En WindowsiOS fuente-tv elige TV y arranca incluso si estaba detenida.
  const orden = duo ? {screen:"iphone-duo", kind:"cmd", from:"twin", client:"xpaceos-win95", action:"fuente-tv"} :
    {id:screen, screen, cmd:"resume"};
  try {
    const r = await fetchImpl(duo ? DUO : MANDO, {method:"POST", credentials:"omit", redirect:"manual",
      signal:AbortSignal.timeout(6000), headers:{"Content-Type":"application/json"}, body:JSON.stringify(orden)});
    if (r.status === 429) return fallo(429);
    if (!r.ok) return fallo(502);
    const d = await r.json();
    if (duo ? d?.accepted !== true : d?.ok !== true) return fallo(502);
    return json({ok:true,usb,remoto:true},202);
  } catch { return fallo(502); }
}
