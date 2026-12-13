/** La clasificación no reordena los elementos del plano. En cualquier dirección, los vacíos van al final. */
export const columnas=[
  ["numero","Nº"],["nombre","Equipo"],["estado","Estado"],["playlist","Playlist"],
  ["total","Total"],["descargados","Descargados"],["hora","Última señal"],["envio","Último envío"],
  ["res","Resolución"],["orientacion","Orientación"],["tipo","Tipo"],["principal","Principal"],["titulo","Contenido"]
];
const numeros=new Intl.Collator("es",{numeric:true,sensitivity:"base"});
const reloj=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const fecha=new Intl.DateTimeFormat("es-ES",{timeZone:"Europe/Madrid",dateStyle:"short",timeStyle:"medium"});
const vacio=n=>n===null||n===undefined||n==="";
export function comparar(a,b,col,orden) {
  const x=a[col],y=b[col];
  if(vacio(x)!==vacio(y))return vacio(x)?1:-1;
  const c=vacio(x)?0:typeof x==="number"&&typeof y==="number"?x-y:numeros.compare(x,y);
  return c*orden || a.numero-b.numero;
}
export function resumenFila(s,config) {
  const valido=config && (!s?.pantalla||s.pantalla===config.canal);
  const coincide=valido && (!s?.playlist||s.playlist===config.playlist) && (s?.total==null||s.total===config.total);
  const total=s?.total??(coincide?config.total:null);
  const playlist=s?.playlist||(coincide?config.playlist:null);
  const descargados=s?.descargados??null;
  return {playlist,total,descargados:total!==null&&descargados>total?null:descargados,
    programada:coincide&&(!s?.playlist||s.total==null)};
}
// En memoria y sólo durante esta vista. Un reintento fallido o un cambio de
// puente no puede sustituir la última imagen correcta por la pieza que falló.
export function conservarTinta(actual, anterior) {
  if(anterior?.pantalla!=="eink-sy11-ab" || !anterior.envio || !anterior.pieza) return actual;
  if(actual?.pantalla && actual.pantalla!==anterior.pantalla) return actual;
  if(actual?.envio>=anterior.envio && actual.pieza) return actual;
  const sinLectura=!actual?.pantalla;
  return {...actual,pantalla:anterior.pantalla,estado:"ultimo",retenida:true,sinLectura,
    puente:!!actual?.puente,visto:actual?.visto??anterior.visto,envio:anterior.envio,
    pieza:anterior.pieza,titulo:anterior.titulo,playlist:anterior.playlist,total:anterior.total,descargados:null};
}
export function estadoTintaVisible(s) {
  if(s?.pantalla!=="eink-sy11-ab") return null;
  if(s.sinLectura) return "Última imagen · sin lectura";
  if(!s.puente) return "Sin señal reciente";
  if(s.falloAnterior) return "Puente activo · fallo anterior";
  if(s.incidencia) return "Puente activo · error de envío";
  if(s.pausado) return "Puente activo · pausa";
  if(s.estado==="emitiendo") return "Online · Imagen enviada";
  if(s.pieza) return "Puente activo · última imagen";
  return "Puente activo · en espera";
}
export function cabecera(){
  return '<thead><tr>'+columnas.map(([k,t])=>'<th scope="col" aria-sort="none"><button type="button" data-orden="'+k+'" title="Ordenar por '+t+'">'+t+'</button></th>').join("")+'<th scope="col" aria-label="Cerrar"></th></tr></thead>';
}
export function escribirFila(tr,f) {
  tr._datos=f;
  for(const [i,[k]] of columnas.entries()){
    const td=tr.cells[i], valor=f[k], hora=k==="hora"||k==="envio", falta=vacio(valor);
    let etiqueta=falta?"—":hora?reloj.format(valor):String(valor);
    if(falta && k==="descargados" && f.total!=null) etiqueta="Sin dato";
    if(!falta && k==="nombre" && f.principal==="Sí") etiqueta="★ "+etiqueta;
    if(!falta && k==="playlist" && f.programada) etiqueta+=" *";
    let titulo=hora&&!falta?fecha.format(valor)+" · Madrid":etiqueta;
    if(k==="descargados") titulo=falta?"Sin recuento de archivos descargados por el equipo":etiqueta+" archivos completos en el equipo";
    if(k==="playlist" && f.programada) titulo="Playlist programada en admira.tv. El equipo no confirma todos los datos.";
    if(k==="estado"&&f.envio) titulo=etiqueta+" · Último envío "+fecha.format(f.envio);
    if(k==="res"&&!falta) etiqueta=f.resTxt;
    if(k==="res") titulo=f.resTxt;
    const destino=td.querySelector("[data-monitor]")||td;
    if(destino.textContent!==etiqueta) destino.textContent=etiqueta;
    if(k==="estado"&&f.puente&&f.senal!=="emitiendo") destino.dataset.estado="puente";
    td.classList.toggle("xo-sin",falta);
    td.title=titulo;
  }
}
export function ordenar(tabla,col,dir){
  if(!tabla)return;
  for(const b of tabla.querySelectorAll("[data-orden]")) b.parentElement.setAttribute("aria-sort",b.dataset.orden!==col?"none":dir>0?"ascending":"descending");
  const cuerpo=tabla.tBodies?.[0];
  if(!cuerpo)return;
  const filas=Array.from(cuerpo.rows).sort((a,b)=>comparar(a._datos,b._datos,col,dir));
  filas.forEach((tr,i)=>{if(tr!==cuerpo.rows[i]) cuerpo.insertBefore(tr,cuerpo.rows[i]);});
}
