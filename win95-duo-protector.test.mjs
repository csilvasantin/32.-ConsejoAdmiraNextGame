import {test} from 'node:test';
import assert from 'node:assert/strict';
import {esTapaDuo, urlTvDuo, leerSs, finTvDuo, DUO_TV} from './win95-pantalla-lib.mjs';
import {estadoDuo} from './functions/api/win95/monitores.js';
import {readFileSync} from 'node:fs';
test('la tapa del Duo usa su protector si no hay preferencias, respeta la selección del usuario',()=>{
  const storage = {getItem:()=>null};
  assert.ok(esTapaDuo({messageHandlers:{duoTapa:{postMessage(){}}}}));
  assert.ok(!esTapaDuo(undefined));assert.ok(!esTapaDuo({messageHandlers:{}}));
  assert.equal(leerSs(storage).id,'hashtag');assert.equal(leerSs(storage).hashtag,'admiraDirector');
  assert.deepEqual(leerSs(storage,true),{id:'admiratv',waitMin:1,activo:true});
  assert.equal(leerSs({getItem:()=>'{"id":"none"}'},true).activo,false);
  assert.equal(leerSs({getItem:()=>'{"id":"admiratv","waitMin":3}'},true).waitMin,3);
});
test('el player usa el área de la tapa y #iphoneDuo. Sin cámara ni capturas',()=>{
  const u=new URL(urlTvDuo());
  assert.equal(u.origin,'https://admira.tv');
  for(const [k,v] of Object.entries({screen:'virtual-win95-iphone-duo',tag:'iphoneduo',fit:'contain',cam:'0',shot:'0',muted:'1'}))assert.equal(u.searchParams.get(k),v);
  const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
  assert.ok(html.includes("if(ssDuo()){ fr.style.width='100%'; fr.style.height='100%'; return; }"));
  assert.ok(html.includes("if(SS.tv && ssDuo()) window.Win95Pantalla.finTvDuo()"));
});
test('el cierre avisa del fin del protector solo para su pantalla',async t=>{
  const f=t.mock.method(globalThis,'fetch',async()=>new Response());
  await finTvDuo();
  const [url,opt]=f.mock.calls[0].arguments;
  assert.equal(url,'https://api.admira.store/signage/now');
  assert.equal(JSON.parse(opt.body).screen,DUO_TV);
  assert.equal(JSON.parse(opt.body).standby,true);
});
test('XpaceOS requiere dos señales recientes, sin reutilizar piezas antiguas o de otro equipo',()=>{
  const d={now:200000,state:{from:'duo',kind:'state',at:197000,state:{on:true,source:'win95'}}};
  const p={ok:true,screen:DUO_TV,lastSeen:198000,item:{id:'stock-1797366295904-yrmie8',title:'Apple-1',type:'video',ts:198000,startedAt:170000}};
  assert.equal(estadoDuo(d,p).pieza.segundos,30);
  for(const change of [{screen:'iphone14'},{standby:true},{lastSeen:10000},{item:null}])assert.equal(estadoDuo(d,{...p,...change}).pieza,undefined);
  assert.equal(estadoDuo({...d,now:249000},p).pieza,undefined);
});

test('desplegar abre una sola vez la TV del Duo sin reiniciar la pieza ni alterar otras preferencias',()=>{
  const html=readFileSync(new URL('./windows95/index.html',import.meta.url),'utf8');
  const pos=html.indexOf('var desplegado=window.__admiraDuoDesplegado');
  const src=html.slice(html.lastIndexOf('setInterval(function(){',pos)+'setInterval(function(){'.length, html.indexOf('},1000);',pos));
  const tick=Function('window','MODE','SS','ssDuo','ssKind','now','lastInput','ssStart',src);
  for (const [duo,id,on,want] of [[true,'admiratv',false,1],[true,'admiratv',true,0],[false,'admiratv',false,0],[true,'none',false,0],[true,'admira',false,0]]) {
    const w={__admiraDuoDesplegado:true,Win95Pantalla:{leerSs:()=>({activo:id!=='none',id}),esperaMs:()=>60000}};
    let starts=0;
    for(const active of [on,false]) tick(w,'interactive',{on:active},()=>duo,()=>id,()=>400,0,()=>starts++);
    assert.equal(starts,want);
  }
});
