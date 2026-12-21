import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {demoById, parseOrdenDemo} from './win95-demos-lib.mjs';
import {parseRunCommand} from './win95-experto-lib.mjs';

const src=readFileSync(new URL('./windows95/apps/palacioprensa4d.js',import.meta.url),'utf8');

test('PalacioPrensa4D se reconoce como demo independiente por nombre y voz; Callao conserva su acción',()=>{
 const demo=demoById('palacioprensa4d');
 assert.equal(demo.label,'PalacioPrensa4D');
 for(const text of ['Admirito, lanza la demo PalacioPrensa4D','demo Palacio de la Prensa','demo Palacio Prensa 4D']){
  assert.equal(parseOrdenDemo(text).demo.id,demo.id);
 }
 for(const text of ['PalacioPrensa4D','demo palacio de la prensa','palacio prensa 4d']){
  assert.equal(parseRunCommand(text).action,demo.action);
 }
 assert.notEqual(demo.action,demoById('callaocitylights').action);
 assert.equal(parseRunCommand('CallaoCityLights').action,'demo-callao');
});

test('cerrar/minimizar libera la demo y restaurarla o repetir la apertura vuelve al perfil de Prensa',()=>{
 const url=demoById('palacioprensa4d').url, window={};
 const opened=[],observers=[];
 class MutationObserver {
  constructor(fn){this.fn=fn;observers.push(this)}
  observe(){}
  disconnect(){this.disconnected=true}
 }
 function open(...args){
  assert.equal(args[0],'palacioprensa4d');assert.equal(args[1],'PalacioPrensa4D');
  assert.match(args.at(-1),/title="PalacioPrensa4D · cinco superficies virtuales"/);
  const frame={isConnected:true,src:url},button={};
  const win={style:{display:'block'},querySelector:q=>q==='.pp-frame'?frame:button};
  opened.push({win,frame,button});return win;
 }
 vm.runInNewContext(src,{window,MutationObserver});
 window.Win95Apps.palacioPrensa4D(open,960,720);
 const first=opened[0],observer=observers[0];
 first.win.style.display='none';observer.fn();assert.equal(first.frame.src,'about:blank');
 first.win.style.display='block';observer.fn();assert.equal(first.frame.src,url);
 first.button.onclick();assert.equal(first.frame.src,url);
 window.Win95Apps.palacioPrensa4D(open,960,720);
 assert.equal(first.frame.src,'about:blank');assert.equal(observer.disconnected,true);
 const second=opened[1];second.frame.isConnected=false;observers[1].fn();
 assert.equal(second.frame.src,'about:blank');assert.equal(observers[1].disconnected,true);
});
