// BAKING (Warrenwick cooking.gd, baker level 1): 3 grain -> 5 bread (only grain above the 24 the dough keeps), 2 durum -> 2 flatbread; both are cooked food (15 days) and are eaten as they are.
const assert = require('assert');
const R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), P = require('../js/population.js');
const W = 40, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(4, 3, { t: 'item', kind: 'chest' }); P.init(st);
  const a = at(2, 3), b = at(2, 5), c = at(4, 3);
  return { st, rooms: R.findRooms(f), a, b, c, has: (g) => [a, b, c].reduce((n, k) => n + (K.contents(st, k)[g] || 0), 0) };
}
{ const { st, rooms, a, has } = world(); K.put(st, a, 'grain', 20); assert.strictEqual(G.bake(st, rooms, 6), 0, 'below the dough reserve: no bread'); assert.strictEqual(has('bread'), 0); }
{ const { st, rooms, a, b, has } = world(); K.put(st, a, 'grain', 20); K.put(st, b, 'grain', 10);
  assert.strictEqual(G.bake(st, rooms, 6), 2, 'only 6 above the reserve: two batches'); assert.strictEqual(has('bread'), 10, '3 grain -> 5 bread'); assert.strictEqual(has('grain'), 24, 'the reserve stays'); assert.strictEqual(G.name('bread'), 'Bread'); }
{ const { st, rooms, a, c, has } = world(); K.put(st, a, 'durum', 7);
  assert.strictEqual(G.bake(st, rooms, 6), 3, 'durum in pairs'); assert.strictEqual(has('flatbread'), 6); assert.strictEqual(has('durum'), 1);
  const k = [a, c].find((q) => (K.contents(st, q).flatbread || 0) > 0); assert.strictEqual(K.takeMeal(st, k), 'flatbread', 'flatbread is food'); assert.strictEqual(G.SHELF_DAYS.bread, 15); assert.strictEqual(G.SHELF_DAYS.flatbread, 15); }
console.log('RESULT: PASS (baking: bread, flatbread, reserve, eaten as it is)');
