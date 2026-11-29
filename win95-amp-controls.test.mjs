import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
 const videos=[{volume:1,muted:false,currentTime:65,duration:125,getAttribute:()=>'/test.mp4'},{volume:1,muted:false}], els={};
 for(const id of ['#mpTime','#mpVolume','#mpMute']) els[id]={setAttribute(k,v){this[k]=v;}};
 const ctx={MP:{mode:'video'},SYSVOL:{v:.8,muted:false},qs:id=>els[id],mpVid:()=>videos[0],mpAllVids:()=>videos};
 ctx.applySysVol=()=>ctx.mpApplyVol();
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('function mpClock(seconds){'),html.indexOf('function mpCancelSwap(){')),ctx);
 return {ctx,videos,els};
}
test('AMP cambia ambos buffers, mantiene nivel al silenciar y restaura sonido',()=>{
 const {ctx,videos,els}=setup();ctx.mpSetVolume(35);
 assert(videos.every(v=>v.volume===.35));ctx.mpToggleMute();ctx.mpSetVolume(60);
 assert(videos.every(v=>v.muted&&v.volume===0));assert.equal(ctx.SYSVOL.v,.6);
 assert.equal(els['#mpMute']['aria-pressed'],'true');ctx.mpToggleMute();
 assert(videos.every(v=>!v.muted&&v.volume===.6));
});
test('AMP limita volumen y rechaza valores no numéricos',()=>{
 const {ctx}=setup();ctx.mpSetVolume(140);assert.equal(ctx.SYSVOL.v,1);
 ctx.mpSetVolume(-10);assert.equal(ctx.SYSVOL.v,0);ctx.mpSetVolume('invalid');assert.equal(ctx.SYSVOL.v,0);
});
test('Tiempo corresponde al medio activo y trata duración desconocida y horas',()=>{
 const {ctx,videos,els}=setup();ctx.mpUpdateTime();assert.equal(els['#mpTime'].textContent,'1:05 / 2:05');
 videos[0].duration=Infinity;ctx.mpUpdateTime();assert.equal(els['#mpTime'].textContent,'1:05 / --:--');
 videos[0].duration=NaN;assert.equal(ctx.mpClock(NaN),'--:--');assert.equal(ctx.mpClock(3661),'1:01:01');
 for(const mode of ['image','iframe','none']){ctx.MP.mode=mode;ctx.mpUpdateTime();assert.equal(els['#mpTime'].textContent,'0:00 / --:--');}
 ctx.MP.mode='iframe';ctx.mpAudioUI();assert.equal(els['#mpVolume'].disabled,true);
});
