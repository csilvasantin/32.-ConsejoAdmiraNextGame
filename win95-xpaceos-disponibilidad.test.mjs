import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import * as D from "./win95-xpaceos-lib.mjs";
import * as MC from "./win95-xpaceos-modos-contenido.mjs";
import { disponibilidadPantallas, pixelesNegros, svgReparto } from "./win95-xpaceos-disponibilidad.mjs";
import { planoParaAdaptador } from "./win95-xpaceos-adaptador.mjs";
import { columnas, cabecera } from "./win95-xpaceos-hoja.mjs";
import { aplicarLatido, resumenPublico } from "./win95-energia-lib.mjs";

const id = (s) => "planeta-admiranext" + s;
const V1 = id("01-v");
function planeta() {
  return {
    equiposCargados: true,
    equipos: Object.fromEntries([1,2,3,4,5].map(n => ["admiranext0"+n, {estado:"en-linea"}])),
    previos: Object.fromEntries(["01","01V","02","03","04","05","05V"].map(k => [k,{estado:"vivo",vivo:true,imagen:true}])),
  };
}
const v01Off = () => ({ pcs: [{ id: "admiranext01", energia: "encendido", monitores: { principal: { estado: "activa", fuente: "ddc" }, v: { estado: "apagada", fuente: "ddc" } } }] });
const ext = () => ({...D.disposicionPlaneta(), modoContenido:"extendido"});
function almacen(){const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}

test("la columna Modo va justo después de Estado y se puede ordenar", () => {
  const i=columnas.findIndex(([k])=>k==="estado");
  assert.deepEqual(columnas[i+1],["modoContenido","Modo"]);
  assert.match(cabecera("modoContenido",1), /Modo/);
  const d=D.disposicionPlaneta();
  assert.equal(MC.modoFila(d,MC.repartoContenido(d,[]),V1).modoContenido,"Normal");
});

test("V01 apagada con AdmiraNeXT01 en línea: solo se excluye ese monitor y vuelve al encenderse", () => {
  const d=ext(), p=planeta();
  let av=disponibilidadPantallas(d,{planeta:p,energia:v01Off()});
  assert.equal(av[id("01")].activa,true);
  assert.equal(av[V1].activa,false);
  for(const modo of ["extendido","clonado"]){
    const dm={...d,modoContenido:modo};
    const r=MC.repartoContenido(dm,[],av);
    assert.deepEqual(r.objetivo,d.elementos.map(e=>e.id).filter(x=>x!==V1));
    assert.equal(MC.modoFila(dm,r,V1).modoContenido,"— (apagada)");
    assert.equal(svgReparto(dm,r,V1),"");
    const plano=planoParaAdaptador(dm,"Planeta",[],av);
    assert.ok(!plano.objetivoContenido.includes(V1));
    assert.equal(plano.pantallas.find(x=>x.id===V1).region,undefined);
    assert.equal(plano.pantallas.find(x=>x.id===V1).excluidaContenido,true);
  }
  const r=MC.repartoContenido(d,[],av);
  assert.deepEqual(r.regiones,MC.regionesExtendido(d,r.objetivo).regiones);
  assert.deepEqual(r.envolvente,D.cajaTotal(d.elementos.filter(e=>r.objetivo.includes(e.id))));
  assert.equal(MC.modoFila(d,r,id("01")).modoContenido,"Extendido · 1/9");
  const grupo=MC.repartoContenido(d,[id("01"),V1,id("03")],av);
  assert.deepEqual(grupo.objetivo,[id("01"),id("03")]);
  assert.equal(MC.modoFila(d,grupo,id("05")).modoContenido,"Normal");

  av=disponibilidadPantallas(d,{planeta:p});
  const vuelve=MC.repartoContenido(d,[],av);
  assert.ok(vuelve.objetivo.includes(V1));
  assert.ok(vuelve.regiones[V1]);
});

