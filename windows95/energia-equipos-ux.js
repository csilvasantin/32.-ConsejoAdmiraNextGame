/* Dispositivos AdmiraNeXT · columnas ajustables y seguimiento de órdenes (31-12-2026). */
(function(){
'use strict';
var COLS=[
 {id:'sel',nombre:'Sel.',def:32,min:24},
 {id:'equipo',nombre:'Equipo',def:104,min:50},
 {id:'energia',nombre:'Energía',def:174,min:60},
 {id:'modo',nombre:'Modo',def:150,min:45},
 {id:"acciones",nombre:"Acciones",def:310,min:80}
];
var BASE='vuelta95.energia.equipos.columnas.';
var NOMBRES={encender:'Encender',apagar:'Apagar',apagar_monitor:'Apagar monitor',kiosko:'Modo kiosko',trabajo:'Modo trabajo',desarrollo:'Modo desarrollo',screensaver:'Modo screensaver',hackeo:'Modo hackeo'};
var FASES={enviando:'enviando…',enviada:'enviada',recibida:'recibida',ejecutada:'ejecutada',simulada:'simulada',error:'error',timeout:'sin respuesta',rechazada:'rechazada'};
var ICONOS={enviando:'…',enviada:'↑',recibida:'↓',ejecutada:'✓',simulada:'≈',error:'✗',timeout:'!',rechazada:'✗'};
var api=null, prefs=null, clave='', memoria={}, gesto=null, pendientePintar=false, suprimirHasta=0;
var ordenes={}, porPc={}, timer=0, consultando=false, consultarOtra=false, offset=0, toastTimer=0, menu=null, ultimoMensaje='', usuarioActual='';
var datosActuales=null, visto={};

function $(s,r){ return (r||document).querySelector(s); }
function $$(s,r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
function defCol(id){ return COLS.filter(function(c){ return c.id===id; })[0]; }
function ahora(){ return Date.now()+offset; }
function hora(t){
 if(!t) return '';
 try{ return new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(+t)); }
 catch(e){ return new Date(+t).toTimeString().slice(0,8); }
}
function nombre(a){ return NOMBRES[a]||String(a||''); }
function final(f){ return ['ejecutada','simulada','error','timeout','rechazada'].indexOf(f)>=0; }
function usuario(){ try{ return api&&api.usuario?String(api.usuario()||'visita'):'visita'; }catch(e){ return 'visita'; } }
function defecto(){
 var w={}; COLS.forEach(function(c){ w[c.id]=c.def; });
 return {v:1,orden:COLS.map(function(c){return c.id;}),anchos:w,ordenacion:{}};
}
function normalizar(p){
 var d=defecto();
 if(!p||typeof p!=='object') return d;
 if(Array.isArray(p.orden)){
   var o=p.orden.filter(function(id,i,a){return !!defCol(id)&&a.indexOf(id)===i;});
   d.orden.forEach(function(id){if(o.indexOf(id)<0)o.push(id);});
   d.orden=o;
 }
 COLS.forEach(function(c){
   var n=p.anchos&&p.anchos[c.id];
   if(typeof n==='number'&&isFinite(n)&&n>0) d.anchos[c.id]=Math.max(c.min,Math.min(1600,Math.round(n)));
 });
 if(p.anchosPersonalizados) d.anchosPersonalizados=!!p.anchosPersonalizados;
 if(p.ordenacion&&typeof p.ordenacion==='object'){
   ['admiranext','mbp','lab'].forEach(function(g){
     var s=p.ordenacion[g];
     if(s&&defCol(s.col)) d.ordenacion[g]={col:s.col,dir:s.dir<0?-1:1};
   });
 }
 return d;
}
function cargar(){
 var u=usuario(), k=BASE+u;
 if(u!==usuarioActual){
   if(usuarioActual){ ordenes={}; porPc={}; visto={}; claroMensajes(); }
   usuarioActual=u;
   restaurarSesion();
 }
 if(prefs&&clave===k) return prefs;
 clave=k;
 var p=memoria[k]||null;
 try{ var raw=localStorage.getItem(k); if(raw) p=JSON.parse(raw); }catch(e){}
 prefs=normalizar(p);
 return prefs;
}
function guardar(){
 memoria[clave]=prefs;
 try{ localStorage.setItem(clave,JSON.stringify(prefs)); }catch(e){}
}

function moverDom(fila,orden){
 orden.forEach(function(id,i){
   var c=Array.prototype.filter.call(fila.children,function(x){return x.getAttribute('data-eq-col')===id;})[0];
   if(c&&fila.children[i]!==c) fila.insertBefore(c,fila.children[i]||null);
 });
}
function aplicar(){
 var box=$('#energiaLista'); if(!box) return;
 var p=cargar();
 var total=p.orden.reduce(function(n,id){return n+p.anchos[id];},0);
 box.classList.add('eq-columnas');
 box.style.setProperty('--eq-grid',p.orden.map(function(id){return p.anchos[id]+'px';}).join(' '));
 box.style.setProperty('--eq-total',total+'px');
 box.style.setProperty('--eq-visible',Math.max(0,box.clientWidth-4)+'px');
 $$('.energia-grp',box).forEach(function(g){
   var gid=g.getAttribute('data-grp'), cuerpo=$('.energia-grp-b',g); if(!cuerpo) return;
   var cab=$('.lvhc',cuerpo);
   cab=cab&&cab.parentElement;
   if(cab){
     cab.classList.add('eq-cab');
     cab.setAttribute('role','row');
     $$(':scope > .lvhc',cab).forEach(function(h){
       var id=h.getAttribute('data-eq-col');
       if(!id){ var c=COLS[+h.getAttribute('data-col')]; if(!c)return; id=c.id; h.setAttribute('data-eq-col',id); }
       var def=defCol(id), s=p.ordenacion[gid]||{col:'equipo',dir:1};
       h.textContent=def.nombre+(s.col===id?(s.dir<0?' ▼':' ▲'):'');
       h.setAttribute('role','columnheader');
       h.setAttribute('tabindex','0');
       h.setAttribute('aria-sort',s.col===id?(s.dir<0?'descending':'ascending'):'none');
       h.title='Ordenar por '+def.nombre+' (clic: ascendente, otro clic: descendente). Arrastra para mover la columna; arrastra el borde derecho para cambiar el ancho. Botón derecho: restaurar columnas.';
       var grip=document.createElement('i');
       grip.className='eq-grip'; grip.setAttribute('data-eq-grip',id); grip.setAttribute('aria-hidden','true');
       grip.title='Arrastra para cambiar el ancho de '+def.nombre;
       h.appendChild(grip);
     });
     moverDom(cab,p.orden);
   }
   $$(':scope > .lvr',cuerpo).forEach(function(f){
     Array.prototype.forEach.call(f.children,function(c,i){
       if(!c.hasAttribute('data-eq-col')&&COLS[i]) c.setAttribute('data-eq-col',COLS[i].id);
     });
     moverDom(f,p.orden);
   });
 });
 pintarIndicadores();
}

function ordenarIds(gid,ids,mapa,estado){
 var p=cargar(), s=p.ordenacion[gid];
 if(!s) return ids;
 return ids.map(function(id,i){return {id:id,i:i};}).sort(function(a,b){
   function valor(id){
     var x=mapa[id]||{};
     if(s.col==='sel') return api&&api.seleccion&&api.seleccion(id)?0:1;
     if(s.col==='equipo') return String(x.etiqueta||id);
     if(s.col==='energia') return estado?estado(id):String(x.energia||'');
     if(s.col==='modo') return String(x.modo||'');
     if(s.col==='acciones') return /^admiranext/.test(id)?0:1;
     return '';
   }
   var va=valor(a.id), vb=valor(b.id);
   var c=typeof va==='number'&&typeof vb==='number'?va-vb:String(va).localeCompare(String(vb),'es',{sensitivity:'base',numeric:true});
   return c?c*s.dir:a.i-b.i;
 }).map(function(x){return x.id;});
}
function alternar(h){
 if(!h)return;
 var g=h.closest('.energia-grp'), id=h.getAttribute('data-eq-col'); if(!g||!id)return;
 var p=cargar(), gid=g.getAttribute('data-grp'), s=p.ordenacion[gid]||{col:'equipo',dir:1};
 p.ordenacion[gid]=s.col===id?{col:id,dir:s.dir<0?1:-1}:{col:id,dir:1};
 guardar(); repintar();
}

function cerrarMenu(){ if(menu){menu.remove();menu=null;} }
function repintar(){ if(api&&api.repintar) api.repintar(); else aplicar(); }
function terminar(ev,cancelar){
 var g=gesto; if(!g)return;
 if(ev&&ev.pointerId!=null&&g.pid!==ev.pointerId)return;
 gesto=null;
 var box=$('#energiaLista');
 if(box)box.classList.remove('eq-redim','eq-moviendo');
 $$('.eq-drop-antes,.eq-drop-despues,.eq-origen').forEach(function(x){x.classList.remove('eq-drop-antes','eq-drop-despues','eq-origen');});
 document.removeEventListener('pointermove',mover,true);
 document.removeEventListener('pointerup',soltar,true);
 document.removeEventListener('pointercancel',cancelarGesto,true);
 window.removeEventListener('blur',perder);
 suprimirHasta=Date.now()+700;
 var rehacer=pendientePintar; pendientePintar=false;
 if(!cancelar){
   if(g.tipo==='resize'){
     if(g.movido){prefs.anchosPersonalizados=true;guardar();}
   }else if(g.movido){
     if(g.destino&&g.destino!==g.id){
       var o=prefs.orden.filter(function(id){return id!==g.id;});
       var at=o.indexOf(g.destino)+(g.despues?1:0);
       o.splice(at,0,g.id); prefs.orden=o; guardar();
     }
   }else{
     var el=ev&&document.elementFromPoint?document.elementFromPoint(ev.clientX,ev.clientY):null;
     var h=el&&el.closest&&el.closest('#energiaLista .eq-cab .lvhc');
     if(h&&h.getAttribute('data-eq-col')===g.id&&h.closest('.energia-grp').getAttribute('data-grp')===g.gid){alternar(h);return;}
   }
 }
 if(rehacer) repintar(); else aplicar();
}
function soltar(e){ if(gesto&&e.pointerId===gesto.pid){mover(e);terminar(e,false);} }
function cancelarGesto(e){terminar(e,true);}
function perder(){terminar(null,true);}
function mover(e){
 var g=gesto; if(!g||e.pointerId!==g.pid)return;
 var dx=e.clientX-g.x, dy=e.clientY-g.y;
 if(Math.abs(dx)>5||(g.tipo==='mover'&&Math.abs(dy)>5))g.movido=true;
 var box=$('#energiaLista');
 if(g.tipo==='resize'){
   if(g.movido){
     var c=defCol(g.id);
     prefs.anchos[g.id]=Math.max(c.min,Math.min(1600,Math.round(g.ancho+dx/g.scale)));
     aplicarSuave();
   }
 }else if(g.movido&&box){
   if(e.type==='pointermove'){
     var br=box.getBoundingClientRect();
     if(e.clientX>br.right-24&&e.clientX<br.right+40)box.scrollLeft+=14;
     else if(e.clientX<br.left+24&&e.clientX>br.left-40)box.scrollLeft-=14;
   }
   $$('.eq-drop-antes,.eq-drop-despues',box).forEach(function(x){x.classList.remove('eq-drop-antes','eq-drop-despues');});
   g.destino=null;
   var el=document.elementFromPoint(e.clientX,e.clientY);
   var h=el&&el.closest&&el.closest('#energiaLista .eq-cab .lvhc');
   if(h&&h.closest('.energia-grp').getAttribute('data-grp')===g.gid){
     var id=h.getAttribute('data-eq-col'), r=h.getBoundingClientRect();
     g.destino=id; g.despues=e.clientX>r.left+r.width/2;
     if(id!==g.id)h.classList.add(g.despues?'eq-drop-despues':'eq-drop-antes');
   }
   $$('.eq-cab .lvhc',box).forEach(function(x){
     if(x.getAttribute('data-eq-col')===g.id&&x.closest('.energia-grp').getAttribute('data-grp')===g.gid)x.classList.add('eq-origen');
   });
   box.classList.add('eq-moviendo');
 }
 e.preventDefault();
}
function aplicarSuave(){
 var box=$('#energiaLista'); if(!box)return;
 var p=prefs, total=p.orden.reduce(function(n,id){return n+p.anchos[id];},0);
 box.style.setProperty('--eq-grid',p.orden.map(function(id){return p.anchos[id]+'px';}).join(' '));
 box.style.setProperty('--eq-total',total+'px');
}
function restaurar(){
 cargar(); prefs=defecto(); memoria[clave]=prefs;
 try{localStorage.removeItem(clave);}catch(e){}
 var box=$('#energiaLista'); if(box)box.scrollLeft=0;
 cerrarMenu(); repintar();
}
function ajustarAcciones(){
 var box=$('#energiaLista'); if(!box)return;
 cargar();
 var max=0;
 $$('.energia-acc-col',box).forEach(function(c){
   var prev=c.getAttribute('style');
   c.style.setProperty('display','flex','important'); c.style.setProperty('flex-wrap','nowrap','important');
   c.style.setProperty('width','max-content','important'); c.style.setProperty('position','absolute','important');
   c.style.setProperty('visibility','hidden','important');
   max=Math.max(max,Math.ceil(c.getBoundingClientRect().width/escala(c)));
   if(prev===null)c.removeAttribute('style');else c.setAttribute('style',prev);
 });
 if(max){prefs.anchos.acciones=Math.min(1600,Math.max(80,max+2));prefs.anchosPersonalizados=true;guardar();aplicar();}
 cerrarMenu();
}
function escala(el){
 var box=$('#energiaLista')||el;
 if(box&&box.offsetWidth){var r=box.getBoundingClientRect().width/box.offsetWidth;if(r>0.05)return r;}
 return 1;
}
function abrirMenu(x,y){
 cerrarMenu();
 menu=document.createElement('div'); menu.id='eqMenuColumnas'; menu.setAttribute('role','menu');
 function item(t,fn){
   var b=document.createElement('button'); b.type='button'; b.setAttribute('role','menuitem'); b.textContent=t;
   b.addEventListener('click',fn); menu.appendChild(b); return b;
 }
 var primero=item('Restaurar columnas',restaurar);
 item('Ajustar Acciones al contenido',ajustarAcciones);
 document.body.appendChild(menu);
 menu.style.left=Math.max(0,Math.min(x,window.innerWidth-menu.offsetWidth-4))+'px';
 menu.style.top=Math.max(0,Math.min(y,window.innerHeight-menu.offsetHeight-4))+'px';
 primero.focus();
}

/* ---------- Seguimiento de órdenes ---------- */
function idPc(x){
 var s=String(x||'').toLowerCase().replace(/[\s_-]+/g,'');
 var m=/^(?:admiranext)?0?([1-5])$/.exec(s); return m?'admiranext0'+m[1]:'';
}
function destino(pcs){
 var lista=(pcs||[]).map(function(id){var n=idPc(id);return n?n.slice(-2):String(id);});
 return lista.length+(lista.length===1?' equipo':' equipos')+' ('+lista.join(', ')+')';
}
function sesionKey(){return 'admira-energia-seguimiento.'+usuarioActual;}
function guardarSesion(){
 try{sessionStorage.setItem(sesionKey(),JSON.stringify({ordenes:ordenes,porPc:porPc}));}catch(e){}
}
function restaurarSesion(){
 try{
   var s=JSON.parse(sessionStorage.getItem(sesionKey())||'null');
   if(s&&s.ordenes&&s.porPc){
     Object.keys(s.ordenes).forEach(function(k){var o=s.ordenes[k];if(o&&Date.now()-(o.local||o.creado)<30*60*1000)ordenes[k]=o;});
     Object.keys(s.porPc).forEach(function(k){if(ordenes[s.porPc[k]])porPc[k]=s.porPc[k];});
   }
 }catch(e){}
}
function claroMensajes(){
 var b=$('#eqBarraEstado'); if(b){b.hidden=true;b.textContent='';}
 var t=$('#eqToast'); if(t)t.remove();
 ultimoMensaje='';
}
function mensaje(t,tono,mostrarToast){
 var bar=$('#eqBarraEstado');
 if(bar){
   bar.hidden=false; bar.dataset.tono=tono||'curso';
   if(bar.textContent!==t)bar.textContent=t;
 }
 ultimoMensaje=t;
 if(mostrarToast!==false){
   var old=$('#eqToast'); if(old)old.remove();
   clearTimeout(toastTimer);
   var el=document.createElement('div'); el.id='eqToast'; el.className='eq-toast'; el.dataset.tono=tono||'curso';
   el.setAttribute('role',tono==='error'?'alert':'status');
   var txt=document.createElement('span'); txt.textContent=t; el.appendChild(txt);
   var x=document.createElement('button'); x.type='button'; x.textContent='×'; x.setAttribute('aria-label','Cerrar aviso');
   x.addEventListener('click',function(){el.remove();}); el.appendChild(x);
   document.body.appendChild(el);
   toastTimer=setTimeout(function(){el.remove();},tono==='error'?12000:7000);
 }
}
function detalleOrden(o){
 return 'Orden '+nombre(o.accion)+' enviada a '+destino(o.pcs)+' · '+hora(o.creado)+(o.simulado?' · simulación':'');
}
function asignar(o){
 ordenes[o.id]=o;
 (o.pcs||[]).forEach(function(pc){
   var id=idPc(pc); if(!id)return;
   var prev=ordenes[porPc[id]];
   if(!prev||porPc[id]===o.id||+prev.creado<=+o.creado)porPc[id]=o.id;
 });
 var keys=Object.keys(ordenes);
 if(keys.length>20){
   keys.sort(function(a,b){return ordenes[a].creado-ordenes[b].creado;}).slice(0,keys.length-20).forEach(function(k){
     if(Object.keys(porPc).some(function(p){return porPc[p]===k;}))return;
     delete ordenes[k];
   });
 }
}
function buscar(obj,id){
 if(!obj||typeof obj!=='object')return null;
 var ks=Object.keys(obj); for(var i=0;i<ks.length;i++)if(idPc(ks[i])===id)return obj[ks[i]];
 return null;
}
function basica(o){
 var pcs=(o.pcsIds||o.pcs||[]).map(idPc).filter(Boolean), eq={}, t=ahora();
 var creado=+o.creado||Date.now();
 pcs.forEach(function(id){
   var r=buscar(o.detalleEquipos,id)||buscar(o.resultado,id);
   var ex=buscar(o.estadosEquipos||o.estadoEquipos||o.porEquipo||o.estadosPorEquipo,id);
   var e={fase:'enviada',enviada:creado,recibida:o.recogida||null,terminada:null,detalle:''};
   var alias={pendiente:'enviada',recogida:'recibida',hecha:'ejecutada',mostrado:'ejecutada',fallida:'error',fallo:'error',caducada:'timeout'};
   if(ex&&typeof ex==='object'&&(ex.fase||ex.estado)){
     var f=alias[ex.fase||ex.estado]||ex.fase||ex.estado;
     e.fase=FASES[f]?f:'enviada'; e.recibida=ex.recibida||ex.recogida||e.recibida; e.terminada=ex.terminada||ex.terminado||null; e.detalle=ex.error||ex.detalle||'';
   }else if(r&&(r.ok===false||o.estado==='hecha'||o.estado==='fallida')){
     e.fase=r.ok===false?'error':o.simulado?'simulada':'ejecutada'; e.detalle=r.error||r.detalle||o.detalle||''; e.terminada=o.terminado||null;
   }else if(o.estado==='hecha'){e.fase=o.simulado?'simulada':'ejecutada';e.terminada=o.terminado||null;e.detalle=o.detalle||'';}
   else if(o.estado==='fallida'){e.fase='error';e.terminada=o.terminado||null;e.detalle=o.detalle||'La orden falló.';}
   else if(o.estado==='caducada'){e.fase='timeout';e.terminada=o.terminado||null;e.detalle='La orden ha caducado sin confirmación.';}
   else if(o.estado==='recogida')e.fase='recibida';
   if(!final(e.fase)&&t-creado>90000){e.detalle=e.fase==='recibida'?'El equipo recibió la orden, pero no ha confirmado su ejecución en 90 segundos.':'El equipo no ha recibido la orden en 90 segundos.';e.fase='timeout';e.timeout=creado+90000;}
   eq[id]=e;
 });
 return {id:o.id,accion:o.accion,pcs:pcs,creado:creado,simulado:!!o.simulado,equipos:eq};
}
function enviar(p){
 cargar();
 var t=Date.now(), id='local-'+t+'-'+Math.random().toString(36).slice(2,7), eq={};
 p.pcs.forEach(function(pc){eq[pc]={fase:'enviando',enviada:t};});
 var anteriores={}; p.pcs.forEach(function(pc){anteriores[pc]=porPc[pc]||null;});
 var o={id:id,accion:p.accion,pcs:p.pcs.slice(),creado:t+offset,local:t,equipos:eq,anterior:anteriores};
 asignar(o);
 mensaje('Enviando orden '+nombre(p.accion)+' a '+destino(p.pcs)+' · '+hora(Date.now()),'curso');
 pintarIndicadores(); guardarSesion();
 return id;
}
function aceptada(local,p,j){
 cargar();
 var l=ordenes[local], srv=j&&j.orden;
 if(!srv||!srv.id){
   if(l){delete ordenes[local];}
   p.pcs.forEach(function(pc){if(porPc[pc]===local){delete porPc[pc];}});
   mensaje('El servidor ha respondido, pero no ha devuelto el identificador de la orden '+nombre(p.accion)+'. Comprueba «Últimas órdenes» antes de repetirla.','aviso');
   pintarIndicadores(); return;
 }
 if(l)Object.keys(l.anterior||{}).forEach(function(pc){if(porPc[pc]===local){if(l.anterior[pc])porPc[pc]=l.anterior[pc];else delete porPc[pc];}});
 delete ordenes[local];
 var o=basica(Object.assign({accion:p.accion,pcs:p.pcs,creado:ahora(),estado:'pendiente'},srv));
 o.local=Date.now(); o.seguimiento=true;
 // La respuesta POST no incluye la hora: se corrige con la primera lectura del servidor.
 o.sinHora=!srv.creado;
 asignar(o);
 p.pcs.forEach(function(pc){porPc[pc]=o.id;});
 mensaje(detalleOrden(o),'curso');
 pintarIndicadores(); guardarSesion(); iniciarSondeo(300);
}
function rechazada(p,motivo,local){
 cargar();
 var m=String(motivo||'El servidor no indicó el motivo.');
 if(m==='sesion')m='No hay una sesión personal activa. Entra con tu cuenta personal de Google.';
 else if(m==='origen')m='Admira.live rechazó el origen de la petición. Abre https://www.admira.live/windows95/ y repite.';
 var t=Date.now();
 if(local&&ordenes[local]){
   var o=ordenes[local]; o.rechazo=true;
   Object.keys(o.equipos).forEach(function(pc){o.equipos[pc]={fase:'rechazada',enviada:null,intento:t,terminada:t,detalle:m};});
 }
 mensaje('Orden '+nombre(p&&p.accion)+' rechazada: '+m+' · '+hora(t),'error');
 pintarIndicadores(); guardarSesion();
}
function conexionIncierta(local,p){
 var o=ordenes[local], m='Sin conexión con admira.live. No se ha podido confirmar si la orden llegó; comprueba «Últimas órdenes» antes de repetirla.';
 if(o){Object.keys(o.equipos).forEach(function(pc){o.equipos[pc]={fase:'error',intento:Date.now(),detalle:m};});}
 mensaje('Orden '+nombre(p.accion)+': '+m+' · '+hora(Date.now()),'error');
 pintarIndicadores(); guardarSesion();
 iniciarSondeo(1000);
}
function tooltip(o,pc,e){
 var a=[String(pc).replace(/^admiranext/,'AdmiraNeXT')+' · '+nombre(o.accion)+' · '+(FASES[e.fase]||e.fase)];
 if(e.enviada)a.push('Enviada: '+hora(e.enviada));
 if(e.recibida)a.push('Recibida: '+hora(e.recibida));
 else if(e.fase==='ejecutada')a.push('Recibida: sin hora registrada');
 if(e.terminada)a.push((e.fase==='ejecutada'?'Ejecutada':e.fase==='rechazada'?'Rechazada':e.fase==='error'?'Error':e.fase==='timeout'?'Caducada':'Terminada')+': '+hora(e.terminada));
 if(e.timeout)a.push('Sin respuesta desde: '+hora(e.timeout));
 if(e.detalle)a.push(String(e.detalle));
 if(String(o.id).indexOf('local-')!==0)a.push('Orden: '+o.id);
 a.push('Hora de Madrid');
 return a.join('\n');
}
function pintarIndicadores(){
 $$('#energiaLista .lvr[data-pc]').forEach(function(f){
   var pc=f.getAttribute('data-pc'), o=ordenes[porPc[pc]], celda=$(':scope > [data-eq-col="modo"]',f);
   if(!celda)return;
   var el=$('.eq-estado',celda);
   if(!o||!o.equipos||!o.equipos[pc]){if(el)el.remove();return;}
   var e=o.equipos[pc];
   if(!el){el=document.createElement('span');el.className='eq-estado';el.tabIndex=0;celda.appendChild(el);}
   var texto=(ICONOS[e.fase]||'')+' '+(FASES[e.fase]||e.fase);
   if(el.textContent!==texto)el.textContent=texto;
   el.dataset.fase=e.fase;
   el.title=tooltip(o,pc,e);
   el.setAttribute('aria-label',el.title);
 });
}
function resumen(o){
 var grupos={};
 (o.pcs||[]).forEach(function(pc){var e=o.equipos&&o.equipos[pc];if(!e)return;(grupos[e.fase]=grupos[e.fase]||[]).push(String(pc).replace(/^admiranext/,''));});
 return Object.keys(grupos).map(function(f){return (FASES[f]||f)+': '+grupos[f].join(', ');}).join(' · ');
}
function actualizarResumen(){
 var propias=Object.keys(ordenes).map(function(k){return ordenes[k];}).filter(function(o){return o.seguimiento;});
 if(!propias.length)return;
 propias.sort(function(a,b){return (b.local||b.creado)-(a.local||a.creado);});
 var o=propias[0];
 // No tapar un rechazo más reciente.
 if(rechazoEn>(o.local||o.creado))return;
 var fs=Object.keys(o.equipos).map(function(k){return o.equipos[k].fase;});
 var tono=fs.some(function(f){return f==='error'||f==='timeout'||f==='rechazada';})?'error':fs.every(function(f){return f==='ejecutada';})?'ok':fs.indexOf('simulada')>=0?'aviso':'curso';
 var t=detalleOrden(o)+' — '+resumen(o);
 mensaje(t,tono,false);
}
var rechazoEn=0;

function activas(){
 var t=ahora();
 return Object.keys(ordenes).map(function(k){return ordenes[k];}).filter(function(o){
   if(String(o.id).indexOf('local-')===0)return false;
   if(t-o.creado>10*60*1000)return false;
   return Object.keys(o.equipos||{}).some(function(pc){
     var f=o.equipos[pc].fase;
     return !final(f)||(f==='timeout'&&t-o.creado<3*60*1000);
   });
 });
}
function pintarRed(fallo){
 var bar=$('#eqBarraEstado'); if(!bar)return;
 if(fallo){
   bar.hidden=false; bar.dataset.tono='aviso';
   bar.textContent=(ultimoMensaje?ultimoMensaje+' — ':'')+fallo;
 }
}
function consultar(){
 clearTimeout(timer);timer=0;
 if(consultando){consultarOtra=true;return Promise.resolve();}
 var lista=activas();
 // Consulta inicial de las órdenes recientes aunque ya hayan terminado.
 Object.keys(ordenes).forEach(function(k){var o=ordenes[k];if(o.inicial&&String(k).indexOf('local-')!==0&&lista.indexOf(o)<0)lista.push(o);});
 if(!lista.length)return Promise.resolve();
 lista=lista.slice(-10);
 var u=usuarioActual;
 consultando=true;
 var url='/api/win95/energia-estado?id='+encodeURIComponent(lista.map(function(o){return o.id;}).join(','));
 return fetch(url,{cache:'no-store',credentials:'same-origin',headers:{accept:'application/json'}})
 .then(function(r){return r.json().catch(function(){return {};}).then(function(j){return {r:r,j:j};});})
 .then(function(x){
   if(u!==usuarioActual)return;
   if(x.r.status===401||x.r.status===403){
     ordenes={};porPc={};limpiarSesion();pintarIndicadores();
     mensaje('No se puede seguir la orden: la sesión personal ha terminado. Entra con tu cuenta personal de Google.','error');
     bloqueado=true;return;
   }
   if(!x.r.ok||!x.j||!x.j.ok)throw new Error('estado');
   if(x.j.ahora)offset=+x.j.ahora-Date.now();
   var encontrados={};
   (x.j.ordenes||[]).forEach(function(n){
     encontrados[n.id]=true;
     var prev=ordenes[n.id]||{};
     n.local=prev.local||Date.now(); n.seguimiento=!!prev.seguimiento;
     asignar(n);
   });
   lista.forEach(function(o){
     if(o.inicial&&ordenes[o.id])delete ordenes[o.id].inicial;
   });
   actualizarResumen(); pintarIndicadores(); guardarSesion();
 })
 .catch(function(){
   if(u!==usuarioActual)return;
   pintarRed('No se ha podido actualizar el seguimiento; se volverá a intentar.');
 })
 .then(function(){
   consultando=false;
   if(consultarOtra){consultarOtra=false;iniciarSondeo(0);return;}
   programar();
 });
}
var bloqueado=false;
function limpiarSesion(){try{sessionStorage.removeItem(sesionKey());}catch(e){}}
function programar(){
 clearTimeout(timer);timer=0;
 if(bloqueado)return;
 var w=$('#energiaw');
 if(!w||w.style.display==='none')return;
 var a=activas(); if(!a.length)return;
 var rapido=a.some(function(o){return Object.keys(o.equipos).some(function(pc){return !final(o.equipos[pc].fase);});});
 timer=setTimeout(consultar,rapido?1500:3000);   // Carlos, 31-12-2026 13:43: estado en pocos segundos
}
function iniciarSondeo(ms){
 bloqueado=false;clearTimeout(timer);timer=setTimeout(consultar,ms==null?0:ms);
}
function integrar(d){
 cargar();
 if(!d){
   if(datosActuales&&api&&api.sinAcceso&&api.sinAcceso()){
     ordenes={};porPc={};visto={};limpiarSesion();pintarIndicadores();
   }
   return;
 }
 datosActuales=d;
 var nuevas=false, t=ahora();
 (d.ordenes||[]).slice().reverse().forEach(function(o){
   if(!o||!o.id||o.accion==='captura')return;
   var prev=ordenes[o.id];
   if(!prev){
     if(t-(+o.creado||0)>10*60*1000)return;
     var n=basica(o);n.inicial=true;n.local=Date.now();asignar(n);nuevas=true;
     visto[o.id]=o.estado;
   }else if(visto[o.id]!==o.estado){
     // El endpoint especializado conserva los detalles por equipo; se vuelve a consultar.
     if(visto[o.id]!==undefined){prev.inicial=true;nuevas=true;}
     visto[o.id]=o.estado;
   }
 });
 pintarIndicadores();
 if(nuevas)iniciarSondeo(0);
 else if(!timer&&!consultando)programar();
}

function antesDePintar(box){
 if(gesto){pendientePintar=true;return false;}
 if(box)box._eqScroll=box.scrollLeft||0;
 return true;
}
function despuesDePintar(d){
 var box=$('#energiaLista');if(!box)return;
 aplicar();
 if(box._eqScroll)box.scrollLeft=box._eqScroll;
 integrar(d);
 ajustarVentana();
}
function ajustarVentana(){
 var box=$('#energiaLista');if(box)box.style.setProperty('--eq-visible',Math.max(0,box.clientWidth-4)+'px');
}

function iniciar(opciones){
 api=opciones||api;
 var box=$('#energiaLista'), w=$('#energiaw');
 if(!box||!w||box._eqWire)return;
 box._eqWire=true; cargar();

 box.addEventListener('pointerdown',function(e){
   if(e.button!==0)return;
   var h=e.target.closest&&e.target.closest('.eq-cab .lvhc');
   if(!h||!box.contains(h))return;
   e.preventDefault();e.stopPropagation();cerrarMenu();
   if(gesto)terminar(null,true);
   cargar();
   var id=h.getAttribute('data-eq-col'), resize=!!e.target.closest('.eq-grip');
   gesto={tipo:resize?'resize':'mover',id:id,gid:h.closest('.energia-grp').getAttribute('data-grp'),pid:e.pointerId,x:e.clientX,y:e.clientY,ancho:prefs.anchos[id],scale:escala(h),movido:false,destino:null};
   if(resize)box.classList.add('eq-redim');
   document.addEventListener('pointermove',mover,true);
   document.addEventListener('pointerup',soltar,true);
   document.addEventListener('pointercancel',cancelarGesto,true);
   window.addEventListener('blur',perder);
 },true);
 box.addEventListener('click',function(e){
   var h=e.target.closest&&e.target.closest('.eq-cab .lvhc');
   if(h&&box.contains(h)){
     e.preventDefault();e.stopPropagation();
     // Los gestos de ratón se resuelven al soltar; aquí solo pasan activaciones sin puntero.
     if(e.detail===0&&Date.now()>suprimirHasta)alternar(h);
   }
 },true);
 box.addEventListener('keydown',function(e){
   var h=e.target.closest&&e.target.closest('.eq-cab .lvhc');if(!h)return;
   cargar();var id=h.getAttribute('data-eq-col');
   if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();alternar(h);}
   else if(e.altKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
     e.preventDefault();e.stopPropagation();
     var o=prefs.orden,i=o.indexOf(id),j=i+(e.key==='ArrowLeft'?-1:1);
     if(j>=0&&j<o.length){o[i]=o[j];o[j]=id;guardar();aplicar();}
   }else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){
     e.preventDefault();var r=h.getBoundingClientRect();abrirMenu(r.left,r.bottom);
   }
 });
 box.addEventListener('contextmenu',function(e){
   var h=e.target.closest&&e.target.closest('.lvh');if(!h||!box.contains(h))return;
   e.preventDefault();e.stopPropagation();abrirMenu(e.clientX,e.clientY);
 },true);
 document.addEventListener('pointerdown',function(e){if(menu&&!menu.contains(e.target))cerrarMenu();},true);
 document.addEventListener('keydown',function(e){
   if(e.key!=='Escape')return;
   if(menu){cerrarMenu();e.stopPropagation();}
   if(gesto){if(gesto.tipo==='resize')prefs.anchos[gesto.id]=gesto.ancho;terminar(null,true);}
 },true);
 window.addEventListener('storage',function(e){
   if(e.key===clave||e.key===null){prefs=null;delete memoria[clave];if(!gesto)repintar();}
 });

 // Los botones de selección desactivados no emiten clics: el contenedor informa del motivo.
 w.addEventListener('click',function(e){
   if(!e.target.closest||!e.target.closest('.energia-acc'))return;
   if(e.target.closest('button'))return;
   var b=$$('.energia-acc button[id^="energiaSel"]:disabled',w).filter(function(x){
     var r=x.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   })[0];
   if(b){
     var acciones={energiaSelOn:'encender',energiaSelOff:'apagar',energiaSelKiosko:'kiosko',energiaSelTrabajo:'trabajo',energiaSelMonitor:'apagar_monitor',energiaSelDesarrollo:'desarrollo',energiaSelScreensaver:'screensaver'};
     rechazada({accion:acciones[b.id],pcs:[]},'No hay ningún equipo seleccionado. Marca al menos uno.');
     rechazoEn=Date.now();
   }
 });
}

window.Win95EquiposUX={
 iniciar:iniciar,antesDePintar:antesDePintar,despuesDePintar:despuesDePintar,ordenarIds:ordenarIds,
 ajustar:ajustarVentana,restaurar:restaurar,enviar:enviar,aceptada:aceptada,
 rechazada:function(p,m,l){rechazoEn=Date.now();rechazada(p,m,l);},
 incierta:conexionIncierta,cancelada:function(){rechazoEn=Date.now();mensaje('Orden cancelada antes de enviarla. No se ha enviado nada. · '+hora(Date.now()),'aviso');},
 cerrar:function(){clearTimeout(timer);timer=0;cerrarMenu();if(gesto)terminar(null,true);},
 consultar:consultar
};
})();
