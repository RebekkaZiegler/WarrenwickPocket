const assert = require('assert');
const B = require('../js/builder.js');
const R = require('../js/rooms.js');

const st = B.newState(14, 10, 2);
// draw a room 5 x 4 with a door: nothing stands yet, the builder has to build it
for (let x = 3; x <= 7; x++) for (let y = 2; y <= 5; y++)
  if (x === 3 || x === 7 || y === 2 || y === 5) B.draw(st, 0, x, y, { t: 'wall' });
B.draw(st, 0, 5, 5, { t: 'door' });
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
B.draw(st, 1, 4, 3, { t: 'item', kind: 'bed' });
while (B.pending(st).length > 0 && t < 240) { B.step(st, 0.05); t += 0.05; }
assert.ok(st.floors[1].cells[3 * 14 + 4] && st.floors[1].cells[3 * 14 + 4].kind === 'bed', 'built on floor 2');

// erasing is a job too
B.draw(st, 0, 5, 5, null);
assert.strictEqual(B.pending(st).length, 1);
while (B.pending(st).length > 0 && t < 400) { B.step(st, 0.05); t += 0.05; }
assert.strictEqual(st.floors[0].cells[5 * 14 + 5], null, 'the door is removed');
assert.strictEqual(R.findRooms(st.floors[0]).length, 0, 'a hole in the wall: no room any more');

console.log('RESULT: PASS');

// building animation data: a wall block is worked on for a while (progress 0..1), furniture is placed quickly, completion raises an event
{
  const s2 = B.newState(10, 8, 1);
  B.draw(s2, 0, 2, 1, { t: 'wall' });
  B.draw(s2, 0, 3, 1, { t: 'item', kind: 'bed' });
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
