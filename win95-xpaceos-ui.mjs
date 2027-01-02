import { contextoMix, esIdEmision, dispositivoMix } from "./win95-xpaceos-mix.mjs";
import { distribuir, finalizar, enlaceFold, reabrirFold } from "./win95-xpaceos-proyeccion.mjs?v=20261226-wall1";
/**
 * win95-xpaceos-ui.mjs — Ventana XpaceOS de Win95: disposición de los elementos como en
 * «Pantallas» de macOS / «Configuración de pantalla» de Windows (Carlos, 13-12-2026 16:32).
 * Rectángulos a escala de su resolución, con nombre y número; se arrastran con imán a los bordes de
 * los vecinos; uno es el principal; se giran y se quitan; «Añadir elemento…» lista los gemelos de
 * ainimation.studio; «Configuración básica» = este navegador + iPhone Duo + Samsung Galaxy Z Fold 8.
 * La lógica pura está en /win95-xpaceos-lib.mjs. Aquí solo hay DOM.
 */
import { canalProtector, usaCanalLocal, pintarSalidaLocal, salidaLocal } from "./win95-xpaceos-protector.mjs?v=20261218-protector2";
import { montarEspejo } from "./win95-xpaceos-espejo.mjs?v=20261214-iot9";
import { descripcion, enlaceGemelo, tipoArranque, instruccionLocal, solicitarArranque, resultadoArranque } from "./win95-xpaceos-acciones.mjs?v=20261214-iot9";
import { IOT,avancePieza,usarLista,pararLista,descargar,claveSalida,acuses } from "./win95-xpaceos-lista.mjs?v=20261214-iot9";
import { cabecera,columnas,ordenar,escribirFila,resumenFila,estadoTintaVisible,conservarTinta,celdaPrevio,actualizarMiniaturas } from "./win95-xpaceos-hoja.mjs?v=20261230-prev1";
import { montarMedidas } from "./win95-xpaceos-medidas.mjs?v=20261229-mando1";
import { enlaceSalida } from "./win95-xpaceos-mural.mjs?v=20261218-protector2";
import { limpiarPrevios, pintarPrevios, fuenteDisponible } from "./win95-xpaceos-live.mjs?v=20261226-audio1";
import { barraMando, montarMando, actualizarMando, cerrarMando, cerrarMenuContextual, callar } from "./win95-xpaceos-mando.mjs?v=20270102-custom1";
import { planoParaAdaptador, enlaceAdaptador } from "./win95-xpaceos-adaptador.mjs?v=20261229-mando1";
import { PUENTE_FISICO, enlacePlayer, urlVentanaTelefono } from "./win95-xpaceos-menu-lib.mjs?v=20261226-menu2";
import * as D from "./win95-xpaceos-lib.mjs?v=20270102-foldphones";
import { screensaverDe } from "./win95-xpaceos-screensaver.mjs?v=20261231-ss1";
import { clavePrevioPantalla, arrancarPlaneta, pararPlaneta, pintarPlaneta, esPlaneta, pintarPrevioPlaneta, pintarPrevioOtros, refrescarPlaneta } from "./win95-xpaceos-planeta.mjs?v=20270102-despertar1";
import * as EQ from "./win95-xpaceos-esquinas.mjs?v=20261228-renombrar1";
import * as PL from "./win95-xpaceos-plantilla.mjs?v=20261228-renombrar1";
import * as MC from "./win95-xpaceos-modos-contenido.mjs?v=20261229-mando1";
import * as DISP from "./win95-xpaceos-disponibilidad.mjs?v=20261229-mando1";
import * as EM from "./win95-xpaceos-emision-lib.mjs?v=20261230-pl1";
import { controlesRemoto, pintarRemoto, abrirHashtags } from "./win95-xpaceos-mando-planeta.mjs?v=20261229-mando1";
import { enviarEmision, consultarEmision } from "./win95-xpaceos-emision.mjs?v=20261229-mando1";
import { montarArrastre, desactivarArrastre } from "./win95-xpaceos-arrastrar.mjs?v=20270101-amp-en";
import { montarAudio, pintarIconosAudio, opcionesAudioVertical } from "./win95-xpaceos-audio-vertical.mjs?v=20261231-previo-limpio";

import { datosNavegadorFoldPhones, asociarFoldPhones, montarFoldPhones, pararFoldPhones, estadoTextoFoldPhones, abrirFichaFoldPhones, abrirInstruccionFoldPhones, abrirRemotarFoldPhones, enviarOrdenFoldPhones } from "./win95-foldphones-ui.mjs?v=20270102-custom1";
import { esFoldPhones, pintarPrevioFoldPhones } from "./win95-foldphones-previo.mjs?v=20270102-fp-previo";
import { montarCustom, soltarCustom } from "./win95-xpaceos-custom-ui.mjs?v=20270102-custom1";
const esEmision = (ctx) => esIdEmision(ctx?.activo?.id);
const S = { orden:"numero",dir:1,disp: {}, sel: null, multi: null, selVacia: false, previo: false, editandoPuntos: null, completa: false, gem: null, cargando: null, pop: false, aviso: "" };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const resTxt = (el) => { const t = D.tamano(el); return t.desconocido ? "resolución desconocida" : t.w + "×" + t.h; };
const panelTxt = (e) => e.estadoFold === "cerrado" ? "Cerrado · exterior" : e.estadoFold === "abierto" ? "Abierto · interior" : "";
const ETQ = { pantalla: "Pantalla", taza: "Taza", movil: "Móvil", tablet: "Tablet", reloj: "Reloj", teclado: "Teclado", ventilador: "Ventilador", grupo: "Grupo", otro: "Otro" };

const ETIQUETAS = { emitiendo:"Online · En emisión", pausa:"Online · En pausa", conectado:"Online · Sin previo", desconectado:"Offline", desconocido:"Sin datos", gemelo:"GIF · Sin confirmar", ultimo:"Última imagen · Sin confirmar" };
const ESCRITORIO = "admira-win95-monitores-macstudio";
let vista = null;

function version() {
  const marca = document.querySelector?.('meta[name="admiranext-version"]')?.content || "";
  const sello = marca.match(/v\.(\d{2})\.(\d{2})\.\d{2}(\d{2})\.(r\d+)/);
  return sello ? "Admira v." + [sello[3], sello[2], sello[1], sello[4]].join(".") : "";
}

function guardarPreferencias(v) {
  try { v.ctx.storage?.setItem(ESCRITORIO, JSON.stringify({ detectar: v.detectar, ocultos: v.ocultos, live:v.live })); } catch {}
}

let dejarMedidas;
function sincronizarVentanasTelefonos(v, d) {
  const sync = v?.ctx?.sincronizarVentanasTelefonos;
  if (typeof sync !== "function") return;
  const mapa = {};
  const origen = typeof location !== "undefined" && location?.origin ? location.origin : "";
  const gemelosActuales = S.gem?.gemelos || [];
  for (const e of (d?.elementos || [])) {
    const clave = e.gemelo || e.id;
    const urlBase = enlacePlayer(gemelosActuales, e.gemelo);
    const url = urlVentanaTelefono({
      elemento: e,
      disp: d,
      modo: v.modo,
      fuente: v.fuente,
      avance: v.avance || 0,
      protector: v.tv?.canal || "",
      urlBase,
      origen
    });
    if (url) mapa[clave] = { url, urlBase, modo: v.modo || "", fuente: v.fuente || "" };
  }
  sync(mapa);
}

export function cerrarMonitores() {
  soltarCustom(true);
  dejarMedidas?.();dejarMedidas=null;
  if (!vista) return;
  pararFoldPhones(vista);
  vista.ctx?.sincronizarVentanasTelefonos?.({});
  detenerCanal(vista);
  cerrarMando(vista);
  finalizar(vista);
  vista.gemeloAbierto?.close();
  for (const pedido of vista.arranques.values()) pedido.control.abort();
  pararLista(vista);
  clearInterval(vista.relojEspejo);
  clearTimeout(vista.timerWeb);
  clearTimeout(vista.timer);
  vista.peticion?.abort();
  for (const tarea of Object.values(vista.iot)) { clearTimeout(tarea.timer); tarea.abort?.abort(); }
  document.removeEventListener("visibilitychange", vista.visibilidad);
  limpiarPrevios(vista);
  pararPlaneta(vista);
  vista = null;
}

function observar(cuerpo, ctx, d) {
  if (!cuerpo.isConnected) return;
  if (vista && (vista.cuerpo !== cuerpo || vista.ctx.activo.id !== ctx.activo.id)) cerrarMonitores();
  if (vista) { vista.ctx = ctx; return; }
  let prefs;
  try { prefs = JSON.parse(ctx.storage?.getItem(ESCRITORIO) || "null"); } catch {}
  const detectar = ctx.activo.id === "navegador" && (ctx.macStudio || prefs?.detectar === true);
  if (!detectar && !(ctx.protector && ctx.activo.id==="navegador") && !esEmision(ctx) && !d.elementos.some((e) => D.EQUIPOS.includes(e.gemelo))) return;
  const v = vista = { cuerpo, ctx, detectar, ocultos: Array.isArray(prefs?.ocultos) ? prefs.ocultos : [], datos: null,
    arranques:new Map(), avisoOrden:"", previos: new Map(), live: ctx.live ?? prefs?.live ?? true, muestra: 0, iot:{}, modo:"", fuente:"", lupa:null };
  v.visibilidad = () => { if (document.hidden) {callar(v);limpiarPrevios(v);} else { consultar(v); secundarios(v); } };
  document.addEventListener("visibilitychange", v.visibilidad);
  // El escritorio cambia aunque no haya red o LIVE esté desactivado.
  v.relojEspejo=setInterval(()=>{
    if(v!==vista || !cuerpo.isConnected){callar(v);clearInterval(v.relojEspejo);return;}
    if(v.escucha&&(document.hidden||cuerpo.closest("#xpw")?.style.display==="none"))callar(v);
    if(!document.hidden && !v.arrastrando && cuerpo.offsetWidth) {
      if(!v.lupa) v.espejo?.();
      actualizarMiniaturas(v);
    }
  },1000);
  v.relojEspejo.unref?.();
  if (detectar && ctx.macStudio && !prefs?.detectar) guardarPreferencias(vista);
  if (esEmision(ctx)) arrancarPlaneta(v, () => { if (vista === v && cuerpo.isConnected) { pintarPlaneta(cuerpo, disposicion(v.ctx), v); pintarPrevio(cuerpo, v.ctx); pintarRemoto(v.planeta, cuerpo, v.ctx.fetch || fetch, S.sel || null); } });
  else { consultar(vista); secundarios(v); }
}

// El panel de teclas y la taza tienen tiempos de respuesta distintos a los del vídeo.
function secundarios(v) {
  for (const grupo of ["iot","paneles","listas"]) {
    const tarea=v.iot[grupo] ||= {};
    if(tarea.abort) continue;
    clearTimeout(tarea.timer);
    const tick=async()=>{
      if(vista!==v || !v.cuerpo.isConnected) return;
      if(document.hidden || v.cuerpo.closest("#xpw")?.style.display==="none") {
        tarea.timer=setTimeout(tick,4000); return;
      }
      const anterior=tarea.datos?.["eink-sy11-ab"];
      const ctrl=tarea.abort=new AbortController();
      const parar=setTimeout(()=>ctrl.abort(),8000);
      try {
        const f=v.ctx.fetch||fetch;
        const r=await f("/api/win95/iot?grupo="+grupo,{cache:"no-store",credentials:"same-origin",signal:ctrl.signal});
        const j=r.ok?await r.json():null;
        const muestra=performance.now();
        tarea.datos=Object.fromEntries(Object.entries(j?.ok&&j.monitores||{}).map(([k,s])=>[k,{...s,muestra}]));
      } catch { tarea.datos={}; }
      finally { clearTimeout(parar); tarea.abort=null; }
      if(vista!==v) return;
      if(grupo==="iot" && anterior) {
        const id="eink-sy11-ab";
        tarea.datos[id]=conservarTinta(tarea.datos[id],anterior);
      }
      combinar(v);
      if(v.datos && S.gem && v.cuerpo.isConnected) mostrarEstado(v.cuerpo,disposicion(v.ctx));
      tarea.timer=setTimeout(tick,grupo==="listas"?45000:grupo==="paneles"?(v.live?6200:18000):5500);
    };
    tick();
  }
}
function combinar(v) {
  if(v.moviles || v.tv) v.datos={...v.iot.iot?.datos,...v.iot.paneles?.datos,...v.moviles,iot:v.senalIoT,win95:v.tv?.senal};
}
// Un solo iframe de Win95. El plano y la tabla leen su señal, sin crear otro player.
function detenerCanal(v) {
  const tv=v.tv;
  if(!tv)return;
  v.tv=null;
  clearTimeout(tv.timer);
  tv.control?.abort();
  v.ctx.protector?.canal(false);
  if(v.datos) delete v.datos.win95;
}
function seguirCanal(v) {
  if(!v.ctx.protector || !usaCanalLocal(v)) { detenerCanal(v); return; }
  if(v.tv)return;
  const canal=canalProtector(v.ctx.protector.canal(true));
  if(!canal){ v.ctx.protector.canal(false); return; }
  const tv=v.tv={canal,senal:{estado:"buscando",pantalla:canal}};
  combinar(v);
  async function leer() {
    if(v!==vista || v.tv!==tv)return;
    if(document.hidden){tv.timer=setTimeout(leer,2000);return;}
    const ctrl=tv.control=new AbortController();
    const limite=setTimeout(()=>ctrl.abort(),6500);
    try {
      const r=await (v.ctx.fetch||fetch)("/api/win95/monitores?protector="+canal,
        {cache:"no-store",credentials:"same-origin",signal:ctrl.signal});
      const json=r.ok?await r.json():null;
      const s=json?.monitores?.win95;
      if(v!==vista || v.tv!==tv)return;
      tv.senal=s?.pantalla===canal ? {...s,muestra:performance.now()} :
        {estado:"buscando",pantalla:canal};
    } catch { tv.senal={estado:"desconocido",pantalla:canal}; }
    finally { clearTimeout(limite); }
    if(v!==vista || v.tv!==tv)return;
    combinar(v);
    mostrarEstado(v.cuerpo,disposicion(v.ctx));
    tv.timer=setTimeout(leer,2500);
  }
  leer();
}

// Tanto el botón de XpaceOS como el protector normal de Win95 pasan por aquí.
export function prepararProtector() {
  const v=vista;
  if(!v?.ctx.protector || !v.cuerpo.isConnected || !v.disp?.elementos.some(e=>e.id===D.ID_NAVEGADOR_EL))return false;
  if(v.modo) return !!salidaLocal(v);
  if(!v.protector || v.lupa || !v.live) {
    v.protector=true; v.live=true; v.lupa=null;
    seguirCanal(v);
    pintar(v.cuerpo,v.ctx);
  }
  return false;
}
export { quitarPaginaProtector } from "./win95-xpaceos-protector.mjs?v=20261218-protector2";
export function pintarProtector(canvas) { return pintarSalidaLocal(canvas,vista); }

function activar(v,modo) {
  callar(v);
  limpiarPrevios(v);
  if(!modo){finalizar(v);v.avance=0;v.senalIoT=null;}
  else {
    if(v.fuente!=="iot"){v.avance=0;v.senalIoT=null;}
    if(v.proyeccion){
      Object.assign(v.proyeccion,{proxima:0,proximaMuro:0,firmaMuro:null,senal:null,fold:"",taza:"",enviado:null,gifEnCola:null});
    } else if(v.ctx.activo.id==="navegador") {
      v.proyeccion={};
    }
  }
  v.modo=modo; v.live=true; v.lupa=null;
  v.fuente=modo?(v.fuente==="win95"?"win95":v.fuente==="iot"?"iot":fuenteDisponible(v.datos,v.fuente)||"iot"):"";
  seguirCanal(v);
  guardarPreferencias(v);
  pintar(v.cuerpo,v.ctx);
  consultar(v);
}
function foco(cuerpo,d,v) {
  const selector=cuerpo.querySelector('[data-xo="fuente"]');
  if(!selector) return;
  const ids=[...new Set(d.elementos.map(e=>D.canal(e.gemelo)))].filter(id=>id&&fuenteDisponible({[id]:v.datos?.[id]},id)===id&&
    !["stream-deck","admiranext01","admiranext05"].includes(id));
  if(v.ctx.protector && d.elementos.some(e=>e.id===D.ID_NAVEGADOR_EL)) ids.unshift("win95");
  ids.unshift("iot");
  if(!v.fuente) v.fuente="iot";
  if(v.fuente && !ids.includes(v.fuente)) ids.push(v.fuente);
  const clave=ids.join();
  if(selector.dataset.ids!==clave) {
    selector.innerHTML=ids.map(id=>'<option value="'+esc(id)+'">'+esc(id==="iot"?"#IoT · 5 vídeos":id==="win95"?"Protector Win95":D.etiquetas[id]||id)+'</option>').join("");
    selector.dataset.ids=clave;
  }
  selector.value=v.fuente||"";
}


function entregaFold(v) {
  const senal=v?.proyeccion?.senal;
  if(!senal||v.fuente!=="iot"||senal.modo!==v.modo||
    (senal.avance||0)!==(v.avance||0)||Math.abs(Date.now()+(v.desfase||0)-senal.ts)>=15000)return null;
  return IOT.find(x=>x.id===senal.pieza);
}

function estadoVisible(s){
  if(s?.estado==="buscando") return "Esperando señal de Win95…";
  return s?.falloTaza===11303?"Fallo · Sin conexión":estadoTintaVisible(s)||ETIQUETAS[s?.estado];
}

function usaSalida(v,id){
  return id==="samsung-fold" && !!v?.ctx?.macStudio && !!v?.proyeccion && v.fuente==="iot" && !!v.modo;
}

