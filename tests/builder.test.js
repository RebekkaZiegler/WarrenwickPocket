const assert = require('assert');
const B = require('../js/builder.js');
const R = require('../js/rooms.js');

const st = B.newState(14, 10, 2);
// draw a room 5 x 4 with a door: nothing stands yet, the builder has to build it
for (let x = 3; x <= 7; x++) for (let y = 2; y <= 5; y++)
  if (x === 3 || x === 7 || y === 2 || y === 5) B.draw(st, 0, x, y, { t: 'wall' });
B.draw(st, 0, 5, 5, { t: 'door' });
assert.strictEqual(B.pending(st).length, 0, 'a draft is not an order');
for (let k = 0; k < 40; k++) B.step(st, 0.05);
assert.strictEqual(st.floors[0].cells.filter(Boolean).length, 0, 'nothing is built before Build');
assert.strictEqual(B.build(st), 14);
const total = B.pending(st).length;
assert.strictEqual(total, 14 + 0, 'the plan: 14 wall/door blocks'); // 5+5+2+2 border cells = 14, door replaces one wall
assert.strictEqual(st.floors[0].cells.filter(Boolean).length, 0, 'nothing stands before the builder works');
assert.strictEqual(R.findRooms(st.floors[0]).length, 0, 'a drawn plan is not a room yet (only what is BUILT counts)');

// one block at a time: after each BUILD_TIME at most one more block
let built = 0, t = 0, maxJump = 0;
while (B.pending(st).length > 0 && t < 120) {
  B.step(st, 0.05);
  t += 0.05;
  const n = st.floors[0].cells.filter(Boolean).length;
  maxJump = Math.max(maxJump, n - built);
  built = n;
}
assert.strictEqual(B.pending(st).length, 0, 'the builder finished (%ss)'.replace('%s', t.toFixed(1)));
assert.strictEqual(maxJump, 1, 'never two blocks at once');
assert.ok(t > total * B.BUILD_TIME, 'it takes time: at least build time x blocks');
const rooms = R.findRooms(st.floors[0]);
assert.strictEqual(rooms.length, 1, 'built: one room');
assert.strictEqual(rooms[0].doors, 1);

// second storey: the builder goes there by himself
B.draw(st, 1, 4, 3, { t: 'item', kind: 'bed' }); B.build(st);
while (B.pending(st).length > 0 && t < 240) { B.step(st, 0.05); t += 0.05; }
assert.ok(st.floors[1].cells[3 * 14 + 4] && st.floors[1].cells[3 * 14 + 4].kind === 'bed', 'built on floor 2');

// what is built cannot be deleted, only demolished by the builder; the materials go into his inventory
assert.strictEqual(B.draw(st, 0, 5, 5, null), false, 'Delete does not work on a built door');
assert.strictEqual(B.demolish(st, 0, 5, 5, true), 'marked');
assert.ok(st.floors[0].cells[5 * 14 + 5], 'marked, but standing until the builder is done');
assert.deepStrictEqual(st.builder.inv, {});
assert.strictEqual(B.pending(st).length, 1);
while (B.pending(st).length > 0 && t < 400) { B.step(st, 0.05); t += 0.05; }
assert.strictEqual(st.floors[0].cells[5 * 14 + 5], null, 'the door is removed');
assert.strictEqual(R.findRooms(st.floors[0]).length, 0, 'a hole in the wall: no room any more');
assert.deepStrictEqual(st.builder.inv, { wood: 3 }, 'the wood of the door is back');
B.draw(st, 0, 5, 5, { t: 'door' }); B.build(st);
while (B.pending(st).length > 0 && t < 500) { B.step(st, 0.05); t += 0.05; }
assert.deepStrictEqual(st.builder.inv, {}, 'building again uses what he carries');

console.log('RESULT: PASS');

// building animation data: a wall block is worked on for a while (progress 0..1), furniture is placed quickly, completion raises an event
{
  const s2 = B.newState(10, 8, 1);
  B.draw(s2, 0, 2, 1, { t: 'wall' });
  B.draw(s2, 0, 3, 1, { t: 'item', kind: 'bed' }); B.build(s2);
  let sawMid = false, t2 = 0, wallEnd = 0, bedEnd = 0;
  while (B.pending(s2).length && t2 < 60) {
    B.step(s2, 0.05); t2 += 0.05;
    if (s2.work && !s2.work.cell.kind && s2.work.p > 0.2 && s2.work.p < 0.9) sawMid = true;
    for (const e of s2.events) { if (e.cell && e.cell.t === 'wall' && !wallEnd) wallEnd = t2; if (e.cell && e.cell.kind === 'bed' && !bedEnd) bedEnd = t2; }
  }
  assert.ok(sawMid, 'the wall is seen half built (progress between 0 and 1)');
  assert.strictEqual(s2.events.length, 2, 'one event per finished block');
  assert.ok(B.workTime({ t: 'wall' }) > B.workTime({ t: 'item', kind: 'bed' }) * 2, 'walls take much longer than placing furniture');
  assert.strictEqual(s2.work, null, 'no work left');
}
console.log('RESULT: PASS (animation)');

