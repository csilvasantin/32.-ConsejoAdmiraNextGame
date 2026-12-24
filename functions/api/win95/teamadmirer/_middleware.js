import { sesion } from '../../../_lanzadera.js';
import { HEADERS } from './estado.js';

// Keep unknown routes inside this private API from falling back to Pages HTML.
export async function onRequest(context) {
  const { request, env, fetchImpl = fetch } = context;
  if (!(await sesion(request, env, fetchImpl)).ok) {
    return Response.json({ ok: false, error: 'login_required' }, { status: 401, headers: HEADERS });
  }
  if (!/^\/api\/win95\/teamadmirer\/estado\/?$/.test(new URL(request.url).pathname)) {
    return Response.json({ ok: false, error: 'not_found' }, { status: 404, headers: HEADERS });
  }
  return context.next();
}
