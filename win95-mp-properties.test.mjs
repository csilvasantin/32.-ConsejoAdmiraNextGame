import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
  const video={readyState:1,duration:125.9,videoWidth:1920,videoHeight:1080,getAttribute:()=>'/clip.mp4'};
  const image={complete:true,naturalWidth:640,naturalHeight:480};
  const c={MP:{mode:'video',list:[{titulo:'Pieza',url:'https://admira.studio/clip.mp4?key=x',duracion:9,tipo:'video'}],piece:0},mpVid:()=>video,qs:()=>image,pad2:n=>String(n).padStart(2,'0'),URL,location:{href:'https://www.admira.live/windows95/'}};
  vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('function mpSafeUrl(u){'),html.indexOf('function mpUrl(tag){')),c);
  vm.runInContext(html.slice(html.indexOf('function mpPieceLink(){'),html.indexOf('function mpCopyPieceLink(){')),c);
  vm.runInContext(html.slice(html.indexOf('function mpPropertiesText(){'),html.indexOf('function mpProperties(){')),c);
  return {c,video,image,text:()=>c.mpPropertiesText()};
}
test('reads intrinsic video metadata before catalogue duration; extension is labelled, no query leaked',()=>{
  const {text}=setup();assert.match(text(),/Duración: 2:05/);assert.match(text(),/1920 × 1080 px/);assert.match(text(),/MP4 \(extensión\)/);assert.doesNotMatch(text(),/key=x/);
});
test('pending swap reads the new source, never the outgoing video metadata',()=>{
  const {c,text}=setup();c.MP.swap={next:{readyState:0,getAttribute:()=>'/new.webm'}};c.MP.list[0]={titulo:'Nueva',url:'https://admira.studio/new.webm'};
  assert.match(text(),/Duración: No disponible/);assert.match(text(),/Resolución: No disponible/);assert.doesNotMatch(text(),/1920|2:05/);
  c.MP.mode='image';assert.doesNotMatch(text(),/imagen fija|640 × 480/);
});
test('local blob uses file MIME and supports audio with no visual resolution',()=>{
  const {c,video,text}=setup();c.MP.localPlaying=true;c.MP.local={titulo:'voz.wav',url:'blob:x',tipo:'audio',mime:'audio/wav'};video.videoWidth=video.videoHeight=0;
  assert.match(text(),/audio\/wav/);assert.match(text(),/No aplica \(audio\)/);
});
test('images use natural dimensions and have no playback duration',()=>{
  const {c,text}=setup();c.MP.mode='image';c.MP.localPlaying=true;c.MP.local={titulo:'foto.png',url:'blob:x',tipo:'imagen',mime:'image/png'};
  assert.match(text(),/No aplica \(imagen fija\)/);assert.match(text(),/640 × 480 px/);
});
test('empty and embedded players do not claim playlist or stale video metadata',()=>{
  const {c,text}=setup();c.MP.mode='none';assert.match(text(),/No hay ninguna pieza abierta/);
  c.MP.mode='iframe';assert.match(text(),/Duración: No disponible/);assert.match(text(),/Formato: No disponible/);assert.match(text(),/Resolución: No disponible/);
});
test('finite hour duration, live duration and missing metadata are distinguished',()=>{
  const {c,video,text}=setup();video.duration=3661;assert.match(text(),/1:01:01/);
  video.duration=Infinity;assert.match(text(),/En directo \(sin duración fija\)/);
  video.duration=NaN;video.videoWidth=0;video.videoHeight=0;c.MP.list[0].duracion=0;assert.match(text(),/Duración: No disponible/);
});
test('#8028: Properties exposes the same public source as Copy link, without catalogue query',()=>{
  const {video,text}=setup();
  video.getAttribute=()=> 'https://admira.studio/public/clip.mp4';
  assert.match(text(),/Enlace público: https:\/\/admira\.studio\/public\/clip\.mp4/);
  assert.doesNotMatch(text(),/key=x/);
});
test('#8028: local files, swaps and channels never expose a source link in Properties',()=>{
  for(const mode of ['local','swap','iframe','image']){
    const {c,video,text}=setup();
    video.getAttribute=()=> 'https://admira.studio/public/clip.mp4';
    if(mode==='local'){ c.MP.localPlaying=true;c.MP.local={titulo:'Local',url:'blob:local'}; }
    else if(mode==='swap') c.MP.swap={next:video};
    else c.MP.mode=mode;
    assert.doesNotMatch(text(),/Enlace público:/,mode);
  }
});
