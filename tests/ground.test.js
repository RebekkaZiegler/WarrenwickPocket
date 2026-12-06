// PATHS (dirt < planks < stone < paved: each faster), residents prefer them; SNOW and FALLEN LEAVES lie on the ground, slow one down and are cleared by walking over them or by sweeping
const assert = require('assert');
const B = require('../js/builder.js'), Wd = require('../js/world.js'), Wx = require('../js/weather.js'), Gr = require('../js/ground.js'), S = require('../js/search.js'), C = require('../js/citizens.js'), R = require('../js/rooms.js'), P = require('../js/population.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
function world() { // flat meadow, temperate, no trees (a state with a land of its own: the world.js arrays are not used)
  const st = B.newState(W, H, 1); st.land = { ground: new Uint8Array(W * H).fill(Wd.GRASS), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] };
  st.time = 12; Wx.init(st); return st;
}
// ---- paths: four levels, each faster than the last; only on open land
{
  const st = world(); assert.deepStrictEqual(Gr.PATHS.map((p) => p.id), ['dirt', 'wood', 'stone', 'paved']);
  const sp = Gr.PATHS.map((p) => p.speed); assert.strictEqual(sp[0], 1.3, "a dirt path is Warrenwick's 130 %"); for (let k = 1; k < 4; k++) assert.ok(sp[k] > sp[k - 1], 'level ' + k + ' is faster');
  assert.strictEqual(Gr.speed(st, at(3, 3)), 1, 'plain grass'); assert.ok(Gr.setPath(st, at(3, 3), 0)); assert.strictEqual(Gr.speed(st, at(3, 3)), 1.3);
  assert.ok(Gr.setPath(st, at(3, 3), 3), 'a better path replaces it'); assert.strictEqual(Gr.speed(st, at(3, 3)), 1.6); assert.strictEqual(Gr.setPath(st, at(3, 3), 3), false, 'nothing changes');
  assert.ok(Gr.removePath(st, at(3, 3))); assert.strictEqual(Gr.speed(st, at(3, 3)), 1);
  st.land.ground[at(4, 3)] = Wd.SAND; assert.strictEqual(Gr.speed(st, at(4, 3)), 0.85, 'sand is slower'); st.land.ground[at(5, 3)] = Wd.SEA; assert.strictEqual(Gr.setPath(st, at(5, 3), 0), false, 'no path on water');
  st.land.tree[at(6, 3)] = 1; assert.strictEqual(Gr.setPath(st, at(6, 3), 0), false, 'no path under a tree'); st.floors[0].cells[at(7, 3)] = { t: 'wall' }; assert.strictEqual(Gr.setPath(st, at(7, 3), 0), false, 'nor under a wall');
}
// ---- the way-finding prefers paths: a path round a short detour wins, a much longer detour does not
{
  const st = world(); const here = at(2, 6), goal = at(22, 6), pass = () => true, cost = Gr.stepCost(st, null);
  const len = (prev) => S.pathTo(prev, goal), run = () => S.search(W, H, here, pass, (k) => k === goal, 20000, goal, cost, Gr.MIN_COST).prev;
  assert.strictEqual(len(run()).length, 20, 'no path: the straight way');
  for (let x = 2; x <= 22; x++) { Gr.setPath(st, at(x, 4), 3); } for (const y of [5, 4]) { Gr.setPath(st, at(2, y), 3); Gr.setPath(st, at(22, y), 3); } // a paved way two rows up: 2 + 20 + 2 = 24 tiles at 1/1.6 = 15 < 20
  assert.ok(len(run()).some((k) => k === at(12, 4)), 'a paved way a little off: they take it');
  const far = world(); for (let x = 2; x <= 22; x++) Gr.setPath(far, at(x, 0), 3); for (let y = 0; y <= 6; y++) { Gr.setPath(far, at(2, y), 3); Gr.setPath(far, at(22, y), 3); } // 6 + 20 + 6 = 32 tiles at 0.625 = 20 = the same as straight on: not better
  const cost2 = Gr.stepCost(far, null), prev2 = S.search(W, H, here, pass, (k) => k === goal, 20000, goal, cost2, Gr.MIN_COST).prev;
  assert.ok(!S.pathTo(prev2, goal).some((k) => k === at(12, 0)), 'a path far round the block: not worth it');
  const slow = world(); for (let x = 2; x <= 22; x++) Gr.setPath(slow, at(x, 6), 0); const sc = Gr.stepCost(slow, null);
  assert.ok(S.pathTo(S.search(W, H, here, pass, (k) => k === goal, 20000, goal, sc, Gr.MIN_COST).prev, goal).every((k) => k % W >= 2 && Math.floor(k / W) === 6), 'a path on the straight way: of course');
}
// ---- the same through a resident: a citizen with a goal walks the path
{
  const st = world(); st.colony = { started: true }; for (let x = 2; x <= 22; x++) Gr.setPath(st, at(x, 4), 3); for (const y of [5, 4]) { Gr.setPath(st, at(2, y), 3); Gr.setPath(st, at(22, y), 3); }
  const c = P.person(st, { x: 2, y: 6 }), rooms = [], m = C.map(st, rooms); const prev = C.reach(st, rooms, m, c, at(2, 6), at(22, 6));
  assert.ok(C.reach && S.pathTo(prev, at(22, 6)).some((k) => k === at(12, 4)), 'the resident takes the paved way');
}
// ---- walking is faster on a path (the same time covers more tiles)
{
  const walk = (level) => { const st = world(); st.citizens = [P.person(st, { x: 2, y: 6 })]; st.guests = []; const c = st.citizens[0]; c.state = 'up'; c.goal = at(30, 6); c.path = [];
    if (level != null) for (let x = 2; x <= 30; x++) Gr.setPath(st, at(x, 6), level);
    for (let n = 0; n < 60; n++) C.update(st, [], 0.05, 12); return c.x; };
  const plain = walk(null), dirt = walk(0), paved = walk(3); assert.ok(dirt > plain * 1.2, 'dirt ' + dirt + ' vs ' + plain); assert.ok(paved > dirt, 'paved ' + paved + ' vs dirt ' + dirt);
}
// ---- everybody walks the same: guests, visitors, children (no job needed)
{
  const walk = (kind, level) => { const st = world(); st.citizens = []; st.guests = []; const c = P.person(st, { x: 2, y: 6 });
    if (kind === 'guest') { c.guest = true; c.visitor = false; c.phase = 'stay'; st.guests = [c]; } else if (kind === 'visitor') { c.guest = true; c.visitor = true; c.phase = 'stay'; st.guests = [c]; } else { c.child = true; st.citizens = [c]; }
    c.state = 'up'; c.goal = at(30, 6); c.path = []; if (level != null) for (let x = 2; x <= 30; x++) Gr.setPath(st, at(x, 6), level);
    for (let n = 0; n < 60; n++) C.update(st, [], 0.05, 12); return c.x; };
  for (const kind of ['guest', 'visitor', 'child']) { const plain = walk(kind, null), paved = walk(kind, 3); assert.ok(paved > plain * 1.4, kind + ' on a paved path: ' + paved + ' vs ' + plain); }
}
// ---- SNOW: builds up only after a day or two of snowfall (24 snowy hours), then spreads over 6 hours; gone when the cold season ends
{
  const w = { state: [0, 0, 0, 0, Wx.PRECIP], hoursIn: [0, 0, 0, 0, 0], s: 11, cover: [0, 0, 0, 0, 0], snowHours: [0, 0, 0, 0, 0] };
  for (let h = 0; h < 23; h++) Wx.stepSnow(w, 4, Wx.SUMMER); assert.strictEqual(w.cover[4], 0, 'not within the first 23 snowy hours'); assert.strictEqual(w.snowHours[4], 23);
  let h = 0; while (w.cover[4] === 0 && h < 2000) { Wx.stepSnow(w, 4, Wx.SUMMER); h++; } assert.ok(w.cover[4] > 0 && w.cover[4] <= 1 / 6 + 1e-9, 'a thin layer settles (chance 1/24 per hour)');
  for (let k = 0; k < 6; k++) Wx.stepSnow(w, 4, Wx.SUMMER); assert.strictEqual(w.cover[4], 1, 'spreads over a few hours');
  w.state[4] = Wx.CLEAR; const before = w.snowHours[4]; Wx.stepSnow(w, 4, Wx.SUMMER); assert.strictEqual(w.cover[4], 1, 'it stays in the snow biome'); assert.strictEqual(w.snowHours[4], before - 0.5, 'the count fades');
  w.cover[0] = 0.5; Wx.stepSnow(w, 0, Wx.SPRING); assert.strictEqual(w.cover[0], 0, 'temperate land: gone when winter is over'); w.cover[0] = 0.5; Wx.stepSnow(w, 0, Wx.WINTER); assert.strictEqual(w.cover[0], 0.5, 'in winter it stays');
}
// ---- what lies on a tile: snow where the layer reaches, not inside a room, not under a wall; sweeping and walking clear it; it snows again later
{
  const st = world(); const wx = Wx.init(st); wx.cover[0] = 1; st.time = (165 - Wx.START_DAY) * 24; // winter, a full layer
  assert.strictEqual(Gr.coverAt(st, at(5, 5)), 'snow'); assert.strictEqual(Gr.coverAt(st, at(5, 5), () => true), null, 'inside a room: nothing falls');
  st.floors[0].cells[at(6, 5)] = { t: 'item', kind: 'table' }; assert.strictEqual(Gr.coverAt(st, at(6, 5)), null, 'not on a table');
  st.land.ground[at(7, 5)] = Wd.SEA; assert.strictEqual(Gr.coverAt(st, at(7, 5)), null, 'not on water');
  wx.cover[0] = 0.5; const lit = []; for (let x = 0; x < W; x++) if (Gr.coverAt(st, at(x, 2))) lit.push(x); assert.ok(lit.length > 5 && lit.length < W - 5, 'a half layer covers about half of the ground: ' + lit.length + ' of ' + W); wx.cover[0] = 1;
  const i = at(5, 5); assert.strictEqual(Gr.speed(st, i), 0.75, 'snow slows to 75 %'); Gr.setPath(st, i, 0); assert.ok(Math.abs(Gr.speed(st, i) - 1.3 * 0.75) < 1e-9, 'a snowy path: 97.5 %');
  assert.strictEqual(Gr.clear(st, i), 'snow', 'swept'); assert.strictEqual(Gr.coverAt(st, i), null); assert.ok(Math.abs(Gr.speed(st, i) - 1.3) < 1e-9, 'bare: full speed'); assert.strictEqual(Gr.clear(st, i), null, 'nothing more to sweep');
  Gr.hourly(st); assert.strictEqual(Gr.coverAt(st, i), null, 'stays bare while it is not snowing');
  wx.state[0] = Wx.PRECIP; st.time += 1; Gr.hourly(st); assert.strictEqual(Gr.coverAt(st, i), 'snow', 'after an hour of snowfall the layer may settle there again');
}
// ---- a resident walking over snow is slower and leaves a bare track
{
  const run = (snow) => { const st = world(); st.citizens = [P.person(st, { x: 2, y: 6 })]; st.guests = []; const c = st.citizens[0]; c.state = 'up'; c.goal = at(30, 6); c.path = [];
    if (snow) { Wx.init(st).cover[0] = 1; st.time = (165 - Wx.START_DAY) * 24; }
    for (let n = 0; n < 60; n++) C.update(st, [], 0.05, 12); return { x: c.x, st }; };
  const bare = run(false), snowy = run(true); assert.ok(snowy.x < bare.x * 0.85, 'through snow: ' + snowy.x + ' vs ' + bare.x);
  const tr = Object.keys(snowy.st.cleared || {}).length; assert.ok(tr >= 3, 'a track of ' + tr + ' bare tiles behind them'); assert.strictEqual(Gr.coverAt(snowy.st, at(3, 6)), null, 'the tile they stepped on is bare');
}
// ---- LEAVES: autumn, under broadleaf trees only; slows a little; swept or walked clear; gone in early winter
{
  const st = world(); const day = (d) => { st.time = (d - Wx.START_DAY) * 24; };
  st.land.tree[at(10, 5)] = Wd.TREES.indexOf('oak'); st.land.tree[at(30, 5)] = Wd.TREES.indexOf('spruce');
  day(100); assert.strictEqual(Gr.leafLevel(st, 0), 0, 'summer: none'); day(125); const l1 = Gr.leafLevel(st, 0); day(150); assert.strictEqual(Gr.leafLevel(st, 0), 1); assert.ok(l1 > 0 && l1 < 1, 'builds up');
  day(150); let near = 0, far = 0, spruce = 0; for (let x = 8; x <= 12; x++) for (let y = 3; y <= 7; y++) if (Gr.coverAt(st, at(x, y)) === 'leaves') near++; for (let x = 20; x <= 24; x++) for (let y = 3; y <= 7; y++) if (Gr.coverAt(st, at(x, y))) far++; for (let x = 28; x <= 32; x++) for (let y = 3; y <= 7; y++) if (Gr.coverAt(st, at(x, y))) spruce++;
  assert.ok(near >= 15, 'leaves under the oak: ' + near); assert.strictEqual(far, 0, 'none far from trees'); assert.strictEqual(spruce, 0, 'conifers do not shed');
  const k = [at(9, 5), at(11, 5), at(10, 4), at(10, 6), at(9, 4), at(11, 6)].find((i) => Gr.coverAt(st, i) === 'leaves'); assert.ok(k != null);
  assert.strictEqual(Gr.speed(st, k), 0.9, 'a little slower'); assert.strictEqual(Gr.clear(st, k), 'leaves'); assert.strictEqual(Gr.coverAt(st, k), null); assert.strictEqual(Gr.speed(st, k), 1);
  Gr.hourly(st); assert.strictEqual(Gr.coverAt(st, k), null, 'still bare');
  day(168); const half = Gr.leafLevel(st, 0); assert.ok(half > 0 && half < 1, 'fading in early winter'); day(185); assert.strictEqual(Gr.leafLevel(st, 0), 0, 'gone in winter'); Gr.hourly(st); assert.strictEqual(Object.keys(st.cleared).length, 0, 'the swept spots are forgotten');
  assert.strictEqual(Gr.leafLevel({ time: (150 - Wx.START_DAY) * 24 }, Wd.DESERT), 0, 'no leaves in the desert');
}
// ---- the builder is a resident like the others: faster on a path, slower in snow, clears it, and chooses the cheapest way
{
  const go = (setup) => { const st = world(); st.builder.x = 2; st.builder.y = 6; setup && setup(st); B.draw(st, 0, 36, 6, { t: 'wall' }); B.build(st); for (let n = 0; n < 40; n++) B.step(st, 0.05); return st; };
  const plain = go(), dirt = go((st) => { for (let x = 2; x <= 36; x++) Gr.setPath(st, at(x, 6), 0); }), paved = go((st) => { for (let x = 2; x <= 36; x++) Gr.setPath(st, at(x, 6), 3); });
  assert.ok(dirt.builder.x > plain.builder.x * 1.2, 'on a dirt path: ' + dirt.builder.x + ' vs ' + plain.builder.x); assert.ok(paved.builder.x > dirt.builder.x, 'paved is faster still');
  const snowy = go((st) => { Wx.init(st).cover[0] = 1; st.time = (165 - Wx.START_DAY) * 24; });
  assert.ok(snowy.builder.x < plain.builder.x * 0.85, 'in snow: ' + snowy.builder.x + ' vs ' + plain.builder.x); assert.ok(Object.keys(snowy.cleared || {}).length >= 3, 'he leaves a bare track');
  const st2 = world(); Wx.init(st2).cover[0] = 1; st2.time = (165 - Wx.START_DAY) * 24; st2.builder.x = 2; st2.builder.y = 6; B.draw(st2, 0, 36, 6, { t: 'wall' }); B.build(st2); for (let n = 0; n < 40; n++) B.step(st2, 0.05, () => true);
  assert.ok(st2.builder.x > snowy.builder.x, 'indoors the snow does not slow him');
  const route = world(); route.builder.x = 2; route.builder.y = 6; for (let x = 2; x <= 36; x++) Gr.setPath(route, at(x, 4), 3); for (const y of [5, 4]) { Gr.setPath(route, at(2, y), 3); Gr.setPath(route, at(36, y), 3); } B.draw(route, 0, 36, 7, { t: 'wall' }); B.build(route);
  for (let n = 0; n < 800; n++) { B.step(route, 0.05); if (route.builder.y <= 4) break; }
  assert.ok(route.builder.y <= 4, 'he takes the paved way a little off the straight one');
}
// ---- saved with the game
{ const st = world(); Gr.setPath(st, at(3, 3), 2); st.cleared = { 5: { k: 'snow', at: 3 } }; const back = JSON.parse(JSON.stringify(B.pack(st))); assert.strictEqual(back.paths[at(3, 3)], 2); assert.strictEqual(back.cleared[5].k, 'snow'); }
console.log('RESULT: PASS (paths, preferring paths, snow and leaves, sweeping)');
