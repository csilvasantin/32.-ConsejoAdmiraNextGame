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
test('envía el encargo editado al motor existente y propaga cancelación',async()=>{
 const controller=new AbortController();let enviado;
 const r=await pedirDiseno('Diseña un cartel azul de café',{signal:controller.signal,fetchImpl:async(url,op)=>{
 assert.equal(url,'/api/council/ask-one');assert.equal(op.signal,controller.signal);enviado=JSON.parse(op.body);return {ok:true,json:async()=>({ok:true,content:JSON.stringify(respuesta())})};
 }});assert.equal(enviado.tipo,'diseno');assert.equal(enviado.encargo,'Diseña un cartel azul de café');assert.equal(r.titulo,'Cartel café');
});
test('explica el inicio de sesión y fallo de servicio, sin fingir un diseño',async()=>{
 for(const status of [401,403])await assert.rejects(pedirDiseno('logo',{fetchImpl:async()=>({status,ok:false})}),/Inicia sesión/);
 await assert.rejects(pedirDiseno('logo',{fetchImpl:async()=>({status:503,ok:false})}),/no está disponible/);
});
test('distingue servidor estático sin API y conserva el motivo del servidor',async()=>{
 await assert.rejects(pedirDiseno('adidas',{fetchImpl:async()=>({ok:false,status:501,headers:{get:()=> 'text/html'},json:async()=>{throw Error('html');}})}),/no tiene conectado/);
 await assert.rejects(pedirDiseno('adidas',{fetchImpl:async()=>({ok:false,status:503,json:async()=>({error:'Falta el acceso local de máquina al motor del Consejo.'})})}),/Falta el acceso local/);
});
test('una respuesta de diseño incompleta tiene un error claro',async()=>{
 await assert.rejects(pedirDiseno('adidas',{fetchImpl:async()=>({ok:true,status:200,json:async()=>({ok:true,content:'{"titulo":"Incompleto"'})})}),/dibujo incompleto/);
});
