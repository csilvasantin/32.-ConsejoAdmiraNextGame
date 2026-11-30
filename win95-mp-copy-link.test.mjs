import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(clipboard){
  let src='https://api.admira.store/public/clip.mp4?piece=42';
  const status=[], copied=[];
  const c={MP:{mode:'video',localPlaying:false,swap:null},location:{origin:'https://www.admira.live',href:'https://www.admira.live/windows95/'},URL,
    mpVid:()=>({getAttribute:()=>src}),mpStatus:s=>status.push(s),navigator:{clipboard:clipboard??{writeText:url=>{copied.push(url);return Promise.resolve();}}}};
  vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('function mpSafeUrl('),html.indexOf('function mpUrl(')),c);
  vm.runInContext(html.slice(html.indexOf('function mpPieceLink('),html.indexOf('function closeMpMenu(')),c);
  return {c,status,copied,setSrc:value=>src=value};
}
test('copies the active public video source with query parameters intact',async()=>{
  const {c,status,copied}=setup(); c.mpCopyPieceLink(); await Promise.resolve();
  assert.deepEqual(copied,['https://api.admira.store/public/clip.mp4?piece=42']); assert.deepEqual(status,['Enlace de la pieza copiado']);
});
test('does not share local, changing, empty, image or embedded-channel sources',()=>{
  for(const patch of [{localPlaying:true},{swap:{}},{mode:'none'},{mode:'image'},{mode:'iframe'}]){
    const {c,copied,status}=setup();Object.assign(c.MP,patch); assert.equal(c.mpPieceLink(),'');c.mpCopyPieceLink();assert.deepEqual(copied,[]);assert.match(status[0],/no tiene un enlace público/);
  }
});
test('rejects blob, insecure, executable and foreign URLs',()=>{
  for(const src of ['','blob:https://www.admira.live/example','http://api.admira.store/x','javascript:alert(1)','https://api.admira.store.evil.test/x','https://example.com/x']){
    const {c,setSrc}=setup();setSrc(src);assert.equal(c.mpPieceLink(),'');
  }
});
test('confirms success only after the clipboard write completes',async()=>{
  let resolve; const {c,status}=setup({writeText:()=>new Promise(r=>resolve=r)}); c.mpCopyPieceLink();assert.deepEqual(status,[]);resolve();await Promise.resolve();assert.deepEqual(status,['Enlace de la pieza copiado']);
});
test('denied, missing or throwing clipboard gives an honest recovery message',async()=>{
  for(const clipboard of [{writeText:()=>Promise.reject(new Error('denied'))},{},{writeText:()=>{throw new Error('denied');}}]){
    const {c,status}=setup(clipboard);c.mpCopyPieceLink();await Promise.resolve();assert.equal(status.length,1);assert.match(status[0],/No se pudo copiar.*Propiedades/);
  }
});
