import test from 'node:test';
import assert from 'node:assert/strict';
import { describirChat, coincideChat, ordenarChats } from '../src/chats.js';

test('chat metadata, accent-insensitive search and descending dates', async () => {
  const peer = { id: 1, displayName: 'Mónica Álvaro', username: 'monica_lab', usernames: [], isSelf: true };
  const row = describirChat(peer, { unreadCount: 2, lastMessage: { date: new Date('2027-01-01T13:00:00Z'), text: 'privado' } });
  assert.deepEqual(row, { id: '1', title: 'Mónica Álvaro', unread: 2, username: 'monica_lab', self: true, date: '2027-01-01T13:00:00.000Z' });
  for (const q of ['MONICA', '@monica_lab', 'alvaro', 'mensajes guardados']) assert.equal(coincideChat(row, q), true, q);
  assert.equal(coincideChat(row, 'otro'), false);
  const rows = [{ id: 'a' }, { id: 'b', date: '2026-12-01T00:00:00Z' }, row, { id: 'c', date: '2027-01-01T13:00:00Z' }];
  assert.deepEqual(ordenarChats(rows).map(r => r.id), ['1', 'c', 'b', 'a']);
});
