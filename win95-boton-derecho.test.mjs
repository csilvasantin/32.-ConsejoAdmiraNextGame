import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Botón derecho en Win95 (Carlos t1218u, 29-11-2026): vaciar la Papelera, borrar contenidos y borrar correos.
const raiz = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(raiz, "windows95/index.html"), "utf8");

test("Papelera: menú contextual con Vaciar y confirmación estilo Win95 antes de borrar", () => {
  assert.match(html, /\{l:'Vaciar Papelera de reciclaje',dis:!TRASH\.length,fn:emptyTrashAsk\}/);
  assert.match(html, /function emptyTrashAsk\(\)\{[\s\S]{0,200}askBox\('Confirmar eliminación de varios archivos'/);
  assert.match(html, /if\(d&&d\.id==='trash'&&d\.kind==='app'\)\{ IMENU=null; openTrashIconMenu\(x,y\); return; \}/);
});

test("Contenidos: Abrir, Eliminar (a la Papelera, con confirmación) y Propiedades en el menú del icono", () => {
  for (const id of ["im-open", "im-del", "im-props"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /qs\('#im-del'\)\.addEventListener\('click', go\(deleteItem\)\)/);
  assert.match(html, /askBox\('Confirmar eliminación de archivo','¿Está seguro de que desea enviar «'\+d\.label\+'» a la Papelera de reciclaje\?'/);
});

test("Correos: botón derecho con Abrir, Responder, Eliminar y Propiedades; Eliminar manda el correo a la Papelera", () => {
  assert.match(html, /qs\('#mlList'\)\.addEventListener\('contextmenu',function\(e\)\{/);
  for (const l of ["Abrir", "Responder", "Eliminar", "Propiedades"]) assert.match(html, new RegExp(`\\{l:'${l}'[^}]*\\}`));
  assert.match(html, /function mailDelete\(m\)\{[\s\S]{0,300}TRASH\.push\(\{def:\{id:k,kind:'mail'/);
  assert.match(html, /id="mlDel"/);
  assert.match(html, /e\.key==='Delete'/);
  assert.match(html, /function mailList\(\)\{ return mailListTodos\(\)\.filter\(mailVisible\); \}/);
  assert.match(html, /var DAMAILSV=DAMAILS\.filter\(mailVisible\);/);
  assert.match(html, /var ARQMAILSV=ARQMAILS\.filter\(mailVisible\);/);
});

test("Correos en la Papelera: se restauran, se guardan entre visitas y al vaciar solo se ocultan en este navegador", () => {
  assert.match(html, /if\(d\.kind==='mail'\)\{ setTrashIcon\(\); renderTrash\(\); saveNoteDocs\(\); mailRefrescar\(\); return; \}/);
  assert.match(html, /if\(def\.kind==='mail'\)\{ HIDDEN\[def\.id\]=1; return; \}/);
  assert.match(html, /if\(d&&d\.kind==='mail'\) return \{id:d\.id,kind:'mail'/);
  assert.match(html, /else if\(def\.kind==='mail'\)\{ def\.label=def\.label\|\|def\.name; \}/);
  assert.match(html, /function isProtectedDef\(d\)\{ return !!d&&\(d\.kind==='app'\|\|d\.kind==='mail'\|\|/);
  assert.match(html, /if\(d\.kind==='mail'\) return \{type:'Mensaje de correo'/);
  assert.match(html, /El encargo real no se toca/);
  // Sin llamadas nuevas al servidor para borrar: nada se elimina de verdad fuera de este navegador.
  assert.doesNotMatch(html, /method:'DELETE'/);
});
