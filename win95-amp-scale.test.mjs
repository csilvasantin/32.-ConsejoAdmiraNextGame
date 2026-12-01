import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { win95Fuente } from './win95-fuente.mjs';
const html=win95Fuente();
const code=html.slice(html.indexOf('function mpSetScale(scale){'),html.indexOf('function mpRestoreSize(){'));
function setup(dw=1400,dh=1000){
 const win={style:{},offsetLeft:1300,offsetTop:900,classList:{contains:()=>false}},stage={style:{}};
 const ctx={DESK_W:dw,DESK_H:dh,MP:{playing:true,paused:false},qs:s=>s==='#mpw'?win:stage,
 mpIsFs:()=>false,mpExitFS(){ctx.exited=true;},mpMaximize(){ctx.restored=true;},
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),winSaveRect(){ctx.saved=true;},mpUpdatePos(){},mpStatus:s=>ctx.status=s};
 ctx.__w95=ctx; // #8052: en el módulo, lo que el escritorio reasigna se lee como __w95.X; aquí el propio contexto hace de escritorio.
 vm.createContext(ctx);vm.runInContext(code,ctx);return {ctx,win,stage};
}
test('Escala aplica 50 %, 100 % y doble al escenario sin alterar reproducción',()=>{
 for(const [scale,width,height] of [[.5,172,128],[1,344,256],[2,688,512]]){
  const {ctx,win,stage}=setup();ctx.mpSetScale(scale);
  assert.equal(stage.style.width,width+'px');assert.equal(win.style.height,(height+142)+'px');
  assert.equal(ctx.MP.playing,true);assert.equal(ctx.MP.paused,false);assert(ctx.saved);
  assert(parseInt(win.style.left)+parseInt(win.style.width)<=1400);
  assert(parseInt(win.style.top)+parseInt(win.style.height)<=1000);
 }
});
test('Doble cabe en escritorio CRT y un valor inválido no modifica la ventana',()=>{
 const {ctx,win}=setup(640,452);ctx.mpSetScale(2);
 assert(parseInt(win.style.width)<=640);assert(parseInt(win.style.height)<=452);
 assert.match(ctx.status,/ajustada al escritorio/);
 const before=JSON.stringify(win.style);ctx.mpSetScale(0);assert.equal(JSON.stringify(win.style),before);
});
test('Cambiar escala sale de pantalla completa y restaura la ventana maximizada',()=>{
 const {ctx,win}=setup();ctx.mpIsFs=()=>true;win.classList.contains=()=>true;ctx.mpSetScale(1);
 assert(ctx.exited);assert(ctx.restored);assert.equal(ctx.MP.max,false);
});
