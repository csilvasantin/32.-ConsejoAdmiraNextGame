import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import { win95Fuente } from './win95-fuente.mjs';
const html=win95Fuente();
const source=html.slice(html.indexOf('function mpParseTime('),html.indexOf('function mpPieceLink('));
function dialog(){
  const nodes=new Map();
  function node(){return {style:{},attrs:{},events:{},value:'',textContent:'',setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,fn){this.events[k]=fn},focus(){},select(){}}}
  let window, sought=null, removed=false;
  const video={currentTime:10,currentSrc:'https://www.admira.live/test.mp4',duration:120,paused:true,getAttribute(){return this.currentSrc}};
  const state={open:true};
  const ctx=vm.createContext({MP:state,Number,isFinite,mpVid:()=>video,mpSeekDuration:()=>video.duration,
    qs(selector,w){if(selector==='#mpGoTimeDlg')return window?.parentNode?window:null;if(!nodes.has(selector))nodes.set(selector,node());return nodes.get(selector)},
    document:{createElement(){window=node();return window}},desk:{appendChild(w){w.parentNode={removeChild(){w.parentNode=null}}}},
    mpTimeText:t=>String(t),mpSeekTo:r=>{sought=r;video.currentTime=r*video.duration},
    removeTask(){removed=true},addTask(){},makeDraggable(){},focusWin(){}});
  ctx.__w95=ctx; // #8052: en el módulo, lo que el escritorio reasigna se lee como __w95.X; aquí el propio contexto hace de escritorio.
  vm.runInContext(source,ctx);ctx.mpGoTime();
  return {ctx,nodes,video,state,submit(value){nodes.get('input').value=value;nodes.get('[data-ok]').events.click()},get sought(){return sought},get removed(){return removed}};
}
test('Go to time: seconds, mm:ss, h:mm:ss and boundaries',()=>{
  const {ctx}=dialog();
  for(const [text,want] of [['0',0],['90',90],['01:30',90],['90:00',5400],['1:02:03',3723],[' 02:59 ',179]])assert.equal(ctx.mpParseTime(text),want,text);
  for(const text of ['', '-1','1.5','1:60','1:2','1:02:99','1:02:03:04','Infinity','1e2','9007199254740992',null])assert.equal(ctx.mpParseTime(text),null,String(text));
});
test('Go to time: exact seek preserves pause and playback; includes start and end',()=>{
  for(const paused of [true,false])for(const [value,ratio] of [['0',0],['01:30',.75],['02:00',1]]){
    const d=dialog();d.video.paused=paused;d.submit(value);assert.equal(d.sought,ratio);assert.equal(d.video.paused,paused);assert.equal(d.removed,true);
  }
});
test('Go to time: invalid or out-of-range stays open, cancel does not seek',()=>{
  for(const value of ['-1','02:01','1:60','oops']){const d=dialog();d.submit(value);assert.equal(d.sought,null);assert.equal(d.removed,false);assert.equal(d.nodes.get('input').attrs['aria-invalid'],'true')}
  const d=dialog();d.nodes.get('[data-cancel]').events.click();assert.equal(d.sought,null);assert.equal(d.removed,true);
});
test('Go to time: changing media, closing player or losing duration prevents stale seek',()=>{
  for(const change of [d=>d.video.currentSrc='other.mp4',d=>d.video.duration=0,d=>d.state.open=false]){
    const d=dialog();change(d);d.submit('30');assert.equal(d.sought,null);assert.match(d.nodes.get('#mpGoTimeError').textContent,/pieza cambió/);
  }
});
