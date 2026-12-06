// CREATIVE TUNING: every placeholder number can be changed (st.tuning); the modules read it. Defaults stay the defaults; values clamp; saved with the game.
const assert = require('assert');
const T = require('../js/tuning.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), Cd = require('../js/candles.js'), Ld = require('../js/laundry.js'), Cl = require('../js/clothing.js'), Wh = require('../js/warehouse.js'), Bk = require('../js/beekeeping.js'), He = require('../js/healing.js'), Wd = require('../js/world.js');
const W = 40, at = (x, y) => y * W + x; Wd.biomeAt = () => Wd.TEMPERATE; Wd.flowersAt = () => ['daisy'];
// ---- the registry
assert.ok(T.PARAMS.length >= 40); assert.strictEqual(T.get(undefined, 'candles.burn'), 36); assert.strictEqual(T.get({}, 'candles.burn'), 36);
const st0 = {}; assert.strictEqual(T.set(st0, 'candles.burn', 12), 12); assert.strictEqual(T.get(st0, 'candles.burn'), 12); assert.strictEqual(T.set(st0, 'candles.burn', 99999), 1000, 'clamped to the maximum'); assert.strictEqual(T.set(st0, 'candles.burn', -5), 1);
assert.strictEqual(T.set(st0, 'candles.burn', 36), 36); assert.ok(!('candles.burn' in st0.tuning), 'the default is not stored'); assert.strictEqual(T.step(st0, 'candles.burn', 1), 42); assert.strictEqual(T.step(st0, 'candles.burn', -1), 36);
T.set(st0, 'laundry.price', 5); T.set(st0, 'shop.stock', 9); assert.strictEqual(T.changed(st0), 2); assert.strictEqual(T.changed(st0, 'Laundry'), 1); assert.strictEqual(T.reset(st0, 'Laundry'), 1); assert.strictEqual(T.changed(st0), 1); assert.strictEqual(T.reset(st0), 1); assert.strictEqual(T.changed(st0), 0);
assert.deepStrictEqual(JSON.parse(JSON.stringify((() => { const s = {}; T.set(s, 'economy.wage', 3); return s.tuning; })())), { 'economy.wage': 3 }, 'plain data: saved with the game');
for (const p of T.PARAMS) { assert.ok(p.min <= p.def && p.def <= p.max, p.k + ' default in range'); assert.ok(p.step > 0); }
// ---- a world
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'chest', kind: 'chest' }); f.cells[at(2, 3)] = { t: 'item', kind: 'chest' }; f.plan[at(2, 3)] = { t: 'item', kind: 'chest' }; put(5, 4, { t: 'item', kind: 'candle' }); put(14, 4, { t: 'item', kind: 'laundry' }); put(16, 4, { t: 'item', kind: 'beekeeper' });
  P.init(st); st.colony.started = true; st.illStart = -9999; const rooms = R.findRooms(f), c = P.person(st, { x: 3, y: 3 }); c.id = 1; st.citizens.push(c); return { st, rooms, c, chest: at(2, 3) };
}
// ---- candles: burn time and price
{ const w = world(); T.set(w.st, 'candles.burn', 4); for (let i = 0; i < 3; i++) Cd.hourly(w.st, w.rooms, 22); assert.ok(!w.st.floors[0].cells[at(5, 4)].out); Cd.hourly(w.st, w.rooms, 22); assert.ok(w.st.floors[0].cells[at(5, 4)].out, 'burnt after 4 hours instead of 36');
  T.set(w.st, 'candles.price', 7); w.c.money = 6; K.put(w.st, w.chest, 'candle', 1); Cd.hourly(w.st, w.rooms, 8); assert.ok(w.st.floors[0].cells[at(5, 4)].out, 'price 7: he has 6'); w.c.money = 9; Cd.hourly(w.st, w.rooms, 8); assert.ok(!w.st.floors[0].cells[at(5, 4)].out); assert.strictEqual(w.c.money, 2);
  T.set(w.st, 'candles.darkFrom', 23); T.set(w.st, 'candles.burn', 36); w.st.floors[0].cells[at(5, 4)].burn = 5; Cd.hourly(w.st, w.rooms, 20); assert.strictEqual(w.st.floors[0].cells[at(5, 4)].burn, 5, 'dark only from 23 now'); }
// ---- laundry price, wash threshold, wear, clothes life
{ const w = world(); const lt = at(14, 4), l = P.person(w.st, { x: 13, y: 4 }); l.job = lt; w.st.citizens.push(l); w.c.clothes = 'wool'; w.c.garment = 'wool_clothes'; w.c.clothesDays = 40; w.c.dirt = 30; w.c.money = 50;
  T.set(w.st, 'laundry.washAt', 20); T.set(w.st, 'laundry.price', 9); assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 1); assert.strictEqual(w.c.money, 41); T.set(w.st, 'laundry.hour', 9); w.c.dirt = 80; assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 0, 'new hour'); assert.strictEqual(Ld.daily(w.st, w.rooms, 9), 1);
  T.set(w.st, 'laundry.wearPct', 0); w.c.dirt = 80; w.c.clothesDays = 40; T.set(w.st, 'laundry.hour', 7); Ld.daily(w.st, w.rooms, 7); assert.strictEqual(w.c.clothesDays, 40, 'wear 0 %: nothing lost');
  T.set(w.st, 'clothes.life1', 77); K.put(w.st, w.chest, 'wool_clothes', 1); w.c.clothes = ''; w.c.garment = ''; w.st.time = 6; Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothesDays, 77, 'life of plain clothes');
  T.set(w.st, 'clothes.dirtDay', 10); w.c.dirt = 0; Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.dirt, 10); T.set(w.st, 'clothes.stainAt', 5); assert.strictEqual(Cl.stain(w.c, w.st), 1); T.set(w.st, 'clothes.dirtyAt', 8); assert.strictEqual(Cl.stain(w.c, w.st), 2); assert.ok(Cl.illness(w.c, w.st) >= 0.03); T.set(w.st, 'clothes.illDirtyPct', 40); assert.ok(Cl.illness(w.c, w.st) >= 0.4 && Cl.illness(w.c, w.st) < 0.5, 'dirty illness 40 %'); }