function mostrarEstado(cuerpo, d) {
  const v = vista;
  if (!v || v.cuerpo !== cuerpo) return;
  const pieza=entregaFold(v);
  const datos=pieza ? {...v.datos,"samsung-fold":{estado:"emitiendo",titulo:pieza.titulo,pantalla:"Salida #IoT"}} : v.datos;
  v.disp=d;
  foco(cuerpo,d,v);
  for(const [id,p] of v.arranques) {
    if(p.salida && p.salida!==v.proyeccion){v.arranques.delete(id);v.avisoOrden="";continue;}
    const resultado=p.salida && pieza ? "activo" :
      resultadoArranque(p,p.salida?null:datos?.[id],performance.now());
    if(resultado==="esperando")continue;
    v.arranques.delete(id);
    v.avisoOrden=p.nombre+(resultado==="activo" ? " · Señal recibida." :
      " · Sin señal tras 45 s. Comprueba el puente del Mac, el cable y el desbloqueo del móvil.");
  }
  const aviso=cuerpo.querySelector(".xo-aviso-orden");
  if(aviso) {
    aviso.hidden=!v.avisoOrden;
    if(aviso.textContent!==v.avisoOrden)aviso.textContent=v.avisoOrden;
  }
  const externos = d.elementos.filter((e) => D.EQUIPOS.includes(e.gemelo));
  for (const etiqueta of cuerpo.querySelectorAll("[data-monitor]")) {
    const id = D.canal(etiqueta.dataset.monitor);
    const s = datos?.[id], pedido = v.arranques.get(id);
    const estado = pedido ? "solicitado" : s?.puente && s.estado !== "emitiendo" ? "puente" :
      s?.falloTaza === 11303 ? "desconectado" : s?.estado || "desconocido";
    const ef=d.xpace===D.FP_ID?(etiqueta.closest(".xo-el,.xo-fila")?.dataset.el):null;
    const fp=ef?datosNavegadorFoldPhones(d.elementos.find(x=>x.id===ef)):null;
    etiqueta.dataset.estado = fp?.canal==="win95"&&fp.conectado?"conectado":estado;
    const texto = fp?.canal==="win95" ? fp.texto : fp?.propio ?
      (pedido ? (pedido.aceptado ? "Esperando señal" : "Solicitando…") : estadoVisible(s)||(datos?"Sin datos":"Buscando…"))+" · "+(/Este navegador$|This browser$/.exec(fp.texto)?.[0]||"") :
      pedido ? (pedido.aceptado ? "Esperando señal" : "Solicitando…") :
      estadoVisible(s)||(datos?"Sin datos":"Buscando…");
    if (etiqueta.textContent !== texto && !etiqueta.closest(".xo-fila")) etiqueta.textContent = texto;
    etiqueta.title = [fp?.canal==="win95"?"Win95":s?.pantalla, texto, fp?.senal, s?.titulo].filter(Boolean).join(" · ");
    const rect = etiqueta.closest(".xo-el");
    const fila=etiqueta.closest(".xo-fila");
    if (fila && rect===null) {
      fila.classList.toggle("fp-fila-navegador",!!fp);
      etiqueta.closest("td")?.classList.toggle("fp-estado-navegador",!!fp);
    }
    if (rect) rect.classList.toggle("fp-lienzo-navegador",!!fp);
    if (rect && fp) {
      // En el lienzo pequeño se muestra «Online» sin ocultar el estado.
      const corto=fp.canal==="win95"&&fp.conectado?"Online":texto;
      etiqueta.textContent=fp.propio&&rect.clientWidth>=125?texto:corto;
      etiqueta.style.flexWrap="wrap";
    }
    if (fila) { fila.title=etiqueta.title; etiqueta.removeAttribute("title"); }
    if (rect) {
      // La etiqueta LIVE hereda el mismo indicador que la fila, incluso en Sincro y Extendido.
      rect.dataset.estado = etiqueta.dataset.estado;
      const e=d.elementos.find(x=>x.id===rect.dataset.el);
      if(e) identificar(rect,e,texto,s?.titulo);
      etiqueta.removeAttribute("title");
      etiqueta.style.display = "";
      if (fp) {
        etiqueta.style.display = rect.clientHeight >= 22 && rect.clientWidth >= 38 ? "" : "none";
        if (fp.propio) rect.style.outlineOffset="1px";
      } else if (rect.clientHeight < 54 || etiqueta.scrollWidth > rect.clientWidth - 8) etiqueta.style.display = "none";
    }
  }
  actualizarHoja(cuerpo,d,v);
  if (esIdEmision(v.ctx?.activo?.id)) pintarPlaneta(cuerpo, d, v);
  if (!esIdEmision(v.ctx?.activo?.id) && cuerpo._xoCtxModo) pintarModoContenido(cuerpo);
  const nombreGrande=cuerpo.querySelector('[data-xo="detalle"]');
  if(nombreGrande) nombreGrande.textContent=datos?.[D.canal(v.lupa?.gemelo)]?.titulo||"";
  pintarPrevios(v);
  if (esIdEmision(v.ctx?.activo?.id)) pintarRemoto(v.planeta, cuerpo, v.ctx.fetch || fetch, S.sel || null);
  else actualizarMando(v,S.sel);
  if(!v.relojEspejo) v.espejo?.();
  actualizarMiniaturas(v);
  for(const img of cuerpo.querySelectorAll(".xo-el .xo-retransmision img")) {
    const alt=img.closest(".xo-el").getAttribute("aria-label");
    if(alt && alt!==img.alt) img.alt=alt;
  }
  const anuncio = cuerpo.querySelector('[data-xo="tv-resumen"]');
  if (!anuncio) return;
  const activos = new Set(externos.filter((e) => ["emitiendo", "pausa", "conectado"].includes(datos?.[D.canal(e.gemelo)]?.estado) ||
    (d.xpace===D.FP_ID && datosNavegadorFoldPhones(e)?.canal==="win95" && datosNavegadorFoldPhones(e)?.conectado)).map(e => D.canal(e.gemelo)));
  const elegido = datos?.[v.modo?v.fuente:D.canal(externos.find((e) => e.id === S.sel)?.gemelo)];
  const resumen = !datos ? "Buscando monitores externos…" : v.error || (S.gem && !S.gem.gemelos.length ?
    "Catálogo no disponible. Pulsa Detectar monitores para reintentar." :
    activos.size + (activos.size === 1 ? " monitor externo conectado" : " monitores externos conectados"));
  const texto = [resumen, v.modo ? "Previo "+v.modo+" · "+(v.fuente==="win95"?"Protector Win95":D.etiquetas[v.fuente]||"Sin fuente") : v.protector?"Protector Win95 · "+(v.tv?.canal||""):"", elegido?.titulo||(!v.modo&&v.protector&&datos?.win95?.titulo)||(v.modo&&v.fuente==="iot"?(v.errorLista||"Preparando 5 vídeos…"):"")].filter(Boolean).join(" · ");
  if (anuncio.textContent !== texto) anuncio.textContent = texto;
}

async function consultar(v) {
  if (vista !== v || v.peticion) return;
  clearTimeout(v.timer);
  if (!v.cuerpo.isConnected) { cerrarMonitores(); return; }
  if (document.hidden || v.cuerpo.closest("#xpw")?.style.display === "none") {
    callar(v);
    limpiarPrevios(v);
    v.timer = setTimeout(() => consultar(v), 3000); return;
  }
  const control = v.peticion = new AbortController();
  const reloj = setTimeout(() => control.abort(), 9000);
  const f = v.ctx.fetch || fetch;
  const anterior = S.gem;
  const inicio=Date.now();
  try {
    const [json, cat] = await Promise.all([
      f("/api/win95/monitores", { cache: "no-store", credentials: "same-origin", signal: control.signal })
        .then((r) => r.ok ? r.json() : null).then((datos) => { v.muestra = performance.now(); if(Number.isFinite(datos?.ahora))v.desfase=datos.ahora-(inicio+Date.now())/2; return datos; }).catch(() => null),
      gemelos(f),
    ]);
    if (vista !== v || !v.cuerpo.isConnected) return;
    v.moviles = json?.ok && json.monitores || {};
    for(const s of Object.values(v.moviles)) {
      s.muestra=v.muestra;
      if(Number.isFinite(s.edad)) s.visto=(json.ahora||Date.now())-Math.round(s.edad*1000);
    }

    combinar(v);
    v.error = Object.values(v.datos).filter(Boolean).every(s=>s.estado==="desconocido") ? "Sin conexión con admira.tv" : "";
    const d = disposicion(v.ctx);
    if(v.ctx.macStudio && cat.gemelos.length) cat.gemelos=D.catalogoMacStudio(cat.gemelos);
    let nuevo = v.detectar ? D.incorporarMonitores(d, cat.gemelos, v.datos, v.ocultos) : d;
    if(v.detectar) nuevo=D.agregarEquipos(nuevo,cat.gemelos,v.ctx.macStudio?[...D.PEQUENOS,D.IPHONE14]:D.PEQUENOS,v.ocultos);
    nuevo=D.actualizarTaza(nuevo);
    // Un latido ordinario nunca sustituye el DOM del editor ni interrumpe un arrastre.
    const cambioCatalogo = anterior?.fuente !== cat.fuente;
    if ((nuevo !== d || cambioCatalogo) && !S.pop && !v.arrastrando && !v.cuerpo.classList.contains("xo-midiendo") && !v.cuerpo.querySelector(".xo-edit :focus")) {
      if (nuevo !== d) guardar(v.ctx, nuevo);
      pintar(v.cuerpo, v.ctx);
    } else mostrarEstado(v.cuerpo, d);
  } finally {
    clearTimeout(reloj);
    v.peticion = null;
    if (vista === v) {
      if (!v.cuerpo.isConnected) cerrarMonitores();
      else v.timer = setTimeout(() => consultar(v), v.live ? 2500 : 15000);
    }
  }
}

function indicador(e) {
  if (dispositivoMix(e)) return "";
  if(e.id===D.ID_NAVEGADOR_EL && vista?.protector && !vista.modo)
    return '<span class="xo-tv" data-monitor="win95"></span>';
  return D.EQUIPOS.includes(e.gemelo) ? '<span class="xo-tv" data-monitor="' + e.gemelo + '"></span>' : "";
}

/** Gemelos de ainimation.studio (una vez por sesión; la fuente viva o la copia). */
export function gemelos(fetcher) {
  if (S.gem?.gemelos.length) return Promise.resolve(S.gem);
  if (!S.cargando) S.cargando = D.cargarGemelos(fetcher || ((u, o) => fetch(u, o))).then((g) => { S.gem = g; S.cargando = null; return g; });
  return S.cargando;
}

/** Disposición del Xpace (de localStorage o inicial), con el navegador vivo. */
export function disposicion(ctx) {
  const id = ctx.activo.id;
  if (!S.disp[id]) S.disp[id] = D.leerDisposicion(ctx.storage, id) || D.disposicionInicial(id, ctx.medida, ctx.activo.elementos);
  if (id === D.XPACE_PLANETA) S.disp[id] = D.completarPlaneta(S.disp[id]);
  if (id === D.FP_ID) S.disp[id] = D.completarFoldPhones(S.disp[id]);
  if (id === D.MIX_ID) S.disp[id] = D.completarMix(S.disp[id]);
  S.disp[id] = D.conNavegadorVivo(S.disp[id], ctx.medida);
  if(S.disp[id].automatico)S.disp[id]=D.compactar(S.disp[id]);
  return S.disp[id];
}

/** Texto del icono de la bandeja. */
export function tooltip(ctx) {
  const d = disposicion(ctx); const n = d.elementos.length;
  const p = d.elementos.find((e) => e.principal) || d.elementos[0];
  if (n <= 1) return "XpaceOS: " + ctx.activo.nombre + " · " + (p ? resTxt(p) : "");
  return "XpaceOS: " + ctx.activo.nombre + " · " + n + " elementos";
}

function guardar(ctx, d) {
  if(d.automatico)d=D.compactar(d);
  S.disp[ctx.activo.id]=d;
  D.guardarDisposicion(ctx.storage,d);
  ctx.onCambio?.();
}


function pintarSeleccionMultiple(cuerpo) {
  const n = seleccionadas().length;
  let b = cuerpo.querySelector(".xo-multisel");
  const bloque = cuerpo.querySelector(".xo-seleccion");
  if (!bloque) return;
  if (!b) { b = document.createElement("span"); b.className = "xo-multisel"; bloque.append(b); }
  b.hidden = n < 2;
  b.textContent = n >= 2 ? n + " pantallas seleccionadas" : "";
  pintarModoContenido(cuerpo);
}

function disponibilidadActual(d) {
  const v = vista && vista.ctx?.activo?.id === d?.xpace ? vista : null;
  return DISP.disponibilidadPantallas(d, {
    planeta: v?.planeta || null,
    energia: v?.planeta?.energia || globalThis.ADMIRA_ENERGIA_ESTADO || null,
    datos: v?.datos || null,
  });
}
function repartoActual(d) {
  return repartoConEmision(d, MC.repartoContenido(d, seleccionadas(), disponibilidadActual(d)));
}
const emisionDe = (d) => (esIdEmision(d?.xpace) && vista?.ctx?.activo?.id === d.xpace ? vista.planeta?.emision || null : null);
/** Orden real vigente para el modo mostrado. */
function ordenVigente(d) {
  const o = emisionDe(d)?.orden;
  return o && o.modo === MC.modoContenidoDe(d) ? o : null;
}
/** Con una orden real, el reparto es el enviado (no cambia al mover la selección). */
function repartoConEmision(d, r) {
  if (!esIdEmision(d?.xpace) || r.modoContenido === "normal") return r;
  const o = ordenVigente(d);
  const objetivo = o ? Object.keys(o.pantallas).filter((id) => !o.pantallas[id].restaura) : EM.participantesEmision(d, r.objetivo);
  const n = { ...r, objetivo };
  if (r.modoContenido === "extendido") {
    // El player reparte columnas iguales de izquierda a derecha.
    const cols = o ? o.columnas : objetivo.length;
    n.regiones = {};
    objetivo.forEach((id, i) => { const c = o ? o.pantallas[id].col : i; if (c != null && cols) n.regiones[id] = { u0: c / cols, v0: 0, u1: (c + 1) / cols, v1: 1 }; });
    n.envolvente = { x: 0, y: 0, w: 1600, h: 900 };
  }
  return n;
}
function filaModo(d, reparto, id) {
  if (esIdEmision(d?.xpace)) {
    const ss = screensaverDe(id);
    if (ss) return { modoContenido: ss.etiqueta, modoContenidoTitulo: ss.etiqueta + " · en pantalla", estadoEmision: "" };
  }
  const base = MC.modoFila(d, reparto, id);
  if (!esIdEmision(d?.xpace) || reparto.excluidas?.[id]) return base;
  const em = emisionDe(d);
  if (em?.enviando && em.enviando !== "normal" && reparto.objetivo.includes(id)) return { modoContenido: "Enviando…", modoContenidoTitulo: "Enviando la orden a los players", estadoEmision: "enviado" };
  const real = EM.filaEmision(ordenVigente(d), id);
  if (real) return real;
  if (reparto.modoContenido === "normal") return base;
  if (!EM.canalPlayer(id)) return { modoContenido: "Sin player propio", modoContenidoTitulo: "Este monitor no tiene un player de admira.tv propio al que enviar el reparto", estadoEmision: "sin-player" };
  if (reparto.objetivo.includes(id) && em?.players && !em.players[id]?.vivo) return { modoContenido: "Sin player en marcha", modoContenidoTitulo: "No hay un player de admira.tv emitiendo en esta pantalla", estadoEmision: "sin-player" };
  if (reparto.objetivo.includes(id)) return { modoContenido: MC.ETIQUETAS_MODO_CONTENIDO[reparto.modoContenido] + " · sin enviar", modoContenidoTitulo: "Este modo todavía no se ha enviado a los players", estadoEmision: "local" };
  return base;
}
async function aplicarEmision(cuerpo, ctx, modo) {
  const v = vista, em = v?.planeta?.emision;
  if (!em || em.enviando || em.preparando) return;
  const sel = seleccionadas();
  const repintar = () => {
    if (vista !== v || !cuerpo.isConnected) return;
    pintarPlaneta(cuerpo, disposicion(v.ctx), v);
    pintarPrevio(cuerpo, v.ctx);
    if (!em.enviando && em.orden && !resumenPendiente(em)) refrescarPlaneta(v);
  };
  const pedido = { modo };
  if (modo !== "normal") {
    if (!em.cargado) {
      em.preparando = true;
      await consultarEmision(em, ctx.fetch || fetch, null);
      em.preparando = false;
      if (vista !== v) return;
    }
    const d = disposicion(ctx);
    pedido.referencia = EM.referenciaEmision(d, sel, em.players);
    const r = MC.repartoContenido(d, sel, disponibilidadActual(d));
    pedido.pantallas = EM.participantesEmision(d, r.objetivo);
    const x = r.excluidas?.[pedido.referencia];
    if (x) {
      const n = d.elementos.find((e) => e.id === pedido.referencia)?.nombre || pedido.referencia;
      em.error = x.manual ? n + " está marcada a mano como apagada. Botón derecho › Volver a automático, o selecciona otra." : n + ": " + x.motivo + ". Selecciona otra pantalla de referencia.";
      em.fallido = modo; repintar(); return;
    }
  }
  enviarEmision(em, ctx.fetch || fetch, pedido, repintar);
}
const resumenPendiente = (em) => !!EM.resumenEmision(em.orden)?.pendiente;
/** Feedback real del envío a los players. */
function pintarEmision(cuerpo, ctx, d) {
  let box = cuerpo.querySelector(".xo-emision");
  const em = emisionDe(d);
  const modo = MC.modoContenidoDe(d);
  let texto = "", tono = "curso", boton = "";
  if (em) {
    const o = ordenVigente(d);
    if (em.enviando) texto = em.enviando === "normal" ? "Devolviendo a cada player su contenido…" : "Enviando " + MC.ETIQUETAS_MODO_CONTENIDO[em.enviando] + " a los players…";
    else if (em.error) { texto = "No enviado: " + em.error; tono = "error"; boton = "Reintentar"; }
    else if (o) { const r = EM.resumenEmision(o); texto = r.texto; tono = r.tono; if (modo !== "normal" && !r.pendiente) boton = "Aplicar de nuevo"; }
    else if (modo !== "normal") {
      const ref = d.elementos.find((e) => e.id === EM.referenciaEmision(d, seleccionadas(), em.players));
      texto = MC.ETIQUETAS_MODO_CONTENIDO[modo] + " sin enviar a los players." + (ref ? " Referencia: " + ref.nombre + "." : ""); tono = "aviso"; boton = "Enviar a los players";
    } else if (em.orden && em.orden.modo !== "normal") { texto = "Los players siguen con un " + MC.ETIQUETAS_MODO_CONTENIDO[em.orden.modo] + " enviado antes."; tono = "aviso"; boton = "Devolver contenido propio"; }
    else if (em.aviso) texto = em.aviso;
  }
  if (!texto) { box?.remove(); return; }
  if (!box) {
    const lista = cuerpo.querySelector(".xo-lista");
    if (!lista?.before) return;
    box = document.createElement("div"); box.className = "xo-emision"; box.setAttribute("role", "status");
    lista.before(box);
  }
  const clave = [texto, tono, boton, modo].join("|");
  if (box._clave === clave) return;
  box._clave = clave; box.dataset.tono = tono;
  box.textContent = texto + " ";
  if (boton) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn"; b.dataset.xo = "enviar-emision"; b.textContent = boton;
    b.title = modo === "normal" ? "Cada player recupera lo que emitía antes" : "Envía a los players el contenido de la primera pantalla seleccionada";
    b.addEventListener("click", () => aplicarEmision(cuerpo, ctx, modo));
    box.append(b);
  }
}
function cambiarPantallaManual(cuerpo, ctx, id, valor) {
  guardar(ctx, MC.marcarPantalla(disposicion(ctx), id, valor));
  pintar(cuerpo, ctx);
}
function esPantallaExcluida(d, id) {
  const e = d.elementos.find((x) => x.id === id);
  if (e?.pantallaManual === "apagada") return true;
  if (e?.pantallaManual === "encendida") return false;
  return disponibilidadActual(d)[id]?.activa === false;
}

