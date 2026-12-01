// NOBODY WALKS THROUGH ANYTHING: builder, residents and guests, looked at in every single frame.
const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js');

const W = 20, H = 16, at = (x, y) => y * W + x;
function flat() { const st = B.newState(W, H, 1); st.land = { ground: new Uint8Array(W * H).fill(Wd.GRASS), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] }; return st; }
const built = (st, x, y, c) => { st.floors[0].cells[at(x, y)] = c; st.floors[0].plan[at(x, y)] = c ? Object.assign({}, c) : null; };
const draw = (st, x, y, c) => assert.ok(B.draw(st, 0, x, y, c), 'can draw at ' + x + ',' + y);
const item = (kind) => ({ t: 'item', kind });

// what is solid, written down here on its own (not taken from the game code): walls, windows, furniture one cannot step on,
// BOTH tiles of a bed, trees, rock, and water without a bridge
function solid(st, i, bedAllowed) {
  const c = st.floors[0].cells[i], south = st.floors[0].cells[i + W];
  if (c && (c.t === 'wall' || c.t === 'window')) return 'a ' + c.t;
  if (c && c.t === 'item' && !['rug', 'chair', 'stool', 'armchair', 'bench'].includes(c.kind) && i !== bedAllowed) return 'a ' + c.kind;
  if (south && south.kind === 'bed' && i + W !== bedAllowed) return 'the head of a bed';
  if (st.land.tree[i]) return 'a tree';
  if (Wd.isRock(st.land.ground[i])) return 'rock';
  if (Wd.isWater(st.land.ground[i]) && !(c && c.t === 'bridge')) return 'water';
  return null;
}
// a mover between two tiles touches both; it never moves slantwise (that would cut corners)
function check(st, m, who, bed, problems) {
  const off = (v) => Math.abs(v - Math.round(v)) > 1e-6;
  if (off(m.x) && off(m.y)) problems.add(who + ' moves slantwise at ' + m.x.toFixed(2) + ',' + m.y.toFixed(2));
  for (const x of [Math.floor(m.x + 1e-6), Math.ceil(m.x - 1e-6)]) for (const y of [Math.floor(m.y + 1e-6), Math.ceil(m.y - 1e-6)]) {
    const what = solid(st, at(x, y), bed);
    if (what) problems.add(who + ' is in ' + what + ' at ' + x + ',' + y);
  }
}
const none = (problems) => assert.strictEqual(problems.size, 0, [...problems].slice(0, 6).join('; '));
function build(st, seconds) {
  const problems = new Set();
  for (let n = 0; n < (seconds || 400) / 0.05 && B.pending(st).length; n++) { B.step(st, 0.05); check(st, st.builder, 'the builder', null, problems); }
  return problems;
}

