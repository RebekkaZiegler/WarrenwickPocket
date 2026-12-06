// THE CHEF (Warrenwick cooking.gd chef_recipes): the Kitchen block at level 4 also makes the 15 dishes; preparations (bowl, cooked rice, broth, cornmeal, tortillas, raw noodle, soy sauce) only when a dish needs them;
// the chef keeps 6 of each dish; below level 4 he makes none; fish does not exist in Pocket yet.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js');
const W = 40, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: 'kitchen' }); put(7, 3, { t: 'item', kind: 'stove' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); P.init(st); st.colony.started = true;
  const a = at(2, 3), b = at(2, 5), tile = at(5, 3), c = P.person(st, { x: 5, y: 4 }); c.job = tile; c.state = 'working'; st.citizens.push(c);
  return { st, rooms: R.findRooms(f), a, b, tile, has: (g) => (K.contents(st, a)[g] || 0) + (K.contents(st, b)[g] || 0), hour: () => P.produce(st, R.findRooms(f)) };
}
const level4 = (w) => { w.st.creative = true; for (let n = 0; n < 3; n++) G.upgrade(w.st, w.tile, 'kitchen'); assert.strictEqual(G.levelOf(w.st, w.tile), 4); };
// ---- 15 dishes + 7 preparations, all level 4
{ const rs = G.STATIONS.kitchen.recipes; assert.strictEqual(rs.filter((q) => !q.prep).length, 15, '15 dishes'); assert.strictEqual(rs.filter((q) => q.prep).length, 7); assert.ok(rs.every((q) => q.level === 4)); assert.strictEqual(G.name('ramen'), 'Ramen'); assert.strictEqual(G.name('soy_sauce'), 'Soy sauce'); }
// ---- below level 4 the chef makes nothing; at level 4 he makes the dish (here the hand pie)
{ const w = world(); K.put(w.st, w.a, 'durum', 2); K.put(w.st, w.a, 'garlic', 1); K.put(w.st, w.b, 'mushroom', 1); K.put(w.st, w.b, 'onion', 1); K.put(w.st, w.b, 'meat', 1);
  assert.strictEqual(G.recipesAt(w.st, 'kitchen', w.tile).length, 0, 'level 1: no recipes'); const lv1 = world(); K.put(lv1.st, lv1.a, 'durum', 2); K.put(lv1.st, lv1.a, 'garlic', 1); K.put(lv1.st, lv1.b, 'mushroom', 1); K.put(lv1.st, lv1.b, 'onion', 1); lv1.hour(); assert.strictEqual(lv1.has('hand_pie'), 0, 'level 1: no dish'); level4(w); w.hour(); assert.strictEqual(w.has('hand_pie'), 1, 'level 4: the chef bakes a hand pie');
  const k = [w.a, w.b].find((q) => (K.contents(w.st, q).hand_pie || 0) > 0); assert.strictEqual(K.takeMeal(w.st, k), 'hand_pie', 'a dish is food'); assert.strictEqual(G.SHELF_DAYS.hand_pie, 15); }
// ---- preparations only when a dish needs them: nothing is made from corn alone, but with ramen's other ingredients the noodle and the sauce are
{ const w = world(); level4(w); K.put(w.st, w.a, 'corn', 4); K.put(w.st, w.a, 'durum', 3); K.put(w.st, w.a, 'wood', 3); w.hour(); w.hour(); assert.strictEqual(w.has('cornmeal') + w.has('bowl') + w.has('raw_noodle'), 0, 'no dish could use them: nothing prepared'); }
{ const w = world(); level4(w); K.put(w.st, w.a, 'dried_kelp', 1); K.put(w.st, w.a, 'garlic', 1); K.put(w.st, w.a, 'onion', 1); K.put(w.st, w.b, 'durum', 1); K.put(w.st, w.b, 'soy', 2);
  for (let n = 0; n < 6; n++) w.hour(); assert.strictEqual(w.has('ramen'), 1, 'noodle, two soy sauces, then the ramen: ' + JSON.stringify([K.contents(w.st, w.a), K.contents(w.st, w.b)])); assert.strictEqual(w.has('dried_kelp'), 0); assert.strictEqual(w.has('raw_noodle') + w.has('soy_sauce'), 0, 'the preparations were used up'); }
// ---- a chain: bowl (3 planks -> 4) -> cooked rice -> stuffed pepper
{ const w = world(); level4(w); for (const [g, n] of [['wood', 3], ['rice', 1], ['bell_pepper', 1], ['tomato', 1], ['carrot', 1], ['garlic', 1], ['eggplant', 1]]) K.put(w.st, n > 1 || g === 'wood' ? w.a : w.b, g, n);
  for (let n = 0; n < 6; n++) w.hour(); assert.strictEqual(w.has('stuffed_pepper'), 1, 'planks -> bowls -> cooked rice -> stuffed pepper: ' + JSON.stringify([K.contents(w.st, w.a), K.contents(w.st, w.b)])); assert.strictEqual(w.has('bowl'), 3, '4 bowls, 1 used'); }
// ---- the stock limit: 6 of a dish; fish dishes wait (no fishing)
{ const w = world(); level4(w); K.put(w.st, w.a, 'garlic', 2); K.put(w.st, w.a, 'cabbage', 2); K.put(w.st, w.b, 'onion', 1); K.put(w.st, w.b, 'fish', 1); K.put(w.st, w.b, 'mushroom', 1); w.hour(); assert.strictEqual(w.has('fish_dinner'), 1, 'with fish in the store the dish works');
  const x = world(); level4(x); K.put(x.st, x.a, 'stew_trencher', 6); K.put(x.st, x.b, 'manchet_bread', 1); K.put(x.st, x.b, 'tomato', 1); K.put(x.st, x.b, 'cabbage', 1); K.put(x.st, x.b, 'onion', 2); x.hour(); assert.strictEqual(x.has('stew_trencher'), 6, 'six are enough'); }
// ---- the cook still cooks meals
{ const w = world(); level4(w); K.put(w.st, w.a, 'grain', 4); w.hour(); assert.ok(w.has('meals') >= 1, 'the cook makes meals as before'); }
console.log('RESULT: PASS (chef: 15 dishes at level 4, preparations only when needed, chains, stock limit, meals unchanged)');
