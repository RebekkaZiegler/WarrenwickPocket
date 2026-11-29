const assert = require('assert');
const C = require('../js/citizens.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');

const W = 14, H = 12, at = (x, y) => y * W + x;
function build(st, x, y, cell) { const f = st.floors[0]; f.cells[at(x, y)] = cell ? Object.assign({}, cell) : null; f.plan[at(x, y)] = cell ? Object.assign({}, cell) : null; }
function box(st, x0, y0, x1, y1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) build(st, x, y, { t: 'wall' }); }
const bed = { t: 'item', kind: 'bed' }, door = { t: 'door' };
// let the clock run like in the game: one game hour = 8 seconds
function run(st, from, hours, each) {
  let hour = from;
  for (let n = 0; n < Math.round(hours * 8 / 0.05); n++) {
    const prev = hour; hour = (hour + 0.05 / 8) % 24;
    C.update(st, R.findRooms(st.floors[0]), 0.05, hour, prev);
    if (each) each(hour);
  }
  return hour;
}

// ---- a house with one bed: nobody before 06:00, one resident then
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed);
  run(st, 12, 16);                       // 12:00 -> 04:00
  assert.strictEqual((st.citizens || []).length, 0, 'nobody moves in before the morning');
  run(st, 4, 4);                         // over 06:00
  assert.strictEqual(st.citizens.length, 1, 'one resident moved in at 06:00');
  const c = st.citizens[0];
  assert.strictEqual(c.bed, at(2, 3));
  run(st, 8, 48);                        // two more mornings
  assert.strictEqual(st.citizens.length, 1, 'one bed per person: no second resident');
}
// ---- no door, or a bed outside: no home
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 2, 3, bed); build(st, 10, 9, bed);
  run(st, 4, 4);
  assert.strictEqual(st.citizens.length, 0, 'a bed without a closed room with a door is no home');
}
// ---- two beds: one new resident per morning
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed); build(st, 5, 3, bed);
  run(st, 4, 4); assert.strictEqual(st.citizens.length, 1);
  run(st, 8, 24); assert.strictEqual(st.citizens.length, 2);
  assert.notStrictEqual(st.citizens[0].bed, st.citizens[1].bed);
}
// ---- the day: asleep in their own bed at night, up and walking by day, never on walls
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed);
  run(st, 5, 2);
  const c = st.citizens[0], seen = new Set();
  let inWall = 0;
  run(st, 7, 13, () => { const cell = st.floors[0].cells[at(Math.round(c.x), Math.round(c.y))]; if (cell && (cell.t === 'wall' || cell.t === 'window')) inWall++; seen.add(at(Math.round(c.x), Math.round(c.y))); });
  assert.ok(seen.size > 6, 'walks around by day (' + seen.size + ' tiles)');
  assert.strictEqual(inWall, 0, 'never walks through a wall');
  run(st, 20, 3);                        // 23:00
  assert.strictEqual(c.state, 'asleep'); assert.strictEqual(at(c.x, c.y), c.bed, 'in their own bed');
  run(st, 23, 8);                        // 07:00
  assert.notStrictEqual(c.state, 'asleep'); assert.notStrictEqual(at(Math.round(c.x), Math.round(c.y)), c.bed, 'out of bed in the morning');
}
// ---- ZONES: tavern (public) + the keeper's private room; a neighbour may enter the tavern, never the private room
{
  const st = B.newState(W, H, 1);
  box(st, 0, 1, 4, 6); box(st, 4, 1, 8, 6);   // left: tavern, right: private room of the keeper
  build(st, 2, 6, door); build(st, 4, 3, door); build(st, 6, 3, bed);
  box(st, 9, 1, 13, 6); build(st, 11, 6, door); build(st, 11, 3, bed); // the neighbour's house
  let rooms = R.findRooms(st.floors[0]);
  C.update(st, rooms, 0, 5.9, 5.9); C.morning(st, rooms); C.morning(st, rooms);
  const keeper = st.citizens.find((c) => c.bed === at(6, 3)), neighbour = st.citizens.find((c) => c.bed === at(11, 3));
  assert.ok(keeper && neighbour);
  const m = C.map(st, rooms);
  assert.ok(C.mayEnter(st, rooms, m, keeper, at(6, 4)), 'the keeper uses the private room');
  assert.ok(C.mayEnter(st, rooms, m, neighbour, at(2, 3)), 'the neighbour may visit the tavern');
  assert.ok(!C.mayEnter(st, rooms, m, neighbour, at(6, 4)), 'but not the private room');
  const seenN = new Set(), seenK = new Set(), roomOfTile = (c) => m.roomAt.get(at(Math.round(c.x), Math.round(c.y)));
  run(st, 7, 13, () => { seenN.add(roomOfTile(neighbour)); seenK.add(roomOfTile(keeper)); });
  assert.ok(!seenN.has(m.roomAt.get(at(6, 4))), 'in a whole day the neighbour never enters the private room');
  assert.ok(seenN.has(m.roomAt.get(at(2, 3))), 'but does visit the tavern');
  assert.ok(!seenK.has(m.roomAt.get(at(11, 4))), 'the neighbour has a private bedroom too: the keeper stays out');
  run(st, 20, 4);
  assert.ok(keeper.state === 'asleep' && neighbour.state === 'asleep', 'both reach their beds');
}
// ---- the bed is demolished: homeless; a new bed: they take it, and nobody else moves in before that
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed);
  run(st, 4, 4);
  const c = st.citizens[0];
  run(st, 8, 15);                        // 23:00, asleep
  build(st, 2, 3, null);
  run(st, 23, 1);
  assert.ok(c.bed === null && c.state !== 'asleep', 'no bed, no sleep');
  build(st, 5, 3, bed);
  run(st, 0, 3);
  assert.ok(c.bed === at(5, 3) && c.state === 'asleep', 'takes the new bed and goes to sleep');
}
// ---- walled in: says so instead of walking through walls; a wall built onto someone moves them aside
{
  const st = B.newState(W, H, 1);
  box(st, 1, 1, 6, 6); build(st, 3, 6, door); build(st, 2, 3, bed);
  run(st, 5, 2);
  const c = st.citizens[0];
  c.x = 10; c.y = 9; c.path = []; c.goal = null;
  build(st, 3, 6, door); for (const [x, y] of [[9, 9], [11, 9], [10, 8], [10, 10]]) build(st, x, y, { t: 'wall' });
  run(st, 21.5, 1);
  assert.strictEqual(c.state, 'cannot reach the bed'); assert.deepStrictEqual([c.x, c.y], [10, 9]);
  build(st, 10, 9, { t: 'wall' });
  run(st, 12, 0.1);
  assert.notDeepStrictEqual([Math.round(c.x), Math.round(c.y)], [10, 9], 'not stuck inside the new wall');
}
console.log('RESULT: PASS (residents: move-in, one bed each, day and night, zones, bed lost)');
