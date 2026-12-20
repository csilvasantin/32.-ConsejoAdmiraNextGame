import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const leer=n=>readFileSync(new URL('./'+n,import.meta.url),'utf8');
async function preparar(t,{reducido=false,limiteCorto=false}={}) {
 const chrome=[process.env.CHROME_PATH,'/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&existsSync(p));
 const {chromium}=await import('playwright-core').catch(()=>({}));
 if(!chrome||!chromium){if(process.env.XPACE_CHROME_REQUIRED)assert.fail('Falta Chrome o playwright-core');t.skip('Requiere Chrome y playwright-core');return;}
 const browser=await chromium.launch({executablePath:chrome});let liberar,esperar=true;t.after(()=>{liberar?.();return browser.close();});
 const page=await browser.newPage({reducedMotion:reducido?'reduce':'no-preference'});
 if(limiteCorto)await page.addInitScript(()=>{const original=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>original(fn,ms===185000?1500:ms,...args);});
 const pendiente=new Promise(r=>liberar=r);
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!=='http://localhost')return route.abort();
  if(u.pathname==='/api/council/diseno'){
   if(esperar)await pendiente;
   return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,estado:'done',encargo:45,consejero:'Walt Disney',content:JSON.stringify({titulo:'Boceto Repsol',piezas:[{tipo:'circle',cx:300,cy:100,r:70,fill:'#f80'},{tipo:'text',x:200,y:210,tamano:30,texto:'Repsol',fill:'#123'}]})})}).catch(()=>{});
  }
  const archivo=u.pathname==='/'?'taller-preview.html':u.pathname.slice(1);
  if(!['taller-preview.html','admira-logo-retro.svg','win95-asistente-taller.mjs','win95-asistente-diseno.mjs','win95-asistente-escena.mjs'].includes(archivo))return route.abort();
  return route.fulfill({contentType:archivo.endsWith('.mjs')?'text/javascript':archivo.endsWith('.svg')?'image/svg+xml':'text/html',body:leer(archivo)});
 });
 await page.goto('http://localhost/');await page.locator('#asistTaller:not([aria-busy])').waitFor();
 return {page,responder(){esperar=false;liberar();}};
}
test('la regla de iconos del escritorio no encoge el actor; piensa, cuenta, cancela y entrega',async t=>{
 const entorno=await preparar(t);if(!entorno)return;const {page,responder}=entorno;
 const tamano=await page.locator('.creativito-actor').evaluate(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,margin:getComputedStyle(el).marginRight}));
 assert.ok(tamano.w>200);assert.ok(tamano.h>100);assert.equal(tamano.margin,'0px');
 await page.getByLabel('Misión · ¿qué quieres diseñar?',{exact:true}).fill('Dibuja el logo de Repsol');await page.getByRole('button',{name:'Diseñar',exact:true}).click();
 await page.locator('.asist-taller-escena[data-estado="pensando"]').waitFor();
 assert.equal(await page.locator('.creativito-cabeza').evaluate(el=>getComputedStyle(el).animationName),'creativitoPensando');
 assert.notEqual(await page.locator('.creativito-ideas').evaluate(el=>getComputedStyle(el).display),'none');
 await page.waitForFunction(()=>/· [1-9]\d* s/.test(document.querySelector('.creativito-accion').textContent));
 await page.getByRole('button',{name:'Cancelar espera',exact:true}).click();await page.locator('#asistTaller:not([aria-busy])').waitFor();
 assert.equal(await page.locator('.asist-taller-escena').getAttribute('data-estado'),'listo');assert.equal(await page.locator('#asistEncargo').inputValue(),'Dibuja el logo de Repsol');
 responder();await page.getByRole('button',{name:'Diseñar',exact:true}).click();
 await page.locator('.asist-taller-escena[data-estado="terminado"]').waitFor({timeout:12000});
 assert.match(await page.locator('#asistTaller footer').textContent(),/Boceto Repsol/);
 assert.equal(await page.locator('.asist-taller-escena').evaluate(el=>el.classList.contains('pensando')),false);
});
test('la espera tiene límite y el movimiento reducido mantiene una señal visible',async t=>{
 const entorno=await preparar(t,{reducido:true,limiteCorto:true});if(!entorno)return;const {page}=entorno;
 await page.locator('#asistEncargo').fill('Repsol');await page.getByRole('button',{name:'Diseñar',exact:true}).click();
 await page.locator('.asist-taller-escena[data-estado="pensando"]').waitFor();
 assert.equal(await page.locator('.creativito-cabeza').evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.notEqual(await page.locator('.creativito-ideas').evaluate(el=>getComputedStyle(el).display),'none');
 await page.getByText('El diseño ha tardado demasiado. Puedes reintentar sin perder el encargo.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Diseñar',exact:true}).isEnabled(),true);
 assert.equal(await page.locator('.asist-taller-escena').getAttribute('data-estado'),'listo');
});
test('el pie dice lo que se dibuja aunque el campo cambie durante la espera',async t=>{
 const entorno=await preparar(t);if(!entorno)return;const {page,responder}=entorno;
 await page.locator('#asistEncargo').fill('Dibuja el logo de Repsol');await page.getByRole('button',{name:'Diseñar',exact:true}).click();
 await page.locator('.asist-taller-escena[data-estado="pensando"]').waitFor();await page.locator('#asistEncargo').fill('Dibuja otra cosa');responder();
 await page.locator('.asist-taller-escena[data-estado="dibujando"]').waitFor();
 assert.equal(await page.locator('#asistTaller footer').textContent(),'Dibujando: Dibuja el logo de Repsol');
});
