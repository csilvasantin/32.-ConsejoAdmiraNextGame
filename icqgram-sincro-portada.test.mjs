import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('./assets/icqgram-sincro.js', import.meta.url), 'utf8'), ctx);
const S = ctx.AdmiraSincroIcqgram;

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const src = readFileSync(new URL('./assets/icqgram-sincro.js', import.meta.url), 'utf8');
const sala = readFileSync(new URL('./functions/api/chat/sala-comun.js', import.meta.url), 'utf8');

test('la portada carga el módulo y ofrece el botón «Sincro con ICQGram» junto a Conversación', () => {
  assert.match(html, /assets\/icqgram-sincro\.js/);
  assert.match(src, /verb-sincro-icqgram/);
  assert.match(src, /Sincro con ICQGram/);
  assert.match(src, /verb-conversacion/);
});

test('la preferencia se recuerda en localStorage y arranca apagada si no hay nada guardado', () => {
  assert.match(src, /admira_sincro_icqgram_v1/);
  assert.match(src, /localStorage\.getItem\(LS_KEY\) === '1'/);
  assert.match(src, /guardarPref/);
});

test('mapea remitentes de ICQGram a las sillas de la portada', () => {
  assert.equal(S.personaDe({ tipo: 'carlos', de: 'Carlos Silva' }), 'Carlos Silva');
  assert.equal(S.personaDe({ tipo: 'respuesta', persona: 'jobs', de: 'Steve Jobs' }), 'Steve Jobs');
  assert.equal(S.personaDe({ tipo: 'respuesta', persona: 'musk', de: 'Elon Musk' }), 'Elon Musk');
  assert.equal(S.personaDe({ tipo: 'consejeros', de: 'Wozniak' }), 'Steve Wozniak');
  assert.equal(S.personaDe({ tipo: 'consejeros', de: 'Lucas' }), 'George Lucas');
  assert.equal(S.personaDe({ tipo: 'consejeros', de: 'Disney' }), 'Walt Disney');
  assert.equal(S.personaDe({ tipo: 'respuesta', de: 'Huang' }), 'Jensen Huang');
  assert.equal(S.personaDe({ tipo: 'respuesta', persona: 'murati' }), 'Mira Murati');
  assert.equal(S.personaDe({ tipo: 'respuesta', persona: 'ive', de: 'Jony Ive' }), 'Jony Ive');
  assert.equal(S.personaDe({ tipo: 'respuesta', de: 'Lasseter' }), 'John Lasseter');
  assert.equal(S.personaDe({ tipo: 'respuesta', persona: 'oraculo', de: 'Oráculo' }), 'Oráculo');
  assert.equal(S.personaDe({ tipo: 'respuesta', de: 'Desconocido' }), null);
  assert.equal(S.mesaDe('Steve Jobs'), 'leyendas');
  assert.equal(S.mesaDe('Carlos Silva'), 'leyendas');
  assert.equal(S.mesaDe('Elon Musk'), 'coetaneos');
  assert.equal(S.mesaDe('Neo'), null);
});

test('convierte preguntas, respuestas y mensajes entre consejeros en bocadillos', () => {
  const c = S.aBocadillo({ id: 'c:1', tipo: 'carlos', de: 'Carlos Silva', texto: 'contadme un chiste', ts: '2026-12-28T11:44:00Z' }, 'consejo');
  assert.equal(c.persona, 'Carlos Silva');
  assert.equal(c.bando, 'carlos');
  const r = S.aBocadillo({ id: 'r:2', tipo: 'respuesta', persona: 'lucas', de: 'George Lucas', texto: '  Hola   mundo ', ts: '2026-12-28T11:45:00Z' }, 'consejo');
  assert.equal(r.persona, 'George Lucas');
  assert.equal(r.texto, 'Hola mundo');
  assert.equal(r.bando, 'leyendas');
  const e = S.aBocadillo({ id: 'b:3', tipo: 'consejeros', de: 'Musk', para: 'Jobs', texto: '¿qué tal?', ts: '2026-12-28T11:46:00Z' }, 'consejo');
  assert.equal(e.persona, 'Elon Musk');
  assert.equal(S.aBocadillo({ id: 'x', tipo: 'respuesta', de: 'Nadie', texto: 'hola' }, 'consejo'), null);
  assert.equal(S.aBocadillo({ id: 'y', tipo: 'carlos', texto: '   ' }, 'consejo'), null);
});

const b = (id, persona, ts, texto = 't') => ({ id, persona, texto, ts: Date.parse(ts), bando: '', tipo: '', sala: 'consejo', para: '' });

test('al encender no reproduce el histórico antiguo', () => {
  const ahora = Date.parse('2026-12-28T12:00:00Z');
  const msgs = [b('a', 'Carlos Silva', '2026-12-28T09:00:00Z'), b('b', 'Steve Jobs', '2026-12-28T09:01:00Z')];
  const out = S.procesar(msgs, null, ahora);
  assert.equal(out.mostrar.length, 0);
  assert.equal(out.estado.base, true);
  assert.ok(out.estado.vistos.a && out.estado.vistos.b);
});

test('al encender enseña el último intercambio si es reciente', () => {
  const ahora = Date.parse('2026-12-28T12:00:00Z');
  const msgs = [
    b('viejo', 'Carlos Silva', '2026-12-28T08:00:00Z'),
    b('q', 'Carlos Silva', '2026-12-28T11:50:00Z'),
    b('r1', 'Steve Jobs', '2026-12-28T11:51:00Z'),
    b('r2', 'Elon Musk', '2026-12-28T11:52:00Z'),
  ];
  const out = S.procesar(msgs, null, ahora);
  assert.equal(out.mostrar.map(x => x.id).join(","), 'q,r1,r2');
});

test('después solo salen los mensajes nuevos y sin duplicados', () => {
  const ahora = Date.parse('2026-12-28T12:00:00Z');
  const base = S.procesar([b('a', 'Carlos Silva', '2026-12-28T09:00:00Z')], null, ahora).estado;
  const msgs = [b('a', 'Carlos Silva', '2026-12-28T09:00:00Z'), b('n1', 'Carlos Silva', '2026-12-28T12:00:10Z'), b('n2', 'George Lucas', '2026-12-28T12:00:20Z')];
  const uno = S.procesar(msgs, base, ahora + 30000);
  assert.equal(uno.mostrar.map(x => x.id).join(","), 'n1,n2');
  const dos = S.procesar(msgs, uno.estado, ahora + 34000);
  assert.equal(dos.mostrar.length, 0);
});

test('seguridad: lee la sala con la sesión y no pinta nada si responde 401', () => {
  assert.match(src, /credentials: 'same-origin'/);
  assert.match(src, /r\.status === 401/);
  assert.match(src, /necesita sesión iniciada/);
  assert.match(sala, /if \(!quien\) return json\(\{ ok: false, error: "privado/);
  assert.doesNotMatch(src, /Bearer|token|MCP_KEY/i);
  assert.match(src, /textContent = b\.texto/);
  assert.doesNotMatch(src, /innerHTML/);
});
