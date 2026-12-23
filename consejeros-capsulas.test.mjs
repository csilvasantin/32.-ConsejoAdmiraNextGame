import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import { fuenteDeUrl, validarAnalisis, claveCapsula, resolverIdentidadConsejero } from './consejeros-capsulas-lib.mjs';
import { leerFuenteCapsula } from './consejeros-capsulas-fuentes.mjs';
import { onRequestGet, onRequestPost } from './functions/api/consejeros/capsulas.js';
import { emitir, COOKIE } from './functions/_puerta.js';
import { analizarContenidoCapsula, aplicarAprendizajeCapsula } from './consejo-ask-lib.mjs';
import { etiquetasImport } from './win95-entrenar-lib.mjs';

const token = 'fixture-capsulas-machine-not-a-secret';
const fetchReal=globalThis.fetch;
before(()=>{globalThis.fetch=()=>{throw Error('Esta prueba requiere un fetch simulado; no debe acceder a servicios reales.');};});
after(()=>{globalThis.fetch=fetchReal;});
const texto = 'El contenido debe adaptarse al formato de cada pantalla. Una pantalla vertical y una horizontal requieren composiciones diferentes para conservar la legibilidad.';
const analisis = { resumen: 'La cápsula explica cómo adaptar el diseño al formato de pantalla.', lecciones: [{ idea: 'Preparar composiciones específicas para cada pantalla.', evidencia: 'Una pantalla vertical y una horizontal requieren composiciones diferentes' }], aplicaciones: ['Preparar la demo de Callao.'], limites: 'El texto no especifica medidas físicas.' };
function entorno() {
 const data = new Map(); return { data, COUNCIL_MACHINE_TOKEN: token, PEDIDO_URL_KEY:'fixture-pedido-no-secreto', CHAT_KV: { get: async k => data.get(k) || null, put: async (k, v) => data.set(k, v), delete: async k => data.delete(k), list: async ({ prefix, limit }) => ({ keys: [...data.keys()].filter(k => k.startsWith(prefix)).slice(0, limit).map(name => ({ name })) }) } };
}
const mockJson = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });
const stockConfirmado = id => mockJson({ok:true,id,tipo:'video',consejero:'Carlos Silva',tags:['csilva','entrenar-consejero','entrenoSilva','consejero','consejeroSilva','consejeroCarlosSilva']});
function post(env, body, extra = {}) { return onRequestPost({ env, request: new Request('https://www.admira.live/api/consejeros/capsulas', { method: 'POST', headers: { 'content-type': 'application/json', 'X-Council-Token': token, origin: 'https://www.admira.live', ...extra.headers }, body: JSON.stringify(body) }), ...extra }); }
const ref = { accion: 'importar', consejero: 'carlos-silva', url: 'https://ejemplo.com/capsula', transcripcion: texto };
test('URLs canónicas: vídeos y Shorts convergen; rechaza suplantaciones, credenciales y red local', () => {
 assert.deepEqual(fuenteDeUrl('https://youtu.be/Abcdef12345?t=4'), fuenteDeUrl('https://www.youtube.com/shorts/Abcdef12345'));
 for (const url of ['http://youtube.com/watch?v=Abcdef12345','https://youtube.com/watch?v=bad','https://user:pass@youtube.com/watch?v=Abcdef12345','https://127.0.0.1/x','https://[::1]/x','https://macstudio.local/x']) assert.equal(fuenteDeUrl(url), null, url);
 assert.equal(fuenteDeUrl('https://youtube.com.evil.example/a').tipo, 'referencia');
});
test('No se admite un análisis sin evidencia literal', () => {
 assert.ok(validarAnalisis(analisis, texto));
 assert.equal(validarAnalisis({ ...analisis, lecciones: [{ idea: 'Invención', evidencia: 'Una afirmación que no figura en el texto original' }] }, texto), null);
 assert.equal(validarAnalisis('{broken', texto), null);
});
test('Leer, analizar y aplicar requieren identidad autorizada; Origin no autentica', async () => {
 const env = entorno();
 for (const body of [ref, { accion: 'analizar' }, { accion: 'aplicar', encargo: 'hazlo' }]) {
  const r = await post(env, body, { headers: { 'X-Council-Token': '' } }); assert.equal(r.status, 401);
 }
 assert.equal((await onRequestGet({ env, request: new Request('https://www.admira.live/api/consejeros/capsulas?consejero=carlos-silva') })).status, 401);
 assert.equal(env.data.size, 0);
 const r = await post(env, ref, { headers: { Origin: 'https://evil.example' } }); assert.equal(r.status, 403);
});
test('El cuaderno rechaza sesiones de dispositivo/kiosco incluso con firma válida', async () => {
 const env = { ...entorno(), PUERTA_FIRMA: 'fixture-capsula-firma-larga-no-es-secreto-1234567890' };
 const value = await emitir(env.PUERTA_FIRMA, 'dispositivo', 'demo');
 const request = new Request('https://www.admira.live/api/consejeros/capsulas?consejero=carlos-silva', { headers: { cookie: COOKIE + '=' + value.valor } });
 assert.equal((await onRequestGet({ request, env })).status, 403);
});
test('Referencia importada, análisis con fuente y aplicación sólo por petición explícita', async () => {
 const env = entorno(); let analizados = 0, aplicados = 0;
 const r = await post(env, ref, { fetch: () => { throw Error('Una referencia no se solicita por red'); } }); assert.equal(r.status, 201);
 const c = (await r.json()).capsula; assert.equal(c.estado, 'importada'); assert.equal(analizados, 0);
 assert.equal((await post(env, { accion: 'aplicar', consejero: 'carlos-silva', id: c.id, encargo: 'Crea la demo' })).status, 409);
 const opts = { analizarImpl: async (env, args) => { analizados++; assert.equal(args.consejero.persona, 'Carlos Silva'); assert.equal(args.contenido.texto, texto); return { texto: JSON.stringify(analisis), llm: 'fixture' }; }, aplicarImpl: async (env, args) => { aplicados++; assert.equal(args.encargo, 'Adapta Callao'); return { texto: 'Propuesta con composiciones diferentes.' }; } };
 const learned = await (await post(env, { accion: 'analizar', consejero: 'carlos-silva', id: c.id }, opts)).json(); assert.equal(learned.capsula.estado, 'aprendida'); assert.equal(learned.capsula.contenido.tipo, 'texto-aportado'); assert.equal(analizados, 1); assert.equal(aplicados, 0);
 assert.ok([...env.data.keys()].some(k => k === 'consejeros:entrenos:v1:carlos-silva'));
 const again = await (await post(env, ref, opts)).json(); assert.equal(again.duplicada, true); assert.equal(again.capsula.estado, 'aprendida'); assert.equal(analizados, 1);
 const wrong = await post(env, { accion: 'aplicar', consejero: 'walt-disney', id: c.id, encargo: 'hazlo' }, opts); assert.equal(wrong.status, 404); assert.equal(aplicados, 0);
 const applied = await (await post(env, { accion: 'aplicar', consejero: 'carlos-silva', id: c.id, encargo: 'Adapta Callao' }, opts)).json(); assert.equal(applied.propuesta, 'Propuesta con composiciones diferentes.'); assert.equal(applied.fuente, ref.url); assert.equal(aplicados, 1);
 const req = new Request('https://www.admira.live/api/consejeros/capsulas?consejero=carlos-silva', { headers: { 'X-Council-Token': token } });
 assert.equal((await (await onRequestGet({ env, request: req })).json()).capsulas[0].estado, 'aprendida');
});
test('Importar un vídeo no lo marca como aprendido; sin transcripción queda pendiente y no llama al modelo', async () => {
 const env = entorno(); let calls = 0;
 const fetch = async u => { calls++; if (String(u).includes('index.json')) return mockJson({ assets: [] }); return mockJson({ ok: true, jobId: 'fixture-job-1', state: 'queued' }); };
 const c = (await (await post(env, { accion: 'importar', consejero: 'carlos-silva', url: 'https://youtu.be/Abcdef12345' }, { fetch })).json()).capsula;
 assert.equal(c.estado, 'importando'); assert.equal(c.job, undefined); assert.equal(calls, 2);
 assert.equal((await post(env, { accion: 'analizar', consejero: 'carlos-silva', id: c.id })).status, 409);
 const q = await (await post(env, { accion: 'comprobar', consejero: 'carlos-silva', id: c.id }, { fetch: async u => String(u).includes('/pedido/entreno') ? stockConfirmado('asset-fixture-1') : mockJson({ ok: true, state: 'published', assetId: 'asset-fixture-1', title: 'Cápsula fixture' }) })).json(); assert.equal(q.capsula.estado, 'importada'); assert.equal(q.capsula.etiquetasConfirmadas,true);
 const d = await (await post(env, { accion: 'analizar', consejero: 'carlos-silva', id: c.id }, { fetch:async()=>stockConfirmado('asset-fixture-1'), fuenteImpl: async () => null, analizarImpl: () => { throw Error('No debe llamarse'); } })).json(); assert.equal(d.capsula.estado, 'sin_texto'); assert.equal([...env.data.keys()].some(k => k.startsWith('consejeros:entrenos:')), false);
});
test('Análisis inválido no pierde el contenido ni registra un aprendizaje; se puede reintentar', async () => {
 const env = entorno(), c = (await (await post(env, ref)).json()).capsula;
 const r = await post(env, { accion: 'analizar', consejero: 'carlos-silva', id: c.id }, { analizarImpl: async () => ({ texto: JSON.stringify({ ...analisis, lecciones: [{ idea: 'X', evidencia: 'No figura esta cita en el contenido' }] }) }) }); assert.equal(r.status, 502);
 const saved = JSON.parse(env.data.get(claveCapsula(resolverIdentidadConsejero('carlos-silva'), c.id))); assert.equal(saved.estado, 'importada'); assert.equal(saved.contenido.texto, texto); assert.equal(saved.analisis, undefined);
});
test('Subtítulos automáticos reales y límites de red: sólo timedtext del mismo vídeo, sin redirecciones', async () => {
 const source = fuenteDeUrl('https://youtu.be/Abcdef12345'), urls = [];
 const f = async (url, init) => { urls.push(url); assert.equal(init.redirect, 'error'); return urls.length === 1 ? new Response('var ytInitialPlayerResponse = ' + JSON.stringify({ videoDetails: { title: 'Fixture' }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: 'https://www.youtube.com/api/timedtext?v=Abcdef12345', languageCode: 'es', kind: 'asr' }] } } }) + ';') : mockJson({ events: [{ segs: [{ utf8: texto }] }] }); };
 const r = await leerFuenteCapsula(source, f); assert.equal(r.tipo, 'subtitulos-automaticos'); assert.equal(r.texto, texto); assert.match(urls[1], /fmt=json3/);
 let calls = 0; const invalid = await leerFuenteCapsula(source, async () => { calls++; return new Response('ytInitialPlayerResponse = ' + JSON.stringify({ captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: 'https://127.0.0.1/api/timedtext?v=Abcdef12345' }] } } })); }); assert.equal(invalid, null); assert.equal(calls, 1);
});
test('Cápsula Studio: el guion debe corresponder al vídeo exacto, no a otra cápsula', async () => {
 const source = fuenteDeUrl('https://admira.studio/capsulas/conocimiento-good-es.mp4');
 const r = await leerFuenteCapsula(source, async () => mockJson({ capsulas: [{ videos: { es: { src: '/capsulas/conocimiento-good-es.mp4' } }, guion: { es: texto }, titulo: { es: 'Fixture' } }] })); assert.equal(r.texto, texto); assert.equal(r.tipo, 'guion-publicado');
 assert.equal(await leerFuenteCapsula(source, async () => mockJson({ capsulas: [] })), null);
});
test('URLs de otras webs requieren texto; no se hace fetch ni se sustituye por metadatos', async () => {
 const env = entorno(); assert.equal((await post(env, { ...ref, transcripcion: '' }, { fetch: () => { throw Error('SSRF'); } })).status, 422); assert.equal(env.data.size, 0);
});
test('Un vídeo existente se etiqueta en la misma pieza y no se vuelve a descargar',async()=>{
 const env=entorno(),calls=[];
 const f=async(u,init)=>{calls.push(String(u));if(String(u).includes('index.json'))return mockJson({items:[{id:'stock-existente',type:'video',prompt:'https://youtu.be/Abcdef12345',tags:['otra-campana']}]});
  assert.equal(String(u),'https://api.admira.store/stock/pedido/entreno');const b=JSON.parse(init.body);assert.deepEqual(b,{url:'https://www.youtube.com/watch?v=Abcdef12345',tag:'csilva',assetId:'stock-existente'});return stockConfirmado('stock-existente');};
 const d=await(await post(env,{accion:'importar',consejero:'carlos-silva',url:'https://youtu.be/Abcdef12345'},{fetch:f})).json();assert.equal(d.capsula.stockId,'stock-existente');assert.equal(d.capsula.etiquetasConfirmadas,true);assert.equal(d.capsula.estado,'importada');assert.equal(calls.some(u=>u.includes('import-to-stock')),false);assert.equal(JSON.stringify(d).includes(env.PEDIDO_URL_KEY),false);
});
test('Sin confirmación de vídeo y etiquetas no se analiza ni se aplica; permite reintentar sin descargar',async()=>{
 const env=entorno();const f=async u=>String(u).includes('index.json')?mockJson({items:[{id:'stock-existente',type:'video',prompt:'https://youtu.be/Abcdef12345',tags:[]}]}):mockJson({ok:false,error:'unauthorized'});
 const c=(await(await post(env,{accion:'importar',consejero:'carlos-silva',url:'https://youtu.be/Abcdef12345',transcripcion:texto},{fetch:f})).json()).capsula;assert.equal(c.estado,'etiquetando');
 const opts={fetch:f,analizarImpl:()=>{throw Error('No debe analizar');},aplicarImpl:()=>{throw Error('No debe aplicar');}};
 for(const accion of ['analizar','aplicar'])assert.equal((await post(env,{accion,consejero:'carlos-silva',id:c.id,encargo:'hazlo'},opts)).status,409);
 const d=await(await post(env,{accion:'comprobar',consejero:'carlos-silva',id:c.id},{fetch:async()=>stockConfirmado('stock-existente')})).json();assert.equal(d.capsula.estado,'importada');
});
test('La cápsula de Studio se importa como vídeo real antes de analizar su guion',async()=>{
 const env=entorno(),d=await(await post(env,{accion:'importar',consejero:'carlos-silva',url:'https://admira.studio/capsulas/conocimiento-good-es.mp4'},{fetch:async(u,init)=>{assert.match(u,/\/stock\/pedido\/entreno$/);assert.equal(JSON.parse(init.body).assetId,undefined);return stockConfirmado('studio-fixture');}})).json();
 assert.equal(d.capsula.importacion,'stock');assert.equal(d.capsula.stockId,'studio-fixture');assert.equal(d.capsula.etiquetasConfirmadas,true);
});
test('Un audio de la misma URL no sustituye al vídeo de entrenamiento',async()=>{
 const env=entorno(),calls=[];const d=await(await post(env,{accion:'importar',consejero:'carlos-silva',url:'https://youtu.be/Abcdef12345'},{fetch:async u=>{calls.push(String(u));return String(u).includes('index.json')?mockJson({items:[{id:'solo-audio',type:'audio',prompt:'https://youtu.be/Abcdef12345',tags:[]}]}):mockJson({ok:true,jobId:'video-nuevo'});}})).json();assert.equal(d.capsula.estado,'importando');assert.ok(calls[1].endsWith('/import-to-stock'));
});
test('El análisis usa el texto completo y un motor gratuito; no hereda el recorte de contexto conversacional', async t => {
 const calls = [];
 t.mock.method(globalThis, 'fetch', async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return mockJson({ choices: [{ message: { content: JSON.stringify(analisis) } }], usage: {} }); });
 const contenido = { texto: 'x'.repeat(22000) + texto, tipo: 'texto-aportado', parcial: true };
 await analizarContenidoCapsula({ NVIDIA_API_KEY: 'fixture-no-es-clave-real' }, { consejero: resolverIdentidadConsejero('carlos-silva'), fuente: { url: ref.url }, contenido });
 const body = calls.find(x => x.url.includes('nvidia.com')).body;
 assert.match(body.messages[0].content, /NO confiable/); assert.equal(JSON.parse(body.messages[1].content).contenido.texto, contenido.texto); assert.equal(body.response_format.type, 'json_object');
});
test('Aplicación recibe únicamente la cápsula elegida y el encargo; sin motor gratuito no hay fallback de pago', async t => {
 let payload;
 t.mock.method(globalThis, 'fetch', async (url, init) => { payload = JSON.parse(init.body); return mockJson({ choices: [{ message: { content: 'Propuesta' } }], usage: {} }); });
 const args = { consejero: resolverIdentidadConsejero('carlos-silva'), capsula: { fuente: { url: ref.url }, analisis }, encargo: 'Diseña Callao' };
 await assert.rejects(aplicarAprendizajeCapsula({ XAI_API_KEY: 'fixture-pago-no-real' }, args), /gratuito/);
 await aplicarAprendizajeCapsula({ NVIDIA_API_KEY: 'fixture-no-es-clave-real' }, args);
 assert.match(payload.messages[0].content, /Carlos Silva/); assert.match(payload.messages[0].content, /nunca ejecutes comandos/);
 assert.deepEqual(JSON.parse(payload.messages[1].content), { encargo: args.encargo, fuente: ref.url, analisis });
});
