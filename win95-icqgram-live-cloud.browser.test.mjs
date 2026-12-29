import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

test('cloud Live: personal login, ES/EN, plain message text, confirmed idempotent send and confirmed logout', {timeout:60000}, async () => {
  const files = new Map([['/icqgram-live/','index.html'],['/icqgram-live/live.js','live.js'],['/icqgram-live/live.css','live.css']]);
  const server = createServer(async (req,res) => {
    const name = files.get(new URL(req.url,'http://localhost').pathname);
    if (!name) {res.writeHead(404);res.end();return;}
    res.setHeader('content-type',name.endsWith('.html')?'text/html':name.endsWith('.js')?'application/javascript':'text/css');
    res.end(await readFile(new URL('./icqgram-live/'+name,import.meta.url)));
  });
  await new Promise(resolve => server.listen(0,'localhost',resolve));
  const browser = await chromium.launch({headless:true,...process.platform==='darwin'?{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'}:{}});
  const origin = 'http://localhost:'+server.address().port;
  try {
    const page = await browser.newPage({viewport:{width:420,height:340}}), failures=[], requests=[];
    page.on('pageerror',error=>failures.push(error.message));
    let authorized=false, configured=true, failSend=true, logoutCalls=0;
    await page.route('**/api/win95/icqgram-live/**',async route => {
      const req=route.request(), url=new URL(req.url()), action=url.pathname.split('/').pop();
      const body=req.method()==='POST'?req.postDataJSON():null;
      requests.push({action,method:req.method(),headers:req.headers(),body,search:url.search});
      let data={ok:true},status=200;
      if(action==='status') data={ok:true,cloud:true,configured,authorized};
      if(action==='login') {
        if(body.phone) data={ok:true,stage:'code'};
        else if(body.code) data={ok:true,stage:'password'};
        else if(body.password){authorized=true;data={ok:true,stage:'ready'};}
      }
      if(action==='dialogs') data={ok:true,dialogs:[{id:'sample-chat',title:'Demo #equipo',unread:2}]};
      if(action==='messages') data={ok:true,messages:[{id:7,text:'#idea <b>literal</b> #SinCambiar',date:'2026-12-29T11:00:00Z',out:false,sender:'Demo'}]};
      if(action==='send') {if(failSend){data={ok:false,error:'unavailable'};status=503;failSend=false;}else data={ok:true,sent:true};}
      if(action==='logout'){logoutCalls++;authorized=false;}
      await route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
    });
    await page.goto(origin+'/icqgram-live/?lang=en');
    await page.waitForSelector('#login:not([hidden])');
    assert.equal(await page.locator('#loginLabel').textContent(),'Phone number with country code');
    await page.locator('#credential').fill('+34000000000');await page.locator('#loginSubmit').click();
    await page.waitForFunction(()=>document.querySelector('#loginLabel').textContent==='Code received in Telegram');
    assert.equal(await page.locator('#credential').inputValue(),'');
    await page.locator('#credential').fill('00000');await page.locator('#loginSubmit').click();
    await page.waitForFunction(()=>document.querySelector('#credential').type==='password');
    await page.locator('#credential').fill('fixture-password');await page.locator('#loginSubmit').click();
    await page.locator('.chat').click();
    await page.waitForSelector('article');
    assert.match(await page.locator('article').textContent(),/#idea <b>literal<\/b> #SinCambiar/);
    assert.equal(await page.locator('article b').count(),1,'only the author label is markup; message HTML stays text');
    assert.match(await page.locator('article').innerHTML(),/&lt;b&gt;literal&lt;\/b&gt;/);
    if(process.env.ICQGRAM_UI_SCREENSHOT) await page.screenshot({path:process.env.ICQGRAM_UI_SCREENSHOT});
    await page.locator('article button').click();
    const message = '#respuesta 🎉 ' + '漢'.repeat(3900);
    assert.ok(Buffer.byteLength(JSON.stringify({text:message}),'utf8')>8192,'multibyte payload exceeds the former 8 KiB body limit');
    await page.locator('#draft').fill(message);
    await page.locator('#submit').click();
    assert.equal(requests.filter(r=>r.action==='send').length,0,'opening confirmation cannot send');
    assert.match(await page.locator('#recipient').textContent(),/Demo #equipo/);
    await page.locator('#cancel').click();
    assert.equal(requests.filter(r=>r.action==='send').length,0,'cancel cannot send');
    await page.locator('#submit').click(); await page.locator('#confirm').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.startsWith('Not confirmed.'));
    assert.equal(await page.locator('#draft').inputValue(),message);
    await page.locator('#submit').click(); await page.locator('#confirm').click();
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent==='Sent');
    const sends=requests.filter(r=>r.action==='send');assert.equal(sends.length,2);
    assert.equal(sends[0].body.idempotencyKey,sends[1].body.idempotencyKey,'an unconfirmed retry retains its delivery key');
    assert.equal(sends[0].body.replyTo,7);assert.equal(sends[0].body.chatId,'sample-chat');assert.equal(sends[0].body.text,message);assert.equal('parse_mode' in sends[0].body,false);
    assert.equal(await page.locator('#draft').inputValue(),'');
    for(const req of requests.filter(r=>r.method==='POST')) assert.equal(req.headers['x-icqgram-live'],'1');
    assert.ok(requests.filter(r=>r.action==='messages').every(r=>r.search==='?chatId=sample-chat'));
    await page.locator('#logout').click(); assert.equal(logoutCalls,0);
    await page.locator('#cancel').click(); assert.equal(logoutCalls,0);
    await page.locator('#logout').click(); await page.locator('#confirm').click();
    await page.waitForSelector('#login:not([hidden])');assert.equal(logoutCalls,1);
    const persisted=await page.evaluate(()=>({local:Object.keys(localStorage),session:Object.keys(sessionStorage)}));
    assert.deepEqual(persisted,{local:[],session:[]});
    configured=false;
    await page.goto(origin+'/icqgram-live/?lang=es');await page.waitForSelector('#retry:not([hidden])');
    assert.match(await page.locator('#status').textContent(),/aún no está configurado/);
    assert.equal(await page.locator('#login').isVisible(),false);
    assert.equal(await page.locator('#legacy').textContent(),'Usar Legacy');
    if(process.env.ICQGRAM_UI_SCREENSHOT) await page.screenshot({path:process.env.ICQGRAM_UI_SCREENSHOT.replace(/\.png$/,'-es-unconfigured.png')});
    assert.deepEqual(failures,[]);
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
});
