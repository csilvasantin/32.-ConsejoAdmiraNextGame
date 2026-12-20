import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const between=(a,b)=>{const i=html.indexOf(a);assert.ok(i>=0,a);const j=html.indexOf(b,i);assert.ok(j>i,b);return html.slice(i,j);};

test('temporizadores y botón comparten consulta y no dejan respuestas antiguas repintar el censo',async()=>{
  let probes=0,release;
  const c=vm.createContext({refreshControl:()=>{probes++;return new Promise(resolve=>{release=resolve;});}});
  vm.runInContext('let REFRESH_IN_FLIGHT=null;'+between('function refresh(){','// NO se captura al inicio'),c);
  const first=c.refresh(),timer=c.refresh(),button=c.refresh();
  assert.equal(first,timer);assert.equal(first,button);assert.equal(probes,1);
  release('censo actual');
  assert.equal(await first,'censo actual');
  const next=c.refresh();assert.equal(probes,2);
  release('censo siguiente');await next;
});

test('un error libera la consulta y el reintento de sesión no se espera a sí mismo',async()=>{
  let probes=0;
  const c=vm.createContext({refreshControl:async()=>{if(++probes===1)throw new Error('timeout');return 'recuperado';}});
  vm.runInContext('let REFRESH_IN_FLIGHT=null;'+between('function refresh(){','// NO se captura al inicio'),c);
  await assert.rejects(c.refresh(),/timeout/);
  assert.equal(await c.refresh(),'recuperado');
  assert.match(html,/if\(await ensureSession\(\)\) return refreshControl\(\)/);
});

test('si falla el censo se conservan el latido de Studio y el motivo real del modo degradado',async()=>{
  const pill={},banners=[],rendered=[];
  const c=vm.createContext({
    FLEET_MACHINES:[{id:'studio',online:false,degraded:true},{id:'sin-senal',online:false,degraded:true}],
    PREV_ONLINE:{},MACHINES:[],_baselineDone:false,
    loadPersonas:async()=>{},loadFleet:async()=>{},loadFleetMachines:async()=>{},loadEquiposEstado:async()=>{},
    depurarEquipos:v=>v,agentOnline:m=>m.id==='studio',presenceOnline:()=>false,fleetOnline:()=>false,onlineConGracia:()=>false,
    marcarSenal:(m,via)=>{m.online=true;m[via]=true;},
    $:()=>pill,showControlRouteBanner:kind=>banners.push(kind),renderCards:ms=>rendered.push(ms),
    fillSelect:()=>{},updateCapHealth:()=>{},deepLinkRc:()=>{},
  });
  vm.runInContext(between('async function degradedRefresh(', '// Claves de una máquina'),c);
  await c.degradedRefresh('census');
  assert.equal(c.MACHINES[0].online,true);
  assert.equal(c.MACHINES[0].degradedKind,'census');
  assert.equal(c.MACHINES[1].online,false);
  assert.match(pill.textContent,/1\/2 con señal reciente/);
  assert.deepEqual(banners,['census']);
  assert.equal(rendered.length,1);
});

test('sin censo no se atribuyen SSH o claves incorrectas a equipos con estado desconocido',()=>{
  const c=vm.createContext({dsPf:()=>({reachable:false,deployment:{state:'offline'}}),dsEsc:String});
  vm.runInContext(between('function dsDeployState(', 'function dsPreflightHtml('),c);
  const alive={id:'studio',online:true,degraded:true,degradedKind:'census'};
  assert.equal(c.dsIsDown(alive),false,'un preflight antiguo no vence al latido actual');
  const unknown=Array.from({length:3},(_,id)=>({id,name:'Equipo '+id,online:false,degraded:true,degradedKind:'census'}));
  const band=c.dsBands(unknown);
  assert.match(band,/dsband unknown/);
  assert.match(band,/estado del control sin comprobar/);
  assert.doesNotMatch(band,/Tailscale|clave|OFFLINE|apagados/);
});