// ---- economy: wage and meal price; warehouse: markup, keep, loads
{ const w = world(); w.c.job = at(14, 4); w.c.state = 'working'; w.st.colony.money = 100; T.set(w.st, 'economy.wage', 5); const m = w.c.money || 0; P.payWages(w.st, () => {}); assert.strictEqual(w.c.money, m + 5); assert.strictEqual(w.st.colony.money, 95);
  assert.strictEqual(Wh.sellPrice('wood'), 3); T.set(w.st, 'warehouse.markupPct', 100); assert.strictEqual(Wh.sellPrice('wood', w.st), 4); T.set(w.st, 'warehouse.markupPct', 0); assert.strictEqual(Wh.sellPrice('wood', w.st), 3, 'at least +1');
  T.set(w.st, 'shop.retailPct', 100); assert.strictEqual(Wh.retail('wood', w.st), 6); T.set(w.st, 'warehouse.keep', 2); K.put(w.st, w.chest, 'wood', 5); assert.deepStrictEqual(Wh.surplus(w.st, w.rooms), [['wood', 3]]); }
// ---- bees and poison
{ const w = world(); const bt = at(16, 4); T.set(w.st, 'bees.fillHours', 3); T.set(w.st, 'bees.hivesPerLevel', 5); assert.strictEqual(Bk.maxHives(w.st, bt), 5); for (let i = 0; i < 3; i++) { w.st.time += 1; Bk.hour(w.st); } assert.strictEqual(Bk.ready(w.st, bt), 5, '5 hives ready after 3 hours');
  const C = require('../js/citizens.js'); assert.ok(Math.abs(He.eatRisk(w.st, 'meals', null) - 0.005) < 1e-9); T.set(w.st, 'poison.permille', 1000); assert.strictEqual(He.eatRisk(w.st, 'meals', null), 1); T.set(w.st, 'poison.permille', 0); assert.strictEqual(He.eatRisk(w.st, 'meals', null), 0); assert.strictEqual(C.MEAL_PRICE, 4); }
// ---- building costs and upgrade costs, healing / herding / fishing / bee rates
{ const w = world(); const G = require('../js/goods.js'); assert.deepStrictEqual(B.materialsOf({ t: 'item', kind: 'hospital' }, w.st), { wood: 4, stone: 3 }); T.set(w.st, 'build.costPct', 50); assert.deepStrictEqual(B.materialsOf({ t: 'item', kind: 'hospital' }, w.st), { wood: 2, stone: 2 }); T.set(w.st, 'build.costPct', 0); assert.deepStrictEqual(B.materialsOf({ t: 'wall' }, w.st), {}, 'free'); T.set(w.st, 'build.costPct', 200); assert.strictEqual(B.materialsOf({ t: 'item', kind: 'chest' }, w.st).wood, 4);
  assert.deepStrictEqual(G.upgradeCost(2), { wood: 6, stone: 4 }); T.set(w.st, 'upgrade.costPct', 50); assert.deepStrictEqual(G.upgradeCost(2, w.st), { wood: 3, stone: 2 }); T.set(w.st, 'upgrade.costPct', 0); assert.deepStrictEqual(G.upgradeCost(2, w.st), {}); }
{ const w = world(); const Fs = require('../js/fishing.js'), Hr = require('../js/herding.js'); T.set(w.st, 'herding.perLevel', 5); assert.strictEqual(Hr.maxAnimals(w.st, at(16, 4)), 5);
  T.set(w.st, 'fishing.minWater', 0); assert.strictEqual(Fs.missing(w.st, w.rooms, at(16, 4)), 'rod', 'no water needed any more: only the rod is missing'); T.set(w.st, 'fishing.minWater', 9999 > 200 ? 200 : 9999); assert.strictEqual(Fs.missing(w.st, w.rooms, at(16, 4)), 'water');
  const bt = at(16, 4); T.set(w.st, 'bees.fillHours', 1); T.set(w.st, 'bees.combPerHive', 7); Bk.setCollect(w.st, bt, 'comb'); w.st.time += 1; Bk.hour(w.st); K.put(w.st, w.chest, 'glass', 0); const l = P.person(w.st, { x: 15, y: 4 }); assert.ok(Bk.work(w.st, w.rooms, bt) >= 1); assert.strictEqual(K.contents(w.st, w.chest).honeycomb, 14, '7 combs per hive now, 2 hives'); }
console.log('RESULT: PASS (creative tuning: registry, clamp, reset, saved; candles, laundry, clothes, economy, warehouse, bees and poisoning read it)');
