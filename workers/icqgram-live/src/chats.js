export const normalizarBusqueda = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
export function describirChat(peer, dialog = null) {
  const entry = { id: String(peer.id), title: peer.displayName || 'Telegram', unread: dialog?.unreadCount || 0 };
  const names = [peer.username, ...(Array.isArray(peer.usernames) ? peer.usernames.filter(u => u && u.active !== false).map(u => u.username) : [])]
    .filter((u, i, all) => typeof u === 'string' && u && all.indexOf(u) === i).slice(0, 10);
  if (names.length) { entry.username = names[0]; if (names.length > 1) entry.usernames = names; }
  if (peer.isSelf) entry.self = true;
  const last = dialog?.lastMessage;
  if (last?.date instanceof Date && Number.isFinite(last.date.getTime())) entry.date = last.date.toISOString();
  return entry;
}
export function coincideChat(entry, query) {
  const term = normalizarBusqueda(query).replace(/^@+/, '').trim();
  if (!term) return false;
  const fields = [entry.title, entry.username, ...(entry.usernames || []), ...(entry.self ? ['Mensajes guardados', 'Saved Messages'] : [])].filter(Boolean).map(normalizarBusqueda);
  return term.split(/\s+/).every(word => fields.some(field => field.includes(word.replace(/^@+/, '') || word)));
}
export function ordenarChats(rows) {
  const time = row => { const t = row.date ? Date.parse(row.date) : NaN; return Number.isFinite(t) ? t : -Infinity; };
  return rows.map((row, index) => ({ row, index })).sort((a, b) => {
    const x = time(a.row), y = time(b.row);
    return x === y ? a.index - b.index : x > y ? -1 : 1;
  }).map(item => item.row);
}
