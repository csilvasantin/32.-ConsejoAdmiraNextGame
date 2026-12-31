import test from 'node:test';
import assert from 'node:assert/strict';
import { datosPantalla, estadoSSVacio, elegirSS, lanzarSS, ordenParaEquipo, resultadoSS, resumenSS, screensaverValido } from './win95-screensaver-lib.mjs';
import { cargarHackeoSS } from './win95-screensaver-hackeo.mjs';
import { paginaScreensaver } from './win95-screensaver-pagina.mjs';
import { screensaverDe } from './win95-xpaceos-screensaver.mjs';

test('Hackeo asigna un proyecto distinto y persistente a cada equipo', async () => {
  assert.equal(screensaverValido('hackeo'), 'hackeo');
  const proyectos = [];
  for (const pc of ['01','02','03','04','05']) {
    const d=datosPantalla(null,{pc,saver:'hackeo'});
    proyectos.push(d.hackeo.clave);
    const env={ASSETS:{fetch:async(r)=>{
      assert.equal(new URL(r.url).pathname,'/control/hackeo-corpus/'+d.hackeo.clave+'.json');
      return Response.json({files:[{path:'src/'+d.hackeo.clave+'.js',lines:['const proyecto = "'+d.hackeo.clave+'";','const token = "secreto-de-prueba";','const x = "<\/script>";']} ]});
    }}};
    const completo=await cargarHackeoSS(d,new Request('https://example.test/'),env);
    assert.equal(completo.hackeo.real,true);
    assert.deepEqual(Object.keys(completo.hackeo.niveles),['original','go','rust','asm']);
    const html=paginaScreensaver(completo);
    assert.ok(html.includes('ss-hackeo-datos'));
    assert.ok(!html.includes('secreto-de-prueba'));
  }
  assert.equal(new Set(proyectos).size,5);
  let e=elegirSS(estadoSSVacio(),{todos:'hackeo'}).estado;
  assert.equal(e.elegidos['02'],'hackeo');
  const t=Date.now();
  e=lanzarSS(e,{id:'h1',pcs:['02'],quien:'test'},t).estado;
  e=resultadoSS(e,'02',{tipo:'mostrado',id:'h1'},t+1).estado;
  const previo=screensaverDe('planeta-admiranext02-b',resumenSS(e,t+2));
  assert.equal(previo.etiqueta,'Screensaver · Hackeo');
  assert.ok(previo.url.includes('saver=hackeo'));
  e=resultadoSS(e,'02',{tipo:'cerrado',id:'h1',motivo:'esc'},t+3).estado;
  assert.equal(ordenParaEquipo(e,'02',{},t+4).accion,'nada');
});

test('Hackeo usa una demostración identificada si no hay corpus', async () => {
  const d=await cargarHackeoSS(datosPantalla(null,{pc:'01',saver:'hackeo'}),new Request('https://example.test/'),{});
  assert.equal(d.hackeo.real,false);
  assert.ok(paginaScreensaver(d).includes('ss-hackeo-datos'));
});

test('Hackeo incrusta un script compatible con la transformación del despliegue', async () => {
  const vm = await import('node:vm');
  const d=await cargarHackeoSS(datosPantalla(null,{pc:'01',saver:'hackeo'}),new Request('https://example.test/'),{});
  const html=paginaScreensaver(d);
  const m=html.match(/id="ss-hackeo-datos">[^<]*<\/script><script>([\s\S]*?)<\/script>/);
  assert.ok(m);
  vm.runInNewContext(m[1], {document:{getElementById:()=>null}});
  assert.ok(m[1].includes('__name'));
});
