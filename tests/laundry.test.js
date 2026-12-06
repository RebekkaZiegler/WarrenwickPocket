// LAUNDRY: clothes get dirty (brown stains), a staffed laundry washes them for money; every wash costs durability; soap and higher levels clean better and gentler; fine garments last far longer.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Cl = require('../js/clothing.js'), Ld = require('../js/laundry.js'), Dy = require('../js/dyeing.js'), Wd = require('../js/world.js');
const W = 40, at = (x, y) => y * W + x; Wd.biomeAt = () => Wd.TEMPERATE;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'laundry' }); P.init(st); st.colony.started = true; st.illStart = -9999;
  const lt = at(14, 4), c = P.person(st, { x: 3, y: 3 }); c.id = 5; c.clothes = 'wool'; c.garment = 'wool_clothes'; c.clothesDays = 40; c.dirt = 60; c.money = 20; st.citizens.push(c);
  const l = P.person(st, { x: 13, y: 4 }); l.job = lt; st.citizens.push(l);
  return { st, rooms: R.findRooms(f), lt, c, l, chest: at(2, 3) };
}
// ---- dirt: +3 a day, +5 outdoors; stains from 35, very dirty from 70 (and a little more illness)
{ const w = world(); w.c.dirt = 0; w.st.time = 6; w.c.garment = 'wool_clothes'; for (let d = 0; d < 12; d++) Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.dirt, 36); assert.strictEqual(Cl.stain(w.c), 1); w.c.dirt = 70; assert.strictEqual(Cl.stain(w.c), 2); assert.ok(Cl.illness(w.c) >= Cl.ILL_DIRTY); assert.strictEqual(Cl.look(w.c).stain, 2); assert.ok(/very dirty/.test(Cl.text(w.st, w.c).join(' '))); w.c.clothes = ''; assert.strictEqual(Cl.stain(w.c), 0); }
// ---- a tub (level 1): 50 % of the dirt gone, 25 % of a plain garment's 40 days lost, 2 coins paid; only at 07:00, only when staffed, only when dirty enough, only with money
{ const w = world(); assert.strictEqual(Ld.daily(w.st, w.rooms, 6), 0, 'only at 07:00'); w.l.job = null; assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 0, 'no launderer'); w.l.job = w.lt;
  w.c.dirt = 49; assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 0, 'not dirty enough'); w.c.dirt = 60; w.c.money = 1; assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 0, 'cannot pay'); w.c.money = 20; const col = w.st.colony.money || 0;
  assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 1); assert.strictEqual(w.c.dirt, 30); assert.strictEqual(w.c.clothesDays, 30, '25 % of 40 days'); assert.strictEqual(w.c.money, 18); assert.strictEqual(w.st.colony.money, col, 'not the treasury'); assert.strictEqual(require('../js/warehouse.js').purseOf(w.st, w.lt).money, 2, 'into the laundry purse'); assert.ok(/washed/i.test(Ld.info(w.st, w.rooms, w.lt).join(' '))); }
// ---- soap: cleaner and gentler (level 1: 80 %, 15 %); one soap serves 4 washes
{ const w = world(); K.put(w.st, w.chest, 'soap', 1); assert.strictEqual(Ld.daily(w.st, w.rooms, 7), 1); assert.strictEqual(Math.round(w.c.dirt), 12); assert.strictEqual(w.c.clothesDays, 34, '15 % of 40 days'); assert.strictEqual(K.contents(w.st, w.chest).soap || 0, 0);
  for (let n = 0; n < 3; n++) { w.c.dirt = 60; Ld.daily(w.st, w.rooms, 7); } assert.strictEqual(Ld.stateOf(w.st, w.lt).soapLeft, 0, 'one soap = 4 washes'); w.c.dirt = 60; w.c.clothesDays = 40; Ld.daily(w.st, w.rooms, 7); assert.strictEqual(w.c.dirt, 30, 'the soap is used up: rough again'); }
