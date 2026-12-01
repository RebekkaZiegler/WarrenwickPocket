// THE BUILDER HAS A DAY LIKE EVERYBODY: at night he stops working, walks to his bed (never through anything), sleeps, gets up
// in the morning and goes on with his work. The test runs his day the way the game does: builder.js only while he is not resting.
const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js');
const W = 20, H = 14, at = (x, y) => y * W + x;
function flat() { const st = B.newState(W, H, 1); st.land = { ground: new Uint8Array(W * H).fill(Wd.GRASS), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] }; st.builder.sleeps = true; return st; }
const built = (st, x, y, c) => { st.floors[0].cells[at(x, y)] = c; st.floors[0].plan[at(x, y)] = Object.assign({}, c); };
function house(st) { // x 2..8, y 2..7, door at the bottom, one bed
  for (let x = 2; x <= 8; x++) for (let y = 2; y <= 7; y++) if (x === 2 || x === 8 || y === 2 || y === 7) built(st, x, y, { t: x === 5 && y === 7 ? 'door' : 'wall' });
  built(st, 3, 4, { t: 'item', kind: 'bed' }); built(st, 7, 4, { t: 'item', kind: 'house' });
}
let problems = [];
function run(st, from, hours) { // as the game: the clock, the people, and the builder only while he is awake
  let hour = from;
  for (let n = 0; n < Math.round(hours * 8 / 0.05); n++) {
    hour = (hour + 0.05 / 8) % 24;
    C.update(st, R.findRooms(st.floors[0]), 0.05, hour);
    if (!st.builder.resting) B.step(st, 0.05);
    const b = st.builder;
    for (const x of [Math.floor(b.x + 1e-6), Math.ceil(b.x - 1e-6)]) for (const y of [Math.floor(b.y + 1e-6), Math.ceil(b.y - 1e-6)]) { const c = st.floors[0].cells[at(x, y)]; if (c && (c.t === 'wall' || c.t === 'window')) problems.push('in a wall at ' + x + ',' + y); }
  }
}

// ---- with a bed: in the evening to bed, no work at night, up and at work again in the morning
{
  const st = flat(); house(st); st.builder.x = 15; st.builder.y = 11;
  for (let x = 11; x <= 17; x++) B.draw(st, 0, x, 3, { t: 'wall' });
  run(st, 20.9, 3);
  assert.strictEqual(st.builder.state, 'asleep', 'asleep by midnight (' + st.builder.state + ')');
  assert.deepStrictEqual([st.builder.x, st.builder.y], [3, 4], 'in the bed');
  assert.strictEqual(st.builder.bed, at(3, 4));
  B.build(st); // ordered in the middle of the night
  run(st, 23.9, 5.9);
  assert.strictEqual(B.pending(st).length, 7, 'nothing is built at night');
  assert.strictEqual(st.builder.state, 'asleep');
  run(st, 5.9, 6);
  assert.strictEqual(st.builder.resting, false);
  assert.strictEqual(B.pending(st).length, 0, 'in the morning he builds it');
}
// ---- he leaves the work in the middle when night falls, and takes it up again
{
  const st = flat(); house(st); st.builder.x = 14; st.builder.y = 10;
  for (let x = 10; x <= 18; x++) for (let y = 1; y <= 5; y += 2) B.draw(st, 0, x, y, { t: 'wall' });
  B.build(st);
  run(st, 20.5, 0.6);
  const left = B.pending(st).length;
  assert.ok(left > 0, 'not done yet at 21:06');
  run(st, 21.1, 6);
  assert.strictEqual(B.pending(st).length, left, 'no block more at night');
  assert.strictEqual(st.builder.state, 'asleep');
  run(st, 6.1, 10);
  assert.strictEqual(B.pending(st).length, 0);
}
// ---- without any bed he still stops and sleeps, where he is; one bed for him and a settler: it is his
{
  const st = flat(); st.builder.x = 14; st.builder.y = 10;
  run(st, 20.9, 2);
  assert.strictEqual(st.builder.state, 'camping');
  house(st); P.init(st); st.citizens.push(P.person(st, { x: 10, y: 10 }));
  C.assign(st, R.findRooms(st.floors[0]));
  assert.ok(st.builder.bed === at(3, 4) && st.citizens[0].bed === null, 'the first bed is the builder\'s');
  assert.strictEqual(C.assign(st, R.findRooms(st.floors[0])).length, 0, 'it does not count as free');
}
assert.deepStrictEqual(problems.slice(0, 3), [], 'never inside a wall');
console.log('RESULT: PASS (the builder sleeps at night and works by day)');
