import { etiquetasImport } from './win95-entrenar-lib.mjs';
export async function comprobarConexionStock(env,f) {
 if(!env.PEDIDO_URL_KEY)return {ok:false,error:'La conexión de entrenos con Stock no está configurada.'};
 try {
  const r=await f('https://api.admira.store/stock/pedido/entreno',{headers:{'X-Admira-Pedido':env.PEDIDO_URL_KEY},signal:AbortSignal.timeout(15000)}),d=await r.json();
  return r.ok&&d.ok&&d.servicio==='consejeros-entreno'&&d.version===1?{ok:true}:{ok:false,error:'Stock no ha confirmado la conexión de entrenos.'};
 }catch{return {ok:false,error:'Stock no responde ahora.'};}
}
/** Servidor a servidor, con la credencial de pedidos existente. No publica ni
 * acepta etiquetas arbitrarias: Stock deriva las del consejero de su lista cerrada. */
export async function confirmarVideoConsejero(env, f, { fuente, consejero, stockId }) {
 if (!env.PEDIDO_URL_KEY) throw new Error('El etiquetado de entrenos en Stock no está configurado.');
 const r = await f('https://api.admira.store/stock/pedido/entreno', {
  method:'POST', headers:{'content-type':'application/json','X-Admira-Pedido':env.PEDIDO_URL_KEY},
  body:JSON.stringify({url:fuente.url,tag:consejero.hashtag,...(stockId?{assetId:stockId}:{})}),
  signal:AbortSignal.timeout(fuente.tipo==='studio'&&!stockId?60000:20000),
 });
 const d = await r.json().catch(()=>({}));
 const presentes=new Set((Array.isArray(d.tags)?d.tags:[]).map(t=>String(t).toLowerCase().replace(/^#/,'')));
 const necesarias=etiquetasImport(consejero.hashtag).split(',').map(t=>t.trim().toLowerCase());
 if (!r.ok||!d.ok||d.tipo!=='video'||!d.id||(stockId&&d.id!==stockId)||d.consejero!==consejero.persona||necesarias.some(t=>!presentes.has(t)))
  throw new Error(d.error==='sin-espacio-etiquetas'?'El vídeo no tiene espacio para todas las etiquetas. Revisa sus etiquetas en Stock.':'No se ha podido confirmar el vídeo y las etiquetas del consejero en Stock.');
 return {stockId:d.id,etiquetasStock:d.tags,consejeroStock:d.consejero,etiquetasConfirmadas:true};
}
