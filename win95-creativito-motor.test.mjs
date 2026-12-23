import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generarDisenoVectorial,systemPrompt} from './consejo-ask-lib.mjs';
import {onRequestPost} from './functions/api/council/ask-one.js';
const dibujo=JSON.stringify({titulo:'Adidas',piezas:[{tipo:'path',d:'M10 10 L100 10 L100 100 Z',fill:'#111'}]});
const token='fixture-machine-token-not-a-secret';
const envAutorizado={COUNCIL_MACHINE_TOKEN:token};
function peticion(body,origin='https://www.admira.live',auth=false) { return new Request('https://www.admira.live/api/council/ask-one',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(auth?{'X-Council-Token':token}:{})},body:JSON.stringify(body)}); }
test('diseño usa su propio sistema y JSON, sin alterar la conversación del Consejo',async()=>{
 const antes=globalThis.fetch;let mensaje;
 globalThis.fetch=async(_,op)=>{mensaje=JSON.parse(op.body);return new Response(JSON.stringify({choices:[{message:{content:dibujo}}],usage:{prompt_tokens:20,completion_tokens:30}}));};
 try {
  const r=await generarDisenoVectorial({NVIDIA_API_KEY:'fixture-no-es-una-credencial'},{encargo:'Dibuja el logo de Adidas'});
  assert.equal(r.content,dibujo);assert.match(mensaje.messages[0].content,/objeto JSON válido y completo/);assert.doesNotMatch(mensaje.messages[0].content,/1-2 frases|Walt Disney/);
  assert.deepEqual(JSON.parse(mensaje.messages[1].content),{encargo:'Dibuja el logo de Adidas'});
  assert.deepEqual(mensaje.response_format,{type:'json_object'});assert.equal(mensaje.max_tokens,1800);assert.equal(mensaje.model,'openai/gpt-oss-20b');assert.equal(mensaje.reasoning_effort,'low');
  assert.match(systemPrompt({persona:'Walt Disney'}),/1-2 frases/);
 } finally {globalThis.fetch=antes;}
});
test('encargos vacíos o demasiado largos se rechazan antes del motor',async()=>{
 await assert.rejects(generarDisenoVectorial({},{encargo:''}),e=>e.status===400);
 await assert.rejects(generarDisenoVectorial({},{encargo:'a'.repeat(801)}),e=>e.status===400);
});
test('ruta de diseño reutiliza la autorización y no llama al motor sin acceso',async()=>{
 let llamadas=0;
 for(const origin of ['https://example.com','https://www.admira.live']){
  const r=await onRequestPost({request:peticion({tipo:'diseno',encargo:'Adidas'},origin),env:envAutorizado,disenarImpl:async()=>{llamadas++;}});
  assert.equal(r.status,401);assert.equal(llamadas,0);
 }
});
test('ruta entrega un diseño válido y rechaza respuestas incompletas',async()=>{
 const r=await onRequestPost({request:peticion({tipo:'diseno',encargo:'Adidas'},undefined,true),env:envAutorizado,disenarImpl:async(_,x)=>{assert.equal(x.encargo,'Adidas');return {content:dibujo};}});
 assert.equal(r.status,200);assert.equal((await r.json()).content,dibujo);
 const fallo=await onRequestPost({request:peticion({tipo:'diseno',encargo:'Adidas'},undefined,true),env:envAutorizado,disenarImpl:async()=>({content:'He pensado un diseño.'})});
 assert.equal(fallo.status,502);assert.match((await fallo.json()).error,/dibujo incompleto/);
});

test('diseño traduce el tiempo de espera del proveedor a un mensaje claro',async()=>{
 const r=await onRequestPost({request:peticion({tipo:'diseno',encargo:'Adidas'},undefined,true),env:envAutorizado,disenarImpl:async()=>{throw new Error('The operation was aborted due to timeout');}});
 assert.equal(r.status,504);assert.match((await r.json()).error,/ha tardado demasiado/);
});
