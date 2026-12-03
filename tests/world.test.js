const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js');
const W = Wd.W, H = Wd.H, at = (x, y) => y * W + x;

// ================ the map: five biomes, sea around it, rivers, lakes, forests, mountains; who may touch whom
{
  const STEP = 6, mw = Math.floor(W / STEP), mh = Math.floor(H / STEP), cells = [];
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) cells.push(Wd.column(4, x * STEP + 1, y * STEP + 1));
  const again = Wd.column(4, 801, 401), first = Wd.column(4, 801, 401);
  assert.deepStrictEqual(again, first, 'the same seed gives the same world');
  const count = (f) => cells.reduce((n, c) => n + (f(c) ? 1 : 0), 0);
  // BIG: a colony of 300 houses (about 150 tiles each with the ways between them) fills only a small part of one biome
  for (let b = 0; b < 5; b++) {
    const room = count((c) => c.biome === b && c.ground >= Wd.SAND && c.ground <= Wd.SNOWFIELD) * STEP * STEP;
    assert.ok(room > 150000 && 300 * 150 < room * 0.3, 'room for building in the ' + Wd.BIOMES[b] + ': ' + room + ' tiles');
  }
  for (const g of [Wd.SEA, Wd.RIVER, Wd.LAKE, Wd.ICE, Wd.ROCK, Wd.PEAK]) assert.ok(count((c) => c.ground === g) > 50, 'there is ' + Wd.GROUND[g]);
  for (let x = 0; x < W; x += 13) assert.ok(Wd.column(4, x, 0).ground <= Wd.ICE && Wd.column(4, x, H - 1).ground <= Wd.ICE, 'sea along the map edge');
  // snow touches only tundra and water; rainforest only desert, temperate and water
  for (let y = 0; y < mh - 1; y++) for (let x = 0; x < mw - 1; x++) for (const j of [y * mw + x + 1, (y + 1) * mw + x]) {
    const c = cells[y * mw + x], d = cells[j]; if (c.ground <= Wd.ICE || d.ground <= Wd.ICE) continue;
    const pair = [c.biome, d.biome];
    if (pair.includes(Wd.SNOW)) assert.ok(pair.every((k) => k === Wd.SNOW || k === Wd.TUNDRA), 'snow next to ' + pair);
    if (pair.includes(Wd.RAINFOREST)) assert.ok(!pair.includes(Wd.TUNDRA), 'rainforest next to tundra');
  }
  const share = (b, f) => count((c) => c.biome === b && c.ground > Wd.ICE && f(c)) / count((c) => c.biome === b && c.ground > Wd.ICE);
  const forest = (b) => share(b, (c) => c.tree > 0);
  assert.ok(forest(Wd.RAINFOREST) > forest(Wd.TEMPERATE) && forest(Wd.TEMPERATE) > forest(Wd.TUNDRA) && forest(Wd.TUNDRA) > forest(Wd.DESERT), 'rainforest densest, then temperate, tundra, desert');
  assert.strictEqual(forest(Wd.SNOW), 0, 'no trees in the snow');
  assert.ok(count((c) => c.biome === Wd.DESERT && c.tree === Wd.PALM) > 20, 'palms at the oases');
  assert.ok(count((c) => c.tree > 0 && c.ground !== Wd.GRASS && c.biome !== Wd.DESERT && c.biome !== Wd.RAINFOREST) === 0, 'trees grow on grass');
  assert.ok(count((c) => c.tree > 0 && (c.ground <= Wd.ICE || c.ground >= Wd.ROCK)) === 0, 'no trees in water or on bare rock');
  const waterOf = (b) => count((c) => c.biome === b && (c.ground === Wd.RIVER || c.ground === Wd.LAKE)) / count((c) => c.biome === b && c.ground > Wd.SHALLOW);
  assert.ok(waterOf(Wd.DESERT) < 0.04 && waterOf(Wd.DESERT) > 0 && waterOf(Wd.TEMPERATE) > 0.03, 'the desert is dry, but not without water');
  for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) { const c = Wd.column(4, Wd.START.x + x, Wd.START.y + y); assert.ok(c.ground === Wd.GRASS && !c.tree, 'the building ground at the start is a clear meadow'); }
  // A CONTINENT, NOT A SQUARE: sea all round, no land at the map edge, a coast with bays and peninsulas
  const isLand = (c) => c.ground > Wd.SHALLOW && c.ground !== Wd.ICE;
  for (let y = 0; y < H; y += 7) assert.ok(!isLand(Wd.column(4, 0, y)) && !isLand(Wd.column(4, W - 1, y)), 'no land at the side edges');
  {
    let x0 = mw, x1 = 0, y0 = mh, y1 = 0, area = 0, coast = 0;
    for (let y = 1; y < mh - 1; y++) for (let x = 1; x < mw - 1; x++) if (isLand(cells[y * mw + x])) {
      area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (cells[y * mw + x + 1].ground <= Wd.SHALLOW || cells[y * mw + x - 1].ground <= Wd.SHALLOW || cells[(y + 1) * mw + x].ground <= Wd.SHALLOW || cells[(y - 1) * mw + x].ground <= Wd.SHALLOW) coast++;
    }
    const filled = area / ((x1 - x0 + 1) * (y1 - y0 + 1)), wiggly = coast / (2 * ((x1 - x0) + (y1 - y0)));
    assert.ok(filled < 0.65, 'the land is far from filling a rectangle (' + filled.toFixed(2) + ')');
    assert.ok(wiggly > 1.2, 'the coast is much longer than the outline of a rectangle (' + wiggly.toFixed(2) + ')');
  }
  // ALL CONNECTED: from the start one can walk everywhere (rivers and lakes with a bridge, ice carries); only tiny valleys may be shut in by mountains
  {
    const walk = (c) => c.ground > Wd.SHALLOW && c.ground < Wd.ROCK;
    const seen = new Uint8Array(mw * mh), start = Math.floor(Wd.START.y / STEP) * mw + Math.floor(Wd.START.x / STEP), queue = [start];
    seen[start] = 1;
    for (let n = 0; n < queue.length; n++) { const i = queue[n], x = i % mw; for (const j of [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, i - mw, i + mw]) if (j >= 0 && j < mw * mh && !seen[j] && walk(cells[j])) { seen[j] = 1; queue.push(j); } }
    const all = count(walk);
    assert.ok(queue.length / all > 0.999, 'land that can be reached from the start: ' + (100 * queue.length / all).toFixed(3) + ' %');
  }
  // EVERY BIOME OCCURS MORE THAN ONCE: at least two regions of their own, each big enough for a colony of its own
  for (let b = 0; b < 5; b++) {
    const seen = new Uint8Array(mw * mh), regions = [];
    for (let s = 0; s < mw * mh; s++) {
      const mine = (k) => cells[k].biome === b && cells[k].ground > Wd.SHALLOW;
      if (seen[s] || !mine(s)) continue;
      const queue = [s]; seen[s] = 1;
      for (let n = 0; n < queue.length; n++) { const i = queue[n], x = i % mw; for (const j of [x > 0 ? i - 1 : -1, x < mw - 1 ? i + 1 : -1, i - mw, i + mw]) if (j >= 0 && j < mw * mh && !seen[j] && mine(j)) { seen[j] = 1; queue.push(j); } }
      regions.push(queue.length * STEP * STEP);
    }
    const big = regions.filter((a) => a > 100000).sort((x, y) => y - x);
    assert.ok(big.length >= 2, 'the ' + Wd.BIOMES[b] + ' occurs in separate regions: ' + big.join(', '));
  }
  // RIVERS LIKE REAL ONES: every one runs into the sea, never gets narrower on its way down, and they branch (many springs,
  // few mouths); there is far more river than lake
  {
    const net = Wd.rivers(4), at_ = [];
    for (let k = 0; k < net.rw * net.rh; k++) if (net.width[k]) at_.push(k);
    assert.ok(at_.length > 2000, 'many rivers (' + at_.length + ' squares)');
    const fed = new Set(), mouths = new Set();
    for (const k of at_) {
      const d = net.down[k];
      if (net.main[d]) { assert.ok(net.width[d] >= net.width[k] - 1e-6, 'a river does not get narrower or end on land'); fed.add(d); }
      let c = k, steps = 0, last = k; while (net.main[c] && steps++ < 100000) { last = c; c = net.down[c]; }
      assert.ok(!net.main[c], 'every river reaches the sea'); mouths.add(last);
    }
    const springs = at_.filter((k) => !fed.has(k)).length;
    assert.ok(springs > mouths.size * 1.5, 'rivers join each other: ' + springs + ' springs, ' + mouths.size + ' mouths');
    const rivers = count((c) => c.ground === Wd.RIVER), lakes = count((c) => c.ground === Wd.LAKE);
    assert.ok(rivers > lakes * 1.5, 'more river than lake: ' + rivers + ' to ' + lakes);
  }
  // FLOWERS: many kinds, in patches that run into each other; single ones stand about too, but less often
  {
    const seen = new Set(); let tiles = 0, with_ = 0, mixed = 0, alone = 0, grouped = 0;
    for (const [bx, by, biome] of [[0, 5, Wd.TEMPERATE], [3, 9, Wd.RAINFOREST]]) {
      const f = (x, y) => Wd.flowers(4, x, y, biome), q = Wd.SITES[by];
      const x0 = Math.round(q[0] * W) - 150, y0 = Math.round(q[1] * H) - 150;
      for (let y = y0; y < y0 + 300; y++) for (let x = x0; x < x0 + 300; x++) {
        const here = f(x, y); tiles++;
        if (!here.length) continue;
        with_++; here.forEach((o) => seen.add(o.kind)); if (here.length > 1) mixed++;
        let near = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if ((a || b) && f(x + a, y + b).some((o) => o.kind === here[0].kind)) near++;
        if (near >= 3) grouped++; else if (!near) alone++;
      }
    }
    assert.strictEqual(seen.size, 8, 'all eight kinds grow: ' + [...seen].join(', '));
    assert.ok(with_ / tiles > 0.03 && with_ / tiles < 0.3, 'flowers on some of the meadow: ' + (100 * with_ / tiles).toFixed(1) + ' %');
    assert.ok(grouped > with_ * 0.6, 'most stand in patches of their kind (' + grouped + ' of ' + with_ + ')');
    assert.ok(alone > with_ * 0.01 && alone < with_ * 0.25, 'some stand alone, not often (' + alone + ')');
    assert.ok(mixed > with_ * 0.02, 'patches overlap (' + mixed + ' tiles with two kinds)');
    assert.deepStrictEqual(Wd.flowers(4, 100, 100, Wd.SNOW), []);
  }
  // the land of a game is made only where somebody looks
  const st = B.newState(W, H, 1); Wd.attach(st);
  assert.strictEqual(st.land.made, 0);
  Wd.groundAt(st, at(Wd.START.x, Wd.START.y)); Wd.treeAt(st, at(Wd.START.x + 1, Wd.START.y));
  assert.strictEqual(st.land.made, 1);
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
  assert.strictEqual(st.me.inv.log, 4 + 4, 'oak 4 + spruce 4: felled trees give LOGS, they go to the bag');
  assert.ok(!st.builder.inv.log, 'the builder carries no logs');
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
  assert.ok(st.land.tree[q(8, 8)] === 0 && st.me.inv.log === 3 && !st.chop[q(8, 8)]);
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
  put(2, 5, { t: 'door' }); put(1, 2, { t: 'item', kind: 'townhall' }); [2, 3, 4].forEach((x) => put(x, 2, { t: 'item', kind: 'bed' })); put(4, 4, { t: 'item', kind: 'house' });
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
// ================ saving: small, and everything comes back
{
  const st = B.newState(W, H, 1); Wd.attach(st); st.builder.x = Wd.START.x - 5; st.builder.y = Wd.START.y - 6;
  B.draw(st, 0, Wd.START.x, Wd.START.y, { t: 'wall' }); B.draw(st, 0, Wd.START.x + 1, Wd.START.y, { t: 'door' }); B.build(st); work(st);
  B.draw(st, 0, Wd.START.x + 3, Wd.START.y, { t: 'wall' });
  const text = JSON.stringify(B.pack(st));
  assert.ok(text.length < 4000, 'the save stays small (' + text.length + ' characters)');
  const back = B.unpack(JSON.parse(text)); Wd.attach(back);
  for (const k of ['cells', 'plan', 'ordered']) assert.strictEqual(JSON.stringify(B.pack(back).floors[0][k]), JSON.stringify(B.pack(st).floors[0][k]), k);

}
console.log('RESULT: PASS (world: biomes, water, forests, mountains, building, bridges, felling, walking, saving)');
