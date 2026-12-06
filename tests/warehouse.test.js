// WAREHOUSE AND COURIER: start funds from the treasury, the courier buys the surplus of the workplace stores from the funds (paid to the treasury), residents buy from the shelves with a markup that stays in the funds, the courier is paid from the funds.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Wh = require('../js/warehouse.js'), Cd = require('../js/candles.js'), Cl = require('../js/clothing.js'), Wd = require('../js/world.js');
const W = 50, at = (x, y) => y * W + x; Wd.biomeAt = () => Wd.TEMPERATE;
function world() {
  const st = B.newState(W, 16, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  const box = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) put(x, y, { t: 'wall' }); };
  box(1, 1, 9, 7); put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' });                                                  // a workshop with a store
  box(14, 1, 24, 7); put(18, 7, { t: 'door' }); put(16, 3, { t: 'item', kind: 'chest' }); put(17, 3, { t: 'item', kind: 'chest' }); put(20, 3, { t: 'item', kind: 'warehouse' }); // the warehouse
  P.init(st); st.colony.started = true; st.colony.money = 100; st.illStart = -9999;
  const rooms = R.findRooms(f), courier = P.person(st, { x: 19, y: 4 }); courier.job = at(20, 3); courier.state = 'working'; st.citizens.push(courier);
  return { st, rooms, shop: at(2, 3), s1: at(16, 3), s2: at(17, 3), wh: at(20, 3), courier };
}
const inShop = (w, g) => K.contents(w.st, w.shop)[g] || 0, onShelf = (w, g) => Wh.onShelves(w.st, w.rooms, w.wh, g);
{ const w = world(); assert.strictEqual(C.chestKind(w.st, w.rooms, w.s1).kind, 'warehouse'); assert.strictEqual(C.chestKind(w.st, w.rooms, w.shop).kind, 'public'); assert.deepStrictEqual(Wh.shelves(w.st, w.rooms, w.wh).sort(), [w.s1, w.s2].sort());
  // start funds from the treasury, once
  assert.strictEqual(Wh.funds(w.st, w.wh), 0); Wh.hour(w.st); assert.strictEqual(Wh.funds(w.st, w.wh), 60); assert.strictEqual(w.st.colony.money, 40); Wh.hour(w.st); assert.strictEqual(Wh.funds(w.st, w.wh), 60, 'only once');
  // the courier buys the surplus above 12, 6 an hour, not perishable food, pays the base price to the treasury, is paid 2 an hour from the funds
  K.put(w.st, w.shop, 'wood', 18); const col = w.st.colony.money; assert.deepStrictEqual(Wh.surplus(w.st, w.rooms), [['wood', 6]]);
  assert.strictEqual(Wh.work(w.st, w.rooms, w.wh, w.courier), 6); assert.strictEqual(inShop(w, 'wood'), 12); assert.strictEqual(onShelf(w, 'wood'), 6); assert.strictEqual(Wh.funds(w.st, w.wh), 60 - 2 - 6 * 2); assert.strictEqual(w.st.colony.money, col + 12); assert.strictEqual(w.courier.money, 2);
  assert.strictEqual(Wh.work(w.st, w.rooms, w.wh, w.courier), 0, 'nothing above 12 is left'); K.put(w.st, w.shop, 'meals', 20); assert.strictEqual(Wh.surplus(w.st, w.rooms).length, 0, 'meals stay where they are eaten'); }
// ---- no funds, no buying
{ const w = world(); K.put(w.st, w.shop, 'iron', 20); Wh.stateOf(w.st, w.wh).funded = true; Wh.stateOf(w.st, w.wh).funds = 5; Wh.work(w.st, w.rooms, w.wh, w.courier); assert.strictEqual(onShelf(w, 'iron'), 0, 'iron costs 4: 5 - wage 2 = 3 is too little'); assert.ok(/nearly empty/.test(Wh.info(w.st, w.rooms, w.wh).join(' '))); }
// ---- selling: a resident buys with a markup (candle 3 -> 4, shoes 6 -> 8), the money stays in the funds
{ const w = world(); const r = P.person(w.st, { x: 5, y: 4 }); r.money = 10; w.st.citizens.push(r); Wh.stateOf(w.st, w.wh).funded = true; K.put(w.st, w.s1, 'candle', 2); assert.strictEqual(Wh.sellPrice('candle'), 4); assert.strictEqual(Wh.sellPrice('shoes'), 8);
  assert.ok(Wh.sellTo(w.st, w.rooms, r, 'candle', at(5, 4))); assert.strictEqual(r.money, 6); assert.strictEqual(Wh.funds(w.st, w.wh), 4); assert.strictEqual(onShelf(w, 'candle'), 1); r.money = 3; assert.ok(!Wh.sellTo(w.st, w.rooms, r, 'candle', at(5, 4)), 'too poor'); assert.ok(!Wh.sellTo(w.st, w.rooms, r, 'shoes', at(5, 4)), 'not on the shelves'); }
