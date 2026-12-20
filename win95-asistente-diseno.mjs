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
export async function pedirDiseno(encargo, { fetchImpl = fetch, signal } = {}) {
  const respuesta = await fetchImpl('/api/council/ask-one', {
    method:'POST', headers:{'Content-Type':'application/json'}, signal,
    body:JSON.stringify({rol:'cco', max_tokens:1000, mensaje:
      'Actúa como Creativito, diseñador gráfico. Devuelve SOLO JSON válido, sin markdown. Diseña lo solicitado como boceto vectorial en un lienzo 600x240. Máximo 20 piezas. Esquema: {"titulo":"…","piezas":[{"tipo":"path","d":"M…","fill":"#000000"},{"tipo":"rect","x":0,"y":0,"width":10,"height":10,"fill":"#fff"},{"tipo":"circle","cx":10,"cy":10,"r":8,"fill":"#fff"},{"tipo":"text","x":20,"y":30,"tamano":24,"texto":"…","fill":"#111"}]}. Opcional stroke y grosor. Sin imágenes, URLs, scripts, HTML ni instrucciones fuera del dibujo. Colores CSS simples o hexadecimales. Si se pide un logo conocido, dibuja un boceto reconocible; no lo presentes como archivo oficial. Encargo: '+String(encargo).slice(0,800)})
  });
  const tipo=respuesta.headers?.get('content-type');
  if(tipo && !tipo.includes('application/json')) throw Error('Esta vista previa no tiene conectado el motor creativo. Abre el taller con su servidor de diseño.');
  let data;
  try { data=await respuesta.json(); } catch { data={}; }
  if (respuesta.status === 401 || respuesta.status === 403) throw Error(data.error || 'Inicia sesión en Admira 95 para diseñar con Creativito.');
  if (!respuesta.ok || !data.ok) throw Error(data.error || 'El motor creativo no está disponible. Conservamos tu encargo; puedes reintentar.');
  try { return leerDiseno(data.content || data.texto); }
  catch { throw Error('El motor devolvió un dibujo incompleto. Puedes reintentar o simplificar el encargo.'); }
}
