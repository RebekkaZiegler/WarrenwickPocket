// THE PLAYER'S FIGURE: walks where she is sent, by the same rules as everybody: never through walls, furniture, trees or water, never slantwise.
const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), Pl = require('../js/player.js');

const W = 24, H = 16, at = (x, y) => y * W + x;
function flat() { const st = B.newState(W, H, 1); st.land = { ground: new Uint8Array(W * H).fill(Wd.GRASS), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] }; return st; }
const built = (st, x, y, c) => { st.floors[0].cells[at(x, y)] = c; st.floors[0].plan[at(x, y)] = Object.assign({}, c); };
const walk = (st, seconds) => { const seen = []; for (let t = 0; t < seconds; t += 0.05) { Pl.step(st, 0.05); seen.push([st.player.x, st.player.y]); } return seen; };

// ---- she walks to a free tile, tile by tile, and stops there
{
  const st = flat(); Pl.ensure(st, 2, 2);
  assert.ok(Pl.goTo(st, 10, 6));
  const seen = walk(st, 5);
  assert.deepStrictEqual([st.player.x, st.player.y], [10, 6]);
  assert.ok(seen.every(([x, y]) => x === Math.round(x) || y === Math.round(y)), 'never slantwise');
  assert.ok(!st.player.path.length);
}
// ---- she walks round a wall and through its door, never through the wall
{
  const st = flat(); Pl.ensure(st, 2, 2);
  for (let x = 4; x <= 12; x++) for (let y = 1; y <= 6; y++) if (x === 4 || x === 12 || y === 1 || y === 6) built(st, x, y, { t: 'wall' });
  built(st, 8, 6, { t: 'door' }); built(st, 7, 3, { t: 'item', kind: 'table' });
  assert.ok(Pl.goTo(st, 8, 3), 'to the middle of the room, through the door');
  const seen = walk(st, 8);
  assert.deepStrictEqual([st.player.x, st.player.y], [8, 3]);
  for (const [x, y] of seen) for (const a of [Math.floor(x + 1e-6), Math.ceil(x - 1e-6)]) for (const b of [Math.floor(y + 1e-6), Math.ceil(y - 1e-6)]) assert.ok(!Wd.blocked(st, at(a, b), null, 0), 'in something at ' + a + ',' + b);
}
// ---- a tap on a wall or a piece of furniture: she goes to the free tile beside it
{
  const st = flat(); Pl.ensure(st, 2, 2); built(st, 6, 2, { t: 'wall' });
  assert.ok(Pl.goTo(st, 6, 2)); walk(st, 4);
  assert.ok(Math.abs(st.player.x - 6) + Math.abs(st.player.y - 2) === 1, 'beside the wall, not in it');
}
// ---- no way: she stays; sealed in, or the goal is in the water
{
  const st = flat(); Pl.ensure(st, 2, 2);
  for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) if (x !== 2 || y !== 2) built(st, x, y, { t: 'wall' });
  assert.ok(!Pl.goTo(st, 10, 10), 'walled in');
  assert.deepStrictEqual([st.player.x, st.player.y], [2, 2]);
  const st2 = flat(); Pl.ensure(st2, 2, 2);
  for (let x = 8; x <= 14; x++) for (let y = 7; y <= 13; y++) st2.land.ground[at(x, y)] = Wd.LAKE;
  assert.ok(!Pl.goTo(st2, 11, 10), 'in the middle of a lake: no way');
  assert.ok(!Pl.goTo(st2, -1, 3) && !Pl.goTo(st2, 3, H), 'off the map');
}
// ---- somebody builds in her way: she stops on the spot instead of walking through
{
  const st = flat(); Pl.ensure(st, 2, 2); assert.ok(Pl.goTo(st, 12, 2)); walk(st, 0.5);
  built(st, 8, 2, { t: 'wall' }); const seen = walk(st, 5);
  assert.ok(st.player.x < 8, 'she did not get into the wall: ' + st.player.x);
  assert.ok(seen.every(([x]) => x < 8));
}
// ---- an old save without her, or with her standing in a tree: she is made / moved to a free tile
{
  const st = flat(); delete st.player; Pl.ensure(st, 5, 5); assert.deepStrictEqual([st.player.x, st.player.y], [5, 5]);
  st.land.tree[at(5, 5)] = 1; Pl.ensure(st, 5, 5); assert.ok(!Wd.blocked(st, at(Math.round(st.player.x), Math.round(st.player.y)), null, 0), 'moved out of the tree');
  st.player.path = [3, 4]; Pl.ensure(st, 5, 5); assert.deepStrictEqual(st.player.path, [], 'a half-walked way is not kept');
}
// ---- she is saved with the game
{
  const st = flat(); Pl.ensure(st, 7, 4); const s = JSON.parse(JSON.stringify(B.pack(st))); B.unpack(s);
  assert.deepStrictEqual([s.player.x, s.player.y], [7, 4]);
}
// ---- the picture exists
{ const Art = require('../js/art.js'); assert.ok(Art.IDS.includes('player')); }
console.log('RESULT: PASS (player figure: walks tile by tile, round walls, through doors, stops when blocked)');
