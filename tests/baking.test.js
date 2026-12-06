// THE BAKER (Warrenwick cooking.gd, baker level 1): a Baker block in a room with a stove (an oven); 3 grain -> 5 bread (on its own only from the grain above the 24 the dough keeps; an order ignores that),
// 2 durum -> 2 flatbread. Fuel as in the original: 1 coal heats 8 items, a log or plank 1.5. Bread and flatbread are cooked food (15 days) and are eaten as they are.
const assert = require('assert');
const C = require('../js/citizens.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), P = require('../js/population.js');
const W = 40, at = (x, y) => y * W + x;
function world(opts) {
  opts = opts || {};
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(4, 3, { t: 'item', kind: 'chest' }); put(6, 3, { t: 'item', kind: 'baker' }); if (!opts.noStove) put(7, 3, { t: 'item', kind: 'stove' });
  P.init(st); st.colony.started = true;
  const a = at(2, 3), b = at(2, 5), c = at(4, 3), tile = at(6, 3);
  return { st, f, rooms: R.findRooms(f), a, b, c, tile, has: (g) => [a, b, c].reduce((n, k) => n + (K.contents(st, k)[g] || 0), 0) };
}
const bake = (w, cook) => G.workshop(w.st, w.rooms, 'baker', w.tile, cook || {});
// ---- the grain reserve and the fuel
{ const w = world(); K.put(w.st, w.a, 'grain', 20); K.put(w.st, w.a, 'coal', 0); assert.strictEqual(bake(w), 0, 'below the dough reserve: nothing on its own'); assert.strictEqual(w.has('bread'), 0); }
{ const w = world(); K.put(w.st, w.a, 'grain', 14); K.put(w.st, w.b, 'grain', 14); assert.strictEqual(bake(w), 0, 'no fuel: no bread'); assert.strictEqual(w.has('bread'), 0);
  K.put(w.st, w.c, 'coal', 1); const cook = {}; assert.strictEqual(bake(w, cook), 1); assert.strictEqual(w.has('bread'), 5, '3 grain -> 5 bread'); assert.strictEqual(w.has('grain'), 25); assert.strictEqual(cook.fuel, 3, 'a coal heats 8 items: 3 are left'); assert.strictEqual(w.has('coal'), 0); }
{ const w = world(); K.put(w.st, w.a, 'grain', 14); K.put(w.st, w.b, 'grain', 14); K.put(w.st, w.c, 'wood', 4); bake(w); assert.strictEqual(w.has('bread'), 5, 'planks burn too'); assert.strictEqual(w.has('wood'), 0, '4 planks = 6 items of heat for the 5 breads'); }
// ---- flatbread, orders
{ const w = world(); K.put(w.st, w.a, 'durum', 3); K.put(w.st, w.c, 'coal', 1); bake(w); assert.strictEqual(w.has('flatbread'), 2, '2 durum -> 2 flatbread'); assert.strictEqual(w.has('durum'), 1);
  const k = [w.a, w.b, w.c].find((q) => (K.contents(w.st, q).flatbread || 0) > 0); assert.strictEqual(K.takeMeal(w.st, k), 'flatbread', 'it is food'); assert.strictEqual(G.SHELF_DAYS.bread, 15); assert.strictEqual(G.SHELF_DAYS.flatbread, 15); }
{ const w = world(); K.put(w.st, w.a, 'grain', 6); K.put(w.st, w.c, 'coal', 2); assert.ok(G.addBill(w.st, w.tile, 'baker', 'bread', 'times', 1)); assert.strictEqual(bake(w), 1, 'an order bakes below the reserve'); assert.strictEqual(w.has('bread'), 5); assert.strictEqual(bake(w), 0, 'finished: the block stands idle'); }
// ---- the job: a baker works at the block in the stove room, and not without a stove
{ const w = world(); w.st.citizens.push(P.person(w.st, { x: 5, y: 5 })); C.update(w.st, w.rooms, 0.05, 12); assert.ok(w.st.citizens[0].job === w.tile, 'the baker block gets its baker'); assert.strictEqual(C.JOBS.baker.name, 'baker'); assert.strictEqual(G.name('bread'), 'Bread'); }
{ const w = world({ noStove: true }); w.st.citizens.push(P.person(w.st, { x: 5, y: 5 })); C.update(w.st, w.rooms, 0.05, 12); assert.ok(w.st.citizens[0].job !== w.tile, 'no oven: no baker'); }
// ---- levels (Warrenwick: recipes are blocked behind the building level, never taught)
{ const w = world(); K.put(w.st, w.a, 'durum', 10); K.put(w.st, w.b, 'gold', 1); K.put(w.st, w.c, 'coal', 2);
  assert.strictEqual(G.levelOf(w.st, w.tile), 1); assert.strictEqual(G.addBill(w.st, w.tile, 'baker', 'golden_bread', 'times', 1), null, 'golden bread is level 5: no order at level 1');
  assert.ok(!G.recipesAt(w.st, 'baker', w.tile).some((q) => q.id === 'golden_bread')); bake(w); assert.strictEqual(w.has('golden_bread'), 0, 'level 1 bakes no golden bread (flatbread instead)');
  assert.ok(G.upgrade(w.st, w.tile, 'baker').why, 'no materials in the bag: no upgrade'); assert.strictEqual(G.levelOf(w.st, w.tile), 1);
  w.st.me = { inv: { wood: 100, stone: 100 } }; for (let lv = 2; lv <= 5; lv++) assert.strictEqual(G.upgrade(w.st, w.tile, 'baker').level, lv); assert.ok(G.upgrade(w.st, w.tile, 'baker').why, 'level 5 is the highest');
  const spent = 3 * (1 + 2 + 3 + 4); assert.strictEqual(w.st.me.inv.wood, 100 - spent, 'the placeholder costs were paid from the bag'); assert.strictEqual(w.st.me.inv.stone, 100 - 2 * (1 + 2 + 3 + 4));
  assert.ok(G.addBill(w.st, w.tile, 'baker', 'golden_bread', 'times', 1)); w.st.durumKeep = 0; for (const k of [w.a, w.b, w.c]) K.remove(w.st, k, 'durum', 0); assert.strictEqual(bake(w), 1, 'level 5: golden bread'); assert.strictEqual(w.has('golden_bread'), 4, '8 durum + 1 gold -> 4'); assert.strictEqual(w.has('durum'), 0, '10 - 2 flatbread - 8'); assert.strictEqual(w.has('gold'), 0);
  const k = [w.a, w.b, w.c].find((q) => (K.contents(w.st, q).golden_bread || 0) > 0); K.remove(w.st, k, 'flatbread', 9); assert.strictEqual(K.takeMeal(w.st, k), 'golden_bread', 'golden bread is food'); }
{ const w = world(); w.st.creative = true; assert.strictEqual(G.upgrade(w.st, w.tile, 'baker').level, 2, 'creative: free'); assert.ok(G.upgrade(w.st, at(1, 1), 'sawmill').why, 'a sawmill has one level'); }
// ---- honey recipes: lembas scone (level 1) and sugary bread (level 3); the baker leaves 6 honey for the medicine
{ const w = world(); K.put(w.st, w.a, 'durum', 1); K.put(w.st, w.a, 'butter', 1); K.put(w.st, w.b, 'honey', 6); K.put(w.st, w.c, 'coal', 2); bake(w); assert.strictEqual(w.has('lembas_scone'), 0, 'honey at the reserve of 6: it stays for the medicine'); assert.strictEqual(w.has('honey'), 6);
  K.put(w.st, w.b, 'honey', 1); bake(w); assert.strictEqual(w.has('lembas_scone'), 1, 'seven honey: one is baked'); assert.strictEqual(w.has('honey'), 6); const k = [w.a, w.b, w.c].find((q) => (K.contents(w.st, q).lembas_scone || 0) > 0); assert.strictEqual(K.takeMeal(w.st, k), 'lembas_scone', 'food'); }
{ const w = world(); w.st.creative = true; G.upgrade(w.st, w.tile, 'baker'); assert.ok(!G.recipesAt(w.st, 'baker', w.tile).some((q) => q.id === 'sugary_bread'), 'sugary bread is level 3'); G.upgrade(w.st, w.tile, 'baker'); assert.ok(G.recipesAt(w.st, 'baker', w.tile).some((q) => q.id === 'sugary_bread'));
  K.put(w.st, w.a, 'durum', 8); K.put(w.st, w.b, 'honey', 1); K.put(w.st, w.c, 'coal', 2); assert.ok(G.addBill(w.st, w.tile, 'baker', 'sugary_bread', 'times', 1)); bake(w); assert.strictEqual(w.has('sugary_bread'), 4, '8 durum + 1 honey -> 4 sugary bread'); assert.strictEqual(w.has('honey'), 0); assert.strictEqual(G.SHELF_DAYS.sugary_bread, 15); }
// ---- cocoa recipes: cookies (level 2: 2 wheat + 2 cocoa -> 16) and the mint-choc cheesecake (level 4: cheesecake + peppermint + 2 cocoa)
{ const w = world(); K.put(w.st, w.a, 'grain', 2); K.put(w.st, w.b, 'cocoa', 2); K.put(w.st, w.c, 'coal', 3); w.st.creative = true; assert.ok(!G.recipesAt(w.st, 'baker', w.tile).some((q) => q.id === 'cookie'), 'cookies are level 2'); G.upgrade(w.st, w.tile, 'baker');
  assert.ok(G.addBill(w.st, w.tile, 'baker', 'cookie', 'times', 1)); bake(w); assert.strictEqual(w.has('cookie'), 16, '2 wheat + 2 cocoa -> 16 cookies'); assert.strictEqual(w.has('cocoa'), 0); const k = [w.a, w.b, w.c].find((q) => (K.contents(w.st, q).cookie || 0) > 0); assert.strictEqual(K.takeMeal(w.st, k), 'cookie', 'food'); assert.strictEqual(G.SHELF_DAYS.cookie, 15); }
{ const w = world(); w.st.creative = true; for (let n = 0; n < 2; n++) G.upgrade(w.st, w.tile, 'baker'); assert.ok(!G.recipesAt(w.st, 'baker', w.tile).some((q) => q.id === 'mintchoco_cheesecake'), 'level 4'); G.upgrade(w.st, w.tile, 'baker');
  K.put(w.st, w.a, 'plain_cheesecake', 1); K.put(w.st, w.a, 'peppermint', 1); K.put(w.st, w.b, 'cocoa', 2); K.put(w.st, w.c, 'coal', 2); assert.ok(G.addBill(w.st, w.tile, 'baker', 'mintchoco_cheesecake', 'times', 1)); bake(w); assert.strictEqual(w.has('mintchoco_cheesecake'), 1); assert.strictEqual(w.has('plain_cheesecake'), 0); assert.strictEqual(G.name('mintchoco_cheesecake'), 'Mint-choc cheesecake'); }
// ---- kelp is dried at the baker (1 -> 1, needs fuel, he keeps 8, never spoils)
{ const w = world(); K.put(w.st, w.a, 'kelp', 3); K.put(w.st, w.c, 'coal', 1); bake(w); assert.strictEqual(w.has('dried_kelp'), 1, '1 kelp -> 1 dried kelp'); assert.strictEqual(w.has('kelp'), 2); assert.strictEqual(G.name('dried_kelp'), 'Dried kelp'); assert.strictEqual(G.SHELF_DAYS.dried_kelp, undefined, 'never spoils');
  const x = world(); K.put(x.st, x.a, 'kelp', 3); bake(x); assert.strictEqual(x.has('dried_kelp'), 0, 'no fuel: no drying'); const y = world(); K.put(y.st, y.a, 'dried_kelp', 8); K.put(y.st, y.a, 'kelp', 3); K.put(y.st, y.c, 'coal', 1); bake(y); assert.strictEqual(y.has('dried_kelp'), 8, 'eight are enough'); }
console.log('RESULT: PASS (baker: bread, flatbread, reserve, fuel, orders, job, levels)');
