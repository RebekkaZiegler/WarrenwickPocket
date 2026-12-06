// NUTRITION (Warrenwick hunger.gd value_of): every food fills its own points (20 = full; Pocket 5 fed per point); the plain meal is a full meal; he takes the plain meal first, then the most filling food;
// what he pays follows what it fills.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js');
const W = 24, H = 14, at = (x, y) => y * W + x;
// ---- the table: the values of the original
{ const n = K.nutrition; assert.strictEqual(n('meals'), 20); assert.strictEqual(n('bread'), 5); assert.strictEqual(n('cookie'), 2); assert.strictEqual(n('cake'), 10); assert.strictEqual(n('steak_dinner'), 14); assert.strictEqual(n('ramen'), 12); assert.strictEqual(n('fish_dinner'), 11); assert.strictEqual(n('lembas_scone'), 8);
  assert.strictEqual(n('pickled_carrot'), 3); assert.strictEqual(n('dried_apple'), 2.5); assert.strictEqual(n('cured'), 6); assert.strictEqual(n('smoked'), 7); assert.strictEqual(n('grain'), 0, 'raw grain is no food'); assert.strictEqual(n('butter'), 0, 'butter is only an ingredient');
  for (const g of K.NUTRITION ? Object.keys(K.NUTRITION) : []) assert.ok(G.name(g), g + ' has a name'); assert.ok(/fills 10 of 20 points \(50 of 100\)/.test(G.SOURCE.cake), 'the goods card says what it fills'); }
// ---- he takes the plain meal first, then the most filling food
{ const st = B.newState(W, H, 1); K.put(st, 5, 'bread', 3); K.put(st, 5, 'cake', 1); K.put(st, 5, 'steak_dinner', 1); K.put(st, 5, 'meals', 1); K.put(st, 5, 'cookie', 1);
  assert.deepStrictEqual([K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5), K.takeMeal(st, 5)], ['meals', 'steak_dinner', 'cake', 'bread', 'bread', 'bread', 'cookie', null]); }
// ---- eating from a chest of the hall fills by the food: bread 25, cake 50, a plain meal 100 (never over 100)
function hall(food, fed) {
  const st = B.newState(W, H, 1), f = st.floors[0]; const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(3, 3, { t: 'item', kind: 'townhall' }); put(6, 3, { t: 'item', kind: 'chest' }); P.init(st); st.colony.started = true;
  const c = P.person(st, { x: 5, y: 5 }); c.fed = fed; st.citizens.push(c); K.put(st, at(6, 3), food, 1);
  const rooms = () => R.findRooms(f); for (let n = 0; n < 25 / 0.05; n++) C.update(st, rooms(), 0.05, 12); return { st, c };
}
{ assert.strictEqual(hall('bread', 30).c.fed, 55, 'bread: +25'); assert.strictEqual(hall('cake', 30).c.fed, 80, 'cake: +50'); assert.strictEqual(hall('steak_dinner', 30).c.fed, 100, 'steak dinner: +70'); assert.strictEqual(hall('meals', 30).c.fed, 100, 'a plain meal fills up');
  assert.strictEqual(hall('cookie', 30).c.fed, 40, 'a cookie: +10'); assert.strictEqual(hall('lembas_scone', 38).c.fed, 78); }
console.log('RESULT: PASS (nutrition: the values of the original, the most filling food first, bread / cake / dishes fill by their points)');