// ---- a burnt candle is replaced from the warehouse when no workplace store has one; clothes and shoes likewise
{ const w = world(); const f = w.st.floors[0]; f.cells[at(5, 4)] = { t: 'item', kind: 'candle', out: true }; const r = P.person(w.st, { x: 5, y: 5 }); r.money = 10; w.st.citizens.push(r); K.put(w.st, w.s1, 'candle', 1);
  Cd.hourly(w.st, w.rooms, Cd.BUY_HOUR); assert.ok(!f.cells[at(5, 4)].out, 'replaced'); assert.strictEqual(r.money, 6, 'paid the warehouse price 4'); assert.strictEqual(Wh.funds(w.st, w.wh), 4);
  K.put(w.st, w.s1, 'shoes', 1); K.put(w.st, w.s1, 'wool_clothes', 1); K.put(w.st, w.s1, 'linen_clothes', 1); r.id = 3; w.st.time = 6; r.money = 20; r.shoes = false; r.clothes = ''; Cl.morning(w.st, w.rooms, r);
  assert.ok(r.shoes, 'shoes bought'); assert.ok(r.clothes, 'clothes bought'); assert.strictEqual(r.money, 20 - 8 - 8, 'shoes 8, clothes 8'); }
// ---- wages are not paid twice: payWages skips the courier
{ const w = world(); const col = w.st.colony.money; P.payWages(w.st, () => {}); assert.strictEqual(w.courier.money || 0, 0); assert.strictEqual(w.st.colony.money, col); }
// ---- deliveries: a glassblower lacks sand, the shelves hold it: the courier brings it, the treasury pays the selling price into the funds; a full product stock or an empty treasury stops it; coal for the fuel kinds
{ const w = world(); w.st.floors[0].cells[at(6, 5)] = { t: 'item', kind: 'glassblower' }; w.st.floors[0].plan[at(6, 5)] = { t: 'item', kind: 'glassblower' }; w.rooms = R.findRooms(w.st.floors[0]); Wh.stateOf(w.st, w.wh).funded = true; Wh.stateOf(w.st, w.wh).funds = 10; const gb = at(6, 5), pu = Wh.purseOf(w.st, gb); pu.money = 100; pu.funded = true;
  K.put(w.st, w.s1, 'sand', 5); K.put(w.st, w.s1, 'coal', 6); const col = w.st.colony.money;
  assert.strictEqual(Wh.deliver(w.st, w.rooms, w.wh), 6, 'up to 6 an hour'); assert.strictEqual(inShop(w, 'sand') + inShop(w, 'coal'), 6); assert.strictEqual(inShop(w, 'coal'), 4, 'coal up to 4'); assert.strictEqual(inShop(w, 'sand'), 2);
  assert.strictEqual(pu.money, 100 - (2 * Wh.sellPrice('sand') + 4 * Wh.sellPrice('coal')), 'the WORKSHOP pays from its own purse'); assert.strictEqual(w.st.colony.money, col, 'not the treasury'); assert.strictEqual(Wh.funds(w.st, w.wh), 10 + (2 * Wh.sellPrice('sand') + 4 * Wh.sellPrice('coal')));
  K.put(w.st, w.shop, 'glass', 12); const before = inShop(w, 'sand'); Wh.deliver(w.st, w.rooms, w.wh); assert.strictEqual(inShop(w, 'sand'), before, 'glass is stocked up: no more sand'); K.remove(w.st, w.shop, 'glass', 12); pu.money = 1; Wh.deliver(w.st, w.rooms, w.wh); assert.strictEqual(inShop(w, 'sand'), before, 'the purse cannot pay'); assert.strictEqual(pu.money, 1); }
