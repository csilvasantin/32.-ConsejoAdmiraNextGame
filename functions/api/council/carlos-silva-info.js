import { leerCarlossilvaInfo } from '../../../carlos-silva-info-lib.mjs';
import { autorizadoSuperprotegido, json, options } from './_auth.mjs';

export const onRequestOptions = ({ request }) => options(request, 'GET, OPTIONS');

export async function onRequestGet({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  const auth = await autorizadoSuperprotegido(request, env);
  if (!auth.ok) {
    return json({ ok: false, zona_superprotegida: true, error: auth.error }, auth.status || 401, origin);
  }

  const url = new URL(request.url);
  const force = url.searchParams.get('refresh') === '1';
  const info = await leerCarlossilvaInfo(env, { force });
  return json({
    ok: info.ok,
    zona_superprotegida: true,
    fuente: info.fuente,
    actualizado_en: info.actualizado_en,
    portada: info.portada,
    diario: info.diario,
    zona_protegida: info.zona_protegida,
    error: info.error,
  }, 200, origin);
}