/** Mapa del reparto o fotograma común recortado. Solo representa una configuración local en XpaceOS. */
function pintarLienzoReparto(cuerpo, d, reparto) {
  const ext = reparto.modoContenido !== "normal";
  const enPlaneta = esIdEmision(d?.xpace);
  const orden = enPlaneta ? ordenVigente(d) : null;
  if (orden) {
    reparto = { ...reparto, etiquetas: {} };
    for (const [id, x] of Object.entries(orden.pantallas)) reparto.etiquetas[id] = (x.col != null ? (x.col + 1) + "/" + orden.columnas + " " : "") + ({ aplicado: "✓", enviado: "…", fallo: "✗" }[x.estado] || "");
  }
  let imagen = "";
  if (ext && S.previo && esEmision(cuerpo._xoCtxModo) && vista?.planeta) {
    const p = vista.planeta;
    const preferida = [S.sel, ...reparto.objetivo].find((id) => {
      const e = d.elementos.find((x) => x.id === id);
      const k = e && clavePrevioPantalla(e);
      return reparto.objetivo.includes(id) && k && p.imagenes?.[k] && !p.negras?.[k];
    });
    if (preferida) imagen = p.imagenes[clavePrevioPantalla(d.elementos.find((x) => x.id === preferida))];
  }
  for (const el of cuerpo.querySelectorAll(".xo-area > .xo-el[data-el]")) {
    const actual = el.querySelector(":scope > .xo-reparto");
    const x = reparto.excluidas?.[el.dataset.el];
    let html = "", tipo = "";
    if (x && (reparto.modoContenido !== "normal" || x.manual)) {
      tipo = "excluida";
      const pantalla = d.elementos.find((e) => e.id === el.dataset.el);
      const q = pantalla && D.pantallaPlaneta(pantalla);
      const nombre = q ? (q.clase === "vertical" ? "V" + q.pc.slice(-2) : q.clase === "doble" ? q.pc.slice(-2) + (q.id.endsWith("-a") ? " · Izq" : " · Der") : "AdmiraNeXT" + q.pc.slice(-2)) : (pantalla?.nombre || "");
      html = '<span class="xo-reparto-excluida">' + esc(nombre) + '<small>' + esc(x.manual ? "Apagada (manual)" : x.estado === "apagada" ? "Apagada" : "Sin señal") + '</small></span>';
    } else if (ext && reparto.objetivo.includes(el.dataset.el) && !(enPlaneta && (S.previo || orden?.pantallas[el.dataset.el]?.estado === "sin-player" || (!orden && emisionDe(d)?.players && !emisionDe(d).players[el.dataset.el]?.vivo)))) {
      // En Planeta, con Previo activo se ve lo que emite de verdad cada monitor.
      tipo = imagen ? "previo" : "mapa";
      html = DISP.svgReparto(d, reparto, el.dataset.el, imagen);
    }
    if (!html) { actual?.remove(); continue; }
    const contenido = html;
    let capa = actual;
    if (!capa) {
      capa = document.createElement("span");
      capa.className = "xo-reparto";
      capa.setAttribute("aria-hidden", "true");
      el.append(capa);
    }
    capa.dataset.tipo = tipo;
    capa.dataset.modo = reparto.modoContenido;
    if (capa._contenido !== contenido || capa.innerHTML === "") { capa.innerHTML = contenido; capa._contenido = contenido; }
  }
}

/** Modo de contenido (Normal / Clonado / Extendido): botones, estado, reparto visual y tabla. */
function pintarModoContenido(cuerpo) {
  const ctx = cuerpo._xoCtxModo;
  if (!ctx) return;
  const d = disposicion(ctx);
  const dispEstado = disponibilidadActual(d);
  const reparto = repartoConEmision(d, MC.repartoContenido(d, seleccionadas(), dispEstado));
  if (cuerpo.dataset) cuerpo.dataset.modoContenido = reparto.modoContenido;
  for (const b of cuerpo.querySelectorAll('[data-xo="modo-contenido"]')) b.setAttribute("aria-pressed", String(b.dataset.modoContenido === reparto.modoContenido));
  const bloque = cuerpo.querySelector(".xo-seleccion");
  if (bloque) {
    let s = bloque.querySelector(".xo-modocont-estado");
    if (!s) { s = document.createElement("span"); s.className = "xo-modocont-estado"; s.setAttribute("role", "status"); bloque.append(s); }
    s.setAttribute("data-modo-contenido", reparto.modoContenido);
    if (esEmision(ctx) && reparto.modoContenido !== "normal") {
      const em = emisionDe(d), o = ordenVigente(d);
      const n = reparto.objetivo.filter((id) => o ? o.pantallas[id].estado !== "sin-player" : !em?.players || em.players[id]?.vivo).length, x = Object.keys(reparto.excluidas || {}).length;
      s.textContent = "Modo de contenido: " + MC.ETIQUETAS_MODO_CONTENIDO[reparto.modoContenido] + " (" + n + (n === 1 ? " pantalla" : " pantallas") + " con player" + (em?.players ? " activo" : "") + ")" + (x ? " · " + x + (x === 1 ? " excluida" : " excluidas") + " (apagada o sin señal)" : "");
    } else s.textContent = MC.textoModoContenido(d, seleccionadas(), dispEstado);
  }
  for (const el of cuerpo.querySelectorAll(".xo-area > .xo-el[data-el]")) {
    const real = esEmision(ctx) && reparto.modoContenido !== "normal" ? EM.filaEmision(ordenVigente(d), el.dataset.el) : null;
    const txt = real ? real.modoContenido : esEmision(ctx) ? "" : MC.etiquetaPantalla(reparto, el.dataset.el);
    if (real) el.setAttribute("data-emision", real.estadoEmision); else el.removeAttribute("data-emision");
    let t = el.querySelector(":scope > .xo-modocont-tag");
    if (!txt) { t?.remove(); el.removeAttribute("data-modo-contenido"); el.removeAttribute("data-region-contenido"); continue; }
    if (!t) { t = document.createElement("span"); t.className = "xo-modocont-tag"; el.append(t); }
    t.textContent = txt;
    el.setAttribute("data-modo-contenido", reparto.modoContenido);
    if (reparto.modoContenido === "extendido" && reparto.regiones?.[el.dataset.el]) el.setAttribute("data-region-contenido", Object.values(reparto.regiones[el.dataset.el]).join(","));
    else el.removeAttribute("data-region-contenido");
  }
  if (typeof document.createElementNS === "function") pintarLienzoReparto(cuerpo, d, reparto);
  actualizarColumnaModo(cuerpo, d, reparto);
  pintarEmision(cuerpo, ctx, d);
  if (esEmision(ctx) && vista?.planeta) pintarRemoto(vista.planeta, cuerpo, ctx.fetch || fetch, S.sel || null);
}

/** Actualiza la columna Modo sin recargar y conserva los datos reales de Planeta. */
function actualizarColumnaModo(cuerpo, d, reparto) {
  const tabla = cuerpo.querySelector(".xo-hoja");
  if (!tabla) return;
  const i = columnas.findIndex(([k]) => k === "modoContenido");
  if (i < 0) return;
  for (const tr of tabla.querySelectorAll(".xo-fila")) {
    const td = tr.cells?.[i];
    if (!td || !tr._datos) continue;
    const m = { estadoEmision: "", ...filaModo(d, reparto, tr.dataset.el) };
    if (m.estadoEmision) td.setAttribute("data-emision", m.estadoEmision); else td.removeAttribute?.("data-emision");
    tr._datos = { ...tr._datos, ...m };
    if (td.textContent !== m.modoContenido) td.textContent = m.modoContenido;
    td.title = m.modoContenidoTitulo;
    td.setAttribute("data-columna-modo", reparto.excluidas?.[tr.dataset.el] ? "excluida" : reparto.objetivo.includes(tr.dataset.el) ? reparto.modoContenido : "normal");
    td.classList?.remove("xo-sin");
  }
  if (S.orden === "modoContenido") ordenar(tabla, S.orden, S.dir);
}

function pintarPrevio(cuerpo, ctx) {
  const d = disposicion(ctx);
  if (esEmision(ctx)) pintarPrevioPlaneta(cuerpo, d, vista, !!S.previo);
  else if (esFoldPhones(ctx)) pintarPrevioFoldPhones(cuerpo, d, !!S.previo, ctx.fetch || fetch);
  else pintarPrevioOtros(cuerpo, !!S.previo);
  if (cuerpo._xoCtxModo) pintarModoContenido(cuerpo);
  const areaM = cuerpo.querySelector(".xo-area");
  if (areaM && typeof pintarMallas === "function") {
    pintarMallas(areaM, d, escalaArea(d, areaM.clientWidth || 300, areaM.clientHeight || 140, ctx));
  }
}

/** Pantallas seleccionadas (Ctrl/Cmd suma selecciones). S.sel es la activa; S.multi la lista completa. */
function seleccionadas() {
  const l = Array.isArray(S.multi) ? S.multi : (S.sel ? [S.sel] : []);
  return S.sel && !l.includes(S.sel) ? [S.sel, ...l] : l;
}
function estaSeleccionada(id) { return seleccionadas().includes(id); }
function alternarSeleccion(id) {
  const l = seleccionadas();
  const n = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
  S.multi = n;
  if (n.includes(id)) { S.sel = id; S.selVacia = false; }
  else { S.sel = n[n.length - 1] || null; S.selVacia = !n.length; }
}
function soloSeleccion(id) { S.multi = id ? [id] : []; S.selVacia = !id; }

/** Menú contextual (clic derecho) de una máquina de Planeta: solo acciones que ya existen en Win95. */

export function nombreRenombrado(valor) {
  const t = String(valor ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, 80) : null;
}
function abrirRenombrar(cuerpo, ctx, id) {
  const d = disposicion(ctx);
  const e = d.elementos.find((x) => x.id === id);
  if (!e) return;
  cuerpo.querySelector(".xo-renombrar")?.remove();
  const dlg = document.createElement("div");
  dlg.className = "win dlg xo-renombrar";
  dlg.setAttribute("role", "dialog");
  dlg.setAttribute("aria-label", "Renombrar");
  dlg.innerHTML = '<div class="tb"><span class="t">Renombrar</span></div>' +
    '<div class="xo-renombrar-cuerpo"><label>Nombre de «' + esc(e.nombre) + '»<input type="text" data-xo="renombrar-nombre" maxlength="80" value="' + esc(e.nombre) + '"></label>' +
    '<p class="xo-renombrar-error" hidden>Escribe un nombre.</p></div>' +
    '<div class="acts"><button type="button" class="btn" data-xo="renombrar-ok">Aceptar</button><button type="button" class="btn" data-xo="renombrar-cancelar">Cancelar</button></div>';
  cuerpo.append(dlg);
  const input = dlg.querySelector("input");
  const cerrar = () => dlg.remove();
  const aceptar = () => {
    const nombre = nombreRenombrado(input.value);
    if (!nombre) { dlg.querySelector(".xo-renombrar-error").hidden = false; input.focus(); return; }
    const actual = disposicion(ctx);
    guardar(ctx, { ...actual, elementos: actual.elementos.map((x) => x.id === id ? { ...x, nombre } : x) });
    cerrar();
    pintar(cuerpo, ctx);
  };
  dlg.querySelector('[data-xo="renombrar-ok"]').addEventListener("click", aceptar);
  dlg.querySelector('[data-xo="renombrar-cancelar"]').addEventListener("click", cerrar);
  dlg.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") { ev.preventDefault(); aceptar(); }
    if (ev.key === "Escape") { ev.preventDefault(); cerrar(); }
  });
  input.focus();
  input.select();
}

function montarMenuPlaneta(cuerpo, d, ctx, seleccionar) {
  const gemelos = S.gem?.gemelos || [];
  for (const el of cuerpo.querySelectorAll(".xo-area .xo-el,.xo-fila")) {
    const e = d.elementos.find((x) => x.id === el.dataset.el);
    const m = D.maquinaPlaneta(e) || (e ? { id: e.id, nombre: e.nombre } : null);
    if (!e || !m || el.dataset.xoPlanetaMenu === "1") continue;
    el.dataset.xoPlanetaMenu = "1";
    el.setAttribute("aria-haspopup", "menu");
    const abrir = (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (!estaSeleccionada(e.id) || seleccionadas().length < 2) { soloSeleccion(e.id); seleccionar(e.id); }
      else seleccionar(e.id, true);
      const grupo = seleccionadas().length > 1 ? seleccionadas() : [e.id];
      const equipos = [];
      for (const gid of grupo) {
        const gm = D.maquinaPlaneta(d.elementos.find((x) => x.id === gid));
        if (gm && /^admiranext0[1-5]$/.test(gm.id) && !equipos.includes(gm.id)) equipos.push(gm.id);
      }
      const lote = grupo.length > 1 && equipos.length > 0;
      const nombresEq = equipos.map((x) => "AdmiraNeXT" + x.slice(-2));
      const alcance = lote ? grupo.length + " pantallas · " + equipos.length + (equipos.length === 1 ? " equipo" : " equipos") + " (" + nombresEq.join(", ") + ")" : "";
      document.querySelectorAll(".xo-cmenu-planeta").forEach((x) => x.remove());
      const items = [];
      if (EM.canalPlayer(e.id) && vista?.planeta) {
        const v = vista;
        const tags = () => abrirHashtags(v.planeta, ctx.fetch || fetch, e.id, () => { if (vista === v) { guardar(ctx, MC.fijarModoContenido(disposicion(ctx), "normal")); pintar(cuerpo, ctx); } });
        if (ev.target?.closest?.("td[data-xo-playlist]")) { cerrarMenuContextual(v); setTimeout(() => cerrarMenuContextual(v), 0); tags(); return; }
        items.push({ texto: "Cambiar hashtag de la playlist…", accion: "hashtag", hacer: tags });
      }
      items.push(...opcionesAudioVertical(cuerpo, ctx, e.id, grupo));
      const urlGemelo = enlaceGemelo(gemelos, m.id);
      if (urlGemelo) items.push({ texto: "Abrir gemelo digital (ventiladores)", hacer: () => window.open(urlGemelo, "_blank", "noopener,noreferrer") });
      if ((m.id === "admiranext01" || m.id === "admiranext05") && typeof ctx.pedirEncendido === "function")
        items.push({ texto: "Encender " + m.nombre + " con PIN…", hacer: () => ctx.pedirEncendido(m.id) });
      if (/^admiranext0[1-5]$/.test(m.id)) {
        const objetivo = lote ? equipos.slice() : m.id;
        const donde = lote ? alcance : m.nombre;
        if (lote) items.push({ texto: alcance, accion: "alcance", cabecera: true });
        items.push({ texto: "Lanzar Admira.tv en " + donde + "…", accion: "kiosko", hacer: () => ctx.pedirKiosko ? ctx.pedirKiosko(objetivo) : null });
        items.push({ texto: "Apagar monitor de " + donde + "…", accion: "monitor", hacer: () => ctx.pedirApagadoMonitor ? ctx.pedirApagadoMonitor(objetivo) : null });
        items.push({ texto: "Apagado total de " + donde + "…", accion: "apagar", hacer: () => ctx.pedirApagado ? ctx.pedirApagado(objetivo) : null });
      }
      items.push({ texto: "Renombrar…", accion: "renombrar", hacer: () => abrirRenombrar(cuerpo, ctx, e.id) });
      {
        const actual = disposicion(ctx);
        const apagada = esPantallaExcluida(actual, e.id);
        items.push({ texto: apagada ? "Marcar pantalla encendida" : "Marcar pantalla apagada", accion: "pantalla-manual",
          hacer: () => cambiarPantallaManual(cuerpo, ctx, e.id, apagada ? "encendida" : "apagada") });
        if (actual.elementos.find((x) => x.id === e.id)?.pantallaManual)
          items.push({ texto: "Volver a automático (quitar marca manual)", accion: "pantalla-automatica",
            hacer: () => cambiarPantallaManual(cuerpo, ctx, e.id, null) });
      }
      if (ctx.activo.id !== "mix") items.push({ texto: "Energía y modos de AdmiraNeXT01–05…", hacer: () => ctx.abrirEnergia ? ctx.abrirEnergia() : null });
      const host = cuerpo.closest?.("#stage") || document.body;
      const menu = document.createElement("div");
      menu.className = "win cmenu xo-cmenu xo-cmenu-planeta";
      menu.setAttribute("role", "menu");
      menu.setAttribute("aria-label", "Acciones de " + m.nombre);
      menu.style.display = "block";
      const cerrar = () => { menu.remove(); document.removeEventListener("pointerdown", fuera, true); document.removeEventListener("keydown", esc, true); };
      const fuera = (pe) => { if (!menu.contains(pe.target)) cerrar(); };
      const escK = (ke) => { if (ke.key === "Escape") { ke.preventDefault(); ke.stopPropagation(); cerrar(); } };
      const esc = escK;
      for (const it of items) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "mi2"; b.setAttribute("role", "menuitem");
        b.textContent = it.texto;
        if (it.cabecera) { b.disabled = true; b.classList.add("dis", "xo-cmenu-alcance"); }
        if (it.accion) b.dataset.xoAccion = it.accion;
        if (it.accion === "apagar" && typeof ctx.pedirApagado !== "function") { b.disabled = true; b.classList.add("dis"); }
        if (it.accion === "monitor" && typeof ctx.pedirApagadoMonitor !== "function") { b.disabled = true; b.classList.add("dis"); }
        if (it.accion === "kiosko" && typeof ctx.pedirKiosko !== "function") { b.disabled = true; b.classList.add("dis"); }
        if (it.texto.startsWith("Energía") && typeof ctx.abrirEnergia !== "function") { b.disabled = true; b.classList.add("dis"); }
        b.addEventListener("click", (ce) => { ce.preventDefault(); ce.stopPropagation(); cerrar(); it.hacer(); });
        menu.append(b);
      }
      host.append(menu);
      const esStage = host.id === "stage";
      const hr = host.getBoundingClientRect();
      const scale = esStage && host.clientWidth ? hr.width / host.clientWidth || 1 : 1;
      const px = (ev.clientX - hr.left) / scale, py = (ev.clientY - hr.top) / scale;
      const maxW = esStage ? host.clientWidth : window.innerWidth, maxH = esStage ? host.clientHeight : window.innerHeight;
      menu.style.left = Math.max(2, Math.round(Math.min(px, maxW - (menu.offsetWidth || 220) - 4))) + "px";
      menu.style.top = Math.max(2, Math.round(Math.min(py, maxH - (menu.offsetHeight || 90) - 4))) + "px";
      document.addEventListener("pointerdown", fuera, true);
      document.addEventListener("keydown", esc, true);
      menu.querySelector("button:not([disabled])")?.focus?.({ preventScroll: true });
    };
    el.addEventListener("contextmenu", abrir);
    el.addEventListener("keydown", (ev) => { if (ev.key === "ContextMenu" || (ev.key === "F10" && ev.shiftKey)) abrir(ev); });
  }
}

