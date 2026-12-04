// FOOD SPOILS and SALT CURES: meals go bad fast, grain slowly, cured (salted) meals hardly at all; the cook salts meals with salt from the miner.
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

// ---- spoilage: a meal keeps about 3 days (1/72 an hour), grain 60 days, a cured meal 30 days; a fraction carries over; what is gone is counted
{
  const w = world(); K.put(w.st, w.shop, 'meals', 10); K.put(w.st, w.shop, 'grain', 5); K.put(w.st, w.shop, 'cured', 5);
  hours(w, 7); assert.strictEqual(K.contents(w.st, w.shop).meals, 10, '10 meals x 1/72 x 7 hours = 0.97: nothing yet');
  hours(w, 1); assert.strictEqual(K.contents(w.st, w.shop).meals, 9, 'in the 8th hour the first one is gone (1.1)');
  hours(w, 16);
  const s = K.contents(w.st, w.shop);
  assert.strictEqual(s.meals, 7, 'a third of the meals is gone after a day (24 / 72 of 10 = 3.3): ' + s.meals);
  assert.ok(s.grain === 5 && s.cured === 5, 'grain and cured meals keep for a day: ' + JSON.stringify(s));
  assert.strictEqual(w.st.spoiled, 20 - s.meals - (s.grain || 0) - (s.cured || 0), 'what spoiled is counted');
  hours(w, 24 * 29); const later = K.contents(w.st, w.shop); assert.ok(!later.meals, 'a month later every fresh meal is gone'); assert.ok(later.cured >= 1 && later.cured <= 3, 'a month later about a third of the cured meals are left: ' + later.cured);
  assert.ok(G.ROT.meals > 5 * G.ROT.cured, 'salting makes food keep several times as long');
}
// ---- curing: 6 meals in a store and 1 salt: the cook salts 4 meals into 4 cured meals; no salt or too few meals: nothing
{
  const w = world(); K.put(w.st, w.shop, 'meals', 5); K.put(w.st, w.shop, 'salt', 2);
  assert.strictEqual(G.cure(w.st, w.rooms(), at(2, 3)), 0, '5 meals are not enough to salt');
  K.put(w.st, w.shop, 'meals', 3);
  assert.strictEqual(G.cure(w.st, w.rooms(), at(2, 3)), 4); assert.deepStrictEqual(K.contents(w.st, w.shop), { meals: 4, salt: 1, cured: 4 });
  const n = world(); K.put(n.st, n.shop, 'meals', 8);
  assert.strictEqual(G.cure(n.st, n.rooms(), at(2, 3)), 0, 'no salt: nothing is salted');
}
// ---- the cook does it himself in his hour of work (and cooks first); the Town Hall counts cured meals as meals too
{
  const w = world(), c = P.person(w.st, { x: 2, y: 4 }); c.job = at(2, 3); c.state = 'working'; w.st.citizens.push(c);
  K.put(w.st, w.shop, 'grain', 4); K.put(w.st, w.shop, 'meals', 4); K.put(w.st, w.shop, 'salt', 1);
  P.produce(w.st, w.rooms());
  assert.deepStrictEqual(K.contents(w.st, w.shop), { grain: 2, meals: 2, cured: 4 }, 'cooked 2 (now 6), then salted 4');
  assert.strictEqual(K.meals(w.st, w.shop), 6);
}
// ---- eating: the fresh meal first, then the cured one
{
  const w = world(); K.put(w.st, w.shop, 'meals', 1); K.put(w.st, w.shop, 'cured', 1);
  assert.strictEqual(K.takeMeal(w.st, w.shop), 'meals'); assert.strictEqual(K.takeMeal(w.st, w.shop), 'cured'); assert.strictEqual(K.takeMeal(w.st, w.shop), null);
}
console.log('RESULT: PASS (spoilage, curing with salt)');
