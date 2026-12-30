import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import { win95Fuente } from './win95-fuente.mjs';
const html=win95Fuente();
const code=html.slice(html.indexOf('function mpRequestFS(){'),html.indexOf('function mpToggleFS(){'));
function setup({promise=true}={}){
 const timers=[],pending=[],css=[];
 const stage={requestFullscreen:()=>Promise.reject(Error('stage denied'))};
 const root={classList:{add(){},contains:()=>false}};
 root.requestFullscreen=()=>promise?new Promise((resolve,reject)=>pending.push({resolve,reject})):undefined;
 const ctx={MP:{open:true,wantFs:false},document:{documentElement:root},qs:()=>stage,mpHideList(){},mpCssFS:on=>{css.push(on);ctx.MP.wantFs=on},mpApiFS:()=>false,mpVidWebkitFS:()=>false,mpVid:()=>null,mpFsEl:()=>null,mpInCssFS:()=>false,mpUpdatePos(){},mpListRestaurar(){},setTimeout:f=>timers.push(f)};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 const settle=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve()};
 return {ctx,css,timers,pending,settle};
}
for(const action of ['resolve','reject'])test('#8006: pending root fullscreen '+action+' cannot restore CSS after exit',async()=>{
 const {ctx,css,pending,settle}=setup();ctx.mpRequestFS();await settle();assert.equal(pending.length,1);
 ctx.mpExitFS();pending[0][action]();await settle();assert.deepEqual(css,[true]);assert.equal(ctx.MP.wantFs,false);
});
test('#8006: non-promise root callback and stale earlier request are cancelled',async()=>{
 const a=setup({promise:false});a.ctx.mpRequestFS();await a.settle();a.ctx.mpExitFS();a.timers.forEach(f=>f());assert.deepEqual(a.css,[true]);
 const b=setup();b.ctx.mpRequestFS();await b.settle();b.ctx.mpExitFS();b.ctx.mpRequestFS();await b.settle();b.pending[0].resolve();await b.settle();assert.deepEqual(b.css,[true,true]);b.pending[1].resolve();await b.settle();assert.deepEqual(b.css,[true,true,true]);
});
