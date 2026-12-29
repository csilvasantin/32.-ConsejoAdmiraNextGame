import test from "node:test";
import assert from "node:assert/strict";
import * as D from "./win95-xpaceos-lib.mjs";
import { anchos,leerMedidas } from "./win95-xpaceos-medidas.mjs";
import { columnas } from "./win95-xpaceos-hoja.mjs";

function plano(){
  let d=D.disposicionInicial("navegador",{ancho:1400,alto:900});
  for(const [id,ancho,alto] of [["eink-sy11-ab",480,800],["taza",32,16],[D.IPHONE14,430,932]]){
    d=D.anadirGemelo(d,{id,nombre:id,tipo:"pantalla",resolucion:{ancho,alto}});
  }
  return {...d,automatico:true};
}
const ids=d=>D.ordenPlano(d.elementos).map(e=>e.id);
const nav=D.ID_NAVEGADOR_EL,tinta="g-eink-sy11-ab",taza="g-taza";
function verificarFila(d){
  const p=D.ordenPlano(d.elementos);
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i];
    assert.equal(a.x+D.huella(a).w,b.x);
    assert.equal(a.y+D.huella(a).h,b.y+D.huella(b).h);
  }
}
test("soltar tinta al principio desplaza los demás y conserva el principal",()=>{
  const d=plano(), inicial=ids(d);
  const resultado=D.insertar(d,tinta,D.ranura(d.elementos,tinta,120));
  assert.deepEqual(ids(resultado),[tinta,nav,taza,"g-"+D.IPHONE14]);
  assert.deepEqual(ids(d),inicial);
  assert.equal(D.numerar(resultado.elementos,true)[tinta],1);
  assert.equal(resultado.elementos.find(e=>e.principal).id,nav);
  assert.equal(D.numerar(resultado.elementos,false)[nav],1);
  verificarFila(resultado);
});
test("cada pantalla admite todas las posiciones con su propia identidad y sin huecos",()=>{
  const d=plano();
  for(const id of ids(d)){
    const otras=ids(d).filter(x=>x!==id);
    for(let i=0;i<d.elementos.length;i++){
      const resultado=D.insertar(d,id,i);
      assert.equal(ids(resultado)[i],id);
      assert.deepEqual(ids(resultado).filter(x=>x!==id),otras);
      assert.deepEqual(resultado.elementos.map(e=>e.gemelo),d.elementos.map(e=>e.gemelo));
      verificarFila(resultado);
    }
  }
  assert.equal(D.insertar(d,"ajeno",1),d);
});
test("reajustar tras girar, cerrar o cambiar el tamaño del escritorio conserva el orden",()=>{
  const d=D.insertar(plano(),tinta,0);
  const girado=D.compactar(D.girar(d,taza));
  const ancho=D.compactar(D.conNavegadorVivo(girado,{ancho:2519,alto:1325}));
  assert.deepEqual(ids(ancho),ids(d));
  verificarFila(girado);verificarFila(ancho);
  verificarFila(D.quitar(ancho,taza));
});
test("el modo se guarda por Xpace y al desactivarlo vuelve a admitir una colocación libre",()=>{
  const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
  const d=D.insertar(plano(),tinta,0);
  assert.ok(D.guardarDisposicion(storage,d));
  const r=D.leerDisposicion(storage,"navegador");
  assert.ok(r.automatico);
  assert.equal(D.leerDisposicion(storage,"otro"),null);
  assert.deepEqual(ids(r),ids(d));
  const libre=D.mover({...d,automatico:false},taza,3050,-700,0);
  assert.ok(libre.ok);
  assert.ok(D.guardarDisposicion(storage,libre));
  const guardado=D.leerDisposicion(storage,"navegador");
  assert.ok(!guardado.automatico);
  assert.equal(guardado.elementos.find(e=>e.id===taza).y,-700);
  assert.deepEqual(libre.elementos.filter(e=>e.id!==taza),d.elementos.filter(e=>e.id!==taza));
});
test("cada columna conserva su ancho al cambiar el espacio disponible",()=>{
  const an=anchos(columnas,{nombre:255},2100);
  assert.equal(an[1],255);
  assert.equal(an.reduce((a,b)=>a+b,0),2100);
  assert.equal(an.length,columnas.length+1);
  assert.equal(an.at(-1),27);
  const fijas={nombre:255,titulo:310};
  for(const w of [420,1024,1920,2300]){
    const r=anchos(columnas,fijas,w);
    assert.equal(r[1],255);assert.equal(r.at(-2),310);
  }
  assert.equal(anchos(columnas,fijas,2300).reduce((a,b)=>a+b,0),2300);
});
test("las columnas se adaptan al ancho disponible y solo ocultan secundarias cuando no cabe el mínimo",()=>{
  const suma=a=>a.reduce((x,y)=>x+y,0);
  for(const w of [1000,1024,1366,1920,2560]){
    const r=anchos(columnas,{},w);
    assert.equal(suma(r),w);
    assert.ok(r.every(n=>n>0),"todas visibles a "+w);
  }
  const estrecha=anchos(columnas,{},760);
  assert.equal(suma(estrecha),760);
  const de=k=>estrecha[columnas.findIndex(([c])=>c===k)];
  for(const k of ["numero","nombre","estado","modoContenido","titulo"])assert.ok(de(k)>0,k);
  assert.equal(de("envio"),0);
});
test("las medidas guardadas descartan claves extrañas y acotan los tamaños inválidos",()=>{
  const leer=x=>leerMedidas({getItem:()=>x},"clave");
  assert.deepEqual(leer("["),{anchos:{}});
  assert.deepEqual(leer(JSON.stringify({alto:-3,anchos:{estado:9,otra:100,numero:2,total:"90",nombre:9999}})),
    {alto:82,anchos:{estado:44,numero:65,nombre:1200}});
  assert.deepEqual(leerMedidas({getItem(){throw Error("bloqueado");}},"clave"),{anchos:{}});
});
test("con el contenido medido cada columna recibe lo que necesita y a 1024 ceden las secundarias",()=>{
  const suma=a=>a.reduce((x,y)=>x+y,0);
  const ideal={nombre:170,estado:180,modoContenido:150,playlist:150,total:60,descargados:110,hora:130,envio:110,res:100,orientacion:100,tipo:150,principal:80,titulo:200};
  const de=(r,k)=>r[columnas.findIndex(([c])=>c===k)];
  const ancha=anchos(columnas,{},1898,ideal);
  assert.equal(suma(ancha),1898);
  for(const k in ideal)assert.ok(de(ancha,k)>=ideal[k],k);
  for(const w of [600,760,1002,1366])assert.equal(suma(anchos(columnas,{},w,ideal)),w);
  const media=anchos(columnas,{},1002,ideal);
  assert.equal(de(media,"envio"),0);
  assert.ok(de(media,"nombre")>=160);
  assert.equal(de(anchos(columnas,{nombre:255},1002,ideal),"nombre"),255);
});
