import { json, kv, mismoOrigen, sesion } from '../../_lanzadera.js';

const EXPERIENCIAS = [
  ['admiranext01-a', 'AdmiraNeXT01'],
  ['admiranext02-a', 'AdmiraNeXT02'],
  ['admiranext03-a', 'AdmiraNeXT03'],
  ['admiranext04-a', 'AdmiraNeXT04'],
  ['admiranext05-a', 'AdmiraNeXT05'],
  ['admiranext01-b', 'Philips 01V'],
  ['admiranext05-b', 'Philips 05V'],
  ['terminator-philips', 'Philips Terminator (horizontal)'],
];
const simulacros = new Map();
const clave = (id) => 'win95:admiradesk:dry:' + id;
const cmdValido = (cmd) => cmd === 'standby' || cmd === 'resume';
const IDS = EXPERIENCIAS.map(([id]) => id);

async function ultimoSimulado(store, id) {
  try {
    const cmd = store ? await store.get(clave(id)) : simulacros.get(id);
    return cmdValido(cmd) ? cmd : null;
  } catch {
    return null;
  }
}

async function aplicar(env, fetchImpl, id, cmd, dry) {
  if (dry) {
    const store = kv(env);
    if (store) await store.put(clave(id), cmd);
    else simulacros.set(id, cmd);
    return true;
  }
  const r = await fetchImpl(env.LANZADERA_CMD || 'https://api.admira.store/locations/cmd', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, screen: id, cmd }),
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  return r.ok;
}

export async function onRequestGet({ request, env, fetchImpl = fetch }) {
  const s = await sesion(request, env, fetchImpl);
  if (!s.ok) return json({ ok: false, error: 'sesion' }, s.status);
  const dry = env?.LANZADERA_EN_VIVO !== '1';
  const store = kv(env);
  const experiencias = await Promise.all(EXPERIENCIAS.map(async ([id, nombre]) => ({
    id, nombre, estado: 'desconocido',
    ultimoSimulado: dry ? await ultimoSimulado(store, id) : null,
  })));
  return json({ ok: true, dry, puedeMandar: s.tipo === 'persona' || s.tipo === 'google', experiencias });
}

export async function onRequestPost({ request, env, fetchImpl = fetch }) {
  const s = await sesion(request, env, fetchImpl, { escritura: true });
  if (!s.ok) return json({ ok: false, error: s.status === 401 ? 'sesion' : 'solo_lectura' }, s.status);
  if (!mismoOrigen(request)) return json({ ok: false, error: 'origen' }, 403);
  const body = await request.json().catch(() => null);
  const { id, cmd, todos } = body || {};
  if (!cmdValido(cmd)) return json({ ok: false, error: 'orden_invalida' }, 400);
  const destinos = todos === true ? IDS.slice() : (IDS.includes(id) ? [id] : []);
  if (!destinos.length) return json({ ok: false, error: 'orden_invalida' }, 400);
  const dry = env?.LANZADERA_EN_VIVO !== '1' || body.dry === true;
  const resultados = [];
  for (const destino of destinos) {
    try {
      const ok = await aplicar(env, fetchImpl, destino, cmd, dry);
      resultados.push({ id: destino, ok });
    } catch {
      if (destinos.length === 1) {
        return json({ ok: false, error: dry ? 'simulacro_no_registrado' : 'orden_no_confirmada' }, dry ? 503 : 502);
      }
      resultados.push({ id: destino, ok: false });
    }
  }
  const ok = resultados.every((r) => r.ok);
  if (!ok) {
    return json({
      ok: false,
      error: destinos.length > 1 ? 'orden_parcial' : 'orden_no_confirmada',
      dry,
      resultados,
    }, 502);
  }
  return json(destinos.length > 1 ? { ok: true, dry, resultados } : { ok: true, dry });
}