// ---- higher level + fine garments: gentler, and a day's capacity
{ const w = world(); w.st.levels = { [w.lt]: 5 }; w.c.garment = 'wool_clothes_t3'; w.c.clothesDays = 1000; K.put(w.st, w.chest, 'soap', 1); Ld.daily(w.st, w.rooms, 7); assert.strictEqual(w.c.dirt, 0, 'industrial + soap: spotless'); assert.ok(Math.abs(w.c.clothesDays - (1000 - 1000 * 0.025 * 0.25)) < 1e-9, 'embroidered x0.25 of 2.5 %');
  const v = world(); v.c.garment = 'wool_clothes'; v.c.clothesDays = 40; Ld.daily(v.st, v.rooms, 7); const plain = 40 - v.c.clothesDays; const t = world(); t.c.garment = 'wool_clothes_t3'; t.c.clothesDays = 1000; Ld.daily(t.st, t.rooms, 7); assert.ok((1000 - t.c.clothesDays) / 1000 < plain / 40 / 3, 'the fine garment loses a far smaller share');
  assert.strictEqual(Ld.CAPACITY[0], 4); const x = world(); for (let k = 0; k < 6; k++) { const o = P.person(x.st, { x: 3, y: 4 }); o.id = 10 + k; o.clothes = 'wool'; o.garment = 'wool_clothes'; o.clothesDays = 40; o.dirt = 60 + k; o.money = 9; x.st.citizens.push(o); } x.c.money = 0; assert.strictEqual(Ld.daily(x.st, x.rooms, 7), 4, 'a tub washes 4 a day'); }
// ---- a lifetime: embroidered 1000 days, plain 40 (new garment from the store starts with its life and clean)
{ const w = world(); K.put(w.st, w.chest, 'wool_clothes_t3', 1); w.c.clothes = ''; w.c.garment = ''; w.st.time = 6; w.c.dirt = 80; Cl.morning(w.st, w.rooms, w.c); assert.strictEqual(w.c.clothesDays, 1000); assert.strictEqual(w.c.dirt, 3, 'new garment: clean, then the day of dirt'); }
// ---- the courier brings the laundry its soap from the warehouse; the laundry's own purse pays the selling price
{ const w = world(); const Wh = require('../js/warehouse.js'), R2 = require('../js/rooms.js'); const f = w.st.floors[0]; const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 20; x <= 28; x++) for (let y = 1; y <= 7; y++) if (x === 20 || x === 28 || y === 1 || y === 7) put(x, y, { t: 'wall' }); put(24, 7, { t: 'door' }); put(22, 3, { t: 'item', kind: 'chest' }); put(25, 3, { t: 'item', kind: 'warehouse' }); put(5, 5, { t: 'item', kind: 'chest' });
  w.rooms = R.findRooms(f); const shelf = at(22, 3); K.put(w.st, shelf, 'soap', 6); const wh = at(25, 3); Wh.stateOf(w.st, wh).funded = true; Wh.stateOf(w.st, wh).funds = 20; const pu = Wh.purseOf(w.st, w.lt); pu.money = 30; pu.funded = true;
  assert.strictEqual(Wh.deliver(w.st, w.rooms, wh, 6), 4, 'soap up to 4'); assert.strictEqual(K.contents(w.st, at(5, 5)).soap, 4); assert.strictEqual(pu.money, 30 - 4 * Wh.sellPrice('soap'), 'the laundry paid'); assert.strictEqual(Wh.deliver(w.st, w.rooms, wh, 6), 0, 'enough now'); }
// ---- the resident's card: where, what, how much it costs the garment
{ const w = world(); w.c.dirt = 60; const t = () => Ld.quote(w.st, w.rooms, w.c).join(' '); assert.ok(/goes to the wash tub at 7:00 for 2 coins .no soap in stock.; the wash costs about 10 of the 40 days it has left/.test(t()), t());
  w.c.dirt = 20; assert.ok(/washed from 50/.test(t()), t()); w.c.dirt = 60; w.c.money = 1; assert.ok(/cannot pay yet/.test(t())); w.c.money = 20; K.put(w.st, w.chest, 'soap', 1); assert.ok(/with soap\); the wash costs about 6 of/.test(t()), t());
  w.c.garment = 'wool_clothes_t3'; w.c.clothesDays = 1000; assert.ok(/about 38 of the 1000 days it has left/.test(t()), t()); w.l.job = null; assert.ok(/no launderer/.test(t())); assert.deepStrictEqual(Ld.quote(w.st, w.rooms, Object.assign({}, w.c, { clothes: '' })), []); w.st.floors[0].cells[w.lt] = null; assert.ok(/no laundry in town/.test(t())); }
assert.strictEqual(G.name('soap'), 'Soap'); assert.ok(G.STATIONS.dyer.recipes.some((q) => q.to.soap === 2 && q.from.meat === 1 && q.from.coal === 1));
console.log('RESULT: PASS (laundry: dirt and stains, washing for money, durability lost per wash, soap, levels, fine garments last)');
