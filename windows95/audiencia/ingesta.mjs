/** Contrato propuesto v1. Un lote para un día civil de Madrid. */
const caras = {PALACIO:'PALACIO-01', FNAC:'FNAC-01'};
const contador = {type:'integer', minimum:0, maximum:1000000000};
const objeto = properties => ({type:'object',additionalProperties:false,required:Object.keys(properties),properties});
export const schema = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  ...objeto({
    version:{const:1}, origen:{enum:['simulado','inspide']},
    fecha:{type:'string',format:'date',pattern:'^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'},
    zona:{const:'Europe/Madrid'},
    caras:{type:'array',minItems:1,maxItems:2,uniqueItems:true,items:{
      ...objeto({soporte:{enum:Object.keys(caras)},cara:{enum:Object.values(caras)},
        impactos:contador, alcance:contador,
        perfil:{type:'array',minItems:23,maxItems:25,items:contador,
          description:'Impactos por hora consecutiva desde medianoche local, en orden temporal.'}}),
      oneOf:Object.entries(caras).map(([soporte,cara])=>({properties:{soporte:{const:soporte},cara:{const:cara}}}))
    }}
  })
};
const reloj = new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'});
export function horas(fecha){
  const t = Date.parse(fecha+'T00:00:00Z');
  if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==fecha) throw Error('Fecha inexistente');
  const inicio = ms => ms - Number(reloj.format(ms))*3600000;
  const fin = inicio(t+86400000);
  const lista=[];
  for(let h=inicio(t);h<fin;h+=3600000) lista.push(reloj.format(h));
  return lista;
}
function validar(v,s,ruta){
  const fallo=()=>{throw Error('Valor o estructura incorrectos en '+ruta)};
  if('const' in s && v!==s.const || s.enum&&!s.enum.includes(v)) fallo();
  if(s.type==='string' && (typeof v!=='string'||!new RegExp(s.pattern).test(v))) fallo();
  if(s.type==='integer' && (!Number.isInteger(v)||v<0||v>s.maximum)) fallo();
  if(s.type==='object'){
    if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==s.required.length) fallo();
    for(const k of s.required){
      if(!Object.hasOwn(v,k)) fallo();
      validar(v[k],s.properties[k],ruta+'.'+k);
    }
  }
  if(s.type==='array'){
    if(!Array.isArray(v)||v.length<s.minItems||v.length>s.maxItems) fallo();
    for(let i=0;i<v.length;i++) validar(v[i],s.items,ruta+'['+i+']');
  }
}
export function ingerir(lote){
  validar(lote,schema,'lote');
  const n=horas(lote.fecha).length, vistas=new Set();
  for(const c of lote.caras){
    if(caras[c.soporte]!==c.cara||vistas.has(c.cara)) throw Error('Cara duplicada o mal asignada');
    vistas.add(c.cara);
    if(c.perfil.length!==n||c.perfil.reduce((a,b)=>a+b,0)!==c.impactos) throw Error(c.cara+' requiere '+n+' horas que sumen los impactos');
    if(c.alcance>c.impactos||(!c.alcance&&c.impactos)) throw Error('Alcance incoherente en '+c.cara);
  }
  return structuredClone(lote);
}
