import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ingerir,horas} from './ingesta.mjs';
const ejemplo=()=>JSON.parse(readFileSync(new URL('./ejemplo.json',import.meta.url)));
test('dos caras y horarios de Madrid',()=>{
 assert.deepEqual(ingerir(ejemplo()),ejemplo());
 assert.equal(horas('2026-03-29').length,23);
 assert.equal(horas('2026-10-25').length,25);
 assert.throws(()=>horas('2026-02-30'));
});
test('rechazo del lote completo',()=>{
 for(const cambio of [
   c=>c.impactos++, c=>c.alcance=c.impactos+1, c=>c.perfil[0]=-1,
   c=>c.perfil.pop(), c=>c.cara='FNAC-01', c=>c.dispositivo='x'
 ]){
   const x=ejemplo();cambio(x.caras[0]);assert.throws(()=>ingerir(x));
 }
 const x=ejemplo();x.caras[1]=x.caras[0];assert.throws(()=>ingerir(x));
});
