// DAIRY and the baker's recipes with milk, butter and eggs (cooking.gd): the cook makes butter / cheddar / feta / yoghurt / cream cheese from milk (the one of which there is least, up to 8 of each);
// the baker's recipes are blocked behind the building level and (on their own) capped; sugar comes from the planter.
const assert = require('assert');
const R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), P = require('../js/population.js');
const W = 40, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(4, 3, { t: 'item', kind: 'chest' }); put(6, 3, { t: 'item', kind: 'baker' }); put(7, 3, { t: 'item', kind: 'stove' }); P.init(st);
  const a = at(2, 3), b = at(2, 5), c = at(4, 3);
  return { st, rooms: R.findRooms(f), a, b, c, tile: at(6, 3), has: (g) => [a, b, c].reduce((n, k) => n + (K.contents(st, k)[g] || 0), 0) };
}
// ---- the cook's dairy
{ const w = world(); K.put(w.st, w.a, 'milk', 20); assert.strictEqual(G.dairy(w.st, w.rooms, 5), 5, 'five steps');
  assert.deepStrictEqual(['butter', 'cheddar', 'feta', 'yoghurt', 'cream_cheese'].map(w.has), [3, 2, 1, 2, 2], '6 -> 3, 4 -> 2, 2 -> 1, 2 -> 2, 4 -> 2: one of each, the least first'); assert.strictEqual(w.has('milk'), 2);
  assert.strictEqual(K.takeMeal(w.st, w.a) || K.takeMeal(w.st, w.b) || K.takeMeal(w.st, w.c), (K.contents(w.st, w.a).cheddar || K.contents(w.st, w.b).cheddar || K.contents(w.st, w.c).cheddar) ? 'cheddar' : 'yoghurt', 'cheese is food'); }
{ const w = world(); K.put(w.st, w.a, 'milk', 12); K.put(w.st, w.b, 'butter', 8); G.dairy(w.st, w.rooms, 6); assert.strictEqual(w.has('butter'), 8, 'he stops at 8 of a kind'); assert.ok(w.has('cheddar') > 0); assert.strictEqual(G.SHELF_DAYS.butter, 60); assert.strictEqual(G.SHELF_DAYS.yoghurt, 15); }
{ const w = world(); K.put(w.st, w.a, 'milk', 3); assert.strictEqual(G.dairy(w.st, w.rooms, 6), 1, 'only the 2-milk products are possible: 1 feta'); }
// ---- the baker: manchet bread (butter), levels, caps
const bake = (w, cook) => G.workshop(w.st, w.rooms, 'baker', w.tile, cook || {});
{ const w = world(); K.put(w.st, w.a, 'durum', 6); K.put(w.st, w.b, 'butter', 1); K.put(w.st, w.c, 'coal', 2); K.put(w.st, w.c, 'milk', 1);
  assert.strictEqual(bake(w), 1); assert.ok(w.has('manchet_bread') === 2 || w.has('flatbread') === 2, 'one of the two level 1 recipes'); bake(w); bake(w); assert.strictEqual(w.has('manchet_bread'), 2, '2 durum + butter -> 2 manchet bread (the dough is skipped)'); assert.strictEqual(w.has('butter'), 0);
  assert.strictEqual(G.addBill(w.st, w.tile, 'baker', 'milky_bread', 'times', 1), null, 'milky bread is level 4'); }
{ const w = world(); K.put(w.st, w.a, 'durum', 8); K.put(w.st, w.b, 'milk', 1); K.put(w.st, w.c, 'coal', 2); w.st.creative = true; for (let i = 0; i < 3; i++) G.upgrade(w.st, w.tile, 'baker'); w.st.creative = false;
  G.addBill(w.st, w.tile, 'baker', 'milky_bread', 'times', 1); assert.strictEqual(bake(w), 1); assert.strictEqual(w.has('milky_bread'), 4, '8 durum + 1 milk -> 4'); assert.strictEqual(w.has('milk'), 0); }
{ const w = world(); K.put(w.st, w.a, 'durum', 12); K.put(w.st, w.b, 'flatbread', 8); K.put(w.st, w.c, 'coal', 2); assert.strictEqual(bake(w), 0, 'on its own he stops at 8 flatbread (cap)'); }
// ---- recipes that need sugar wait for the planter
{ const w = world(); K.put(w.st, w.a, 'durum', 2); K.put(w.st, w.a, 'butter', 2); K.put(w.st, w.b, 'egg', 2); K.put(w.st, w.b, 'berries', 2); K.put(w.st, w.c, 'coal', 2); G.addBill(w.st, w.tile, 'baker', 'muffin', 'times', 1); assert.strictEqual(bake(w), 0, 'no sugar: no muffin');
  K.put(w.st, w.c, 'sugar', 1); assert.strictEqual(bake(w), 1); assert.strictEqual(w.has('muffin'), 1); assert.strictEqual(G.name('plain_cheesecake'), 'Cheesecake'); }
console.log('RESULT: PASS (dairy, butter bread, milky bread, caps, levels, sugar needed)');
