export { canalProtector } from "./win95-pantalla-lib.mjs?v=20261218-protector2";
import { ID_NAVEGADOR_EL, cajaTotal, huella } from "./win95-xpaceos-lib.mjs?v=20261215-iot13";
import { dibujar, pintarPagina } from "./win95-xpaceos-mural.mjs?v=20261218-protector2";

export function quitarPaginaProtector(canvas) { pintarPagina(canvas?.parentElement,null); }

export function usaCanalLocal(v) {
  return v.modo ? v.fuente === "win95" : !!v.protector;
}

export function salidaLocal(v) {
  if (!v?.modo || !v.disp) return null;
  const elementos = v.disp.elementos;
  const local = elementos.find(e => e.id === ID_NAVEGADOR_EL);
  if (!local) return null;
  return {modo:v.modo, plano:cajaTotal(elementos), rect:{x:local.x, y:local.y, ...huella(local)}};
}

// Reutilizar el decodificador y el encuadre del plano. El canvas grande se pinta
// a resolución de Win95, sin escalar la miniatura ni abrir otra salida.
export function pintarSalidaLocal(canvas, v) {
  const zona = salidaLocal(v);
  if (!zona) return false;
  const pagina=v.mural?.fuente?.pagina;
  if(pintarPagina(canvas.parentElement,pagina,zona,true)) {
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#000";ctx.fillRect(0,0,canvas.width,canvas.height);
    return true;
  }
  const medio = v.mural?.fuente?.media;
  const listo = medio && (medio.tagName === "VIDEO" ? medio.readyState >= 2 : medio.complete && medio.naturalWidth);
  // En el modo clásico el escritorio es 640×480 aunque el navegador sea vertical.
  // Encajar la zona ya recortada del mural sin deformarla dentro del escritorio.
  if (listo && dibujar(canvas, medio, zona.modo, zona.plano, zona.rect, true)) return true;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = "#fff";
  ctx.font = "16px Tahoma, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(v.errorLista || v.mural?.fuente?.aviso?.textContent || "Esperando la fuente de XpaceOS…", canvas.width/2, canvas.height/2);
  return true;
}
