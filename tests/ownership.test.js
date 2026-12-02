// WHO OWNS A CHEST and DONATIONS: a chest in a house belongs to its residents; a chest in the Town Hall is the town's store (for people in
// need: no home or no money); other chests are workplace stores (meals are sold). Happy, well supplied households sometimes donate a meal.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js');
const W = 50, H = 14, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  const room = (x0, windows) => { for (let x = x0; x <= x0 + 8; x++) for (let y = 1; y <= 7; y++) if (x === x0 || x === x0 + 8 || y === 1 || y === 7) put(x, y, { t: windows && y === 1 && x > x0 + 1 && x < x0 + 7 ? 'window' : 'wall' }); put(x0 + 4, 7, { t: 'door' }); };
  room(1, true);   // house A (with windows = happy): house block, bed, chest
  put(8, 4, { t: 'item', kind: 'house' }); put(2, 3, { t: 'item', kind: 'bed' }); put(2, 5, { t: 'item', kind: 'chest' });
  room(11, true);  // house B
  put(18, 4, { t: 'item', kind: 'house' }); put(12, 3, { t: 'item', kind: 'bed' }); put(12, 5, { t: 'item', kind: 'chest' });
  room(21, false); // the Town Hall: desk, chest
  put(22, 3, { t: 'item', kind: 'townhall' }); put(24, 5, { t: 'item', kind: 'chest' });
  room(31, false); // a kitchen building: no house block, no town hall: a workplace store
  put(32, 5, { t: 'item', kind: 'chest' });
  P.init(st); st.colony.started = true;
  const a = P.person(st, { x: 4, y: 5 }), b = P.person(st, { x: 14, y: 5 }), poor = P.person(st, { x: 26, y: 5 });
  a.bed = at(2, 3); b.bed = at(12, 3); st.citizens.push(a, b, poor);
  return { st, a, b, poor, rooms: () => R.findRooms(f), homeA: at(2, 5), homeB: at(12, 5), hall: at(24, 5), shop: at(32, 5) };
}
const run = (st, rooms, secs) => { for (let n = 0; n < secs / 0.05; n++) C.update(st, rooms(), 0.05, 12); };

// ---- what kind of chest is it
{
  const w = world(), r = w.rooms();
  assert.strictEqual(C.chestKind(w.st, r, w.homeA).kind, 'home');
  assert.notStrictEqual(C.chestKind(w.st, r, w.homeA).building, C.chestKind(w.st, r, w.homeB).building, 'two houses, two owners');
  assert.strictEqual(C.chestKind(w.st, r, w.hall).kind, 'hall');
  assert.strictEqual(C.chestKind(w.st, r, w.shop).kind, 'public');
}
// ---- one eats from the own chest (free), never from the chest of another house
{
  const w = world();
  K.put(w.st, w.homeA, 'meals', 3); K.put(w.st, w.homeB, 'meals', 3);
  w.a.fed = 20; w.a.money = 0; w.a.x = 4; w.a.y = 5; run(w.st, w.rooms, 20);
  assert.strictEqual(w.a.fed, 100, 'fed from the own chest'); assert.strictEqual(w.a.money, 0, 'for free');
  assert.strictEqual(K.contents(w.st, w.homeA).meals, 2); assert.strictEqual(K.contents(w.st, w.homeB).meals, 3, 'the neighbour\'s chest is untouched');
  const w2 = world(); K.put(w2.st, w2.homeB, 'meals', 3); w2.a.fed = 20; w2.a.money = 0; run(w2.st, w2.rooms, 30);
  assert.strictEqual(w2.a.fed, 20, 'nobody takes from the chest of a house he does not live in');
}
// ---- the town's store: for those in need only
{
  const w = world();
  K.put(w.st, w.hall, 'meals', 3);
  w.poor.bed = null; w.poor.fed = 20; w.poor.money = 0; run(w.st, w.rooms, 30); // (no home: wait, the beds are taken, so he stays homeless)
  assert.strictEqual(w.poor.fed, 100, 'a homeless one without money eats from the Town Hall chest'); assert.strictEqual(w.poor.money, 0, 'for free');
  const v = world(); K.put(v.st, v.hall, 'meals', 3); v.a.fed = 20; v.a.money = 50; run(v.st, v.rooms, 30);
  assert.strictEqual(v.a.fed, 20, 'somebody who is not in need does not take from the donations');
}
// ---- a workplace store sells for money
{
  const w = world(); K.put(w.st, w.shop, 'meals', 3);
  w.a.fed = 20; w.a.money = 10; run(w.st, w.rooms, 40);
  assert.strictEqual(w.a.fed, 100); assert.strictEqual(w.a.money, 10 - C.MEAL_PRICE, 'paid from the own purse');
}
// ---- donations: only with a happy, well supplied house, only with a Town Hall chest
{
  const w = world(); K.put(w.st, w.homeA, 'meals', 8);
  let said = []; for (let d = 0; d < 60; d++) P.donations(w.st, w.rooms(), (t) => said.push(t));
  assert.ok((K.contents(w.st, w.hall).meals || 0) > 0 && said.length > 0, 'a happy, well supplied house donates');
  assert.ok((K.contents(w.st, w.homeA).meals || 0) >= 8 - said.length, 'taken from its own chest');
  const v = world(); K.put(v.st, v.homeA, 'meals', 2); for (let d = 0; d < 200; d++) P.donations(v.st, v.rooms(), () => {});
  assert.strictEqual(K.contents(v.st, v.hall).meals || 0, 0, 'with only 2 meals at home nothing is given');
  const u = world(); K.put(u.st, u.homeB, 'meals', 8); u.st.floors[0].cells[at(24, 5)] = null; u.st.floors[0].plan[at(24, 5)] = null;
  for (let d = 0; d < 200; d++) P.donations(u.st, u.rooms(), () => {}); assert.strictEqual(K.contents(u.st, at(24, 5)).meals || 0, 0, 'no Town Hall chest, no donations');
  // an unhappy house (no windows, no decoration) gives nothing
  const t = world(); t.st.floors[0].cells[at(2, 5)] = null; t.st.floors[0].plan[at(2, 5)] = null; t.a.bed = null;
  const f = t.st.floors[0], put = (x, y, c) => { f.cells[at(x, y)] = c; f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 12; x <= 18; x++) put(x, 1, { t: 'wall' }); // (house B loses its windows)
  K.put(t.st, t.homeB, 'meals', 8); for (let d = 0; d < 300; d++) P.donations(t.st, t.rooms(), () => {});
  assert.strictEqual(K.contents(t.st, t.hall).meals || 0, 0, 'an unhappy house does not donate');
}
console.log('RESULT: PASS (chest owners, the town store, donations)');
