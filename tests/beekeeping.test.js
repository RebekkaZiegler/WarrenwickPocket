// THE APIARY (Warrenwick beekeeping.gd): 2 hives per level, a hive fills in 16 hours while at least 4 flowers grow within 15 tiles (none in winter, none in the desert),
// a ready hive gives a bottle of honey (needs a glass bottle) or 3 honeycombs; the beekeeper's job.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Bk = require('../js/beekeeping.js'), Wd = require('../js/world.js'), Wx = require('../js/weather.js');
const W = 40, at = (x, y) => y * W + x;
const realBiome = Wd.biomeAt, realFlowers = Wd.flowersAt; let biome = Wd.TEMPERATE, bloom = true; Wd.biomeAt = () => biome; Wd.flowersAt = () => (bloom ? ['daisy'] : []);
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'beekeeper' }); P.init(st); st.colony.started = true;
  const a = at(2, 3), b = at(2, 5), tile = at(14, 4);
  return { st, rooms: R.findRooms(f), a, b, tile, has: (g) => (K.contents(st, a)[g] || 0) + (K.contents(st, b)[g] || 0) };
}
const hours = (st, n) => { for (let i = 0; i < n; i++) { st.time += 1; Bk.hour(st); } };
// ---- hives fill in 16 hours while the flowers bloom
{ const w = world(); assert.strictEqual(Bk.maxHives(w.st, w.tile), 2); hours(w.st, 15); assert.strictEqual(Bk.ready(w.st, w.tile), 0); hours(w.st, 1); assert.strictEqual(Bk.ready(w.st, w.tile), 2, 'two hives ready after 16 hours');
  bloom = false; const n = world(); hours(n.st, 40); assert.strictEqual(Bk.ready(n.st, n.tile), 0, 'no flowers: the bees stay in'); assert.ok(/Too few flowers/.test(Bk.info(n.st, n.rooms, n.tile).join(' '))); bloom = true; }
// ---- no honey in winter (temperate), in the desert only where flowers grow (the world has none there)
{ const w = world(); w.st.time = (165 - Wx.START_DAY) * 24 + 12; assert.strictEqual(Wx.SEASONS[Wx.seasonOf(w.st)], 'Winter'); hours(w.st, 30); assert.strictEqual(Bk.ready(w.st, w.tile), 0, 'winter: the flowers are gone'); assert.strictEqual(Bk.flowersNear(w.st, w.tile), 0); }
// ---- honey needs a glass bottle; honeycomb needs nothing
{ const w = world(); hours(w.st, 16); assert.strictEqual(Bk.missing(w.st, w.rooms, w.tile), 'glass'); assert.strictEqual(Bk.work(w.st, w.rooms, w.tile), 0, 'no glass: no honey'); assert.strictEqual(Bk.ready(w.st, w.tile), 2, 'the hives stay ready');
  K.put(w.st, w.a, 'glass', 1); assert.strictEqual(Bk.work(w.st, w.rooms, w.tile), 1, 'one glass: one bottle'); assert.strictEqual(w.has('honey'), 1); assert.strictEqual(w.has('glass'), 0); assert.strictEqual(Bk.ready(w.st, w.tile), 1);
  K.put(w.st, w.b, 'glass', 5); Bk.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('honey'), 2); assert.strictEqual(Bk.ready(w.st, w.tile), 0);
  assert.strictEqual(Bk.cycleCollect(w.st, w.tile), 'comb'); hours(w.st, 16); assert.strictEqual(Bk.work(w.st, w.rooms, w.tile), 2); assert.strictEqual(w.has('honeycomb'), 6, '3 combs per hive'); assert.strictEqual(w.has('glass'), 4, 'honeycomb used no glass'); assert.strictEqual(G.name('honey'), 'Honey'); assert.strictEqual(G.SHELF_DAYS.honey, undefined, 'honey never spoils'); }
// ---- building levels: 2 hives per level
{ const w = world(); w.st.creative = true; G.upgrade(w.st, w.tile, 'beekeeper'); assert.strictEqual(Bk.maxHives(w.st, w.tile), 4); hours(w.st, 16); assert.strictEqual(Bk.ready(w.st, w.tile), 4); }
// ---- the job: the beekeeper brings honey into the store by himself
{ const w = world(); K.put(w.st, w.a, 'glass', 5); w.st.citizens.push(P.person(w.st, { x: 12, y: 5 })); hours(w.st, 16); for (let n = 0; n < 400; n++) C.update(w.st, w.rooms, 0.05, 12); assert.strictEqual(w.st.citizens[0].job, w.tile, 'the beekeeper has his hives');
  P.produce(w.st, w.rooms); assert.ok(w.has('honey') >= 1, 'honey in the store: ' + JSON.stringify(K.contents(w.st, w.a))); }
Wd.biomeAt = realBiome; Wd.flowersAt = realFlowers;
console.log('RESULT: PASS (apiary: hives fill with flowers, winter, glass for honey, honeycomb, levels, job)');
