import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const context={window:{}};vm.createContext(context);
vm.runInContext(readFileSync(new URL('./windows95/teamadmirer-model.js',import.meta.url),'utf8'),context);
const model=context.window.TeamAdmirerModel;
const w={noProject:'Sin proyecto',noPlaylistGroup:'Sin playlist',noTags:'Sin tags',noLocation:'Sin ubicación',signage:'Cartelería digital',playing:'Reproduciendo',unknown:'Sin señal'};
const plain=value=>JSON.parse(JSON.stringify(value));
const fixtures=Array.from({length:182},(_,i)=>({id:'device:'+i,name:'Equipo '+i,category:i%2?'signage':'fleet',state:i%3?'playing':'unknown',alerts:[],project:i<100?'Proyecto A':'',circuit:i>=100&&i<170?'Circuito B':'',playlist:i%2?'Playlist Día':'',tags:i<170?['#AdmiraMediaPlayer',i%2?'#Árbol':'#tree']:[],location:i<100?{id:'one',name:'Sede A',city:'Barcelona',country:'España',lat:41.38,lng:2.16}:{id:'',name:'',city:'',country:'',lat:null,lng:null}}));
test('182 devices are grouped by real project/circuit and missing metadata without losing devices',()=>{
  const groups=model.groups(fixtures,'project',w,'es');
  assert.deepEqual(plain(groups.map(g=>[g.value,g.devices.length])),[['Circuito B',70],['Proyecto A',100],['',12]]);
  assert.equal(groups.at(-1).label,'Sin proyecto');
  assert.equal(groups.reduce((sum,g)=>sum+g.devices.length,0),182);
});
test('multi-tag groups retain exact labels, deduplicate tags per device and keep global counts unique',()=>{
  const devices=[{...fixtures[0],tags:['#AdmiraMediaPlayer','#AdmiraMediaPlayer','#admiramediaplayer']},fixtures.at(-1)];
  const groups=model.groups(devices,'tags',w,'es');
  assert.equal(groups.length,3); assert.ok(groups.some(g=>g.label==='#AdmiraMediaPlayer'));
  assert.equal(groups.find(g=>g.value==='#AdmiraMediaPlayer').devices.length,1);
  assert.equal(model.filter(devices,{tags:JSON.stringify('#AdmiraMediaPlayer')},'',null,w).length,1);
  assert.equal(model.counts(devices).total,2);
});
test('all six filters compose with instant accent-insensitive search and a geographic selection',()=>{
  const filters={project:JSON.stringify('Proyecto A'),playlist:JSON.stringify('Playlist Día'),tags:JSON.stringify('#Árbol'),category:JSON.stringify('signage'),status:JSON.stringify('playing'),location:JSON.stringify(model.values(fixtures[1],'location')[0])};
  const result=model.filter(fixtures,filters,'equipo 1',{deviceIds:fixtures.slice(0,20).map(d=>d.id)},w);
  assert.deepEqual(plain(result.map(d=>d.id)),['device:1','device:11','device:13','device:17','device:19']);
  assert.equal(model.filter(fixtures,{tags:JSON.stringify('#Árbol')},'arbol',null,w).length,85);
  assert.equal(model.filter(fixtures,{project:JSON.stringify('Proyecto A'),playlist:JSON.stringify('impossible')},'',null,w).length,0);
});
test('a missing-value filter differs from All and cannot collide with an actual named tag',()=>{
  assert.equal(model.filter(fixtures,{tags:JSON.stringify('')},'',null,w).length,12);
  assert.equal(model.filter(fixtures,{tags:''},'',null,w).length,182);
  assert.equal(model.filter(fixtures,{project:JSON.stringify('')},'',null,w).length,12);
});
test('state grouping preserves stopped, offline and unconfirmed distinctions and measured playback',()=>{
  const devices=['playing','paused','standby','stalled','offline','unknown','online'].map(state=>({state,alerts:[]}));
  assert.deepEqual(plain(devices.map(d=>model.status(d))),['playing','stopped','stopped','alert','offline','unknown','online']);
  assert.deepEqual(plain(model.counts(devices)),{total:7,active:5,playing:1,alerts:3});
});
test('geographic keys reject missing coordinates, preserve genuine zero and reconcile moving devices by location',()=>{
  assert.equal(model.geoKey({location:{lat:null,lng:null}}),'');
  assert.equal(model.geoKey({location:{lat:0,lng:0}}),'geo:0.00000,0.00000');
  assert.equal(model.geoKey({location:{lat:91,lng:2}}),'');
  const key=model.geoKey(fixtures[0]);
  const moved=[{...fixtures[0],location:{lat:0,lng:0}},{...fixtures[101],location:fixtures[0].location}];
  assert.deepEqual(moved.filter(d=>model.geoKey(d)===key).map(d=>d.id),['device:101']);
});
