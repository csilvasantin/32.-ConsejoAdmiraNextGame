/*
 * Encargos que llegan desde admira.studio (Creativito en admira.studio/imagenes).
 *
 * La cookie de admira.live no viaja a otro sitio (SameSite=Lax), así que quien encarga es el SERVIDOR de
 * admira.studio, después de comprobar la sesión de la persona. Manda un vale firmado por él, que dura un
 * minuto, en la cabecera X-Studio-Vale. Aquí no hay clave compartida: se le pregunta a admira.studio si el
 * vale es suyo. La dirección es fija y no se siguen redirecciones.
 *
 * El vale solo abre /api/council/diseno. No es una cookie de puerta y no vale para ninguna otra ruta.
 */
const VERIFICAR = 'https://www.admira.studio/api/council/vale';
const FORMA = /^[A-Za-z0-9_-]{20,600}\.[A-Za-z0-9_-]{43}$/;
const SUJETO = /^[a-f0-9]{32}$/;

export const valeDe = (request) => request.headers.get('X-Studio-Vale') || '';

/** → huella de la persona (nunca su correo), o null si admira.studio no reconoce el vale. Lanza si no responde. */
export async function sujetoDeVale(vale, fetchImpl = fetch) {
  if (!FORMA.test(vale)) return null;
  const r = await fetchImpl(VERIFICAR, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ vale }),
  });
  if (r.status === 401) return null;
  if (!r.ok) throw new Error('vale: HTTP ' + r.status);
  const d = await r.json();
  return d && d.ok === true && SUJETO.test(d.sujeto || '') ? d.sujeto : null;
}
