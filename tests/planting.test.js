// THE PLANTATION (Warrenwick planting.gd): one field per building level, each ONE natural plant (sugar cane + bamboo: rainforest, cactus: desert, kelp: water within 14 tiles, not in the snow);
// 3 plants per field and hour (+15 % per level above 1); sugar cane -> sugar (up to 32), then paper (3 -> 3, up to 16); at most 48 plants of a kind.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Pl = require('../js/planting.js'), Wd = require('../js/world.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
const realBiome = Wd.biomeAt; let biome = Wd.RAINFOREST; Wd.biomeAt = () => biome;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(4, 3, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'planter' }); P.init(st); st.colony.started = true;
  const a = at(2, 3), b = at(2, 5), c = at(4, 3);
  return { st, rooms: R.findRooms(f), a, b, c, tile: at(14, 4), has: (g) => [a, b, c].reduce((n, k) => n + (K.contents(st, k)[g] || 0), 0) };
}
// ---- what grows where
{ const w = world(); assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['sugarcane', 'bamboo'], 'the rainforest'); biome = Wd.DESERT; assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['cactus']);
  biome = Wd.TEMPERATE; assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['sugarbeet'], 'temperate land: sugar beet (Rebekka 2026-12-06)'); biome = Wd.TUNDRA; assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['sugarbeet']); biome = Wd.SNOW; assert.deepStrictEqual(Pl.natural(w.st, w.tile), []); assert.ok(/trade/.test(Pl.info(w.st, w.tile)[0])); biome = Wd.TEMPERATE;
  w.st.land = { ground: new Array(W * H).fill(Wd.GRASS) }; w.st.land.ground[at(20, 4)] = Wd.LAKE; assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['sugarbeet', 'kelp'], 'water within 14 tiles: kelp too'); w.st.land.ground[at(20, 4)] = Wd.GRASS; w.st.land.ground[at(30, 4)] = Wd.LAKE; assert.deepStrictEqual(Pl.natural(w.st, w.tile), ['sugarbeet'], '16 tiles are too far');
  w.st.land.ground[at(20, 4)] = Wd.LAKE; biome = Wd.SNOW; assert.deepStrictEqual(Pl.natural(w.st, w.tile), [], 'frozen: no kelp in the snow'); biome = Wd.RAINFOREST; }
// ---- the first look fills the field; the player's choice counts; fields = level
{ const w = world(); assert.deepStrictEqual(Pl.fields(w.st, w.tile), ['sugarcane'], 'one field at level 1, filled by himself'); assert.ok(Pl.cycle(w.st, w.tile, 0)); assert.deepStrictEqual(Pl.fields(w.st, w.tile), ['bamboo']); Pl.cycle(w.st, w.tile, 0); assert.deepStrictEqual(Pl.fields(w.st, w.tile), [null], 'empty'); Pl.cycle(w.st, w.tile, 0); assert.deepStrictEqual(Pl.fields(w.st, w.tile), ['sugarcane']);
  w.st.creative = true; G.upgrade(w.st, w.tile, 'planter'); assert.strictEqual(Pl.fields(w.st, w.tile).length, 2, 'level 2: two fields'); assert.strictEqual(Pl.cycle(w.st, w.tile, 5), false); }