export function pintar(cuerpo, ctx) {
  if (ctx?.activo?.id === "custom") {
    if (vista || cuerpo.querySelector(":scope > :not(.xc-editor)")) cerrarMonitores();
    montarCustom(cuerpo, ctx);
    return;
  }
  soltarCustom(false);
  ctx = contextoMix(ctx);
  dejarMedidas?.();dejarMedidas=null;
  cuerpo.classList?.remove("xo-midiendo");
  let d = disposicion(ctx);
  observar(cuerpo, ctx, d);
  const fold = S.gem?.gemelos.find((x) => x.id === "samsung-fold");
  if (fold?.pantallas) {
    const actual = D.sincronizarFold(d, fold);
    if (actual !== d) { guardar(ctx,actual);d=disposicion(ctx); }
  } else if (!vista && !S.gem && d.elementos.some((e) => e.gemelo === "samsung-fold")) {
    // Una disposición guardada también necesita los dos paneles al volver a abrir la ventana.
    gemelos(ctx.fetch).then(() => {
      if (cuerpo.isConnected && cuerpo.querySelector('[data-xo="xpace"]')?.value === ctx.activo.id) pintar(cuerpo, ctx);
    });
  }
  if (!d.elementos.some((e) => e.id === S.sel) && !S.selVacia) S.sel = (d.elementos.find((e) => e.principal) || d.elementos[0] || {}).id || null;
  if (Array.isArray(S.multi)) S.multi = S.multi.filter((id) => d.elementos.some((e) => e.id === id));
  const num = D.numerar(d.elementos,d.automatico);
  let selEl = d.elementos.find((e) => e.id === S.sel);
  const modo=vista?.modo;
  const localTv=ctx.protector && d.elementos.some(e=>e.id===D.ID_NAVEGADOR_EL);
  const g = S.gem;
  const planeta = esEmision(ctx);
  cuerpo.classList?.toggle("xo-planeta-vista", planeta);
  cuerpo._xoCtxModo = ctx;
  const opciones = ctx.lista.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === ctx.activo.id ? " selected" : "") + ">" + esc(x.nombre) + "</option>").join("");
  const filas=d.elementos.map(e=>'<tr class="xo-fila'+(estaSeleccionada(e.id)?' sel':'')+'" data-el="'+esc(e.id)+'" tabindex="0" aria-selected="'+estaSeleccionada(e.id)+'">'+
    columnas.map(([k])=>'<td>'+(k==="numero"?celdaPrevio():k==="estado"?indicador(e):"")+'</td>').join("")+
    '<td>'+botonCerrar(e)+'</td></tr>').join("");
  const vieja=cuerpo.querySelector(".xo-lista");
  const scroll={x:vieja?.scrollLeft||0,y:vieja?.scrollTop||0};
  function controlesSeleccion() {
    const extra = vista && selEl?.gemelo && D.EQUIPOS.includes(selEl.gemelo);
    let edit = "";
    const fp = d.xpace === D.FP_ID && D.fpDispositivo(selEl);
    if (fp) {
      const tx = (r) => r ? r.ancho + "×" + r.alto + " · " + r.orientacion : "por confirmar";
      edit = '<div class="xo-edit fp-resumen"><span class="xo-lab"><b>' + esc(fp.nombre) + '</b> · Móvil plegable · ' +
        'Plegada: ' + esc(tx(fp.plegada)) + ' · Desplegada: ' + esc(tx(fp.desplegada)) +
        ' · Player: ' + esc(fp.canal) + '</span></div>';
    } else if (fold?.pantallas && selEl?.gemelo === fold.id && d.xpace !== D.MIX_ID) {
      const opcionesPanel = ["abierto", "cerrado"].map((estado) => {
        const t = fold.pantallas[estado];
        return '<option value="' + estado + '"' + (selEl.estadoFold === estado ? " selected" : "") + '>' +
          panelTxt({ estadoFold: estado }) + " · " + t.ancho + "×" + t.alto + "</option>";
      }).join("");
      edit = '<label class="xo-edit"><span class="xo-lab">Pantalla del Fold 8</span>' +
        '<select data-xo="panel" aria-label="Pantalla del Fold 8">' +
        (selEl.estadoFold ? "" : '<option selected disabled>Personalizada · ' + esc(resTxt(selEl)) + '</option>') +
        opcionesPanel + '</select></label>';
    } else if (d.xpace === D.MIX_ID && dispositivoMix(selEl)) {
      const m = dispositivoMix(selEl);
      edit = '<div class="xo-edit"><span class="xo-lab"><b>' + esc(selEl.nombre) + '</b> · Mix · Player: ' + esc(m.canal) + '</span></div>';
    } else if (selEl && D.maquinaPlaneta(selEl)) {
      const m = D.maquinaPlaneta(selEl);
      edit = '<div class="xo-edit"><span class="xo-lab">' + esc(m.nombre) + ' · Planeta · ' + esc(D.textoPantallasPlaneta(m)) +
        ' · resolución no registrada</span></div>';
    } else if (selEl && selEl.id !== D.ID_NAVEGADOR_EL) {
      const r = selEl.resolucion || {};
      edit = '<div class="xo-edit"><span class="xo-lab">Resolución original de «' + esc(selEl.nombre) + '»' + (selEl.resolucion ? "" : " (el gemelo no la trae)") + ':</span>' +
        '<span class="xo-in"><input type="number" min="1" max="20000" step="1" data-xo="ancho" value="' + (r.ancho || "") + '" aria-label="Ancho"> × <input type="number" min="1" max="20000" step="1" data-xo="alto" value="' + (r.alto || "") + '" aria-label="Alto"> px</span>' +
        '<button type="button" class="btn" data-xo="res">Aplicar</button></div>';
    }
    return '<div class="xo-bar">' +
      (modo&&vista.fuente==="iot"?'<button type="button" class="btn" data-xo="descargar" title="Guarda los cinco vídeos en este navegador (82 MB)">Descargar #IoT</button>':"")+
      (modo?'<button type="button" class="btn" data-xo="salida" title="Abrir el área seleccionada para un navegador con sesión">Abrir salida</button><button type="button" class="btn" data-xo="copiar" title="Abrir este enlace en la pantalla con sesión de admira.live">Copiar enlace de salida</button>':"") +
      (extra?'<button type="button" class="btn" data-xo="ampliar">Ampliar previo</button>':"") +
      '<button type="button" class="btn" data-xo="principal"' + (!selEl || selEl.principal ? " disabled" : "") + ">Hacer principal</button>" +
      (extra && !modo ? "" : '<button type="button" class="btn" data-xo="girar"' + (!selEl || selEl.id === D.ID_NAVEGADOR_EL ? " disabled" : "") + ">Girar 90°</button>") +
      '<button type="button" class="btn" data-xo="quitar"' + (!selEl || selEl.id === D.ID_NAVEGADOR_EL || D.maquinaPlaneta(selEl) || (d.xpace === D.MIX_ID && dispositivoMix(selEl)) || (d.xpace === D.FP_ID && D.fpDispositivo(selEl)) ? " disabled" : "") + ">Quitar</button>" +
      (typeof ctx.abrirTelemetria === "function" ? '<button type="button" class="btn" data-xo="telemetria" title="Abrir Dispositivos AdmiraNeXT: seleccionar equipos y encenderlos o apagarlos">Telemetría</button>' : "") +
    "</div>" + edit;
  }
  const fuente = g ? (g.fuente === "vivo" ? "en vivo" : g.fuente === "mixta" ? "en vivo, Fold 8 de la copia" : g.fuente === "copia" ? "copia del " + (g.actualizado || "catálogo") : "no disponible") : "cargando…";
  cuerpo.innerHTML =
    '<div class="xo-bar">' +
      '<span class="xo-lab">XpaceOS:</span><select data-xo="xpace" aria-label="XpaceOS activo">' + opciones + "</select>" +
      '<button type="button" class="btn" data-xo="basica" title="Este navegador + iPhone Duo + Samsung Galaxy Z Fold 8">Configuración básica</button>' +
      '<button type="button" class="btn" data-xo="anadir" aria-haspopup="listbox">Añadir elemento…</button>' +
      (ctx.activo.id === "navegador" ? '<button type="button" class="btn" data-xo="detectar" title="Buscar los players del Mac Studio sin cambiar la disposición">Detectar monitores</button>' : "") +
      (!planeta && (vista || ctx.activo.id === "navegador") ? '<button type="button" class="btn xo-directo" data-xo="live" aria-pressed="' + !!vista?.live + '" title="Alternar entre miniaturas y vídeo en directo sin sonido">LIVE</button>' : "") +
      (vista && localTv ? '<button type="button" class="btn" data-xo="protector" title="Mostrar el protector en Win95. Pulsa Esc o mueve el ratón para volver al panel.">Protector Win95</button>'+
        (vista.protector && !modo?'<button type="button" class="btn" data-xo="escritorio" title="Detener el player local y volver al espejo de Win95">Volver al escritorio</button>':'')+
        '<button type="button" class="btn xo-modo" data-xo="individual" aria-pressed="'+(!modo)+'" title="Cada pantalla reproduce su propia lista">Individual</button>':"")+
      (vista && !planeta ? '<button type="button" class="btn xo-modo" data-xo="sincro" aria-pressed="'+(modo==="sincro")+'" title="Repetir la fuente completa en todas las pantallas">Sincro</button>' +
        '<button type="button" class="btn xo-modo" data-xo="extendido" aria-pressed="'+(modo==="extendido")+'" title="Repartir una misma imagen según la posición de cada pantalla">Extendido</button>' +
        (modo?'<label>Fuente <select data-xo="fuente" aria-label="Fuente del mural"></select></label>':'') +
        (modo&&vista.fuente==="iot"?'<label>Ir a <select data-xo="pieza" aria-label="Ir a pieza de #IoT" style="max-width:175px" disabled><option value="">Elegir vídeo…</option>'+IOT.map((p,i)=>'<option value="'+i+'">'+(i+1)+' · '+esc(p.titulo)+'</option>').join("")+'<option value="reloj">Volver al reloj común</option></select></label>':'') +
        '<button type="button" class="btn" data-xo="todos" title="Incorporar todo el catálogo sin duplicar canales">Todos los IoT</button>':'') +
      '<button type="button" class="btn xo-modo" data-xo="reajuste" aria-pressed="'+!!d.automatico+'" title="Activar o desactivar el reajuste al soltar una pantalla">Reajuste automático</button>'+
      PL.barraPlantilla(null, !!S.plantillaAbierta) +
      MC.barraModoContenido(d) +
      '<button type="button" class="btn xo-modo" data-xo="previo" aria-pressed="' + !!S.previo + '" title="Mostrar dentro de cada monitor lo que se está reproduciendo, según las fuentes reales">Previo</button>' +
      '<button type="button" class="btn" data-xo="adaptador" title="Usar este plano como formato Custom en el Adaptador de admira.studio">Usar en Adaptador</button>'+
      '<button type="button" class="btn xo-completa-btn" data-xo="pantalla-completa" aria-pressed="' + !!S.completa + '" title="Ver el Previo a pantalla completa">⛶ Pantalla completa</button>'+
    "</div>" +
    (S.completa ? '<button type="button" class="btn xo-salir-completa" data-xo="salir-completa" title="Salir de pantalla completa (Esc)">Salir de pantalla completa · Esc</button>' : "") +
    (S.plantillaAbierta ? PL.panelPlantilla(PL.leerPlantilla(ctx.storage, ctx.activo.id), S.plantillaAviso) : "") +
    (vista && planeta ? '<div class="xo-bar xo-mando" role="group" aria-label="Mando de Planeta"><b>Mando</b>'+
        '<select aria-label="Pantalla del mando" data-xo="destino"><option value="">Elegir pantalla…</option>'+
        d.elementos.filter(e=>D.maquinaPlaneta(e)||dispositivoMix(e)).map(e=>'<option value="'+esc(e.id)+'"'+(e.id===S.sel?' selected':'')+'>'+num[e.id]+' · '+esc(e.nombre)+'</option>').join("")+
        '</select>'+controlesRemoto+'<span role="status" class="xo-respuesta">Elige una pantalla para moverte por su playlist.</span></div>' : vista ? barraMando+'<div class="xo-tv-resumen"'+(planeta?' hidden':'')+'><b>admira.tv</b><span role="status" class="xo-tv-pieza" data-xo="tv-resumen"></span></div>' : "") +
    (vista?.proyeccion?'<div class="xo-emision-fisica" role="status" style="font-weight:bold;background:#ffffe1;color:#111;padding:1px 5px">Sincronizando muro admira.tv…</div>':"")+
    '<div class="xo-area" data-xo="area" aria-label="Disposición de los elementos"></div>' +
    '<div class="xo-separador" tabindex="0" role="separator" aria-label="Altura de la tabla" aria-orientation="horizontal" title="Arrastra para repartir el espacio. Doble clic para restablecer."></div>'+
    '<div class="xo-seleccion">'+controlesSeleccion()+'</div>' +
    '<div class="xo-aviso-orden" role="status" hidden></div>' +
    '<div class="xo-lista"><table class="xo-hoja" aria-label="Equipos y descargas">'+cabecera()+'<tbody>'+filas+'</tbody></table></div>' +
    (S.aviso ? '<div class="xo-aviso" role="status">' + esc(S.aviso) + "</div>" : "") +
    '<div class="xo-nota"><span>Gemelos: <b>' + esc(D.GEMELOS_FUENTE_TEXTO) + "</b></span> <span>(" + esc(fuente) + ')</span> <span>'+(modo&&vista.fuente==='iot'?'Estado físico · Descargas de la salida web · Madrid':'* Programada · — Sin dato · Horario de Madrid')+'</span><span class="xo-version">' + esc(version()) + '</span></div>';
  const area = cuerpo.querySelector('[data-xo="area"]');
  if(vista) vista.espejo=null;
  const redibujar=pintarArea(area,()=>d,num,ctx,cuerpo,seleccionar);
  dejarMedidas=montarMedidas(cuerpo,ctx,columnas,redibujar);
  redibujar();
  if (S.pop) pintarPop(area, ctx, cuerpo);
  if (vista?.lupa) {
    const e=vista.lupa=d.elementos.find(x=>x.id===vista.lupa.id)||vista.lupa;
    const panel=document.createElement("section"); panel.className="xo-lupa";
    panel.innerHTML='<header>'+esc(e.nombre)+indicador(e)+'<button type="button" class="btn" data-xo="cerrar-lupa">Cerrar ×</button></header>'+
      '<div class="xo-grande" data-rot="'+e.rot+'" data-el="zoom-'+esc(e.id)+'">'+indicador(e)+'</div><div data-xo="detalle"></div>';
    area.append(panel);
    panel.querySelector('button').addEventListener("click",()=>{ vista.lupa=null; pintar(cuerpo,ctx); });
  }
  if(vista) {
    montarMando(vista,d,num,id=>{
      clearTimeout(esperaSeleccion);
      seleccionar(id);
      if(vista?.lupa&&vista.lupa.id!==id){vista.lupa=null;pintar(cuerpo,ctx);}
    },{
      gemelos:()=>S.gem?.gemelos||[],
      usaSalida:id=>usaSalida(vista,id),
      lanzar:e=>arrancar(vista,e,{forzar:true}),
      abrirVentana:(e,url)=>{
        if(!url)return;
        const t=D.tamano(e);
        const dispActual=disposicion(ctx);
        const origen=typeof location!=="undefined"&&location?.origin?location.origin:"";
        const urlActiva=urlVentanaTelefono({
          elemento:e,disp:dispActual,modo:vista?.modo||"",fuente:vista?.fuente||"",
          avance:vista?.avance||0,protector:vista?.tv?.canal||"",urlBase:url,origen
        })||url;
        if(typeof ctx.abrirTelefonoVentana==="function"){
          ctx.abrirTelefonoVentana({id:e.gemelo||e.id,nombre:e.nombre,url:urlActiva,urlBase:url,modo:vista?.modo||"",ancho:t.w,alto:t.h});
        }else{
          window.open(urlActiva,"_blank","noopener,noreferrer");
        }
      },
      abrirGemelo:(e,origen)=>abrirGemelo(e,origen),
      estadoPantallaManual:e=>{
        const actual=disposicion(ctx);
        return {excluida:esPantallaExcluida(actual,e.id),manual:!!actual.elementos.find(x=>x.id===e.id)?.pantallaManual};
      },
      marcarPantalla:(e,valor)=>cambiarPantallaManual(cuerpo,ctx,e.id,valor),
      ampliar:e=>ampliar(e),
      foldphones:(e,accion)=>["lanzar_sincro","lanzar_extendido","lanzar_random","matar_tv"].includes(accion)?enviarOrdenFoldPhones(e,accion,ctx.fetch||fetch):accion==="asociar"?asociarFoldPhones(e):accion==="ficha"?abrirFichaFoldPhones(cuerpo,ctx,e.id):accion==="remotar"?abrirRemotarFoldPhones(cuerpo,ctx,e.id):abrirInstruccionFoldPhones(cuerpo,ctx,e.id,accion)
    });
    mostrarEstado(cuerpo,d);
    sincronizarVentanasTelefonos(vista,d);
    if(vista.modo && vista.fuente!=="iot") distribuir(vista);
  } else actualizarHoja(cuerpo,d,null);
  if (esEmision(ctx)) pintarPlaneta(cuerpo, d, vista);
  if (ctx.activo.id === D.FP_ID) montarFoldPhones(cuerpo, ctx, {
    vista, disp: d,
    actualizar: () => { if (cuerpo.isConnected && cuerpo.querySelector('[data-xo="xpace"]')?.value === D.FP_ID) { mostrarEstado(cuerpo, disposicion(cuerpo._xoCtxModo || ctx)); } },
    panel: (id, estado) => { guardar(ctx, D.cambiarPanelFoldPhones(disposicion(ctx), id, estado)); S.aviso = ""; pintar(cuerpo, ctx); },
    menu: (id, ev) => {
      const el = [...cuerpo.querySelectorAll(".xo-area > .xo-el[data-el]")].find((x) => x.dataset.el === id);
      el?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: ev.clientX, clientY: ev.clientY }));
    },
  });
  pintarSeleccionMultiple(cuerpo);
  pintarPrevio(cuerpo, ctx);
  {
    const areaE = cuerpo.querySelector(".xo-area");
    if (areaE) {
      esquinasCtx = { ctx, cuerpo, esc: () => escalaArea(disposicion(ctx), areaE.clientWidth || 300, areaE.clientHeight || 140, ctx) };
      pintarMallas(areaE, disposicion(ctx), esquinasCtx.esc());
      pintarTiradores(areaE, disposicion(ctx), esquinasCtx.esc());
    }
  }
  if(vista && modo && vista.fuente==="iot"){
    const v=vista;
    const ir=cuerpo.querySelector('[data-xo="pieza"]');
    ir.onchange=()=>{
      if(!ir.value||!v.lista||vista!==v)return;
      v.avance=ir.value==="reloj"?0:avancePieza(v.lista,Number(ir.value),Date.now()+(v.desfase||0));
      ir.value="";
      if(v.proyeccion)Object.assign(v.proyeccion,{proxima:0,proximaMuro:0,firmaMuro:null,senal:null,fold:"",taza:"",enviado:null,gifEnCola:null});
      v.marca=null;
      sincronizarVentanasTelefonos(v,disposicion(v.ctx));
    };
    const refrescar=()=>{
      if(vista!==v||v.fuente!=="iot"||!v.modo||!cuerpo.isConnected)return;
      const b=cuerpo.querySelector('[data-xo="descargar"]');
      if(b){
        b.disabled=!!v.descargando||v.guardados===IOT.length;
        b.textContent=(v.descargando?"Descargando":v.guardados===IOT.length?"Guardado":v.intento?"Reintentar":"Descargar")+" #IoT"+(v.guardados==null?"":" · "+v.guardados+"/"+IOT.length);
      }
      const salto=cuerpo.querySelector('[data-xo="pieza"]');
      if(salto)salto.disabled=!v.lista;
      const marca=[v.senalIoT?.pieza?.id,v.guardados,v.errorLista,entregaFold(v)?.id].join();
      if(v.marca!==marca){v.marca=marca;mostrarEstado(cuerpo,disposicion(v.ctx));}
      else pintarPrevios(v);
      distribuir(v);
    };
    const b=cuerpo.querySelector('[data-xo="descargar"]');
    b.onclick=()=>{v.intento=true;descargar(v,refrescar);refrescar();};
    usarLista(v,refrescar);refrescar();
    clearTimeout(v.timerWeb);
    const leerWeb=async()=>{
      if(vista!==v||v.fuente!=="iot"||!v.cuerpo.isConnected)return;
      if(!document.hidden){
        const pares=disposicion(v.ctx).elementos.filter(x=>x.gemelo).map(x=>[x.id,claveSalida(v.ctx.storage,x.id)]).filter(x=>x[1]);
        const datos=pares.length?await acuses({leer:pares.map(x=>x[1])}):null;
        if(vista!==v||v.fuente!=="iot"||v.leerWeb!==leerWeb)return;
        v.web=Object.fromEntries(pares.map(([id,k])=>[id,datos?.salidas?.[k]]));
        actualizarHoja(cuerpo,disposicion(v.ctx),v);
      }
      v.timerWeb=setTimeout(leerWeb,15000);
    };
    v.leerWeb=leerWeb;v.timerWeb=setTimeout(leerWeb,1200);
  } else if(vista){pararLista(vista);clearTimeout(vista.timerWeb);vista.web=null;}
  const zona=cuerpo.querySelector(".xo-lista");
  zona.scrollTop=scroll.y; zona.scrollLeft=scroll.x;
  zona.querySelectorAll("[data-orden]").forEach(b=>b.onclick=()=>{
    S.dir=S.orden===b.dataset.orden?-S.dir:1;
    S.orden=b.dataset.orden;ordenar(zona.querySelector("table"),S.orden,S.dir);
    zona.scrollTop=0;
  });
  cuerpo.querySelector('[data-xo="live"]')?.addEventListener("click", (ev) => {
    if (!vista) { pintar(cuerpo, { ...ctx, macStudio: true, live: true }); return; }
    if(vista.modo) { activar(vista,""); return; }
    vista.live = !vista.live;
    if (!vista.live) vista.lupa=null;
    guardarPreferencias(vista);
    ev.currentTarget.setAttribute("aria-pressed", String(vista.live));
    if (!vista.live) cuerpo.querySelector(".xo-lupa")?.remove();
    mostrarEstado(cuerpo,disposicion(vista.ctx));
    consultar(vista);
  });
  cuerpo.querySelector('[data-xo="detectar"]')?.addEventListener("click", () => {
    const live = vista?.live ?? !!ctx.live;
    cerrarMonitores();
    guardarPreferencias({ ctx, detectar: true, ocultos: [], live:ctx.live });
    pintar(cuerpo, { ...ctx, macStudio: true, live });
  });
  cuerpo.querySelector('[data-xo="protector"]')?.addEventListener("click",()=>ctx.protector.mostrar());
  cuerpo.querySelector('[data-xo="escritorio"]')?.addEventListener("click",()=>{
    vista.protector=false; detenerCanal(vista); pintar(cuerpo,ctx);
  });
  cuerpo.querySelector('[data-xo="individual"]')?.addEventListener("click",()=>{
    if(vista.modo) activar(vista,"");
  });
  for(const modo of ["sincro","extendido"]) cuerpo.querySelector('[data-xo="'+modo+'"]')?.addEventListener("click",()=>{
    if(!vista.modo) vista.fuente=vista.protector?"win95":"iot";
    activar(vista,modo===vista.modo?"":modo);
  });
  cuerpo.querySelector('[data-xo="fuente"]')?.addEventListener("change",ev=>{ vista.fuente=ev.target.value; activar(vista,vista.modo); });
  cuerpo.querySelector('[data-xo="reajuste"]').addEventListener("click",()=>{
    const actual=disposicion(ctx);
    S.aviso="";
    guardar(ctx,{...actual,automatico:!actual.automatico});
    pintar(cuerpo,ctx);
    cuerpo.querySelector('[data-xo="reajuste"]').focus({preventScroll:true});
  });
  // ── Plantilla (Carlos, 28-12-2026): foto de la disposición de fondo y pantallas calcadas encima. ──
  const idXp = ctx.activo.id;
  const recibirFoto = async (file) => {
    try {
      const f = await PL.comprimirFoto(file);
      if (!PL.guardarFotoPlantilla(ctx.storage, idXp, f.foto, f.ancho, f.alto)) throw new Error("No hay espacio para guardar la foto en este navegador.");
      S.plantillaAviso = "Foto de plantilla guardada para «" + ctx.activo.nombre + "».";
    } catch (err) { S.plantillaAviso = err?.message || "No se ha podido usar esa imagen."; }
    S.plantillaAbierta = true;
    pintar(cuerpo, ctx);
  };
  cuerpo.querySelector('[data-xo="plantilla"]').addEventListener("click", () => {
    S.plantillaAbierta = !S.plantillaAbierta; S.plantillaAviso = "";
    if (!S.plantillaAbierta) S.editandoPuntos = null;
    pintar(cuerpo, ctx);
    cuerpo.querySelector('[data-xo="plantilla"]')?.focus({ preventScroll: true });
  });
  for (const b of cuerpo.querySelectorAll('[data-xo="modo-contenido"]')) b.addEventListener("click", () => {
    const modo = MC.normalizarModoContenido(b.dataset.modoContenido);
    if (esEmision(ctx) && vista?.planeta?.emision?.enviando) return;
    guardar(ctx, MC.fijarModoContenido(disposicion(ctx), modo));
    S.aviso = "";
    pintar(cuerpo, ctx);
    if (esEmision(ctx) && vista?.planeta) aplicarEmision(cuerpo, ctx, modo);
    cuerpo.querySelector('[data-xo="modo-contenido"][data-modo-contenido="' + modo + '"]')?.focus({ preventScroll: true });
  });
  cuerpo.querySelector('[data-xo="pantalla-completa"]')?.addEventListener("click", () => entrarPantallaCompleta(cuerpo, ctx));
  cuerpo.querySelector('[data-xo="salir-completa"]')?.addEventListener("click", () => salirPantallaCompleta(cuerpo, ctx));
  cuerpo.classList?.toggle("xo-pantalla-completa", !!S.completa);
  cuerpo.querySelector('[data-xo="previo"]')?.addEventListener("click", () => {
    S.previo = !S.previo;
    if (vista?.planeta) vista.planeta.previoActivo = S.previo;
    if (S.previo && vista?.planeta) refrescarPlaneta(vista);
    pintar(cuerpo, ctx);
    if (S.previo && vista?.planeta) pintarPrevio(cuerpo, ctx);
    cuerpo.querySelector('[data-xo="previo"]')?.focus({ preventScroll: true });
  });
  const areaFondo = cuerpo.querySelector(".xo-area");
  if (areaFondo && !areaFondo._xoFondoSel) {
    areaFondo._xoFondoSel = true;
    areaFondo.addEventListener("dblclick", (ev) => {
      if (!S.editandoPuntos) return;
      ev.preventDefault(); ev.stopPropagation();
      guardarYSalirPuntos(cuerpo, ctx);
    });
    areaFondo.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || ev.ctrlKey || ev.metaKey) return;
      if (ev.target.closest(".xo-el")) return;
      S.multi = []; S.sel = null; S.selVacia = true;
      for (const el of cuerpo.querySelectorAll(".xo-el,.xo-fila")) { el.classList.remove("sel"); if (el.matches(".xo-fila")) el.setAttribute("aria-selected", "false"); }
      pintarSeleccionMultiple(cuerpo);
    });
  }
  cuerpo.querySelector('[data-xo="plantilla-subir"]')?.addEventListener("click", () => cuerpo.querySelector('[data-xo="plantilla-archivo"]').click());
  cuerpo.querySelector('[data-xo="plantilla-archivo"]')?.addEventListener("change", (ev) => { const f = ev.target.files?.[0]; if (f) recibirFoto(f); });
  cuerpo.querySelector('[data-xo="plantilla-visible"]')?.addEventListener("click", () => {
    const p = PL.leerPlantilla(ctx.storage, idXp);
    PL.fijarVisiblePlantilla(ctx.storage, idXp, !p.visible);
    pintar(cuerpo, ctx);
  });
  const rango = cuerpo.querySelector('[data-xo="plantilla-opacidad"]');
  rango?.addEventListener("input", () => {
    const v = (+rango.value || 0) / 100;
    PL.fijarOpacidadPlantilla(ctx.storage, idXp, v);
    const img = cuerpo.querySelector(".xo-plantilla-fondo");
    if (img) img.style.opacity = String(v);
    const pct = cuerpo.querySelector('[data-xo="plantilla-pct"]');
    if (pct) pct.textContent = Math.round(v * 100) + " %";
  });
  const ajustar = () => {
    const p = PL.leerPlantilla(ctx.storage, idXp);
    guardar(ctx, PL.autoajustarPlantilla(disposicion(ctx), idXp, p.url ? p : null));
    S.plantillaAviso = idXp === "planeta" ? "Pantallas recolocadas sobre la plantilla de Planeta Terminator." : "Pantallas centradas" + (p.url ? " sobre la foto." : ".");
    pintar(cuerpo, ctx);
  };
  cuerpo.querySelector('[data-xo="plantilla-auto"]')?.addEventListener("click", ajustar);
  cuerpo.querySelector('[data-xo="plantilla-restaurar"]')?.addEventListener("click", ajustar);
  cuerpo.querySelector('[data-xo="puntos-ajustar"]')?.addEventListener("click", () => {
    if (S.sel && !S.selVacia) entrarEdicionPuntos(S.sel, cuerpo, ctx);
  });
  cuerpo.querySelector('[data-xo="puntos-guardar"]')?.addEventListener("click", () => guardarYSalirPuntos(cuerpo, ctx));
  cuerpo.querySelector('[data-xo="plantilla-quitar"]')?.addEventListener("click", () => {
    PL.quitarFotoPlantilla(ctx.storage, idXp);
    S.plantillaAviso = "Foto quitada. Las pantallas conservan su posición.";
    pintar(cuerpo, ctx);
  });
  for (const [k, f] of [["menos", 0.9], ["mas", 1.1]]) {
    cuerpo.querySelector('.xo-plantilla [data-xo="' + k + '"]')?.addEventListener("click", () => {
      if (!S.sel) return;
      let nd = disposicion(ctx);
      for (const sid of seleccionadas()) nd = PL.redimensionar(nd, sid, f);
      guardar(ctx, nd);
      pintar(cuerpo, ctx);
    });
  }
  cuerpo._xoPlantillaCtx = ctx;
  cuerpo._xoPlantillaFoto = recibirFoto;
  if (!cuerpo._xoPlantillaPegar) {
    cuerpo._xoPlantillaPegar = true;
    cuerpo.addEventListener("paste", (ev) => {
      const f = [...(ev.clipboardData?.files || [])].find((x) => PL.FOTO_TIPOS.test(x.type));
      if (!f || !S.plantillaAbierta) return;
      ev.preventDefault();
      cuerpo._xoPlantillaFoto(f);
    });
    cuerpo.addEventListener("dragover", (ev) => { if ([...(ev.dataTransfer?.types || [])].includes("Files")) ev.preventDefault(); });
    cuerpo.addEventListener("drop", (ev) => {
      const f = [...(ev.dataTransfer?.files || [])].find((x) => PL.FOTO_TIPOS.test(x.type));
      if (!f) return;
      ev.preventDefault();
      cuerpo._xoPlantillaFoto(f);
    });
  }
  // El plano es el formato «Custom» del Adaptador (admira.studio). Se abre aparte para no perder el escritorio.
  cuerpo.querySelector('[data-xo="adaptador"]').addEventListener("click",()=>{
    const plano=planoParaAdaptador(disposicion(ctx),ctx.activo.nombre,seleccionadas(),disponibilidadActual(disposicion(ctx)));
    if(plano){ window.open(enlaceAdaptador(plano),"_blank","noopener"); return; }
    S.aviso="Añade alguna pantalla al plano para usarlo en el Adaptador.";
    pintar(cuerpo,ctx);
  });
  cuerpo.querySelector('[data-xo="todos"]')?.addEventListener("click",async()=>{
    const v=vista, catalogo=await gemelos(ctx.fetch);
    if(v!==vista||!cuerpo.isConnected) return;
    v.ocultos=[];
    guardar(ctx,D.agregarEquipos(disposicion(ctx),catalogo.gemelos,[...D.BASICA_GEMELOS,...D.PEQUENOS,...catalogo.gemelos.map(g=>g.id)]));
    activar(v,""); secundarios(v);
  });
  function ampliar(e) {
    if(!vista || !D.EQUIPOS.includes(e?.gemelo)) return;
    if(vista.modo) limpiarPrevios(vista);
    vista.modo="";vista.lupa=e;vista.live=true; guardarPreferencias(vista); pintar(cuerpo,ctx);
  }
  function abrirGemelo(e,origen) {
    const url=enlaceGemelo(S.gem?.gemelos,e.gemelo);
    if(!url)return;
    const dialogo=document.createElement("dialog");
    dialogo.className="xo-gemelo";
    dialogo.setAttribute("aria-label","Gemelo digital de "+e.nombre);
    const cabecera=document.createElement("header");
    const titulo=document.createElement("span");
    titulo.textContent=e.nombre+" · Gemelo digital";
    const enlace=document.createElement("a");
    enlace.href=url;
    enlace.textContent="Abrir en ainimation.studio";
    enlace.referrerPolicy="no-referrer";
    const cerrar=document.createElement("button");
    cerrar.type="button";cerrar.textContent="Cerrar ×";
    cabecera.append(titulo,enlace,cerrar);
    const escena=document.createElement("iframe");
    escena.title="AInimation Studio · "+e.nombre;
    escena.referrerPolicy="no-referrer";
    escena.src=url;
    dialogo.append(cabecera,escena);
    const v=vista;
    if(v) v.gemeloAbierto=dialogo;
    document.body.append(dialogo);
    dialogo.addEventListener("keydown",ev=>ev.stopPropagation());
    dialogo.addEventListener("close",()=>{
      dialogo.remove();
      if(v?.gemeloAbierto===dialogo) v.gemeloAbierto=null;
      if(origen.isConnected) origen.focus({preventScroll:true});
    },{once:true});
    cerrar.onclick=()=>dialogo.close();
    dialogo.showModal();
    cerrar.focus();
  }
  function ejecutar(el,ev) {
    const e=d.elementos.find(e=>e.id===el.dataset.el);
    if(!e)return;
    if(e.id===D.ID_NAVEGADOR_EL && localTv){ ctx.protector.mostrar(); return; }
    if(ev.target.closest(".xo-nom") && e.gemelo) return abrirGemelo(e,el);
    const celda=ev.target.closest("td");
    if(celda && (celda.cellIndex===1 || celda.cellIndex===2)) {
      if(celda.dataset.accion==="gemelo") {
        abrirGemelo(e,celda);
      } else if(celda.dataset.accion==="arrancar") arrancar(vista,e);
      return;
    }
    ampliar(e);
  }
  cuerpo.querySelectorAll(".xo-el,.xo-fila").forEach(el=>el.addEventListener("dblclick",ev=>{
    ev.stopPropagation();
    clearTimeout(esperaSeleccion);
    if (el.matches(".xo-el") && modoPuntosDisponible(cuerpo, ctx)) {
      if (S.editandoPuntos) guardarYSalirPuntos(cuerpo, ctx);
      else entrarEdicionPuntos(el.dataset.el, cuerpo, ctx);
      return;
    }
    if (S.editandoPuntos) { guardarYSalirPuntos(cuerpo, ctx); return; }
    if(el.matches(".xo-fila")) seleccionar(el.dataset.el);
    ejecutar(el,ev);
  }));
  // eventos
  cuerpo.querySelector('[data-xo="xpace"]').addEventListener("change", (ev) => { S.sel = null; S.editandoPuntos = null; ctx.onElegirXpace(ev.target.value); });
  if (S.pendienteBasica && ctx.activo.id === "navegador") { S.pendienteBasica = false; cuerpo.querySelector('[data-xo="basica"]').click(); }
  if (esEmision(ctx)) {
    const destinoSel = cuerpo.querySelector('[data-xo="destino"]');
    if (destinoSel) destinoSel.addEventListener("change", (ev) => { if (ev.target.value) seleccionar(ev.target.value); });
    montarMenuPlaneta(cuerpo, d, ctx, seleccionar);
    if (esPlaneta(ctx)) montarAudio(cuerpo, ctx);
    const vArrastre = vista;
    montarArrastre(cuerpo, {
      xpace: ctx.activo.id,
      fetch: ctx.fetch,
      seleccionadas: () => seleccionadas(),
      emision: vista?.planeta?.emision || null,
      activoPlaneta: () => esEmision(vista?.ctx || ctx) && (vista?.ctx || ctx).activo.id === ctx.activo.id,
      alCambiar: (d) => {
        const em = vArrastre?.planeta?.emision;
        if (!em || vista !== vArrastre) return;
        if (d.copia) em.copia = d.copia;
        if (d.orden !== undefined) em.orden = d.orden;
        if (d.players) em.players = d.players;
        try { pintarEmision(cuerpo, ctx, disposicion(ctx)); } catch {}
      }
    });
    if (!S.gem) gemelos(ctx.fetch).then(() => {
      if (cuerpo.isConnected && esEmision(ctx) && cuerpo.querySelector('[data-xo="xpace"]')?.value === ctx.activo.id) montarMenuPlaneta(cuerpo, disposicion(ctx), ctx, seleccionar);
    });
  }
  if (!esEmision(ctx)) desactivarArrastre(cuerpo);
  cuerpo.querySelector('[data-xo="basica"]').addEventListener("click", async () => {
    // La «Configuración básica» es de «Este navegador»: desde Planeta se cambia allí antes de aplicarla.
    if (esEmision(ctx)) { S.pendienteBasica = true; ctx.onElegirXpace("navegador"); return; }
    if (!S.gem?.gemelos.length) S.gem = null;
    const gg = await gemelos(ctx.fetch);
    if (cuerpo.isConnected && cuerpo.querySelector('[data-xo="xpace"]').value !== ctx.activo.id) return;
    const r = D.configuracionBasica(ctx.medida, gg.gemelos);
    S.aviso = r.faltan.length ? "No están en el catálogo de gemelos: " + r.faltan.join(", ") + "." : "";
    if (r.faltan.length) { pintar(cuerpo, ctx); return; }
    if (ctx.activo.id === "navegador") {
      ctx = { ...ctx, live: vista?.live ?? !!ctx.live };
      guardarPreferencias({ ctx, detectar: true, ocultos: [], live:ctx.live });
      cerrarMonitores();
    }
    const nuevo = { ...r.disp, xpace: ctx.activo.id,automatico:d.automatico };
    guardar(ctx, nuevo); S.sel = nuevo.elementos.find((e) => e.estadoFold)?.id || null; S.pop = false; pintar(cuerpo, ctx);
  });
  cuerpo.querySelector('[data-xo="anadir"]').addEventListener("click", async () => { S.pop = !S.pop; pintar(cuerpo, ctx); if (S.pop && !S.gem) { await gemelos(ctx.fetch); pintar(cuerpo, ctx); } });
  function quitar(id){
    const antes=disposicion(ctx);
    const e=antes.elementos.find(x=>x.id===id);
    if(!e||e.id===D.ID_NAVEGADOR_EL)return;
    const nuevo=D.quitar(antes,id);
    if(vista && e.gemelo && !nuevo.elementos.some(x=>D.canal(x.gemelo)===D.canal(e.gemelo))) {
      vista.ocultos=[...new Set([...vista.ocultos,e.gemelo])];
      if(vista.modo && vista.fuente===D.canal(e.gemelo)) vista.fuente="iot";
      guardarPreferencias(vista);
    }
    if(vista?.lupa?.id===id)vista.lupa=null;
    if(S.sel===id)S.sel=null;
    guardar(ctx,nuevo);pintar(cuerpo,ctx);
  }
  cuerpo.querySelectorAll(".xo-quitar").forEach(b=>{
    for(const tipo of ["pointerdown","keydown","dblclick"]) b.addEventListener(tipo,ev=>ev.stopPropagation());
    b.onclick=ev=>{ev.stopPropagation();quitar(b.dataset.quitar)};
  });
  cuerpo.querySelectorAll(".xo-fila").forEach(tr=>tr.onkeydown=ev=>{
    if(["Enter"," "].includes(ev.key)){
      ev.preventDefault();ev.stopPropagation();
      if(ev.repeat)return;
      if(ev.target.closest("[data-accion]")) ejecutar(tr,ev);
      else tr.click();
    }
  });
  // Rotar es local. No reconstruir la ventana ni resincronizar el vídeo al cambiar la geometría.
  const rotar=cuerpo.querySelector('[data-xo="rotar"]');
  function estadoRotar(){
    if(!rotar)return;
    rotar.disabled=!!modo || !D.EQUIPOS.includes(selEl?.gemelo);
    rotar.setAttribute("aria-pressed",String(!rotar.disabled && selEl.rot===90));
    rotar.title=modo?"Cambia a Individual para rotar el previo":rotar.disabled?"Elige un equipo en el mando":
      (selEl.rot===90?"Restablecer":"Rotar 90°")+" · "+selEl.nombre+" · Solo en XpaceOS";
  }
  if(rotar)rotar.onclick=()=>{
    if(rotar.disabled || vista?.arrastrando || vista?.cuerpo!==cuerpo)return;
    clearTimeout(esperaSeleccion);
    guardar(ctx,D.girar(disposicion(ctx),selEl.id));
    d=vista.disp=disposicion(ctx);
    selEl=d.elementos.find(e=>e.id===S.sel);
    if(vista.lupa?.id===selEl.id){
      vista.lupa=selEl;
      area.querySelector(".xo-grande").dataset.rot=String(selEl.rot);
    }
    const numeros=D.numerar(d.elementos,d.automatico);
    for(const o of cuerpo.querySelectorAll('[data-xo="destino"] option')){
      const e=d.elementos.find(x=>x.id===o.value);
      if(e)o.textContent=numeros[e.id]+" · "+e.nombre;
    }
    redibujar();
    actualizarHoja(cuerpo,d,vista);
    actualizarMiniaturas(vista);
    estadoRotar();
  };
  function enlazarControles() {
    estadoRotar();
    for (const op of ["salida","copiar"]) cuerpo.querySelector('[data-xo="'+op+'"]')?.addEventListener("click",async ev=>{
      if(!selEl || !vista?.fuente) { ev.currentTarget.textContent="Elige una fuente"; return; }
      let url=enlaceSalida(location.origin,vista.modo,vista.fuente,D.cajaTotal(d.elementos),{...selEl,...D.huella(selEl)});
      if(vista.fuente==="win95"&&vista.tv)url+="&protector="+vista.tv.canal;
      if(vista.fuente==="iot"&&vista.avance)url+="&avance="+vista.avance;
      if(D.canal(selEl.gemelo)==="samsung-fold" && enlaceFold(vista))url=enlaceFold(vista);
      else if(vista.fuente==="iot" && selEl.gemelo){
        const clave=claveSalida(ctx.storage,selEl.id);
        if(clave)url+="#salida="+clave;
      }
      const b=ev.currentTarget;
      if(op==="salida") window.open(url,"_blank","noopener,noreferrer");
      else {
        try { await navigator.clipboard.writeText(url); b.textContent="Enlace copiado · "+selEl.nombre; }
        catch { window.prompt("Enlace de salida de "+selEl.nombre,url); }
      }
    });
    cuerpo.querySelector('[data-xo="ampliar"]')?.addEventListener("click",()=>ampliar(selEl));
    const btn = (k, fn) => { const b = cuerpo.querySelector('[data-xo="' + k + '"]'); if (b) b.addEventListener("click", () => { fn(); pintar(cuerpo, ctx); }); };
    cuerpo.querySelector('[data-xo="panel"]')?.addEventListener("change", (ev) => {
      guardar(ctx, D.cambiarFold(disposicion(ctx), selEl.id, ev.target.value, fold));
      S.aviso = ""; pintar(cuerpo, ctx);
      cuerpo.querySelector('[data-xo="panel"]')?.focus();
    });
    btn("principal", () => guardar(ctx, D.marcarPrincipal(disposicion(ctx), S.sel)));
    btn("girar", () => guardar(ctx, D.girar(disposicion(ctx), S.sel)));
    cuerpo.querySelector('[data-xo="quitar"]').onclick=()=>quitar(S.sel);
    const tele = cuerpo.querySelector('[data-xo="telemetria"]');
    if (tele) tele.onclick = () => ctx.abrirTelemetria([...new Set(seleccionadas().map((id) => D.maquinaPlaneta(id)?.id).filter(Boolean))]);
    btn("res", () => {
      const a = cuerpo.querySelector('[data-xo="ancho"]').value, b = cuerpo.querySelector('[data-xo="alto"]').value;
      guardar(ctx, D.fijarResolucion(disposicion(ctx), S.sel, a, b));
    });
    cuerpo.querySelectorAll(".xo-edit input").forEach((i) => i.addEventListener("keydown", (ev) => { ev.stopPropagation(); if (ev.key === "Enter") cuerpo.querySelector('[data-xo="res"]').click(); }));
  }
  // Conservar las celdas y las superficies LIVE entre el primer clic y el doble clic.
  function seleccionar(id, conservar) {
    if (S.editandoPuntos && id !== S.editandoPuntos) S.editandoPuntos = null;
    if (!conservar && !(Array.isArray(S.multi) && S.multi.length > 1 && S.multi.includes(id) && S.sel === id)) soloSeleccion(id);
    if (conservar) { /* mantiene la selección múltiple */ }
    pintarSeleccionMultiple(cuerpo);
    if(selEl?.id===id) { refrescarMarcas(); return; }
    selEl=d.elementos.find(x=>x.id===id);
    S.sel=id;
    for(const el of cuerpo.querySelectorAll(".xo-el,.xo-fila")) {
      const activa=estaSeleccionada(el.dataset.el);
      el.classList.toggle("sel",activa);
      if(el.matches(".xo-fila")) el.setAttribute("aria-selected",String(activa));
    }
    const bloque=cuerpo.querySelector(".xo-seleccion");
    const descarga=bloque.querySelector('[data-xo="descargar"]');
    bloque.innerHTML=controlesSeleccion();
    if(descarga) bloque.querySelector('[data-xo="descargar"]')?.replaceWith(descarga);
    enlazarControles();
    pintarSeleccionMultiple(cuerpo);
    if(vista) mostrarEstado(cuerpo,d);
    if (esEmision(ctx)) {
      const ds = cuerpo.querySelector('[data-xo="destino"]');
      if (ds) ds.value = d.elementos.some((x) => x.id === id && (D.maquinaPlaneta(x)||dispositivoMix(x))) ? id : "";
    }
  }
  function refrescarMarcas() {
    for (const el of cuerpo.querySelectorAll(".xo-el,.xo-fila")) {
      const activa = estaSeleccionada(el.dataset.el);
      el.classList.toggle("sel", activa);
      if (el.matches(".xo-fila")) el.setAttribute("aria-selected", String(activa));
    }
    pintarSeleccionMultiple(cuerpo);
  }
  enlazarControles();
  // El editor de resolución añade una línea al seleccionar el primer móvil.
  // Evitar que mueva la segunda pulsación a la fila vecina en ventanas pequeñas.
  let esperaSeleccion;
  cuerpo.querySelectorAll(".xo-fila").forEach(tr=>tr.onclick=ev=>{
    clearTimeout(esperaSeleccion);
    const suma = ev.ctrlKey || ev.metaKey;
    if (suma) { alternarSeleccion(tr.dataset.el); if (S.sel) seleccionar(S.sel, true); else { selEl = null; refrescarMarcas(); } return; }
    soloSeleccion(tr.dataset.el);
    if(ev.detail===0) seleccionar(tr.dataset.el);
    else if(ev.detail===1) esperaSeleccion=setTimeout(()=>{
      if(tr.isConnected) { soloSeleccion(tr.dataset.el); seleccionar(tr.dataset.el); }
    },520);
  });

}

