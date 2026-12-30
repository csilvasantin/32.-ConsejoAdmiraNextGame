import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {demoById} from '../../win95-demos-lib.mjs';
import {onRequest} from '../../functions/_middleware.js';
import {emitir,cookieDe} from '../../functions/_puerta.js';
import {schema} from '../../windows95/audiencia/ingesta.mjs';

test('la demo del menú y sus datos requieren sesión',async()=>{
  const env={PUERTA_FIRMA:crypto.randomUUID()+crypto.randomUUID()};
  const sesion=await emitir(env.PUERTA_FIRMA,'persona','test');
  const cookie=cookieDe(sesion.valor,60).split(';')[0];
  const demo=demoById('audiencia-callao');
  assert.equal(demo.label,'Audiencia DOOH · Callao');
  for(const path of [demo.url,'/windows95/audiencia/ingesta.mjs','/windows95/audiencia/ejemplo.json']){
    const next=async()=>new Response(readFileSync(new URL('../..'+path,import.meta.url)));
    for(const headers of [{},{cookie}]){
      const request=new Request('https://local.test'+path,{headers});
      const res=await onRequest({request,env,next});
      assert.equal(res.status,headers.cookie?200:401);
    }
  }
});

test('dos entregas iguales dejan dos caras y el esquema está al día',t=>{
  const dir=mkdtempSync(join(tmpdir(),'audiencia-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const destino=join(dir,'datos.json');
  const ejecutar=(...args)=>execFileSync(process.execPath,['importar.mjs',...args],{cwd:new URL('.',import.meta.url)});
  assert.deepEqual(JSON.parse(ejecutar('--schema')),schema);
  assert.deepEqual(JSON.parse(readFileSync(new URL('schema.json',import.meta.url))),schema);
  for(let i=0;i<2;i++) ejecutar('../../windows95/audiencia/ejemplo.json',destino);
  assert.deepEqual(JSON.parse(readFileSync(destino)).map(x=>x.caras[0].cara),['PALACIO-01','FNAC-01']);
});
