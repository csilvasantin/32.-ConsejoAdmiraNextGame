/**
 * Win95 · Panel interactivo de El Musicólogo dentro de #asistf.
 * Conecta directamente con window.Win95MusicologoBridge (A.analyser y estado de Winamp),
 * busca el vídeo oficial en YouTube (/api/musicologo/youtube) y lo muestra debajo con el
 * botón real de Admira.Studio Importer (/api/win95/importar + handoff admira.studio).
 */
import {
  analizarFrecuencias,
  estimarBpm,
  identificarPistaWinamp,
  fraseAnuncio,
  elegirVozMasculina,
  actualizarHistorial,
  formatearTiempo,
  normalizarIdioma,
  construirQueryYoutube,
  normalizarVideosYoutube,
} from "./win95-musicologo-lib.mjs";
import {
  esRecopilatorio,
  submuestrear,
  codificarWav,
  rmsMuestras,
  claveCancion,
  siguienteConsulta,
  elegirCandidato,
  palabrasDistintas,
  aciertoSeguro,
  SEG_VENTANA_BUSQUEDA,
  MAX_CONSULTAS_A_LA_VEZ,
  palabrasLetra,
  textosEscucha,
  MS_FRAGMENTO,
  SR_ESCUCHA,
} from "./win95-musicologo-escucha-lib.mjs?v=20261227-b4";
import { prepararHuella, reconocerHuella, huellaLista } from "./win95-musicologo-huella-cliente.mjs?v=20261227-h2";
import { huellaSegura, huellaProbable, seguidorHuella } from "./win95-musicologo-huella-lib.mjs?v=20261227-h2";
import { idStockDe } from "./win95-musicologo-capitulos-lib.mjs";
import {
  nuevoEstadoSync,
  restaurarEstadoSync,
  leerSyncLocal,
  guardarSyncLocal,
  registrarPosicion,
  decidirAntesDeEscuchar,
  resolverConAudio,
  resultadoZonaSegura,
  normalizarCapitulos,
  cancionesCercanas,
} from "./win95-musicologo-sync-lib.mjs";
import { instalarDjMusicologo } from "./win95-musicologo-dj-ui.mjs";
import {
  idContenidoDePista,
  cancionIndexadaEn,
  indiceLocal,
  cargarIndice,
  guardarCanciones,
} from "./win95-musicologo-indice-cliente.mjs";
import {
  etiquetaModo,
  etiquetaFuenteActiva,
  textoEscuchandoFuente,
  textosFuentes,
  seleccionarFuenteAuto,
  esModoReproductor,
  bandasEspectro,
  caidaBarras,
  vigenciaTrasFallo,
  nivelRmsDesdeWave,
  capturarStreamEquipo,
  capturarStreamMicrofono,
  crearGrafoStreamExterno,
  esperarSenalReal,
  textosCunaoVacio,
  textoBarraEstadoMusicologo,
} from "./win95-musicologo-fuentes-lib.mjs?v=20261227-eq2";

const MS_ESCUCHA = 12000;          // 8–12 s de la salida real de Winamp (#8381)
const MS_ENTRE_ESCUCHAS_MIX = 25000;
const MS_REINTENTO = 8000;
const MS_ESCUCHA_CONFIRMAR = 8000; // con canción en pantalla solo hay que comprobar si sigue: basta un tramo más corto
const MS_CONFIRMAR_EXTERNA = 6000; // por micro/pestaña la canción puede cambiar en cualquier momento
const MS_MAX_BUSQUEDA = 90000;     // una búsqueda seguida; al acabar empieza otra enseguida
const MS_VALE_HUELLA = 60000;
const TICS_AUSENTE = 4;             // segundos seguidos sin sonar para retirar la canción
const MS_VIGENCIA_SIN_CONTINUA = 60000;
void MS_FRAGMENTO;

let limpieza = () => {};
let historialSesion = [];

export function cerrarMusicologo() {
  limpieza();
  limpieza = () => {};
  const el = document.querySelector("#asistMusicologo");
  if (el) el.remove();
  // El vídeo automático vive al final de la ventana (zona gris bajo «Interactuar» y «Música»).
  document.querySelectorAll("#asistf #musVideoBox").forEach((v) => v.remove());
}

function crearEstilo() {
  if (document.querySelector("#asistMusicologoEstilo")) return;
  const s = document.createElement("style");
  s.id = "asistMusicologoEstilo";
  s.textContent = [
    "#asistf:has(#asistMusicologo) .body{overflow-y:auto;min-width:0}",
    "#asistf:has(#asistMusicologo) .asist-cara{height:76px;flex-shrink:0}",
    "#asistf .body > #asistMusicologo{overflow-y:auto}",
    "#asistMusicologo .mus-letra{flex:none}",
    "#asistMusicologo{flex:none;min-width:0;border:2px inset #eee;background:#111827;color:#e5eefc;margin:0 0 5px;font:11px Tahoma,sans-serif}",
    "#asistMusicologo .mus-hd{display:flex;align-items:center;gap:6px;padding:4px 6px;background:#1e293b;border-bottom:1px solid #334155}",
    "#asistMusicologo .mus-hd img{width:24px;height:24px;border-radius:4px;flex:none}",
    "#asistMusicologo .mus-hd b{font-size:11px;color:#f8fafc;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-badge{font:bold 10px Tahoma,sans-serif;padding:1px 5px;border-radius:3px;background:#334155;color:#cbd5e1}",
    "#asistMusicologo .mus-badge.escuchando{background:#0284c7;color:#fff}",
    "#asistMusicologo .mus-badge.ok{background:#15803d;color:#fff}",
    "#asistMusicologo .mus-badge.aviso{background:#92400e;color:#fef3c7}",
    "#asistMusicologo .mus-viz{display:flex;align-items:flex-end;gap:3px;height:34px;padding:5px 8px 4px;background:#090d16;border-bottom:1px solid #1e293b}",
    "#asistMusicologo .mus-fuente-bar{display:flex;align-items:center;gap:6px;padding:4px 6px;background:#162033;border-bottom:1px solid #26354d;font:10px Tahoma,sans-serif;color:#cbd5e1;flex-wrap:wrap}",
    "#asistMusicologo .mus-fuente-sel{font:10px Tahoma,sans-serif;background:#0f172a;color:#f8fafc;border:1px solid #475569;border-radius:3px;padding:2px 4px;cursor:pointer}",
    "#asistMusicologo .mus-fuente-vivo{flex:1;min-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#7dd3fc;font-weight:bold}",
    "#asistMusicologo .mus-fuente-vivo.inactiva{color:#94a3b8;font-weight:normal}",
    "#asistMusicologo .mus-bar{flex:1;min-height:3px;height:3px;background:linear-gradient(to top,#22c55e,#38bdf8,#facc15);border-radius:1px 1px 0 0;transition:height 60ms linear}",
    "#asistMusicologo .mus-ctrls{display:flex;flex-wrap:wrap;gap:4px;padding:5px 6px;background:#c0c0c0;color:#111;border-bottom:1px solid #808080;align-items:center}",
    "#asistMusicologo .mus-ctrls .btn{font:11px Tahoma,sans-serif;padding:2px 6px;cursor:pointer}",
    "#asistMusicologo .mus-ctrls .btn.activo{background:#000080;color:#fff;font-weight:bold}",
    "#asistMusicologo .mus-chk{display:inline-flex;align-items:center;gap:3px;font-size:10px;margin-left:auto;cursor:pointer}",
    "#asistMusicologo .mus-res{padding:6px 8px;background:#0f172a;min-height:50px}",
    "#asistMusicologo .mus-titulo{font:bold 13px Tahoma,sans-serif;color:#facc15;margin-bottom:2px;word-break:break-word}",
    "#asistMusicologo .mus-artista{font:bold 11px Tahoma,sans-serif;color:#7dd3fc;margin-bottom:3px}",
    "#asistMusicologo .mus-meta{font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1}",
    "#asistMusicologo .mus-aviso{font:11px/1.45 Tahoma,sans-serif;color:#fde68a}",
    "#asistMusicologo .mus-vid{border-top:1px solid #1e293b;padding:6px 8px;background:#0a1020}",
    "#asistMusicologo .mus-vid-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-t{font:bold 11px Tahoma,sans-serif;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}",
    "#asistMusicologo .mus-vid-nav{display:inline-flex;align-items:center;gap:3px;flex:none;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-nav .btn{padding:1px 5px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-frame{position:relative;width:100%;aspect-ratio:16/9;max-height:155px;background:#000;border:1px solid #334155;overflow:hidden;margin-bottom:5px}",
    "#asistMusicologo .mus-vid-frame.mus-cine iframe{position:absolute;inset:-60px 0;width:100%;height:calc(100% + 120px);border:0;display:block;pointer-events:none}",
    "#asistMusicologo .mus-vid-ctrl{display:flex;align-items:center;gap:6px;margin-bottom:5px;font:10px Tahoma,sans-serif;color:#94a3b8}",
    "#asistMusicologo .mus-vid-ctrl .btn{padding:1px 6px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistMusicologo .mus-vid-sub{font:10px/1.35 Tahoma,sans-serif;color:#94a3b8;margin-bottom:6px}",
    "#asistMusicologo .mus-imp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding-top:4px;border-top:1px dotted #1e293b}",
    "#asistMusicologo .mus-imp-btn{background:#4e9432;color:#fff;font:bold 11px Tahoma,sans-serif;padding:3px 8px;border:2px outset #8be263;cursor:pointer}",
    "#asistMusicologo .mus-imp-btn:disabled{opacity:.65;cursor:default}",
    "#asistMusicologo .mus-imp-link{font:10px Tahoma,sans-serif;color:#7dd3fc;text-decoration:underline}",
    "#asistMusicologo .mus-imp-st{flex:1 0 100%;font:10px/1.4 Tahoma,sans-serif;color:#fde68a;margin-top:2px}",
    "#asistMusicologo .mus-imp-st.ok{color:#86efac}",
    "#asistMusicologo .mus-imp-st.err{color:#fca5a5}",
    "#asistMusicologo .mus-hist{border-top:1px solid #1e293b;padding:4px 6px;background:#0b1120;max-height:74px;overflow-y:auto}",
    "#asistMusicologo .mus-hist-t{font:bold 10px Tahoma,sans-serif;color:#94a3b8;margin-bottom:2px}",
    "#asistMusicologo .mus-hist-item{display:flex;justify-content:space-between;gap:6px;font:10px/1.4 Tahoma,sans-serif;color:#cbd5e1;border-bottom:1px dotted #1e293b;padding:1px 0}",
    "#asistMusicologo .mus-hist-item b{color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#asistMusicologo .mus-hist-item span{color:#94a3b8;flex:none}",
    // Vídeo de YouTube automático al final de la ventana de El Musicólogo (24-12-2026, Carlos).
    "#asistf.max > .body > #musVideoBox,#asistf > .body > #musVideoBox{flex:1 1 auto !important;min-height:0;overflow-y:auto;margin-top:5px;border:2px inset #eee;background:#0a1020}",
    "#asistf > .body > #musVideoBox .mus-vid-frame{max-height:220px}",
    // Nubecita vectorial (24-12-2026, Carlos): escucha, éxito y decepción en un único SVG que escala con el escenario.
    "#asistCara .mus-nube-fx{display:none}",
    "#asistCara.mus-nube-escuchando .mus-nube-fx,#asistCara.mus-nube-exito .mus-nube-fx,#asistCara.mus-nube-decepcion .mus-nube-fx{display:block;position:absolute;inset:0;z-index:5;pointer-events:none;overflow:hidden}",
    "#asistCara .mus-nube-fx svg{display:block;width:100%;height:100%}",
    "#asistCara.mus-nube-escuchando iframe:not(.asist-clip),#asistCara.mus-nube-exito iframe:not(.asist-clip),#asistCara.mus-nube-decepcion iframe:not(.asist-clip){visibility:hidden}",
    "#asistCara .mus-nube-fx .nube-propia{transform-box:view-box}",
    "#asistCara .mus-nube-fx .solo-escucha,#asistCara .mus-nube-fx .solo-exito,#asistCara .mus-nube-fx .solo-decepcion{display:none}",
    "#asistCara.mus-nube-escuchando .mus-nube-fx .solo-escucha{display:inline}",
    "#asistCara.mus-nube-exito .mus-nube-fx .solo-exito{display:inline}",
    "#asistCara.mus-nube-decepcion .mus-nube-fx .solo-decepcion{display:inline}",
    // Mini ecualizador de la nube: barras con el espectro real (las mueve bucleVisual), sin animación propia.
    "#asistCara .mus-nube-fx .eqb{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(.06)}",
    "#asistCara .mus-nube-fx .rotulo{transition:opacity .35s ease}",
    "#asistCara .mus-nube-fx .rotulo.cambia{opacity:0}",
    "@keyframes musNubeRitmo{0%,100%{transform:translateY(0) rotate(-3deg) scale(1)}25%{transform:translateY(-5px) rotate(2deg) scale(1.04)}50%{transform:translateY(0) rotate(3deg) scale(1)}75%{transform:translateY(-3px) rotate(-2deg) scale(1.02)}}",
    "@keyframes musSvgCascos{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}",
    "@keyframes musSvgOnda{0%{opacity:.15}40%{opacity:1}100%{opacity:.15}}",
    "@keyframes musSvgNota{0%{opacity:0;transform:translate(0,6px) rotate(-12deg)}20%{opacity:1}60%{transform:translate(4px,-18px) rotate(10deg)}100%{opacity:0;transform:translate(-3px,-36px) rotate(-8deg)}}",
    "@keyframes musSvgSalto{0%,100%{transform:translateY(0) scale(1)}20%{transform:translateY(-12px) scale(1.06)}40%{transform:translateY(0) scale(.97)}60%{transform:translateY(-6px) scale(1.03)}80%{transform:translateY(0) scale(1)}}",
    "@keyframes musSvgDestello{0%,100%{opacity:.2;transform:scale(.6) rotate(0)}50%{opacity:1;transform:scale(1.15) rotate(25deg)}}",
    "@keyframes musSvgConfeti{0%{opacity:0;transform:translateY(-10px) rotate(0)}15%{opacity:1}100%{opacity:0;transform:translateY(70px) rotate(300deg)}}",
    "@keyframes musSvgPena{0%,100%{transform:translateY(2px) rotate(-6deg) scale(.94)}50%{transform:translateY(4px) rotate(-9deg) scale(.92)}}",
    "@keyframes musSvgGota{0%{opacity:0;transform:translateY(-4px)}25%{opacity:.95}100%{opacity:0;transform:translateY(34px)}}",
    "@keyframes musSvgInterr{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}",
    "@keyframes musSvgRotulo{0%{opacity:0;transform:translateY(4px)}100%{opacity:1;transform:translateY(0)}}",
    "@media (prefers-reduced-motion:no-preference){",
    "#asistCara.mus-nube-escuchando iframe:not(.asist-clip){animation:musNubeRitmo 1.1s steps(6,end) infinite;transform-origin:50% 80%}",
    "#asistCara.mus-nube-escuchando .cascos{animation:musSvgCascos 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}",
    "#asistCara.mus-nube-escuchando .onda{animation:musSvgOnda 1.2s steps(3,end) infinite}",
    "#asistCara.mus-nube-escuchando .onda.o2{animation-delay:.2s}#asistCara.mus-nube-escuchando .onda.o3{animation-delay:.4s}",
    "#asistCara.mus-nube-escuchando .nota{animation:musSvgNota 2.6s linear infinite}",
    "#asistCara.mus-nube-escuchando .nota.n2{animation-delay:.7s}#asistCara.mus-nube-escuchando .nota.n3{animation-delay:1.3s}#asistCara.mus-nube-escuchando .nota.n4{animation-delay:1.9s}",
    "#asistCara.mus-nube-exito iframe:not(.asist-clip){animation:musSvgSalto .8s ease-in-out 4;transform-origin:50% 90%}",
    "#asistCara.mus-nube-exito .destello{animation:musSvgDestello .7s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 50%}",
    "#asistCara.mus-nube-exito .destello.d2{animation-delay:.25s}#asistCara.mus-nube-exito .destello.d3{animation-delay:.45s}",
    "#asistCara.mus-nube-exito .confeti{animation:musSvgConfeti 1.6s linear infinite}",
    "#asistCara.mus-nube-exito .confeti.c2{animation-delay:.4s}#asistCara.mus-nube-exito .confeti.c3{animation-delay:.8s}#asistCara.mus-nube-exito .confeti.c4{animation-delay:1.2s}",
    "#asistCara.mus-nube-exito .nota{animation:musSvgNota 1.8s linear infinite}",
    "#asistCara.mus-nube-exito .rotulo{animation:musSvgRotulo .3s ease-out}",
    "#asistCara.mus-nube-decepcion iframe:not(.asist-clip){animation:musSvgPena 1.6s ease-in-out 2;transform-origin:50% 90%}",
    "#asistCara.mus-nube-decepcion .gota{animation:musSvgGota 1.5s ease-in infinite}",
    "#asistCara.mus-nube-decepcion .gota.g2{animation-delay:.5s}#asistCara.mus-nube-decepcion .gota.g3{animation-delay:1s}",
    "#asistCara.mus-nube-decepcion .interroga{animation:musSvgInterr .6s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 80%}",
    "#asistCara.mus-nube-decepcion .rotulo{animation:musSvgRotulo .3s ease-out}",
    "}",
    "@keyframes musNubePropiaRitmo{0%,100%{transform:translateY(0) rotate(-3deg)}25%{transform:translateY(-4px) rotate(2deg)}50%{transform:translateY(0) rotate(3deg)}75%{transform:translateY(-3px) rotate(-2deg)}}",
    "@keyframes musNubePropiaSalto{0%,100%{transform:translateY(0) scale(1)}20%{transform:translateY(-12px) scale(1.06)}40%{transform:translateY(0) scale(.97)}60%{transform:translateY(-6px) scale(1.03)}80%{transform:translateY(0) scale(1)}}",
    "@keyframes musNubePropiaPena{0%,100%{transform:translateY(2px) rotate(-6deg) scale(.94)}50%{transform:translateY(4px) rotate(-9deg) scale(.92)}}",
    "@media (prefers-reduced-motion:no-preference){",
    "#asistCara.mus-nube-escuchando .nube-propia{animation:musNubePropiaRitmo 1.1s steps(6,end) infinite;transform-origin:200px 88px}",
    "#asistCara.mus-nube-exito .nube-propia{animation:musNubePropiaSalto .8s ease-in-out 4;transform-origin:200px 88px}",
    "#asistCara.mus-nube-decepcion .nube-propia{animation:musNubePropiaPena 1.6s ease-in-out 2;transform-origin:200px 88px}",
    "}",
    "@media (prefers-reduced-motion:reduce){#asistCara .mus-nube-fx .nota{opacity:.9}}",
    // Historial desplegable a la derecha de «Anunciar» y letra bilingüe (24-12-2026, Carlos).
    "#asistMusicologo .mus-ctrls{flex-wrap:nowrap}",
    "#asistMusicologo .mus-ctrls > .btn{flex:none;white-space:nowrap}",
    "#asistMusicologo .mus-hist-sel{font:11px Tahoma,sans-serif;flex:1 1 90px;width:90px;max-width:260px;min-width:70px;height:21px;background:#fff;color:#000}",
    "#asistMusicologo .mus-ctrls > .mus-chk{flex:none;white-space:nowrap;margin-left:auto}",
    "#asistMusicologo .mus-letra{border-top:1px solid #1e293b;background:#0b1120;display:grid;grid-template-columns:1fr 1fr;gap:0;max-height:150px;min-height:60px}",
    "#asistMusicologo .mus-letra[hidden]{display:none}",
    "#asistMusicologo .mus-letra-col{min-width:0;overflow-y:auto;padding:4px 7px}",
    "#asistMusicologo .mus-letra-col + .mus-letra-col{border-left:1px dotted #334155}",
    "#asistMusicologo .mus-letra-t{font:bold 10px Tahoma,sans-serif;color:#7dd3fc;margin-bottom:3px;position:sticky;top:0;background:#0b1120}",
    "#asistMusicologo .mus-letra.mus-karaoke .mus-letra-col{padding-top:0}",
    "#asistMusicologo .mus-letra.mus-karaoke .mus-letra-t{z-index:3;margin:0 -7px 3px;padding:4px 7px 3px;background:#0b1120;box-shadow:0 1px 0 #1e293b}",
    "#asistMusicologo .mus-letra-txt{font:10px/1.45 Tahoma,sans-serif;color:#e5eefc;white-space:pre-wrap;margin:0}",
    "#asistMusicologo .mus-letra-txt mark{background:#facc15;color:#000;padding:0 1px}",
    "#asistMusicologo .mus-letra-av{font:10px/1.4 Tahoma,sans-serif;color:#94a3b8;font-style:italic}",
    // Letra en modo karaoke (24-12-2026, Carlos): el verso que suena se ilumina y el listado se desplaza para seguirlo.
    "#asistMusicologo .mus-letra.mus-karaoke{position:relative;overflow-y:auto;overflow-x:hidden;align-items:start;scroll-behavior:smooth}",
    "#asistMusicologo .mus-letra.mus-karaoke .mus-letra-col{overflow:visible}",
    "#asistMusicologo .mus-karaoke-linea{padding:1px 4px 1px 6px;border-left:3px solid transparent;border-radius:2px;min-height:14px;color:#e5eefc;transition:color .25s ease,background-color .25s ease,text-shadow .25s ease,opacity .25s ease;cursor:pointer;overflow-wrap:anywhere}",
    "#asistMusicologo .mus-karaoke-linea.vacia{min-height:8px;cursor:default}",
    "#asistMusicologo .mus-karaoke-linea.mus-karaoke-pasada{color:#8b9bb4;opacity:.72}",
    "#asistMusicologo .mus-karaoke-linea.mus-karaoke-activa{color:#fde047;font-weight:bold;background:linear-gradient(90deg,rgba(250,204,21,.28),rgba(250,204,21,.08));border-left-color:#facc15;text-shadow:0 0 6px rgba(250,204,21,.75),0 0 1px rgba(253,224,71,.9)}",
    "#asistMusicologo .mus-letra-modo{font:9px Tahoma,sans-serif;color:#64748b;font-weight:normal;margin-left:5px}",

    // Vídeo de YouTube fuera del panel (#1024): estilos propios, legibles y a todo el ancho (24-12-2026).
    "#asistf #musVideoBox{color:#e5eefc;font:11px Tahoma,sans-serif}",
    "#asistf #musVideoBox .mus-vid-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px}",
    "#asistf #musVideoBox .mus-vid-t{font:bold 11px Tahoma,sans-serif;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}",
    "#asistf #musVideoBox .mus-vid-nav{display:inline-flex;align-items:center;gap:3px;flex:none;font:10px Tahoma,sans-serif;color:#cbd5e1}",
    "#asistf #musVideoBox .mus-vid-nav .btn{padding:1px 5px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistf #musVideoBox .mus-vid-frame{position:relative;width:100% !important;max-width:100%;box-sizing:border-box;aspect-ratio:16/9;max-height:none;background:#000;border:1px solid #334155;overflow:hidden;margin-bottom:5px}",
    "#asistf #musVideoBox .mus-vid-frame iframe{position:absolute;left:0;right:0;top:-60px;width:100%;height:calc(100% + 120px);border:0;display:block}",
    "#asistf #musVideoBox .mus-vid-ctrl{display:flex;align-items:center;gap:6px;margin-bottom:5px;font:10px Tahoma,sans-serif;color:#cbd5e1}",
    "#asistf #musVideoBox .mus-vid-ctrl span{color:#cbd5e1}",
    "#asistf #musVideoBox .mus-vid-ctrl .btn{padding:1px 6px;font:10px Tahoma,sans-serif;cursor:pointer}",
    "#asistf #musVideoBox .mus-vid-sub{font:10px/1.35 Tahoma,sans-serif;color:#cbd5e1;margin-bottom:6px}",
    "#asistf #musVideoBox .mus-aviso{font:11px/1.45 Tahoma,sans-serif;color:#fde68a}",
    "#asistf #musVideoBox .mus-imp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding-top:4px;border-top:1px dotted #334155}",
    "#asistf #musVideoBox .mus-imp-btn{background:#4e9432;color:#fff;font:bold 11px Tahoma,sans-serif;padding:3px 8px;border:2px outset #8be263;cursor:pointer}",
    "#asistf #musVideoBox .mus-imp-btn:disabled{opacity:.65;cursor:default}",
    "#asistf #musVideoBox .mus-imp-link,#asistf #musVideoBox a{font:10px Tahoma,sans-serif;color:#7dd3fc;text-decoration:underline}",
    "#asistf #musVideoBox .mus-imp-link:hover,#asistf #musVideoBox a:hover{color:#bae6fd}",
    "#asistf #musVideoBox .mus-imp-st{flex:1 0 100%;font:10px/1.4 Tahoma,sans-serif;color:#fde68a;margin-top:2px}",
    "#asistf #musVideoBox .mus-imp-st.ok{color:#86efac}",
    "#asistf #musVideoBox .mus-imp-st.err{color:#fca5a5}",
  ].join("\n");
  document.head.append(s);
}