function identificar(rect,e,estado,contenido) {
  const info=descripcion(e,D.canal(e.gemelo),ETQ[e.tipo],panelTxt(e),resTxt(e),estado,contenido);
  rect.setAttribute("data-info",info);
  if (!rect.hasAttribute?.("aria-describedby")) rect.title=info;
  else {
    const ayuda=rect.closest(".xo-area").querySelector(".xo-ayuda");
    if(ayuda && ayuda.textContent!==info) ayuda.textContent=info;
  }
  rect.setAttribute("aria-label",rect.querySelector(".xo-num").textContent+" · "+info.replaceAll("\n"," · "));
}

function accionCelda(td,accion,nombre,destino) {
  if(!accion) {
    for(const a of ["data-accion","tabindex","role","aria-label"]) td.removeAttribute(a);
    return;
  }
  td.dataset.accion=accion;
  td.tabIndex=0;
  td.setAttribute("role",accion==="gemelo"?"link":"button");
  td.title+=" · Doble clic o Intro para "+destino;
  td.setAttribute("aria-label",accion==="gemelo"?td.title:nombre+" · "+td.title);
}

async function arrancar(v,e,opciones) {
  if(!v || v!==vista) return;
  const id=D.canal(e.gemelo), salida=usaSalida(v,id)?v.proyeccion:null;
  const tipo=salida?"player":(tipoArranque(id,v.datos?.[id])||(opciones?.forzar&&PUENTE_FISICO.has(id)?"player":""));
  if(!tipo || v.arranques.has(id))return;
  const repintar=()=>{ if(v===vista && v.cuerpo.isConnected) mostrarEstado(v.cuerpo,disposicion(v.ctx)); };
  if(tipo!=="player") {
    if(tipo==="local") v.avisoOrden=e.nombre+" · "+instruccionLocal(id);
    else {
      v.avisoOrden=e.nombre+" · Depende de AdmiraNeXT"+tipo.slice(-2)+". Confirma el encendido del ordenador en Dispositivos.";
      if(v.ctx.pedirEncendido?.(tipo)===false) v.avisoOrden="Ya hay una solicitud pendiente en Dispositivos. Revísala antes de iniciar otra.";
    }
    repintar(); return;
  }
  const pedido={nombre:e.nombre,salida,inicio:performance.now(),control:new AbortController(),tinta:id==="eink-sy11-ab"};
  v.arranques.set(id,pedido);
  v.avisoOrden="";
  repintar();
  const limite=setTimeout(()=>pedido.control.abort(),9000);
  try {
    const res=salida?await reabrirFold(v):await solicitarArranque(v.ctx.fetch||fetch,id,pedido.control.signal);
    if(v!==vista || v.arranques.get(id)!==pedido)return;
    pedido.aceptado=true;
    v.avisoOrden=e.nombre+(res.usb?" · En cola para el Mac Studio. Esperando señal…":" · Reanudación solicitada. Esperando señal…");
    if(pedido.tinta) secundarios(v); else consultar(v);
  } catch(err) {
    if(v!==vista || v.arranques.get(id)!==pedido)return;
    v.arranques.delete(id);
    v.avisoOrden=e.nombre+" · "+(err.name==="Error"?err.message:"No se ha podido confirmar el envío.");
  } finally { clearTimeout(limite); repintar(); }
}

