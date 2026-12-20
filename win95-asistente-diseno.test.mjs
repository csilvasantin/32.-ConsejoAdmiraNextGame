import {test} from 'node:test';
import assert from 'node:assert/strict';
import {leerDiseno,pedirDiseno} from './win95-asistente-diseno.mjs';
const respuesta=()=>({titulo:'Cartel café',piezas:[{tipo:'rect',x:0,y:0,width:600,height:240,fill:'#fff'},{tipo:'text',x:30,y:100,texto:'Café <3',tamano:40,fill:'#123456'}]});
test('acepta diseños y texto como datos; solo conserva atributos permitidos',()=>{
 const raw=respuesta();raw.piezas[0].onclick='alert(1)'; const r=leerDiseno(JSON.stringify(raw)); assert.equal(r.piezas[1].texto,'Café <3'); assert.equal(r.piezas[0].onclick,undefined);
});
test('rechaza scripts, imágenes externas, trazos inválidos y respuestas truncadas',()=>{
 for(const p of [{tipo:'script'},{tipo:'image',href:'https://example.com'},{tipo:'path',d:'<script>'}])assert.throws(()=>leerDiseno(JSON.stringify({piezas:[p]})));
 assert.throws(()=>leerDiseno('{'));assert.throws(()=>leerDiseno('{"piezas":[]}'));
});
test('desactiva colores con URL y acota tamaños',()=>{
 const r=leerDiseno(JSON.stringify({piezas:[{tipo:'rect',fill:'url(https://example.com)',width:1e10}]}));assert.equal(r.piezas[0].fill,'#111111');assert.equal(r.piezas[0].width,2000);
});
test('entrega a Disney y sigue el recibo hasta recibir un dibujo válido',async()=>{
 let enviado,lecturas=0;const estados=[];
 const r=await pedirDiseno('Cartel azul',{trabajos:new Map(),esperar:async()=>{},onEstado:t=>estados.push(t.estado),fetchImpl:async(url,op)=>{
  if(op.method==='POST'){assert.equal(url,'/api/council/diseno');enviado=JSON.parse(op.body);return Response.json({ok:true,id:enviado.id,encargo:42,consejero:'Walt Disney',estado:'pending'});}
  assert.equal(url,'/api/council/diseno?id='+enviado.id);lecturas++;
  return Response.json({ok:true,id:enviado.id,encargo:42,consejero:'Walt Disney',estado:lecturas===1?'ack':'done',content:JSON.stringify(respuesta())});
 }});
 assert.equal(enviado.encargo,'Cartel azul');assert.deepEqual(estados,['pending','ack','done']);assert.equal(r.encargo,42);assert.equal(r.titulo,'Cartel café');
});
test('una espera cancelada retoma el mismo recibo sin crear otro encargo',async()=>{
 const trabajos=new Map();let envios=0;const controller=new AbortController();
 const fetchImpl=async(_,op)=>{if(op.method==='POST')envios++;return Response.json({ok:true,id:JSON.parse(op.body||'{}').id,encargo:43,estado:'pending'});};
 await assert.rejects(pedirDiseno('Repsol',{trabajos,signal:controller.signal,fetchImpl,esperar:async()=>{controller.abort();throw controller.signal.reason;}}),e=>e.name==='AbortError');
 await assert.rejects(pedirDiseno('Repsol',{trabajos,fetchImpl:async(_,op)=>{assert.equal(op.method,'GET');return Response.json({ok:true,encargo:43,estado:'blocked',error:'Disney no disponible'});}}),/Disney no disponible/);
 assert.equal(envios,1);
});
test('el rechazo de acceso permite reintentar tras iniciar sesión',async()=>{
 const trabajos=new Map();for(let i=0;i<2;i++)await assert.rejects(pedirDiseno('logo',{trabajos,fetchImpl:async(_,op)=>{assert.equal(op.method,'POST');return Response.json({ok:false},{status:401});}}),/Inicia sesión/);
});
test('no inventa resultado ni lo sustituye cuando el consejero no despierta',async()=>{
 let llamadas=0;
 await assert.rejects(pedirDiseno('adidas',{trabajos:new Map(),fetchImpl:async()=>{llamadas++;return Response.json({ok:true,estado:'pending',encargo:44,error:'No se pudo despertar a Disney'});}}),/despertar a Disney/);
 assert.equal(llamadas,1);
});
