import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(mode='video',duration=60,swap=null){
  const video={duration,currentTime:20}, attrs={};
  const track={offsetWidth:111,setAttribute:(k,v)=>attrs[k]=v};
  const ctx={MP:{mode,swap,paused:true},mpVid:()=>video,mpTag:()=>'#win95',mpStatus:()=>{},
    qs:s=>s==='#mpThumb'?{style:{}}:track};
  vm.createContext(ctx);
  vm.runInContext(html.slice(html.indexOf('function mpSeekDuration(){'),html.indexOf('function wireMedia(){')),ctx);
  const key=(name,modifiers={})=>{
    const e={key:name,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...modifiers};
    ctx.mpSeekKey(e); return e;
  };
  return {ctx,video,attrs,key};
}
test('flechas desplazan cinco segundos y actualizan la posición accesible sin reproducir',()=>{
  const s=setup();
  assert.equal(s.key('ArrowRight').prevented,true);
  assert.equal(s.video.currentTime,25);
  assert.equal(s.attrs['aria-valuenow'],'25');
  assert.equal(s.attrs['aria-disabled'],'false');
  assert.equal(s.attrs['aria-valuetext'],'25 de 60 segundos');
  s.key('ArrowLeft'); assert.equal(s.video.currentTime,20);
  assert.equal(s.ctx.MP.paused,true);
});
test('Inicio y Fin y flechas respetan los límites',()=>{
  const s=setup(); s.key('Home'); s.key('ArrowDown'); assert.equal(s.video.currentTime,0);
  s.key('End'); s.key('ArrowUp'); assert.equal(s.video.currentTime,60);
});
test('imagen, iframe, directo, carga y transición no consumen teclas ni cambian posición',()=>{
  for(const args of [['image',60],['iframe',60],['video',Infinity],['video',NaN],['video',0],['video',60,{}]]){
    const s=setup(...args); assert.equal(s.key('End').prevented,undefined);
    assert.equal(s.video.currentTime,20); s.ctx.mpSeekAria();
    assert.equal(s.attrs['aria-disabled'],'true');
  }
});
test('atajos modificados y otras teclas se conservan',()=>{
  const s=setup();
  for(const modifier of ['altKey','ctrlKey','metaKey','shiftKey']) assert.equal(s.key('Home',{[modifier]:true}).prevented,undefined);
  assert.equal(s.key('Tab').prevented,undefined); assert.equal(s.video.currentTime,20);
  assert.match(html,/class="mptrk" role="slider" tabindex="0"/);
  assert.match(html,/trk.addEventListener\('keydown',mpSeekKey\)/);
});
