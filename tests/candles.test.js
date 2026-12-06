// CANDLES: set once, burn 36 hours of darkness, then a resident buys a new one (3 coins) from a store; the beekeeper makes them; a burnt candle lights no room.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), Cd = require('../js/candles.js'), Bk = require('../js/beekeeping.js'), G = require('../js/goods.js'), Wd = require('../js/world.js');
const W = 30, at = (x, y) => y * W + x;
Wd.biomeAt = () => Wd.TEMPERATE; Wd.flowersAt = () => ['daisy'];
function world() {
  const st = B.newState(W, 12, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(5, 4, { t: 'item', kind: 'candle' }); put(14, 4, { t: 'item', kind: 'beekeeper' }); P.init(st); st.colony.started = true;
  return { st, rooms: R.findRooms(f), chest: at(2, 3), candle: at(5, 4), tile: at(14, 4) };
}
const night = (st, rooms, n) => { for (let i = 0; i < n; i++) Cd.hourly(st, rooms, 22); };
{ const w = world(); assert.ok(w.rooms[0].lit, 'a new candle lights the room');
  Cd.hourly(w.st, w.rooms, 12); assert.strictEqual(Cd.left(w.st.floors[0].cells[w.candle]), 36, 'it does not burn by day');
  night(w.st, w.rooms, 35); assert.strictEqual(Cd.left(w.st.floors[0].cells[w.candle]), 1); assert.ok(!w.st.floors[0].cells[w.candle].out);
  night(w.st, w.rooms, 1); assert.ok(w.st.floors[0].cells[w.candle].out, 'burnt out after 36 dark hours'); assert.ok(w.st.lightChanged);
  const rm = R.findRooms(w.st.floors[0]); assert.ok(!rm[0].lit, 'the room is dark'); assert.strictEqual(rm[0].items.candle_out, 1);
  // nobody buys without a candle in a store or without money
  w.st.citizens.push(P.person(w.st, { x: 3, y: 3 })); w.st.citizens[0].money = 10; Cd.hourly(w.st, w.rooms, Cd.BUY_HOUR); assert.ok(w.st.floors[0].cells[w.candle].out, 'no candle in a store');
  K.put(w.st, w.chest, 'candle', 2); w.st.citizens[0].money = 2; Cd.hourly(w.st, w.rooms, Cd.BUY_HOUR); assert.ok(w.st.floors[0].cells[w.candle].out, 'too poor');
  w.st.citizens[0].money = 10; const col = w.st.colony.money || 0; Cd.hourly(w.st, w.rooms, Cd.BUY_HOUR);
  assert.ok(!w.st.floors[0].cells[w.candle].out, 'bought'); assert.strictEqual(w.st.citizens[0].money, 7); assert.strictEqual(w.st.colony.money, col + 3); assert.strictEqual(K.contents(w.st, w.chest).candle, 1); assert.strictEqual(Cd.left(w.st.floors[0].cells[w.candle]), 36); }
// the beekeeper makes candles: 1 per ready hive, nothing needed
{ const w = world(); assert.strictEqual(Bk.cycleCollect(w.st, w.tile), 'comb'); assert.strictEqual(Bk.cycleCollect(w.st, w.tile), 'candle'); assert.strictEqual(Bk.cycleCollect(w.st, w.tile), 'honey'); Bk.setCollect(w.st, w.tile, 'candle');
  for (let i = 0; i < 16; i++) { w.st.time += 1; Bk.hour(w.st); } assert.strictEqual(Bk.work(w.st, w.rooms, w.tile), 2); assert.strictEqual(K.contents(w.st, w.chest).candle, 2); assert.ok(/candles/.test(Bk.info(w.st, w.rooms, w.tile).join(' '))); }
assert.strictEqual(G.name('candle'), 'Candle'); assert.deepStrictEqual(B.MATERIALS ? B.MATERIALS.candle : { candle: 1 }, { candle: 1 });
// lamp and fireplace unlock only later (not in creative mode, not in plain logic tests)
{ const st = { strict: true, creative: false, floors: [{ cells: [] }] };
  assert.strictEqual(Cd.locked(st, 'lamp'), 'glassblower'); assert.strictEqual(Cd.locked(st, 'fireplace'), 'smeltery'); assert.strictEqual(Cd.locked(st, 'candle'), null); assert.strictEqual(Cd.locked(st, 'chair'), null);
  st.floors[0].cells[5] = { t: 'item', kind: 'glassblower' }; assert.strictEqual(Cd.locked(st, 'lamp'), null); assert.strictEqual(Cd.locked(st, 'fireplace'), 'smeltery');
  st.floors[0].cells[6] = { t: 'item', kind: 'smeltery' }; assert.strictEqual(Cd.locked(st, 'fireplace'), null);
  assert.strictEqual(Cd.locked({ strict: true, creative: true, floors: [{ cells: [] }] }, 'lamp'), null); assert.strictEqual(Cd.locked({ floors: [{ cells: [] }] }, 'lamp'), null); }
console.log('RESULT: PASS (candles: burn in the dark, burnt = dark room, residents buy new ones, beekeeper makes them)');
