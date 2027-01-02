import "./tools/canales-pruebas.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as D from "./win95-xpaceos-lib.mjs";
import { barraMando } from "./win95-xpaceos-mando.mjs";
import { planoParaAdaptador } from "./win95-xpaceos-adaptador.mjs";

const movil=D.catalogoMacStudio([])[0];
const medida={ancho:1280,alto:800};
const id="g-"+movil.id;
const inicial=D.anadirGemelo(D.disposicionInicial("navegador",medida),movil);

test("Rotar está junto a Playlist y es local, incluso sin señal del iPhone",()=>{
  assert.match(barraMando,/Playlist…<\/button><button [^>]*data-xo="rotar"[^>]*>Rotar<\/button>/);
  assert.doesNotMatch(barraMando,/data-mando="rotar"/);
  let valor;
  const storage={getItem:()=>valor,setItem:(_,s)=>valor=s};
  for(const automatico of [true,false]){
    let d={...inicial,automatico};
    for(const [w,h] of [[932,430],[430,932]]){
      d=D.girar(d,id);
      D.guardarDisposicion(storage,automatico?D.compactar(d):d);
      d=D.conNavegadorVivo(D.leerDisposicion(storage,"navegador"),medida);
      const e=d.elementos.find(x=>x.id===id);
      assert.equal(D.orientacionD(e),w>h?"horizontal":"vertical");
      assert.deepEqual(e.resolucion,movil.resolucion);
      assert.equal(D.solapan(...d.elementos),false);
      const pantalla=planoParaAdaptador(d).pantallas.find(x=>x.id===id);
      assert.deepEqual([pantalla.w,pantalla.h],[w,h]);
    }
  }
});

test("Chrome · rotar en LIVE y en la lupa conserva el mismo vídeo en marcha",async t=>{
  const chrome=[process.env.CHROME_PATH,"/usr/bin/google-chrome","/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p=>p&&existsSync(p));
  const {chromium}=await import("playwright-core").catch(()=>({}));
  if(!chrome||!chromium){
    if(process.env.XPACE_CHROME_REQUIRED)assert.fail("Falta Chrome o playwright-core");
    return t.skip("Requiere Chrome y playwright-core");
  }
  const browser=await chromium.launch({executablePath:chrome});
  t.after(()=>browser.close());
  const page=await browser.newPage();
  const errores=[];
  page.on("pageerror",e=>errores.push(e.message));
  // Solo los módulos y estilos de esta ventana. Ninguna conexión a Stock ni al player.
  const archivo=nombre=>readFileSync(new URL("./"+nombre,import.meta.url),"utf8");
  const html=archivo("windows95/index.html");
  const css=html.slice(html.indexOf("#xpw .body{"),html.indexOf("#trayAviso{"));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="http://localhost")return route.abort();
    if(url.pathname==="/")return route.fulfill({contentType:"text/html; charset=utf-8",
      body:'<style>'+css+'</style><div id="xpw"><div class="body"></div></div>'});
    if(!/^\/win95-[a-z0-9-]+\.mjs$/.test(url.pathname))return route.abort();
    return route.fulfill({contentType:"text/javascript; charset=utf-8",body:archivo(url.pathname.slice(1))});
  });
  await page.goto("http://localhost/");
  await page.evaluate(async({inicial,medida,movil})=>{
    const U=await import("/win95-xpaceos-ui.mjs");
    const D=await import("/win95-xpaceos-lib.mjs");
    D.guardarDisposicion(localStorage,inicial);
    const monitor={estado:"emitiendo",pieza:{id:"1795546027731-quqtz1",tipo:"video"}};
    window.ordenes=[];
    // Sustituir solo la fuente del vídeo por una cámara sintética con reloj real.
    const lienzo=document.createElement("canvas");
    lienzo.width=86;lienzo.height=186;
    const ctx=lienzo.getContext("2d");
    setInterval(()=>{ctx.fillStyle="red";ctx.fillRect(0,0,86,186);},40);
    const flujo=lienzo.captureStream(24);
    Object.defineProperty(HTMLVideoElement.prototype,"src",{set(){this.srcObject=flujo;}});
    U.pintar(document.querySelector(".body"),{activo:{id:"navegador"},lista:[],medida,storage:localStorage,live:true,
      fetch:async(url,op)=>{
        if(op.method==="POST"||url.includes("mando-iot"))window.ordenes.push(url);
        return Response.json(url.includes("/monitores")?{ok:true,monitores:{[movil.id]:monitor}}:{ok:true});
      }});
  },{inicial,medida,movil});
  const rotar=page.getByRole("button",{name:"Rotar",exact:true});
  await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0);
  assert.equal(await rotar.isDisabled(),true);
  await page.locator('[data-xo="destino"]').selectOption(id);
  const fila=page.locator('.xo-fila[data-el="'+id+'"]');
  for(const ampliado of [false,true]){
    if(ampliado)await page.locator('[data-xo="ampliar"]').click();
    await page.waitForFunction(()=>document.querySelector("video")?.currentTime>0);
    const video=await page.locator("video").elementHandle();
    await video.evaluate(v=>{
      window.cortes=[];
      for(const evento of ["pause","emptied","seeking","loadstart"])v.addEventListener(evento,()=>window.cortes.push(evento));
    });
    for(const giro of [true,false]){
      const inicio=await video.evaluate(v=>v.currentTime);
      await rotar.click();
      await page.waitForFunction(({v,inicio})=>v.currentTime>inicio,{v:video,inicio},{timeout:3000});
      assert.ok(await video.evaluate(v=>v===document.querySelector("video")&&v.isConnected&&!v.paused));
      assert.equal(await rotar.getAttribute("aria-pressed"),String(giro));
      assert.equal(await fila.locator("td").nth(9).innerText(),giro?"932×430":"430×932");
      assert.equal(await fila.locator("td").nth(10).innerText(),giro?"horizontal":"vertical");
      assert.equal(await page.locator(".xo-el.sel").evaluate(el=>el.offsetWidth>el.offsetHeight),giro);
      for(const el of [video,fila.locator("canvas")]){
        assert.equal(await el.evaluate(n=>getComputedStyle(n).transform!=="none"),giro);
        assert.ok(await el.evaluate(n=>{
          const a=n.getBoundingClientRect(),b=n.parentElement.getBoundingClientRect();
          return Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1;
        }));
      }
      assert.deepEqual(await page.evaluate(()=>[...window.cortes,...window.ordenes]),[]);
    }
  }
  assert.deepEqual(errores,[]);
});
