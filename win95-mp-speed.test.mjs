import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(){
  const videos=[{paused:true,currentTime:17},{paused:false,currentTime:3}];
  const c={MP:{mode:'video',rate:1},mpAllVids:()=>videos};
  vm.createContext(c);vm.runInContext(html.slice(html.indexOf('function mpSetRate('),html.indexOf('function mpApplyVolTo(')),c);
  return {c,videos};
}
test('speed changes both buffers without seeking or resuming paused media',()=>{
  const {c,videos}=setup();c.mpSetRate(1.5);
  assert.equal(c.MP.rate,1.5);
  for(const v of videos){assert.equal(v.playbackRate,1.5);assert.equal(v.defaultPlaybackRate,1.5);}
  assert.equal(videos[0].paused,true);assert.equal(videos[0].currentTime,17);
  c.mpSetRate(1);assert.equal(videos[1].playbackRate,1);
});
test('only supported speeds accepted; images, iframe and empty state disabled',()=>{
  const {c,videos}=setup();for(const rate of [0,-1,Infinity,NaN,'2',9]) c.mpSetRate(rate);
  assert.equal(c.MP.rate,1);
  for(const mode of ['image','iframe','none']){
    c.MP.mode=mode;c.mpSetRate(2);assert.equal(c.MP.rate,1);
    assert.ok(c.mpRateMenu().every(x=>x.disabled));
  }
  assert.equal(videos[0].playbackRate,undefined);
});
test('menu applies each value and marks selected speed; pending video is supported',()=>{
  const {c,videos}=setup();c.MP.mode='image';c.MP.swap={next:videos[1]};
  const menu=c.mpRateMenu();assert.equal(menu.length,6);assert.ok(menu.every(x=>!x.disabled));
  menu[0].fn();assert.equal(c.MP.rate,0.5);assert.match(c.mpRateMenu()[0].l,/^✓ .*0,5×/);
  const next={};c.mpApplyRateTo(next);assert.equal(next.playbackRate,0.5);
});
