const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js');
const W = Wd.W, H = Wd.H, at = (x, y) => y * W + x;

// ================ the map: five biomes, sea around it, rivers, lakes, forests, mountains; who may touch whom
{
  const m = Wd.generate(4), again = Wd.generate(4);
  assert.ok(m.ground.every((g, i) => g === again.ground[i]) && m.tree.every((t, i) => t === again.tree[i]), 'the same seed gives the same world');
  const count = (f) => { let n = 0; for (let i = 0; i < W * H; i++) if (f(i)) n++; return n; };
  for (let b = 0; b < 5; b++) assert.ok(count((i) => m.biome[i] === b && m.ground[i] >= Wd.SAND) > 2000, 'much land in the ' + Wd.BIOMES[b]);
  for (const g of [Wd.SEA, Wd.RIVER, Wd.LAKE, Wd.ICE, Wd.ROCK, Wd.PEAK]) assert.ok(count((i) => m.ground[i] === g) > 50, 'there is ' + Wd.GROUND[g]);
  for (let x = 0; x < W; x++) assert.ok(m.ground[at(x, 0)] <= Wd.ICE && m.ground[at(x, H - 1)] <= Wd.ICE, 'sea along the map edge');
  // snow touches only tundra and water; rainforest only desert, temperate and water
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) for (const j of [at(x + 1, y), at(x, y + 1)]) {
    const i = at(x, y); if (m.ground[i] <= Wd.ICE || m.ground[j] <= Wd.ICE) continue;
    const pair = [m.biome[i], m.biome[j]];
    if (pair.includes(Wd.SNOW)) assert.ok(pair.every((b) => b === Wd.SNOW || b === Wd.TUNDRA), 'snow next to ' + pair);
    if (pair.includes(Wd.RAINFOREST)) assert.ok(!pair.includes(Wd.TUNDRA), 'rainforest next to tundra');
  }
  const share = (b, f) => count((i) => m.biome[i] === b && m.ground[i] > Wd.ICE && f(i)) / count((i) => m.biome[i] === b && m.ground[i] > Wd.ICE);
  const forest = (b) => share(b, (i) => m.tree[i] > 0);
  assert.ok(forest(Wd.RAINFOREST) > forest(Wd.TEMPERATE) && forest(Wd.TEMPERATE) > forest(Wd.TUNDRA) && forest(Wd.TUNDRA) > forest(Wd.DESERT), 'rainforest densest, then temperate, tundra, desert');
  assert.strictEqual(forest(Wd.SNOW), 0, 'no trees in the snow');
  assert.ok(count((i) => m.biome[i] === Wd.DESERT && m.tree[i] === Wd.PALM) > 5, 'palms at the oases');
  assert.ok(count((i) => m.tree[i] > 0 && m.ground[i] !== Wd.GRASS && m.biome[i] !== Wd.DESERT && m.biome[i] !== Wd.RAINFOREST) === 0, 'trees grow on grass');
  assert.ok(count((i) => m.tree[i] > 0 && (m.ground[i] <= Wd.ICE || m.ground[i] >= Wd.ROCK)) === 0, 'no trees in water or on bare rock');
  const waterOf = (b) => count((i) => m.biome[i] === b && (m.ground[i] === Wd.RIVER || m.ground[i] === Wd.LAKE)) / count((i) => m.biome[i] === b && m.ground[i] > 1);
  assert.ok(waterOf(Wd.DESERT) < 0.03 && waterOf(Wd.DESERT) > 0 && waterOf(Wd.TEMPERATE) > 0.03, 'the desert is dry, but not without water');
  for (let y = -11; y <= 11; y++) for (let x = -10; x <= 10; x++) { const i = at(Wd.START.x + x, Wd.START.y + y); assert.ok(m.ground[i] === Wd.GRASS && !m.tree[i], 'the building ground at the start is a clear meadow'); }
}

// ---- helpers: a small piece of flat world, with nature put where the test wants it
function flat() {
  const st = B.newState(20, 14, 1);
  st.land = { ground: new Uint8Array(280).fill(Wd.GRASS), tree: new Uint8Array(280), biome: new Uint8Array(280), tint: [] };
  return st;
}
const q = (x, y) => y * 20 + x;
const work = (st) => { let n = 0; while (B.pending(st).length && n++ < 20000) B.step(st, 0.05); assert.strictEqual(B.pending(st).length, 0, 'the builder finishes'); };

