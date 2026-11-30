import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
function setup(count=3){
  const state={activeElement:null,clicks:[],hidden:false,eject:false};
  const rows=Array.from({length:count},(_,i)=>({focus(){state.activeElement=this;},scrollIntoView(){},click(){state.clicks.push(i);}}));
  const el={querySelectorAll:()=>rows,querySelector:()=>rows[1]||null};
  const c={document:state,mpListOpen:()=>!state.hidden,qs:s=>s==='#mpList'?el:{focus(){state.eject=true;}},mpHideList:()=>{state.hidden=true;}};
  vm.createContext(c);vm.runInContext(html.slice(html.indexOf('function mpListKey('),html.indexOf('function mpShowList(')),c);
  function key(key,extra={}){const e={key,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...extra};c.mpListKey(e);return e;}
  return {state,rows,key};
}
test('arrows move focus without playback; Home/End and boundaries work',()=>{
  const {state,rows,key}=setup();key('ArrowDown');assert.equal(state.activeElement,rows[2]);
  key('ArrowDown');assert.equal(state.activeElement,rows[2]);key('Home');assert.equal(state.activeElement,rows[0]);
  key('ArrowUp');assert.equal(state.activeElement,rows[0]);key('End');key('ArrowUp');assert.equal(state.activeElement,rows[1]);assert.deepEqual(state.clicks,[]);
});
test('Enter/Space activate focused row; initial activation uses current piece',()=>{
  const {state,key}=setup();key('Enter');key('Home');key(' ');assert.deepEqual(state.clicks,[1,0]);
});
test('Escape closes and returns focus to list button; modifiers and other keys pass through',()=>{
  const {state,key}=setup();assert.equal(key('Tab').prevented,undefined);assert.equal(key('ArrowDown',{ctrlKey:true}).prevented,undefined);
  const e=key('Escape');assert.ok(e.prevented&&e.stopped&&state.hidden&&state.eject);assert.equal(key('Enter').prevented,undefined);
});
test('empty/loading list handles navigation and activation safely',()=>{
  const {state,key}=setup(0);key('ArrowDown');key('Enter');assert.deepEqual(state.clicks,[]);key('Escape');assert.ok(state.eject);
});
