import { preguntarConsejero, generarDisenoVectorial } from '../../../consejo-ask-lib.mjs';
import { autorizadoSuperprotegido, json, options } from './_auth.mjs';
import { leerDiseno } from '../../../win95-asistente-diseno.mjs';

export const onRequestOptions = ({ request }) => options(request, 'POST, OPTIONS');

export async function onRequestPost({ request, env, disenarImpl = generarDisenoVectorial }) {
  const origin = request.headers.get('Origin') || '';
  const auth = await autorizadoSuperprotegido(request, env);
  if (!auth.ok) return json({ ok: false, zona_superprotegida: true, error: auth.error }, auth.status || 401, origin);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: 'JSON inválido' }, 400, origin); }
  try {
    if (body.tipo === 'diseno') {
      const r=await disenarImpl(env,{encargo:body.encargo});
      try { leerDiseno(r.content); } catch { return json({ok:false,error:'El motor devolvió un dibujo incompleto. Puedes reintentar.'},502,origin); }
      return json({ok:true,...r,report:false},200,origin);
    }
    const r = await preguntarConsejero(env, {
      rol: body.agent_name || body.rol || body.persona,
      mensaje: body.message || body.mensaje,
      generacion: body.generation || body.generacion,
      llm: body.llm,
      contexto: body.context || body.contexto,
      max_tokens: body.max_tokens,
      autorizadoPersonal: true,
    });
    return json({ ok: true, ...r, report: false }, 200, origin);
  } catch (e) {
    if(body.tipo==='diseno' && /timeout|timed out|aborted/i.test(e.message || '')) return json({ok:false,error:'El motor de diseño ha tardado demasiado. Puedes reintentar sin perder el encargo.'},504,origin);
    const status = e.status || (e.code === 'sin_backend' || e.code === 'sin_clave' ? 503 : 500);
    return json({ ok: false, error: e.message || String(e), code: e.code || null, motor: 'cloudflare' }, status, origin);
  }
}