// ---- a new workshop gets a starting purse from the treasury; the courier buying its product pays ITS purse
{ const w = world(); w.st.floors[0].cells[at(6, 5)] = { t: 'item', kind: 'sawmill' }; w.st.floors[0].plan[at(6, 5)] = { t: 'item', kind: 'sawmill' }; w.rooms = R.findRooms(w.st.floors[0]); Wh.hour(w.st); const pu = Wh.purseOf(w.st, at(6, 5)); assert.strictEqual(pu.money, Wh.PURSE_START);
  assert.strictEqual(Wh.makerOf(w.st, 'wood', w.shop), at(6, 5)); assert.strictEqual(Wh.makerOf(w.st, 'iron', w.shop), null); K.put(w.st, w.shop, 'wood', 15); const col = w.st.colony.money; Wh.work(w.st, w.rooms, w.wh, w.courier); assert.strictEqual(pu.money, Wh.PURSE_START + 3 * Wh.price('wood'), 'the sawmill is paid'); assert.strictEqual(w.st.colony.money, col, 'not the treasury'); }
// ---- the player pays: Take everything on a shelf costs the selling price from the treasury; too little money = fewer goods; a workplace store stays free
{ const w = world(); Wh.stateOf(w.st, w.wh).funded = true; K.put(w.st, w.s1, 'wood', 5); K.put(w.st, w.shop, 'wood', 3); w.st.colony.money = 7; assert.strictEqual(Wh.sellPrice('wood'), 3);
  assert.strictEqual(G.takeAll(w.st, w.s1, w.rooms), 2, '7 coins buy 2 planks at 3'); assert.strictEqual(w.st.colony.money, 1); assert.strictEqual(Wh.funds(w.st, w.wh), 6); assert.strictEqual(onShelf(w, 'wood'), 3);
  assert.strictEqual(G.takeAll(w.st, w.shop, w.rooms), 3, 'a workplace store is free'); assert.strictEqual(w.st.colony.money, 1); }
// ---- the builder fetches nothing: the courier brings the materials his orders lack, the treasury pays (shelf: selling price into the funds; workplace store: base price)
{ const w = world(); w.st.strict = true; Wh.stateOf(w.st, w.wh).funded = true; Wh.stateOf(w.st, w.wh).funds = 50; B.draw(w.st, 0, 12, 12, { t: 'door' }); B.draw(w.st, 0, 13, 12, { t: 'door' }); B.build(w.st); assert.deepStrictEqual(G.needs(w.st), { wood: 6 });
  K.put(w.st, w.s1, 'wood', 2); K.put(w.st, w.shop, 'wood', 3); w.st.colony.money = 100; const col = w.st.colony.money, funds = Wh.funds(w.st, w.wh);
  Wh.work(w.st, w.rooms, w.wh, w.courier); const inv = w.st.builder.inv || {}; assert.strictEqual(inv.wood, 5, 'shelf first (2), then the store (3)'); assert.deepStrictEqual(G.needs(w.st), { wood: 1 });
  assert.ok(w.st.colony.money < col, 'the treasury paid'); assert.ok(Wh.stateOf(w.st, w.wh).toBuilder >= 5); assert.ok(Wh.funds(w.st, w.wh) > funds - 2 - 1, 'the shelf goods paid into the funds');
  w.st.colony.money = 0; const before = (w.st.builder.inv || {}).wood; K.put(w.st, w.shop, 'wood', 3); Wh.work(w.st, w.rooms, w.wh, w.courier); assert.strictEqual((w.st.builder.inv || {}).wood, before, 'no money in the treasury: nothing is brought'); }
