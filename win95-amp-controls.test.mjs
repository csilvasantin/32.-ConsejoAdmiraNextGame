import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { win95Fuente } from './win95-fuente.mjs';
const html=win95Fuente();
function setup(){
 const videos=[{volume:1,muted:false,currentTime:65,duration:125,getAttribute:()=>'/test.mp4'},{volume:1,muted:false}], els={};
 for(const id of ['#mpTime','#mpVolume','#mpMute']) els[id]={setAttribute(k,v){this[k]=v;}};
 const ctx={MP:{mode:'video'},SYSVOL:{v:.8,muted:false},qs:id=>els[id],mpVid:()=>videos[0],mpAllVids:()=>videos};
 ctx.applySysVol=()=>ctx.mpApplyVol();
 ctx.__w95=ctx; // #8052: en el módulo, lo que el escritorio reasigna se lee como __w95.X; aquí el propio contexto hace de escritorio.
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('function mpAudioUI(){'),html.indexOf('function mpCancelSwap(){')),ctx);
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
// El contador combinado se valida en win95-mp-time.test.mjs.

test('AMP iframe disables mute and preserves shared audio; video restores the control',()=>{
 const {ctx,els,videos}=setup();ctx.mpApplyVol();
 ctx.MP.mode='iframe';ctx.mpAudioUI();
 assert.equal(els['#mpVolume'].disabled,true);assert.equal(els['#mpMute'].disabled,true);
 ctx.mpToggleMute();assert.equal(ctx.SYSVOL.muted,false);
 assert(videos.every(v=>!v.muted&&v.volume===.8));
 ctx.MP.mode='video';ctx.mpAudioUI();assert.equal(els['#mpMute'].disabled,false);
 ctx.mpToggleMute();assert.equal(ctx.SYSVOL.muted,true);assert(videos.every(v=>v.muted));
});
