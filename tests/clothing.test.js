// CLOTHES AND SHOES (Warrenwick weaving.gd): wool in the cold, linen in the heat, temperate by season; 40 days / 60 days; changed every morning from a store; the first ten days are safe;
// no fitting clothes or no shoes make a resident fall ill more easily (Pocket's stand-in for the sadness).
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Cl = require('../js/clothing.js'), He = require('../js/healing.js'), Wd = require('../js/world.js'), Wx = require('../js/weather.js');
const W = 40, at = (x, y) => y * W + x;
const realBiome = Wd.biomeAt; let biome = Wd.TEMPERATE; Wd.biomeAt = () => biome;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); P.init(st); st.colony.started = true; st.illStart = -9999;
  const c = P.person(st, { x: 5, y: 5 }); st.citizens.push(c);
  return { st, c, rooms: R.findRooms(f), a: at(2, 3), b: at(2, 5), has: (g) => (K.contents(st, at(2, 3))[g] || 0) + (K.contents(st, at(2, 5))[g] || 0) };
}
const season = (st, day) => { st.time = (day - Wx.START_DAY) * 24 + 6; };
// ---- what the weather asks for
{ const w = world(); biome = Wd.SNOW; assert.strictEqual(Cl.required(w.st, w.c), 'wool'); biome = Wd.TUNDRA; assert.strictEqual(Cl.required(w.st, w.c), 'wool'); biome = Wd.DESERT; assert.strictEqual(Cl.required(w.st, w.c), 'linen'); biome = Wd.RAINFOREST; assert.strictEqual(Cl.required(w.st, w.c), 'linen');
  biome = Wd.TEMPERATE; season(w.st, 165); assert.strictEqual(Wx.SEASONS[Wx.seasonOf(w.st)], 'Winter'); assert.strictEqual(Cl.required(w.st, w.c), 'wool'); let found = {}; for (let d = 0; d < 360; d += 5) { season(w.st, d); found[Wx.SEASONS[Wx.seasonOf(w.st)]] = Cl.required(w.st, w.c); }
  assert.deepStrictEqual(found, { Winter: 'wool', Spring: 'either', Summer: 'linen', Autumn: 'either' }, JSON.stringify(found)); }
// ---- a morning: a fitting garment and shoes come from a store; they wear out
{ biome = Wd.DESERT; const w = world(); K.put(w.st, w.a, 'wool_clothes', 1); K.put(w.st, w.a, 'linen_clothes', 1); K.put(w.st, w.b, 'shoes', 1); Cl.morning(w.st, w.rooms, w.c);
  assert.strictEqual(w.c.clothes, 'linen', 'the desert wants linen, not the wool that lies there'); assert.strictEqual(w.c.clothesDays, 40); assert.ok(w.c.shoes); assert.strictEqual(w.c.shoesDays, 60); assert.strictEqual(w.has('linen_clothes'), 0); assert.strictEqual(w.has('wool_clothes'), 1); assert.strictEqual(w.has('shoes'), 0);
  for (let n = 0; n < 39; n++) Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothes, 'linen', 'day 40: still wearing'); Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothes, '', 'worn out after 40 days, no linen in the store'); assert.ok(w.c.shoes, 'shoes last 60 days');
  for (let n = 0; n < 20; n++) Cl.morning(w.st, w.rooms, w.c); assert.ok(!w.c.shoes, 'shoes worn out after 60 days'); }
// ---- misfit: linen in winter is changed for wool
{ biome = Wd.TEMPERATE; const w = world(); season(w.st, 40); K.put(w.st, w.a, 'linen_clothes', 1); Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothes, 'linen', 'spring: either is fine'); season(w.st, 165); K.put(w.st, w.a, 'wool_clothes', 1); Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothes, 'wool', 'winter: he changes to wool'); }
// ---- the first ten days are safe; after that no clothes means a higher illness risk
{ biome = Wd.DESERT; const w = world(); w.st.illStart = w.st.time; Cl.morning(w.st, w.rooms, w.c); assert.ok(!w.c.unclothed && !w.c.unshod, 'settlers come with their clothes'); w.st.time += 240; Cl.morning(w.st, w.rooms, w.c); assert.ok(w.c.unclothed && w.c.unshod); assert.ok(/no clothes that fit/.test(Cl.text(w.st, w.c).join(' ')));
  const sick = (set) => { const x = world(); const c = x.c; let n = 0; for (let d = 0; d < 800; d++) { x.st.time += 24; c.sick = false; c.immuneUntil = 0; c.fed = 100; c.unclothed = set; c.unshod = false; He.hourly(x.st, x.rooms, 6, null); if (c.sick) n++; } return n; };
  const bare = sick(true), dressed = sick(false); assert.ok(bare > dressed + 15 && bare > 800 * 0.04 && bare < 800 * 0.09, 'unclothed about 6 % a day vs 1 %: ' + bare + ' / ' + dressed); }
// ---- the weaver also makes linen clothes (3 flax)
{ const r = G.STATIONS.weaver.recipes.find((q) => q.id === 'linen_clothes'); assert.ok(r && r.from.flax === 3 && r.to.linen_clothes === 1 && r.cap === 8); assert.strictEqual(G.name('linen_clothes'), 'Linen clothes'); }
Wd.biomeAt = realBiome;
// ---- what is drawn on the resident
{ const Cl2 = require('../js/clothing.js'); const P0 = { hex: '', tier: 1, detail: null, stain: 0 }; assert.deepStrictEqual(Cl2.look({ clothes: 'wool', shoes: true }), Object.assign({ cloth: 'wool', shoes: true }, P0)); assert.deepStrictEqual(Cl2.look({ clothes: 'linen' }), Object.assign({ cloth: 'linen', shoes: false }, P0)); assert.deepStrictEqual(Cl2.look({ clothes: '', shoes: false }), Object.assign({ cloth: '', shoes: false }, P0)); assert.deepStrictEqual(Cl2.look({}), Object.assign({ cloth: '', shoes: false }, P0)); }
console.log('RESULT: PASS (clothes: weather, change every morning, wear, grace, illness, linen clothes, drawn on the resident)');
