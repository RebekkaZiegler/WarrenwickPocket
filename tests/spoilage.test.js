// FOOD SPOILS and SALT CURES (numbers of Warrenwick: raw 60 days, dishes 15, preserved 540); the cook salts meals with salt from the miner.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js');
const W = 40, H = 12, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: x === 5 && y === 7 ? 'door' : 'wall' });
  put(2, 3, { t: 'item', kind: 'kitchen' }); put(3, 3, { t: 'item', kind: 'stove' }); put(7, 3, { t: 'item', kind: 'chest' });
  P.init(st); st.colony.started = true; st.citizens.length = 0;
  return { st, f, rooms: () => R.findRooms(f), shop: at(7, 3) };
}
const hours = (w, n) => { for (let h = 0; h < n; h++) P.update(w.st, w.rooms(), 0, 12, 1); };

// ---- spoilage with the numbers of Warrenwick: ONCE a day at 06:00; grain (raw) 60 days, meals (dishes) 15 days, cured (preserved) 540 days; a fraction carries over; what is gone is counted
{
  const w = world(); w.st.time = 0; w.st.stock = w.st.stock || {}; w.st.stock[w.shop] = { meals: 30, grain: 60, cured: 54 }; // (set directly: a chest holds only 20)
  assert.strictEqual(G.SHELF_DAYS.grain, 60); assert.strictEqual(G.SHELF_DAYS.meals, 15); assert.strictEqual(G.SHELF_DAYS.cured, 540); assert.strictEqual(G.SHELF_DAYS.smoked, 540); assert.strictEqual(G.SHELF_DAYS.flour, 540); assert.strictEqual(G.SHELF_DAYS.potato, 60, 'every raw crop keeps 60 days'); assert.strictEqual(G.SHELF_DAYS.flax, undefined, 'flax does not rot');
  hours(w, 5); assert.strictEqual(K.contents(w.st, w.shop).meals, 30, 'nothing before 06:00');
  hours(w, 1); assert.strictEqual(K.contents(w.st, w.shop).meals, 28, 'at 06:00 the day counts: 30 / 15 = 2 meals');
  const s = K.contents(w.st, w.shop); assert.strictEqual(s.grain, 59, '60 / 60 = 1 grain'); assert.strictEqual(s.cured, 54 - 0, '54 / 540 = 0.1: a fraction, nothing yet');
  hours(w, 24 * 9); assert.strictEqual(K.contents(w.st, w.shop).cured, 53, 'after 10 days one cured item (10 x 0.1)');
  assert.strictEqual(w.st.spoiled, 30 + 60 + 54 - (K.contents(w.st, w.shop).meals + K.contents(w.st, w.shop).grain + K.contents(w.st, w.shop).cured), 'what spoiled is counted');
  assert.ok(G.ROT.meals > 30 * G.ROT.cured, 'preserved food keeps 36 times as long as a dish');
}
// ---- a damp store (water within 3 tiles) loses its food twice as fast
{
  const w = world(); w.st.land = { ground: new Uint8Array(W * H).fill(6), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] };
  assert.strictEqual(G.damp(w.st, w.shop), false); (w.st.stock = w.st.stock || {})[w.shop] = { meals: 30 };
  w.st.land.ground[at(7 + 3, 3)] = 2; assert.strictEqual(G.damp(w.st, w.shop), true, 'a river 3 tiles away');
  G.spoil(w.st, 1); assert.strictEqual(K.contents(w.st, w.shop).meals, 26, 'x2: 30 / 15 x 2 = 4 meals');
  w.st.land.ground[at(7 + 3, 3)] = 6; w.st.land.ground[at(7 + 4, 3)] = 2; assert.strictEqual(G.damp(w.st, w.shop), false, '4 tiles away is dry');
}
// ---- curing as the cook does it: 1 item + 1 salt = 1 cured; only what is above the reserve of 12 fresh; no salt: nothing
{
  const w = world(); K.put(w.st, w.shop, 'meals', 12); K.put(w.st, w.shop, 'salt', 2);
  assert.strictEqual(G.cure(w.st, w.rooms(), at(2, 3)), 0, '12 meals are the reserve: nothing is salted');
  K.put(w.st, w.shop, 'meals', 1);
  assert.strictEqual(G.cure(w.st, w.rooms(), at(2, 3)), 1); assert.deepStrictEqual(K.contents(w.st, w.shop), { meals: 12, salt: 1, cured: 1 });
  K.put(w.st, w.shop, 'meals', 4);
  assert.strictEqual(G.cure(w.st, w.rooms(), at(2, 3)), 1, 'one salt left: one item'); assert.deepStrictEqual(K.contents(w.st, w.shop), { meals: 15, cured: 2 });
  const n = world(); K.put(n.st, n.shop, 'meals', 20);
  assert.strictEqual(G.cure(n.st, n.rooms(), at(2, 3)), 0, 'no salt: nothing is salted');
}
// ---- the cook does it himself in his hour of work (and cooks first); the Town Hall counts cured meals as meals too
{
  const w = world(), c = P.person(w.st, { x: 2, y: 4 }); c.job = at(2, 3); c.state = 'working'; w.st.citizens.push(c);
  K.put(w.st, w.shop, 'grain', 4); K.put(w.st, w.shop, 'meals', 12); K.put(w.st, w.shop, 'salt', 3);
  P.produce(w.st, w.rooms());
  assert.deepStrictEqual(K.contents(w.st, w.shop), { grain: 2, meals: 12, salt: 1, cured: 2 }, 'cooked 2 (now 14), then 2 above the reserve of 12 are salted');
  assert.strictEqual(K.meals(w.st, w.shop), 14);
}
// ---- eating: the fresh meal first, then the cured one
{
  const w = world(); K.put(w.st, w.shop, 'meals', 1); K.put(w.st, w.shop, 'cured', 1);
  assert.strictEqual(K.takeMeal(w.st, w.shop), 'meals'); assert.strictEqual(K.takeMeal(w.st, w.shop), 'cured'); assert.strictEqual(K.takeMeal(w.st, w.shop), null);
}
// ---- SMOKING: without salt the cook smokes with coal (1 meal + 1 coal = 1 smoked), only above the reserve of 12; salt is used first
{
  const w = world(), tile = at(2, 3); K.put(w.st, w.shop, 'meals', 16); K.put(w.st, w.shop, 'coal', 3);
  assert.strictEqual(G.smoke(w.st, w.rooms(), tile), 3, 'coal 3: three items'); assert.deepStrictEqual(K.contents(w.st, w.shop), { meals: 13, smoked: 3 });
  assert.strictEqual(G.smoke(w.st, w.rooms(), tile), 0, 'no coal left');
  const n = world(); K.put(n.st, n.shop, 'meals', 12); K.put(n.st, n.shop, 'coal', 2);
  assert.strictEqual(G.smoke(n.st, n.rooms(), tile), 0, 'the reserve of 12 stays fresh');
  const m = world(); K.put(m.st, m.shop, 'meals', 15); K.put(m.st, m.shop, 'salt', 1); K.put(m.st, m.shop, 'coal', 3);
  assert.strictEqual(G.preserve(m.st, m.rooms(), tile), 3); assert.deepStrictEqual(K.contents(m.st, m.shop), { meals: 12, coal: 1, cured: 1, smoked: 2 }, 'salt first (1), then smoke (2)');
  assert.strictEqual(K.meals(m.st, m.shop), 15, 'cured and smoked meals feed too'); K.remove(m.st, m.shop, 'meals', 12); K.remove(m.st, m.shop, 'cured', 1);
  assert.strictEqual(K.takeMeal(m.st, m.shop), 'smoked');
}
// ---- FLOUR: grain above 24 (over all stores) is ground 1 : 1; flour keeps 540 days and is cooked when the grain is gone
{
  const w = world(), tile = at(2, 3); K.put(w.st, w.shop, 'grain', 20);
  assert.strictEqual(G.flour(w.st, w.rooms(), tile), 0, '20 grain: below the reserve of 24');
  const st = w.st; const shop2 = at(8, 5); w.f.cells[shop2] = { t: 'item', kind: 'chest' }; w.f.plan[shop2] = { t: 'item', kind: 'chest' }; st.stock[shop2] = { grain: 20 };
  const rooms = w.rooms(), made = G.flour(st, rooms, tile);
  assert.ok(made > 0 && made <= 6, 'above 24 over two chests: a few items'); const left = (K.contents(st, w.shop).grain || 0) + (K.contents(st, shop2).grain || 0);
  assert.strictEqual(left, 40 - made); assert.ok(left >= G.WHEAT_RESERVE, 'the reserve stays');
  const c = world(), cook = P.person(c.st, { x: 2, y: 4 }); cook.job = at(2, 3); cook.state = 'working'; c.st.citizens.push(cook); K.put(c.st, c.shop, 'flour', 5);
  P.produce(c.st, c.rooms()); assert.deepStrictEqual(K.contents(c.st, c.shop), { flour: 3, meals: 2 }, 'no grain: the cook cooks flour');
  assert.ok(G.ROT.flour === G.ROT.cured, 'flour keeps as long as preserved food');
}
console.log('RESULT: PASS (spoilage, curing with salt, smoking, flour)');