test("la topología y la energía por monitor excluyen solo la pantalla afectada", () => {
  const d=ext(),p=planeta();
  for(const estado of ["apagada","ausente"]){
    const energia={pcs:[{id:"admiranext01",energia:"encendido",monitores:{principal:{estado:"activa",fuente:"ddc"},v:{estado,fuente:"ddc"}}}]};
    const av=disponibilidadPantallas(d,{planeta:p,energia});
    assert.equal(av[V1].activa,false,estado);
    assert.equal(av[id("01")].activa,true,estado);
  }
  const energia={pcs:[{id:"admiranext02",energia:"encendido",monitores:{a:{estado:"activa",fuente:"captura"},b:{estado:"apagada",fuente:"ddc"}}}]};
  const av=disponibilidadPantallas(d,{planeta:p,energia});
  assert.equal(av[id("02-a")].activa,true);
  assert.equal(av[id("02-b")].activa,false);
  delete p.previos["05V"];
  assert.equal(disponibilidadPantallas(d,{planeta:p})[id("05-v")].activa,true);
  const ver=disponibilidadPantallas(d,{planeta:p,energia:{pcs:[{id:"admiranext04",monitorApagado:true,monitorVerificado:true}]}});
  assert.equal(ver[id("04-b")].activa,false);
  const noVer=disponibilidadPantallas(d,{planeta:p,energia:{pcs:[{id:"admiranext04",monitorApagado:true,monitorVerificado:false}]}});
  assert.equal(noVer[id("04-b")].activa,true);
});

test("el marcado manual se guarda por Xpacio y permite volver a la detección automática", () => {
  const s=almacen(),p=planeta();
  let d=MC.marcarPantalla(ext(),id("03"),"apagada");
  d=MC.marcarPantalla(d,V1,"encendida");
  D.guardarDisposicion(s,d);
  D.guardarDisposicion(s,D.disposicionInicial("navegador",{ancho:1000,alto:600}));
  const leido=D.leerDisposicion(s,"planeta");
  assert.equal(leido.elementos.find(e=>e.id===id("03")).pantallaManual,"apagada");
  assert.equal(leido.elementos.find(e=>e.id===V1).pantallaManual,"encendida");
  assert.ok(D.leerDisposicion(s,"navegador").elementos.every(e=>!e.pantallaManual));
  const av=disponibilidadPantallas(leido,{planeta:p,energia:v01Off()});
  let r=MC.repartoContenido(leido,[],av);
  assert.ok(!r.objetivo.includes(id("03")));
  assert.ok(r.objetivo.includes(V1));
  assert.match(MC.modoFila(leido,r,id("03")).modoContenido,/apagada.*manual/i);
  r=MC.repartoContenido(MC.marcarPantalla(leido,V1,null),[],av);
  assert.ok(!r.objetivo.includes(V1));
  const todas=leido.elementos.reduce((a,e)=>MC.marcarPantalla(a,e.id,"apagada"),leido);
  r=MC.repartoContenido(todas,[],av);
  assert.deepEqual(r.objetivo,[]);
  assert.deepEqual(r.regiones,{});
});

test("Extendido dibuja recortes distintos del mismo lienzo y Clonado repite el lienzo", () => {
  const d=ext(),av=disponibilidadPantallas(d,{planeta:planeta()});
  const r=MC.repartoContenido(d,[],av);
  const a=svgReparto(d,r,id("01"),"blob:comun"),b=svgReparto(d,r,id("03"),"blob:comun");
  const caja=s=>s.match(/viewBox="([^"]+)"/)[1];
  assert.notEqual(caja(a),caja(b));
  assert.match(a,/<image href="blob:comun"/);
  assert.match(b,/<image href="blob:comun"/);
  const c={...d,modoContenido:"clonado"},rc=MC.repartoContenido(c,[],av);
  assert.equal(svgReparto(c,rc,id("01"),"blob:comun"),svgReparto(c,rc,id("03"),"blob:comun"));
  assert.equal(pixelesNegros(new Uint8ClampedArray(64*4).map((_,i)=>i%4===3?255:0)),true);
  assert.equal(pixelesNegros(new Uint8ClampedArray(64*4).fill(180)),false);
});

