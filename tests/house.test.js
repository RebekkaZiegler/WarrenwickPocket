// THE HOUSE BLOCK: a bed is a home bed only in a building (rooms joined by doors) that has a House block in a closed room with a door.
// A house has at most 8 residents, and never more than it has beds. The card of the block shows who lives there.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');

const W = 24, H = 14, at = (x, y) => y * W + x;
function build(st, x, y, cell) { const f = st.floors[0]; f.cells[at(x, y)] = cell ? Object.assign({}, cell) : null; f.plan[at(x, y)] = cell ? Object.assign({}, cell) : null; }
function box(st, x0, y0, x1, y1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) build(st, x, y, { t: 'wall' }); }
const bed = { t: 'item', kind: 'bed' }, door = { t: 'door' }, house = { t: 'item', kind: 'house' }, chest = { t: 'item', kind: 'chest' };
const rooms = (st) => R.findRooms(st.floors[0]);
function settlers(st, n) { P.init(st); for (let k = 0; k < n; k++) st.citizens.push(P.person(st, { x: 20, y: 12 })); }

// ---- without a House block nobody can live in the beds; with one they can
{
  const st = B.newState(W, H, 1); settlers(st, 1);
  box(st, 1, 1, 8, 6); build(st, 3, 6, door); build(st, 2, 3, bed);
  assert.deepStrictEqual(C.bedKinds(st, rooms(st)).home, [], 'no House block: no home bed');
  C.assign(st, rooms(st)); assert.strictEqual(st.citizens[0].bed, null, 'and nobody gets it');
  build(st, 6, 4, house);
  assert.deepStrictEqual(C.bedKinds(st, rooms(st)).home, [at(2, 3)], 'with the block: a home bed');
  C.assign(st, rooms(st)); assert.strictEqual(st.citizens[0].bed, at(2, 3));
  build(st, 6, 4, null); C.assign(st, rooms(st)); assert.strictEqual(st.citizens[0].bed, null, 'take the block away: the home is gone');
}
// ---- a House block in a room without a door (or outside) makes no house
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 8, 6); build(st, 2, 3, bed); build(st, 6, 4, house); // (no door)
  assert.deepStrictEqual(C.bedKinds(st, rooms(st)).home, []);
  const st2 = B.newState(W, H, 1); box(st2, 1, 1, 8, 6); build(st2, 3, 6, door); build(st2, 2, 3, bed); build(st2, 15, 9, house); // (the block stands outside)
  assert.deepStrictEqual(C.bedKinds(st2, rooms(st2)).home, []);
}
// ---- the block may stand in another room of the same house (rooms joined by a door)
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); box(st, 6, 1, 12, 6); build(st, 3, 6, door); build(st, 6, 3, door); build(st, 2, 3, bed); build(st, 10, 4, house);
  assert.deepStrictEqual(C.bedKinds(st, rooms(st)).home, [at(2, 3)]);
}
// ---- at most 8 residents, and never more than there are beds
{
  const st = B.newState(W, H, 1); settlers(st, 11);
  box(st, 1, 1, 12, 8); build(st, 3, 8, door); build(st, 11, 6, house);
  for (let k = 0; k < 10; k++) build(st, 2 + k, 3, bed); // ten beds
  const r = rooms(st);
  assert.strictEqual(C.bedKinds(st, r).home.length, C.HOUSE_MAX, 'ten beds, but only 8 count');
  C.assign(st, r);
  assert.strictEqual(st.citizens.filter((c) => c.bed != null).length, 8, 'eight residents, three without a home');
  const h = C.houseInfo(st, r, at(11, 6));
  assert.ok(h.main && h.beds === 10 && h.residents.length === 8, 'the card knows: 10 beds, 8 residents');
}
{
  const st = B.newState(W, H, 1); settlers(st, 5);
  box(st, 1, 1, 8, 6); build(st, 3, 6, door); build(st, 6, 4, house); build(st, 2, 3, bed); build(st, 3, 3, bed);
  C.assign(st, rooms(st));
  assert.strictEqual(st.citizens.filter((c) => c.bed != null).length, 2, 'two beds, two residents');
}
// ---- one house, two blocks: it is one house (the first block is the one that counts); chests are counted
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 8, 6); build(st, 3, 6, door); build(st, 2, 3, bed); build(st, 5, 4, house); build(st, 7, 4, house); build(st, 7, 2, chest); build(st, 6, 2, chest);
  const r = rooms(st), a = C.houseInfo(st, r, at(5, 4)), b = C.houseInfo(st, r, at(7, 4));
  assert.ok(a.main && !b.main && a.blocks === 2, 'the first block counts');
  assert.strictEqual(a.chests, 2, 'two chests in the house');
  assert.strictEqual(C.bedKinds(st, r).home.length, 1, 'still one set of beds, not twice');
  assert.strictEqual(C.houseInfo(st, r, at(12, 12)), null, 'a block outside any room has no house');
}
// ---- a tavern building keeps its guest beds: the House block does not turn them into home beds
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 8, 6); box(st, 8, 1, 14, 6); build(st, 3, 6, door); build(st, 8, 3, door);
  build(st, 2, 3, { t: 'item', kind: 'tavernbar' }); build(st, 12, 3, bed); build(st, 12, 5, house);
  st.floors[0].zones = {}; for (const q of rooms(st)) if (q.cells.some(([x]) => x === 12)) for (const [x, y] of q.cells) st.floors[0].zones[at(x, y)] = 'public';
  const k = C.bedKinds(st, rooms(st));
  assert.deepStrictEqual([k.home.length, k.inn.length], [0, 1], 'a bed in a public room of a tavern is still a guest bed');
}
console.log('RESULT: PASS (House block: home beds, at most 8 residents, card info)');
