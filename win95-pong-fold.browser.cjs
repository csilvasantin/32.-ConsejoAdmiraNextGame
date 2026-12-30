const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {chromium}=require('playwright');
test('Win95 demo embeds shared Fold controller, resize keeps session, bilingual and isolated',async t=>{
  assert.ok(process.env.PONG_TV_ROOT,'set PONG_TV_ROOT to matching admira-tv checkout');
  const browser=await chromium.launch({headless:true,...(process.env.PONG_CHROME_CHANNEL?{channel:process.env.PONG_CHROME_CHANNEL}:{})});t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1200,height:1100}}),errors=[],apis=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url());if(u.pathname.includes('/api/'))apis.push(u.pathname);
    const root=u.hostname==='admira.tv'?process.env.PONG_TV_ROOT:__dirname;
    let file=path.join(root,u.pathname);if(u.pathname.endsWith('/'))file=path.join(file,'index.html');
    const type={'.html':'text/html','.js':'text/javascript','.css':'text/css'}[path.extname(file)]||'application/octet-stream';
    try{await route.fulfill({body:fs.readFileSync(file),contentType:type})}catch(_){await route.fulfill({status:404,body:''})}
  });
  await page.goto('https://www.admira.live/windows95/demo-pong-fold.html');
  const ctl=page.frameLocator('#controller');await ctl.locator('#accion').click();
  assert.equal(await ctl.locator('#accion').textContent(),'■ SOLTAR (vuelve la IA)');
  await page.locator('#unfolded').click();await page.waitForTimeout(150);
  assert.match(await ctl.locator('#layout').textContent(),/desplegado/);
  assert.equal(await ctl.locator('#accion').textContent(),'■ SOLTAR (vuelve la IA)');
  if(process.env.PONG_SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.PONG_SCREENSHOT_DIR,'win95-demo-fold-es.png')});
  await page.locator('#lang').click();await ctl.locator('#accion').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await ctl.locator('html').getAttribute('lang'),'en');
  assert.deepEqual(errors,[]);assert.deepEqual(apis,[]);
});
