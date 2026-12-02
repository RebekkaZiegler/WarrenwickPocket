// HUNGER (first step): adults get hungrier by 5 an hour awake; below 40 they eat in an OPEN tavern (its innkeeper is on shift, 10-21)
// and pay from their own purse (the money goes to the colony); at 0 they are too hungry to work.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');
const W = 24, H = 14, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: 'tavernbar' });
  P.init(st); st.colony.started = true;
  const keeper = P.person(st, { x: 5, y: 4 }), guest = P.person(st, { x: 3, y: 5 }), kid = P.person(st, { x: 6, y: 5, child: true });
  st.citizens.push(keeper, guest, kid);
  return { st, keeper, guest, kid, rooms: () => R.findRooms(f) };
}
const run = (st, rooms, hour, secs) => { for (let n = 0; n < secs / 0.05; n++) C.update(st, rooms(), 0.05, hour); };

// ---- hunger grows by the hour, only while awake, only for adults
{
  const { st, keeper, guest, kid } = world();
  guest.state = 'asleep'; P.hunger(st);
  assert.strictEqual(keeper.fed, 75, 'an adult is 5 hungrier'); assert.strictEqual(guest.fed, 80, 'asleep: no hunger'); assert.strictEqual(kid.fed, 80, 'children are fed at home');
}
// ---- a hungry resident with money eats in the open tavern: fed again, the meal is paid into the colony's funds
{
  const { st, keeper, guest, rooms } = world();
  run(st, rooms, 12, 1); // (the keeper takes the job)
  const who = keeper.job != null ? guest : keeper, boss = who === guest ? keeper : guest;
  who.fed = 30; who.money = 10; const funds = st.colony.money;
  run(st, rooms, 12, 25);
  assert.strictEqual(who.fed, 100, 'fed again'); assert.strictEqual(who.money, 10 - C.MEAL_PRICE, 'paid from his own purse');
  assert.strictEqual(st.colony.money, funds + C.MEAL_PRICE, 'into the colony\'s funds'); assert.strictEqual(st.colony.meals, 1);
  assert.ok(boss.job != null, 'the other one is the innkeeper');
}
// ---- no meal without money, with the tavern closed (before 10:00), or without an innkeeper
{
  const a = world(); run(a.st, a.rooms, 12, 1);
  const w = a.keeper.job != null ? a.guest : a.keeper; w.fed = 30; w.money = 3; run(a.st, a.rooms, 12, 25);
  assert.strictEqual(w.fed, 30, 'not enough money for a meal');
  const b = world(); run(b.st, b.rooms, 9, 1);
  const w2 = b.keeper.job != null ? b.guest : b.keeper; w2.fed = 30; w2.money = 10; run(b.st, b.rooms, 9, 25);
  assert.strictEqual(w2.fed, 30, 'the tavern is closed at 9:00');
  const c = world(); c.st.floors[0].cells[at(5, 3)] = null; c.st.floors[0].plan[at(5, 3)] = null;
  c.keeper.fed = 30; c.keeper.money = 10; run(c.st, c.rooms, 12, 25);
  assert.strictEqual(c.keeper.fed, 30, 'no tavern bar, no meal');
}
// ---- too hungry to work: no shift, no wage
{
  const { st, keeper, guest, rooms } = world();
  run(st, rooms, 12, 1);
  const w = keeper.job != null ? keeper : guest; w.fed = 0; w.state = 'up'; w.money = 0;
  run(st, rooms, 12, 4);
  assert.notStrictEqual(w.state, 'working', 'too hungry to work (' + w.state + ')');
}
console.log('RESULT: PASS (hunger, meals in the tavern)');