test("el latido de la flota publica y caduca el estado individual de los monitores", () => {
  const t=Date.now();
  const e=aplicarLatido({ordenes:[]}, {tipo:"latido",pcs:{"01":{on:true,monitores:{principal:{estado:"activa",fuente:"ddc"},v:{estado:"apagada",fuente:"ddc"}}}}},t);
  const pub=resumenPublico(e,t).pcs.find(p=>p.id==="admiranext01");
  assert.deepEqual(pub.monitores,{principal:{estado:"activa",fuente:"ddc"},v:{estado:"apagada",fuente:"ddc"}});
  const viejo=resumenPublico(e,t+7*60*1000).pcs.find(p=>p.id==="admiranext01");
  assert.equal(viejo.monitores,undefined);
  const limpio=aplicarLatido(e,{tipo:"latido",pcs:{"01":{on:true}}},t+1000);
  assert.equal(resumenPublico(limpio,t+1000).pcs.find(p=>p.id==="admiranext01").monitores,undefined);

  const ps=readFileSync(new URL("./fleet/windows/admiranext-modo.ps1",import.meta.url),"utf8");
  const despertar=ps.split("function DespertarMonitores {")[1].split(String.fromCharCode(10))[1];
  assert.ok(despertar.includes("$Modo -eq 'monitores'") && despertar.includes("return"));
  assert.match(ps,/WmiMonitorBasicDisplayParams/);
  assert.ok(ps.includes("GetVCPFeatureAndVCPFeatureReply(m.h,0xD6"));

  const py=[
    "import ast,json,re,pathlib",
    "s=pathlib.Path('fleet/panel-encendido/panel.py').read_text()",
    "t=ast.parse(s)",
    "t.body=[n for n in t.body if isinstance(n,ast.FunctionDef) and n.name in ('monitores_desde_captura','combinar_monitores')]",
    "g={'re':re,'NEGRO_FRAC':0.97}",
    "exec(compile(t,'panel','exec'),g)",
    "a=g['monitores_desde_captura']('01',[{'geo':'3440x1440@0,0','oscuro':0.1},{'geo':'1080x1920@3440,0','oscuro':1}])",
    "b=g['monitores_desde_captura']('01',[{'geo':'3440x1440@0,0','oscuro':0.1}])",
    "c=g['combinar_monitores']('01',a,{'ok':True,'monitores':{'principal':{'estado':'apagada','fuente':'ddc'}}})",
    "print(json.dumps([a,b,c]))",
  ].join(String.fromCharCode(10));
  const [a,b,c]=JSON.parse(execFileSync("python3",["-c",py],{cwd:new URL(".",import.meta.url),encoding:"utf8"}));
  assert.equal(a.principal.estado,"activa");
  assert.equal(a.v.estado,"negra");
  assert.equal(b.v.estado,"ausente");
  assert.equal(c.principal.estado,"apagada");
});

test("sin telemetría por monitor ni previos no se excluye ninguna pantalla en línea", () => {
  const d={...D.disposicionPlaneta(),modoContenido:"clonado"};
  const casos=[null,{equiposCargados:false},{equiposCargados:true,equiposError:true,equipos:null},
    {...planeta(),previos:null,previoSinSesion:true},
    {...planeta(),previos:{"01":{estado:"sin_dato",vivo:false},"02":{estado:"fuera_de_linea"},"03":{estado:"sin_player"}},negras:{"04":true}}];
  const energia={pcs:[{id:"admiranext01",energia:"encendido",monitores:{principal:{estado:"desconocido"},v:{estado:"negra",fuente:"captura"}}}]};
  for(const p of casos){
    const r=MC.repartoContenido(d,[],disponibilidadPantallas(d,{planeta:p,energia}));
    assert.equal(r.objetivo.length,10);
    assert.equal(r.excluidas,undefined);
  }
});

test("un player que emite nunca se excluye solo; la marca manual sí, y las marcas antiguas se descartan", () => {
  const d={...D.disposicionPlaneta(),modoContenido:"clonado"};
  const vivo={vivo:true,pausa:false,id:"1797949729708-hsgdu2",titulo:"Elon"};
  const p={...planeta(),emision:{players:{[id("01")]:vivo,[V1]:vivo}}};
  for(const pc of [{energia:"apagado"},{apagadoVerificado:true},{monitorApagado:true,monitorVerificado:true},{monitores:{principal:{estado:"apagada"},v:{estado:"ausente"}}}]){
    const energia={pcs:[{id:"admiranext01",...pc}]};
    for(const estado of ["en-linea","fuera"]){
      p.equipos.admiranext01={estado};
      const r=MC.repartoContenido(d,[id("01")],disponibilidadPantallas(d,{planeta:p,energia}));
      assert.equal(r.excluidas,undefined,JSON.stringify(pc));
    }
  }
  const off={pcs:[{id:"admiranext01",energia:"apagado"}]};
  assert.equal(disponibilidadPantallas(d,{planeta:planeta(),energia:off})[V1].activa,true);
  assert.equal(disponibilidadPantallas(d,{planeta:{equipos:{}},energia:off})[V1].activa,false);
  const m=MC.marcarPantalla(d,V1,"apagada");
  const r=MC.repartoContenido(m,[],disponibilidadPantallas(d,{planeta:p}));
  assert.equal(MC.modoFila(m,r,V1).modoContenido,"Apagada (manual)");
  const s=almacen();
  D.guardarDisposicion(s,{...d,elementos:d.elementos.map(e=>e.id===V1?{...e,pantallaManual:"apagada"}:e)});
  assert.ok(D.leerDisposicion(s,"planeta").elementos.every(e=>!e.pantallaManual));
});
