import test from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { googleSearchUrl, resolveBrowserTarget } from "./win95-netscape-embed-lib.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(root, "windows95/index.html"), "utf8");

test("menú Inicio: Programas se rellenan al vuelo, se pueden seleccionar y abren de verdad", () => {
  assert.match(html, /function startPrograms\(\)/);
  assert.match(html, /function showStartSub\(/);
  assert.match(html, /function fillStartSub\(/);
  assert.match(html, /\.mi:hover/);
  assert.match(html, /#sub\{[^}]*min-width:\s*248px/);
  assert.match(html, /pointer-events:\s*auto/);
  for (const id of [
    "readme",
    "amp",
    "browser",
    "p2p",
    "media",
    "inbox",
    "director",
    "dacli",
    "cdx",
  ]) {
    assert.match(html, new RegExp(`id:'${id}'`));
  }
  assert.match(html, /setAttribute\('data-app',app\)/);
  assert.match(html, /it\.addEventListener\('click'/);
  assert.match(html, /mouseenter/);
  // cada entrada del menú hace algo real
  assert.doesNotMatch(html, /openFindDialog\(\)/);
  assert.match(html, /openDeskFindDialog\(\)/);
  assert.match(html, /openHelp\(\)/);
  assert.match(html, /openRunDlg\(\)/);
  assert.match(html, /openShutdownDlg\(\)/);
  assert.match(html, /showStartSub\('docs'/);
  assert.match(html, /showStartSub\('settings'/);
  assert.doesNotMatch(html, /Buscando «el futuro»/);
});

test("Inicio abre una única búsqueda local y conserva la barra independiente de Netscape", () => {
  assert.match(html, /id="mi-find"><span data-ico="startFind"><\/span><span>Buscar en este ordenador<\/span><\/button>/);
  assert.doesNotMatch(html, /id="findw"|En Internet\.\.\.|id="findQ"|openInternetSearch|showStartSub\('find'/);
  assert.match(html, /qs\('#mi-find'\)\.addEventListener\('click',function\(\)\{ closeStart\(\); openDeskFindDialog\(\)/);
  assert.match(html, /input\.addEventListener\('input',runDeskFind\)/);
  assert.match(html, /if\(first&&!e\.repeat\) first\.click\(\)/);
  assert.match(html, /function brGoogleSearchUrl\(/);
  assert.match(html, /brPaginaBusqueda\(q\)\{\s*return brPaginaWeb\(brGoogleSearchUrl\(q\)\)/);
  assert.match(html, /googleSearchUrl/);
  assert.match(html, /aspect==='page'/);
  assert.match(html, /#brPage \.embpage/);
  assert.equal(googleSearchUrl("admira next"), "https://www.google.com/search?igu=1&q=admira%20next");
  const t = resolveBrowserTarget("https://www.google.com/search?q=windows+95");
  assert.equal(t.kind, "embed");
  assert.equal(t.provider, "google");
  assert.match(t.src, /igu=1/);
  // ayuda abre /help/ en el Navigator, no un chiste
  assert.match(html, /openHelp\(\)\{[\s\S]*?\/help\//);
});

test("Admira Director: CD de Director 5, Programas, ventana con ainimation y pantalla completa", () => {
  assert.match(html, /director:'icons\/director-96\.png/);
  assert.match(html, /director:\{left:82,top:68\}/);
  assert.match(html, /\['director','Admira Director'\]/);
  assert.match(html, /id:'director'[\s\S]*?label:'Admira Director'/);
  assert.match(html, /case 'director': openAdmiraDirector\(\)/);
  assert.match(html, /id="dirw"/);
  assert.match(html, /<span class="t">Admira Director<\/span>/);
  assert.match(html, /id="dirFs"/);
  assert.match(html, /function directorFullscreen\(\)/);
  assert.match(html, /requestFullscreen/);
  assert.match(
    html,
    /ADMIRA_DIRECTOR_URL='https:\/\/www\.ainimation\.studio\/studio\.html\?lang=es'/
  );
  assert.match(html, /k==='amp'\|\|k==='director'/);
  assert.doesNotMatch(html, /Macromedia Director/);
  // no pisa el puente postMessage DIRECTOR
  assert.match(html, /function directorEnviar\(|\bDIRECTOR\b/);
  assert.doesNotMatch(html, /DIRECTOR\s*=\s*openAdmiraDirector/);
  for (const f of ["director-16.png", "director-32.png", "director-48.png", "director-64.png", "director-96.png", "director-32.webp", "director-96.webp"]) {
    assert.ok(existsSync(join(root, "windows95/icons", f)), f);
  }
});

function busqueda() {
  const calls = [];
  const ctx=vm.createContext({
    CONFIG:{names:{player:'Winamp',media:'Admira Media Player',browser:'Netscape',p2p:'Napster'}},
    HIDDEN:{oculto:true},TRASH:[{def:{id:'borrada'}}],APPST:{},
    ICON_DEFS:[{id:'amp',label:'Winamp',kind:'app',app:'amp'}],
    FS:{
      f:{id:'f',kind:'folder',name:'Descargas'},
      sub:{id:'sub',kind:'folder',name:'Música',parent:'f'},
      a:{id:'a',kind:'media',name:'Concierto.mp4',parent:'sub'},
      b:{id:'b',kind:'doc',name:'Concierto.txt',parent:'f'},
      l:{id:'l',kind:'shortcut',name:'Atajo XpaceOS'},
      oculto:{id:'oculto',kind:'doc',name:'Oculto.txt'},
      borrada:{id:'borrada',kind:'folder',name:'Carpeta borrada'},
      borrado:{id:'borrado',kind:'doc',name:'Borrado.txt',parent:'borrada'}
    },
    REMOTE:{r:{id:'r',kind:'doc',name:'Resumen de sesión.txt',parent:'f'}},
    fsParent:d=>d.parent||null,openMyPcSpecial:()=>false,openXpacio:()=>calls.push('XpaceOS'),
    openMediaFile:d=>calls.push(d.id),openDoc:id=>calls.push(id),openShortcut:d=>calls.push(d.id),
    openFolder:id=>calls.push(id),openApp:id=>calls.push(id),
    presentacionesLista:()=>[{id:'p',label:'Recap'}],openPresentacion:id=>calls.push(id),
    startDemoShortcuts:()=>[],openStartDemo:()=>assert.fail('No debe abrir una demo'),
  });
  const extract=(start,end)=>{
    const a=html.indexOf('function '+start+'('),b=html.indexOf(end,a);
    assert.ok(a>=0&&b>a,start);
    return html.slice(a,b);
  };
  vm.runInContext([
    extract('plainName','\n'),extract('atajoDemoNombreVisible','function addIcon('),
    extract('openIcon','function wireIcon('),extract('folderPathIds','function folderPathLabel('),
    extract('folderPathLabel','\n}')+'\n}',
    extract('startPrograms','/* Hackeo'),extract('deskFindMatches','function openDeskFindDialog')
  ].join('\n'),ctx);
  return {ctx,calls,find:q=>ctx.deskFindMatches(q)};
}

test('XpaceOS se abre desde Programas incluso sin icono. Ordena coincidencias, sin duplicar aplicaciones',()=>{
  const {find,calls}=busqueda();
  assert.equal(find('  xPACEos  ')[0].name,'XpaceOS');
  find('Xpace OS')[0].open();
  find('atajo')[0].open();
  assert.equal(find('Winamp').length,1);
  find('winamp')[0].open();
  find('recap')[0].open();
  assert.deepEqual(calls,['XpaceOS','l','amp','p']);
  assert.equal(find('   ').length,0);
});
test('Nombres parciales y extensiones en carpetas cerradas. Respeta las bajas y se actualiza al renombrar',()=>{
  const {find,calls,ctx}=busqueda();
  const video=find('.mp4')[0];
  assert.ok(video.place.endsWith('Descargas\\Música'));
  video.open();find('musica')[0].open();find('sesion')[0].open();find('concierto.txt')[0].open();
  assert.deepEqual(calls,['a','sub','r','b']);
  assert.equal(find('borrad').length,0);
  assert.equal(find('oculto').length,0);
  ctx.FS.b.name='Nuevo.txt';
  assert.equal(find('Concierto.txt').length,0);
  assert.equal(find('nuevo')[0].name,'Nuevo.txt');
  for(let i=0;i<20;i++)ctx.FS['file'+i]={id:'file'+i,kind:'doc',name:'Resumen '+i+'.txt'};
  assert.equal(find('resumen').length,21);
});
