#!/usr/bin/env node
// Procesador permanente de formatos de Contenidos. Mac Studio, launchd com.admiranext.contenidos-formatos.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir();
const BASE = process.env.CONTENIDOS_FORMATOS_DIR || path.join(HOME, 'admira-tube', 'contenidos-formatos');
const DIR = path.join(BASE, 'trabajos');
const LOGDIR = path.join(HOME, 'Library', 'Logs', 'admira-contenidos-formatos');
const PROCESADOR = 'MacStudio';
const API = 'https://www.admira.live/api/win95/contenidos-procesador';
const FFMPEG = process.env.CONTENIDOS_FFMPEG || '/opt/homebrew/bin/ffmpeg';
const FFPROBE = process.env.CONTENIDOS_FFPROBE || '/opt/homebrew/bin/ffprobe';
const POLL = 5000;
const RETENCION = 7 * 24 * 60 * 60 * 1000;
const FORMATOS = {
  '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080],
  '4:5': [1080, 1350], '32:9': [3840, 1080],
};
fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
fs.mkdirSync(LOGDIR, { recursive: true });

function diaMadrid(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}
function horaMadrid(ms) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
}
let ultimaLimpieza = '';
function limpiarLogs() {
  const hoy = diaMadrid();
  if (ultimaLimpieza === hoy) return;
  ultimaLimpieza = hoy;
  // Se conservan los registros diarios de los últimos 7 días.
  const limite = diaMadrid(Date.now() - 6 * 24 * 60 * 60 * 1000);
  for (const f of fs.readdirSync(LOGDIR)) {
    const m = /^formatos-(\d{4}-\d{2}-\d{2})\.log$/.exec(f);
    const p = path.join(LOGDIR, f);
    if (m && m[1] < limite) fs.rmSync(p, { force: true });
    else if (f === 'launchd.log') {
      try { if (Date.now() - fs.statSync(p).mtimeMs > RETENCION || fs.statSync(p).size > 5 * 1024 * 1024) fs.truncateSync(p, 0); } catch {}
    }
  }
  for (const f of fs.readdirSync(DIR)) {
    const p = path.join(DIR, f);
    try { if (Date.now() - fs.statSync(p).mtimeMs > RETENCION) fs.rmSync(p, { recursive: true, force: true }); } catch {}
  }
}
function token() {
  const envFile = path.join(HOME, '.config', 'admira', 'contenidos-formatos.env');
  if (fs.existsSync(envFile)) {
    const m = /^CONTENIDOS_FORMATOS_TOKEN=(.+)$/m.exec(fs.readFileSync(envFile, 'utf8'));
    if (m && m[1].trim()) return m[1].trim();
  }
  return fs.readFileSync(path.join(HOME, '.config', 'admira', 'consumos-lecturas.token'), 'utf8').trim();
}
function log(mensaje, datos = {}) {
  try {
    limpiarLogs();
    let linea = JSON.stringify({ fecha: new Date().toISOString(), mensaje, ...datos });
    try { const t = token(); if (t) linea = linea.split(t).join('[oculto]'); } catch {}
    fs.appendFileSync(path.join(LOGDIR, 'formatos-' + diaMadrid() + '.log'), linea + '\n', { mode: 0o600 });
  } catch (e) { console.error('No se pudo escribir el registro:', e.code || 'error'); }
}
async function api(body) {
  const r = await fetch(body ? API : API + '?procesador=' + encodeURIComponent(PROCESADOR), {
    method: body ? 'POST' : 'GET',
    headers: { 'X-Council-Token': token(), accept: 'application/json', 'user-agent': 'Admira-Contenidos-MacStudio/1', ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify({ ...body, procesador: PROCESADOR }) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) {
    const e = new Error('API ' + r.status + ': ' + String(j.error || 'error').slice(0, 150));
    e.status = r.status;
    throw e;
  }
  return j;
}

async function stockItems() {
  const r = await fetch('https://stock.admira.store/stock/index.json?t=' + Date.now(), { headers: { 'user-agent': 'Mozilla/5.0' } });
  const d = await r.json();
  return Array.isArray(d) ? d : (d.items || []);
}

function probe(file) {
  const out = execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-show_entries', 'format=duration', '-of', 'json', file], { encoding: 'utf8', timeout: 60000 });
  const j = JSON.parse(out);
  const s = (j.streams || [])[0] || {};
  return { width: s.width, height: s.height, duration: Number(j.format && j.format.duration) || 0 };
}

let trabajoActual = null;
let ultimoProgreso = 0;
async function progreso(paso, extra = {}, forzar = true) {
  const j = trabajoActual;
  if (!j || !j.central) return;
  if (!forzar && Date.now() - ultimoProgreso < 2000) return;
  ultimoProgreso = Date.now();
  try { await api({ job: j.job, central: true, estado: 'procesando', paso, ...extra }); }
  catch (e) { log('no se pudo informar del progreso', { job: j.job, error: String(e.message || e).slice(0, 150) }); }
}

function ejecutarFfmpeg(args, duracion = 0) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, ['-progress', 'pipe:1', '-nostats', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', buf = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), 30 * 60 * 1000);
    child.stdout.on('data', d => {
      buf += d.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
        if (m && duracion > 0) {
          const frac = Math.max(0, Math.min(1, Number(m[1]) / 1e6 / duracion));
          progreso('generando', { progreso: 40 + Math.round(frac * 38) }, false).catch(() => {});
        }
      }
    });
    child.stderr.on('data', d => { err = (err + d.toString()).slice(-4000); });
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else { const e = new Error('ffmpeg terminó con código ' + code); e.stderr = err; reject(e); }
    });
  });
}