// the builder stands NEXT to the block he works on, never on a wall / window / door (he must not float on top of the walls)
{
  const B = require('../js/builder.js');
  const st = B.newState(12, 14, 1);
  for (let x = 2; x <= 8; x++) for (let y = 3; y <= 9; y++) if (x === 2 || x === 8 || y === 3 || y === 9) B.draw(st, 0, x, y, { t: 'wall' });
  B.draw(st, 0, 5, 9, { t: 'door' }); B.draw(st, 0, 4, 6, { t: 'item', kind: 'bed' }); B.draw(st, 0, 5, 8, { t: 'item', kind: 'stove' });
  const solid = (x, y) => { const c = st.floors[0].cells[y * 12 + x], p = st.floors[0].plan[y * 12 + x]; return (c && c.t !== 'item') || (p && p.t !== 'item'); };
  B.build(st);
  let n = 0, onWall = 0;
  while (B.pending(st).length && n++ < 20000) { B.step(st, 0.05); if (st.work && solid(Math.round(st.builder.x), Math.round(st.builder.y))) onWall++; }
  assert.strictEqual(B.pending(st).length, 0, 'everything is built');
  assert.strictEqual(onWall, 0, 'while working he never stands on a wall block');
  assert.ok(!solid(Math.round(st.builder.x), Math.round(st.builder.y)), 'at rest he stands on free ground');
  console.log('RESULT: PASS (builder stands beside the block)');
}

// COLLISION: one thing per tile, a bed fills two tiles, Delete works on both of them
{
  const st = B.newState(6, 6, 1), P = () => st.floors[0].plan, bed = { t: 'item', kind: 'bed' }, wall = { t: 'wall' };
  assert.strictEqual(B.draw(st, 0, 2, 1, wall), true);
  assert.strictEqual(B.draw(st, 0, 2, 2, bed), false, 'the head of the bed would be in the wall');
  assert.strictEqual(P()[2 * 6 + 2], null);
  assert.strictEqual(B.draw(st, 0, 2, 0, bed), false, 'no room above the top row');
  assert.strictEqual(B.draw(st, 0, 2, 1, { t: 'item', kind: 'chair' }), false, 'no furniture on a wall');
  assert.strictEqual(B.draw(st, 0, 2, 4, bed), true);
  assert.strictEqual(B.draw(st, 0, 2, 4, bed), true, 'the same again (a finger resting) is fine');
  assert.strictEqual(B.draw(st, 0, 2, 3, wall), false, 'no wall through the head of a bed');
  assert.strictEqual(B.draw(st, 0, 2, 5, bed), false, 'no second bed overlapping');
  assert.strictEqual(B.draw(st, 0, 2, 4, wall), false, 'a wall does not silently replace furniture');
  assert.strictEqual(B.draw(st, 0, 2, 1, { t: 'window' }), true, 'a window replaces a wall');
  B.draw(st, 0, 2, 3, null);
  assert.strictEqual(P()[4 * 6 + 2], null, 'Delete on the head removes the whole bed');
}
console.log('RESULT: PASS (collision, delete)');

// ORDERS: a draft is free to change; ordered and built things are locked; demolish cancels an open order or marks a standing thing
{
  const st = B.newState(8, 8, 1), fl = st.floors[0], wall = { t: 'wall' }, bed = { t: 'item', kind: 'bed' };
  const run = () => { for (let n = 0; n < 4000 && B.pending(st).length; n++) B.step(st, 0.05); };
  B.draw(st, 0, 2, 2, wall);
  assert.strictEqual(B.draw(st, 0, 2, 2, null), true, 'a draft can be deleted'); assert.strictEqual(B.drafts(st).length, 0);
  B.draw(st, 0, 2, 2, wall);
  assert.strictEqual(B.demolish(st, 0, 2, 2, true), null, 'nothing to demolish in a draft');
  B.build(st);
  assert.strictEqual(B.draw(st, 0, 2, 2, null), false, 'an order cannot be deleted');
  assert.strictEqual(B.draw(st, 0, 2, 2, { t: 'door' }), false, 'nor changed');
  assert.strictEqual(B.demolish(st, 0, 2, 2, true), 'cancelled'); assert.ok(!fl.plan[2 * 8 + 2] && !B.pending(st).length);
  B.draw(st, 0, 4, 5, bed); B.build(st); run();
  assert.strictEqual(B.draw(st, 0, 4, 4, wall), false, 'no wall into the head of a built bed');
  assert.strictEqual(B.demolish(st, 0, 4, 4, true), 'marked', 'demolish works on the head of the bed too');
  assert.strictEqual(B.draw(st, 0, 4, 5, { t: 'item', kind: 'chair' }), false, 'not free before it is torn down');
  assert.strictEqual(B.demolish(st, 0, 4, 5, false), null, 'dragging does not take the mark back');
  assert.strictEqual(B.demolish(st, 0, 4, 5, true), 'cancelled', 'a second tap does'); assert.ok(!B.pending(st).length && fl.plan[5 * 8 + 4]);
  B.demolish(st, 0, 4, 5, true); run();
  assert.deepStrictEqual(st.builder.inv, { wood: 3, cloth: 2 }); assert.strictEqual(fl.cells[5 * 8 + 4], null);
  assert.strictEqual(B.draw(st, 0, 4, 5, wall), true, 'free again');
}
console.log('RESULT: PASS (build button, demolish, materials)');

