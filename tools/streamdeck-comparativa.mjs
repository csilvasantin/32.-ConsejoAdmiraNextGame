#!/usr/bin/env node
/** #8613. Run only during an authorized capture window: opens a visible browser. Never logs secrets. */
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
const args=process.argv.slice(2);
const physicalFile=args[0], outputDir=args[1];
if (!physicalFile || !outputDir || !args.includes('--visible')) {
  console.error('Uso / Usage: node tools/streamdeck-comparativa.mjs physical.png private-directory --visible');process.exit(2);
}
const origin='https://www.admira.live';
const route=origin+'/api/win95/streamdeck-comparativa';
const read=process.env.STREAMDECK_TWIN_READ_TOKEN, write=process.env.STREAMDECK_CAPTURE_WRITE_TOKEN;
let browser;
try {
  if (!read || !write || read===write) throw Error();
  const before=await stat(physicalFile);
  if(Date.now()-before.mtimeMs>10000 || before.mtimeMs>Date.now()+2000)throw Error();
  const physical=await readFile(physicalFile);
  if(physical.length>2_000_000 || physical.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error();
  const result=await fetch(route+'?live=1',{headers:{authorization:'Bearer '+read},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!result.ok)throw Error();
  const html=await result.text();
  // Clean context, no Carlos cookies, and no credentials in the rendered document or requests.
  browser=await chromium.launch({headless:false,channel:'chrome'});
  const context=await browser.newContext({viewport:{width:1100,height:700}});
  const page=await context.newPage();
  await page.route('**/*',r=>r.abort());
  await page.setContent(html,{waitUntil:'load'});
  await page.locator('img').evaluate(async img=>{await img.decode();});
  const twinAt=Date.now();
  const twin=await page.screenshot({type:'png'});
  await browser.close();browser=null;
  if(Math.abs(twinAt-before.mtimeMs)>10000)throw Error();
  const d={physical:'data:image/png;base64,'+physical.toString('base64'),twin:'data:image/png;base64,'+twin.toString('base64'),physicalAt:Math.round(before.mtimeMs),twinAt};
  const stamp=new Date(twinAt).toISOString().replaceAll(':','-');
  const target=resolve(outputDir,stamp);
  await mkdir(target,{recursive:true,mode:0o700});
  await writeFile(resolve(target,'physical.png'),physical,{mode:0o600});
  await writeFile(resolve(target,'twin.png'),twin,{mode:0o600});
  await writeFile(resolve(target,'comparison.json'),JSON.stringify(d),{mode:0o600});
  const uploaded=await fetch(route,{method:'POST',headers:{authorization:'Bearer '+write,'content-type':'application/json'},body:JSON.stringify(d),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!uploaded.ok)throw Error();
  console.log('Captura guardada detrás del login / Capture saved behind login');
} catch {
  console.error('Captura no completada: revisar cámara, tiempos, permisos y configuración / Capture incomplete: check camera, timing, permissions and configuration');process.exitCode=1;
} finally {if(browser)await browser.close();}
