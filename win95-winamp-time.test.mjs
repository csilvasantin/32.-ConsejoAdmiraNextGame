import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
  const classes=new Set(), updates=[];
  const context={CONFIG:{tracks:[{src:'/one.mp3',duration:0},{src:'/two.mp3',duration:0}]},PL:{cur:0,state:'play'},A:{el:{duration:278,currentTime:51},trackSrc:'/one.mp3'},MARQ:{dirty:false},SEQ:{step:0,spb:1},
    SEEK:{drag:false,set(v){updates.push(v)}},qs:()=>({classList:{toggle(k,v){v?classes.add(k):classes.delete(k)}}}),fmt:s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`,renderPlaylist(){},isFinite,Math,Number,setTimeout,clearTimeout};
  vm.createContext(context);
  vm.runInContext(html.slice(html.indexOf('var AMP_DURATIONS='),html.indexOf('function stopSound(){')),context);
  return {context,classes,updates};
}
test('metadata updates all matching tracks and invalidates the scrolling title; survives catalogue replacement',()=>{
  const {context:c}=setup();c.ampRememberDuration(c.CONFIG.tracks[0],278.3);
  assert.equal(c.CONFIG.tracks[0].duration,278.3);assert.equal(c.MARQ.dirty,true);
  c.CONFIG.tracks[0]={src:'/one.mp3',duration:0};c.A.trackSrc='/two.mp3';
  assert.equal(c.trackTime(0),'4:38');assert.equal(c.trackTime(1),'--:--');
  c.ampRememberDuration(c.CONFIG.tracks[1],182);assert.equal(c.trackTime(1),'3:02');
});
test('paused seek stays visible at current position; stop hides it; dragging is preserved',()=>{
  const {context:c,classes,updates}=setup();c.ampUpdateSeek();
  assert(classes.has('on'));assert.equal(updates.at(-1),51/278);
  c.PL.state='pause';c.ampUpdateSeek();assert(classes.has('on'));assert.equal(updates.at(-1),51/278);
  c.SEEK.drag=true;c.A.el.currentTime=90;c.ampUpdateSeek();assert.equal(updates.length,2);
  c.SEEK.drag=false;c.PL.state='stop';c.ampUpdateSeek();assert(!classes.has('on'));
});
test('metadata probes are bounded, deduplicated and associate results with their source after reordering',()=>{
  const {context:c}=setup(), audios=[];
  c.A.el.duration=NaN;
  c.CONFIG.tracks.push({src:'/three.mp3',duration:0});
  c.Audio=function(){this.events={};this.duration=NaN;this.addEventListener=(n,f)=>this.events[n]=f;this.removeEventListener=()=>{};this.removeAttribute=()=>{};this.load=()=>{};audios.push(this)};
  c.shouldProxyAudio=()=>false;c.proxyAudioUrl=x=>x;
  c.ampProbeDurations();c.ampProbeDurations();assert.equal(audios.length,2);
  c.CONFIG.tracks.reverse();audios[0].duration=278;audios[0].events.loadedmetadata();assert.equal(audios.length,3);
  assert.equal(c.CONFIG.tracks.find(t=>t.src==='/one.mp3').duration,278);
  audios[1].duration=182;audios[1].events.loadedmetadata();audios[2].events.error();
  assert.equal(c.AMP_DURATION_ACTIVE,0);assert.equal(c.trackTime(0),'--:--');
});
