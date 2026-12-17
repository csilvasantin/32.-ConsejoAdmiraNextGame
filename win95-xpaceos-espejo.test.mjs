import { test } from "node:test";
import assert from "node:assert/strict";
import { montarEspejo, capturarEscritorio, ventanasVisibles } from "./win95-xpaceos-espejo.mjs";

// DOM reducido a las capas autorizadas. Cualquier otro selector detecta
// enseguida si la captura intenta recorrer una aplicación o la propia ventana.
function maqueta() {
  const doc={
    defaultView:{
      getComputedStyle:()=>({backgroundColor:"#008080"}),
      XMLSerializer:class { serializeToString(n){return n.resumen()} }
    },
    createElement(tag){
      return {
        tag,style:{},classList:{add(){}},children:[],textContent:"",attributes:[],isConnected:true,
        append(...hijos){this.children.push(...hijos)},
        resumen(){return this.textContent+this.children.map(n=>n.resumen()).join("")},
        querySelectorAll(){return []},
        cloneNode(){return {...this,style:{}}},
        getBoundingClientRect:()=>({top:452,bottom:480})
      };
    }
  };
  const icono=Object.assign(doc.createElement("div"),{textContent:"Mi PC",offsetWidth:72,offsetLeft:4,offsetTop:2});
  const barra=Object.assign(doc.createElement("div"),{offsetHeight:28,textContent:"Inicio · XpaceOS · 20:30"});
  const mesa={clientHeight:452,querySelector(q){assert.equal(q,"#wall");return null},
    querySelectorAll(q){assert.equal(q,":scope > .icon");return [icono]}};
  const escena={clientWidth:640,clientHeight:480,ownerDocument:doc,getBoundingClientRect:()=>({bottom:480}),
    querySelector(q){
      if(q==="#desk")return mesa;
      if(q==="#taskbar")return barra;
      assert.ok(["#wall","#wall img","#tasks .on","#start svg"].includes(q));
      return null;
    },
    querySelectorAll(q){assert.equal(q,"#desk > .icon");return [icono]}};
  const host=Object.assign(doc.createElement("div"),{closest:()=>escena,ownerDocument:doc});
  return {host,escena,barra,icono,doc};
}

test("La captura solo incluye el escritorio de Win95 y la barra reales",()=>{
  const {escena,icono}=maqueta();
  assert.match(capturarEscritorio(escena),/viewBox="0 0 640 480".*Mi PCInicio · XpaceOS · 20:30/s);
  icono.hidden=true;
  assert.doesNotMatch(capturarEscritorio(escena),/Mi PC/);
  escena.clientWidth=0;
  assert.equal(capturarEscritorio(escena),"");
});

test("El espejo se renueva con el reloj, se detiene al ocultarlo y no se monta fuera de Win95",()=>{
  const {host,barra,doc}=maqueta();
  const refrescar=montarEspejo(host,1);
  refrescar();
  const [img,titulo]=host.children[0].children;
  assert.match(img.src,/^data:image\/svg\+xml/);
  assert.match(img.alt,/Win95/);
  assert.equal(titulo.textContent,"1 · Win95");
  const antes=img.src;
  doc.hidden=true;
  barra.textContent="Inicio · 20:31";
  refrescar();
  assert.equal(img.src,antes);
  doc.hidden=false;
  refrescar();
  assert.match(decodeURIComponent(img.src),/20:31/);
  assert.equal(montarEspejo({closest:()=>null},1),undefined);
});

test("Las ventanas siguen el orden de Win95 y desaparecen al minimizar o cerrar. XpaceOS nunca se refleja",()=>{
  const {escena,doc}=maqueta();
  const ventana=(id,zIndex)=>({id,style:{zIndex},offsetWidth:300,offsetHeight:200,
    matches:q=>q===".win,.skin",hidden:false});
  const app=ventana("amp",17), nueva=ventana("calc",20), panel=ventana("xpw",25);
  const fondo=escena.querySelector("#desk");
  fondo.children=[panel,app];
  escena.children=[nueva];
  doc.defaultView.getComputedStyle=n=>({visibility:n.id==="cerrada"?"hidden":"visible"});
  assert.deepEqual(ventanasVisibles(escena),[app,nueva]);
  app.style.zIndex=24;
  assert.deepEqual(ventanasVisibles(escena),[nueva,app]);
  app.offsetWidth=0;
  assert.deepEqual(ventanasVisibles(escena),[nueva]);
  nueva.id="cerrada";
  assert.deepEqual(ventanasVisibles(escena),[]);
  escena.children=[];
  assert.deepEqual(ventanasVisibles(escena),[]);
});
