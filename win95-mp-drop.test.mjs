import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
 const els=Object.fromEntries(['#mpw','#mpStage'].map(id=>[id,{events:{},classes:new Set(),contains(t){return t===this;},addEventListener(k,fn){this.events[k]=fn;},classList:{}}]));
 for(const el of Object.values(els)){el.classList.add=x=>el.classes.add(x);el.classList.remove=x=>el.classes.delete(x);}
 const opened=[],status=[],win={};
 const c={qs:id=>els[id],window:{addEventListener:(k,f)=>win[k]=f},mpOpenLocalFile:f=>opened.push(f),mpStatus:s=>status.push(s)};
 vm.createContext(c);vm.runInContext(html.slice(html.indexOf('function mpLocalFileKind('),html.indexOf('function mpOpenLocalFile(')),c);c.mpWireFileDrop();
 const event=(files=[],types=['Files'])=>({dataTransfer:{files,types},preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}});
 return {c,els,opened,status,win,event};
}
test('file selection honours media MIME and fallback extensions without accepting text disguised as media',()=>{
 const {c}=setup();
 for(const [name,type,kind] of [['x.png','','imagen'],['x.MP3','application/octet-stream','audio'],['x.MP4','','video'],['x','audio/wav','audio'],['x','image/png','imagen'],['x','video/webm','video'],['x.txt','text/plain',''],['x.png','text/plain',''],['x.exe','','']]) assert.equal(c.mpLocalFileKind({name,type}),kind);
});
test('drop chooses just the first compatible file and prevents browser navigation',()=>{
 const {els,opened,status,event}=setup(),files=[{name:'notes.txt',type:'text/plain'},{name:'photo.png',type:'image/png'},{name:'clip.mp4',type:'video/mp4'}];
 const e=event(files);els['#mpw'].events.drop(e);assert.equal(opened.length,1);assert.equal(opened[0],files[1]);assert.ok(e.prevented&&e.stopped);assert.match(status[0],/primer archivo compatible.*Solo en esta sesión; no se sube al catálogo/);
});
test('unsupported and empty drops preserve the current media; text drags are untouched',()=>{
 const {els,opened,status,event}=setup();const bad=event([{name:'x.pdf',type:'application/pdf'}]);els['#mpStage'].events.drop(bad);assert.ok(bad.prevented);assert.equal(opened.length,0);assert.match(status[0],/no compatible/);
 const empty=event();els['#mpStage'].events.drop(empty);assert.equal(opened.length,0);
 const text=event([],['text/plain']);els['#mpw'].events.dragover(text);assert.equal(text.prevented,undefined);assert.equal(els['#mpw'].classes.size,0);
});
test('window and detached fullscreen stage handle files; highlight clears on leave, drop and cancellation',()=>{
 const {els,win,event}=setup();
 for(const el of Object.values(els)){
  const e=event();el.events.dragover(e);assert.equal(e.dataTransfer.dropEffect,'copy');assert.ok(el.classes.has('mp-file-drop'));
  el.events.dragleave({relatedTarget:null});assert.equal(el.classes.size,0);
  el.events.dragover(event());win.dragend();assert.equal(el.classes.size,0);
  el.events.dragover(event());el.events.drop(event());assert.equal(el.classes.size,0);
 }
});
