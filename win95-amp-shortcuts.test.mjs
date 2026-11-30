import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
 const data=new Map(), MP={open:true,piece:0,list:[],mode:'video'}, video={currentTime:2,duration:10};
 const win={style:{display:'block'},classList:{contains:()=>false}};
 const calls=[];
 const ctx={MP,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},plSelected:()=> 'win95',mpPiezaClave:p=>String(p?.id||p?.url||''),qs:()=>win,mpVid:()=>video,mpToggleFS:()=>calls.push('fullscreen'),mpTogglePlay:()=>calls.push('play'),mpToggleMute:()=>calls.push('mute'),mpUpdateTime:()=>{}};
 vm.createContext(ctx);vm.runInContext(html.slice(html.indexOf('var MP_LAST_KEY='),html.indexOf('function mpName(){')),ctx);
 const key=(key,extra={})=>ctx.mpKeydown({key,target:{closest:()=>false},preventDefault(){},stopPropagation(){},...extra});
 return {ctx,MP,video,win,calls,key,data};
}
test('AMP keys seek within duration and ignore controls, modifiers, composition and inactive window',()=>{
 const {key,video,win,calls}=setup();key('ArrowLeft');assert.equal(video.currentTime,0);key('ArrowRight');key('ArrowRight');key('ArrowRight');assert.equal(video.currentTime,10);
 key(' ');key('m');assert.deepEqual(calls,['play','mute']);
 for(const extra of [{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{isComposing:true},{defaultPrevented:true},{repeat:true},{target:{closest:()=>true}}]) key(' ',extra);
 win.classList.contains=()=>true;key(' ');assert.deepEqual(calls,['play','mute']);
});
test('AMP restores identity after reorder; missing, malformed, other-playlist and denied storage are safe',()=>{
 const {ctx,MP,data}=setup();MP.list=[{id:'a',url:'/a'},{id:'b',url:'/b'}];MP.piece=1;ctx.mpRememberPiece();MP.piece=9;ctx.mpRestorePiece([{id:'b'},{id:'a'}]);assert.equal(MP.piece,0);
 for(const saved of ['bad JSON',JSON.stringify({playlist:'other',key:'b'}),JSON.stringify({playlist:'win95',key:'missing'})]){
 data.set(ctx.MP_LAST_KEY,saved);ctx.mpRestorePending=true;MP.piece=0;ctx.mpRestorePiece([{id:'a'}]);assert.equal(MP.piece,0);
 }
 ctx.localStorage.getItem=()=>{throw Error('blocked')};ctx.mpRestorePending=true;assert.doesNotThrow(()=>ctx.mpRestorePiece([{id:'a'}]));
 ctx.localStorage.setItem=()=>{throw Error('quota')};assert.doesNotThrow(()=>ctx.mpRememberPiece());
});
test('AMP does not overwrite remembered playlist with local or temporary media',()=>{
 const {ctx,MP,data}=setup();MP.list=[{id:'a',url:'/a'}];ctx.mpRememberPiece();const saved=data.get(ctx.MP_LAST_KEY);
 MP.localPlaying=true;MP.list=[{id:'local',url:'blob:temporary'}];ctx.mpRememberPiece();assert.equal(data.get(ctx.MP_LAST_KEY),saved);
 MP.localPlaying=false;ctx.mpRememberPiece();assert.equal(data.get(ctx.MP_LAST_KEY),saved);
});

test('#8006: F toggles fullscreen once and respects editing, menus and active window',()=>{
 const {ctx,MP,win,calls,key}=setup();
 win.hidden=true;
 key('f');key('F');assert.deepEqual(calls,['fullscreen','fullscreen']);
 for(const extra of [{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{isComposing:true},{defaultPrevented:true},{repeat:true},{target:{closest:()=>true}}]) key('f',extra);
 win.hidden=false;key('f');win.hidden=true;
 win.style.display='none';key('f');win.style.display='block';
 MP.open=false;key('f');MP.open=true;
 win.classList.contains=()=>true;key('f');
 assert.deepEqual(calls,['fullscreen','fullscreen']);
});
