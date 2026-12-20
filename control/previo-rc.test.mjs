import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("./index.html", import.meta.url), "utf8");

function extraer(nombre) {
  const i = html.indexOf("function " + nombre + "(");
  assert.ok(i >= 0, "falta " + nombre);
  let d = 0, j = html.indexOf("{", i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === "{") d++;
    else if (html[k] === "}" && --d === 0) return html.slice(i, k + 1);
  }
  throw new Error("sin cierre " + nombre);
}

function entorno({ machines }) {
  const toasts = [], abiertos = [];
  const fn = new Function("MACHINES", "toast", "window", "rcMachineId", "fmtAge", "ultimaSenalEquipo",
    extraer("alcanzable") + extraer("estadoConexionEquipo") + extraer("motivoSinRuta") + extraer("abrirRcDesdePrevio") +
    "return {alcanzable, estadoConexionEquipo, motivoSinRuta, abrirRcDesdePrevio};");
  const window = { openRemoteControl: (id, name) => abiertos.push([id, name]) };
  const api = fn(machines, (k, t, s) => toasts.push([k, t, s]), window, (id) => id, () => "hace 1h", () => 1);
  return { api, toasts, abiertos };
}

test("clic en el previo abre el control remoto de ESA máquina, directo", () => {
  const { api, abiertos, toasts } = entorno({ machines: [{ id: "macstudio", name: "Mac Studio", online: true }] });
  api.abrirRcDesdePrevio("macstudio");
  assert.deepEqual(abiertos, [["macstudio", "Mac Studio"]]);
  assert.equal(toasts.length, 0);
});

test("previo de una máquina que el hub no alcanza: aviso honesto, sin abrir nada", () => {
  for (const m of [
    { id: "macmini", name: "Mac Mini", online: false },
    { id: "macmini", name: "Mac Mini", online: true, viaPresence: true },
    { id: "macmini", name: "Mac Mini", online: true, viaGracia: true },
    { id: "macmini", name: "Mac Mini", online: true, degraded: true, viaFleet: true },
  ]) {
    const { api, abiertos, toasts } = entorno({ machines: [m] });
    assert.equal(api.alcanzable(m), false);
    api.abrirRcDesdePrevio("macmini");
    assert.equal(abiertos.length, 0);
    assert.doesNotMatch(toasts[0][2], /offline|apagado|necesita la máquina despierta/i);
    assert.match(toasts[0][2], /sin confirmar|sin comprobar|sin conexión/);
  }
});

test("el delegado de #cards atiende el previo y ya no hay lightbox ni cursor zoom-in", () => {
  assert.match(html, /const previo=e\.target\.closest\('\.shot\[data-m\]'\)/);
  assert.match(html, /abrirRcDesdePrevio\(previo\.dataset\.m\)/);
  assert.doesNotMatch(html, /\.shot\{[^}]*cursor:zoom-in/);
  assert.doesNotMatch(html, /box\.onclick=\(\)=>\{ \$\('#lbImg'\)/);
});

test("una tarjeta sin control confirmado muestra su estado real y no ofrece mandos sin comprobar", () => {
  assert.match(html, /alcanzable\(m\)\?'':' sinruta'/);
  assert.doesNotMatch(html, /💤 OFFLINE · no responde al control/);
  assert.match(html, /dsEsc\(estadoConexionEquipo\(m\)\)/);
  assert.match(html, /if\(mm && !alcanzable\(mm\)\)\{[\s\S]{0,400}box\.classList\.remove\('isWall'\)/);
  assert.match(html, /\$\{alcanzable\(m\)\?`<button data-rc=/);
  const { api } = entorno({ machines: [] });
  assert.match(api.motivoSinRuta({ degraded: true, viaFleet: true }), /sin conexión con un relay de control · último latido hace 1h \(admira-fleet\)/);
});

test("Mac Studio con latido vivo sigue EN LÍNEA si /status falla aunque /health responda",()=>{
  const m={id:'macstudio',name:'Mac Studio',online:true,degraded:true,degradedKind:'census',viaAgent:true};
  const {api,abiertos}=entorno({machines:[m]});
  assert.equal(api.estadoConexionEquipo(m),'EN LÍNEA · control sin comprobar');
  assert.match(api.motivoSinRuta(m),/censo no llegó/);
  assert.doesNotMatch(api.motivoSinRuta(m),/sin relay|apagado/i);
  api.abrirRcDesdePrevio(m.id);
  assert.equal(abiertos.length,0,'un latido no concede control remoto');
  assert.equal(api.estadoConexionEquipo({...m,degraded:false,sshOnline:false}),'EN LÍNEA · control sin respuesta');
  assert.match(api.estadoConexionEquipo({...m,viaGracia:true}),/estado sin confirmar/);
  assert.match(api.estadoConexionEquipo({online:false}),/SIN SEÑAL RECIENTE/);
});
