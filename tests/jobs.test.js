// JOBS AND WAGES: a work block in a closed room with a door has one place; an adult without a job takes it, stands beside the block during
// the shift, and is paid by the colony at the end of the day into his purse; the household money is the sum of the purses of the house.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');
const W = 24, H = 14, at = (x, y) => y * W + x;
function world(block) {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: block }); put(7, 5, { t: 'item', kind: 'house' }); put(2, 3, { t: 'item', kind: 'bed' }); put(2, 5, { t: 'item', kind: 'bed' });
  P.init(st); st.colony.started = true;
  const a = P.person(st, { x: 4, y: 9 }), b = P.person(st, { x: 5, y: 9 }), kid = P.person(st, { x: 6, y: 9, child: true });
  st.citizens.push(a, b, kid);
  return { st, a, b, kid, f, rooms: () => R.findRooms(f) };
}
const run = (st, rooms, from, hours) => { let hour = from; for (let n = 0; n < hours * 8 / 0.05; n++) { hour = (hour + 0.05 / 8) % 24; C.update(st, rooms(), 0.05, hour); } return hour; };

// ---- one place, taken by an adult (not the child)
{
  const { st, a, b, kid, rooms } = world('tavernbar');
  C.update(st, rooms(), 0.05, 12);
  assert.strictEqual([a, b].filter((c) => c.job === at(5, 3)).length, 1, 'one place, one worker');
  assert.strictEqual(kid.job, null, 'a child has no job');
  assert.strictEqual(C.JOBS.tavernbar.name, 'innkeeper');
}
// ---- during the shift the worker stands beside the block; at night not
{
  const { st, a, b, rooms } = world('townhall'); // shift 7-17
  run(st, rooms, 7, 2);
  const w = [a, b].find((c) => c.job != null), spot = [at(5, 4), at(6, 3), at(4, 3), at(5, 2)];
  run(st, rooms, 9, 1.5);
  assert.ok(w.state === 'working' && spot.includes(at(Math.round(w.x), Math.round(w.y))), 'at the block, working (' + w.state + ')');
  run(st, rooms, 17.2, 0.6);
  assert.notStrictEqual(w.state, 'working', 'shift over');
}
// ---- the wage: at the end of the day, from the colony into the purse; not when the colony has no money
{
  const { st, a, b, rooms } = world('townhall');
  C.update(st, rooms(), 0.05, 12);
  const w = [a, b].find((c) => c.job != null), start = st.colony.money;
  P.payWages(st, () => {}); assert.strictEqual(w.money, 0, 'not at work (' + w.state + '): no wage');
  w.state = 'working'; P.payWages(st, () => {});
  assert.strictEqual(w.money, C.WAGE); assert.strictEqual(st.colony.money, start - C.WAGE, 'one hour of work, one hour of wage');
  const other = [a, b].find((c) => c !== w); assert.strictEqual(other.money, 0, 'only the worker is paid');
  st.colony.money = 1; const said = []; P.payWages(st, (t) => said.push(t));
  assert.strictEqual(w.money, C.WAGE, 'nothing without money'); assert.ok(said.length === 1 && /no wage/.test(said[0]));
  const info = C.houseInfo(st, rooms(), at(7, 5));
  assert.strictEqual(info.money, C.WAGE, 'the house card adds up the purses of the house');
}
// ---- the block is gone: the job is gone
{
  const { st, a, b, f, rooms } = world('townhall');
  C.update(st, rooms(), 0.05, 12); assert.ok(a.job != null || b.job != null);
  f.cells[at(5, 3)] = null; f.plan[at(5, 3)] = null; C.update(st, rooms(), 0.05, 12);
  assert.ok(a.job === null && b.job === null, 'no block, no job');
}
// ---- money in the household: a child is more likely
{
  const base = 0.12;
  assert.ok(P.birthChance(base, 2, 1, 1) > P.birthChance(base, 2, 1, 0.3) && P.birthChance(base, 0, 1, 1) > P.birthChance(base, 0, 1, 0));
  assert.strictEqual(P.householdMoney([{ money: 30 }, { money: 50 }, {}]), 80);
}
console.log('RESULT: PASS (jobs, shifts, wages, household money)');
