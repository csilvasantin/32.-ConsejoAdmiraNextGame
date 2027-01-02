/** Canje de un código de un solo uso, válido durante cinco minutos, por la credencial de la app Android. */
import { canalFold, foldRespuesta as J, tokenFold } from "../_fold-nube.js";
export async function onRequestPost({ request, env }) {
  try {
    const t = await request.text();
    if (t.length > 1000) return J({ ok: false }, 413);
    const b = JSON.parse(t);
    const c = tokenFold(new Request(request.url, { headers: { Authorization: "Bearer " + String(b?.codigo || "") } }));
    if (!c || c.equipo === "mix-prueba") return J({ ok: false }, 401);
    const r = await canalFold(env, c.equipo, "canjear", { codigo: c.token });
    return J(r.d, r.status);
  } catch { return J({ ok: false }, 400); }
}
