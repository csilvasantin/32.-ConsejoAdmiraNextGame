import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Ronda 24 (#8018): buscar mensajes en la Bandeja de Correo Admira (caja «Buscar…», Edición → Buscar, Ctrl+F, Esc).
const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

function extrae(nombre) {
  const i = html.indexOf(`function ${nombre}(`);
  assert.ok(i >= 0, `falta ${nombre}`);
  let j = html.indexOf("{", i), d = 0;
  for (let k = j; k < html.length; k++) {
    if (html[k] === "{") d++;
    else if (html[k] === "}" && --d === 0) return html.slice(i, k + 1);
  }
  throw new Error(nombre);
}
const mailCoincide = new Function(`${extrae("mailBuscaNorm")}\n${extrae("mailCoincide")}\nreturn mailCoincide;`)();

const m = { from: "Morfeo · MacMini", to: "Carlos Silva", subj: "Ronda 23 · contador en la bandeja", estadoEs: "Terminada", encargo: 8014, body: "El icono del reloj de arena se queda en la bandeja." };

test("mailCoincide: sin acentos ni mayúsculas, todas las palabras, en cualquier campo", () => {
  assert.equal(mailCoincide(m, ""), true);
  assert.equal(mailCoincide(m, "   "), true);
  assert.equal(mailCoincide(m, "MORFEO"), true);
  assert.equal(mailCoincide(m, "macmini terminada"), true);
  assert.equal(mailCoincide(m, "reloj ARENA"), true);
  assert.equal(mailCoincide(m, "#8014"), true);
  assert.equal(mailCoincide({ subj: "Misión de Oráculo" }, "mision oraculo"), true);
  assert.equal(mailCoincide(m, "morfeo netscape"), false);
  assert.equal(mailCoincide(null, "x"), false);
});

test("la caja Buscar… está en la barra de la Bandeja y filtra la carpeta abierta", () => {
  assert.match(html, /<input type="search" id="mlBuscar" placeholder="Buscar…"/);
  assert.match(html, /function mailListTodos\(\)\{ return mailListCarpeta\(\)\.filter\(mailBuscaOk\); \}/);
  assert.match(html, /DAMAILSV=DAMAILSV\.filter\(mailBuscaOk\);/);
  assert.match(html, /inp\.addEventListener\('input',function\(\)\{ mailBuscar\(inp\.value\); \}\);/);
});

test("la barra de estado dice cuántos coinciden y cómo volver; sin resultados lo dice en la vista previa", () => {
  assert.match(html, /' de '\+total\+\(total===1\?' mensaje':' mensajes'\)\+\(n===1\?' coincide':' coinciden'\)/);
  assert.match(html, /'Ningún mensaje coincide'/);
  assert.match(html, /Esc para ver todos/);
  assert.match(html, /qs\('#mlSt'\)\.textContent=st; mailBuscaEstado\(buscaTotal\);/);
});

test("Edición → Buscar mensajes y Ctrl+F llevan a la caja; Esc la vacía", () => {
  assert.match(html, /\{l:'Buscar mensajes\.\.\.   Ctrl\+F',fn:mailBuscarFoco\}/);
  assert.match(html, /String\(e\.key\)\.toLowerCase\(\)!=='f'/);
  assert.match(html, /if\(e\.key==='Escape'\)\{ e\.preventDefault\(\); if\(inp\.value\) mailBuscar\(''\); else qs\('#mlList'\)\.focus\(\); \}/);
});