// ================ the builder: round the walls and through the door, never through them
{
  const st = flat(); st.builder.x = 1; st.builder.y = 1;
  for (let x = 6; x <= 12; x++) for (let y = 4; y <= 10; y++) if (x === 6 || x === 12 || y === 4 || y === 10) built(st, x, y, { t: x === 9 && y === 10 ? 'door' : 'wall' });
  draw(st, 9, 6, item('table')); B.build(st);
  none(build(st));
  assert.ok(st.floors[0].cells[at(9, 6)], 'he gets in through the door and sets up the table');
}
// ---- round a lake, and over a river only where there is a bridge
{
  const st = flat(); st.builder.x = 2; st.builder.y = 7;
  for (let y = 0; y < H; y++) st.land.ground[at(9, y)] = st.land.ground[at(10, y)] = Wd.RIVER;
  draw(st, 15, 7, { t: 'wall' }); B.build(st);
  for (let n = 0; n < 400; n++) B.step(st, 0.05);
  assert.ok(!st.floors[0].cells[at(15, 7)] && st.builder.x < 9, 'without a bridge he cannot get across');
  assert.strictEqual(st.stuck, 1, 'and the game knows that he cannot get there');
  draw(st, 9, 12, { t: 'bridge' }); draw(st, 10, 12, { t: 'bridge' }); B.build(st);
  none(build(st));
  assert.ok(st.floors[0].cells[at(15, 7)], 'over the new bridge he gets there');
  assert.ok(!st.stuck);
}
// ---- a whole house in the open: he does not wall himself in, and gets everything done
for (const [bx, by] of [[8, 7], [1, 1], [18, 14], [10, 9]]) {
  const st = flat(); st.builder.x = bx; st.builder.y = by; // also when he starts in the middle of the house to be
  for (let x = 5; x <= 13; x++) for (let y = 3; y <= 11; y++) if (x === 5 || x === 13 || y === 3 || y === 11) draw(st, x, y, { t: x === 9 && y === 11 ? 'door' : x === 7 && y === 3 ? 'window' : 'wall' });
  draw(st, 6, 5, item('bed')); draw(st, 10, 6, item('stove')); draw(st, 8, 8, item('table')); draw(st, 12, 9, item('plant'));
  B.build(st);
  none(build(st));
  assert.strictEqual(B.pending(st).length, 0, 'starting at ' + bx + ',' + by + ': everything is built (' + B.pending(st).length + ' left)');
}
// ---- two houses wall to wall, with beds on both sides of the double wall: nothing is walled in before it is built
{
  const st = flat(); st.builder.x = 1; st.builder.y = 1;
  const box = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) B.draw(st, 0, x, y, { t: 'wall' }); };
  const d = (x, y, c) => B.draw(st, 0, x, y, c);
  box(0, 1, 4, 6); box(4, 1, 8, 6); d(2, 6, { t: 'door' }); d(4, 3, { t: 'door' }); d(2, 3, item('tavernbar')); d(5, 3, item('bed')); d(7, 3, item('bed'));
  box(0, 8, 5, 13); d(2, 8, { t: 'door' }); d(1, 10, item('townhall'));
  box(6, 8, 11, 13); d(8, 8, { t: 'door' }); [7, 8, 9, 10].forEach((x) => d(x, 11, item('bed')));
  box(9, 1, 11, 6); d(10, 6, { t: 'door' }); d(10, 3, item('bed')); d(4, 11, item('bed'));
  B.build(st); none(build(st, 600));
  assert.strictEqual(B.pending(st).length, 0, 'left over: ' + B.pending(st).map((p) => p.x + ',' + p.y).join(' '));
}
// ---- a room without any door: he does not lock himself in
{
  const st = flat(); st.builder.x = 9; st.builder.y = 7;
  for (let x = 7; x <= 11; x++) for (let y = 5; y <= 9; y++) if (x === 7 || x === 11 || y === 5 || y === 9) draw(st, x, y, { t: 'wall' });
  B.build(st); none(build(st));
  const bx = Math.round(st.builder.x), by = Math.round(st.builder.y);
  assert.ok(!(bx > 7 && bx < 11 && by > 5 && by < 9), 'he ends outside the closed walls, not inside (' + bx + ',' + by + ')');
}
// ---- in a forest: round the trees; trees are felled from beside them
{
  const st = flat(); st.builder.x = 1; st.builder.y = 8;
  for (let x = 4; x <= 14; x += 2) for (let y = 1; y <= 14; y += 2) st.land.tree[at(x, y)] = 1;
  draw(st, 16, 8, { t: 'wall' }); draw(st, 8, 7, { t: 'wall' }); B.build(st);
  none(build(st));
  assert.strictEqual(B.pending(st).length, 0);
}
// ---- walls drawn through a wood: trees which only stand in his way are felled; nothing else is walked through
{
  const st = flat(); st.builder.x = 1; st.builder.y = 8;
  for (let x = 8; x <= 17; x++) for (let y = 2; y <= 13; y++) st.land.tree[at(x, y)] = 1; // a solid block of forest
  draw(st, 12, 8, { t: 'wall' }); B.build(st); // right in the middle of it
  none(build(st));
  assert.strictEqual(B.pending(st).length, 0, 'he cuts his way to the wall');
  const felled = Object.keys(st.felled).length;
  assert.ok(felled >= 4 && felled <= 8, 'only a way through, not the whole forest (' + felled + ' trees)');
}
// ---- a builder who is standing inside something (an old save, a wall set around him) steps out onto free ground
{
  const st = flat(); st.builder.x = 9; st.builder.y = 7; st.land.ground[at(9, 7)] = Wd.LAKE; draw(st, 15, 7, { t: 'wall' }); B.build(st);
  B.step(st, 0.05);
  assert.strictEqual(solid(st, at(Math.round(st.builder.x), Math.round(st.builder.y))), null);
}

// ================ residents and guests: several days with walls, beds, furniture, trees, water and a bridge
for (const seed of [1, 2, 3, 4]) {
  const st = flat(); st.seed = seed; P.init(st);
  for (let x = 2; x <= 10; x++) for (let y = 2; y <= 8; y++) if (x === 2 || x === 10 || y === 2 || y === 8) built(st, x, y, { t: (x === 6 && y === 8) ? 'door' : 'wall' });
  for (let y = 3; y <= 7; y++) built(st, 6, y, { t: y === 6 ? 'door' : 'wall' });
  built(st, 3, 4, item('bed')); built(st, 5, 4, item('bed')); built(st, 3, 7, item('house')); built(st, 8, 4, item('townhall')); built(st, 9, 6, item('chair')); built(st, 7, 5, item('table'));
  for (const [x, y] of [[13, 3], [13, 6], [15, 10], [4, 12]]) st.land.tree[at(x, y)] = 1;
  for (let x = 0; x < W; x++) st.land.ground[at(x, 11)] = Wd.RIVER; built(st, 12, 11, { t: 'bridge' });
  const rooms = R.findRooms(st.floors[0]);
  for (const [x, y] of [[7, 13], [14, 5], [1, 9]]) st.citizens.push(P.person(st, { x, y }));
  const problems = new Set();
  let hour = 7;
  for (let n = 0; n < 3 * 24 * 8 / 0.05; n++) {
    hour = (hour + 0.05 / 8) % 24;
    if (n % 997 === 500) for (const c of st.citizens) if (c.path.length) { c.path = []; c.goal = null; c.wait = 0; } // change of mind in the middle of a step
    C.update(st, rooms, 0.05, hour);
    for (const c of st.citizens) check(st, c, c.name, C.bedOf(c), problems);
  }
  none(problems);
}
// ---- the bridge somebody stands on is torn down: they do not stay on the water
{
  const st = flat(); P.init(st);
  for (let x = 0; x < W; x++) st.land.ground[at(x, 11)] = Wd.RIVER; built(st, 12, 11, { t: 'bridge' });
  const c = P.person(st, { x: 12, y: 11, wait: 99 }); st.citizens.push(c);
  built(st, 12, 11, null);
  C.update(st, [], 0.05, 12);
  assert.strictEqual(solid(st, at(Math.round(c.x), Math.round(c.y))), null, 'they stand on dry ground again');
}
console.log('RESULT: PASS (nobody walks through anything)');
