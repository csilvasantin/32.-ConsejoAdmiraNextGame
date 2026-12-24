/** Authenticated, read-only TeamAdmirer inventory. Never forwards incoming credentials upstream. */
import { sesion } from "../../../_lanzadera.js";
import { buildSnapshot } from "../../../_teamadmirer.mjs";

export const HEADERS = Object.freeze({
  "Cache-Control": "private, no-store",
  "Vary": "Cookie, Authorization",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
});
const json = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...HEADERS, ...extra } });

export async function onRequest({ request, env, fetchImpl = fetch, now = Date.now() }) {
  const auth = await sesion(request, env, fetchImpl);
  if (!auth.ok) return json({ ok: false, error: "login_required" }, 401);
  if (!["GET", "HEAD"].includes(request.method)) return json({ ok: false, error: "method_not_allowed" }, 405, { Allow: "GET, HEAD" });
  if ([...new URL(request.url).searchParams].length) return json({ ok: false, error: "parameters_not_allowed" }, 400);
  if (request.method === "HEAD") return new Response(null, { headers: HEADERS });
  try { return json(await buildSnapshot({ env, fetchImpl, now })); }
  catch { return json({ ok: false, error: "state_temporarily_unavailable" }, 503); }
}
