/* Plays a co-op game against the room code. Run: node tests/room.mjs */
import assert from 'node:assert';
import { Room, clean } from '../server/room.mjs';
const T = globalThis.TD, box = {}; let saved;
const room = new Room('TEST', (id, m) => (box[id] ??= []).push(JSON.parse(JSON.stringify(m))), d => { saved = structuredClone(d); });
const c = clean({ name: '  <b>x</b>\n averyverylongname', perks: { cash: 999, lives: -4, own: ['riku', 'x'], pet: 'evil' }, wear: { ren: 'pirate', yuki: '<img>', __proto__: 'x' } });
assert.deepEqual([c.perks, c.wear, [...c.name].length], [{ cash: 5, lives: 0, jade: 0, own: ['riku'], pet: '' }, { ren: 'pirate' }, 12]);
const a = room.join({ name: 'A' }), b = room.join({ name: 'B', perks: { own: ['riku'] } }); room.hello(a); room.hello(b);
room.msg('p2', { t: 'go' }); assert.equal(room.phase, 'lobby', 'only the host starts');
room.msg('p1', { t: 'set', map: 'constructor', mode: 'easy' }); assert.equal(room.map, 'blossom');
room.msg('p1', { t: 'go' }); assert.equal(room.phase, 'game');
room.msg('p1', { t: 'act', a: { do: 'place', k: 'ren', x: 235, y: 275 } }); const h = room.S.heroes[0].id;
room.msg('p2', { t: 'act', a: { do: 'sell', id: h } }); assert.equal(room.S.heroes.length, 1, "can't sell a friend's hero");
room.msg('p1', { t: 'act', a: { do: 'place', k: 'riku', x: 330, y: 140 } }); assert.equal(room.S.heroes.length, 1, 'locked hero');
const cash = room.S.players.p2.cash; room.msg('p1', { t: 'act', a: { do: 'gift', to: 'p2' } }); assert.equal(room.S.players.p2.cash, cash + 100);
for (const bad of [null, 5, {}, { t: 'act' }, { t: 'act', a: { do: 'up', id: h, p: '__proto__' } }, { t: 'act', a: { do: 'gift', to: 'constructor' } }]) room.msg('p1', bad);
room.msg('p2', { t: 'act', a: { do: 'start' } }); for (let i = 0; i < 200; i++) room.run_(.05);
assert(box.p1.some(m => m.t === 'k' && m.f.length), 'foes are sent');
room.leave('p1'); assert.equal(room.host(), 'p2'); assert.equal(room.join({ token: a.token }).id, 'p1', 'same seat after reconnect');
const late = room.join({ name: 'C' }); assert(room.S.players[late.id].cash >= 700); room.join({}); assert.equal(room.join({}), 'full');
for (let i = 0; i < 9000 && !room.S.over; i++) { if (!room.S.on) room.msg('p2', { t: 'act', a: { do: 'start' } }); room.run_(.1); }
assert.equal(room.S.over, 'lost'); const back = new Room('TEST', () => {}, () => {}, saved); assert.equal(back.S.wave, room.S.wave);
room.msg('p2', { t: 'again' }); assert.equal(room.phase, 'lobby');
console.log('room ok, biggest message', Math.max(...box.p1.map(m => JSON.stringify(m).length)), 'bytes');
