// THE FRIEND'S BED and THE CHANCE OF A CHILD (rules of old Warrenwick):
// - at night somebody who cannot get home any more (too far from their own bed) sleeps in a free bed of a house where a friend lives
//   (friendship above 50 %), only for that night; no friend, no bed
// - children: the chance is the plain one up to two children; from the second on it falls with every child and depends strongly on how happy the house is
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');
const W = 120, H = 14, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  const room = (x0) => { for (let x = x0; x <= x0 + 7; x++) for (let y = 1; y <= 6; y++) if (x === x0 || x === x0 + 7 || y === 1 || y === 6) put(x, y, { t: 'wall' }); put(x0 + 3, 6, { t: 'door' }); put(x0 + 6, 4, { t: 'item', kind: 'house' }); put(x0 + 1, 3, { t: 'item', kind: 'bed' }); put(x0 + 3, 3, { t: 'item', kind: 'bed' }); };
  room(2);   // house A: two beds
  room(100); // house B, far away: one bed is the second settler's own
  P.init(st);
  const o = P.person(st, { x: 5, y: 8 }), c = P.person(st, { x: 5, y: 9 });
  st.citizens.push(o, c);
  return { st, o, c, f };
}
const night = (st, hours, hour0) => { let hour = hour0; for (let n = 0; n < hours * 20; n++) { hour = (hour + 0.05) % 24; C.update(st, R.findRooms(st.floors[0]), 0.05, hour); } return hour; };

// ---- far from home at night, a friend with a free bed: sleeps there; by day the bed is given back
{
  const { st, o, c } = world();
  C.assign(st, R.findRooms(st.floors[0]));
  o.bed = at(3, 3); c.bed = at(101, 3); c.x = 5; c.y = 8; // (c lives in house B, 95 tiles away, and is out here at bedtime)
  o.rel[c.id] = c.rel[o.id] = 60;
  night(st, 0.2, 21.5);
  assert.strictEqual(c.friend, at(5, 3), 'the free bed of the friend\'s house');
  night(st, 4, 21.7);
  assert.ok(C.sleeping(c), 'and goes to sleep (' + c.state + ')');
  assert.strictEqual(Math.round(c.y) * W + Math.round(c.x), at(5, 3), 'in that bed');
  night(st, 2, 22); night(st, 3, 4);
  assert.strictEqual(c.friend, null, 'in the morning it is given back');
}
// ---- not friends (50 % or less): no bed
{
  const { st, o, c } = world();
  C.assign(st, R.findRooms(st.floors[0]));
  o.bed = at(3, 3); c.bed = at(101, 3); c.x = 5; c.y = 8; o.rel[c.id] = c.rel[o.id] = 50;
  night(st, 0.3, 21.5);
  assert.strictEqual(c.friend, null, '50 % is not enough: it has to be exceeded');
}
// ---- close to home: no friend's bed needed
{
  const { st, o, c } = world();
  C.assign(st, R.findRooms(st.floors[0]));
  o.bed = at(3, 3); c.bed = at(101, 3); c.x = 100; c.y = 8; o.rel[c.id] = c.rel[o.id] = 90;
  night(st, 0.3, 21.5);
  assert.strictEqual(c.friend, null, 'near one\'s own bed: sleeps at home');
}
// ---- the chance of a child
{
  const p = P.birthChance, base = 0.12;
  assert.ok(p(base, 0, 1) > p(base, 0, 0), 'a happy house a little more often');
  assert.strictEqual(p(base, 2, 0), 0, 'from the second child on an unhappy house has no more');
  assert.ok(p(base, 2, 1) > 0 && p(base, 2, 1) < p(base, 1, 1), 'the third child is rarer than the second');
  assert.ok(p(base, 3, 1) < p(base, 2, 1), 'and the fourth rarer still');
  assert.ok(p(base, 2, 0.5) < p(base, 2, 1) / 2, 'depends strongly on happiness');
  assert.ok(p(base, 2, 1, 0) === 0 && p(base, 2, 1, 1) > p(base, 2, 1, 0.5), 'and on money (once households have some)');
}
console.log('RESULT: PASS (friend\'s bed, chance of a child)');
