
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { screensaverDe } from './win95-xpaceos-screensaver.mjs';
import { estadoSSVacio, lanzarSS, resultadoSS, resumenSS, datosPantalla } from './win95-screensaver-lib.mjs';
import { paginaScreensaver } from './win95-screensaver-pagina.mjs';

test('XpaceOS muestra el screensaver activo en cada monitor horizontal y vuelve al contenido anterior al cerrarlo', () => {
  let e = lanzarSS(estadoSSVacio(), { id:'orden1', pcs:['01','02','03'], savers:{'01':'consejero','02':'stars','03':'admira'}, simulado:false }, 1000).estado;
  assert.equal(screensaverDe('planeta-admiranext01', resumenSS(e,1000,{})),null);
  e=resultadoSS(e,'01',{id:'orden1',tipo:'mostrado',consejero:'murati'},1100).estado;
  e=resultadoSS(e,'02',{id:'orden1',tipo:'mostrado'},1100).estado;
  e=resultadoSS(e,'03',{id:'orden1',tipo:'fallo',detalle:'fallo'},1100).estado;
  let s=resumenSS(e,1200,{});
  const a=screensaverDe('planeta-admiranext01',s);
  assert.equal(a.etiqueta,'Screensaver · Consejero');
  assert.match(a.url,/pc=01&saver=consejero&consejero=murati&previo=1/);
  assert.equal(screensaverDe('planeta-admiranext01-v',s),null);
  assert.equal(screensaverDe('planeta-admiranext02-a',s).parte,0);
  assert.equal(screensaverDe('planeta-admiranext02-b',s).parte,1);
  assert.equal(screensaverDe('planeta-admiranext02-b',s).etiqueta,'Screensaver · Volando por el espacio');
  assert.equal(screensaverDe('planeta-admiranext03',s),null);
  assert.equal(screensaverDe('otro',s),null);
  const cambiado=resumenSS(e,1200,{admiranext01:{modo:'kiosko',t:1150}});
  assert.equal(cambiado.pcs['01'].activo,false);
  assert.equal(cambiado.pcs['02'].activo,true);
  e=resultadoSS(e,'02',{id:'orden1',tipo:'cerrado',motivo:'esc'},1300).estado;
  s=resumenSS(e,1400,{});
  assert.equal(screensaverDe('planeta-admiranext02-a',s),null);
  assert.equal(screensaverDe('planeta-admiranext02-b',s),null);
  assert.ok(screensaverDe('planeta-admiranext01',s));
});

test('los scripts de la página del screensaver son JavaScript válido', () => {
  for(const saver of ['consejero','admira','stars']){
    const html=paginaScreensaver(datosPantalla(null,{pc:'02',saver,fecha:'2026-12-31'}));
    const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length>=2);
    for(const [,code] of scripts) new vm.Script(code);
    assert.ok(!/cursor\s*:\s*none/.test(html));
  }
});

test('la página generada activa la transición coordinada con el agente', () => {
  const html=paginaScreensaver(datosPantalla(null,{pc:'02',saver:'consejero',fecha:'2026-12-31'}));
  assert.ok(html.includes('/^[0-9]+$/.test(puerto)'));
  assert.ok(!html.includes('/^d+$/.test(puerto)'));
});