// ================ building: not on water or rock; a bridge only on water; trees are felled first, the wood goes to the builder
{
  const st = flat();
  st.land.ground[q(5, 5)] = Wd.RIVER; st.land.ground[q(6, 5)] = Wd.ROCK; st.land.ground[q(7, 5)] = Wd.ICE;
  for (const x of [5, 6, 7]) assert.strictEqual(B.draw(st, 0, x, 5, { t: 'wall' }), false, 'no wall on water, rock or ice');
  assert.strictEqual(B.draw(st, 0, 5, 5, { t: 'bridge' }), true, 'a bridge on the river');
  assert.strictEqual(B.draw(st, 0, 3, 5, { t: 'bridge' }), false, 'no bridge on dry land');
  assert.strictEqual(B.draw(st, 0, 6, 5, { t: 'bridge' }), false, 'no bridge on rock');
  st.land.tree[q(10, 8)] = 1; st.land.tree[q(12, 7)] = 3;
  assert.strictEqual(B.draw(st, 0, 10, 8, { t: 'wall' }), true, 'one may draw onto a tree');
  assert.strictEqual(B.draw(st, 0, 12, 8, { t: 'item', kind: 'bed' }), true);
  assert.strictEqual(st.land.tree[q(10, 8)], 1, 'drawing fells nothing');
  B.build(st);
  B.step(st, 0.05); work(st);
  assert.ok(st.land.tree[q(10, 8)] === 0 && st.land.tree[q(12, 7)] === 0, 'both trees are felled (also the one under the head of the bed)');
  assert.ok(st.felled[q(10, 8)] && st.felled[q(12, 7)]);
  assert.ok(st.floors[0].cells[q(10, 8)].t === 'wall' && st.floors[0].cells[q(12, 8)].kind === 'bed' && st.floors[0].cells[q(5, 5)].t === 'bridge');
  assert.strictEqual(st.builder.inv.wood, 4 + 4 - 3, 'oak 4 + spruce 4, the bed takes 3 of it');
}
// ---- Demolish on a tree fells it (second tap takes the mark back); Delete does nothing to nature
{
  const st = flat(); st.land.tree[q(8, 8)] = 2;
  assert.strictEqual(B.demolish(st, 0, 8, 8, true), 'marked');
  assert.strictEqual(B.pending(st).length, 1);
  assert.strictEqual(B.demolish(st, 0, 8, 8, false), null, 'dragging over it again changes nothing');
  assert.strictEqual(B.demolish(st, 0, 8, 8, true), 'cancelled');
  assert.strictEqual(B.pending(st).length, 0);
  B.demolish(st, 0, 8, 8, true); work(st);
  assert.ok(st.land.tree[q(8, 8)] === 0 && st.builder.inv.wood === 3 && !st.chop[q(8, 8)]);
  assert.strictEqual(B.demolish(st, 0, 8, 8, true), null);
}
// ================ walking: no way through trees, rock or water; a bridge and ice carry
{
  const st = flat(), c = { x: 1, y: 1, bed: null, guest: true };
  for (let y = 0; y < 14; y++) st.land.ground[q(10, y)] = Wd.RIVER;
  const rooms = [], m = C.map(st, rooms), over = () => C.reach(st, rooms, m, c, q(2, 5), null).has(q(15, 5));
  assert.ok(!over(), 'a river cannot be crossed');
  st.floors[0].cells[q(10, 9)] = { t: 'bridge' }; assert.ok(over(), 'but over a bridge');
  st.floors[0].cells[q(10, 9)] = null; st.land.ground[q(10, 9)] = Wd.ICE; assert.ok(over(), 'and over ice');
  st.land.ground[q(10, 9)] = Wd.ROCK; assert.ok(!over(), 'not through a mountain');
  st.land.ground[q(10, 9)] = Wd.GRASS; st.land.tree[q(10, 9)] = 1; assert.ok(!over(), 'not through a tree');
  assert.strictEqual(R.findRooms(st.floors[0]).length, 0);
}
// ================ in the real world: a Town Hall at the start, settlers come walking over land and reach it
{
  const st = B.newState(W, H, 1); Wd.attach(st); P.init(st);
  const sx = Wd.START.x, sy = Wd.START.y, put = (x, y, c) => { const i = at(sx + x, sy + y); st.floors[0].cells[i] = c; st.floors[0].plan[i] = c; };
  for (let x = 0; x <= 5; x++) for (let y = 0; y <= 5; y++) if (x === 0 || x === 5 || y === 0 || y === 5) put(x, y, { t: 'wall' });
  put(2, 5, { t: 'door' }); put(1, 2, { t: 'item', kind: 'townhall' }); [2, 3, 4].forEach((x) => put(x, 2, { t: 'item', kind: 'bed' }));
  const rooms = R.findRooms(st.floors[0]);
  assert.strictEqual(rooms.length, 1, 'the room is found on the big map');
  P.update(st, rooms, 0, 18, 0);
  assert.strictEqual(st.citizens.length, 3);
  for (const c of st.citizens) {
    const d = Math.hypot(c.x - sx - 2, c.y - sy - 3), i = at(c.x, c.y);
    assert.ok(d > 8 && d < 32, 'they appear a good way off, not at the far edge of the map (' + d.toFixed(0) + ')');
    assert.ok(!st.land.tree[i] && !Wd.isWater(st.land.ground[i]) && !Wd.isRock(st.land.ground[i]), 'on free ground');
  }
  let hour = 21.5, bad = 0;
  for (let n = 0; n < 6 * 8 / 0.05; n++) { hour = (hour + 0.05 / 8) % 24; C.update(st, rooms, 0.05, hour); for (const c of st.citizens) { const i = at(Math.round(c.x), Math.round(c.y)); if (st.land.tree[i] || Wd.isWater(st.land.ground[i])) bad++; } }
  assert.strictEqual(bad, 0, 'nobody walked into a tree or the water');
  assert.ok(st.citizens.every((c) => c.state === 'asleep'), 'all reach their beds: ' + st.citizens.map((c) => c.state));
}
// ---- no way to the Town Hall at all (an island): the newcomers still stand on dry ground, never in the sea
{
  const st = B.newState(W, H, 1); Wd.attach(st); P.init(st);
  const sx = Wd.START.x, sy = Wd.START.y, put = (x, y, c) => { const i = at(sx + x, sy + y); st.floors[0].cells[i] = c; st.floors[0].plan[i] = c; };
  for (let x = 0; x <= 5; x++) for (let y = 0; y <= 5; y++) if (x === 0 || x === 5 || y === 0 || y === 5) put(x, y, { t: 'wall' });
  put(2, 5, { t: 'door' }); put(1, 2, { t: 'item', kind: 'townhall' });
  st.land.ground = st.land.ground.slice(); // (a copy: the world of one seed is shared between the games)
  for (let x = -1; x <= 6; x++) for (let y = -1; y <= 6; y++) if (x === -1 || x === 6 || y === -1 || y === 6) st.land.ground[at(sx + x, sy + y)] = Wd.LAKE; // a moat all round
  P.update(st, R.findRooms(st.floors[0]), 0, 12, 0);
  assert.strictEqual(st.citizens.length, 3);
  for (const c of st.citizens) assert.ok(Wd.buildable(st, at(c.x, c.y)), 'a settler stands in the water or on rock at ' + c.x + ',' + c.y);
}
// ================ saving: small, and everything comes back; the old 12 x 14 house moves onto the building ground
{
  const st = B.newState(W, H, 1); Wd.attach(st); st.builder.x = Wd.START.x - 5; st.builder.y = Wd.START.y - 6;
  B.draw(st, 0, Wd.START.x, Wd.START.y, { t: 'wall' }); B.draw(st, 0, Wd.START.x + 1, Wd.START.y, { t: 'door' }); B.build(st); work(st);
  B.draw(st, 0, Wd.START.x + 3, Wd.START.y, { t: 'wall' });
  const text = JSON.stringify(B.pack(st));
  assert.ok(text.length < 4000, 'the save stays small (' + text.length + ' characters)');
  const back = B.unpack(JSON.parse(text)); Wd.attach(back);
  for (const k of ['cells', 'plan', 'ordered']) assert.strictEqual(JSON.stringify(back.floors[0][k]), JSON.stringify(st.floors[0][k]), k);

  const old = B.newState(12, 14, 1), o = (x, y) => y * 12 + x;
  old.floors[0].cells[o(3, 3)] = old.floors[0].plan[o(3, 3)] = { t: 'item', kind: 'bed' }; old.floors[0].plan[o(5, 5)] = { t: 'wall' }; old.floors[0].ordered[o(5, 5)] = true;
  old.floors[0].zones = { [o(3, 2)]: 'public' }; old.citizens = [{ id: 1, name: 'Ada', x: 3, y: 4, bed: o(3, 3), inn: null, path: [4], state: 'asleep' }]; old.builder.inv = { wood: 7 };
  const moved = B.migrate(old, W, H, Wd.START.x - 6, Wd.START.y - 7), n = (x, y) => at(Wd.START.x - 6 + x, Wd.START.y - 7 + y);
  assert.strictEqual(moved.floors[0].cells[n(3, 3)].kind, 'bed'); assert.ok(moved.floors[0].plan[n(5, 5)] && moved.floors[0].ordered[n(5, 5)]);
  assert.strictEqual(moved.floors[0].zones[n(3, 2)], 'public'); assert.strictEqual(moved.citizens[0].bed, n(3, 3)); assert.deepStrictEqual([moved.citizens[0].x, moved.citizens[0].y], [Wd.START.x - 3, Wd.START.y - 3]);
  assert.strictEqual(moved.builder.inv.wood, 7);
}
console.log('RESULT: PASS (world: biomes, water, forests, mountains, building, bridges, felling, walking, saving)');
