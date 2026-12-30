/* Sample mode is local and never posts impressions. */
const $=id=>document.getElementById(id);
const T={es:{intro:'Impresiones de vídeo registradas por las pantallas del Pong Callao.',refresh:'Actualizar informe',demo:'Abrir demo',live:'Volver al informe',loading:'Consultando…',ok:'Informe privado · últimas 500 impresiones',empty:'Todavía no hay impresiones registradas.',error:'No se pudo consultar el informe. Comprueba el acceso y vuelve a intentarlo.',login:'Inicia sesión para consultar el informe.',sample:'SIMULACIÓN · datos de ejemplo. No confirma emisiones reales ni escribe en el informe.',video:'Punto con vídeo',retry:'Reintentar el último envío',card:'Punto con cartela de respaldo',cols:['Hora (Madrid)','Pantalla','Pieza','Punto','Marcador N/S'],note:'Una impresión por pantalla, punto y pieza. Se requiere vídeo visible en reproducción durante al menos un segundo. Las cartelas no cuentan. La confirmación del player no acredita que una persona mirara la pantalla.'},
en:{intro:'Video impressions reported by the Pong Callao screens.',refresh:'Refresh report',demo:'Open demo',live:'Return to report',loading:'Loading…',ok:'Private report · latest 500 impressions',empty:'No impressions recorded yet.',error:'Could not load the report. Check access and try again.',login:'Sign in to view the report.',sample:'SIMULATION · sample data. Does not confirm real playback or write to the report.',video:'Point with video',retry:'Retry the last submission',card:'Point with fallback card',cols:['Time (Madrid)','Screen','Piece','Point','Score N/S'],note:'One impression per screen, point and piece. Video must progress visibly for at least one second. Fallback cards do not count. A player receipt does not prove that a person watched the screen.'}};
const names={'admiranext01-b':'01V Palacio','admiranext05-b':'05V Fnac','p7-mupi':'Philips 07'};
const sampleOnly=document.documentElement.dataset.sampleOnly==='1';
let lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'es', sample=sampleOnly||new URLSearchParams(location.search).get('demo')==='1';
let rows=[],samples=new Map(),last=null,point=0,generation=0;
function render(){
  document.documentElement.lang=lang; $('lang').value=lang; const t=T[lang];
  for(const key of ['intro','refresh','video','retry','card','note'])$(key).textContent=t[key];
  $('demo').textContent=sampleOnly?(lang==='en'?'Open private report':'Abrir informe privado'):(sample?t.live:t.demo); $('samples').style.display=sample?'flex':'none';
  $('columns').replaceChildren(...t.cols.map(text=>{const el=document.createElement('th');el.textContent=text;return el;}));
  const data=sample?[...samples.values()].reverse():rows;
  $('rows').replaceChildren(...data.filter(x=>!$('screen').value||x.screen===$('screen').value).map(x=>{
    const tr=document.createElement('tr');
    for(const text of [new Date(x.at).toLocaleString(lang==='en'?'en-GB':'es-ES',{timeZone:'Europe/Madrid'}),names[x.screen],x.pieceId,x.pointId,`${x.scoreNorth} / ${x.scoreSouth}`]){const td=document.createElement('td');td.textContent=text;tr.append(td);}return tr;
  }));
  if(sample)$('status').textContent=t.sample;
}
async function load(){
  const own=++generation;render();if(sample)return;
  $('status').textContent=T[lang].loading;
  try{
    const r=await fetch('/api/pong-proof',{credentials:'same-origin',cache:'no-store'});
    if(own!==generation||sample)return;
    if(r.status===401){rows=[];render();$('status').textContent=T[lang].login;return;}
    if(!r.ok)throw Error('load');const d=await r.json();if(!d.ok||!Array.isArray(d.impressions))throw Error('load');
    if(own!==generation||sample)return;rows=d.impressions;render();$('status').textContent=T[lang][rows.length?'ok':'empty'];
  }catch(_){if(own!==generation||sample)return;rows=[];render();$('status').textContent=T[lang].error;}
}
function submitSample(x){if(x)samples.set(`${x.screen}|${x.pointId}|${x.pieceId}`,x);render();}
$('video').onclick=()=>{point++;last={screen:$('screen').value||Object.keys(names)[(point-1)%3],pointId:String(1798640000000+point*15000),pieceId:'sample-video-'+point,at:Date.now(),scoreNorth:point,scoreSouth:0};submitSample(last);};
$('retry').onclick=()=>submitSample(last);
$('card').onclick=()=>{point++;render();};
$('demo').onclick=()=>{if(sampleOnly){window.open('https://admira.studio/pong-proof/?lang='+lang,'_blank','noopener');return;}sample=!sample;rows=[];load();};
$('refresh').onclick=load;$('screen').onchange=render;$('lang').onchange=()=>{lang=$('lang').value;load();};load();
