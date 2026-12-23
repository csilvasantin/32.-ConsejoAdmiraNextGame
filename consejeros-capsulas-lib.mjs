/* Cuaderno por consejero: importar no equivale a analizar ni a aplicar. */
import { resolverIdentidadConsejero } from './consejeros-entrenos-lib.mjs';
export { resolverIdentidadConsejero };
export const API_CAPSULAS = '/api/consejeros/capsulas';
export const MAX_TEXTO = 24000;
export const MAX_CAPSULAS = 40;
export const limpiar = (v, max = 500) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max) : '';
export const ESTADOS = { importando: 'Importando al Stock', etiquetando: 'Vídeo y etiquetas de Stock pendientes de confirmar', importada: 'Importada · pendiente de análisis', analizando: 'Analizando el contenido', sin_texto: 'Pendiente de transcripción', aprendida: 'Aprendizaje guardado', error: 'Importación sin confirmar' };

/** Solo se consulta automáticamente YouTube o el registro de guiones de Studio.
 * Otras URLs son referencias: requieren texto aportado, nunca un fetch arbitrario. */
export function fuenteDeUrl(value) {
 let u; try { u = new URL(String(value || '').trim()); } catch { return null; }
 if (u.protocol !== 'https:' || u.username || u.password || u.port || u.href.length > 2000) return null;
 const host = u.hostname.toLowerCase();
 if (['youtu.be', 'youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
  const id = host === 'youtu.be' ? u.pathname.slice(1) : u.pathname === '/watch' ? u.searchParams.get('v') : /^\/(shorts|embed|live)\/([\w-]{11})\/?$/.exec(u.pathname)?.[2];
  return /^[\w-]{11}$/.test(id || '') ? { tipo: 'youtube', id, url: 'https://www.youtube.com/watch?v=' + id } : null;
 }
 if (['admira.studio', 'www.admira.studio'].includes(host) && /^\/capsulas\/[a-z0-9-]+\.mp4$/.test(u.pathname))
  return { tipo: 'studio', url: 'https://admira.studio' + u.pathname };
 // No se solicita esta URL: sólo se conserva como referencia del texto aportado.
 if (!host.includes('.') || /^\d[\d.]*$/.test(host) || host.includes(':') || /(^|\.)(localhost|local|lan|internal|test|invalid)$/.test(host)) return null;
 u.hash = ''; return { tipo: 'referencia', url: u.href };
}
export async function idCapsula(fuente) {
 const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fuente.url));
 return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
export function prefijoCapsulas(consejero) { return 'consejeros:capsulas:v1:' + consejero.slug + ':'; }
export function claveCapsula(consejero, id) { return prefijoCapsulas(consejero) + id; }
export function validarAnalisis(raw, texto) {
 let d; try { d = typeof raw === 'string' ? JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')) : raw; } catch { return null; }
 const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
 const base = flat(texto);
 const lecciones = (Array.isArray(d?.lecciones) ? d.lecciones : []).slice(0, 5).map(x => ({ idea: limpiar(x.idea, 600), evidencia: limpiar(x.evidencia, 400) }));
 if (!limpiar(d?.resumen, 1200) || !lecciones.length || lecciones.some(x => !x.idea || x.evidencia.length < 12 || !base.includes(flat(x.evidencia)))) return null;
 return { resumen: limpiar(d.resumen, 1200), lecciones, aplicaciones: (Array.isArray(d.aplicaciones) ? d.aplicaciones : []).slice(0, 4).map(x => limpiar(x, 400)).filter(Boolean), limites: limpiar(d.limites, 800) };
}
