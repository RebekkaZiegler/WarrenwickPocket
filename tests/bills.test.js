// BILLS (RimWorld): orders at a work block: do N times / until N are in stock / forever; paused ones and ones without ingredients are skipped; no bills = works as before.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js');
const W = 40, H = 12, at = (x, y) => y * W + x;
function world(kind) {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: x === 5 && y === 7 ? 'door' : 'wall' });
  put(2, 3, { t: 'item', kind }); put(7, 3, { t: 'item', kind: 'chest' });
  P.init(st); st.colony.started = true; st.citizens.length = 0;
  return { st, rooms: () => R.findRooms(f), shop: at(7, 3), block: at(2, 3) };
}
const work = (w, kind, times) => { let made = 0; for (let k = 0; k < times; k++) made += G.workshop(w.st, w.rooms(), kind, w.block, {}); return made; };
// ---- no bill: as before
{ const w = world('sawmill'); K.put(w.st, w.shop, 'log', 3); assert.ok(work(w, 'sawmill', 1) > 0, 'without bills the block makes its recipe'); }
// ---- "times": exactly N, then the bill is gone
{
  const w = world('sawmill'); K.put(w.st, w.shop, 'log', 10);
  const b = G.addBill(w.st, w.block, 'sawmill', 'wood', 'times', 2); assert.ok(b); assert.strictEqual(G.billsOf(w.st, w.block).length, 1);
  work(w, 'sawmill', 5);
  assert.strictEqual(K.contents(w.st, w.shop).wood, 8, '2 times: 2 logs -> 8 planks'); assert.strictEqual(K.contents(w.st, w.shop).log, 8);
  assert.strictEqual(G.billsOf(w.st, w.block).length, 0, 'a finished bill is taken off the list');
  assert.strictEqual(work(w, 'sawmill', 3), 0, 'no bill left: the block is idle, it does not saw all the logs'); G.clearBills(w.st, w.block); assert.ok(work(w, 'sawmill', 1) > 0, 'cleared: automatic again');
}
// ---- "until": stops when the stores hold N of the product; "forever" goes on; paused does nothing
{
  const w = world('sawmill'); K.put(w.st, w.shop, 'log', 10);
  G.addBill(w.st, w.block, 'sawmill', 'wood', 'until', 6); work(w, 'sawmill', 6);
  assert.strictEqual(K.contents(w.st, w.shop).wood, 8, 'until 6: two crafts reach 8, then stop'); assert.strictEqual(G.billsOf(w.st, w.block).length, 1, 'the bill stays');
  const v = world('sawmill'); K.put(v.st, v.shop, 'log', 3); G.addBill(v.st, v.block, 'sawmill', 'wood', 'forever'); work(v, 'sawmill', 6); assert.strictEqual(K.contents(v.st, v.shop).wood, 12, 'forever: all logs'); assert.strictEqual(G.billsOf(v.st, v.block).length, 1);
  const p = world('sawmill'); K.put(p.st, p.shop, 'log', 3); G.addBill(p.st, p.block, 'sawmill', 'wood', 'forever'); G.pauseBill(p.st, p.block, 0);
  assert.strictEqual(work(p, 'sawmill', 3), 0, 'paused: nothing is made'); G.pauseBill(p.st, p.block, 0); assert.ok(work(p, 'sawmill', 1) > 0, 'resumed');
}
// ---- the blacksmith makes only what a bill asks for; a bill without ingredients is skipped for the next one
{
  const w = world('blacksmith'); K.put(w.st, w.shop, 'wood', 10); K.put(w.st, w.shop, 'stone', 3);
  G.addBill(w.st, w.block, 'blacksmith', 'axe_iron', 'times', 1); G.addBill(w.st, w.block, 'blacksmith', 'axe_stone', 'times', 1);
  work(w, 'blacksmith', 3);
  const s = K.contents(w.st, w.shop); assert.strictEqual(s.axe_stone, 1, 'no iron: the first bill waits, the second is done'); assert.ok(!s.axe && !s.axe_iron, 'no wooden axe: nobody asked for it');
  assert.strictEqual(G.billsOf(w.st, w.block).length, 1, 'the iron bill is still there'); assert.strictEqual(G.billsOf(w.st, w.block)[0].good, 'axe_iron');
}
// ---- limits and removing
{
  const w = world('sawmill'); for (let k = 0; k < G.MAX_BILLS; k++) assert.ok(G.addBill(w.st, w.block, 'sawmill', 'wood', 'forever'));
  assert.strictEqual(G.addBill(w.st, w.block, 'sawmill', 'wood', 'forever'), null, 'at most ' + G.MAX_BILLS + ' bills');
  assert.strictEqual(G.addBill(w.st, w.block, 'sawmill', 'gold', 'forever'), null, 'a recipe the block does not know');
  assert.ok(G.removeBill(w.st, w.block, 0)); assert.strictEqual(G.billsOf(w.st, w.block).length, G.MAX_BILLS - 1);
  assert.ok(/forever/.test(G.billText(G.billsOf(w.st, w.block)[0])));
}
// ---- bills are part of the saved state
{ const w = world('sawmill'); G.addBill(w.st, w.block, 'sawmill', 'wood', 'times', 3); const back = JSON.parse(JSON.stringify(B.pack(w.st))); assert.strictEqual(back.bills[w.block][0].left, 3); }
console.log('RESULT: PASS (bills: times, until, forever, pause, skip, limits)');