function botonCerrar(e){
  if(e.id===D.ID_NAVEGADOR_EL||D.maquinaPlaneta(e)||dispositivoMix(e)||["fp-iphone-duo","fp-samsung-fold8-ultra"].includes(e.id))return "";
  return '<button type="button" class="xo-quitar" data-quitar="'+esc(e.id)+'" aria-label="Cerrar '+esc(e.nombre)+'" title="Quitar del plano y reagrupar sin apagar el equipo">×</button>';
}
function actualizarHoja(cuerpo,d,v) {
  const tabla=cuerpo.querySelector(".xo-hoja");
  if(!tabla)return;
  const num=D.numerar(d.elementos,d.automatico);
  const reparto=repartoActual(d);
  for(const tr of tabla.querySelectorAll(".xo-fila")) {
    const e=d.elementos.find(x=>x.id===tr.dataset.el);
    if(!e)continue;
    const local=e.id===D.ID_NAVEGADOR_EL;
    const id=local?(v?.modo?v.fuente:"win95"):D.canal(e.gemelo),s=v?.datos?.[id],t=D.tamano(e);
    // El lienzo se pinta en la orientación original. CSS gira el fotograma y los GIF por igual.
    const girado=!v?.modo && e.rot===90;
    tr.dataset.rot=girado?"90":"0";
    const canvas=tr.cells[0].querySelector("canvas");
    if(canvas && canvas.width!==(girado?64:112)){
      canvas.width=girado?64:112;
      canvas.height=girado?112:64;
    }
    const resumen=resumenFila(s,v?.iot.listas?.datos?.[id]);
    const comun=v?.modo && v.fuente==="iot";
    const web=comun&&v.web?.[e.id];
    const acuse=comun && !local && id==="samsung-fold" && v.proyeccion?.senal;
    const entregada=acuse && entregaFold(v);
    const pedido=!local && v?.arranques.get(id);
    const estado=entregada?"Online · Salida #IoT":pedido ? (pedido.aceptado?"Esperando señal":"Solicitando…") : local?(v?.modo?(v.modo==="sincro"?"Sincro":"Extendido")+(s?.pieza?" · "+(s.estado==="pausa"?"En pausa":"En emisión"):" · Esperando señal"):v?.protector?estadoVisible(s)||"Esperando señal":"Este navegador"):estadoVisible(s)||(d.xpace===D.FP_ID&&estadoTextoFoldPhones(e))||(v&&!v.datos?"Buscando…":"Sin datos");
    const fp=d.xpace===D.FP_ID?datosNavegadorFoldPhones(e):null;
    const fpNav=fp?.canal==="win95";
    escribirFila(tr,{numero:num[e.id],nombre:e.nombre,estado,...filaModo(d,reparto,e.id),senal:entregada?"emitiendo":s?.falloTaza===11303?"desconectado":s?.estado,puente:s?.puente,
      ...resumen,...(comun&&(local||web||entregada)?{playlist:local?"#IoT · previo":"#IoT · salida web",total:IOT.length,descargados:local?v.guardados??null:web?.n??null,programada:false,cola:false,inventario:null}:{}),
      hora:entregada?acuse.ts:s?.visto,envio:s?.envio,res:t.desconocido?null:t.w*t.h,resTxt:resTxt(e),orientacion:D.orientacionD(e),
      tipo:(d.xpace===D.FP_ID&&D.fpDispositivo(e))?"Móvil plegable":ETQ[e.tipo]||e.tipo,principal:e.principal?"Sí":"No",titulo:entregada?entregada.titulo:comun&&local?v.datos?.iot?.titulo:s?.titulo,
      ...(fp?{estado:fpNav?fp.texto:estado+" · "+(/Este navegador$|This browser$/.exec(fp.texto)?.[0]||"")}:{}),
      ...(fpNav?{senal:fp.conectado?"conectado":"desconectado",puente:false,hora:fp.ultimaSenal}:{})});
    const url=enlaceGemelo(S.gem?.gemelos,e.gemelo);
    const tipo=local||entregada?"":usaSalida(v,id)?"salida":tipoArranque(id,s);
    const destino=tipo==="salida"?"reabrir la salida #IoT del Fold":tipo==="player"?"arrancar el player":tipo==="local"?"consultar cómo arrancarlo":
      "solicitar el encendido de AdmiraNeXT"+tipo.slice(-2)+" con PIN";
    pintarIconosAudio(cuerpo);
    accionCelda(tr.cells[1],url?"gemelo":"",e.nombre,"abrir el gemelo en ainimation.studio");
    accionCelda(tr.cells[2],tipo&&!pedido?"arrancar":"",e.nombre,destino);
    if(local && v?.ctx.protector) accionCelda(tr.cells[2],"protector",e.nombre,"lanzar el protector de Win95");
    if(pedido) tr.cells[2].querySelector("[data-monitor]").dataset.estado="solicitado";
  }
  ordenar(tabla,S.orden,S.dir);
}

