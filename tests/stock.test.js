// FARM -> KITCHEN -> CHEST: the farmer (a Farm block in the open) grows grain into the nearest chest, the cook (a Kitchen block in a room with a stove)
// turns grain from a chest into meals in a chest, a hungry resident buys a stored meal. A chest holds 20 goods.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
function world(opts) {
  opts = opts || {};
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: 'kitchen' }); if (!opts.noStove) put(7, 3, { t: 'item', kind: 'stove' }); if (!opts.noChest) put(2, 3, { t: 'item', kind: 'chest' });
  put(14, 4, { t: 'item', kind: 'farm' }); // in the open
  P.init(st); st.colony.started = true;
  const people = [0, 1, 2].map((k) => P.person(st, { x: 5 + k, y: 5 }));
  st.citizens.push(...people);
  return { st, people, rooms: () => R.findRooms(f), chest: at(2, 3) };
}
const run = (st, rooms, hour, secs) => { for (let n = 0; n < secs / 0.05; n++) C.update(st, rooms(), 0.05, hour); };

// ---- who works where
{
  const { st, people, rooms } = world();
  run(st, rooms, 12, 40);
  const cook = people.find((c) => c.job === at(5, 3)), farmer = people.find((c) => c.job === at(14, 4));
  assert.ok(cook && farmer && cook !== farmer, 'a cook at the kitchen, a farmer at the farm');
  assert.strictEqual(cook.state, 'working'); assert.strictEqual(farmer.state, 'working');
  assert.strictEqual(people.filter((c) => c.job == null).length, 1, 'the third has no job');
  // ---- the chain
  const chest = at(2, 3);
  P.produce(st, rooms()); assert.ok(K.contents(st, chest).grain >= 3 || K.contents(st, chest).meals >= 1, 'grain in the chest');
  P.produce(st, rooms()); P.produce(st, rooms());
  assert.ok((K.contents(st, chest).meals || 0) > 0, 'meals in the chest: ' + JSON.stringify(K.contents(st, chest)));
  assert.ok(K.total(st, chest) <= K.CAP, 'a chest holds 20');
  // ---- a hungry resident buys a stored meal from the workplace store (from his own purse, into the colony's funds)
  const eater = people.find((c) => c.job == null); eater.fed = 30; eater.money = 10; const funds = st.colony.money;
  const before = K.contents(st, chest).meals;
  run(st, rooms, 12, 40);
  assert.strictEqual(eater.fed, 100, 'fed from the chest'); assert.strictEqual(eater.money, 10 - C.MEAL_PRICE, 'paid from his own purse'); assert.strictEqual(st.colony.money, funds + C.MEAL_PRICE, 'into the funds');
  assert.strictEqual(K.contents(st, chest).meals, before - 1, 'one meal less in the chest');
}
// ---- no chest in reach: nothing is stored; no stove: no cook
{
  const w = world({ noChest: true }); run(w.st, w.rooms, 12, 40); P.produce(w.st, w.rooms()); P.produce(w.st, w.rooms());
  assert.deepStrictEqual(w.st.stock || {}, {}, 'no chest, no goods');
  const v = world({ noStove: true }); run(v.st, v.rooms, 12, 5);
  assert.ok(!v.people.some((c) => c.job === at(5, 3)), 'a kitchen without a stove has no cook');
  assert.ok(v.people.some((c) => c.job === at(14, 4)), 'but the farm still has its farmer');
}
// ---- a full chest takes nothing more; the cook leaves the grain when there is no room for the meals
{
  const { st, people, rooms, chest } = world();
  run(st, rooms, 12, 40);
  for (let k = 0; k < 20; k++) P.produce(st, rooms());
  assert.ok(K.total(st, chest) <= K.CAP, 'never more than 20 (' + K.total(st, chest) + ')');
  assert.strictEqual(K.put(st, chest, 'grain', 5), 0, 'full: nothing more goes in');
}
console.log('RESULT: PASS (farm, kitchen, chest, meals from the chest)');
