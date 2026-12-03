export function pointerGesture(onBackground, start, end) {
  const moved = Math.abs(end.x - start.x) + Math.abs(end.y - start.y) > 6;
  if (onBackground) return moved ? 'marquee' : 'clear';
  return moved ? 'icon-drag' : 'icon-click';
}

export function selectionRect(start, end) {
  return {
    left: Math.min(start.x, end.x),
    top: Math.min(start.y, end.y),
    right: Math.max(start.x, end.x),
    bottom: Math.max(start.y, end.y),
  };
}

export function intersects(a, b) {
  return a.left <= b.right && a.right >= b.left &&
    a.top <= b.bottom && a.bottom >= b.top;
}

export function marqueeSelection(items, rect, initial = []) {
  const selected = new Set(initial);
  for (const { id, bounds } of items) {
    if (intersects(rect, bounds)) selected.add(id);
  }
  return selected;
}

export function clickSelection(initial, id, additive = false) {
  if (id === null) return new Set();
  if (!additive) return new Set([id]);
  const selected = new Set(initial);
  if (!selected.delete(id)) selected.add(id);
  return selected;
}