// En el plano caben equipos de solo unos píxeles. La ayuda vive fuera de
// cada rectángulo para evitar el recorte, incluido el escalado del escritorio.
function enlazarAyuda(r,area) {
  function ocultar() {
    if(!r.hasAttribute("aria-describedby"))return;
    area.querySelector(".xo-ayuda")?.remove();
    r.removeAttribute("aria-describedby");
    r.title=r.dataset.info;
  }
  function mostrar(ev) {
    if(ev.buttons || ev.pointerType==="touch" || ev.target.closest(".xo-quitar")) { ocultar(); return; }
    let ayuda=area.querySelector(".xo-ayuda");
    if(!ayuda) {
      ayuda=document.createElement("div");
      ayuda.className="xo-ayuda";
      ayuda.id="xo-ayuda";
      ayuda.setAttribute("role","tooltip");
      area.appendChild(ayuda);
    }
    const anterior=area.querySelector('[aria-describedby="xo-ayuda"]');
    if(anterior && anterior!==r) {
      anterior.title=anterior.dataset.info;
      anterior.removeAttribute("aria-describedby");
    }
    r.removeAttribute("title");
    r.setAttribute("aria-describedby",ayuda.id);
    if(ayuda.textContent!==r.dataset.info) ayuda.textContent=r.dataset.info;
    // La ayuda se comparte entre equipos. Solo el navegador aporta una
    // copia ampliada del escritorio, con la proporción real de Win95.
    const escritorio=r.querySelector(".xo-espejo img");
    const copia=ayuda.querySelector("img");
    if(escritorio && !copia) {
      const escenario=r.closest("#stage");
      const w=escenario?.clientWidth||area.clientWidth,h=escenario?.clientHeight||area.clientHeight;
      const escala=Math.min(1,256/w,area.clientWidth*0.49/w,(area.clientHeight-24)/h);
      if(escala>0 && Number.isFinite(escala)) {
        const imagen=escritorio.cloneNode(false);
        imagen.alt="";
        imagen.width=Math.round(w*escala);
        imagen.height=Math.round(h*escala);
        ayuda.prepend(imagen);
      }
    } else if(!escritorio) copia?.remove();
    const a=area.getBoundingClientRect(), k=a.width/area.clientWidth||1;
    const x=ev.clientX==null?r.offsetLeft:(ev.clientX-a.left)/k;
    const y=ev.clientY==null?r.offsetTop:(ev.clientY-a.top)/k;
    const derecha=area.clientWidth-ayuda.offsetWidth-5;
    const abajo=area.clientHeight-ayuda.offsetHeight-5;
    const izquierda=x-ayuda.offsetWidth-12;
    const lado=x+12>derecha && izquierda>=3 ? izquierda : Math.min(x+12,derecha);
    const arriba=escritorio ? y-ayuda.offsetHeight/2 : y+22>abajo ? y-ayuda.offsetHeight-9 : y+22;
    ayuda.style.left=Math.max(3,lado)+"px";
    ayuda.style.top=Math.max(3,Math.min(arriba,abajo))+"px";
  }
  for(const t of ["pointerenter","pointermove","focus"])r.addEventListener(t,mostrar);
  for(const t of ["pointerleave","pointerdown","blur"])r.addEventListener(t,ocultar);
  r.addEventListener("keydown",ev=>{if(ev.key==="Escape") ocultar();});
}

/** Con la foto de plantilla visible, la escala es la de la foto (más lo que se salga de ella). */
function escalaArea(d, W, H, ctx) {
  const p = ctx ? PL.leerPlantilla(ctx.storage, ctx.activo.id) : null;
  if (!p || !p.visible || !p.ancho || !p.alto) return D.escalaPara(d.elementos, W, H, 14);
  const rc = p.recorte;
  const marco = rc ? { id: "__foto", x: rc.x, y: rc.y, ancho: rc.ancho, alto: rc.alto, rot: 0 } : { id: "__foto", x: 0, y: 0, ancho: p.ancho, alto: p.alto, rot: 0 };
  return D.escalaPara([marco, ...d.elementos.filter((e) => e.x + D.huella(e).w > 0 && e.y + D.huella(e).h > 0)], W, H, 6);
}
function ponerFondoPlantilla(area, ctx, esc) {
  const p = PL.leerPlantilla(ctx.storage, ctx.activo.id);
  let img = area.querySelector(".xo-plantilla-fondo");
  if (!p.visible || !p.ancho) { img?.remove(); area.classList?.remove("xo-con-plantilla"); return p; }
  if (!img) {
    img = document.createElement("img");
    img.className = "xo-plantilla-fondo";
    img.alt = "Foto de la plantilla";
    img.draggable = false;
    area.prepend(img);
  }
  if (img.getAttribute("src") !== p.url) img.setAttribute("src", p.url);
  img.style.opacity = String(p.opacidad);
  img.style.left = Math.round(esc.ox) + "px";
  img.style.top = Math.round(esc.oy) + "px";
  img.style.width = Math.round(p.ancho * esc.k) + "px";
  img.style.height = Math.round(p.alto * esc.k) + "px";
  area.classList?.add("xo-con-plantilla");
  return p;
}

function pintarArea(area, leerPlano, num, ctx, cuerpo, seleccionar) {
  const d=leerPlano();
  const W = area.clientWidth || 300, H = area.clientHeight || 140;
  const esc0 = escalaArea(d, W, H, ctx);
  ponerFondoPlantilla(area, ctx, esc0);
  for (const e of d.elementos) {
    const r = document.createElement("div");
    r.className = "xo-el" + (e.principal ? " pri" : "") + (estaSeleccionada(e.id) ? " sel" : "") + (D.huella(e).desconocido ? " desc" : "");
    r.setAttribute("data-el", e.id);
    r.setAttribute("role", "button"); r.tabIndex = 0;
    r.setAttribute("aria-label", num[e.id] + " · " + e.nombre + " · " + (e.estadoFold ? panelTxt(e) + " · " : "") + resTxt(e));
    colocar(r,e,esc0);
    aplicarEsquinas(r,e,esc0);
    r.innerHTML = '<b class="xo-num">' + num[e.id] + "</b>" + '<span class="xo-nom">' + esc(e.nombre) + "</span>" + indicador(e)+botonCerrar(e);
    area.appendChild(r);
    // el nombre solo se enseña si cabe entero (nada de «…» ni palabras partidas); si no, solo el número
    const nom = r.querySelector(".xo-nom");
    nom.hidden=nom.scrollWidth>r.clientWidth-6||r.clientHeight<34;
    identificar(r,e);
    if(e.id===D.ID_NAVEGADOR_EL && !vista?.modo && !vista?.protector && r.isConnected) {
      const actualizar=montarEspejo(r,num[e.id]);
      if(vista) vista.espejo=()=>{
        actualizar?.();
        if(!r.hasAttribute("aria-describedby"))return;
        const copia=area.querySelector(".xo-ayuda img");
        if(copia) {
          const img=r.querySelector(".xo-espejo img");
          if(img && img.src!==copia.src) copia.src=img.src;
        }
      };
      actualizar?.();
      identificar(r,e,"Escritorio de Win95");
    }
    if(e.gemelo || e.id===D.ID_NAVEGADOR_EL) enlazarAyuda(r,area);
    // El cierre de un IoT diminuto sigue disponible en su fila y en Quitar.
    if(r.clientHeight<26 || r.clientWidth<34) r.classList?.add("xo-mini");
    arrastre(r,e.id,esc0,ctx,cuerpo,seleccionar,area,leerPlano);
  }
  return ()=>{
    if(area.classList?.contains("xo-arrastrando"))return;
    const d=leerPlano();
    const numeros=D.numerar(d.elementos,d.automatico);
    const W=area.clientWidth,H=area.clientHeight;
    if(!W||!H)return;
    Object.assign(esc0,escalaArea(d,W,H,ctx));
    ponerFondoPlantilla(area,ctx,esc0);
    for(const r of area.querySelectorAll(".xo-el")){
      const e=d.elementos.find(x=>x.id===r.dataset.el);
      if(!e)continue;
      colocar(r,e,esc0);
    aplicarEsquinas(r,e,esc0);
      r.querySelector(".xo-num").textContent=numeros[e.id];
      if(e.gemelo){
        const s=vista?.datos?.[D.canal(e.gemelo)];
        identificar(r,e,estadoVisible(s),s?.titulo);
      }
      const nom=r.querySelector(".xo-nom");
      if(nom){
        nom.hidden=false;
        nom.hidden=nom.scrollWidth>r.clientWidth-6||r.clientHeight<34;
      }
      r.classList.toggle("xo-mini",r.clientHeight<26||r.clientWidth<34);
    }
    pintarMallas(area, d, esc0);
    if (esquinasCtx) pintarTiradores(area, d, esc0);
  };
}

/** Ajuste fino de esquinas: homografía matrix3d sobre la máscara (y su Previo dentro). */
function aplicarEsquinas(r, e, esc) {
  // La malla de 6 puntos se pinta en dos mitades; el rectángulo del elemento no se deforma entero.
  r.style.transformOrigin = "0 0";
  r.style.transform = "";
  r.classList?.toggle("xo-quad", EQ.tieneEsquinas(e));
}
function cajaPxDe(r) {
  return { left: parseFloat(r.style.left) || 0, top: parseFloat(r.style.top) || 0, w: parseFloat(r.style.width) || 1, h: parseFloat(r.style.height) || 1 };
}
function pintarMallas(area, d, esc) {
  if (!area) return;
  for (const r of area.querySelectorAll(".xo-el")) {
    r.querySelectorAll(":scope > .xo-malla").forEach((n) => n.remove());
    const e = d.elementos.find((x) => x.id === r.dataset.el);
    if (!e || !EQ.tieneEsquinas(e)) { r.classList?.remove("xo-malla-on"); continue; }
    const mallas = EQ.mallasDe(e, esc, cajaPxDe(r));
    if (!mallas) { r.classList?.remove("xo-malla-on"); continue; }
    r.classList?.add("xo-malla-on");
    const hijos = [...r.children].filter((n) => !n.classList?.contains("xo-malla"));
    for (const lado of ["izq", "der"]) {
      const m = document.createElement("div");
      m.className = "xo-malla xo-malla-" + lado;
      m.setAttribute("aria-hidden", "true");
      for (const hijo of hijos) m.append(hijo.cloneNode(true));
      m.style.transformOrigin = "0 0";
      m.style.transform = mallas[lado] || "";
      r.append(m);
    }
  }
}

if (typeof document !== "undefined" && !globalThis.__xoPuntosTeclas) {
  globalThis.__xoPuntosTeclas = true;
  document.addEventListener("keydown", (ev) => {
    if (!S.editandoPuntos || !esquinasCtx) return;
    if (ev.key === "Enter") { ev.preventDefault(); guardarYSalirPuntos(esquinasCtx.cuerpo, esquinasCtx.ctx); }
    else if (ev.key === "Escape") { ev.preventDefault(); salirPuntos(esquinasCtx.cuerpo, esquinasCtx.ctx); }
  }, true);
}
function modoPuntosDisponible(cuerpo, ctx) {
  const area = cuerpo.querySelector(".xo-area");
  const foto = !!area && (area.classList.contains("xo-con-plantilla") || !!area.querySelector(".xo-plantilla-fondo"));
  return !!(S.plantillaAbierta || foto);
}
function entrarEdicionPuntos(id, cuerpo, ctx) {
  if (!id) return;
  S.editandoPuntos = id;
  S.sel = id;
  soloSeleccion(id);
  S.aviso = "Editando 6 puntos · Doble clic para guardar y salir";
  S.plantillaAviso = S.aviso;
  pintar(cuerpo, ctx);
}
function guardarYSalirPuntos(cuerpo, ctx) {
  if (!S.editandoPuntos) return;
  const d = disposicion(ctx);
  guardar(ctx, { ...d, elementos: d.elementos.map((e) => EQ.tieneEsquinas(e) ? { ...e, esquinas: EQ.esquinasDe(e) } : e) });
  S.editandoPuntos = null;
  S.aviso = "Cambios guardados";
  S.plantillaAviso = "Cambios guardados";
  pintar(cuerpo, ctx);
}
function salirPuntos(cuerpo, ctx) {
  if (!S.editandoPuntos) return;
  S.editandoPuntos = null;
  S.aviso = "Edición de puntos cerrada";
  pintar(cuerpo, ctx);
}


function entrarPantallaCompleta(cuerpo, ctx) {
  if (!S.previo) {
    S.previo = true;
    if (vista?.planeta) vista.planeta.previoActivo = true;
    if (vista?.planeta) refrescarPlaneta(vista);
  }
  S.completa = true;
  const destino = cuerpo;
  const pedir = destino.requestFullscreen || destino.webkitRequestFullscreen;
  const seguir = () => { pintar(cuerpo, ctx); if (S.previo && vista?.planeta) pintarPrevio(cuerpo, ctx); };
  if (typeof pedir === "function") {
    try {
      const p = pedir.call(destino);
      if (p && typeof p.then === "function") p.then(seguir, () => { cuerpo.classList.add("xo-completa-fija"); seguir(); });
      else seguir();
    } catch { cuerpo.classList.add("xo-completa-fija"); seguir(); }
  } else {
    cuerpo.classList.add("xo-completa-fija");
    seguir();
  }
}
function salirPantallaCompleta(cuerpo, ctx) {
  S.completa = false;
  cuerpo.classList.remove("xo-completa-fija", "xo-pantalla-completa");
  const salir = document.exitFullscreen || document.webkitExitFullscreen;
  if (document.fullscreenElement && typeof salir === "function") {
    try { salir.call(document); } catch {}
  }
  pintar(cuerpo, ctx);
}
if (typeof document !== "undefined" && !globalThis.__xoCompletaTeclas) {
  globalThis.__xoCompletaTeclas = true;
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && S.completa) {
      const cuerpo = document.querySelector("#xpw .xo-pantalla-completa") || document.querySelector(".xo-pantalla-completa");
      if (cuerpo && esquinasCtx) salirPantallaCompleta(cuerpo, esquinasCtx.ctx);
      else S.completa = false;
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || !S.completa || S.editandoPuntos) return;
    const cuerpo = document.querySelector(".xo-pantalla-completa");
    if (cuerpo && esquinasCtx) { ev.preventDefault(); salirPantallaCompleta(cuerpo, esquinasCtx.ctx); }
  });
}

