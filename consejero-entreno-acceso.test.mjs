import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as identities from './consejeros-entrenos-lib.mjs';

const html=fs.readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
const start=html.indexOf('function openEntrenoConsejero(entrada){');
const handler=html.slice(start,html.indexOf('function openConsejeroAprende(d){',start));
const route=html.match(/function abrirDesdeUrl\(\)\{[^\n]+/)[0];
function runtime(ready=true){
 const calls=[],state={ready};
 const context=vm.createContext({window:new EventTarget(),URLSearchParams,location:{search:''},
  ueLib:()=>state.ready?{}:null,ueEntrenosLib:()=>state.ready?identities:null,
  openDemoVentiladores:mode=>calls.push(['panel',mode]),ueElegir:(...args)=>calls.push(['consejero',...args]),vdSetModo:mode=>calls.push(['modo',mode]),
  ueActivar:()=>{throw Error('No debe activar equipos al abrir la ficha')},openConsejeroAprende:()=>{throw Error('No debe lanzar la demo automática')},vdPase:()=>{throw Error('No debe solicitar pase de control')}
 });
 vm.runInContext(handler+'\n'+route,context);return {calls,state,context};
}
test('El enlace de cada consejero abre su panel y su Importer, conservando su identidad',()=>{
 for(const identity of identities.IDENTIDADES_ENTRENABLES){
  const {calls,context}=runtime();context.location.search='?abrir=entreno&consejero='+encodeURIComponent(identity.slug);
  vm.runInContext('abrirDesdeUrl()',context);
  assert.deepEqual(calls,[['panel','entreno'],['consejero',identity.persona,null,1],['modo','entreno']],identity.slug);
 }
});
test('Una identidad desconocida o ausente no abre el entreno de otra persona',()=>{
 for(const value of ['', 'no-existe', '<script>alert(1)</script>']){
  const {calls,context}=runtime();context.location.search='?abrir=entreno&consejero='+encodeURIComponent(value);vm.runInContext('abrirDesdeUrl()',context);assert.deepEqual(calls,[]);
 }
});
test('Un arranque lento espera los módulos y abre sólo una vez el consejero solicitado',()=>{
 const {calls,state,context}=runtime(false);context.location.search='?abrir=entreno&consejero=carlos-silva';vm.runInContext('abrirDesdeUrl()',context);assert.equal(calls.length,0);
 state.ready=true;context.window.dispatchEvent(new Event('win95-demo-entreno-ready'));assert.deepEqual(calls,[['panel','entreno'],['consejero','Carlos Silva',null,1],['modo','entreno']]);
 context.window.dispatchEvent(new Event('win95-demo-entreno-ready'));assert.equal(calls.length,3);
});