// MOVE: drafts and open orders move at once; a built piece is carried by the builder; nothing is gained or lost
{
  const st = B.newState(10, 10, 1), fl = st.floors[0], at = (x, y) => y * 10 + x, bed = { t: 'item', kind: 'bed' }, chair = { t: 'item', kind: 'chair' };
  const run = () => { for (let n = 0; n < 4000 && B.pending(st).length; n++) B.step(st, 0.05); };
  const count = (kind) => fl.cells.filter((c) => c && c.kind === kind).length;
  B.draw(st, 0, 2, 2, { t: 'wall' }); assert.strictEqual(B.movable(st, 0, 2, 2), -1, 'walls cannot be moved');
  B.draw(st, 0, 4, 5, chair);
  assert.strictEqual(B.move(st, 0, at(4, 5), 2, 2), false, 'not onto a wall');
  assert.strictEqual(B.move(st, 0, at(4, 5), 6, 5), true);
  assert.ok(fl.plan[at(6, 5)] && !fl.plan[at(4, 5)] && !B.pending(st).length, 'a draft stays a draft');
  B.build(st); run(); st.builder.inv = {};
  // built: carried
  assert.strictEqual(B.move(st, 0, at(6, 5), 8, 8), true);
  assert.strictEqual(B.drafts(st).length, 0, 'no Build needed');
  let both = 0; for (let n = 0; n < 4000 && B.pending(st).length; n++) { B.step(st, 0.05); if (count('chair') > 1) both++; }
  assert.strictEqual(both, 0, 'never two chairs: first taken away, then set down');
  assert.ok(fl.cells[at(8, 8)] && count('chair') === 1); assert.deepStrictEqual(st.builder.inv, {}, 'no materials gained or lost');
  // carried back before the builder arrives
  B.move(st, 0, at(8, 8), 1, 8); assert.strictEqual(B.move(st, 0, at(1, 8), 8, 8), true);
  assert.ok(!B.pending(st).length && fl.plan[at(8, 8)] && !fl.plan[at(1, 8)] && !Object.keys(fl.after).length);
  // a second move before he arrives, then cancelled with Demolish on the NEW place, or on the OLD one
  for (const end of [[3, 3], [8, 8]]) {
    B.move(st, 0, at(8, 8), 1, 8); B.move(st, 0, at(1, 8), 3, 3);
    assert.strictEqual(B.demolish(st, 0, end[0], end[1], true), 'cancelled');
    assert.ok(!B.pending(st).length && fl.plan[at(8, 8)] && !fl.plan[at(3, 3)] && !Object.keys(fl.after).length, 'the whole move is off');
  }
  // a built bed one tile further down: its new place overlaps its old one
  B.draw(st, 0, 4, 4, bed); B.build(st); run(); st.builder.inv = {};
  assert.strictEqual(B.movable(st, 0, 4, 3), at(4, 4), 'a bed can be taken at its head');
  assert.strictEqual(B.move(st, 0, at(4, 4), 4, 5), true); run();
  assert.ok(fl.cells[at(4, 5)] && !fl.cells[at(4, 4)] && count('bed') === 1); assert.deepStrictEqual(st.builder.inv, {});
}
console.log('RESULT: PASS (move furniture)');

// MOVE cancelled half way: the piece is already taken away, Demolish on the new place only cancels setting it down
{
  const st = B.newState(10, 10, 1), fl = st.floors[0], from = 5 * 10 + 2, to = 8 * 10 + 8;
  B.draw(st, 0, 2, 5, { t: 'item', kind: 'chair' }); B.build(st);
  for (let n = 0; n < 4000 && B.pending(st).length; n++) B.step(st, 0.05);
  st.builder.inv = {};
  B.move(st, 0, from, 8, 8);
  for (let n = 0; n < 4000 && fl.cells[from]; n++) B.step(st, 0.01);
  assert.ok(!fl.cells[from] && !fl.cells[to], 'he is carrying it');
  assert.strictEqual(B.demolish(st, 0, 8, 8, true), 'cancelled');
  for (let n = 0; n < 400; n++) B.step(st, 0.05);
  assert.ok(!fl.cells[from] && !fl.cells[to] && !fl.plan[from] && !fl.plan[to] && !B.pending(st).length && !Object.keys(fl.after).length, 'nothing is set down, nothing is left over');
  assert.deepStrictEqual(st.builder.inv, { wood: 1 }, 'the materials stay with him');
}
console.log('RESULT: PASS (move cancelled half way)');