// ---- more per level: the courier buys 6 x level items an hour
{ const mk = () => { const w = world(); for (const [x, y] of [[3, 3], [3, 5], [2, 5]]) { w.st.floors[0].cells[at(x, y)] = { t: 'item', kind: 'chest' }; w.st.floors[0].plan[at(x, y)] = { t: 'item', kind: 'chest' }; } w.rooms = R.findRooms(w.st.floors[0]); Wh.stateOf(w.st, w.wh).funded = true; Wh.stateOf(w.st, w.wh).funds = 900; K.put(w.st, w.shop, 'wood', 20); K.put(w.st, at(3, 3), 'stone', 20); K.put(w.st, at(3, 5), 'iron', 20); K.put(w.st, at(2, 5), 'clay', 20); return w; };
  assert.ok(G.LEVELED.warehouse); const a = mk(); assert.strictEqual(Wh.work(a.st, a.rooms, a.wh, a.courier), 6, 'level 1: 6'); const b = mk(); b.st.levels = { [b.wh]: 3 }; assert.strictEqual(Wh.work(b.st, b.rooms, b.wh, b.courier), 18, 'level 3: 18'); }
// ---- THE SHOP: stocked by the courier from the warehouse (paid from the shop's purse), sells at warehouse price + 25 %, open only with a shopkeeper; with a shop in town residents buy only there
{ const w = world(); const f = w.st.floors[0]; const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 30; x <= 38; x++) for (let y = 1; y <= 7; y++) if (x === 30 || x === 38 || y === 1 || y === 7) put(x, y, { t: 'wall' }); put(34, 7, { t: 'door' }); put(32, 3, { t: 'item', kind: 'chest' }); put(35, 3, { t: 'item', kind: 'shop' }); w.rooms = R.findRooms(f);
  const sh = at(35, 3), shelf = at(32, 3); assert.strictEqual(C.chestKind(w.st, w.rooms, shelf).kind, 'shop'); assert.deepStrictEqual(Wh.shopShelves(w.st, w.rooms, sh), [shelf]);
  const keeper = P.person(w.st, { x: 34, y: 5 }); keeper.job = sh; keeper.state = 'working'; w.st.citizens.push(keeper);
  Wh.hour(w.st); assert.strictEqual(Wh.purseOf(w.st, sh).money, Wh.SHOP_START, 'the shop gets its start money'); const wf = Wh.stateOf(w.st, w.wh); wf.funded = true; wf.funds = 30;
  K.put(w.st, w.s1, 'candle', 5); assert.strictEqual(Wh.stockShops(w.st, w.rooms, w.wh, 6), 3, 'up to 3 of a good'); assert.strictEqual(K.contents(w.st, shelf).candle, 3); assert.strictEqual(Wh.purseOf(w.st, sh).money, Wh.SHOP_START - 3 * Wh.sellPrice('candle')); assert.strictEqual(wf.funds, 30 + 3 * Wh.sellPrice('candle'));
  assert.strictEqual(Wh.retail('candle'), 5, 'warehouse 4 + 25 % = 5');
  const r = P.person(w.st, { x: 5, y: 4 }); r.money = 10; w.st.citizens.push(r); const pu = Wh.purseOf(w.st, sh).money;
  assert.ok(Wh.sellTo(w.st, w.rooms, r, 'candle', at(5, 4))); assert.strictEqual(r.money, 5); assert.strictEqual(Wh.purseOf(w.st, sh).money, pu + 5); assert.strictEqual(Wh.priceFor(w.st, w.rooms, 'candle'), 5);
  K.put(w.st, w.s1, 'shoes', 1); assert.strictEqual(Wh.priceFor(w.st, w.rooms, 'shoes'), null, 'with a shop in town the warehouse does not sell to residents'); assert.ok(!Wh.sellTo(w.st, w.rooms, r, 'shoes', at(5, 4)));
  keeper.state = 'asleep'; assert.ok(!Wh.open(w.st, sh)); assert.ok(!Wh.sellTo(w.st, w.rooms, r, 'candle', at(5, 4)), 'closed without a shopkeeper'); keeper.state = 'working';
  const wage = Wh.purseOf(w.st, sh).money; Wh.shopWork(w.st, w.rooms, sh, keeper); assert.strictEqual(Wh.purseOf(w.st, sh).money, wage - 2); assert.ok(/Open/.test(Wh.shopInfo(w.st, w.rooms, sh).join(' '))); }
console.log('RESULT: PASS (warehouse: start funds, the courier buys the surplus from the funds, markup sales, wages from the funds)');
