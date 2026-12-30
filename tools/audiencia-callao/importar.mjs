import {readFile,writeFile,rename} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {ingerir,schema} from '../../windows95/audiencia/ingesta.mjs';
const [entrada,salida]=process.argv.slice(2);
if(entrada==='--schema') console.log(JSON.stringify(schema,null,2));
else {
  if(!salida||entrada===salida) throw Error('Uso: node importar.mjs lote.json almacen.json');
  const leer=async p=>JSON.parse(await readFile(p,'utf8'));
  const lote=ingerir(await leer(entrada));
  const filas=new Map();
  function aplicar({caras,...dia}){
    for(const c of caras) filas.set([dia.origen,dia.fecha,c.cara].join('/'),{...dia,caras:[c]});
  }
  let anterior=[];
  try{ anterior=await leer(salida) }catch(e){ if(e.code!=='ENOENT') throw e }
  anterior.forEach(x=>aplicar(ingerir(x)));
  aplicar(lote);
  const tmp=salida+'.'+randomUUID();
  await writeFile(tmp,JSON.stringify([...filas.values()],null,2),{flag:'wx'});
  await rename(tmp,salida);
  console.log(filas.size+' registros diarios por cara');
}