function hablarMasculino(texto, lang) {
  if (!texto) return;
  const idioma = normalizarIdioma(lang);
  if (window.AdmiraVoces && typeof window.AdmiraVoces.speak === "function") {
    try {
      const langTag = idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES");
      window.AdmiraVoces.speak("Steve Wozniak", texto, { lang: langTag });
      return;
    } catch { /* fallback a Web Speech estrictamente masculino */ }
  }
  try {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== "function") return;
    const voz = elegirVozMasculina(window.speechSynthesis.getVoices() || [], idioma);
    if (!voz) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz;
    u.lang = voz.lang || (idioma === "ca" ? "ca-ES" : (idioma === "en" ? "en-US" : "es-ES"));
    u.rate = 1.02;
    u.pitch = 0.96;
    window.speechSynthesis.speak(u);
  } catch { /* noop */ }
}

export function mostrarMusicologo(opts = {}) {
  const ventana = document.querySelector("#asistf");
  const globo = document.querySelector("#asistGlobo");
  if (!ventana || !globo) return;
  cerrarMusicologo();
  crearEstilo();

  const bridge = window.Win95MusicologoBridge || null;
  const langPanel = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : "es";
  const EN = /^en/i.test(langPanel);
  const tx = (es, en) => (EN ? en : es);
  const TF = textosFuentes(langPanel);
  const panel = document.createElement("section");
  panel.id = "asistMusicologo";
  panel.setAttribute("aria-label", TF.ariaPanel);
  panel.innerHTML =
    '<div class="mus-hd">' +
      '<img src="/windows95/icons/musicologo.svg" alt="El Musicólogo" width="24" height="24">' +
      '<b>' + TF.tituloPanel + '</b>' +
      '<span class="mus-badge" id="musEstado">' + tx("En espera", "Idle") + '</span>' +
    '</div>' +
    '<div class="mus-fuente-bar">' +
      '<label for="musFuenteSel">' + TF.etiquetaSelector + ':</label>' +
      '<select class="mus-fuente-sel" id="musFuenteSel" title="' + TF.tituloSelector + '" aria-label="' + TF.etiquetaSelector + '">' +
        '<option value="auto">' + etiquetaModo("auto", langPanel) + '</option>' +
        '<option value="winamp">' + etiquetaModo("winamp", langPanel) + '</option>' +
        '<option value="mediaplayer">' + etiquetaModo("mediaplayer", langPanel) + '</option>' +
        '<option value="equipo">' + etiquetaModo("equipo", langPanel) + '</option>' +
        '<option value="microfono">' + etiquetaModo("microfono", langPanel) + '</option>' +
      '</select>' +
      '<span class="mus-fuente-vivo inactiva" id="musFuenteVivo" aria-live="polite">' + textoEscuchandoFuente(null, langPanel) + '</span>' +
    '</div>' +
    '<div class="mus-viz" id="musViz" aria-hidden="true">' + new Array(12).fill('<span class="mus-bar"></span>').join("") + '</div>' +
    '<div class="mus-ctrls">' +
      '<button type="button" class="btn" id="musEscuchar">🎧 ' + tx("Analizar", "Analyse") + '</button>' +
      '<button type="button" class="btn activo" id="musContinuo" aria-pressed="true" title="' + tx("Detectar automáticamente cada cambio de canción", "Detect every song change automatically") + '">∞ ' + tx("Continua", "Continuous") + '</button>' +
      '<button type="button" class="btn" id="musVerVideo" disabled title="Buscar y mostrar el vídeo de esta canción en YouTube">🎬 Ver vídeo</button>' +
      '<button type="button" class="btn" id="musAnunciar" disabled title="Anunciar con voz masculina">🔊 Anunciar</button>' +
      '<select class="mus-hist-sel" id="musHistSel" title="Historial de canciones verificadas: elige una para volver a ver su vídeo y su letra" aria-label="Historial de canciones verificadas"><option value="">🕘 ' + tx("Historial", "History") + ' (0)</option></select>' +
      '<label class="mus-chk"><input type="checkbox" id="musVozAuto"> ' + tx("Voz auto", "Auto voice") + '</label>' +
    '</div>' +
    '<div class="mus-res" id="musRes" role="status" aria-live="polite">' +
      '<div class="mus-aviso">' + tx("Pulsa «Analizar» para analizar el audio que está sonando.", "Press “Analyse” to analyse the audio that is playing.") + '</div>' +
    '</div>' +
    '<div class="mus-vid" id="musVideoBox" hidden aria-live="polite"></div>' +
    '<div class="mus-letra" id="musLetra" hidden aria-label="Letra de la canción en inglés y en castellano">' +
      '<div class="mus-letra-col" id="musLetraEn"><div class="mus-letra-t">English</div><div class="mus-letra-txt" id="musLetraEnTxt"></div></div>' +
      '<div class="mus-letra-col" id="musLetraEs"><div class="mus-letra-t">Castellano</div><div class="mus-letra-txt" id="musLetraEsTxt"></div></div>' +
    '</div>';
  globo.after(panel);
  // 24-12-2026 (Carlos): el vídeo relacionado se abre debajo, en la zona gris inferior de la ventana.
  const zonaVideo = panel.querySelector("#musVideoBox");
  const cuerpoVentana = ventana.querySelector(":scope > .body") || ventana;
  if (zonaVideo) cuerpoVentana.append(zonaVideo);

  const badge = panel.querySelector("#musEstado");
  const selFuente = panel.querySelector("#musFuenteSel");
  const lblFuenteVivo = panel.querySelector("#musFuenteVivo");
  const barras = Array.from(panel.querySelectorAll(".mus-bar"));
  let modoFuente = "auto";
  let grafoExterno = null;
  let nivelesNube = new Array(7).fill(0);
  let nubeAntes = 0;
  let senalVista = null; // última fuente leída en bucleVisual; la usa el ecualizador de Cuñao
  let ultimaEtiquetaFuente = "";
  let ultimaFuenteId = "";
  let reEscucharPendiente = false;

  function notificarEstadoFuente() {
    try { window.dispatchEvent(new CustomEvent("win95:musicologo-fuente")); } catch { /* noop */ }
  }

  function reabrirPanelMusicologo() {
    try {
      if (window.Win95AsistenteBloques && typeof window.Win95AsistenteBloques.abrirSubventana === "function") {
        window.Win95AsistenteBloques.abrirSubventana("panel");
      }
    } catch { /* noop */ }
    panel.classList.remove("asist-sub-cerrada");
  }

  function detenerGrafoExterno() {
    if (!grafoExterno) return;
    try { grafoExterno.detener(); } catch { /* noop */ }
    grafoExterno = null;
  }

  function actualizarIndicadorFuente(fuente) {
    if (!lblFuenteVivo) return;
    const lang = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : langPanel;
    const txt = textoEscuchandoFuente(fuente, lang);
    if (txt !== ultimaEtiquetaFuente) {
      ultimaEtiquetaFuente = txt;
      lblFuenteVivo.textContent = txt;
      lblFuenteVivo.classList.toggle("inactiva", !fuente);
      notificarEstadoFuente();
    }
  }

  function fuenteActual() {
    const lang = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : langPanel;
    if ((modoFuente === "equipo" || modoFuente === "microfono") && grafoExterno) {
      const sig = grafoExterno.leer();
      return {
        id: modoFuente,
        tipo: modoFuente,
        activa: true,
        running: sig.running,
        freq: sig.freq,
        wave: sig.wave,
        tap: { ctx: grafoExterno.ctx, node: grafoExterno.analyser },
        equipo: "",
        titulo: "",
        etiqueta: etiquetaFuenteActiva({ tipo: modoFuente }, lang),
      };
    }
    if (modoFuente !== "auto" && !esModoReproductor(modoFuente)) return null;
    const fijada = esModoReproductor(modoFuente) ? modoFuente : "";
    if (bridge && typeof bridge.getAudioSources === "function") {
      try {
        const candidatas = bridge.getAudioSources().filter((c) => !fijada || (c && c.tipo === fijada));
        return seleccionarFuenteAuto(candidatas, { lang });
      } catch { /* fallback a Winamp */ }
    }
    if (fijada && fijada !== "winamp") return null;
    // Compatibilidad hacia atrás cuando un entorno o prueba solo expone Winamp.
    const est = bridge && typeof bridge.getWinampState === "function" ? bridge.getWinampState() : null;
    const sig = bridge && typeof bridge.getAudioSignal === "function" ? bridge.getAudioSignal() : null;
    const wPlay = !!(est && est.open && est.state === "play");
    if (!wPlay && !(sig && sig.running)) return null;
    return {
      id: "winamp",
      tipo: "winamp",
      activa: wPlay,
      running: !!(sig && sig.running),
      freq: sig ? sig.freq : null,
      wave: sig ? sig.wave : null,
      tap: null,
      equipo: "",
      titulo: String((est && est.track && (est.track.title || est.track.name)) || ""),
      etiqueta: "Winamp",
    };
  }
  const btnEscuchar = panel.querySelector("#musEscuchar");
  const btnContinuo = panel.querySelector("#musContinuo");
  const btnVerVideo = panel.querySelector("#musVerVideo");
  const btnAnunciar = panel.querySelector("#musAnunciar");
  const chkVozAuto = panel.querySelector("#musVozAuto");
  const boxRes = panel.querySelector("#musRes");
  const boxVideo = zonaVideo; // movido al final de la ventana
  const selHist = panel.querySelector("#musHistSel");
  const boxLetra = panel.querySelector("#musLetra");
  const letraEn = panel.querySelector("#musLetraEnTxt");
  const letraEs = panel.querySelector("#musLetraEsTxt");
  let letraGen = 0;
  const letrasCache = new Map();
  // Karaoke sincronizado
  let karaoke = null; // { lineas, sincronizada, res, activa, timer, manualHasta, fijada }
  let ytReloj = null; // { tiempo, duracion, cuando, estado } del reproductor de YouTube (DJ o vídeo)
  const alMensajeYt = (ev) => {
    if (!/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(ev.origin)) return;
    let d = ev.data;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { return; } }
    const info = d && d.info;
    if (!info || typeof info !== "object" || typeof info.currentTime !== "number") return;
    ytReloj = { tiempo: info.currentTime, duracion: Number(info.duration) || 0, cuando: performance.now(), estado: typeof info.playerState === "number" ? info.playerState : (ytReloj ? ytReloj.estado : null) };
  };
  window.addEventListener("message", alMensajeYt);

  let vivo = true;
  let animoPendiente = ""; // éxito / decepción de la nubecita al acabar la escucha
  let continuo = true;
  let escuchandoAhora = false;
  let ultimaClave = "";
  let busqueda = { desde: 0, tardo: 0 }; // cronómetro: desde cuándo se busca y cuánto costó la última
  let ultimoResultado = null;
  let resultadoHistorico = false; // elegida a mano en el Historial: se consulta, no está sonando
  let fuenteResultado = "";       // fuente en la que se identificó
  let confirmadaEn = 0;
  let huellaEn = 0;
  let fallosSeguidos = 0;
  let ticsAusente = 0;
  let rafId = 0;
  let timerEscucha = 0;
  let timerContinuo = 0;
  let timerVigencia = 0;
  let timerImpSondeo = 0;
  let proximaEscucha = 0;
  let pistaVista = "";
  let reintentosManual = 0;

  // ---- Nubecita vectorial (24-12-2026, Carlos): escucha, éxito y decepción en un SVG que escala con el escenario ----
  const cara = ventana.querySelector("#asistCara");
  let fxNube = null;
  let timerFrases = 0;
  let timerAnimo = 0;
  let timerFraseCambio = 0;
  // Frases bilingües: se alterna castellano ↔ inglés cada ~2,4 s (Carlos: «somos bilingües»).
  const FRASES = {
    escucha: ["¿cuál será?", "what's that song?", "afinando el oído…", "tuning in…", "¡me suena mucho!", "I know this one!", "escuchando…", "listening closely…"],
    exito: ["¡la tengo!", "got it!", "¡bingo!", "nailed it!"],
    decepcion: ["se me escapó…", "missed it…", "no la pillo…", "couldn't catch it…"],
  };
  let indiceFrase = { escucha: 0, exito: 0, decepcion: 0 };

  function notaSvg(x, y, clase, color, doble) {
    const cabeza = '<ellipse cx="0" cy="0" rx="3.2" ry="2.3" transform="rotate(-20)"/>';
    const tallo = '<rect x="2.4" y="-14" width="1.4" height="14"/>';
    const segunda = doble ? '<ellipse cx="9" cy="-2" rx="3.2" ry="2.3" transform="rotate(-20 9 -2)"/><rect x="11.4" y="-16" width="1.4" height="14"/><path d="M2.6 -14 L12.6 -16 L12.6 -12.6 L2.6 -10.6 Z"/>' : '<path d="M3.6 -14 C8 -13 9 -9 6.5 -6 C7.6 -9.5 6 -11.5 3.6 -11.6 Z"/>';
    return '<g class="nota ' + clase + '" transform="translate(' + x + ' ' + y + ')" fill="' + color + '" stroke="#000" stroke-width=".5">' + cabeza + tallo + segunda + "</g>";
  }
  function estrellaSvg(x, y, clase, color) {
    return '<path class="destello ' + clase + '" transform="translate(' + x + ' ' + y + ')" d="M0 -7 L1.8 -1.8 L7 0 L1.8 1.8 L0 7 L-1.8 1.8 L-7 0 L-1.8 -1.8 Z" fill="' + color + '" stroke="#7c5a00" stroke-width=".5"/>';
  }

  function svgNube() {
    const ondas = (lado) => {
      const g = lado === "izq" ? '<g class="ondas" transform="translate(128 62)">' : '<g class="ondas" transform="translate(272 62) scale(-1 1)">';
      return g +
        '<path class="onda o1" d="M0 -6 A8 8 0 0 1 0 6" fill="none" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path class="onda o2" d="M-6 -12 A15 15 0 0 1 -6 12" fill="none" stroke="#facc15" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path class="onda o3" d="M-12 -19 A23 23 0 0 1 -12 19" fill="none" stroke="#f9a8d4" stroke-width="2.4" stroke-linecap="round"/>' +
        "</g>";
    };
    let eq = '<g class="eq" transform="translate(356 104)"><rect x="-3" y="-24" width="41" height="27" fill="#000" stroke="#334155" stroke-width=".8"/>';
    for (let i = 0; i < 7; i++) {
      const x = i * 5;
      eq += '<g transform="translate(' + x + ' 0)"><rect class="eqb" x="0" y="-21" width="3.4" height="21" fill="url(#musEqGrad)"/></g>';
    }
    eq += "</g>";
    return '<svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="musEqGrad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#22c55e"/><stop offset=".55" stop-color="#facc15"/><stop offset="1" stop-color="#ef4444"/></linearGradient></defs>' +
      // Nube vectorial propia de Admira (24-12-2026 11:15, Carlos): la nube de digitalavatar.ai se pasea por el escenario
      // (en pantalla completa aparece a la derecha) y es un iframe cross-origin que no dice dónde está, así que durante
      // escucha/éxito/decepción se dibuja esta nube en el MISMO SVG que los cascos: siempre encajan, a cualquier tamaño.
      '<g transform="translate(200 64)"><g class="nube-propia">' +
        '<g class="nube-cuerpo">' +
          '<path d="M-44 24 C-62 24 -66 2 -48 -4 C -52 -24 -22 -34 -10 -20 C 0 -38 34 -32 34 -12 C 56 -12 62 18 40 24 Z" fill="#f4f7ee" stroke="#7bbf4a" stroke-width="3.2" stroke-linejoin="round"/>' +
        "</g>" +
        '<g class="nube-cara">' +
          '<ellipse class="ojo" cx="-13" cy="2" rx="2.6" ry="3.4" fill="#333"/><ellipse class="ojo" cx="13" cy="2" rx="2.6" ry="3.4" fill="#333"/>' +
          '<ellipse cx="-25" cy="10" rx="5.5" ry="3" fill="#f6a6c1" opacity=".9"/><ellipse cx="25" cy="10" rx="5.5" ry="3" fill="#f6a6c1" opacity=".9"/>' +
          '<path class="boca boca-normal solo-escucha" d="M-7 11 Q0 17 7 11" stroke="#333" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
          '<path class="boca boca-feliz solo-exito" d="M-10 9 Q0 21 10 9 Z" stroke="#333" stroke-width="1.6" fill="#c2415a" stroke-linejoin="round"/>' +
          '<path class="boca boca-triste solo-decepcion" d="M-7 15 Q0 9 7 15" stroke="#333" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        "</g>" +
      "</g></g>" +
      '<g class="solo-escucha">' +
        '<g transform="translate(200 30)"><g class="cascos">' +
          '<path d="M-25 12 V2 C-25 -16 25 -16 25 2 V12" fill="none" stroke="#111" stroke-width="5"/>' +
          '<path d="M-25 12 V2 C-25 -16 25 -16 25 2 V12" fill="none" stroke="#e5e7eb" stroke-width="2.4"/>' +
          '<rect x="-31" y="8" width="12" height="17" rx="2" fill="#ef4444" stroke="#111" stroke-width="1.6"/><rect x="-28" y="11" width="3" height="3" fill="#fecaca"/>' +
          '<rect x="19" y="8" width="12" height="17" rx="2" fill="#ef4444" stroke="#111" stroke-width="1.6"/><rect x="22" y="11" width="3" height="3" fill="#fecaca"/>' +
        "</g></g>" +
        ondas("izq") + ondas("der") + eq +
        notaSvg(36, 96, "n1", "#86efac", false) + notaSvg(84, 104, "n2", "#fde047", true) +
        notaSvg(318, 70, "n3", "#f9a8d4", false) + notaSvg(262, 104, "n4", "#7dd3fc", true) +
      "</g>" +
      '<g class="solo-exito">' +
        estrellaSvg(140, 30, "d1", "#fde047") + estrellaSvg(262, 26, "d2", "#fef08a") + estrellaSvg(200, 12, "d3", "#facc15") +
        estrellaSvg(112, 70, "d2", "#fde047") + estrellaSvg(292, 72, "d1", "#fef08a") +
        '<rect class="confeti c1" x="150" y="8" width="5" height="8" fill="#f472b6"/><rect class="confeti c2" x="244" y="6" width="5" height="8" fill="#38bdf8"/>' +
        '<rect class="confeti c3" x="176" y="4" width="5" height="8" fill="#4ade80"/><rect class="confeti c4" x="224" y="10" width="5" height="8" fill="#fde047"/>' +
        '<rect class="confeti c2" x="96" y="12" width="5" height="8" fill="#fb923c"/><rect class="confeti c3" x="304" y="14" width="5" height="8" fill="#a78bfa"/>' +
        notaSvg(70, 90, "n1", "#fde047", false) + notaSvg(330, 92, "n2", "#fde047", true) +
      "</g>" +
      '<g class="solo-decepcion">' +
        '<g transform="translate(150 14)" opacity=".9"><path d="M0 16 C-7 16 -8 8 0 6 C0 -2 12 -4 15 2 C20 -3 31 0 29 7 C37 7 38 16 30 16 Z" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/></g>' +
        '<path class="gota g1" d="M160 44 C156 50 156 54 160 54 C164 54 164 50 160 44 Z" fill="#60a5fa"/>' +
        '<path class="gota g2" d="M172 48 C168 54 168 58 172 58 C176 58 176 54 172 48 Z" fill="#60a5fa"/>' +
        '<path class="gota g3" d="M150 50 C146 56 146 60 150 60 C154 60 154 56 150 50 Z" fill="#93c5fd"/>' +
        '<text class="interroga" x="258" y="40" font-family="Tahoma, sans-serif" font-weight="bold" font-size="30" fill="#fde68a" stroke="#000" stroke-width=".8">?</text>' +
      "</g>" +
      '<g class="rotulo"><rect class="rotulo-fondo" x="236" y="2" width="120" height="18" rx="3" fill="#ffffe1" stroke="#000" stroke-width=".8" opacity=".92"/>' +
      '<text class="rotulo-txt" x="296" y="15" text-anchor="middle" font-family="MS Sans Serif, Tahoma, sans-serif" font-weight="bold" font-size="12" fill="#000"></text></g>' +
    "</svg>";
  }

  function asegurarFx() {
    if (!cara) return null;
    if (!fxNube || !fxNube.isConnected) {
      fxNube = cara.querySelector(":scope > .mus-nube-fx");
      if (!fxNube) {
        fxNube = document.createElement("span");
        fxNube.className = "mus-nube-fx";
        fxNube.setAttribute("aria-hidden", "true");
        fxNube.innerHTML = svgNube();
        cara.append(fxNube);
      }
    }
    return fxNube;
  }

  function ponerFrase(animo, avanzar) {
    const fx = fxNube;
    if (!fx) return;
    const lista = FRASES[animo];
    if (avanzar) indiceFrase[animo] = (indiceFrase[animo] + 1) % lista.length;
    const txt = fx.querySelector(".rotulo-txt");
    const rot = fx.querySelector(".rotulo");
    if (!txt || !rot) return;
    const escribir = () => {
      txt.textContent = lista[indiceFrase[animo]];
      // El fondo del rótulo se ajusta al texto.
      const fondo = fx.querySelector(".rotulo-fondo");
      const ancho = Math.max(60, lista[indiceFrase[animo]].length * 7.2 + 14);
      if (fondo) { fondo.setAttribute("width", String(ancho)); fondo.setAttribute("x", String(296 - ancho / 2)); }
      rot.classList.remove("cambia");
    };
    let reducido = false;
    try { reducido = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* noop */ }
    if (!avanzar || reducido) { escribir(); return; }
    rot.classList.add("cambia");
    if (timerFraseCambio) clearTimeout(timerFraseCambio);
    timerFraseCambio = setTimeout(() => { timerFraseCambio = 0; escribir(); }, 350);
  }

  function pararFrases() {
    if (timerFrases) { clearInterval(timerFrases); timerFrases = 0; }
    if (timerFraseCambio) { clearTimeout(timerFraseCambio); timerFraseCambio = 0; }
  }

  function limpiarAnimo() {
    if (timerAnimo) { clearTimeout(timerAnimo); timerAnimo = 0; }
    if (!cara) return;
    cara.classList.remove("mus-nube-exito", "mus-nube-decepcion");
    cara.removeAttribute("data-animo");
  }

  function quitarFxSiSobra() {
    if (!cara) return;
    if (cara.classList.contains("mus-nube-escuchando") || cara.classList.contains("mus-nube-exito") || cara.classList.contains("mus-nube-decepcion")) return;
    cara.querySelectorAll(":scope > .mus-nube-fx").forEach((f) => f.remove());
    fxNube = null;
  }

  function activarNubeEscuchando() {
    if (!cara) return;
    limpiarAnimo();
    pararFrases();
    asegurarFx();
    cara.classList.add("mus-nube-escuchando");
    cara.setAttribute("data-escuchando", "1");
    ponerFrase("escucha", false);
    timerFrases = setInterval(() => {
      if (!vivo || !cara.classList.contains("mus-nube-escuchando")) { pararFrases(); return; }
      ponerFrase("escucha", true);
    }, 2400);
  }

  function desactivarNubeEscuchando() {
    if (!cara) return;
    pararFrases();
    cara.classList.remove("mus-nube-escuchando");
    cara.removeAttribute("data-escuchando");
    quitarFxSiSobra();
  }

  /** Éxito o decepción durante ~3,8 s. */
  function mostrarAnimo(animo) {
    if (!vivo || !cara || (animo !== "exito" && animo !== "decepcion")) return;
    if (cara.classList.contains("mus-nube-escuchando")) return;
    limpiarAnimo();
    pararFrases();
    asegurarFx();
    cara.classList.add(animo === "exito" ? "mus-nube-exito" : "mus-nube-decepcion");
    cara.setAttribute("data-animo", animo);
    ponerFrase(animo, false);
    timerFrases = setInterval(() => {
      if (!vivo || cara.getAttribute("data-animo") !== animo) { pararFrases(); return; }
      ponerFrase(animo, true);
    }, 1900);
    timerAnimo = setTimeout(() => {
      timerAnimo = 0;
      pararFrases();
      limpiarAnimo();
      quitarFxSiSobra();
    }, 3800);
  }

  function limpiarNubeTodo() {
    pararFrases();
    limpiarAnimo();
    desactivarNubeEscuchando();
    if (cara) {
      cara.querySelectorAll(":scope > .mus-nube-fx").forEach((f) => f.remove());
      cara.classList.remove("mus-nube-escuchando", "mus-nube-exito", "mus-nube-decepcion");
      cara.removeAttribute("data-escuchando");
      cara.removeAttribute("data-animo");
    }
    fxNube = null;
  }


  // ---- Índice de tiempos por contenido (24-12-2026): si el segundo ya está indexado, no se vuelve a analizar ----
  const indicePedido = new Map(); // idContenido → at
  function contenidoDe(est) {
    const t = est && est.track;
    if (!t) return null;
    const id = idContenidoDePista(t);
    if (!id) return null;
    return { idContenido: id, tituloContenido: String(t.title || t.name || ""), duracionSeg: Number(est.duration || t.duration || 0) };
  }
  function resultadoDeIndice(c, est, cont) {
    const fuente = tx("Índice guardado · sin re-analizar", "Saved index · not analysed again");
    return {
      ok: true,
      metodo: "indice",
      titulo: String(c.titulo || "").trim(),
      artista: String(c.artista || "").trim(),
      album: "",
      fuente,
      apunte: fuente + (cont && cont.tituloContenido ? " · " + cont.tituloContenido : ""),
      duracion: Number(est.duration || 0),
      transcurrido: Number(est.elapsed || 0),
      clave: "indice::" + cont.idContenido + "::" + c.inicioSeg,
      // Karaoke: tramo de esta canción dentro del contenido indexado.
      inicioSeg: Number.isFinite(Number(c.inicioSeg)) ? Number(c.inicioSeg) : null,
      finSeg: c.finSeg != null && Number.isFinite(Number(c.finSeg)) ? Number(c.finSeg) : null,
    };
  }
  function pedirIndice(cont, recopilatorio) {
    const ultimo = indicePedido.get(cont.idContenido) || 0;
    if (Date.now() - ultimo < 5 * 60 * 1000) return;
    indicePedido.set(cont.idContenido, Date.now());
    void cargarIndice(cont.idContenido, { capitulos: !!recopilatorio, duracionSeg: cont.duracionSeg, titulo: cont.tituloContenido });
  }
  function indexarDetectada(est, res, fuente, extra = {}) {
    const cont = contenidoDe(est);
    if (!cont || !res || !res.ok || !res.titulo) return;
    const cancion = {
      titulo: res.titulo,
      artista: res.artista || "",
      inicioSeg: extra.inicioSeg != null ? Number(extra.inicioSeg) : Number(est.elapsed || 0),
      finSeg: extra.finSeg != null ? Number(extra.finSeg) : null,
      finEstimado: extra.finSeg == null,
      fuente,
    };
    void guardarCanciones(cont, [cancion]);
  }

  // ---- Recopilatorios con capítulos del vídeo original de YouTube (24-12-2026) ----
  const capitulosCache = new Map(); // stockId → false (sin capítulos) | [{ inicio, titulo, artista, pelicula }]
  async function capitulosDeRecopilatorio(est) {
    const track = est && est.track;
    const id = idStockDe(track && track.stockId, track && track.src);
    if (!id || capitulosCache.get(id) === false) return null;
    if (Array.isArray(capitulosCache.get(id))) return { id, capitulos: capitulosCache.get(id) };
    try {
      const r = await fetch("/api/musicologo/capitulos", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stockId: id, src: String((track && track.src) || ""), posicion: Number(est.elapsed || 0) }),
        signal: AbortSignal.timeout(15000),
      });
      if (r.status === 401 || r.status === 404) { capitulosCache.set(id, false); return null; }
      const d = await r.json().catch(() => null);
      if (!d || !d.ok || !d.titulo) {
        if (d && /^(sin-capitulos|sin-youtube|sin-pieza|sin-stock)$/.test(String(d.motivo || ""))) capitulosCache.set(id, false);
        return null;
      }
      let lista = normalizarCapitulos(d.capitulos);
      if (lista.length < 2) {
        // Servidor antiguo sin lista: al menos el entorno (anterior, actual, siguiente).
        lista = normalizarCapitulos([d.anterior, { inicio: d.inicio, titulo: d.titulo, artista: d.artista, pelicula: d.pelicula }, d.siguiente].filter(Boolean)
          .map((c) => ({ inicio: c.inicio != null ? c.inicio : c.inicioSeg, titulo: c.titulo, artista: c.artista, pelicula: c.pelicula })));
      }
      if (lista.length < 2 && d.titulo && Number.isFinite(Number(d.inicio))) {
        // Solo el capítulo actual: se completa con su final para poder situarlo.
        const ini = Number(d.inicio);
        const fin = d.fin != null && Number.isFinite(Number(d.fin)) ? Number(d.fin) : ini + 240;
        lista = normalizarCapitulos([{ inicio: ini, titulo: d.titulo, artista: d.artista || "", pelicula: d.pelicula || "" }, { inicio: fin, titulo: "(siguiente)", artista: "", pelicula: "" }]);
      }
      if (lista.length < 2) return null;
      capitulosCache.set(id, lista);
      return { id, capitulos: lista };
    } catch {
      return null;
    }
  }

  // ---- Sincronización con el audio real (24-12-2026, Carlos: «se ha empezado a ver el video de Madonna y todavía
  // sonaba el fight the power»). El capítulo teórico de YouTube nunca cambia por sí solo de canción, letra ni vídeo
  // si hay que verificar: cerca de una frontera (±45 s), sin desfase calibrado, si el capítulo cambia o tras un salto
  // manual se escucha el audio real de Winamp y solo se pinta lo que el audio confirma.
  const syncPorMix = new Map(); // stockId → estado de sincronización
  function estadoSync(id) {
    if (!syncPorMix.has(id)) {
      let guardado = null;
      try { guardado = leerSyncLocal(window.localStorage, id); } catch { guardado = null; }
      syncPorMix.set(id, restaurarEstadoSync(id, guardado));
    }
    return syncPorMix.get(id);
  }
  function guardarSync(estado) {
    try { guardarSyncLocal(window.localStorage, estado); } catch { /* sin almacenamiento */ }
  }
  function resultadoDeCapitulo(cap, est, mix, id, sinc) {
    const lang = bridge ? bridge.getLang() : "es";
    const TE = textosEscucha(lang);
    let fuente = tx("Recopilatorio · capítulos del vídeo original", "Compilation · original video chapters");
    if (sinc && sinc.confirmadoAudio) fuente = tx("Confirmada por el audio real", "Confirmed by the real audio");
    else if (sinc && sinc.motivo === "zona-segura-calibrada") fuente = tx("Capítulos calibrados con el audio real", "Chapters calibrated with the real audio");
    if (sinc && sinc.desfaseCompensado) {
      const d = Math.round(Number(sinc.desfaseSeg) || 0);
      fuente += " · " + tx("desfase", "offset") + " " + (d > 0 ? "+" : "−") + Math.abs(d) + " s " + tx("compensado", "compensated");
    }
    const stK = syncPorMix.get(id);
    const desfaseKaraoke = stK && stK.calibrado && isFinite(Number(stK.desfaseSeg)) ? Number(stK.desfaseSeg) : 0;
    return {
      ok: true,
      metodo: sinc && sinc.confirmadoAudio ? "capitulos-audio" : "capitulos",
      titulo: String(cap.titulo).trim(),
      artista: String(cap.artista || "").trim(),
      album: String(cap.pelicula || ""),
      fuente,
      apunte: fuente + (cap.pelicula ? " · " + cap.pelicula : "") + (mix ? " · " + TE.enMix(mix) : ""),
      duracion: Number(est.duration || 0),
      transcurrido: Number(est.elapsed || 0),
      clave: "capitulo::" + id + "::" + cap.indice,
      indiceCapitulo: cap.indice,
      // Karaoke: tramo de esta canción dentro del recopilatorio, en segundos de Winamp (capítulo + desfase calibrado
      // con el audio real, para que la letra no se adelante ni se atrase respecto a lo que suena).
      inicioSeg: Number.isFinite(Number(cap.inicio)) ? Number(cap.inicio) + desfaseKaraoke : null,
      finSeg: cap.fin == null ? null : Number(cap.fin) + desfaseKaraoke,
      stockId: id,
    };
  }

  /**
   * Resuelve la canción de un recopilatorio con capítulos verificando con el audio real cuando hace falta.
   * Devuelve true si ya ha pintado (o decidido mantener) y el ciclo termina aquí.
   */
  async function sincronizarRecopilatorio(est1, mix, desdeContinuo) {
    const info = await capitulosDeRecopilatorio(est1);
    if (!vivo || !info) return false;
    const estA = bridge.getWinampState();
    if (!estA || estA.state !== "play" || estA.cur !== est1.cur) return true;
    const sync = estadoSync(info.id);
    const pos = Number(estA.elapsed || 0);
    registrarPosicion(sync, pos, Date.now(), true);
    const decision = decidirAntesDeEscuchar(sync, info.capitulos, pos);
    if (!decision.entorno) return false;
    const lang = bridge ? bridge.getLang() : "es";
    const TE = textosEscucha(lang);

    const pintar = (res, sinc) => {
      const cambio = res.clave !== ultimaClave;
      ultimaClave = res.clave;
      if (cambio || !desdeContinuo || !ultimoResultado || ultimoResultado.clave !== res.clave || (ultimoResultado.apunte !== res.apunte)) pintarResultado(res, cambio);
      if (cambio) animoPendiente = "exito";
      else setBadge("Identificada", "ok");
      void sinc;
    };

    if (!decision.verificar) {
      pintar(resultadoDeCapitulo(decision.teorico, estA, mix, info.id, resultadoZonaSegura(sync, decision)));
      proximaEscucha = Date.now() + 5000;
      return true;
    }

    // Hay que verificar: mientras tanto se mantiene lo que ya estaba confirmado (nunca se adelanta el capítulo teórico).
    const previa = ultimoResultado && ultimoResultado.ok ? ultimoResultado : null;
    if (!previa || sync.saltoPendiente) {
      const aviso = tx("Comprobando con el audio real qué canción suena…", "Checking with the real audio which song is playing…");
      if (sync.saltoPendiente && previa) {
        // salto manual: no se cambia el vídeo hasta confirmar; se indica que se está comprobando
        setBadge(TE.escuchando, "escuchando");
      } else {
        pintarEscuchando(aviso, mix);
      }
    } else {
      setBadge(TE.escuchando, "escuchando");
    }

    const posEscucha = Number((bridge.getWinampState() || {}).elapsed || pos);
    const oido = await escucharReal(estA, mix);
    if (!vivo) return true;
    const estB = bridge.getWinampState();
    if (!estB || estB.state !== "play" || estB.cur !== estA.cur) return true;
    const posAhora = Number(estB.elapsed || 0);
    // Si durante la escucha hubo otro salto, la lectura no vale para decidir.
    const saltoDurante = registrarPosicion(sync, posAhora, Date.now(), true);
    const posLectura = saltoDurante ? posAhora : Math.max(posEscucha, posAhora - 6);
    const decision2 = saltoDurante ? decidirAntesDeEscuchar(sync, info.capitulos, posAhora) : decision;
    const r = resolverConAudio(sync, info.capitulos, saltoDurante ? posAhora : posLectura, decision2, saltoDurante ? { ok: false, motivo: "salto-manual" } : oido);
    if (r.confirmadoAudio) guardarSync(sync);

    if (r.accion === "mostrar-oido" && r.oido) {
      const res = {
        ok: true, metodo: "escucha-verificada", titulo: r.oido.titulo, artista: r.oido.artista, album: "",
        fuente: TE.fuenteLetra, apunte: tx("Confirmada por el audio real", "Confirmed by the real audio") + (mix ? " · " + TE.enMix(mix) : ""),
        duracion: Number(estB.duration || 0), transcurrido: posAhora, letra: (oido && oido.letra) || "",
        clave: claveCancion(r.oido.titulo, r.oido.artista),
      };
      pintar(res);
      proximaEscucha = Date.now() + 10000;
      return true;
    }
    if ((r.accion === "mostrar" || r.accion === "mantener") && r.capitulo) {
      const res = resultadoDeCapitulo(r.capitulo, estB, mix, info.id, r);
      if (oido && oido.letra && r.confirmadoAudio) res.letra = oido.letra;
      if (sync.saltoPendiente) { proximaEscucha = Date.now() + 3000; return true; }
      pintar(res, r);
      // Cerca de una frontera se vuelve a comprobar antes para cazar el cambio real de canción.
      const zona = decision2.entorno && decision2.entorno.distFronteraSeg <= 45;
      proximaEscucha = Date.now() + (zona || r.accion === "mantener" ? 6000 : 12000);
      return true;
    }
    // Sin confirmación: no se cambia de canción ni de vídeo.
    if (sync.saltoPendiente) {
      proximaEscucha = Date.now() + 3000;
      return true;
    }
    if (r.accion === "mantener" && r.capitulo) {
      pintar(resultadoDeCapitulo(r.capitulo, estB, mix, info.id, { confirmadoAudio: false, motivo: "mantenida" }));
    } else if (previa && String(previa.metodo || "").startsWith("capitulo") === false && ultimaClave === previa.clave) {
      setBadge(TE.escuchando, "escuchando");
    } else if (!previa) {
      pintarEscuchando(tx("Escuchando el audio real para confirmar la canción…", "Listening to the real audio to confirm the song…"), mix);
      setBadge(TE.escuchando, "escuchando");
    } else {
      setBadge(TE.escuchando, "escuchando");
    }
    if (oido && (oido.motivo === "sesion" || oido.motivo === "sin-captura")) {
      if (!previa) pintarEscuchando(oido.mensaje, mix);
      setBadge(tx("Sin escucha", "No listening"), "aviso");
      proximaEscucha = Date.now() + 20000;
      return true;
    }
    proximaEscucha = Date.now() + 6000;
    return true;
  }

  // Estado del bloque de vídeo YouTube + Admira.Studio Importer
  let videosActuales = [];
  let videoIdx = 0;
  let videoQueryActual = "";
  let impGen = 0;

  function setBadge(texto, clase) {
    badge.textContent = texto;
    badge.className = "mus-badge" + (clase ? " " + clase : "");
  }

  function pintarHistorial() {
    if (!selHist) return;
    const previo = selHist.value;
    selHist.replaceChildren();
    const base = document.createElement("option");
    base.value = "";
    base.textContent = "🕘 " + tx("Historial", "History") + " (" + historialSesion.length + ")";
    selHist.append(base);
    historialSesion.forEach((h, i) => {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = "♪ " + h.titulo + " — " + h.artista + (h.hora ? " · " + h.hora : "");
      selHist.append(o);
    });
    selHist.value = previo && Number(previo) < historialSesion.length ? previo : "";
    selHist.disabled = !historialSesion.length;
  }

  function pararKaraoke() {
    if (karaoke && karaoke.timer) clearInterval(karaoke.timer);
    karaoke = null;
    if (boxLetra) {
      boxLetra.classList.remove("mus-karaoke");
      delete boxLetra.dataset.karaoke;
      delete boxLetra.dataset.activa;
    }
  }

  function limpiarLetra() {
    letraGen++;
    pararKaraoke();
    if (boxLetra) boxLetra.hidden = true;
    if (letraEn) letraEn.replaceChildren();
    if (letraEs) letraEs.replaceChildren();
  }

  function pintarColumnaLetra(destino, texto, oida, aviso) {
    destino.replaceChildren();
    if (!texto) {
      const av = document.createElement("div");
      av.className = "mus-letra-av";
      av.textContent = aviso;
      destino.append(av);
      return;
    }
    // Destaca la estrofa oída si aparece en esta columna.
    const frag = String(oida || "").trim();
    const idx = frag.length >= 12 ? texto.toLowerCase().indexOf(frag.toLowerCase().slice(0, 40)) : -1;
    if (idx >= 0) {
      const largo = Math.min(frag.length, texto.length - idx);
      destino.append(document.createTextNode(texto.slice(0, idx)));
      const m = document.createElement("mark");
      m.textContent = texto.slice(idx, idx + largo);
      destino.append(m, document.createTextNode(texto.slice(idx + largo)));
    } else {
      destino.textContent = texto;
    }
  }

  /** Líneas 1-a-1 a partir de la respuesta: usa `lineas` del servidor o, si falta, empareja ingles/castellano por índice. */
  function lineasDeLetra(d) {
    if (Array.isArray(d.lineas) && d.lineas.length) {
      return d.lineas.map((l) => ({ seg: typeof l.seg === "number" && isFinite(l.seg) ? l.seg : null, en: String(l.en || ""), es: String(l.es || "") }));
    }
    const en = String(d.ingles || "").split("\n");
    const es = String(d.castellano || "").split("\n");
    if (!String(d.ingles || "").trim() && !String(d.castellano || "").trim()) return [];
    const n = Math.max(en.length, es.length);
    const out = [];
    for (let i = 0; i < n; i++) out.push({ seg: null, en: (en[i] || "").trim(), es: (es[i] || "").trim() });
    return out;
  }

  function pintarKaraoke(lineas, sincronizada) {
    const cols = [[letraEn, "en", "English"], [letraEs, "es", "Castellano"]];
    boxLetra.classList.add("mus-karaoke");
    boxLetra.dataset.karaoke = sincronizada ? "sincronizado" : "estimado";
    boxLetra.scrollTop = 0;
    for (const [destino, campo, titulo] of cols) {
      destino.replaceChildren();
      const t = document.createElement("div");
      t.className = "mus-letra-t";
      t.textContent = titulo;
      const modo = document.createElement("span");
      modo.className = "mus-letra-modo";
      modo.textContent = sincronizada ? "♪ karaoke" : "♪ karaoke ≈";
      modo.title = sincronizada ? "Letra sincronizada con la canción" : "Letra sin tiempos: avance estimado según el progreso de la canción";
      t.append(modo);
      destino.append(t);
      lineas.forEach((l, i) => {
        const div = document.createElement("div");
        div.className = "mus-karaoke-linea" + (l[campo] ? "" : " vacia");
        div.dataset.idx = String(i);
        if (l.seg !== null) div.dataset.seg = String(l.seg);
        div.lang = campo;
        div.textContent = l[campo] || "\u00a0";
        div.addEventListener("click", () => {
          if (!karaoke) return;
          karaoke.fijada = i;
          karaoke.fijadaAlFijar = karaoke.activa;
          karaoke.manualHasta = 0;
          marcarKaraoke(i, true);
        });
        destino.append(div);
      });
    }
  }

  function marcarKaraoke(idx, desplazar) {
    if (!karaoke || !boxLetra) return;
    karaoke.activa = idx;
    boxLetra.dataset.activa = String(idx);
    for (const el of boxLetra.querySelectorAll(".mus-karaoke-linea")) {
      const i = Number(el.dataset.idx);
      el.classList.toggle("mus-karaoke-activa", i === idx);
      el.classList.toggle("mus-karaoke-pasada", idx >= 0 && i < idx);
    }
    if (!desplazar || idx < 0 || Date.now() < karaoke.manualHasta) return;
    const ref = letraEn.querySelector('.mus-karaoke-linea[data-idx="' + idx + '"]') || letraEs.querySelector('.mus-karaoke-linea[data-idx="' + idx + '"]');
    if (!ref) return;
    const arriba = ref.getBoundingClientRect().top - boxLetra.getBoundingClientRect().top + boxLetra.scrollTop;
    const destino = Math.max(0, Math.round(arriba - boxLetra.clientHeight / 2 + ref.offsetHeight / 2));
    if (Math.abs(destino - boxLetra.scrollTop) < 2) return;
    karaoke.programaticoHasta = Date.now() + 900;
    try { boxLetra.scrollTo({ top: destino, behavior: "smooth" }); } catch { boxLetra.scrollTop = destino; }
  }

  /** Segundo actual dentro de la canción y su duración, según lo que esté sonando. */
  function relojCancion(res) {
    const est = bridge && typeof bridge.getWinampState === "function" ? bridge.getWinampState() : null;
    if (est && est.open && (est.state === "play" || est.state === "pause")) {
      const elapsed = Number(est.elapsed || 0);
      const ini = res && Number.isFinite(Number(res.inicioSeg)) && res.inicioSeg !== null ? Number(res.inicioSeg) : null;
      const fin = res && Number.isFinite(Number(res.finSeg)) && res.finSeg !== null ? Number(res.finSeg) : null;
      const enTramo = res && (res.metodo === "capitulos" || res.metodo === "capitulos-audio" || res.metodo === "indice");
      if (enTramo && ini !== null && elapsed >= ini - 1 && (fin === null || elapsed < fin + 2)) {
        return { t: Math.max(0, elapsed - ini), dur: fin !== null && fin > ini ? fin - ini : 0, suena: est.state === "play" };
      }
      if (!enTramo) return { t: elapsed, dur: Number(est.duration || 0), suena: est.state === "play" };
      // Dentro de un recopilatorio pero ya fuera del tramo de la canción mostrada: buscar la canción indexada en este segundo.
      const cont = typeof contenidoDe === "function" ? contenidoDe(est) : null;
      const c = cont ? cancionIndexadaEn(cont.idContenido, elapsed) : null;
      if (c && Number.isFinite(Number(c.inicioSeg))) {
        const ci = Number(c.inicioSeg);
        const cf = c.finSeg != null && Number.isFinite(Number(c.finSeg)) ? Number(c.finSeg) : null;
        return { t: Math.max(0, elapsed - ci), dur: cf !== null && cf > ci ? cf - ci : 0, suena: est.state === "play" };
      }
      if (ini !== null && elapsed >= ini) return { t: elapsed - ini, dur: fin !== null && fin > ini ? fin - ini : 0, suena: est.state === "play" };
    }
    // Vídeo o sesión DJ en el reproductor de YouTube de abajo.
    if (ytReloj && performance.now() - ytReloj.cuando < 6000) {
      const extra = ytReloj.estado === 1 ? (performance.now() - ytReloj.cuando) / 1000 : 0;
      return { t: ytReloj.tiempo + extra, dur: ytReloj.duracion, suena: ytReloj.estado === 1 };
    }
    return null;
  }

  function ticKaraoke() {
    if (!vivo || !karaoke || !boxLetra || boxLetra.hidden) return;
    const reloj = relojCancion(karaoke.res);
    if (!reloj) return;
    const ls = karaoke.lineas;
    let idx = -1;
    if (karaoke.sincronizada) {
      for (let i = 0; i < ls.length; i++) { if (ls[i].seg !== null && ls[i].seg <= reloj.t + 0.15) idx = i; }
    } else if (reloj.dur > 0) {
      // Sin tiempos: reparto proporcional, contando solo versos con texto y dejando un margen de intro.
      const conTexto = ls.map((l, i) => (l.en.trim() || l.es.trim() ? i : -1)).filter((i) => i >= 0);
      const p = Math.max(0, Math.min(0.9999, reloj.t / reloj.dur));
      if (conTexto.length) idx = conTexto[Math.floor(p * conTexto.length)];
    }
    if (karaoke.fijada !== null && karaoke.fijada !== undefined) {
      if (idx === karaoke.fijada || idx === karaoke.fijadaAlFijar) { idx = karaoke.fijada; }
      else { karaoke.fijada = null; }
    }
    if (idx !== karaoke.activa) marcarKaraoke(idx, true);
    else if (Date.now() >= karaoke.manualHasta && karaoke.reseguir) { karaoke.reseguir = false; marcarKaraoke(idx, true); }
  }

  function iniciarKaraoke(lineas, sincronizada, res) {
    if (karaoke && karaoke.timer) clearInterval(karaoke.timer);
    karaoke = { lineas, sincronizada, res: res || {}, activa: -2, timer: 0, manualHasta: 0, fijada: null, programaticoHasta: 0, reseguir: false };
    const manual = () => {
      if (!karaoke) return;
      karaoke.manualHasta = Date.now() + 4000;
      karaoke.reseguir = true;
      setTimeout(() => { if (karaoke && Date.now() >= karaoke.manualHasta && karaoke.reseguir) { karaoke.reseguir = false; marcarKaraoke(karaoke.activa, true); } }, 4100);
    };
    boxLetra.onwheel = manual;
    boxLetra.ontouchmove = manual;
    boxLetra.addEventListener("pointerdown", (e) => { if (e.target === boxLetra) manual(); });
    karaoke.timer = setInterval(ticKaraoke, 220);
    ticKaraoke();
  }

  async function mostrarLetra(res) {
    if (!boxLetra || !res || !res.ok || !res.titulo) { limpiarLetra(); return; }
    const gen = ++letraGen;
    pararKaraoke();
    boxLetra.hidden = false;
    const clave = (res.titulo + "|" + (res.artista || "")).toLowerCase();
    const pendiente = tx("Buscando la letra…", "Looking for the lyrics…");
    pintarColumnaLetra(letraEn, "", "", pendiente);
    pintarColumnaLetra(letraEs, "", "", "Buscando la letra…");
    let d = letrasCache.get(clave);
    if (!d) {
      try {
        const r = await fetch("/api/musicologo/letra", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ titulo: res.titulo, artista: res.artista || "" }),
          signal: AbortSignal.timeout(35000),
        });
        d = await r.json().catch(() => null);
        if (d && d.ok) letrasCache.set(clave, d);
      } catch { d = null; }
    }
    if (!vivo || gen !== letraGen) return;
    if (!d || !d.ok) {
      pintarColumnaLetra(letraEn, "", "", "No lyrics found for this song.");
      pintarColumnaLetra(letraEs, "", "", "No se ha encontrado la letra de esta canción.");
      return;
    }
    const lineas = lineasDeLetra(d);
    if (!lineas.length) {
      pintarColumnaLetra(letraEn, d.ingles, d.idiomaOriginal === "en" ? res.letra : "", "Translation not available right now.");
      pintarColumnaLetra(letraEs, d.castellano, d.idiomaOriginal === "es" ? res.letra : "", "Traducción no disponible ahora mismo.");
      return;
    }
    const sincronizada = lineas.some((l) => l.seg !== null) && lineas.filter((l) => l.seg !== null).length >= 2;
    pintarKaraoke(lineas, sincronizada);
    iniciarKaraoke(lineas, sincronizada, res);
  }

  function limpiarVideo() {
    impGen++;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    videosActuales = [];
    videoIdx = 0;
    videoQueryActual = "";
    boxVideo.hidden = true;
    boxVideo.replaceChildren();
    btnVerVideo.classList.remove("activo");
  }

  function pintarVideoActual() {
    boxVideo.replaceChildren();
    if (!videosActuales.length) {
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se encontró ningún vídeo en YouTube para esta canción.";
      boxVideo.append(av);
      return;
    }
    const v = videosActuales[videoIdx] || videosActuales[0];

    const hd = document.createElement("div");
    hd.className = "mus-vid-hd";
    const tit = document.createElement("div");
    tit.className = "mus-vid-t";
    tit.textContent = "🎬 " + (v.title || v.videoId);
    tit.title = v.title || v.videoId;
    hd.append(tit);

    if (videosActuales.length > 1) {
      const nav = document.createElement("div");
      nav.className = "mus-vid-nav";
      const prev = document.createElement("button");
      prev.type = "button";
      prev.className = "btn";
      prev.textContent = "◀";
      prev.title = "Vídeo anterior";
      prev.onclick = () => { videoIdx = (videoIdx - 1 + videosActuales.length) % videosActuales.length; pintarVideoActual(); };
      const cnt = document.createElement("span");
      cnt.textContent = (videoIdx + 1) + "/" + videosActuales.length;
      const next = document.createElement("button");
      next.type = "button";
      next.className = "btn";
      next.textContent = "▶";
      next.title = "Siguiente resultado de YouTube";
      next.onclick = () => { videoIdx = (videoIdx + 1) % videosActuales.length; pintarVideoActual(); };
      nav.append(prev, cnt, next);
      hd.append(nav);
    }

    const frameWrap = document.createElement("div");
    frameWrap.className = "mus-vid-frame mus-cine";
    const ifr = document.createElement("iframe");
    ifr.src = v.embedUrl;
    ifr.title = v.title || "Vídeo de YouTube";
    ifr.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
    ifr.setAttribute("allowfullscreen", "");
    ifr.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frameWrap.append(ifr);

    const sub = document.createElement("div");
    sub.className = "mus-vid-sub";
    const durTxt = v.duration > 0 ? " · " + formatearTiempo(v.duration) : "";
    sub.className = "mus-vid-ctrl";
    let muted = true;
    const btnMute = document.createElement("button");
    btnMute.type = "button"; btnMute.className = "btn"; btnMute.id = "musVidMute";
    btnMute.textContent = "🔇 Mute";
    btnMute.title = "Por defecto en silencio: solo suena Winamp";
    btnMute.onclick = () => {
      muted = !muted;
      try { ifr.contentWindow.postMessage(JSON.stringify({ event: "command", func: muted ? "mute" : "unMute", args: [] }), "https://www.youtube-nocookie.com"); } catch {}
      btnMute.textContent = muted ? "🔇 Mute" : "🔊 Sonido";
    };
    const info = document.createElement("span");
    info.textContent = (v.channel || "YouTube") + durTxt;
    sub.append(btnMute, info);

    // Barra real del Admira.Studio Importer
    const impBar = document.createElement("div");
    impBar.className = "mus-imp-bar";

    const btnImp = document.createElement("button");
    btnImp.type = "button";
    btnImp.id = "musImportar";
    btnImp.className = "mus-imp-btn";
    btnImp.textContent = v.yaEnStock ? "✓ Ya en Admira.Studio" : "⬇ Importar a Admira.Studio";
    btnImp.disabled = !!v.yaEnStock;
    btnImp.title = "Importar este vídeo al Stock de admira.studio con el Admira.Studio Importer (#win95 #musicologo)";

    const lnkImp = document.createElement("a");
    lnkImp.id = "musImporterLink";
    lnkImp.className = "mus-imp-link";
    lnkImp.href = v.importerUrl;
    lnkImp.target = "_blank";
    lnkImp.rel = "noopener noreferrer";
    lnkImp.textContent = "↗ Admira.Studio Importer";
    lnkImp.title = "Abrir directamente en Admira.Studio Importer";

    const lnkYt = document.createElement("a");
    lnkYt.className = "mus-imp-link";
    lnkYt.href = v.url;
    lnkYt.target = "_blank";
    lnkYt.rel = "noopener noreferrer";
    lnkYt.textContent = "↗ YouTube";

    const stImp = document.createElement("div");
    stImp.id = "musImpEstado";
    stImp.className = "mus-imp-st" + (v.yaEnStock ? " ok" : "");
    stImp.textContent = v.yaEnStock
      ? "Este vídeo ya está disponible en el Stock de admira.studio" + (v.stockId ? " (" + v.stockId + ")." : ".")
      : "";

    btnImp.onclick = () => { void importarVideoEnAdmiraStudio(v, btnImp, stImp); };

    impBar.append(btnImp, lnkImp, lnkYt, stImp);
    boxVideo.append(hd, frameWrap, sub, impBar);
  }

  async function importarVideoEnAdmiraStudio(video, btnImp, stImp) {
    if (!vivo || !video || !video.videoId) return;
    const gen = ++impGen;
    if (timerImpSondeo) { clearTimeout(timerImpSondeo); timerImpSondeo = 0; }
    btnImp.disabled = true;
    btnImp.textContent = "⏳ Importando…";
    stImp.className = "mus-imp-st";
    stImp.textContent = "Enviando vídeo al Admira.Studio Importer (/api/win95/importar)…";

    try {
      const r = await fetch("/api/win95/importar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ origen: "musicologo", id: video.videoId, titulo: video.title || "" }),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo || gen !== impGen) return;

      if (r.status === 401) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Importar a Admira.Studio";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "Necesitas sesión activa en admira.live para importar aquí, o usa «↗ Admira.Studio Importer».";
        return;
      }
      if (!r.ok || !d || !d.ok) {
        btnImp.disabled = false;
        btnImp.textContent = "⬇ Reintentar importar";
        stImp.className = "mus-imp-st err";
        stImp.textContent = "No se pudo lanzar la importación (" + ((d && d.error) || ("HTTP " + r.status)) + "). Puedes abrirlo en «↗ Admira.Studio Importer».";
        return;
      }
      if (d.yaEnStock) {
        video.yaEnStock = true;
        video.stockId = d.stockId || "";
        btnImp.disabled = true;
        btnImp.textContent = "✓ Ya en Admira.Studio";
        stImp.className = "mus-imp-st ok";
        stImp.textContent = "Este vídeo ya estaba en el Stock de admira.studio" + (d.stockId ? " (" + d.stockId + ")." : ".");
        return;
      }
      if (d.job) {
        stImp.textContent = "En cola en Admira.Studio Importer (trabajo " + d.job + ")…";
        const sondear = async () => {
          if (!vivo || gen !== impGen) return;
          try {
            const rs = await fetch("/api/win95/importar?job=" + encodeURIComponent(d.job) + "&nodo=" + encodeURIComponent(d.nodo || 0), {
              credentials: "same-origin",
              cache: "no-store",
            });
            const ds = await rs.json().catch(() => ({}));
            if (!vivo || gen !== impGen) return;
            const st = String((ds && ds.state) || "");
            if (st === "published" || st === "done") {
              video.yaEnStock = true;
              video.stockId = (ds && ds.assetId) || "";
              btnImp.disabled = true;
              btnImp.textContent = "✓ Importado en Admira.Studio";
              stImp.className = "mus-imp-st ok";
              stImp.textContent = "✓ Importado en el Stock de admira.studio con #win95 #musicologo" + (video.stockId ? " (" + video.stockId + ")." : ".");
              return;
            }
            if (st === "error" || st === "failed" || st === "notfound") {
              btnImp.disabled = false;
              btnImp.textContent = "⬇ Reintentar importar";
              stImp.className = "mus-imp-st err";
              stImp.textContent = "Error al importar: " + ((ds && (ds.detail || ds.error)) || st) + ". Puedes usar «↗ Admira.Studio Importer».";
              return;
            }
            stImp.textContent = "Descargando y publicando en Admira.Studio (" + (st || "en curso") + ")…";
            timerImpSondeo = setTimeout(sondear, 3000);
          } catch {
            if (!vivo || gen !== impGen) return;
            timerImpSondeo = setTimeout(sondear, 3500);
          }
        };
        timerImpSondeo = setTimeout(sondear, 2500);
      }
    } catch {
      if (!vivo || gen !== impGen) return;
      btnImp.disabled = false;
      btnImp.textContent = "⬇ Reintentar importar";
      stImp.className = "mus-imp-st err";
      stImp.textContent = "Sin respuesta del servidor. Puedes abrir directamente «↗ Admira.Studio Importer».";
    }
  }

  async function buscarYMostrarVideo() {
    if (!vivo || !ultimoResultado || !ultimoResultado.ok) return;
    const query = construirQueryYoutube(ultimoResultado);
    if (!query) return;

    // Si ya tenemos resultados para esta misma canción y está visible, alternar oculto/visible
    if (!boxVideo.hidden && videoQueryActual === query && videosActuales.length) {
      boxVideo.hidden = true;
      btnVerVideo.classList.remove("activo");
      return;
    }

    boxVideo.hidden = false;
    btnVerVideo.classList.add("activo");
    btnVerVideo.disabled = true;
    boxVideo.innerHTML = '<div class="mus-aviso">🎬 Buscando en YouTube: «' + query.replace(/</g, "&lt;") + '»…</div>';

    try {
      const r = await fetch("/api/musicologo/youtube?q=" + encodeURIComponent(query) + "&limit=5", {
        credentials: "same-origin",
        cache: "no-store",
        signal: AbortSignal.timeout(14000),
      });
      const d = await r.json().catch(() => ({}));
      if (!vivo || !ultimoResultado || construirQueryYoutube(ultimoResultado) !== query) return; // ya no es esa canción
      if (!r.ok || !d || !d.ok) {
        boxVideo.replaceChildren();
        const av = document.createElement("div");
        av.className = "mus-aviso";
        av.textContent = r.status === 401
          ? "Inicia sesión en admira.live para buscar el vídeo en YouTube desde aquí."
          : ("No se pudo buscar el vídeo en YouTube ahora (" + ((d && d.error) || ("HTTP " + r.status)) + ").");
        boxVideo.append(av);
        return;
      }
      videosActuales = normalizarVideosYoutube(d.videos || []);
      videoIdx = 0;
      videoQueryActual = query;
      pintarVideoActual();
    } catch {
      if (!vivo || !ultimoResultado || construirQueryYoutube(ultimoResultado) !== query) return;
      boxVideo.replaceChildren();
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = "No se pudo conectar con la búsqueda de YouTube. Reinténtalo en unos segundos.";
      boxVideo.append(av);
    } finally {
      if (vivo) btnVerVideo.disabled = !(ultimoResultado && ultimoResultado.ok);
    }
  }

  const idFuente = (f) => (f ? f.tipo + ":" + (f.equipo || "") : "");

  /** Cuñao solo cuenta datos de la canción si está viva (sonando y confirmada). */
  function iniciarBusqueda() {
    if (busqueda.desde) return;
    busqueda = { desde: Date.now(), tardo: 0 };
    notificarEstadoFuente();
  }

  function marcarViva(viva) {
    const v = viva ? "1" : "0";
    if (panel.dataset.cancionViva !== v) panel.dataset.cancionViva = v;
  }

  function confirmarSonando() {
    confirmadaEn = Date.now();
    if (busqueda.desde) busqueda = { desde: 0, tardo: (Date.now() - busqueda.desde) / 1000 };
    fallosSeguidos = 0;
    ticsAusente = 0;
    marcarViva(true);
  }

  /** La canción en pantalla ya no suena: se quita con su vídeo y su letra. Queda en el Historial. */
  function retirarCancion(texto) {
    if (!ultimoResultado || !ultimoResultado.ok || resultadoHistorico) return;
    ultimoResultado = null;
    ultimaClave = "";
    fallosSeguidos = 0;
    ticsAusente = 0;
    marcarViva(false);
    busqueda.tardo = 0; // si ya se estaba buscando la siguiente, el cronómetro sigue
    btnAnunciar.disabled = true;
    btnVerVideo.disabled = true;
    limpiarVideo();
    limpiarLetra();
    if (selHist) selHist.value = "";
    boxRes.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = texto || tx("Esa canción ya no suena. Escuchando para identificar la siguiente…", "That song is no longer playing. Listening for the next one…");
    boxRes.append(av);
    if (bridge && typeof bridge.setGlobo === "function") bridge.setGlobo(av.textContent); // el globo tampoco sigue anunciándola
    notificarEstadoFuente();
  }

  function falloDeEscucha(motivo) {
    if (!ultimoResultado || !ultimoResultado.ok) return;
    // Reconocida por huella hace poco: un tramo sin voz no la pone en duda (ni gasta otra huella).
    if (ultimoResultado.metodo === "escucha-huella" && Date.now() - huellaEn < MS_VALE_HUELLA && /^(sin-letra|sin-consulta|provisional|red|error)/.test(String(motivo || ""))) return;
    const v = vigenciaTrasFallo(motivo, fallosSeguidos);
    fallosSeguidos = v.fallos;
    if (v.retirar) retirarCancion();
    else { marcarViva(false); iniciarBusqueda(); } // en duda (¿puente instrumental?): Cuñao ya no cuenta su dato y se ve que está buscando
  }

  /** Cada segundo: si la fuente se para, cambia o se queda en silencio, la canción se retira sin esperar a otra escucha. */
  function vigilarVigencia() {
    if (!vivo || !ultimoResultado || !ultimoResultado.ok || resultadoHistorico || (dj && dj.activo())) { ticsAusente = 0; return; }
    const f = fuenteActual();
    const deOido = String(ultimoResultado.metodo || "").startsWith("escucha");
    const muda = deOido && !!f && f.running && !!f.wave && nivelRmsDesdeWave(f.wave) < 0.004;
    ticsAusente = !f || idFuente(f) !== fuenteResultado || muda ? ticsAusente + 1 : 0;
    if (ticsAusente >= TICS_AUSENTE) { retirarCancion(); return; }
    if (deOido && !continuo && Date.now() - confirmadaEn > MS_VIGENCIA_SIN_CONTINUA) marcarViva(false);
  }

  function pintarResultado(res, anunciarSiAuto, { historial = false } = {}) {
    resultadoHistorico = historial;
    const conBusqueda = !!busqueda.desde;
    if (res && res.ok && !historial) { fuenteResultado = idFuente(fuenteActual()); confirmarSonando(); } else marcarViva(false);
    const claveAnterior = ultimoResultado && ultimoResultado.ok ? ultimoResultado.clave : "";
    if (!historial && !(res && res.ok)) busqueda = { desde: 0, tardo: 0 };
    else if (!historial && !conBusqueda && claveAnterior !== res.clave) busqueda.tardo = 0;
    ultimoResultado = res;
    boxRes.replaceChildren();
    if (!res || !res.ok) {
      btnAnunciar.disabled = true;
      btnVerVideo.disabled = true;
      limpiarVideo();
      setBadge(res && res.motivo === "silencio" ? "Silencio" : "Parado", "aviso");
      const av = document.createElement("div");
      av.className = "mus-aviso";
      av.textContent = (res && res.mensaje) || "Winamp no está sonando ahora mismo.";
      boxRes.append(av);
      const st = bridge ? bridge.getWinampState() : null;
      if (st && !st.open && bridge && typeof bridge.openWinamp === "function") {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn";
        b.style.marginTop = "5px";
        b.textContent = "▶ Abrir Winamp";
        b.onclick = () => bridge.openWinamp();
        boxRes.append(b);
      }
      if (bridge && typeof bridge.setGlobo === "function" && res && res.mensaje) {
        bridge.setGlobo(res.mensaje);
      }
      return;
    }

    btnAnunciar.disabled = false;
    btnVerVideo.disabled = false;
    // 24-12-2026 (Carlos): al detectar una canción nueva se abre solo el vídeo de YouTube relacionado debajo.
    // El botón «Ver vídeo» sigue funcionando igual (abre/oculta).
    if (claveAnterior !== res.clave || boxVideo.hidden) {
      videoQueryActual = "";
      void buscarYMostrarVideo();
    }

    setBadge("Identificada", "ok");
    const t = document.createElement("div");
    t.className = "mus-titulo";
    t.textContent = "♪ " + res.titulo;
    const a = document.createElement("div");
    a.className = "mus-artista";
    a.textContent = res.artista + (res.album ? " · " + res.album : "");
    const m = document.createElement("div");
    m.className = "mus-meta";
    const tiempo = res.duracion > 0
      ? formatearTiempo(res.transcurrido) + " / " + formatearTiempo(res.duracion)
      : formatearTiempo(res.transcurrido);
    const dbTxt = typeof res.nivelDb === "number" ? " · Señal " + res.nivelDb + " dB" : "";
    m.textContent = (res.apunte || res.fuente) + " · " + tiempo + dbTxt;
    boxRes.append(t, a, m);
    if (res.letra) {
      const l = document.createElement("div");
      l.className = "mus-meta";
      l.style.fontStyle = "italic";
      l.textContent = textosEscucha(bridge ? bridge.getLang() : "es").letra + ": «" + String(res.letra).slice(0, 110) + "»";
      boxRes.append(l);
    }

    const lang = bridge ? bridge.getLang() : "es";
    const frase = fraseAnuncio(res, lang);
    if (bridge && typeof bridge.setGlobo === "function" && frase) {
      bridge.setGlobo(frase + (res.apunte ? " (" + res.apunte + ")" : ""));
    }
    historialSesion = actualizarHistorial(historialSesion, res);
    if (historialSesion.length && historialSesion[0].clave === res.clave) historialSesion[0].res = { ...res };
    pintarHistorial();
    void mostrarLetra(res);

    if (anunciarSiAuto && chkVozAuto.checked && frase) {
      hablarMasculino(frase, lang);
    }
  }

  function bucleVisual() {
    if (!vivo) return;
    const f = fuenteActual();
    senalVista = f;
    actualizarIndicadorFuente(f);
    const sig = f && f.freq && f.wave ? f : (modoFuente === "auto" && bridge ? bridge.getAudioSignal() : null);
    if (sig && sig.running && sig.freq && sig.wave) {
      const bandas = bandasEspectro(sig.freq, { n: 12, sampleRate: (sig.tap && sig.tap.ctx && sig.tap.ctx.sampleRate) || 44100 });
      for (let i = 0; i < barras.length; i++) {
        const h = Math.max(3, Math.round(bandas[i] * 28));
        barras[i].style.height = h + "px";
      }
    } else {
      for (let i = 0; i < barras.length; i++) barras[i].style.height = "3px";
    }
    if (fxNube && cara && cara.classList.contains("mus-nube-escuchando")) {
      const ahora = performance.now();
      const legible = sig && sig.running && sig.freq && sig.wave;
      const obj = legible
        ? bandasEspectro(sig.freq, { n: nivelesNube.length, sampleRate: (sig.tap && sig.tap.ctx && sig.tap.ctx.sampleRate) || 44100 })
        : new Array(nivelesNube.length).fill(0);
      nivelesNube = caidaBarras(nivelesNube, obj, nubeAntes ? Math.min(0.25, (ahora - nubeAntes) / 1000) : 0);
      nubeAntes = ahora;
      fxNube.querySelectorAll(".eqb").forEach((b, i) => { b.style.transform = "scaleY(" + Math.max(0.06, nivelesNube[i] || 0).toFixed(3) + ")"; });
    }
    rafId = requestAnimationFrame(bucleVisual);
  }
  rafId = requestAnimationFrame(bucleVisual);

  async function consultarIcySiAplica(est) {
    const src = est && est.track && est.track.src ? String(est.track.src) : "";
    if (!/^https:\/\//i.test(src)) return null;
    if (/\.(mp3|wav|ogg|m4a|flac|aac)(\?|$)/i.test(src)) return null;
    try {
      const r = await fetch("/api/musicologo/identificar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ streamUrl: src }),
        signal: AbortSignal.timeout(4000),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }

  function claveRapidaDe(est) {
    return est && est.track ? String(est.track.stockId || est.track.src || est.track.title || est.cur) : String(est ? est.cur : "");
  }

  // ---- #8381 · escucha real: fragmento de la salida activa (Winamp, XpaceOS, equipo o micro) → /api/musicologo/escuchar ----
  async function grabarFragmento(ms, tapOverride) {
    const tap = tapOverride || (bridge && typeof bridge.getAudioTap === "function" ? bridge.getAudioTap() : null);
    if (!tap || !tap.ctx || !tap.node) return null;
    if (tap.ctx.state === "suspended" && typeof tap.ctx.resume === "function") {
      try { await tap.ctx.resume(); } catch { /* noop */ }
    }
    if (tap.ctx.state !== "running" || typeof tap.ctx.createScriptProcessor !== "function") return null;
    const { ctx, node } = tap;
    const sp = ctx.createScriptProcessor(4096, 2, 1);
    const mudo = ctx.createGain();
    mudo.gain.value = 0;
    const trozos = [];
    let total = 0;
    const max = Math.ceil(ctx.sampleRate * ms / 1000);
    return new Promise((resolve) => {
      let hecho = false;
      let tope = 0;
      const fin = () => {
        if (hecho) return;
        hecho = true;
        clearTimeout(tope);
        sp.onaudioprocess = null;
        try { node.disconnect(sp); } catch { /* noop */ }
        try { sp.disconnect(); mudo.disconnect(); } catch { /* noop */ }
        const todo = new Float32Array(total);
        let o = 0;
        for (const c of trozos) { todo.set(c, o); o += c.length; }
        resolve({ muestras: todo, sampleRate: ctx.sampleRate });
      };
      sp.onaudioprocess = (e) => {
        if (!vivo) { fin(); return; }
        const ib = e.inputBuffer, n = ib.length, ch = ib.numberOfChannels || 1;
        const m = new Float32Array(n);
        for (let c = 0; c < ch; c++) { const d = ib.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / ch; }
        trozos.push(m);
        total += n;
        if (total >= max) fin();
      };
      node.connect(sp);
      sp.connect(mudo);
      mudo.connect(ctx.destination);
      tope = setTimeout(fin, ms + 2500);
    });
  }

  function pintarEscuchando(texto, mix) {
    setBadge(textosEscucha(bridge ? bridge.getLang() : "es").escuchando, "escuchando");
    boxRes.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = texto;
    boxRes.append(av);
    if (mix) {
      const m = document.createElement("div");
      m.className = "mus-meta";
      m.textContent = textosEscucha(bridge ? bridge.getLang() : "es").enMix(mix);
      boxRes.append(m);
    }
  }

  /** Graba, envía y devuelve el resultado del servidor (o {ok:false, ...}). */
  async function escucharReal(est, mix, fuenteExterna = null) {
    const lang = bridge ? bridge.getLang() : "es";
    const tap = fuenteExterna ? fuenteExterna.tap : null;
    const enPantalla = !!fuenteExterna && !!ultimoResultado && ultimoResultado.ok && !resultadoHistorico;
    // Admira Media Player: se conoce la pieza y el minuto; los capítulos de su vídeo dicen qué canciones comprobar primero.
    const pideCaps = fuenteExterna && fuenteExterna.src
      ? capitulosDeRecopilatorio({ track: { src: fuenteExterna.src }, elapsed: fuenteExterna.posicion })
      : null;
    const g = await grabarFragmento(enPantalla ? MS_ESCUCHA_CONFIRMAR : MS_ESCUCHA, tap);
    return consultarMuestras(g, { est, mix, fuenteExterna, pideCaps, lang });
  }

  /** Comprueba en el navegador las letras que el servidor no pudo consultar; mismo criterio que el servidor. */
  async function verificarAqui(d) {
    const pedir = async (params) => {
      try {
        const r = await fetch("https://lrclib.net/api/search?" + new URLSearchParams(params), { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(5000) });
        const l = r.ok ? await r.json() : [];
        return Array.isArray(l) ? l.filter((x) => x && x.plainLyrics) : [];
      } catch { return []; }
    };
    const con = await Promise.all(d.porVerificar.slice(0, 8).map(async (c, i) => {
      const l = await pedir({ track_name: c.titulo, artist_name: c.artista || "" });
      if (l.length) return [{ titulo: c.titulo, artista: c.artista, letras: l.slice(0, 3).map((x) => x.plainLyrics) }];
      return i < 3 ? (await pedir({ track_name: c.titulo })).slice(0, 12).map((x) => ({ titulo: x.trackName, artista: x.artistName, letras: [x.plainLyrics], homonima: true })) : [];
    }));
    const directas = con.flat().filter((c) => !c.homonima);
    const directa = elegirCandidato(d.oido, directas);
    const e = directa || elegirCandidato(d.oido, con.flat());
    if (!e) return null;
    return { ok: true, fuente: "letra", titulo: e.titulo, artista: e.artista, letra: d.letra, palabras: palabrasDistintas(d.oido), provisional: !directa || !aciertoSeguro(d.oido, e.titulo, d.primeras || []) };
  }

  function resultadoHuella(h, { est = null, mix = "", fuenteExterna = null, lang }) {
    const TE = textosEscucha(lang);
    const origen = fuenteExterna ? etiquetaFuenteActiva(fuenteExterna, lang) : (mix ? TE.enMix(mix) : "");
    return {
      ok: true,
      metodo: "escucha-huella",
      titulo: h.titulo,
      artista: h.artista,
      album: "",
      fuente: TE.fuenteHuella,
      apunte: TE.fuenteHuella + (origen ? " · " + origen : ""),
      duracion: est ? Number(est.duration || 0) : 0,
      transcurrido: est ? Number(est.elapsed || 0) : 0,
      letra: "",
      provisional: false,
      palabras: 0,
      clave: claveCancion(h.titulo, h.artista),
    };
  }

  /** Envía lo grabado al servidor y devuelve su respuesta ya normalizada. */
  async function consultarMuestras(g, { est, mix, fuenteExterna, pideCaps, lang, buscando = false, antes = "" }) {
    const TE = textosEscucha(lang);
    const TFL = textosFuentes(lang);
    if (!vivo) return { ok: false, motivo: "cerrado" };
    if (!g || g.muestras.length < g.sampleRate * 5.5) {
      return { ok: false, motivo: "sin-captura", mensaje: fuenteExterna ? TFL.sinCapturaFuente(fuenteExterna) : TE.sinCaptura };
    }
    if (rmsMuestras(g.muestras) < 0.004) return { ok: false, motivo: "silencio", escuchando: true, mensaje: TE.reintento };
    if (!buscando) {
      // Huella propia: si ya la reconoce aquí, no hace falta enviar nada.
      await prepararHuella();
      const h = reconocerHuella(g, 12);
      const deAntes = !!h && !!ultimoResultado && ultimoResultado.ok && ultimoResultado.clave === claveCancion(h.titulo, h.artista);
      if (huellaSegura(h) || (deAntes && huellaProbable(h))) return resultadoHuella(h, { est, mix, fuenteExterna, lang });
    }
    const wav = codificarWav(submuestrear(g.muestras, g.sampleRate, SR_ESCUCHA), SR_ESCUCHA);
    let estDespues = null;
    if (!fuenteExterna) {
      estDespues = bridge.getWinampState();
      if (!estDespues || estDespues.state !== "play" || estDespues.cur !== est.cur) return { ok: false, motivo: "cambio", escuchando: true, mensaje: TE.reintento };
    }
    // Canción en pantalla: el servidor comprueba primero si sigue sonando esa (sin gastar en buscar candidatos).
    const actual = ultimoResultado && ultimoResultado.ok && !resultadoHistorico
      ? { "x-musicologo-actual": encodeURIComponent(JSON.stringify({ titulo: ultimoResultado.titulo, artista: ultimoResultado.artista || "" })) }
      : {};
    let cercanas = {};
    if (pideCaps) {
      const ahora = fuenteActual();
      const caps = await pideCaps;
      const lista = caps && ahora && ahora.src === fuenteExterna.src
        ? cancionesCercanas(caps.capitulos, [ahora.posicion, fuenteExterna.posicion]) : [];
      if (lista.length) cercanas = { "x-musicologo-cercanas": encodeURIComponent(JSON.stringify(lista)) };
    }
    const contextoHeader = fuenteExterna
      ? String(fuenteExterna.titulo || fuenteExterna.etiqueta || "")
      : String(mix || "");
    try {
      const r = await fetch("/api/musicologo/escuchar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "audio/wav", "x-musicologo-contexto": encodeURIComponent(contextoHeader), ...actual, ...cercanas, ...(antes ? { "x-musicologo-oido": encodeURIComponent(antes) } : {}) },
        body: wav,
        signal: AbortSignal.timeout(45000),
      });
      if (r.status === 401) return { ok: false, motivo: "sesion", mensaje: TE.sesion };
      let d = await r.json().catch(() => null);
      if (!d) return { ok: false, motivo: "error", escuchando: true, mensaje: TE.reintento };
      if (!d.ok && Array.isArray(d.porVerificar) && d.oido) d = (await verificarAqui(d)) || d;
      if (!d.ok) return { ...d, mensaje: d.motivo === "sin-proveedor" ? TE.sinCaptura : TE.reintento };
      // Con una frase suelta no se cambia de canción: queda en duda hasta oír más letra.
      const mismaCancion = !!ultimoResultado && ultimoResultado.ok && ultimoResultado.clave === claveCancion(d.titulo, d.artista);
      if (d.provisional && !buscando && !mismaCancion) return { ok: false, motivo: "provisional", escuchando: true, mensaje: TE.reintento };
      const etqOrigen = fuenteExterna ? etiquetaFuenteActiva(fuenteExterna, lang) : "";
      const sufijo = fuenteExterna
        ? (etqOrigen ? " · " + etqOrigen : "")
        : (mix ? " · " + TE.enMix(mix) : "");
      return {
        ok: true,
        metodo: "escucha-" + d.fuente,
        titulo: String(d.titulo || "").trim(),
        artista: String(d.artista || "").trim(),
        album: "",
        fuente: d.fuente === "huella" ? TE.fuenteHuella : TE.fuenteLetra,
        apunte: (d.fuente === "huella" ? TE.fuenteHuella : TE.fuenteLetra) + sufijo,
        duracion: estDespues ? Number(estDespues.duration || 0) : 0,
        transcurrido: estDespues ? Number(estDespues.elapsed || 0) : 0,
        letra: d.letra || "",
        provisional: !!d.provisional,
        palabras: Number(d.palabras) || 0,
        clave: claveCancion(d.titulo, d.artista),
      };
    } catch {
      return { ok: false, motivo: "red", escuchando: true, mensaje: TE.reintento };
    }
  }

  /** Grabación continua de la fuente: guarda solo los últimos segundos. */
  async function abrirGrabador(tap) {
    if (!tap || !tap.ctx || !tap.node || typeof tap.ctx.createScriptProcessor !== "function") return null;
    const { ctx, node } = tap;
    if (ctx.state === "suspended" && typeof ctx.resume === "function") { try { await ctx.resume(); } catch { /* noop */ } }
    if (ctx.state !== "running") return null;
    const sp = ctx.createScriptProcessor(4096, 2, 1);
    const mudo = ctx.createGain();
    mudo.gain.value = 0;
    const max = Math.ceil(ctx.sampleRate * SEG_VENTANA_BUSQUEDA);
    let trozos = [], guardadas = 0, total = 0;
    sp.onaudioprocess = (e) => {
      const ib = e.inputBuffer, n = ib.length, ch = ib.numberOfChannels || 1;
      const m = new Float32Array(n);
      for (let c = 0; c < ch; c++) { const d = ib.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / ch; }
      trozos.push(m);
      guardadas += n;
      total += n;
      while (trozos.length > 1 && guardadas - trozos[0].length >= max) guardadas -= trozos.shift().length;
    };
    node.connect(sp);
    sp.connect(mudo);
    mudo.connect(ctx.destination);
    return {
      segundos: () => total / ctx.sampleRate,
      ultimas: () => {
        const todo = new Float32Array(guardadas);
        let o = 0;
        for (const c of trozos) { todo.set(c, o); o += c.length; }
        return { muestras: todo, sampleRate: ctx.sampleRate };
      },
      cerrar: () => {
        sp.onaudioprocess = null;
        try { node.disconnect(sp); } catch { /* noop */ }
        try { sp.disconnect(); mudo.disconnect(); } catch { /* noop */ }
        trozos = [];
      },
    };
  }

  /** Sin canción en pantalla: graba sin parar y consulta con tramos solapados; vale la primera respuesta verificada. */
  async function buscarCancion(fuente) {
    const lang = bridge ? bridge.getLang() : "es";
    const TE = textosEscucha(lang);
    const id = idFuente(fuente);
    const sinCaptura = { ok: false, motivo: "sin-captura", mensaje: textosFuentes(lang).sinCapturaFuente(fuente) };
    const rec = await abrirGrabador(fuente.tap);
    if (!rec) return sinCaptura;
    iniciarBusqueda();
    void prepararHuella();
    const sigueHuella = seguidorHuella();
    let segHuella = 2;
    const provisionales = new Map(); // clave → palabras distintas oídas
    const oidos = []; // letra ya oída en esta búsqueda: ayuda a los modelos en las consultas siguientes
    let hechas = 0, enVuelo = 0, final = null, ultimoFallo = null, segAntes = -1, cuandoAvanzo = Date.now();
    const inicio = Date.now();
    try {
      while (!final) {
        await new Promise((ok) => setTimeout(ok, 200));
        if (final) break;
        if (!vivo) return { ok: false, motivo: "cerrado" };
        const ahora = fuenteActual();
        if (reEscucharPendiente || !ahora || idFuente(ahora) !== id || (dj && dj.activo())) return { ok: false, motivo: "cambio" };
        const seg = rec.segundos();
        if (seg > segAntes) { segAntes = seg; cuandoAvanzo = Date.now(); }
        else if (Date.now() - cuandoAvanzo > 5000) return sinCaptura;
        // Huella propia: cada segundo desde los 3 s, en este equipo.
        if (seg - segHuella >= 1) {
          segHuella = seg;
          const h = reconocerHuella(rec.ultimas(), 8);
          const segura = h ? sigueHuella(h, seg - h.dura) : null;
          if (segura) { final = resultadoHuella(segura, { fuenteExterna: ahora, lang }); break; }
        }
        const agotada = Date.now() - inicio >= (continuo ? MS_MAX_BUSQUEDA : 25000);
        if (agotada) {
          if (!enVuelo) return ultimoFallo || { ok: false, motivo: "sin-letra", escuchando: true, mensaje: TE.reintento };
          continue;
        }
        if (seg < siguienteConsulta(hechas) || enVuelo >= MAX_CONSULTAS_A_LA_VEZ) continue;
        const g = rec.ultimas();
        if (rmsMuestras(g.muestras.subarray(Math.max(0, g.muestras.length - g.sampleRate * 4))) < 0.004) {
          if (!enVuelo) return { ok: false, motivo: "silencio", escuchando: true, mensaje: TE.reintento };
          continue;
        }
        hechas++;
        enVuelo++;
        const pideCaps = ahora.src ? capitulosDeRecopilatorio({ track: { src: ahora.src }, elapsed: ahora.posicion }) : null;
        void consultarMuestras(g, { est: null, mix: "", fuenteExterna: ahora, pideCaps, lang, buscando: true, antes: oidos.slice(-3).join(" / ").slice(-400) }).then((r) => {
          enVuelo--;
          if (final) return;
          if (r.letra && r.motivo !== "sin-letra") oidos.push(r.letra);
          if (!r.ok) falloDeEscucha(r.motivo);
          const misma = !!ultimoResultado && ultimoResultado.ok && !resultadoHistorico && ultimoResultado.clave === r.clave;
          if (r.ok && r.provisional && !misma) {
            // La confirma otra escucha que diga lo mismo con más letra oída.
            const antes = provisionales.get(r.clave) || 0;
            if (antes && r.palabras > antes) { final = r; return; }
            provisionales.set(r.clave, Math.max(antes, r.palabras));
            ultimoFallo = { ok: false, motivo: "provisional", escuchando: true, mensaje: TE.reintento };
            return;
          }
          if (r.ok || r.motivo === "sesion" || r.motivo === "sin-proveedor") final = r;
          else ultimoFallo = r;
        }, () => { enVuelo--; });
      }
      return final;
    } finally {
      rec.cerrar();
      if (!final) final = { ok: false }; // las respuestas que lleguen tarde ya no cuentan
    }
  }

  /**
   * Con una canción reconocida por huella: cada segundo se mira si sigue la misma o ya suena otra. Todo en este equipo.
   * Devuelve la canción nueva, null si se ha perdido (se busca otra vez) o {motivo} si hay que parar.
   */
  async function vigilarPorHuella(fuente) {
    const lang = bridge ? bridge.getLang() : "es";
    const id = idFuente(fuente), clave = ultimoResultado.clave;
    const rec = await abrirGrabador(fuente.tap);
    if (!rec) return null;
    const sigue = seguidorHuella();
    let ultimaVez = Date.now(), segAntes = 2, segVisto = 0, avanzo = Date.now();
    try {
      for (;;) {
        await new Promise((ok) => setTimeout(ok, 200));
        const ahora = fuenteActual();
        if (!vivo || !continuo || reEscucharPendiente || !ahora || idFuente(ahora) !== id || resultadoHistorico || (dj && dj.activo())
          || !ultimoResultado || !ultimoResultado.ok || ultimoResultado.clave !== clave) return { motivo: "cambio" };
        const seg = rec.segundos();
        if (seg > segVisto) { segVisto = seg; avanzo = Date.now(); } else if (Date.now() - avanzo > 5000) return null;
        if (seg - segAntes < 1) continue;
        segAntes = seg;
        const h = reconocerHuella(rec.ultimas(), 6);
        if (h && huellaProbable(h) && claveCancion(h.titulo, h.artista) === clave) {
          ultimaVez = Math.max(ultimaVez, Date.now() - Math.max(0, h.dura - h.hasta) * 1000);
          huellaEn = Date.now();
          if (h.dura - h.hasta < 3) confirmarSonando();
          continue;
        }
        const otra = h ? sigue(h, seg - h.dura) : null;
        if (otra) {
          busqueda.desde = ultimaVez; // el cronómetro cuenta desde que dejó de sonar la anterior
          return resultadoHuella(otra, { fuenteExterna: ahora, lang });
        }
        const perdida = Date.now() - ultimaVez;
        if (perdida > 4000 && !busqueda.desde) { marcarViva(false); iniciarBusqueda(); busqueda.desde = ultimaVez; }
        if (perdida > 7000) { huellaEn = 0; return null; }
      }
    } finally { rec.cerrar(); }
  }

  async function escucharFuenteExterna(fuente, desdeContinuo) {
    if (desdeContinuo && huellaLista() && ultimoResultado && ultimoResultado.ok && !resultadoHistorico && ultimoResultado.metodo === "escucha-huella" && panel.dataset.cancionViva === "1") {
      escuchandoAhora = true;
      let nueva = null;
      try { nueva = await vigilarPorHuella(fuente); } finally { escuchandoAhora = false; }
      if (!vivo) return;
      if (nueva && nueva.ok) {
        huellaEn = Date.now();
        ultimaClave = nueva.clave;
        pintarResultado(nueva, true);
        mostrarAnimo("exito");
      }
      proximaEscucha = 0;
      if (reEscucharPendiente) {
        reEscucharPendiente = false;
        setTimeout(() => { if (vivo && !escuchandoAhora) void escucharAhora(false); }, 40);
      }
      return;
    }
    const lang = bridge ? bridge.getLang() : langPanel;
    const TE = textosEscucha(lang);
    const TFL = textosFuentes(lang);
    const TV = textosCunaoVacio(lang);
    escuchandoAhora = true;
    notificarEstadoFuente();
    activarNubeEscuchando();
    ultimaFuenteId = fuente.id + ":" + (fuente.equipo || "");
    actualizarIndicadorFuente(fuente);
    try {
      btnEscuchar.disabled = true;
      if (!desdeContinuo || !ultimoResultado || !ultimoResultado.ok) {
        pintarEscuchando(TFL.escuchandoFuente(fuente), "");
      } else {
        setBadge(TE.escuchando, "escuchando");
      }
      if ((fuente.tipo === "equipo" || fuente.tipo === "microfono") && grafoExterno) {
        const sen = await esperarSenalReal(() => (grafoExterno ? grafoExterno.leer() : null), {
          maxMs: desdeContinuo ? 1200 : 2200,
          intervalMs: 120,
          seguir: () => vivo && modoFuente === fuente.tipo && !!grafoExterno,
        });
        if (!vivo || modoFuente !== fuente.tipo) return;
        if (sen.analizable && !sen.haySenal) {
          if (!ultimoResultado || !ultimoResultado.ok) pintarEscuchando(TV.esperandoSenal(etiquetaFuenteActiva(fuente, lang)), "");
          setBadge(TE.escuchando, "escuchando");
          proximaEscucha = Date.now() + 2500;
          return;
        }
      }
      // En duda se busca a la vez si sigue la misma o ya suena otra (el servidor comprueba primero la que está en pantalla).
      const conCancion = !!ultimoResultado && ultimoResultado.ok && !resultadoHistorico && panel.dataset.cancionViva === "1";
      const oido = conCancion ? await escucharReal(null, "", fuente) : await buscarCancion(fuente);
      if (!vivo) return;
      if (oido.motivo === "cambio") { proximaEscucha = 0; return; } // otra fuente, parada o DJ: no hay nada que contar
      if (oido.ok && oido.titulo) {
        reintentosManual = 0;
        if (oido.metodo === "escucha-huella") huellaEn = Date.now();
        const cambio = oido.clave !== ultimaClave;
        ultimaClave = oido.clave;
        if (ultimoResultado && ultimoResultado.ok && ultimoResultado.clave === oido.clave && !resultadoHistorico && boxRes.querySelector(".mus-titulo")) {
          confirmarSonando();
          setBadge(tx("Identificada", "Identified"), "ok");
        } else pintarResultado(oido, cambio);
        if (cambio || !desdeContinuo) animoPendiente = "exito";
        proximaEscucha = oido.metodo === "escucha-huella" ? 0 : Date.now() + MS_CONFIRMAR_EXTERNA;
      } else {
        if (conCancion) falloDeEscucha(oido.motivo); // en una búsqueda ya se contó cada consulta
        else if (oido.motivo === "silencio") falloDeEscucha("silencio");
        if (oido.motivo !== "silencio" && (!ultimoResultado || !ultimoResultado.ok || oido.motivo === "sesion" || oido.motivo === "sin-captura")) {
          animoPendiente = "decepcion";
        }
        proximaEscucha = Date.now() + (oido.motivo === "sesion" || oido.motivo === "sin-captura" ? 30000 : (oido.motivo === "silencio" ? 2500 : 0));
        if (oido.motivo === "sesion" || oido.motivo === "sin-captura") {
          pintarEscuchando(oido.mensaje, "");
          setBadge(tx("Sin escucha", "No listening"), "aviso");
        } else if (oido.motivo === "silencio") {
          busqueda = { desde: 0, tardo: 0 }; // sin sonido no hay nada que cronometrar
          if (!ultimoResultado || !ultimoResultado.ok) pintarEscuchando(TV.esperandoSenal(etiquetaFuenteActiva(fuente, lang)), "");
          setBadge(TE.escuchando, "escuchando");
        } else {
          if (!ultimoResultado || !ultimoResultado.ok) pintarEscuchando(TE.reintento, "");
          setBadge(TE.escuchando, "escuchando");
        }
      }
    } finally {
      escuchandoAhora = false;
      btnEscuchar.disabled = false;
      desactivarNubeEscuchando();
      if (animoPendiente && vivo) mostrarAnimo(animoPendiente);
      animoPendiente = "";
      notificarEstadoFuente();
      if (reEscucharPendiente && vivo) {
        reEscucharPendiente = false;
        setTimeout(() => { if (vivo && !escuchandoAhora) void escucharAhora(false); }, 40);
      }
    }
  }

  async function escucharAhora(desdeContinuo = false) {
    if (!vivo || escuchandoAhora || !bridge) return;
    const lang = bridge.getLang();
    const fuente = fuenteActual();
    actualizarIndicadorFuente(fuente);
    if (fuente && fuente.tipo !== "winamp") {
      await escucharFuenteExterna(fuente, desdeContinuo);
      return;
    }
    if (!fuente && modoFuente === "mediaplayer") {
      // Fijado a Admira Media Player y parado: no se identifica lo que suene en Winamp.
      ultimaClave = "";
      setBadge(tx("Parado", "Stopped"), "aviso");
      return;
    }
    const est0 = bridge.getWinampState();
    if (!est0 || !est0.open || est0.state !== "play") {
      ultimaClave = "";
      if (!desdeContinuo) pintarResultado(identificarPistaWinamp(est0, null, { idioma: lang }), false);
      else setBadge(tx("Parado", "Stopped"), "aviso");
      return;
    }
    ultimaFuenteId = "winamp";

    // Índice guardado: si el segundo actual de Winamp ya está dentro de una canción indexada de este contenido,
    // se muestra al instante sin capturar audio ni llamar a /escuchar (Whisper/LLM).
    const contIdx = contenidoDe(est0);
    const recopIdx = esRecopilatorio(est0.track, est0.duration);
    if (contIdx) {
      pedirIndice(contIdx, recopIdx);
      // 24-12-2026 (Carlos): en un recopilatorio el índice guardado sale de los capítulos de YouTube, que pueden ir
      // desfasados respecto al MP3 («se veía Madonna y sonaba Fight The Power»). Solo se usa sin re-analizar si el desfase
      // ya está calibrado por el audio real, no hay salto manual, no es zona de frontera (±45 s) y el capítulo ajustado
      // coincide con la canción ya confirmada y con la entrada del índice. Si no, pasa por la sincronización con audio real.
      let yaIdx = null;
      if (recopIdx) {
        const idxR = indiceLocal(contIdx.idContenido);
        const capsIdx = idxR && Array.isArray(idxR.canciones) ? idxR.canciones.filter((c) => c && c.fuente === "capitulos").map((c) => ({ inicio: Number(c.inicioSeg), titulo: c.titulo, artista: c.artista || "" })) : [];
        if (capsIdx.length >= 2) {
          const syncR = estadoSync(idStockDe(est0.track && est0.track.stockId, est0.track && est0.track.src) || contIdx.idContenido);
          const posR = Number(est0.elapsed || 0);
          registrarPosicion(syncR, posR, Date.now(), true);
          const decR = decidirAntesDeEscuchar(syncR, capsIdx, posR);
          if (!decR.verificar && decR.teorico) {
            const cand = cancionIndexadaEn(contIdx.idContenido, decR.ajustado);
            if (cand && cand.titulo && palabrasLetra(cand.titulo).join(" ") === palabrasLetra(decR.teorico.titulo).join(" ")) {
              yaIdx = cand;
              syncR.indiceSeguro = resultadoZonaSegura(syncR, decR);
            }
          }
        }
      } else if (indiceLocal(contIdx.idContenido) && indiceLocal(contIdx.idContenido).canciones.length > 1) {
        yaIdx = cancionIndexadaEn(contIdx.idContenido, Number(est0.elapsed || 0));
      }
      if (yaIdx && yaIdx.titulo) {
        const rIdx = resultadoDeIndice(yaIdx, est0, contIdx);
        if (recopIdx) {
          const syncR = estadoSync(idStockDe(est0.track && est0.track.stockId, est0.track && est0.track.src) || contIdx.idContenido);
          const sinc = syncR.indiceSeguro;
          if (sinc && sinc.desfaseCompensado) {
            const dd = Math.round(Number(sinc.desfaseSeg) || 0);
            rIdx.apunte += " · " + tx("desfase", "offset") + " " + (dd > 0 ? "+" : "−") + Math.abs(dd) + " s " + tx("compensado", "compensated");
          }
        }
        const cambio = rIdx.clave !== ultimaClave;
        ultimaClave = rIdx.clave;
        pistaVista = claveRapidaDe(est0);
        if (cambio || !desdeContinuo || !ultimoResultado || ultimoResultado.clave !== rIdx.clave) pintarResultado(rIdx, cambio);
        else setBadge(tx("Índice guardado", "Saved index"), "ok");
        proximaEscucha = Date.now() + 3000;
        return;
      }
    }

    escuchandoAhora = true;
    if (!ultimoResultado || !ultimoResultado.ok) iniciarBusqueda();
    activarNubeEscuchando();
    try {
    pistaVista = claveRapidaDe(est0);
    btnEscuchar.disabled = true;
    setBadge(textosEscucha(lang).escuchando, "escuchando");

    const inicio = performance.now();
    const durMuestra = desdeContinuo ? 900 : 1400;
    let hayAudioAlgunaVez = false;
    let maxRms = 0;
    let maxFreq = 0;
    let mejorDb = -60;
    let ultimoPerfil = "equilibrada";
    let audioAnalizable = false;
    const picosMs = [];
    let ultimoPico = 0;

    await new Promise((resolve) => {
      const paso = () => {
        if (!vivo) { resolve(); return; }
        const sig = bridge.getAudioSignal();
        if (sig && sig.running && sig.freq && sig.wave) {
          audioAnalizable = true;
          const m = analizarFrecuencias(sig.freq, sig.wave, 12);
          if (m.hayAudio) hayAudioAlgunaVez = true;
          if (m.rms > maxRms) maxRms = m.rms;
          if (m.energiaFreq > maxFreq) maxFreq = m.energiaFreq;
          if (m.nivelDb > mejorDb) mejorDb = m.nivelDb;
          ultimoPerfil = m.perfilEspectral;
          const ahora = performance.now();
          if (m.rms > Math.max(0.03, maxRms * 0.72) && ahora - ultimoPico > 260) {
            picosMs.push(ahora);
            ultimoPico = ahora;
          }
        }
        if (performance.now() - inicio >= durMuestra) resolve();
        else timerEscucha = setTimeout(paso, 90);
      };
      paso();
    });

    if (!vivo) return;
    const est1 = bridge.getWinampState();
    let reconocimientoExterno = null;
    if (est1 && est1.state === "play" && est1.track && !est1.track.title && est1.track.src) {
      reconocimientoExterno = await consultarIcySiAplica(est1);
    }
    if (!vivo) return;

    const muestra = {
      hayAudio: hayAudioAlgunaVez,
      rms: maxRms,
      energiaFreq: maxFreq,
      nivelDb: audioAnalizable ? mejorDb : null,
      perfilEspectral: ultimoPerfil,
      bpmEstimado: estimarBpm(picosMs),
      duracionMuestraMs: Math.round(performance.now() - inicio),
      audioAnalizable,
    };

    const res = identificarPistaWinamp(est1, muestra, { idioma: lang, reconocimientoExterno });
    const track1 = est1 && est1.track ? est1.track : null;
    const mix = res.ok && esRecopilatorio(track1, est1.duration) ? String((track1 && (track1.title || track1.name)) || res.titulo || "") : "";
    // Recopilatorio/mix, botón «Escuchar Winamp» o modo «Continua»: escucha real (#8381).
    if (mix && est1 && est1.state === "play") {
      const resueltoSync = await sincronizarRecopilatorio(est1, mix, desdeContinuo);
      if (!vivo) return;
      if (resueltoSync) return;
    }

    const real = res.ok && !(reconocimientoExterno && reconocimientoExterno.ok) && (!!mix || !desdeContinuo || continuo);
    if (!real) {
      const cambio = res.ok && res.clave !== ultimaClave;
      animoPendiente = res.ok ? (cambio || !desdeContinuo ? "exito" : "") : "decepcion";
      if (res.ok) ultimaClave = res.clave;
      pintarResultado(res, !desdeContinuo || cambio);
      escuchandoAhora = false;
      btnEscuchar.disabled = false;
      return;
    }

    const TE = textosEscucha(lang);
    if (mix) {
      // Nunca se muestra el nombre del recopilatorio como si fuera la canción.
      if (!ultimoResultado || !ultimoResultado.ok || !String(ultimoResultado.metodo || "").startsWith("escucha")) pintarEscuchando(TE.escuchandoMix(mix), mix);
      else setBadge(TE.escuchando, "escuchando");
    } else {
      const cambio = res.clave !== ultimaClave;
      if (cambio || !desdeContinuo) pintarResultado(res, false);
      ultimaClave = res.clave;
      setBadge(TE.escuchando, "escuchando");
    }

    const oido = await escucharReal(est1, mix);
    if (!vivo) return;
    if (oido.ok && oido.titulo) {
      reintentosManual = 0;
      const cambio = oido.clave !== ultimaClave;
      ultimaClave = oido.clave;
      pintarResultado(oido, cambio);
      if (cambio || !desdeContinuo) animoPendiente = "exito";
      if (mix) indexarDetectada(est1, oido, "escucha");
      proximaEscucha = Date.now() + MS_ENTRE_ESCUCHAS_MIX;
    } else {
      if (mix) falloDeEscucha(oido.motivo);
      // Decepción solo si aún no hay canción identificada (no tapar un acierto anterior en modo Continua).
      if (!ultimoResultado || !ultimoResultado.ok || oido.motivo === "sesion" || oido.motivo === "sin-captura") animoPendiente = "decepcion";
      proximaEscucha = Date.now() + MS_REINTENTO;
      if (oido.motivo === "sesion" || oido.motivo === "sin-captura") {
        if (mix) pintarEscuchando(oido.mensaje, mix);
        else setBadge(tx("Sin escucha", "No listening"), "aviso");
        if (mix) setBadge(tx("Sin escucha", "No listening"), "aviso");
        proximaEscucha = Date.now() + 60000;
      } else if (mix) {
        if (!ultimoResultado || !String(ultimoResultado.metodo || "").startsWith("escucha")) pintarEscuchando(TE.reintento, mix);
        setBadge(TE.escuchando, "escuchando");
      } else {
        setBadge(res.ok ? tx("Identificada", "Identified") : TE.escuchando, res.ok ? "ok" : "escuchando");
      }
      // Sin «Continua», un par de reintentos automáticos en recopilatorios.
      if (!continuo && mix && reintentosManual < 2) {
        reintentosManual++;
        setTimeout(() => { if (vivo && !escuchandoAhora) void escucharAhora(true); }, MS_REINTENTO);
      }
    }
    } finally {
      escuchandoAhora = false;
      btnEscuchar.disabled = false;
      desactivarNubeEscuchando();
      if (animoPendiente && vivo) mostrarAnimo(animoPendiente);
      animoPendiente = "";
      notificarEstadoFuente();
      if (reEscucharPendiente && vivo) {
        reEscucharPendiente = false;
        setTimeout(() => { if (vivo && !escuchandoAhora) void escucharAhora(false); }, 40);
      }
    }
  }

  // 24-12-2026 (Carlos): «Escuchar Winamp» pasa a «Analizar» y al pulsarlo se limpia la canción anterior analizada.
  function limpiarAnalisisAnterior() {
    ultimoResultado = null;
    ultimaClave = "";
    limpiarVideo();
    btnVerVideo.disabled = true;
    btnAnunciar.disabled = true;
    btnVerVideo.classList.remove("activo");
    boxRes.replaceChildren();
    const av = document.createElement("div");
    av.className = "mus-aviso";
    av.textContent = tx("Analizando lo que suena…", "Analysing what is playing…");
    boxRes.append(av);
    if (bridge && typeof bridge.setGlobo === "function") bridge.setGlobo(tx("Analizando lo que suena…", "Analysing what is playing…"));
    limpiarNubeTodo();
    limpiarLetra();
    if (selHist) selHist.value = "";
  }
  btnEscuchar.title = tx("Analizar lo que suena ahora (limpia la canción anterior)", "Analyse what is playing now (clears the previous song)");
  btnEscuchar.addEventListener("click", () => {
    if (!vivo || escuchandoAhora) return;
    if (dj && dj.activo()) dj.detener(); // Analizar corta la sesión DJ
    limpiarAnalisisAnterior();
    void escucharAhora(false);
  });
  btnVerVideo.addEventListener("click", () => { void buscarYMostrarVideo(); });
  btnContinuo.addEventListener("click", () => {
    continuo = !continuo;
    btnContinuo.classList.toggle("activo", continuo);
    btnContinuo.setAttribute("aria-pressed", continuo ? "true" : "false");
  });
  // Historial a la derecha de «Anunciar»: elegir una canción vuelve a mostrarla con su vídeo y su letra.
  if (selHist) selHist.addEventListener("change", () => {
    const i = Number(selHist.value);
    const h = selHist.value === "" ? null : historialSesion[i];
    if (!h) return;
    const res = h.res || { ok: true, titulo: h.titulo, artista: h.artista, fuente: h.fuente, clave: h.clave, duracion: h.duracion || 0, transcurrido: 0 };
    pintarResultado({ ...res }, false, { historial: true });
    selHist.value = String(historialSesion.findIndex((x) => x.clave === h.clave));
  });
  pintarHistorial();

  // 24-12-2026 (Carlos): Modo DJ — «Tema» justo a la derecha de «Historial»; playlist del tema y nubecita DJ.
  let dj = null;
  dj = instalarDjMusicologo({
    panel, ventana, boxVideo, bridge, tx, EN,
    hablar: hablarMasculino,
    vozAuto: chkVozAuto,
    setBadge,
    mostrarLetra,
    limpiarNube: limpiarNubeTodo,
    antesDePinchar: () => {
      ultimoResultado = null;
      ultimaClave = "";
      limpiarVideo();
      btnVerVideo.disabled = true;
      btnAnunciar.disabled = true;
      btnVerVideo.classList.remove("activo");
      limpiarLetra();
      if (selHist) selHist.value = "";
      boxRes.replaceChildren();
      const avDj = document.createElement("div");
      avDj.className = "mus-aviso";
      avDj.textContent = tx("🎧 Modo DJ en marcha: la sesión suena en el reproductor de abajo, con la cola para saltar de canción.", "🎧 DJ mode running: the set plays in the player below, with the queue to jump between tracks.");
      boxRes.append(avDj);
    },
  });
  // «Analizar» y el modo Continua cortan la sesión DJ para que no suenen dos cosas a la vez.

  btnAnunciar.addEventListener("click", () => {
    if (!ultimoResultado || !ultimoResultado.ok) return;
    const lang = bridge ? bridge.getLang() : "es";
    hablarMasculino(fraseAnuncio(ultimoResultado, lang), lang);
  });

  async function activarModoFuente(nuevoModo, opciones = {}) {
    if (!vivo) return false;
    const modo = nuevoModo === "equipo" || nuevoModo === "microfono" || esModoReproductor(nuevoModo) ? nuevoModo : "auto";
    if (opciones.reabrirPanel !== false) reabrirPanelMusicologo();
    if (selFuente && selFuente.value !== modo) selFuente.value = modo;
    if (dj && dj.activo()) dj.detener();
    const lang = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : langPanel;
    const TFL = textosFuentes(lang);
    detenerGrafoExterno();
    busqueda = { desde: 0, tardo: 0 };
    retirarCancion(tx("Cambiando de fuente…", "Switching source…"));
    ultimaFuenteId = "";
    ultimaClave = "";
    proximaEscucha = 0;
    if (modo === "auto" || esModoReproductor(modo)) {
      modoFuente = modo;
      actualizarIndicadorFuente(fuenteActual());
      notificarEstadoFuente();
      if (opciones.forzarEscucha !== false) {
        if (!escuchandoAhora) void escucharAhora(false);
        else reEscucharPendiente = true;
      }
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    const md = navigator && navigator.mediaDevices ? navigator.mediaDevices : null;
    const cap = modo === "equipo"
      ? await capturarStreamEquipo(md, lang)
      : await capturarStreamMicrofono(md, lang);
    if (!vivo) {
      if (cap.ok && cap.stream) cap.stream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      return false;
    }
    if (!cap.ok) {
      modoFuente = "auto";
      if (selFuente) selFuente.value = "auto";
      actualizarIndicadorFuente(fuenteActual());
      notificarEstadoFuente();
      pintarEscuchando(cap.mensaje, "");
      setBadge(tx("Aviso", "Notice"), "aviso");
      return false;
    }
    const grafo = crearGrafoStreamExterno(AC, cap.stream);
    if (!grafo) {
      cap.stream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
      modoFuente = "auto";
      if (selFuente) selFuente.value = "auto";
      actualizarIndicadorFuente(fuenteActual());
      notificarEstadoFuente();
      pintarEscuchando(TFL.sinSoporteEquipo, "");
      setBadge(tx("Aviso", "Notice"), "aviso");
      return false;
    }
    grafoExterno = grafo;
    modoFuente = modo;
    // Asegurar escucha continua activa para detectar el sonido en cuanto haya señal y cada cambio de canción.
    if (!continuo) {
      continuo = true;
      btnContinuo.classList.add("activo");
      btnContinuo.setAttribute("aria-pressed", "true");
    }
    for (const tr of cap.audioTracks || []) {
      tr.addEventListener?.("ended", () => {
        if (!vivo || grafoExterno !== grafo) return;
        detenerGrafoExterno();
        modoFuente = "auto";
        if (selFuente) selFuente.value = "auto";
        actualizarIndicadorFuente(fuenteActual());
        notificarEstadoFuente();
        setBadge(tx("En espera", "Idle"), "aviso");
      });
    }
    const fActiva = fuenteActual();
    actualizarIndicadorFuente(fActiva);
    notificarEstadoFuente();
    if (opciones.forzarEscucha !== false) {
      if (!escuchandoAhora) void escucharAhora(false);
      else reEscucharPendiente = true;
    }
    return true;
  }

  if (selFuente) {
    selFuente.addEventListener("change", () => {
      void activarModoFuente(selFuente.value, { reabrirPanel: true, forzarEscucha: true });
    });
  }

  const apiMusicologo = {
    activarFuente: (modo, opciones) => activarModoFuente(modo, opciones),
    reabrirPanel: reabrirPanelMusicologo,
    /** Señal en vivo de la fuente elegida (buffers del AnalyserNode) para pintar el espectro real fuera del panel. */
    senal: () => {
      const f = senalVista;
      const enDj = !!(dj && dj.activo()) && !f;
      return {
        modo: modoFuente,
        dj: enDj,
        tipo: f ? f.tipo : "",
        etiqueta: f ? f.etiqueta || "" : "",
        running: !!(f && f.running),
        freq: f ? f.freq : null,
        wave: f ? f.wave : null,
        sampleRate: (f && f.tap && f.tap.ctx && f.tap.ctx.sampleRate) || 44100,
      };
    },
    estadoFuente: () => {
      const f = fuenteActual();
      const lang = bridge && typeof bridge.getLang === "function" ? bridge.getLang() : langPanel;
      const estado = {
        modo: modoFuente,
        fuente: f ? { id: f.id, tipo: f.tipo, equipo: f.equipo || "", titulo: f.titulo || "", etiqueta: f.etiqueta || "" } : null,
        escuchando: !!escuchandoAhora,
        buscando: !!(f && busqueda.desde && !(ultimoResultado && ultimoResultado.ok && panel.dataset.cancionViva === "1")),
        segundosBuscando: busqueda.desde ? (Date.now() - busqueda.desde) / 1000 : 0,
        tardo: busqueda.tardo,
        cancion: ultimoResultado && ultimoResultado.ok ? { titulo: ultimoResultado.titulo, artista: ultimoResultado.artista || "" } : null,
      };
      return { ...estado, textoBarra: textoBarraEstadoMusicologo(estado, lang) };
    },
  };
  window.Win95Musicologo = apiMusicologo;

  timerVigencia = setInterval(vigilarVigencia, 1000);
  timerContinuo = setInterval(() => {
    if (!vivo || !continuo || escuchandoAhora || !bridge) return;
    if (dj && dj.activo()) return; // Modo DJ pinchando: la escucha continua no pisa la sesión
    const f = fuenteActual();
    actualizarIndicadorFuente(f);
    if (f && f.tipo !== "winamp") {
      const fId = f.id + ":" + (f.equipo || "");
      if (fId !== ultimaFuenteId || Date.now() >= proximaEscucha) {
        void escucharAhora(true);
      }
      return;
    }
    if (modoFuente === "mediaplayer") return;
    const est = bridge.getWinampState();
    if (!est || !est.open || est.state !== "play") {
      pistaVista = "";
      if (ultimaClave) {
        ultimaClave = "";
        setBadge(tx("Parado", "Stopped"), "aviso");
      }
      return;
    }
    if (esRecopilatorio(est.track, est.duration)) {
      // Dentro de un recopilatorio la clave de la pista no cambia: se re-escucha cada ~25 s
      // (8 s tras una escucha sin confianza) para detectar el cambio de canción.
      if (Date.now() >= proximaEscucha) void escucharAhora(true);
      return;
    }
    const claveRapida = claveRapidaDe(est);
    if (claveRapida && claveRapida !== pistaVista) {
      pistaVista = claveRapida;
      void escucharAhora(true);
    }
  }, 1800);

  pintarHistorial();
  limpieza = () => {
    vivo = false;
    detenerGrafoExterno();
    if (window.Win95Musicologo === apiMusicologo) delete window.Win95Musicologo;
    notificarEstadoFuente();
    if (dj) { try { dj.destruir(); } catch { /* noop */ } dj = null; }
    limpiarNubeTodo();
    impGen++;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerEscucha) clearTimeout(timerEscucha);
    if (timerContinuo) clearInterval(timerContinuo);
    if (timerVigencia) clearInterval(timerVigencia);
    if (timerImpSondeo) clearTimeout(timerImpSondeo);
    pararKaraoke();
    window.removeEventListener("message", alMensajeYt);
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* noop */ }
  };

  if (opts.autoEscuchar !== false) {
    setTimeout(() => { if (vivo) void escucharAhora(false); }, 180);
  }
}
