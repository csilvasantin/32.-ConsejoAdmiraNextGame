import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {demoById, parseOrdenDemo} from './win95-demos-lib.mjs';
import {parseRunCommand} from './win95-experto-lib.mjs';

const src=readFileSync(new URL('./windows95/apps/fnacpalacio4d.js',import.meta.url),'utf8');

test('Fnac&Palacio4d se reconoce como demo independiente por nombre y voz; Callao conserva su acción',()=>{
 const demo=demoById('fnacpalacio4d');
 assert.equal(demo.label,'Fnac&Palacio4d');
 for(const text of ['Admirito, lanza la demo Fnac&Palacio4d','demo Fnac y Palacio','demo Fnac Palacio 4d']){
  assert.equal(parseOrdenDemo(text).demo.id,demo.id);
 }
 for(const text of ['Fnac&Palacio4d','demo fnac y palacio','fnac palacio 4d']){
  assert.equal(parseRunCommand(text).action,demo.action);
 }
 assert.notEqual(demo.action,demoById('callaocitylights').action);
 assert.equal(parseRunCommand('CallaoCityLights').action,'demo-callao');
});

test('cerrar/minimizar libera la demo y restaurarla o repetir la apertura vuelve al perfil conjunto',()=>{
 const url=demoById('fnacpalacio4d').url, window={};
 const opened=[],observers=[];
 class MutationObserver {
  constructor(fn){this.fn=fn;observers.push(this)}
  observe(){}
  disconnect(){this.disconnected=true}
 }
 function open(...args){
  assert.equal(args[0],'fnacpalacio4d');assert.equal(args[1],'Fnac&Palacio4d');
  assert.match(args.at(-1),/title="Fnac&amp;Palacio4d · seis superficies virtuales"/);
  const frame={isConnected:true,src:url},button={};
  const win={style:{display:'block'},querySelector:q=>q==='.fp-frame'?frame:button};
  opened.push({win,frame,button});return win;
 }
 vm.runInNewContext(src,{window,MutationObserver});
 window.Win95Apps.fnacPalacio4d(open,960,720);
 const first=opened[0],observer=observers[0];
 first.win.style.display='none';observer.fn();assert.equal(first.frame.src,'about:blank');
 first.win.style.display='block';observer.fn();assert.equal(first.frame.src,url);
 first.button.onclick();assert.equal(first.frame.src,url);
 window.Win95Apps.fnacPalacio4d(open,960,720);
 assert.equal(first.frame.src,'about:blank');assert.equal(observer.disconnected,true);
 const second=opened[1];second.frame.isConnected=false;observers[1].fn();
 assert.equal(second.frame.src,'about:blank');assert.equal(observers[1].disconnected,true);
});

test('el escritorio carga el módulo y las cuatro vías de apertura conservando las otras demos',()=>{
 const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
 assert.match(html,/fnacpalacio4d\.js\?v=/);assert.match(html,/fnacpalacio4d\.css\?v=/);
 assert.match(html,/case 'fnacpalacio4d': openFnacPalacio4d/);
 assert.match(html,/r.action==='demo-fnacpalacio4d'/);assert.match(html,/d.action==='demo-fnacpalacio4d'/);
 assert.match(html,/a==='fnacpalacio4d'/);assert.match(html,/fnacPalacioPendiente=DESK_W<240/);
 assert.equal(demoById('palacioprensa4d').action,'demo-palacioprensa4d');
});