async function transformar(src, dst, formato, modo, imagen) {
  const [W, H] = FORMATOS[formato];
  const fondo = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2[bg];[0:v]scale=${W}:${H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p[v]`;
  const recorte = `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=yuv420p[v]`;
  const filtro = modo === 'recorte' ? recorte : fondo;
  const args = ['-y', '-i', src, '-filter_complex', filtro, '-map', '[v]'];
  if (imagen) args.push('-frames:v', '1', '-q:v', '3', dst);
  else args.push('-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', dst);
  let duracion = 0;
  if (!imagen) { try { duracion = probe(src).duration; } catch {} }
  await ejecutarFfmpeg(args, duracion);
}

function formatoVideo(w, h) {
  const ratio = w / h;
  const estandar = [[1080,1920],[1920,1080],[1080,1080],[1080,1350],[1350,1080],[1080,1440],[1440,1080],[1080,1620],[1620,1080],[3840,1080],[2520,1080],[1080,2520]];
  for (const [W,H] of estandar) if (Math.abs(Math.log((W/H)/ratio)) < 0.012) return [W,H];
  const par = n => Math.max(2, Math.round(n/2)*2);
  return w < h ? [1080, par(1080/ratio)] : [par(1080*ratio),1080];
}

function salidaVideo(out) {
  return ['-map','[v]','-frames:v','450','-t','15','-r','30','-c:v','libx264','-preset','veryfast','-crf','20',
    '-maxrate','8M','-bufsize','16M','-pix_fmt','yuv420p','-an','-video_track_timescale','15360','-movflags','+faststart',out];
}

function encuadre(input, output, W, H, dim, prefix) {
  const ratioOk = dim.width && dim.height && Math.abs(Math.log((dim.width/dim.height)/(W/H))) < 0.08;
  if (ratioOk) return [input + 'scale=' + W + ':' + H + ':force_original_aspect_ratio=increase,crop=' + W + ':' + H + ',setsar=1' + output];
  return [
    input + 'split=2[' + prefix + 'b0][' + prefix + 'f0]',
    '[' + prefix + 'b0]scale=' + W + ':' + H + ':force_original_aspect_ratio=increase,crop=' + W + ':' + H + ',boxblur=24:2[' + prefix + 'bg]',
    '[' + prefix + 'f0]scale=' + W + ':' + H + ':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2[' + prefix + 'fg]',
    '[' + prefix + 'bg][' + prefix + 'fg]overlay=(W-w)/2:(H-h)/2,setsar=1' + output,
  ];
}

async function animar(local, out, imagen, work) {
  let imagenLocal = local;
  if (!imagen) {
    imagenLocal = path.join(work, 'fotograma.jpg');
    execFileSync(FFMPEG, ['-y','-i',local,'-frames:v','1','-q:v','2',imagenLocal], {stdio:'pipe',timeout:60000});
  }
  const dim = probe(imagenLocal);
  if (!dim.width || !dim.height) throw new Error('no se pudo leer la imagen');
  const [W,H] = formatoVideo(dim.width,dim.height);
  const fps=30, n=449;
  const SW=Math.round(W*1.5/2)*2, SH=Math.round(H*1.5/2)*2;
  const e='(0.5-0.5*cos(PI*on/'+n+'))';
  const filtro=[
    '[0:v]split=2[a][b]',
    // Fondo difuminado que se desplaza en sentido contrario al primer plano.
    "[a]scale="+SW+":"+SH+":force_original_aspect_ratio=increase,crop="+SW+":"+SH+",boxblur=24:2,zoompan=z='1.16':x='(iw-iw/zoom)*"+e+"':y='(ih-ih/zoom)*(1-"+e+")':d=450:s="+W+"x"+H+":fps="+fps+"[bg]",
    // Primer plano con acercamiento suave; una máscara difusa deja ver el fondo en los bordes.
    "[b]scale="+SW+":"+SH+":force_original_aspect_ratio=increase,crop="+SW+":"+SH+",zoompan=z='1.01+0.11*"+e+"':x='(iw-iw/zoom)*(1-"+e+")':y='(ih-ih/zoom)/2':d=450:s="+W+"x"+H+":fps="+fps+",format=rgba[fg0]",
  ];
  const mask=path.join(work,'mascara.png');
  execFileSync(FFMPEG,['-y','-f','lavfi','-i',"color=c=white:s="+W+"x"+H+",format=gray,geq=lum='255*min(1,min(min(X,W-1-X)/(W*0.06),min(Y,H-1-Y)/(H*0.06)))'",'-frames:v','1',mask],{stdio:'pipe',timeout:60000});
  filtro.push('[1:v]format=gray,loop=loop=-1:size=1:start=0,setpts=N/(30*TB)[mask]');
  filtro.push('[fg0][mask]alphamerge=shortest=1[fg]');
  filtro.push('[bg][fg]overlay=0:0:shortest=1,setsar=1,format=yuv420p[v]');
  try {
    await ejecutarFfmpeg(['-y','-i',imagenLocal,'-i',mask,'-filter_complex',filtro.join(';'),...salidaVideo(out)],15);
  } finally {
    fs.rmSync(mask,{force:true});
    if(imagenLocal!==local) fs.rmSync(imagenLocal,{force:true});
  }
}

async function montarVideoIA(ia, local, out, work) {
  const src=probe(local), clip=probe(ia);
  if(!src.width||!src.height) throw new Error('no se pudo leer la imagen original');
  if(!clip.width||!clip.height||!clip.duration) throw new Error('no se pudo leer el vídeo generado');
  const [W,H]=formatoVideo(src.width,src.height);
  const filtros=[...encuadre('[0:v]','[base]',W,H,clip,'e')];
  const D=clip.duration;
  if(D>=14.95){
    filtros.push('[base]fps=30,trim=duration=15,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=1[v]');
  }else if(D>=6){
    // Un solo movimiento continuo: se ralentiza suavemente hasta completar 15 segundos.
    const factor=(15/D).toFixed(6);
    filtros.push('[base]setpts=(PTS-STARTPTS)*'+factor+',fps=30,tpad=stop_mode=clone:stop_duration=1[v]');
  }else{
    // Clips muy cortos: varios segmentos encadenados con fundidos cruzados.
    const X=Math.min(1,D/3);
    const count=Math.ceil((15-X)/(D-X));
    filtros.push('[base]fps=30,setpts=PTS-STARTPTS,split='+count+Array.from({length:count},(_,i)=>'[s'+i+']').join(''));
    let prev='s0';
    for(let i=0;i<count;i++) filtros.push('[s'+i+']fps=30,settb=AVTB[n'+i+']');
    prev='n0';
    for(let i=1;i<count;i++){
      const next=i===count-1?'chain':'x'+i;
      filtros.push('['+prev+'][n'+i+']xfade=transition=fade:duration='+X.toFixed(3)+':offset='+(i*(D-X)).toFixed(3)+'['+next+']');
      prev=next;
    }
    filtros.push('['+prev+']tpad=stop_mode=clone:stop_duration=1[v]');
  }
  await ejecutarFfmpeg(['-y','-i',ia,'-filter_complex',filtros.join(';'),...salidaVideo(out)],15);
}

async function descargarClipIA(job, dest) {
  const u=API+'?clip='+encodeURIComponent(job.job)+'&procesador='+encodeURIComponent(PROCESADOR);
  const r=await fetch(u,{headers:{'X-Council-Token':token(),'user-agent':'Admira-Contenidos-MacStudio/1'},signal:AbortSignal.timeout(120000)});
  if(!r.ok) throw new Error('no se pudo descargar el clip generado: API '+r.status);
  fs.writeFileSync(dest,Buffer.from(await r.arrayBuffer()));
}

async function enviarAnimacion(job, out) {
  const buf = fs.readFileSync(out);
  if (buf.length > 20 * 1024 * 1024) throw new Error('la animación supera el tamaño máximo');
  const u = API + '?archivo=' + encodeURIComponent(job.job) + '&procesador=' + encodeURIComponent(PROCESADOR);
  const r = await fetch(u, {
    method: 'POST',
    headers: { 'X-Council-Token': token(), accept: 'application/json', 'content-type': 'video/mp4', 'user-agent': 'Admira-Contenidos-MacStudio/1' },
    body: buf, signal: AbortSignal.timeout(120000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error('API ' + r.status + ': ' + String(j.error || 'error').slice(0, 180));
  return j.trabajo || {};
}

async function publicar(file, meta) {
  const buf = fs.readFileSync(file);
  const body = {
    type: meta.type,
    motor: 'adaptador',
    prompt: 'Adaptación · formato ' + meta.formato + ' · ' + meta.modo + ' · origen ' + meta.origen,
    title: meta.title,
    comment: 'Transformado desde Contenidos. Origen ' + meta.origen + '. Formato ' + meta.formato + '. Modo ' + meta.modo + '.',
    mime: meta.type === 'image' ? 'image/jpeg' : 'video/mp4',
    tags: ['formato-' + meta.formato, 'derivado-de-' + meta.origen, 'formato-alterno', meta.modo === 'recorte' ? 'recorte' : 'fondo-desenfocado', 'adaptacion'],
    dimensions: { width: meta.width, height: meta.height },
  };
  if (meta.duration) body.durationSeconds = Math.round(meta.duration);
  if (buf.length <= 7 * 1024 * 1024) {
    body.base64 = buf.toString('base64');
  } else {
    const init = await fetch('https://api.admira.store/stock/upload/init', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify({ mime: body.mime, size: buf.length }) });
    const ini = await init.json();
    if (!init.ok) throw new Error('upload init ' + init.status + ' ' + JSON.stringify(ini).slice(0, 200));
    const partSize = 5 * 1024 * 1024;
    const parts = [];
    let n = 1;
    for (let off = 0; off < buf.length; off += partSize, n++) {
      const chunk = buf.subarray(off, Math.min(buf.length, off + partSize));
      const u = 'https://api.admira.store/stock/upload/part?key=' + encodeURIComponent(ini.key) + '&uploadId=' + encodeURIComponent(ini.uploadId) + '&n=' + n;
      const pr = await fetch(u, { method: 'PUT', headers: { 'user-agent': 'Mozilla/5.0' }, body: chunk });
      const pj = await pr.json().catch(() => ({}));
      if (!pr.ok) throw new Error('part ' + pr.status);
      parts.push({ partNumber: n, etag: pj.etag || pj.ETag });
    }
    const comp = await fetch('https://api.admira.store/stock/upload/complete', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify({ key: ini.key, uploadId: ini.uploadId, parts }) });
    if (!comp.ok) throw new Error('complete ' + comp.status);
    body.r2Staged = ini.key;
  }
  const r = await fetch('https://api.admira.store/stock/publish', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('publish ' + r.status + ' ' + JSON.stringify(j).slice(0, 300));
  return j;
}



function diarioPath(job) { return path.join(DIR, job, 'estado.json'); }
function guardarDiario(job, data) {
  const p = diarioPath(job);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p + '.tmp', JSON.stringify(data), { mode: 0o600 });
  fs.renameSync(p + '.tmp', p);
}
function leerDiario(job) {
  try { return JSON.parse(fs.readFileSync(diarioPath(job), 'utf8')); } catch { return null; }
}
const modoTag = (modo) => modo === 'recorte' ? 'recorte' : 'fondo-desenfocado';
function yaPublicada(items, job) {
  return items.find(x => x && Array.isArray(x.tags) && x.motor === 'adaptador'
    && x.tags.includes('derivado-de-' + job.pieza)
    && x.tags.includes('formato-' + job.formato)
    && x.tags.includes(modoTag(job.modo)));
}
function resultadoDe(pieza, dim) {
  const ms = Date.parse(pieza.createdAt || '') || Date.now();
  return {
    job: null, estado: 'hecha', resultado: pieza.id, num: pieza.num || null,
    ancho: dim.width, alto: dim.height,
    elemento: {
      titulo: pieza.title || '', medio: pieza.type === 'image' ? 'imagen' : 'video',
      dia: diaMadrid(ms), hora: horaMadrid(ms),
      url: pieza.url || ('https://stock.admira.store/stock/' + pieza.id + '/asset.' + (pieza.type === 'image' ? 'jpg' : 'mp4')),
    },
  };
}
async function procesar(job) {
  const previo = leerDiario(job.job);
  if (previo && previo.estado === 'hecha') return previo;
  await progreso('analizando');
  if (job.op === 'animacion') return procesarAnimacion(job);
  if (!FORMATOS[job.formato] || !['fondo', 'recorte'].includes(job.modo)) throw new Error('formato o modo no válido');
  const items = await stockItems();
  const src = items.find(x => x && x.id === job.pieza);
  if (!src) throw new Error('pieza no encontrada');
  if (src.privado === true) throw new Error('la pieza es privada');
  const imagen = src.type === 'image' || String(src.mime || '').startsWith('image/');
  const video = src.type === 'video' || String(src.mime || '').startsWith('video/');
  if (!imagen && !video) throw new Error('solo se pueden transformar imágenes y vídeos');
  const size = FORMATOS[job.formato];
  const existente = yaPublicada(items, job);
  if (existente) {
    const res = { ...resultadoDe(existente, { width: Number(existente.ancho || existente.width) || size[0], height: Number(existente.alto || existente.height) || size[1] }), job: job.job };
    guardarDiario(job.job, res);
    return res;
  }
  const work = path.join(DIR, job.job);
  fs.mkdirSync(work, { recursive: true });
  const local = path.join(work, 'origen');
  const out = path.join(work, imagen ? 'salida.jpg' : 'salida.mp4');
  const url = src.url || ('https://stock.admira.store/stock/' + src.id + '/asset.' + (src.ext || (imagen ? 'jpg' : 'mp4')));
  if (!String(url).startsWith('https://stock.admira.store/') && !String(url).startsWith('https://api.admira.store/')) throw new Error('origen de descarga no admitido');
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('descarga ' + r.status);
  fs.writeFileSync(local, Buffer.from(await r.arrayBuffer()));
  await progreso('estilo', { estiloNombre: job.formato + (job.modo === 'recorte' ? ' · recortar' : ' · rellenar con fondo') });
  await progreso('generando');
  await transformar(local, out, job.formato, job.modo, imagen);
  const dim = probe(out);
  if (dim.width !== size[0] || dim.height !== size[1]) throw new Error('dimensiones de salida incorrectas');
  const etiqueta = job.formato + (job.modo === 'recorte' ? ' · recorte' : ' · fondo');
  const title = (src.title || src.id) + ' · ' + etiqueta;
  await progreso('subiendo');
  const pub = await publicar(out, { type: imagen ? 'image' : 'video', formato: job.formato, modo: job.modo, origen: src.id, title, width: dim.width, height: dim.height, duration: imagen ? 0 : dim.duration });
  const it = pub.item || pub.meta || pub;
  const nuevo = pub.id || pub.item?.id || pub.meta?.id;
  if (!nuevo) throw new Error('Stock no devolvió el identificador de la nueva pieza');
  const pieza = { id: nuevo, num: pub.num || it.num || null, title: it.title || title, type: imagen ? 'image' : 'video', createdAt: it.createdAt || new Date().toISOString(), url: pub.url || it.url || '' };
  if (!String(pieza.url).startsWith('https://stock.admira.store/stock/')) pieza.url = '';
  const res = { ...resultadoDe(pieza, dim), job: job.job };
  guardarDiario(job.job, res);
  for (const f of [local, out]) fs.rmSync(f, { force: true });
  return res;
}
async function procesarAnimacion(job) {
  const items = await stockItems();
  const src = items.find(x => x && x.id === job.pieza);
  if (!src) throw new Error('pieza no encontrada');
  if (src.privado === true) throw new Error('la pieza es privada');
  const imagen = src.type === 'image' || String(src.mime || '').startsWith('image/');
  const video = src.type === 'video' || String(src.mime || '').startsWith('video/');
  if (!imagen && !video) throw new Error('solo se pueden animar imágenes y vídeos');
  const work = path.join(DIR, job.job);
  fs.mkdirSync(work, { recursive: true });
  const local = path.join(work, 'origen');
  const out = path.join(work, 'animacion.mp4');
  const url = src.url || ('https://stock.admira.store/stock/' + src.id + '/asset.' + (src.ext || (imagen ? 'jpg' : 'mp4')));
  if (!String(url).startsWith('https://stock.admira.store/') && !String(url).startsWith('https://api.admira.store/')) throw new Error('origen de descarga no admitido');
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('descarga ' + r.status);
  fs.writeFileSync(local, Buffer.from(await r.arrayBuffer()));
  const ia = path.join(work, 'clip-ia.mp4');
  try {
    if (job.clipIA) {
      await descargarClipIA(job, ia);
      await progreso('generando', { progreso: 65, estiloNombre: 'movimiento del contenido · 15 s' });
      try { await montarVideoIA(ia, local, out, work); }
      catch (e) {
        log('fallo al montar el clip de IA; se usa animación alternativa', { job: job.job, error: String(e.message || e).slice(0, 150) });
        throw e;
      }
    } else {
      await progreso('estilo', { estiloNombre: 'Ken Burns con paralaje · 15 s' });
      await progreso('generando');
      await animar(local, out, imagen, work);
    }
    const dim = probe(out);
    const srcDim = imagen ? probe(local) : probe(out);
    const esperado = formatoVideo(srcDim.width, srcDim.height);
    if (Math.abs(dim.duration - 15) > 0.05) throw new Error('duración de vídeo incorrecta: ' + dim.duration);
    if (dim.width !== esperado[0] || dim.height !== esperado[1]) throw new Error('dimensiones de vídeo incorrectas');
    await progreso('subiendo');
    const t = await enviarAnimacion(job, out);
    const res = { job: job.job, estado: t.estado || 'hecha', resultado: t.resultado || null, num: t.num || null, ancho: dim.width, alto: dim.height, enviado: true };
    if (res.estado === 'hecha') guardarDiario(job.job, res);
    for (const f of [local, out, ia]) fs.rmSync(f, { force: true });
    return res;
  } catch (e) {
    throw e;
  }
}

let parando = false;
let ocupado = false;
const pendientesInforme = new Map();

async function informar(informe) {
  pendientesInforme.set(informe.job, informe);
  await api(informe);
  pendientesInforme.delete(informe.job);
}

async function ciclo() {
  for (const informe of [...pendientesInforme.values()]) await informar(informe);
  const { trabajos } = await api();
  for (const job of trabajos || []) {
    if (parando) break;
    if (!job || !/^[A-Za-z0-9_.:-]{3,160}$/.test(String(job.job || '')) || job.job.includes('..')) continue;
    ocupado = true;
    try {
      try { await api({ job: job.job, estado: 'procesando', ...(job.central ? { central: true, reclamar: true } : {}) }); }
      catch (e) { if (e.status === 409) continue; throw e; }
      trabajoActual = job;
      log(job.estado === 'procesando' ? 'reanudando trabajo' : 'procesando trabajo', { job: job.job, pieza: job.pieza, formato: job.formato, modo: job.modo });
      let informe;
      try { informe = await procesar(job); }
      catch (e) {
        const detail = e && e.stderr ? String(e.stderr).trim().split('\n').slice(-2).join(' ') : '';
        informe = { job: job.job, estado: 'error', error: String((e && e.message || e) + (detail ? ' · ' + detail : '')).slice(0, 300) };
      }
      if (job.central) informe = { ...informe, central: true };
      if (!informe.enviado) await informar(informe);
      log('trabajo terminado', { job: job.job, estado: informe.estado, resultado: informe.resultado || null, num: informe.num || null, ancho: informe.ancho || null, alto: informe.alto || null, error: informe.error || null });
    } finally { trabajoActual = null; ocupado = false; }
  }
}

async function main() {
  if (process.argv.includes('--comprobar')) {
    const q = await api();
    console.log(JSON.stringify({ ok: true, trabajos: (q.trabajos || []).length }));
    return;
  }
  log('procesador iniciado', { pid: process.pid, procesador: PROCESADOR });
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
    parando = true;
    log('parada solicitada', { senal: sig, ocupado });
    // Si estaba procesando, el siguiente arranque recupera el trabajo y comprueba si ya se publicó.
    process.exit(0);
  });
  let ultimoError = '';
  while (!parando) {
    try {
      await ciclo();
      if (ultimoError) { log('conexión recuperada'); ultimoError = ''; }
    } catch (e) {
      const msg = String(e && e.message || e).slice(0, 300);
      if (msg !== ultimoError) log('error en la cola', { error: msg });
      ultimoError = msg;
    }
    if (process.argv.includes('--once')) break;
    await new Promise(r => setTimeout(r, POLL));
  }
}
main().catch(e => { log('error fatal', { error: String(e && e.message || e).slice(0, 300) }); console.error(String(e && e.message || e).slice(0, 300)); process.exit(1); });
