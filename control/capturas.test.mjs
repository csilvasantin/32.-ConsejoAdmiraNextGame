import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const between=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const parser=between('function capturaInfo(', '/* ── EQUIPOS DUPLICADOS');
const capture=between('function captureMachine(', 'async function autoCapTick(');
const now=Math.floor(Date.now()/1000);
// Bytes sintéticos: se prueba el protocolo sin leer ninguna pantalla real.
const jpeg=Buffer.concat([Buffer.from([0xff,0xd8,0xff]),Buffer.alloc(300,0x33)]).toString('base64');
const mac=(age=0)=>({rc:0,stdout:`OK\r\n${jpeg}\r\ncaptured_at=${now-age}\r\ndisplay=0\r\nbytes=303\r\noptimized=0\r\n`});

function context(extra={}){
  const ctx=vm.createContext({...extra});
  vm.runInContext(parser,ctx);
  return ctx;
}

test('acepta la respuesta macOS con OK y metadatos y conserva el JPEG Linux',()=>{
  const c=context();
  const parsed=c.capturaInfo(mac(),now);
  assert.equal(parsed.ok,true);
  assert.equal(parsed.b64,jpeg);
  assert.equal(parsed.capturedAt,now);
  assert.equal(c.capturaEsImagen(mac()),true);
  assert.equal(c.capturaB64(mac()),jpeg);
  assert.equal(c.capturaInfo({rc:0,stdout:jpeg},now).ok,true);
});

test('un error, JPEG ausente o fotograma viejo nunca se presenta como captura nueva',()=>{
  const c=context();
  for(const payload of [
    {rc:42,stdout:`OK\n${jpeg}\ncaptured_at=${now}`},
    {rc:0,stdout:`ERR_CAPTURE_TRANSIENT\n${jpeg}\ndetail=SCREEN_CAPTURE_FAILED`},
    {rc:0,stdout:`OK\nno es una imagen\ncaptured_at=${now}`},
    {rc:0,stdout:`OK\n${jpeg}`},
    {rc:0,stdout:`otro resultado\n${jpeg}`},
    mac(61),mac(-31),{},null,
  ]){
    assert.equal(c.capturaInfo(payload,now).ok,false);
    assert.equal(c.capturaB64(payload),'');
  }
  assert.equal(c.capturaInfo(mac(61),now).error,'ERR_STALE_FRAME');
});

test('distingue demora, sesión, pantalla y permisos sin atribuirlos por estar online',()=>{
  const c=context();
  for(const payload of [
    {rc:42,stdout:'ERR_NO_CAPTURE\ndetail=el agente no contestó'},
    {rc:124,stderr:'command timed out'},
    {name:'AbortError',message:'aborted'},
  ]){
    assert.match(c.capturaDiagnostico(payload).text,/no responde a tiempo/);
    assert.equal(c.capturaDiagnostico(payload).permiso,false);
  }
  assert.match(c.capturaDiagnostico({rc:75}).text,/pendiente/);
  assert.match(c.capturaDiagnostico({code:401}).text,/iniciar sesión/);
  assert.match(c.capturaDiagnostico(mac(61)).text,/antigua/);
  const failure=c.capturaDiagnostico({rc:42,stdout:'ERR_CAPTURE_TRANSIENT\ndetail=SCREEN_CAPTURE_FAILED rc=1 could not create image from display'});
  assert.match(failure.text,/no ha podido capturar/);
  assert.equal(failure.permiso,false);
  assert.equal(c.capturaDiagnostico({rc:42,stdout:'ERR_NO_CAPTURE'}).permiso,false);
  assert.equal(c.capturaDiagnostico({rc:42,stderr:'ERR_PERMISSION_DENIED'}).permiso,true);
});

test('la captura automática muestra OK de macOS y siempre termina la espera tras fallar',async()=>{
  for(const result of [mac(),{rc:124},{rc:42,stdout:'ERR_CAPTURE_TRANSIENT'},new Error('timeout')]){
    const loading=[],errors=[],shown=[],stamps=[];
    const progress={hechas:0,pendientes:new Set(['mac'])};
    const c=context({
      api:async()=>{if(result instanceof Error) throw result;return result;},
      marcarDescargando:(id,on)=>loading.push(on),
      CAP_PROG:progress,capProgreso:()=>{},
      setCaptureError:(id,payload)=>errors.push(payload),
      showShot:(id,src)=>shown.push(src),
      markCaptured:(id,payload)=>stamps.push(payload),
    });
    vm.runInContext(capture,c);
    await c.captureMachine('mac');
    assert.deepEqual(loading,[true,false]);
    assert.equal(progress.hechas,1);
    assert.equal(progress.pendientes.size,0);
    assert.equal(shown.length,result.rc===0?1:0);
    assert.equal(errors.length,result.rc===0?0:1);
    if(result.rc===0){assert.equal(shown[0],`data:image/jpeg;base64,${jpeg}`);assert.equal(stamps[0],result);}
  }
});

test('el diagnóstico persiste al repintar y el resumen separa capturas sin comprobar',()=>{
  const status={},health={},fix={style:{}};
  const c=context({
    CAP_FAIL:{},CAP_ERROR:{},CAP_TS:{studio:now*1000},
    MACHINES:[{id:'studio',online:true},{id:'mbp',online:true},{id:'mini',online:true}],
    document:{querySelector:()=>status},
    $:selector=>selector==='#capHealth'?health:fix,
    setCapFail:(id,failed)=>{c.CAP_FAIL[id]=failed;},
    paintAge:()=>{},
  });
  vm.runInContext(between('function setCaptureError(', '// ---- frescura'),c);
  vm.runInContext(between('function failingIds(', '// ---- toasts'),c);
  c.setCaptureError('mbp',{rc:42,stdout:'ERR_NO_CAPTURE\ndetail=el agente no contestó'});
  assert.equal(status.hidden,false);
  assert.match(status.textContent,/no responde a tiempo/);
  status.textContent='';status.hidden=true;
  c.paintCaptureError('mbp');
  assert.equal(status.hidden,false);
  assert.match(status.textContent,/no responde a tiempo/);
  c.updateCapHealth();
  assert.match(health.innerHTML,/1<\/b> con captura/);
  assert.match(health.innerHTML,/1<\/b> sin captura/);
  assert.match(health.innerHTML,/1 sin comprobar/);
  assert.equal(fix.style.display,'none');
  c.setCaptureError('mbp',null);
  assert.equal(status.hidden,true);
  assert.equal(c.CAP_FAIL.mbp,false);
});

test('la hora de una captura macOS es la del equipo y el éxito limpia el fallo anterior',()=>{
  const cleared=[];
  const c=context({CAP_TS:{},setCaptureError:(id,payload)=>cleared.push([id,payload]),paintAge:()=>{}});
  vm.runInContext(between('function markCaptured(', '// ---- salud'),c);
  c.markCaptured('studio',mac(20));
  assert.equal(c.CAP_TS.studio,(now-20)*1000);
  assert.deepEqual(cleared,[['studio',null]]);
});

test('los scripts del panel siguen siendo JavaScript válido',()=>{
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
    if(/\bsrc=|type="(?:module|application\/)/.test(match[1])) continue;
    new vm.Script(match[2]);
  }
});
