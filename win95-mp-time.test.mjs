import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
  const video={duration:125,currentTime:65}, label={textContent:''};
  const ctx={MP:{mode:'video',swap:null},mpVid:()=>video,qs:()=>label};
  vm.createContext(ctx);
  vm.runInContext(html.slice(html.indexOf('function mpTimeText(t){'),html.indexOf('function mpThumb(){'))+html.slice(html.indexOf('function mpSeekDuration(){'),html.indexOf('function mpSeekAria(){')),ctx);
  return {ctx,video,label};
}
test('contador refleja transcurrido, duración, pausa y búsqueda',()=>{
  const {ctx,video,label}=setup(); ctx.mpUpdateTime(); assert.equal(label.textContent,'01:05 / 02:05');
  ctx.MP.paused=true; ctx.mpUpdateTime(); assert.equal(label.textContent,'01:05 / 02:05');
  video.currentTime=120; ctx.mpUpdateTime(); assert.equal(label.textContent,'02:00 / 02:05');
  video.currentTime=200; ctx.mpUpdateTime(); assert.equal(label.textContent,'02:05 / 02:05');
});
test('directo, imágenes, transición y duración desconocida no inventan tiempos',()=>{
  const {ctx,video,label}=setup();
  for(const mode of ['iframe','image']){ctx.MP.mode=mode;ctx.mpUpdateTime();assert.equal(label.textContent,'--:-- / --:--');}
  ctx.MP.mode='video';
  for(const d of [0,NaN,Infinity]){video.duration=d;ctx.mpUpdateTime();assert.equal(label.textContent,'--:-- / --:--');}
  video.duration=60;ctx.MP.swap={};ctx.mpUpdateTime();assert.equal(label.textContent,'--:-- / --:--');
});
test('formato en límites de minuto y hora y valores inválidos',()=>{
  const {ctx}=setup();
  for(const [n,s] of [[0,'00:00'],[59.9,'00:59'],[60,'01:00'],[3599,'59:59'],[3600,'1:00:00'],[3661,'1:01:01'],[-1,'--:--'],[Infinity,'--:--']]) assert.equal(ctx.mpTimeText(n),s);
});
