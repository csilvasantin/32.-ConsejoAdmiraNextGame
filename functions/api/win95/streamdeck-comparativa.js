/** #8613. Two independent capabilities: twin GET and capture POST. Neither is a user session. */
import { sesion, kv } from '../../_lanzadera.js';
import { ORIGEN_CARA } from '../../../win95-streamdeck-lib.mjs';
const PREFIX = 'streamdeck:comparativa:v1:';
const HEADERS = { 'cache-control':'private, no-store', 'x-content-type-options':'nosniff', 'x-robots-tag':'noindex, nofollow', 'referrer-policy':'no-referrer', 'content-security-policy':"default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'self'; sandbox" };
const reply = (body, status=200, type='text/html; charset=utf-8') => new Response(body, {status, headers:{...HEADERS,'content-type':type}});
const error = (status) => reply('Acceso o captura no disponible / Access or capture unavailable',status,'text/plain; charset=utf-8');
async function capability(request, secret) {
  if (typeof secret !== 'string' || secret.length < 32) return false;
  const got = request.headers.get('authorization') || '';
  const hash = async s => new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const [a,b] = await Promise.all([hash(got),hash('Bearer '+secret)]);
  return a.reduce((v,n,i)=>v | (n^b[i]),0)===0;
}
const png = s => typeof s === 'string' && s.length < 2_800_000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(s);
export function validPair(d, now=Date.now()) {
  if (!d || !png(d.physical) || !png(d.twin)) return false;
  const ts = [d.physicalAt,d.twinAt];
  return ts.every(t=>Number.isSafeInteger(t) && t<=now+2000 && t>=now-60000) && Math.abs(ts[0]-ts[1])<=10000;
}
function page(body) { return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Stream Deck · ES / EN</title><style>body{background:#121826;color:#fff;font:18px system-ui;margin:32px}main{display:flex;gap:24px}figure{margin:0;flex:1;min-width:0}img{width:100%;object-fit:contain;max-height:70vh}a{color:#8df}small{display:block;margin:20px 0}</style>'+body+'</html>'; }
export async function onRequestGet({request,env,fetchImpl=fetch}) {
  const u = new URL(request.url);
  // The reader can see only the live twin. It cannot access the photo archive or any write endpoint.
  if (u.searchParams.get('live')==='1') {
    if (!await capability(request,env.STREAMDECK_TWIN_READ_TOKEN)) return error(401);
    if (!env.STREAMDECK_LECTURA_KEY) return error(503);
    let r; try { r=await fetchImpl(ORIGEN_CARA,{headers:{'X-Streamdeck-Lectura':env.STREAMDECK_LECTURA_KEY},redirect:'error',signal:AbortSignal.timeout(8000)}); } catch { return error(502); }
    if (!r.ok || !/^image\/png(?:;|$)/i.test(r.headers.get('content-type')||'')) return error(502);
    const reader=r.body.getReader(); let total=0; const chunks=[];
    for (;;) { const {done,value}=await reader.read(); if(done)break; total+=value.length; if(total>2_000_000){await reader.cancel();return error(502);} chunks.push(value); }
    const bytes=new Uint8Array(total); let offset=0; for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
    let binary=''; for(const byte of bytes)binary+=String.fromCharCode(byte);
    const image='data:image/png;base64,'+btoa(binary);
    if(!png(image))return error(502);
    return reply(page('<h1>Gemelo · solo lectura / Twin · read only</h1><p>'+new Date().toISOString()+'</p><img alt="Cara del perfil / Profile face" src="'+image+'"><small>Atlas del perfil Elgato, misma fuente del gemelo. No es una foto física ni prueba de sincronía. / Elgato profile atlas, same twin source. Not a physical photograph or proof of sync.</small>'));
  }
  if (!(await sesion(request,env,fetchImpl)).ok) return error(401);
  const store=kv(env); if(!store)return error(503);
  const id=u.searchParams.get('id');
  if (id) {
    if (!/^\d{13}-[0-9a-f-]{36}$/.test(id))return error(400);
    const raw=await store.get(PREFIX+id); if(!raw)return error(404);
    const d=JSON.parse(raw);
    return reply(page('<h1>Comparativa / Comparison</h1><p>'+new Date(d.twinAt).toISOString()+'</p><main><figure><figcaption>Físico / Physical · '+new Date(d.physicalAt).toISOString()+'</figcaption><img alt="Foto física / Physical photo" src="'+d.physical+'"></figure><figure><figcaption>Gemelo / Twin · '+new Date(d.twinAt).toISOString()+'</figcaption><img alt="Gemelo / Twin" src="'+d.twin+'"></figure></main><small>Revisión visual pendiente; no se certifica sincronía. / Visual review pending; synchronization is not certified.</small>'));
  }
  const listing=await store.list({prefix:PREFIX,limit:100});
  const ids=listing.keys.map(k=>k.name.slice(PREFIX.length)).filter(k=>/^\d{13}-[0-9a-f-]{36}$/.test(k)).sort().reverse();
  return reply(page('<h1>Capturas privadas / Private captures</h1><p>Solo lectura / Read only</p>'+ids.map(id=>'<p><a href="?id='+id+'">'+new Date(Number(id.slice(0,13))).toISOString()+'</a></p>').join('')+'<small>Retención 7 días; hasta 100 capturas en esta vista. / 7 day retention; up to 100 captures in this view.</small>'));
}
export async function onRequestPost({request,env}) {
  if (!await capability(request,env.STREAMDECK_CAPTURE_WRITE_TOKEN))return error(401);
  if (env.STREAMDECK_CAPTURE_WRITE_TOKEN===env.STREAMDECK_TWIN_READ_TOKEN)return error(503);
  const store=kv(env); if(!store)return error(503);
  // Bounded streaming, even without Content-Length. No remote URLs or redirects from the client.
  const reader=request.body?.getReader(); if(!reader)return error(400);
  let size=0; const parts=[];
  for (;;) {const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5_700_000){await reader.cancel();return error(413);}parts.push(value);}
  let d;try {d=JSON.parse(await new Response(new Blob(parts)).text());} catch{return error(400);}
  if(!validPair(d))return error(400);
  const id=Date.now()+'-'+crypto.randomUUID();
  await store.put(PREFIX+id,JSON.stringify({physical:d.physical,twin:d.twin,physicalAt:d.physicalAt,twinAt:d.twinAt}),{expirationTtl:604800});
  return reply(JSON.stringify({ok:true,id}),201,'application/json');
}
export const onRequestPut=()=>error(405);
export const onRequestDelete=()=>error(405);
export const onRequestPatch=()=>error(405);
