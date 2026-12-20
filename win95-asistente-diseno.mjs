// El modelo devuelve datos de dibujo; nunca se inserta HTML, scripts ni SVG remoto.
export function leerDiseno(texto) {
  const limpio = String(texto || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const d = JSON.parse(limpio);
  if (!d || !Array.isArray(d.piezas) || !d.piezas.length || d.piezas.length > 50) throw Error('Diseño no válido. Prueba a simplificar el encargo.');
  const color = x => /^(#[\da-f]{3,8}|[a-z]{1,20})$/i.test(String(x || '')) ? String(x) : '#111111';
  const numero = (x, defecto = 0) => Number.isFinite(Number(x)) ? Math.max(-2000, Math.min(2000, Number(x))) : defecto;
  return { titulo: String(d.titulo || 'Propuesta de diseño').slice(0,120), piezas: d.piezas.map(p => {
    if (!p || !['path','rect','circle','text'].includes(p.tipo)) throw Error('El diseño contiene elementos no admitidos.');
    const out = { tipo:p.tipo, fill:color(p.fill), stroke:color(p.stroke || 'none'), 'stroke-width':numero(p.grosor) };
    if (p.tipo === 'path') {
      if (typeof p.d !== 'string' || p.d.length > 6000 || !/^[MmLlHhVvCcSsQqTtAaZz\d\s.,+eE-]+$/.test(p.d)) throw Error('Trazo no válido.');
      out.d = p.d;
    } else if (p.tipo === 'rect') for (const k of ['x','y','width','height','rx']) out[k]=numero(p[k]);
    else if (p.tipo === 'circle') for (const k of ['cx','cy','r']) out[k]=numero(p[k]);
    else { out.x=numero(p.x); out.y=numero(p.y); out.texto=String(p.texto || '').slice(0,160); out['font-size']=Math.max(8,numero(p.tamano,32)); }
    return out;
  }) };
}
const pendientes = new Map();
const dormir = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason);
  const abortar = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener('abort', abortar); resolve(); }, ms);
  signal?.addEventListener('abort', abortar, {once:true});
});
export async function pedirDiseno(encargo, { fetchImpl = fetch, signal, onEstado = () => {}, esperar = dormir, trabajos = pendientes } = {}) {
  const prompt = String(encargo).trim().slice(0,800);
  let trabajo = trabajos.get(prompt);
  const leer = async (url, init) => {
    const r = await fetchImpl(url, {...init, signal, credentials:'same-origin', headers:{'Content-Type':'application/json'}});
    const tipo = r.headers?.get('content-type');
    if (tipo && !tipo.includes('application/json')) throw Error('Esta vista previa no tiene conectado el motor creativo. Abre el taller publicado de Admira 95.');
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) {
      if(init.method==='POST' && [400,401,403,413,429].includes(r.status)) trabajos.delete(prompt);
      throw Error(data.error || (r.status===401 || r.status===403 ? 'Inicia sesión en Admira 95 para encargar el diseño a Walt Disney.' : 'La conexión con Disney no está disponible. Conservamos tu encargo.'));
    }
    return data;
  };
  if (!trabajo) {
    trabajo = {id:crypto.randomUUID()}; trabajos.set(prompt, trabajo);
    trabajo = await leer('/api/council/diseno', {method:'POST', body:JSON.stringify({id:trabajo.id,encargo:prompt})});
    trabajos.set(prompt, trabajo);
  } else trabajo = await leer('/api/council/diseno?id='+encodeURIComponent(trabajo.id), {method:'GET'});
  const fin = Date.now()+180000;
  while (true) {
    onEstado(trabajo);
    if (trabajo.estado==='done') {
      let dibujo;
      try { dibujo=leerDiseno(trabajo.content); }
      catch { throw Error('Disney respondió, pero el dibujo está incompleto.'); }
      trabajos.delete(prompt);
      return {...dibujo,encargo:trabajo.encargo,consejero:trabajo.consejero};
    }
    if (trabajo.error || ['unknown','blocked','failed'].includes(trabajo.estado)) throw Error(trabajo.error || 'Disney no ha podido completar este encargo.');
    if (Date.now()>=fin) throw Error('El encargo #'+trabajo.encargo+' sigue pendiente en Disney. Pulsa Diseñar para consultar de nuevo sin reenviarlo.');
    await esperar(3000,signal);
    trabajo=await leer('/api/council/diseno?id='+encodeURIComponent(trabajo.id), {method:'GET'});
    trabajos.set(prompt,trabajo);
  }
}