if (typeof window !== "undefined" && !globalThis.__xoMonitoresOff) {
  globalThis.__xoMonitoresOff = true;
  window.addEventListener("admira-xpaceos-monitores", () => {
    if (esquinasCtx?.cuerpo?.isConnected) pintar(esquinasCtx.cuerpo, esquinasCtx.ctx);
  });
}
let esquinasCtx = null;
function pintarTiradores(area, d, esc) {
  if (typeof document.createElementNS !== "function") return;
  area.querySelector(".xo-tiradores")?.remove();
  area.querySelector(".xo-contornos")?.remove();
  if (typeof document.createElementNS === "function") {
    const svgC = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgC.setAttribute("class", "xo-contornos");
    for (const el of d.elementos) {
      if (!EQ.tieneEsquinas(el) || !estaSeleccionada(el.id)) continue;
      const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      poly.setAttribute("points", EQ.esquinasDe(el).map((pt) => (esc.ox + pt[0] * esc.k) + "," + (esc.oy + pt[1] * esc.k)).join(" "));
      poly.setAttribute("class", "xo-contorno");
      svgC.append(poly);
    }
    if (svgC.childNodes.length) area.append(svgC);
  }
  if (!S.editandoPuntos) return;
  const e = d.elementos.find((x) => x.id === S.editandoPuntos);
  if (!e) { S.editandoPuntos = null; return; }
  const c = EQ.esquinasDe(e);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "xo-tiradores");
  const pts = c.map((p) => (esc.ox + p[0] * esc.k) + "," + (esc.oy + p[1] * esc.k));
  const poly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
  poly.setAttribute("points", pts.join(" "));
  svg.append(poly);
  c.forEach((p, i) => {
    const h = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    const cx = esc.ox + p[0] * esc.k, cy = esc.oy + p[1] * esc.k;
    h.setAttribute("x", cx - 4); h.setAttribute("y", cy - 4); h.setAttribute("width", 8); h.setAttribute("height", 8);
    h.setAttribute("class", "xo-tirador");
    h.setAttribute("data-esquina", EQ.ESQUINAS[i]);
    h.setAttribute("data-el", e.id);
    const ti = document.createElementNS("http://www.w3.org/2000/svg", "title");
    ti.textContent = "Esquina " + EQ.ESQUINAS[i].toUpperCase() + " de " + e.nombre;
    h.append(ti);
    svg.append(h);
    arrastrarEsquina(h, e.id, i, area);
  });
  area.append(svg);
}
function arrastrarEsquina(h, id, indice, area) {
  let act = null;
  h.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || !esquinasCtx) return;
    ev.preventDefault(); ev.stopPropagation();
    act = { id: ev.pointerId };
    try { h.setPointerCapture(ev.pointerId); } catch {}
  });
  const punto = (ev) => {
    const a = area.getBoundingClientRect(), k = a.width / area.offsetWidth || 1;
    const esc = esquinasCtx.esc();
    return { x: ((ev.clientX - a.left) / k - esc.ox) / esc.k, y: ((ev.clientY - a.top) / k - esc.oy) / esc.k };
  };
  h.addEventListener("pointermove", (ev) => {
    if (!act || ev.pointerId !== act.id) return;
    ev.stopPropagation();
    const q = punto(ev);
    act.ultimo = q;
    const d = disposicion(esquinasCtx.ctx);
    const e = d.elementos.find((x) => x.id === id);
    if (!e) return;
    const n = EQ.fijarEsquina(e, indice, q.x, q.y);
    const r = area.querySelector('.xo-el[data-el="' + id + '"]');
    const esc = esquinasCtx.esc();
    if (r) { colocar(r, n, esc); aplicarEsquinas(r, n, esc); }
    if (esquinasCtx) {
      const dLive = disposicion(esquinasCtx.ctx);
      pintarMallas(area, { ...dLive, elementos: dLive.elementos.map((x) => x.id === id ? n : x) }, esc);
    }
    const svg = area.querySelector(".xo-tiradores");
    if (svg) {
      const c = EQ.esquinasDe(n);
      const poly = svg.querySelector("polygon");
      if (poly) poly.setAttribute("points", c.map((pt) => (esc.ox + pt[0] * esc.k) + "," + (esc.oy + pt[1] * esc.k)).join(" "));
      svg.querySelectorAll(".xo-tirador").forEach((hh, i) => {
        const cx = esc.ox + c[i][0] * esc.k, cy = esc.oy + c[i][1] * esc.k;
        hh.setAttribute("x", cx - 4); hh.setAttribute("y", cy - 4);
      });
    }
  });
  const fin = (ev) => {
    if (!act || ev.pointerId !== act.id) return;
    const q = act.ultimo; act = null;
    if (!q || ev.type !== "pointerup") { pintar(esquinasCtx.cuerpo, esquinasCtx.ctx); return; }
    const d = disposicion(esquinasCtx.ctx);
    guardar(esquinasCtx.ctx, { ...d, elementos: d.elementos.map((x) => x.id === id ? EQ.fijarEsquina(x, indice, q.x, q.y) : x) });
    pintar(esquinasCtx.cuerpo, esquinasCtx.ctx);
  };
  h.addEventListener("pointerup", fin);
  h.addEventListener("pointercancel", fin);
}
function colocar(r,e,esc){
  r.setAttribute("data-rot",vista?.modo?"0":String(e.rot));
  const t=D.huella(e);
  const x=esc.ox+e.x*esc.k,y=esc.oy+e.y*esc.k;
  // Redondear los bordes comunes una sola vez evita huecos de un píxel.
  r.style.left=Math.round(x)+"px";r.style.top=Math.round(y)+"px";
  const minimo = r.closest?.(".xo-area")?.classList?.contains("xo-con-plantilla") ? 2 : 10;
  r.style.width=Math.max(minimo,Math.round(x+t.w*esc.k)-Math.round(x))+"px";
  r.style.height=Math.max(minimo,Math.round(y+t.h*esc.k)-Math.round(y))+"px";
}
function indicarHueco(area,disp,id) {
  const esc=D.escalaPara(disp.elementos,area.clientWidth,area.clientHeight,14);
  let hueco=area.querySelector(".xo-hueco");
  if(!hueco){
    hueco=document.createElement("div");hueco.className="xo-hueco";
    hueco.setAttribute("aria-hidden","true");area.appendChild(hueco);
  }
  for(const caja of area.querySelectorAll(".xo-el")){
    const el=disp.elementos.find(x=>x.id===caja.dataset.el);
    colocar(el.id===id?hueco:caja,el,esc);
  }
}

function arrastre(r,id,esc0,ctx,cuerpo,seleccionar,area,leerPlano) {
  let ini=null,d,e;
  const mini=cuerpo.querySelector('.xo-fila[data-el="'+id+'"] .xo-miniatura');
  const esDentro=ev=>{
    const a=area.getBoundingClientRect();
    return ev.clientX>=a.left&&ev.clientX<=a.right&&ev.clientY>=a.top&&ev.clientY<=a.bottom;
  };
  function inicio(ev){
    if(ev.button!==0||ini||area.classList?.contains("xo-arrastrando"))return;
    const ficha=ev.currentTarget===mini;
    if(ficha&&vista?.lupa)return;
    d=leerPlano();
    e=d.elementos.find(x=>x.id===id);
    ev.preventDefault();ev.stopPropagation();
    const a=area.getBoundingClientRect(), k=a.width/area.offsetWidth||1;
    const captura=ficha?mini:ev.target.closest(".xo-nom")||r;
    ini={px:ev.clientX,py:ev.clientY,k,mov:false,id:ev.pointerId,captura,ficha,slot:-1,suma:ev.ctrlKey||ev.metaKey};
    ini.grupo = !ini.suma && !ficha && seleccionadas().length > 1 && estaSeleccionada(id)
      ? seleccionadas().map((gid) => { const ge = d.elementos.find((x) => x.id === gid); const gr = area.querySelector('.xo-el[data-el="' + gid + '"]'); return ge && gr ? { id: gid, x: ge.x, y: ge.y, r: gr } : null; }).filter(Boolean)
      : null;
    if(vista)vista.arrastrando=true;
    area.classList.add("xo-arrastrando");
    try{captura.setPointerCapture(ev.pointerId);}catch{}
  }
  function mover(ev){
    if(!ini||ini.id!==ev.pointerId)return;
    const dx=(ev.clientX-ini.px)/ini.k,dy=(ev.clientY-ini.py)/ini.k;
    if(!ini.mov&&Math.abs(dx)+Math.abs(dy)<4)return;
    if(ini.grupo&&ini.grupo.length>1){
      ini.mov=true;
      const ddx=dx/esc0.k, ddy=dy/esc0.k;
      ini.delta={x:ddx,y:ddy};
      for(const g of ini.grupo){ colocar(g.r,{...d.elementos.find((x)=>x.id===g.id),x:g.x+ddx,y:g.y+ddy},esc0); g.r.classList.add("xo-en-mano"); }
      return;
    }
    if(ini.ficha&&!ini.mov&&!esDentro(ev))return;
    ini.mov=true;
    const a=area.getBoundingClientRect(),t=D.huella(e);
    const px=((ev.clientX-a.left)/ini.k-esc0.ox)/esc0.k;
    const py=((ev.clientY-a.top)/ini.k-esc0.oy)/esc0.k;
    const x=ini.ficha?px-t.w/2:e.x+dx/esc0.k,y=ini.ficha?py-t.h/2:e.y+dy/esc0.k;
    r.classList.add("xo-en-mano");
    if(d.automatico){
      const slot=D.ranura(d.elementos,e.id,px);
      if(ini.slot!==slot){
        ini.slot=slot;
        ini.dest=D.insertar(d,e.id,slot);
        indicarHueco(area,ini.dest,e.id);
      }
      colocar(r,{...e,x,y},esc0);
    }else{
      ini.dest=D.encajar(d.elementos,e.id,x,y,10/esc0.k);
      colocar(r,{...e,...ini.dest},esc0);
    }
  }
  function fin(ev){
    if(!ini||ini.id!==ev.pointerId)return;
    const i=ini;ini=null;
    area.classList.remove("xo-arrastrando");
    if(vista)vista.arrastrando=false;
    const soltar=ev.type==="pointerup";
    if(i.grupo&&i.grupo.length>1&&i.mov){
      for(const g of i.grupo) g.r.classList.remove("xo-en-mano");
      if(soltar&&i.delta){
        const base=disposicion(ctx);
        const ids=new Set(i.grupo.map((g)=>g.id));
        const prueba=base.elementos.map((x)=>ids.has(x.id)?EQ.trasladarEsquinas({...x,x:Math.round(x.x+i.delta.x),y:Math.round(x.y+i.delta.y)},Math.round(x.x+i.delta.x)-x.x,Math.round(x.y+i.delta.y)-x.y):x);
        const choca=prueba.some((a)=>ids.has(a.id)&&prueba.some((b)=>!ids.has(b.id)&&D.solapan(a,b)));
        if(choca) S.aviso="Ahí pisaría a otro elemento. Activa Reajuste automático para abrir hueco.";
        else { S.aviso=""; guardar(ctx,{...base,elementos:prueba}); }
      }
      pintar(cuerpo,ctx);
      return;
    }
    if(!i.mov){
      if(soltar&&!i.ficha){
        if(i.suma){ alternarSeleccion(e.id); if(S.sel) seleccionar(S.sel,true); else pintar(cuerpo,ctx); }
        else { soloSeleccion(e.id); seleccionar(e.id); }
      }
      return;
    }
    if(soltar&&i.dest&&(!i.ficha||esDentro(ev))){
      S.sel=e.id;
      if(d.automatico){
        S.aviso="";guardar(ctx,i.dest);
      }else{
        soloSeleccion(e.id);
        const antesM = disposicion(ctx);
        const prevM = antesM.elementos.find((x) => x.id === e.id);
        let res=D.mover(antesM,e.id,i.dest.x,i.dest.y,10/esc0.k);
        if (res.ok && prevM) res = { ...res, elementos: res.elementos.map((x) => x.id === e.id ? EQ.trasladarEsquinas(x, x.x - prevM.x, x.y - prevM.y) : x) };
        S.aviso=res.ok?"":"Ahí pisaría a otro elemento. Activa Reajuste automático para abrir hueco.";
        if(res.ok){delete res.ok;guardar(ctx,res);}
      }
    }
    pintar(cuerpo,ctx);
  }
  for(const host of [r,mini].filter(Boolean)){
    host.addEventListener("pointerdown",inicio);
    host.addEventListener("pointermove",mover);
    for(const tipo of ["lostpointercapture","pointerup","pointercancel"])host.addEventListener(tipo,fin);
  }
  r.addEventListener("keydown",ev=>{
    const d=leerPlano(),e=d.elementos.find(x=>x.id===id);
    if(ev.key==="Enter"||ev.key===" "){
      ev.preventDefault();ev.stopPropagation();S.sel=e.id;pintar(cuerpo,ctx);
      (cuerpo.querySelector('[data-xo="panel"]')||cuerpo.querySelector('.xo-el[data-el="'+e.id+'"]'))?.focus();
      return;
    }
    const paso={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[ev.key];
    if(!paso)return;
    ev.preventDefault();ev.stopPropagation();
    if(d.automatico){
      const indice=D.ordenPlano(d.elementos).findIndex(x=>x.id===e.id);
      guardar(ctx,D.insertar(d,e.id,indice+paso[0]+paso[1]));
    }else{
      const t=D.tamano(e),k=ev.shiftKey?1:0.1;
      const antesK = disposicion(ctx);
      const prevK = antesK.elementos.find((x) => x.id === e.id);
      let res=D.mover(antesK,e.id,e.x+paso[0]*t.w*k,e.y+paso[1]*t.h*k,0);
      if(res.ok && prevK) res = { ...res, elementos: res.elementos.map((x) => x.id === e.id ? EQ.trasladarEsquinas(x, x.x - prevK.x, x.y - prevK.y) : x) };
      if(res.ok){delete res.ok;guardar(ctx,res);}
    }
    S.sel=e.id;pintar(cuerpo,ctx);cuerpo.querySelector('.xo-el[data-el="'+e.id+'"]')?.focus();
  });
}

function pintarPop(area, ctx, cuerpo) {
  const pop = document.createElement("div"); pop.className = "xo-pop"; pop.setAttribute("role", "listbox"); pop.setAttribute("aria-label", "Gemelos de ainimation.studio");
  const g = S.gem;
  let html = '<div class="xo-pop-t"><span>Añadir elemento · gemelos de ainimation.studio</span><button type="button" class="x" data-xo="cerrarpop" title="Cerrar">×</button></div>';
  if (!g) html += '<div class="xo-vacio">Cargando los gemelos…</div>';
  else if (!g.gemelos.length) html += '<div class="xo-vacio">No se pudo leer el catálogo de gemelos.</div>';
  else html += '<ul>' + g.gemelos.map((x) => {
    const det = x.tipo === "grupo" ? "grupo: " + (x.dispositivos || []).map((id) => { const y = g.gemelos.find((z) => z.id === id); return y ? y.nombre : id; }).join(" + ") : (ETQ[x.tipo] || x.tipo) + " · " + (x.resolucion ? x.resolucion.ancho + "×" + x.resolucion.alto : "resolución desconocida");
    return '<li><button type="button" class="xo-g" role="option" data-gem="' + esc(x.id) + '"><span class="xo-t">' + esc(x.nombre) + '</span><span class="xo-m">' + esc(det) + "</span></button></li>";
  }).join("") + "</ul>";
  pop.innerHTML = html;
  area.appendChild(pop);
  pop.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  pop.querySelector('[data-xo="cerrarpop"]').addEventListener("click", () => { S.pop = false; pintar(cuerpo, ctx); });
  pop.querySelectorAll("[data-gem]").forEach((b) => b.addEventListener("click", () => {
    const x = g.gemelos.find((z) => z.id === b.getAttribute("data-gem")); if (!x) return;
    const antes = new Set(disposicion(ctx).elementos.map((e) => e.id));
    const nd = D.anadirGemelo(disposicion(ctx), x, g.gemelos);
    if(vista){
      vista.ocultos=vista.ocultos.filter(id=>!nd.elementos.some(e=>D.canal(e.gemelo)===D.canal(id)));
      guardarPreferencias(vista);
    }
    guardar(ctx, nd); S.pop = false; S.aviso = "";
    const nuevo = nd.elementos.find((e) => !antes.has(e.id)); if (nuevo) S.sel = nuevo.id;
    pintar(cuerpo, ctx);
  }));
  pop.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); S.pop = false; pintar(cuerpo, ctx); } });
}

/** Solo para tests: estado interno. */
export function _estado() { return S; }

/** Devuelve la fuente de audio activa en XpaceOS («Escuchar aquí», previo con sonido o salida local del mismo origen). */
export function audioActivo() {
  const esc = vista && vista.escucha;
  if (esc && esc.media && !esc.media.paused && !esc.media.muted && (esc.media.volume ?? 1) > 0) {
    return {
      media: esc.media,
      tipo: "xpaceos",
      equipo: String(esc.equipo || esc.sel || "").trim(),
      titulo: String(esc.titulo || "").trim(),
      origen: "escucha-aqui",
    };
  }
  if (typeof document !== "undefined") {
    const xpw = document.querySelector("#xpw");
    if (xpw) {
      for (const el of xpw.querySelectorAll("video,audio")) {
        if (!el.paused && !el.muted && (el.volume ?? 1) > 0) {
          return {
            media: el,
            tipo: "xpaceos",
            equipo: String(el.closest?.("[data-equipo]")?.dataset?.equipo || "XpaceOS").trim(),
            titulo: "",
            origen: "previo",
          };
        }
      }
    }
    for (const fr of document.querySelectorAll("iframe")) {
      try {
        const loc = fr.contentWindow && fr.contentWindow.location;
        if (!loc || loc.pathname !== "/windows95/salida-xpaceos.html") continue;
        const doc = fr.contentDocument;
        if (!doc) continue;
        for (const el of doc.querySelectorAll("video,audio")) {
          if (!el.paused && !el.muted && (el.volume ?? 1) > 0) {
            return {
              media: el,
              tipo: "xpaceos",
              equipo: String(fr.title || fr.dataset?.equipo || "Salida XpaceOS").trim(),
              titulo: "",
              origen: "salida-xpaceos",
            };
          }
        }
      } catch { /* iframe de otro origen */ }
    }
  }
  return null;
}

if (typeof window !== "undefined") {
  window.Win95XpaceOSAudio = { activa: audioActivo };
}

