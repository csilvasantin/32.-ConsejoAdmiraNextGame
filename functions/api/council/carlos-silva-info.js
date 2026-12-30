import { leerCarlossilvaInfo } from '../../../carlos-silva-info-lib.mjs';
import { autorizadoSuperprotegido, json, options } from './_auth.mjs';
import { RETRATO_CARLOS } from './_carlos-retrato.mjs';
import { CABECERAS_SUPERPROTEGIDA } from '../../_zona-superprotegida.js';

export const onRequestOptions = ({ request }) => options(request, 'GET, OPTIONS');

export async function onRequestGet({ request, env }) {
  const origin = request.headers.get('Origin') || '';
  const auth = await autorizadoSuperprotegido(request, env);
  if (!auth.ok) {
    return json({ ok: false, zona_superprotegida: true, error: auth.error }, auth.status || 401, origin);
  }

  const url = new URL(request.url);
  if (url.searchParams.get('avatar') === '1') {
    const bytes = Uint8Array.from(atob(RETRATO_CARLOS), (c) => c.charCodeAt(0));
    return new Response(bytes, {
      status: 200,
      headers: { ...CABECERAS_SUPERPROTEGIDA, 'Content-Type': 'image/webp', 'Vary': 'Cookie' },
    });
  }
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
