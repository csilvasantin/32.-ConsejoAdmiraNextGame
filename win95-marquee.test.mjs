import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as marquee from './win95-marquee-lib.mjs';

const { selectionRect, intersects, marqueeSelection, clickSelection } = marquee;
const point = (x, y) => ({ x, y });
const bounds = (left, top, right, bottom) => ({ left, top, right, bottom });

test('el rectángulo se normaliza al arrastrar hacia arriba y a la izquierda', () => {
  const rect = selectionRect(point(30, 40), point(10, 20));
  assert.deepEqual(rect, bounds(10, 20, 30, 40));
  assert.equal(intersects(rect, bounds(25, 30, 45, 50)), true);
  assert.equal(intersects(rect, bounds(30, 25, 45, 35)), true);
  assert.equal(intersects(rect, bounds(31, 25, 45, 35)), false);
  assert.equal(intersects(rect, bounds(15, 41, 25, 55)), false);
});

test('selecciona varios iconos y vuelve a calcular el conjunto al reducir el área', () => {
  const items = [
    { id: 'a', bounds: bounds(0, 0, 10, 10) },
    { id: 'b', bounds: bounds(15, 15, 25, 25) },
    { id: 'c', bounds: bounds(35, 35, 45, 45) },
  ];
  assert.deepEqual(marqueeSelection(items, bounds(0, 0, 20, 20)), new Set(['a', 'b']));
  assert.deepEqual(marqueeSelection(items, bounds(0, 0, 12, 12), ['c']), new Set(['c', 'a']));
});

test('Ctrl alterna un icono, el clic normal selecciona solo uno y el fondo limpia', () => {
  const initial = new Set(['a', 'b']);
  assert.deepEqual(clickSelection(initial, 'a', true), new Set(['b']));
  assert.deepEqual(clickSelection(initial, 'c', true), new Set(['a', 'b', 'c']));
  assert.deepEqual(clickSelection(initial, 'c'), new Set(['c']));
  assert.deepEqual(clickSelection(initial, null), new Set());
  assert.deepEqual(initial, new Set(['a', 'b']));
});

test('los listeners reservan el marquee al fondo y conservan el drag y doble clic del icono', () => {
  const html = readFileSync(new URL('./windows95/index.html', import.meta.url), 'utf8');
  const iconHandlers = html.slice(html.indexOf('function wireIcon(el)'), html.indexOf('function startIconDrag(el)'));
  const rootHandlers = html.slice(html.indexOf('function wireMarquee(root'), html.indexOf('function buildDesktop()'));
  const events = [];
  function target() {
    const listeners = new Map();
    return {
      style: {},
      classList: { contains: () => false },
      lastChild: { classList: { contains: () => false } },
      addEventListener(type, listener) { listeners.set(type, listener); },
      setPointerCapture() {},
      dispatch(type, data) { listeners.get(type)?.(data); },
      remove() { this.parentNode = null; },
    };
  }
  const root = Object.assign(target(), {
    clientLeft: 0, clientTop: 0, clientWidth: 100, clientHeight: 100, scrollLeft: 0, scrollTop: 0,
    appendChild(box) { events.push('marquee'); box.parentNode = this; },
    getBoundingClientRect: () => bounds(0, 0, 100, 100),
  });
  const icon = target();
  const context = {
    window: { Win95Marquee: marquee }, document: { createElement: () => target() }, root, icon,
    SCALE: 1, MODE: 'interactive', lastPointerType: 'mouse', qsa: () => [],
    paintIconSelection() {}, selectIcon: (el) => events.push(el ? 'select' : 'clear'),
    startIconDrag: () => events.push('drag'), moveIconDrag() {}, endIconDrag() {},
    iconDeskPos: () => point(0, 0), openIcon: () => events.push('open'),
    clearTimeout, setTimeout: () => 0,
  };
  // El elemento visual necesita estos atributos al instalar los listeners.
  context.document.createElement = () => ({ ...target(), setAttribute() {} });
  runInNewContext(rootHandlers + iconHandlers + '\nwireMarquee(root); wireIcon(icon);', context);
  function pointer(type, el, x, y) {
    const event = { target: el, button: 0, isPrimary: true, pointerId: 1, clientX: x, clientY: y };
    if (el !== root) el.dispatch(type, event);
    root.dispatch(type, event);
  }
  for (let i = 0; i < 2; i++) {
    pointer('pointerdown', icon, 10, 10);
    pointer('pointerup', icon, 10, 10);
    icon.dispatch('click', {});
  }
  icon.dispatch('dblclick', {});
  pointer('pointerdown', icon, 10, 10);
  pointer('pointermove', icon, 25, 25);
  pointer('pointerup', icon, 25, 25);
  icon.dispatch('click', {});
  pointer('pointerdown', root, 5, 5);
  pointer('pointerup', root, 5, 5);
  pointer('pointerdown', root, 5, 5);
  pointer('pointermove', root, 30, 30);
  pointer('pointerup', root, 30, 30);
  assert.deepEqual(events, ['select', 'select', 'open', 'drag', 'clear', 'marquee']);
});