// ---- harvest, sugar, paper
{ const w = world(); Pl.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('sugarcane') + w.has('sugar'), 3, '3 plants an hour'); assert.ok(w.has('sugar') >= 0);
  const r = Pl.work(w.st, w.rooms, w.tile); assert.ok(r.sugar >= 3, 'the cane is made into sugar'); assert.ok(w.has('sugar') >= 3); assert.strictEqual(w.st.sugarMade >= 3, true); }
{ const w = world(); Pl.cycle(w.st, w.tile, 0); K.put(w.st, w.a, 'sugarcane', 6); K.put(w.st, w.b, 'sugar', 20); K.put(w.st, w.c, 'sugar', 12); Pl.work(w.st, w.rooms, w.tile);
  assert.strictEqual(w.has('sugar'), 32, 'sugar stops at 32'); assert.strictEqual(w.has('paper'), 3, 'then paper: 3 cane -> 3 paper'); assert.strictEqual(w.has('sugarcane'), 3, 'the bamboo field gave bamboo, 3 cane were left'); assert.ok(w.has('bamboo') >= 3, 'bamboo too'); }
{ const w = world(); K.put(w.st, w.a, 'bamboo', 20); K.put(w.st, w.b, 'bamboo', 20); K.put(w.st, w.c, 'bamboo', 8); Pl.cycle(w.st, w.tile, 0); Pl.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('bamboo'), 48, 'at most 48 of a kind'); }
// ---- level bonus, the job
{ const w = world(); w.st.creative = true; G.upgrade(w.st, w.tile, 'planter'); G.upgrade(w.st, w.tile, 'planter'); Pl.fields(w.st, w.tile); w.st.fields[w.tile] = ['bamboo', 'bamboo', null]; let n = 0; for (let h = 0; h < 5; h++) n += Pl.work(w.st, w.rooms, w.tile).plants; assert.strictEqual(n, Math.floor(2 * 3 * 1.3 * 5), 'two fields x 3 x 1.3 (level 3) an hour: ' + n); }
{ const w = world(); w.st.citizens.push(P.person(w.st, { x: 12, y: 5 })); for (let n = 0; n < 400; n++) C.update(w.st, w.rooms, 0.05, 12); assert.strictEqual(w.st.citizens[0].job, w.tile, 'the planter has his field'); P.produce(w.st, w.rooms); assert.ok(w.has('sugarcane') + w.has('sugar') >= 3, 'produced through the hourly step'); }
// ---- sugar beet: the sugar of the cold lands; it rests in winter; beet and cane both become sugar
{ biome = Wd.TEMPERATE; const w = world(); assert.deepStrictEqual(Pl.fields(w.st, w.tile), ['sugarbeet']); w.st.time = (60 - 30) * 24; Pl.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('sugarbeet') + w.has('sugar'), 3, 'spring: 3 beets, made into sugar'); const r = Pl.work(w.st, w.rooms, w.tile); assert.ok(r.sugar >= 3 && w.has('sugar') >= 3, 'beets -> sugar 1 : 1');
  const v = world(); v.st.time = (165 - 30) * 24 + 5; for (let h = 0; h < 3; h++) Pl.work(v.st, v.rooms, v.tile); assert.strictEqual(v.has('sugarbeet') + v.has('sugar'), 0, 'winter: nothing is planted'); biome = Wd.RAINFOREST; assert.strictEqual(G.SHELF_DAYS.sugarbeet, 60); }
// ---- sugar opens the baker's recipes
{ const w = world(); assert.strictEqual(G.name('sugar'), 'Sugar'); assert.ok(G.STATIONS.baker.recipes.some((q) => q.from.sugar)); }
// ---- books: 1 leather + 3 paper -> 1 book, up to 8; no leather or too little paper: none
{ biome = Wd.DESERT; const w = world(); K.put(w.st, w.a, 'paper', 5); assert.strictEqual(Pl.work(w.st, w.rooms, w.tile).books, 0, 'no leather: no book');
  K.put(w.st, w.b, 'leather', 2); const r = Pl.work(w.st, w.rooms, w.tile); assert.strictEqual(r.books, 1); assert.strictEqual(w.has('book'), 1); assert.strictEqual(w.has('paper'), 2); assert.strictEqual(w.has('leather'), 1); assert.strictEqual(Pl.work(w.st, w.rooms, w.tile).books, 0, '2 paper are too few');
  K.put(w.st, w.c, 'book', 8); K.put(w.st, w.a, 'paper', 3); assert.strictEqual(Pl.work(w.st, w.rooms, w.tile).books, 0, 'eight books are enough'); assert.strictEqual(G.name('book'), 'Book'); biome = Wd.RAINFOREST; }
Wd.biomeAt = realBiome;
console.log('RESULT: PASS (planter: natural plants, fields, harvest, sugar, paper, caps, levels)');
