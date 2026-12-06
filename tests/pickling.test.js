// VINEGAR, PICKLES, DRYING (Warrenwick spoilage.gd cook_step): only what lies above 12 fresh items of a kind is preserved; 1 fruit = 10 vinegar (up to 30);
// a pickle = vegetable or fruit + a bottle (Pocket: 1 glass) + 1 vinegar; drying needs nothing; preserved crops are eaten as they are and keep 540 days; vinegar for ever.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Cr = require('../js/crops.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: 'kitchen' }); put(7, 3, { t: 'item', kind: 'stove' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' });
  P.init(st); st.colony.started = true;
  const rooms = R.findRooms(f), a = at(2, 3), b = at(2, 5);
  return { st, rooms, a, b, tile: at(5, 3), has: (g) => (K.contents(st, a)[g] || 0) + (K.contents(st, b)[g] || 0) };
}
// ---- nothing above the reserve: nothing is preserved
{
  const { st, rooms, a, tile, has } = world(); K.put(st, a, 'potato', 12); K.put(st, a, 'glass', 3); K.put(st, a, 'vinegar', 3);
  assert.strictEqual(G.preserve(st, rooms, tile), 0); assert.strictEqual(has('potato'), 12, 'twelve fresh ones are the reserve');
}
// ---- vinegar from fruit above the reserve: 1 fruit = 10 vinegar
{
  const { st, rooms, a, b, tile, has } = world(); K.put(st, a, 'berries', 16); G.vinegar(st, rooms, 1);
  assert.strictEqual(has('berries'), 15, 'one fruit used'); assert.strictEqual(has('vinegar'), 10, '1 fruit = 10 vinegar'); assert.ok(K.total(st, a) + K.total(st, b) <= 40);
  for (let n = 0; n < 5; n++) G.vinegar(st, rooms, 1); assert.ok(has('vinegar') >= 20 && has('vinegar') <= 30, 'up to 30 and no more (the two chests hold 40): ' + has('vinegar')); assert.ok(has('berries') >= 12, 'never below the reserve');
  assert.strictEqual(G.SHELF_DAYS.vinegar, undefined, 'vinegar keeps for ever');
}
// ---- pickles: 1 + glass + vinegar; vegetables first
{
  const { st, rooms, a, b, tile, has } = world(); K.put(st, a, 'carrot', 16); K.put(st, b, 'glass', 2); K.put(st, b, 'vinegar', 5);
  assert.strictEqual(G.pickle(st, rooms, 6), 2, 'two bottles: two pickles'); assert.strictEqual(has('pickled_carrot'), 2); assert.strictEqual(has('carrot'), 14); assert.strictEqual(has('glass'), 0); assert.strictEqual(has('vinegar'), 3);
  assert.strictEqual(G.pickle(st, rooms, 6), 0, 'no bottle: no pickle');
}
// ---- drying: nothing needed, and the preserved food feeds
{
  const { st, rooms, a, b, tile, has } = world(); K.put(st, a, 'tomato', 18); K.put(st, b, 'apple', 3);
  assert.strictEqual(G.dry(st, rooms, 6), 6, 'six an hour'); assert.strictEqual(has('dried_tomato'), 6); assert.strictEqual(has('tomato'), 12);
  const ch = [a, b].find((k) => (K.contents(st, k).dried_tomato || 0) > 0); assert.ok(K.meals(st, ch) >= 1, 'dried tomatoes count as food'); const before = K.meals(st, ch); assert.strictEqual(K.takeMeal(st, ch), 'dried_tomato'); assert.strictEqual(K.meals(st, ch), before - 1);
  assert.strictEqual(G.name('pickled_carrot'), 'Pickled carrot'); assert.strictEqual(G.name('dried_bell_pepper'), 'Dried bell pepper');
}
// ---- the whole hour: order vinegar, pickles, drying; at most 6; keeps 540 days
{
  const { st, rooms, a, b, tile, has } = world(); K.put(st, a, 'grapes', 13); K.put(st, b, 'potato', 15); K.put(st, b, 'glass', 2);
  const n = G.preserve(st, rooms, tile); assert.ok(n >= 1 && n <= 6, 'at most 6: ' + n); assert.strictEqual(has('grapes'), 12, 'one grape made vinegar, down to the reserve'); assert.strictEqual(has('pickled_potato'), 2, 'then pickles, as many as there are bottles'); assert.ok(has('vinegar') >= 8, 'vinegar is left');
  const v = has('vinegar'); G.spoil(st, 100); assert.strictEqual(has('pickled_potato'), 2, 'pickles survive 100 days (a rot of 100/540 does not take a whole one yet)'); assert.strictEqual(has('vinegar'), v); G.spoil(st, 500); assert.strictEqual(has('pickled_potato'), 0, 'gone after 600 days'); assert.strictEqual(has('vinegar'), v, 'vinegar never rots');
}
console.log('RESULT: PASS (vinegar, pickles, drying, reserve, eaten as they are)');
