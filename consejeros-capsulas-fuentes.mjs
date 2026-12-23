/* Lectura limitada de fuentes: sin descargar vídeo, sin proxy de URLs del usuario. */
import { MAX_TEXTO, limpiar } from './consejeros-capsulas-lib.mjs';
export async function leerLimitado(r, max = 1600000) {
 if (!r.ok) throw new Error('fuente_no_disponible');
 if (Number(r.headers.get('content-length')) > max) throw new Error('fuente_demasiado_grande');
 const reader = r.body.getReader(), chunks = []; let size = 0;
 try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) throw new Error('fuente_demasiado_grande'); chunks.push(value); } }
 finally { await reader.cancel().catch(() => {}); }
 const bytes = new Uint8Array(size); let off = 0; for (const c of chunks) { bytes.set(c, off); off += c.length; }
 return new TextDecoder().decode(bytes);
}
function objetoPlayer(html) {
 const marker = /(?:var\s+ytInitialPlayerResponse\s*=|ytInitialPlayerResponse\s*=)\s*/g.exec(html);
 if (!marker) return null;
 const begin = marker.index + marker[0].length; let depth = 0, quoted = false, escaped = false;
 for (let i = begin; i < html.length; i++) { const c = html[i];
  if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false; }
  else if (c === '"') quoted = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) { try { return JSON.parse(html.slice(begin, i + 1)); } catch { return null; } }
 } return null;
}
export async function leerFuenteCapsula(fuente, f = fetch) {
 const init = { redirect: 'error', signal: AbortSignal.timeout(15000), headers: { accept: 'application/json,text/html', 'user-agent': 'Mozilla/5.0 AdmiraConsejeros/1.0' } };
 if (fuente.tipo === 'studio') {
  const registry = JSON.parse(await leerLimitado(await f('https://admira.studio/capsulas/capsulas-good.json', init), 160000));
  for (const c of registry.capsulas || []) for (const [lang, video] of Object.entries(c.videos || {})) {
   if (new URL(video.src, 'https://admira.studio').href === fuente.url && c.guion?.[lang])
    return { texto: limpiar(c.guion[lang], MAX_TEXTO), tipo: 'guion-publicado', titulo: limpiar(c.titulo?.[lang], 180), idioma: lang, parcial: false };
  }
  return null;
 }
 if (fuente.tipo !== 'youtube') return null;
 const player = objetoPlayer(await leerLimitado(await f(fuente.url + '&hl=es', init)));
 const tracks = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
 const track = tracks.find(x => x.languageCode === 'es' && x.kind !== 'asr') || tracks.find(x => x.languageCode === 'es') || tracks[0];
 if (!track?.baseUrl) return null;
 const u = new URL(track.baseUrl);
 // La URL viene de contenido externo: impedir redirecciones y cualquier otro host/ruta.
 if (u.protocol !== 'https:' || !['www.youtube.com', 'youtube.com'].includes(u.hostname) || u.pathname !== '/api/timedtext' || u.username || u.password || u.port || u.searchParams.get('v') !== fuente.id) return null;
 u.searchParams.set('fmt', 'json3');
 const data = JSON.parse(await leerLimitado(await f(u.href, init), 1000000));
 const full = (data.events || []).flatMap(e => (e.segs || []).map(s => s.utf8 || '')).join(' ').replace(/\s+/g, ' ').trim();
 if (full.length < 60) return null;
 return { texto: full.slice(0, MAX_TEXTO), tipo: track.kind === 'asr' ? 'subtitulos-automaticos' : 'subtitulos', idioma: limpiar(track.languageCode, 12), titulo: limpiar(player?.videoDetails?.title, 180), parcial: full.length > MAX_TEXTO };
}
