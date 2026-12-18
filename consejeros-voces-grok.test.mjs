import test from 'node:test';
import assert from 'node:assert/strict';
import { resolver, limpiarTexto, VOCES_GROK, vocesUsadas, TTS_MAX_CHARS, esVozFemeninaGrok } from './consejeros-voces-grok.mjs';

test('los 12 consejeros, Carlos Silva y el invitado Bonomi tienen voz Grok distinta (sin Ratti, Cook, Porat ni Shotwell)', () => {
  const personas = [
    'Steve Jobs', 'Steve Wozniak', 'Warren Buffett', 'Walt Disney',
    'Dieter Rams', 'George Lucas', 'Elon Musk', 'Jensen Huang',
    'Mira Murati', 'John Lasseter', 'Jony Ive',
    'Ryan Reynolds', 'Carlos Silva', 'Carlo Bonomi',
  ];
  assert.equal(personas.length, Object.keys(VOCES_GROK).length);
  const ids = new Set();
  for (const p of personas) {
    const v = resolver(p);
    assert.ok(v, p);
    assert.ok(v.voice_id, p);
    assert.ok(v.speed >= 0.7 && v.speed <= 1.5, p);
    ids.add(v.voice_id);
  }
  assert.equal(ids.size, personas.length, 'voces repetidas: ' + [...ids].join(','));
});

test('alias habituales resuelven al mismo consejero', () => {
  assert.equal(resolver('Jobs').slug, 'steve-jobs');
  assert.equal(resolver('Woz').voice_id, resolver('Steve Wozniak').voice_id);
  assert.equal(resolver('Disney').slug, 'walt-disney');
  assert.equal(resolver('Elon').slug, 'elon-musk');
  assert.equal(resolver('Jensen').slug, 'jensen-huang');
  assert.equal(resolver('Lasseter').slug, 'john-lasseter');
  assert.equal(resolver('Carlo Bononi').slug, 'carlo-bonomi');
  assert.equal(resolver('Bonomi').voice_id, 'perseus');
  assert.equal(resolver('Carlos Silva').voice_id, 'rex');
  assert.equal(resolver('Nadie'), null);
  assert.equal(resolver(''), null);
});

test('Jobs y Elon no comparten voz; Murati e Ive tampoco; las bajas no tienen voz', () => {
  assert.notEqual(resolver('Steve Jobs').voice_id, resolver('Elon Musk').voice_id);
  assert.notEqual(resolver('Mira Murati').voice_id, resolver('Jony Ive').voice_id);
  for (const n of ['Tim Cook', 'Ruth Porat', 'cook', 'porat', 'Howard Schultz', 'schultz']) assert.ok(!resolver(n), n);
});

test('limpia y recorta el texto', () => {
  assert.equal(limpiarTexto('  **Hola**   mundo  '), 'Hola mundo');
  assert.equal(limpiarTexto(''), '');
  const largo = 'a'.repeat(TTS_MAX_CHARS + 50);
  assert.equal(limpiarTexto(largo).length, TTS_MAX_CHARS);
  assert.ok(vocesUsadas().includes('atlas'));
});

test('Mira, Murati y Trinity resuelven a la misma voz Grok femenina', () => {
  const m = resolver('Mira Murati');
  assert.equal(resolver('Mira').slug, 'mira-murati');
  assert.equal(resolver('Trinity').slug, 'mira-murati');
  assert.equal(resolver('Murati').voice_id, m.voice_id);
  assert.ok(esVozFemeninaGrok(m.voice_id), m.voice_id);
  assert.equal(m.genero, 'f');
  assert.equal(m.voice_id, 'celeste');
});
