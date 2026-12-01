const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');

const W = 14, H = 12, at = (x, y) => y * W + x;
function build(st, x, y, cell) { const f = st.floors[0]; f.cells[at(x, y)] = cell ? Object.assign({}, cell) : null; f.plan[at(x, y)] = cell ? Object.assign({}, cell) : null; }
function box(st, x0, y0, x1, y1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) build(st, x, y, { t: 'wall' }); }
const bed = { t: 'item', kind: 'bed' }, door = { t: 'door' }, home = { t: 'item', kind: 'house' }; // (a bed is a home bed only in a house with a House block)
function settle(st, x, y) { P.init(st); const c = P.person(st, { x, y }); st.citizens.push(c); return c; }
// walking only, with the clock like in the game: one game hour = 8 seconds
function run(st, from, hours, each) {
  let hour = from;
  for (let n = 0; n < Math.round(hours * 8 / 0.05); n++) { hour = (hour + 0.05 / 8) % 24; C.update(st, R.findRooms(st.floors[0]), 0.05, hour); if (each) each(hour); }
}

// ---- beds: only in a closed room with a door; one per person
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 2, 3, bed); build(st, 10, 9, bed); build(st, 5, 5, home);
  assert.deepStrictEqual(C.beds(st, R.findRooms(st.floors[0])), [], 'no door, or outside: no bed to sleep in');
  build(st, 3, 6, door);
  const a = settle(st, 8, 8), b = settle(st, 9, 8);
  C.assign(st, R.findRooms(st.floors[0]));
  assert.ok(a.bed === at(2, 3) && b.bed === null, 'one bed per person');
}
// ---- the day: asleep in their own bed at night, up and walking by day, never on walls
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed); build(st, 5, 5, home);
  const c = settle(st, 8, 8), seen = new Set();
  let inWall = 0;
  run(st, 7, 13, () => { const cell = st.floors[0].cells[at(Math.round(c.x), Math.round(c.y))]; if (cell && (cell.t === 'wall' || cell.t === 'window')) inWall++; seen.add(at(Math.round(c.x), Math.round(c.y))); });
  assert.ok(seen.size > 6, 'walks around by day (' + seen.size + ' tiles)');
  assert.strictEqual(inWall, 0, 'never walks through a wall');
  run(st, 20, 3);
  assert.strictEqual(c.state, 'asleep'); assert.strictEqual(at(c.x, c.y), c.bed, 'in their own bed');
  run(st, 23, 8);
  assert.notStrictEqual(c.state, 'asleep'); assert.notStrictEqual(at(Math.round(c.x), Math.round(c.y)), c.bed, 'out of bed in the morning');
}
// ---- ZONES: tavern (public) + the keeper's private room; a neighbour may enter the tavern, never the private room
{
  const st = B.newState(W, H, 1);
  st.seed = 1; // (where somebody strolls to is chance: a seed with which the day includes a visit; 7 of 8 seeds tried do)
  box(st, 0, 1, 4, 6); box(st, 4, 1, 8, 6);
  build(st, 2, 6, door); build(st, 4, 3, door); build(st, 6, 3, bed); build(st, 7, 5, home);
  box(st, 9, 1, 13, 6); build(st, 11, 6, door); build(st, 11, 3, bed); build(st, 12, 5, home);
  const rooms = R.findRooms(st.floors[0]);
  const keeper = settle(st, 2, 9), neighbour = settle(st, 11, 9);
  C.assign(st, rooms);
  assert.ok(keeper.bed === at(6, 3) && neighbour.bed === at(11, 3));
  const m = C.map(st, rooms);
  assert.ok(C.mayEnter(st, rooms, m, keeper, at(6, 4)), 'the keeper uses the private room');
  assert.ok(C.mayEnter(st, rooms, m, neighbour, at(2, 3)), 'the neighbour may visit the tavern');
  assert.ok(!C.mayEnter(st, rooms, m, neighbour, at(6, 4)), 'but not the private room');
  assert.ok(!C.mayEnter(st, rooms, m, { guest: true, bed: null }, at(6, 4)), 'a guest never enters a private room');
  const seenN = new Set(), seenK = new Set(), roomOfTile = (c) => m.roomAt.get(at(Math.round(c.x), Math.round(c.y)));
  run(st, 7, 13, () => { seenN.add(roomOfTile(neighbour)); seenK.add(roomOfTile(keeper)); });
  assert.ok(!seenN.has(m.roomAt.get(at(6, 4))), 'in a whole day the neighbour never enters the private room');
  assert.ok(seenN.has(m.roomAt.get(at(2, 3))), 'but does visit the tavern');
  assert.ok(!seenK.has(m.roomAt.get(at(11, 4))), 'the neighbour has a private bedroom too: the keeper stays out');
  run(st, 20, 4);
  assert.ok(keeper.state === 'asleep' && neighbour.state === 'asleep', 'both reach their beds');
}
// ---- the bed is demolished: no sleep in a bed any more (they lie down where they are); a new bed: they take it
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed); build(st, 5, 5, home);
  const c = settle(st, 8, 8);
  run(st, 20, 3);
  assert.strictEqual(c.state, 'asleep');
  build(st, 2, 3, null);
  run(st, 23, 1);
  assert.ok(c.bed === null && c.state === 'camping', 'no bed: camping');
  build(st, 5, 3, bed);
  run(st, 0, 3);
  assert.ok(c.bed === at(5, 3) && c.state === 'asleep', 'takes the new bed and goes to sleep');
}
// ---- walled in: says so instead of walking through walls; a wall built onto someone moves them aside
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed); build(st, 5, 5, home);
  const c = settle(st, 10, 9);
  for (const [x, y] of [[9, 9], [11, 9], [10, 8], [10, 10]]) build(st, x, y, { t: 'wall' });
  run(st, 21.5, 1);
  assert.strictEqual(c.state, 'cannot reach the bed'); assert.deepStrictEqual([c.x, c.y], [10, 9]);
  build(st, 10, 9, { t: 'wall' });
  run(st, 12, 0.1);
  assert.notDeepStrictEqual([Math.round(c.x), Math.round(c.y)], [10, 9], 'not stuck inside the new wall');
}
console.log('RESULT: PASS (beds, day and night, zones, bed lost)');
