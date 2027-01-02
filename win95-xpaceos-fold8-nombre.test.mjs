import test from "node:test";
import assert from "node:assert/strict";
import { escenaMuro } from "./win95-xpaceos-proyeccion.mjs";
import { enviarMuro } from "./functions/api/win95/proyeccion-iot.js";
import { projectScreen } from "./functions/_teamadmirer.mjs";
import { estadoFold } from "./functions/api/win95/monitores.js";

const elementos = [
  { id:"navegador-0", x:0, y:0, resolucion:{ancho:1920,alto:1080} },
  { id:"fold5", gemelo:"galaxy-z-fold5", x:1920, y:0, resolucion:{ancho:1812,alto:2176} },
  { id:"fold8", gemelo:"samsung-fold", x:3732, y:0, resolucion:{ancho:2256,alto:2504}, rot:90 },
];
const lista=[{id:"1797000000000-aaaa",ms:10000}];

for (const modo of ["sincro","extendido"]) {
  test(`${modo}: fold-carlos-pruebas recibe la zona del Fold 8 y el Fold 5 sigue separado`, async () => {
    const pared=escenaMuro({modo,fuente:"iot",lista,disp:{elementos}});
    assert.ok(pared);
    assert.deepEqual(pared.zonas["fold-carlos-pruebas"],[3732,0,2504,2256,90]);
    assert.deepEqual(pared.zonas["fold-carlos-pruebas"],pared.zonas["samsung-galaxy-fold-8-mupi"]);

    const publicadas=[];
    const f=async(url,op)=>{publicadas.push(JSON.parse(op.body));return Response.json({ok:true});};
    const env={VOLCADO_WIN95_TOKEN:"token-de-prueba"};
    // Un navegador con código anterior no envía el alias.
    const anteriores={...pared.zonas,"galaxy-z-fold5":[1920,0,1812,2176,0]};
    delete anteriores["fold-carlos-pruebas"];
    assert.equal((await enviarMuro(env,f,{...pared,zonas:anteriores})).status,200);
    assert.equal(publicadas[0].mode,modo==="sincro"?"sync":"extended");
    assert.deepEqual(publicadas[0].zonas["fold-carlos-pruebas"],pared.zonas["samsung-galaxy-fold-8-mupi"]);
    assert.deepEqual(publicadas[0].zonas["galaxy-z-fold5"],[1920,0,1812,2176,0]);

    // Una zona contradictoria enviada para ese nombre no desplaza la del Fold 8.
    await enviarMuro(env,f,{...pared,zonas:{...anteriores,"fold-carlos-pruebas":anteriores["galaxy-z-fold5"]}});
    assert.deepEqual(publicadas[1].zonas["fold-carlos-pruebas"],pared.zonas["samsung-galaxy-fold-8-mupi"]);

    // Si solo está el Fold 5, no se inventa una zona del Fold 8.
    const sinFold8=escenaMuro({modo,fuente:"iot",lista,disp:{elementos:[...elementos.slice(0,2),
      {id:"duo",gemelo:"iphone-duo-fisico",x:3732,y:0,resolucion:{ancho:1179,alto:2556}}]}});
    assert.ok(sinFold8);
    assert.equal(sinFold8.zonas["fold-carlos-pruebas"],undefined);
    await enviarMuro(env,f,{...pared,zonas:{"galaxy-z-fold5":[1920,0,1812,2176,0]}});
    assert.equal(publicadas[2].zonas["fold-carlos-pruebas"],undefined);
  });
}

test("Individual no crea zonas para el Fold",async()=>{
  assert.equal(escenaMuro({modo:"individual",fuente:"iot",lista,disp:{elementos}}),null);
  let publicado;
  await enviarMuro({VOLCADO_WIN95_TOKEN:"token-de-prueba"},async(url,op)=>{
    publicado=JSON.parse(op.body);return Response.json({ok:true});
  },{muro:true,modo:"individual",fin:true});
  assert.deepEqual(publicado,{group:"xpaceos",mode:"own"});
});

test("El catálogo identifica fold-carlos-pruebas como Fold 8 y conserva el Fold 5",()=>{
  const now=Date.now();
  const actual=projectScreen("fold-carlos-pruebas",null,null,now);
  assert.equal(actual.id,"iot:samsung-fold");
  assert.equal(actual.name,"Samsung Fold 8");
  const cinco=projectScreen("galaxy-z-fold5",null,null,now);
  assert.equal(cinco.id,"iot:galaxy-z-fold5");
  assert.equal(cinco.name,"Samsung Fold 5");
});

test("La señal de fold-carlos-pruebas se muestra en el Fold 8 y respeta su reposo",()=>{
  const s={screen:"fold-carlos-pruebas",online:true,age_s:2,
    playing:{id:"1797366321107-71zuvh",kind:"video",title:"Prueba",elapsed_s:3}};
  assert.equal(estadoFold({ok:true,screens:[s]},"samsung-fold").estado,"emitiendo");
  assert.equal(estadoFold({ok:true,screens:[{...s,standby:true}]},"samsung-fold").pieza,undefined);
  assert.equal(estadoFold({ok:true,screens:[s]},"galaxy-z-fold5").estado,"desconectado");
});
