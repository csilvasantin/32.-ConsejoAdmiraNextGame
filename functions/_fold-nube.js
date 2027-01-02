/** Puente de Pages al Worker privado de los Fold. */
export const FOLD_COOKIE = "__Host-admira_fold";
export const FOLD_EQUIPOS = ["mix-fold5", "mix-fold8", "mix-prueba"];
export const esFold = e => e === "mix-fold5" || e === "mix-fold8";
export const FOLD_CABECERAS = {
  "cache-control": "private, no-store", "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer"
};
export function foldRespuesta(d, status = 200, extra = {}) {
  return new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json; charset=utf-8", ...FOLD_CABECERAS, ...extra } });
}
export function tokenFold(request) {
  const auth = request.headers.get("Authorization") || "";
  let t = "";
  if (auth.startsWith("Bearer ")) t = auth.slice(7);
  else {
    for (const p of (request.headers.get("Cookie") || "").split(";")) {
      const x = p.trim(), i = x.indexOf("=");
      if (i > 0 && x.slice(0, i) === FOLD_COOKIE) { t = x.slice(i + 1); break; }
    }
  }
  if (!/^(mix-fold5|mix-fold8|mix-prueba)\.[a-f0-9]{64}$/.test(t)) return null;
  return { token: t, equipo: t.split(".")[0] };
}
export async function canalFold(env, equipo, op, datos = {}, admin = false) {
  if (!env?.FOLD_NUBE || !FOLD_EQUIPOS.includes(equipo)) return { status: 503, d: { ok: false } };
  try {
    const r = await env.FOLD_NUBE.fetch(new Request("https://fold-nube.internal/", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...datos, equipo, op, admin }),
      signal: AbortSignal.timeout(op === "esperar" ? 28000 : 12000)
    }));
    return { status: r.status, d: await r.json().catch(() => ({ ok: false })) };
  } catch { return { status: 503, d: { ok: false } }; }
}
export async function foldAutenticado(request, env) {
  const t = tokenFold(request);
  if (!t) return null;
  const r = await canalFold(env, t.equipo, "yo", { token: t.token });
  return r.status === 200 && r.d.ok ? { ...t, info: r.d } : null;
}
export function cookieFold(token = "") {
  return FOLD_COOKIE + "=" + token + "; Path=/; Max-Age=" + (token ? 34560000 : 0) + "; HttpOnly; Secure; SameSite=Lax";
}
export async function huellaFold(texto) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("");
}
