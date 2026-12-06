// THE WAREHOUSE AND THE COURIER (pure logic) - Rebekka 2026-12-06: everything the workplaces make and do not sell directly is BOUGHT by the courier and carried to the warehouse; he pays from the warehouse's FUNDS.
// Out of the warehouse goods are SOLD to residents with a MARKUP; the markup stays in the funds and pays the couriers' wages and the next purchases. When a warehouse is built it gets START FUNDS from the town's
// treasury. (Warrenwick's couriers carry surplus to the warehouse for free; money and markup are Rebekka's rule. All numbers are PLACEHOLDERS.)
//  - A WAREHOUSE is a building with a Warehouse block (it holds the funds and the courier's job); the chests in it are the warehouse's shelves ('warehouse' chests: not workplace stores, so nobody eats from them
//    or works from them). Chests hold 20 each as everywhere.
//  - START FUNDS: the first hour after it is built the warehouse gets START_FUNDS (60) from the treasury (what the treasury has, if less).
//  - THE COURIER (on shift 07-17, paid WAGE an hour from the funds): each hour he buys up to LOADS (6) items from the workplace stores: of every kind that lies there above KEEP (12) in all stores together,
//    not perishable food and nothing that keeps less than 100 days (those are eaten or used on the spot). He pays the BASE PRICE to the treasury (the workplaces' income) and puts them on the shelves; he stops
//    when the funds or the shelves run out.
//  - SELLING: a resident who needs a good that no workplace store has buys it from the warehouse for BASE PRICE + MARKUP (30 %, at least 1 coin more), from his own purse into the funds
//    (candles, clothes, shoes).
//    - DELIVERIES: the courier also brings workshops the inputs they lack (up to 6 an hour, the treasury pays the selling price into the funds).
//    THE PLAYER pays too: what he (or his builder) takes off a warehouse shelf costs the selling price from the treasury, into the funds; with too little in the treasury he gets fewer.
//    Not done: the laundry's soap, prices that move with stock, several couriers per level.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const START_FUNDS = 60, KEEP = 12, LOADS = 6, MARKUP = 0.3, MIN_SHELF_DAYS = 100;
  // base prices (placeholders): a raw good 1-2, a made good a little more, tools / clothes / medicine more
  const PRICES = { log: 1, stone: 1, sand: 1, clay: 1, flax: 1, wood: 2, coal: 2, wool: 2, glass: 3, cloth: 3, ore: 3, iron: 4, salt: 2, gold: 12, goldore: 6, diamond: 20, candle: 3, soap: 3, honey: 4, honeycomb: 2, book: 6, shoes: 6, leather: 3, wax: 2, fishing_rod: 6, fish: 3 };
  function price(g) {
    if (PRICES[g] != null) return PRICES[g];
    if (/^(axe|pickaxe)/.test(g)) return /_iron$/.test(g) ? 10 : /_(gold|diamond)$/.test(g) ? 18 : /_stone$/.test(g) ? 6 : 4;
    if (/_clothes_t3$/.test(g)) return 24; if (/_clothes_t2$/.test(g)) return 12; if (/_clothes/.test(g)) return 6; if (/^medicine_/.test(g)) return 8; if (/^dyed_wool_/.test(g)) return 5; if (/^powder_/.test(g)) return 2; if (/^flower_/.test(g)) return 1;
    return 2;
  }
  const sellPrice = (g, st) => Math.max(price(g) + 1, Math.round(price(g) * (1 + tn(st, 'warehouse.markupPct') / 100)));
  const isWarehouse = (st, tile) => { const c = st.floors[0].cells[tile]; return !!c && c.t === 'item' && c.kind === 'warehouse'; };
  const warehouses = (st) => Object.keys(st.floors[0].cells).map(Number).filter((t) => isWarehouse(st, t));
  const stateOf = (st, tile) => { st.warehouses = st.warehouses || {}; return (st.warehouses[tile] = st.warehouses[tile] || { funds: 0, funded: false, bought: 0, sold: 0, paid: 0, earned: 0, wages: 0 }); };
  const funds = (st, tile) => stateOf(st, tile).funds;
  // the shelves of a warehouse: the chests in its building
  function shelves(st, rooms, tile) {
    const b = C().chestKind(st, rooms, tile).building; if (b == null) return [];
    return K().chests(st, rooms).filter((k) => { const q = C().chestKind(st, rooms, k); return q.kind === 'warehouse' && q.building === b; });
  }
  const onShelves = (st, rooms, tile, g) => shelves(st, rooms, tile).reduce((n, k) => n + (K().contents(st, k)[g] || 0), 0);
  const staffed = (st, tile) => (st.citizens || []).filter((c) => c.job === tile && !c.child);
  // THE PURSE OF A WORKSHOP (Rebekka: workshops buy their goods too): every workshop block (a block with recipes) has its own money, PURSE_START from the treasury when it is first seen; it pays for the inputs
  // the courier delivers and is paid when the courier buys the workshop's product.
  const PURSE_START = 10;
  const purseOf = (st, tile) => { st.purses = st.purses || {}; return (st.purses[tile] = st.purses[tile] || { money: 0, funded: false, spent: 0, earned: 0 }); };
  const isShop = (st, tile) => { const b = st.floors[0].cells[tile]; return !!b && b.t === 'item' && !!G().STATIONS[b.kind] && !!st.floors[0].plan[tile]; };
  const hasPurse = (st, tile) => isShop(st, tile) || (!!st.floors[0].cells[tile] && (st.floors[0].cells[tile].kind === 'shop' || st.floors[0].cells[tile].kind === 'laundry'));
  // the workshop nearest to a chest that makes this good (null: no workshop makes it: the treasury is paid)
  function makerOf(st, g, near) {
    const fl = st.floors[0]; let best = null, bd = 1e9;
    for (const key of Object.keys(fl.cells)) { const t = +key; if (!isShop(st, t)) continue; if (!G().STATIONS[fl.cells[t].kind].recipes.some((q) => q.to[g])) continue; const d = K().dist(st, t, near); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  // every hour: start funds for a new warehouse, the starting purse for a new workshop
  function hour(st) {
    st.colony = st.colony || {};
    for (const key of Object.keys(st.floors[0].cells)) { const t = +key; if (!hasPurse(st, t)) continue; const p = purseOf(st, t); if (p.funded) continue; const give = Math.min(isShop(st, t) || st.floors[0].cells[t].kind === 'laundry' ? tn(st, 'workshop.purseStart') : tn(st, 'shop.start'), Math.max(0, st.colony.money || 0)); if (give <= 0) continue; st.colony.money -= give; p.money += give; p.funded = true; }
    for (const t of warehouses(st)) { const w = stateOf(st, t); if (w.funded) continue; const give = Math.min(tn(st, 'warehouse.startFunds'), Math.max(0, st.colony.money || 0)); if (give <= 0) continue; st.colony.money -= give; w.funds += give; w.funded = true; w.start = give; }
  }
  const carries = (g, st) => { const d = G().SHELF_DAYS[g]; return !(d != null && d < tn(st, 'warehouse.minShelfDays')) && !(K().FOOD && K().FOOD.has(g)) && g !== 'meals'; };
  // what lies in the workplace stores above KEEP: { good: surplus }
  function surplus(st, rooms) {
    const ok = (k) => C().chestKind(st, rooms, k).kind === 'public', held = {};
    for (const k of K().chests(st, rooms)) if (ok(k)) for (const [g, n] of Object.entries(K().contents(st, k))) held[g] = (held[g] || 0) + n;
    return Object.entries(held).filter(([g, n]) => n > tn(st, 'warehouse.keep') && carries(g, st)).map(([g, n]) => [g, n - tn(st, 'warehouse.keep')]).sort((a, b) => a[0] < b[0] ? -1 : 1);
  }
  // one hour of the courier: buys up to LOADS items, nearest chest first, and shelves them; he is paid from the funds
  function work(st, rooms, tile, courier) {
    if (!isWarehouse(st, tile)) return 0; const w = stateOf(st, tile), Kk = K(), ok = (k) => C().chestKind(st, rooms, k).kind === 'public';
    const WAGE = tn(st, 'economy.wage'); if (courier && w.funds >= WAGE) { w.funds -= WAGE; w.wages += WAGE; courier.money = (courier.money || 0) + WAGE; }
    const lv = G().levelOf(st, tile), load = tn(st, 'warehouse.loads') * lv, bring = tn(st, 'warehouse.loads') * lv; // (LEVELS, Rebekka: "kuriere bringen mehr je level": the warehouse is leveled 1-5 and the courier buys, delivers, stocks the shops and brings the builder 6 x level items an hour each)
    let n = 0; deliver(st, rooms, tile, bring); // (inputs for the workshops first)
    n += stockShops(st, rooms, tile, bring); // (the shops' shelves)
    const brought = G().fetch(st, rooms, bring); if (brought) { w.toBuilder = (w.toBuilder || 0) + brought; n += brought; } // (and the builder's materials: he fetches nothing himself)
    for (const [g, extra] of surplus(st, rooms)) {
      let left = Math.min(extra, load - n), p = price(g);
      while (left > 0 && n < load && w.funds >= p) {
        const from = Kk.nearest(st, rooms, tile, (k) => ok(k) && (Kk.contents(st, k)[g] || 0) > 0, 60); if (from == null) break;
        const shelf = shelves(st, rooms, tile).find((k) => Kk.total(st, k) < Kk.CAP); if (shelf == null) return n;
        Kk.remove(st, from, g, 1); Kk.put(st, shelf, g, 1); w.funds -= p; w.paid += p; const mk = makerOf(st, g, from); if (mk != null) { const pu = purseOf(st, mk); pu.money += p; pu.earned += p; } else st.colony.money = (st.colony.money || 0) + p; w.bought++; n++; left--; // (the workshop that makes it is paid; a good no workshop makes: the treasury)
      }
    }
    return n;
  }
  // DELIVERIES: what a workshop block cannot make for lack of an input that the shelves hold is brought to its store, up to DELIVERIES items an hour; the treasury pays the SELLING price into the funds
  // (the workplace buys at the markup too). Only for recipes whose product is below its stock limit (cap or KEEP), so nothing is flooded; the fuel kinds also get coal (up to 4).
  const DELIVERIES = 6, FUELED = { glassblower: 1, smeltery: 1, baker: 1 };
  function deliver(st, rooms, tile, budget) {
    const Kk = K(), Cc = C(), Gg = G(), ok = (k) => Cc.chestKind(st, rooms, k).kind === 'public', fl = st.floors[0], w = stateOf(st, tile);
    const held = (g) => Kk.chests(st, rooms).reduce((n, k) => n + (ok(k) ? (Kk.contents(st, k)[g] || 0) : 0), 0); let done = 0;
    for (const key of Object.keys(fl.cells)) {
      const bt = +key, b = fl.cells[bt]; if (!b || b.t !== 'item' || !fl.plan[bt] || !(Gg.STATIONS[b.kind] || b.kind === 'laundry')) continue;
      const store = Kk.nearest(st, rooms, bt, (k) => ok(k) && Kk.total(st, k) < Kk.CAP, 30); if (store == null) continue;
      const want = {}; if (b.kind === 'laundry' && held('soap') < 4) want.soap = 4 - held('soap'); // (the laundry's soap comes from the warehouse, bought from the laundry's purse)
      if (Gg.STATIONS[b.kind]) for (const q of Gg.recipesAt(st, b.kind, bt)) { const out = Object.keys(q.to)[0]; if (held(out) >= (q.cap || tn(st, 'warehouse.keep'))) continue; for (const [g, n] of Object.entries(q.from)) if (held(g) < n) want[g] = Math.max(want[g] || 0, 2 * n - held(g)); } // (two batches' worth)
      if (FUELED[b.kind] && held('coal') < 4) want.coal = 4 - held('coal');
      for (const [g, n] of Object.entries(want)) {
        for (let i = 0; i < n && done < (budget == null ? DELIVERIES : budget); i++) {
          const sp = sellPrice(g, st), pu = purseOf(st, bt), shelf = shelves(st, rooms, tile).find((k) => (Kk.contents(st, k)[g] || 0) > 0); if (shelf == null || pu.money < sp || Kk.total(st, store) >= Kk.CAP) break; // (the WORKSHOP pays from its own purse)
          Kk.remove(st, shelf, g, 1); Kk.put(st, store, g, 1); pu.money -= sp; pu.spent += sp; w.funds += sp; w.earned += sp; w.delivered = (w.delivered || 0) + 1; done++;
        }
      }
    }
    return done;
  }
  // a resident buys one of a good from a warehouse (the nearest with it), for the selling price; returns true when he got it
  function sellTo(st, rooms, c, g, from) {
    if (shops(st).length) return sellFromShop(st, rooms, c, g, from); // (with a shop in town the warehouse sells only to the shops, workshops and the treasury)
    const Kk = K(), sp = sellPrice(g, st); if ((c.money || 0) < sp) return false;
    let best = null, bd = 1e9;
    for (const t of warehouses(st)) { if (!onShelves(st, rooms, t, g)) continue; const d = Math.hypot((from % st.w) - (t % st.w), Math.floor(from / st.w) - Math.floor(t / st.w)); if (d < bd) { bd = d; best = t; } }
    if (best == null) return false; const shelf = shelves(st, rooms, best).find((k) => (Kk.contents(st, k)[g] || 0) > 0); if (shelf == null || !Kk.remove(st, shelf, g, 1)) return false;
    const w = stateOf(st, best); c.money -= sp; w.funds += sp; w.earned += sp; w.sold++; return true;
  }
  // THE PLAYER (the town's mayor) pays from the treasury: how many of n goods he can take off the shelf of this chest (free from any other store); pays the selling price into the warehouse's funds
  function charge(st, rooms, chest, g, n) {
    if (C().chestKind(st, rooms, chest).kind !== 'warehouse' || !n) return n;
    const sp = sellPrice(g, st), t = warehouses(st).find((q) => shelves(st, rooms, q).includes(chest)); if (t == null) return n;
    const can = Math.max(0, Math.min(n, Math.floor((st.colony.money || 0) / sp))); if (can) { st.colony.money -= sp * can; const w = stateOf(st, t); w.funds += sp * can; w.earned += sp * can; w.sold += can; }
    return can;
  }
  // what the TREASURY pays when goods are bought for the town (the builder's materials; the builder fetches NOTHING himself, the courier brings them: Rebekka 2026-12-06): off a warehouse shelf the selling price into
  // the funds, out of a workplace store the base price to the workshop that makes it (its purse; no maker: nobody); the Town Hall's chest is free. Returns how many the treasury could afford (all of them when there
  // is no colony yet, as in the plain logic tests).
  function pay(st, rooms, chest, g, n) {
    if (!st.colony || !n) return n; const kind = C().chestKind(st, rooms, chest).kind;
    if (kind === 'warehouse') return charge(st, rooms, chest, g, n);
    if (kind !== 'public') return n;
    const p = price(g), can = Math.max(0, Math.min(n, Math.floor((st.colony.money || 0) / p))); if (!can) return 0;
    const mk = makerOf(st, g, chest); st.colony.money -= p * can; if (mk != null) { const pu = purseOf(st, mk); pu.money += p * can; pu.earned += p * can; } else st.colony.money += p * can;
    return can;
  }
  // THE SHOP (Laden, Rebekka 2026-12-06 'läden'): a Shop block with a shopkeeper; the chests in its building are its shelves (kind 'shop'). The courier stocks it from the warehouse shelves (candles, soap, shoes, clothes:
  // up to SHOP_STOCK of each, bought from the warehouse at its selling price out of the SHOP's purse, SHOP_START from the treasury); the shop sells to residents at RETAIL = the warehouse price + 25 % (at least +1) into its purse,
  // which also pays the shopkeeper's wage. Open only while a shopkeeper is on the job. As soon as a shop exists, residents buy only there.
  const SHOP_START = 20, SHOP_STOCK = 3, RETAIL = 0.25, SHOP_GOODS = ['candle', 'soap', 'shoes'];
  const retail = (g, st) => Math.max(sellPrice(g, st) + 1, Math.round(sellPrice(g, st) * (1 + tn(st, 'shop.retailPct') / 100)));
  const isShopBlock = (st, tile) => { const c = st.floors[0].cells[tile]; return !!c && c.t === 'item' && c.kind === 'shop'; };
  const shops = (st) => Object.keys(st.floors[0].cells).map(Number).filter((t) => isShopBlock(st, t));
  function shopShelves(st, rooms, tile) { const b = C().chestKind(st, rooms, tile).building; if (b == null) return []; return K().chests(st, rooms).filter((k) => { const q = C().chestKind(st, rooms, k); return q.kind === 'shop' && q.building === b; }); }
  const onShop = (st, rooms, tile, g) => shopShelves(st, rooms, tile).reduce((n, k) => n + (K().contents(st, k)[g] || 0), 0);
  const open = (st, tile) => (st.citizens || []).some((c) => c.job === tile && !c.child && c.state === 'working');
  const shopGoods = () => SHOP_GOODS.concat(require_dy().GARMENTS.map((q) => q.id));
  function require_dy() { return typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing; }
  function sellFromShop(st, rooms, c, g, from) {
    const Kk = K(), p = retail(g, st); if ((c.money || 0) < p) return false; let best = null, bd = 1e9;
    for (const t of shops(st)) { if (!open(st, t) || !onShop(st, rooms, t, g)) continue; const d = Math.hypot((from % st.w) - (t % st.w), Math.floor(from / st.w) - Math.floor(t / st.w)); if (d < bd) { bd = d; best = t; } }
    if (best == null) return false; const shelf = shopShelves(st, rooms, best).find((k) => (Kk.contents(st, k)[g] || 0) > 0); if (shelf == null || !Kk.remove(st, shelf, g, 1)) return false;
    const pu = purseOf(st, best); c.money -= p; pu.money += p; pu.earned += p; pu.sold = (pu.sold || 0) + 1; return true;
  }
  // the courier's stocking round: every shop gets what its shelves lack (up to SHOP_STOCK of each good) from the warehouse shelves, paid from the shop's purse; returns how many
  function stockShops(st, rooms, tile, budget) {
    const Kk = K(), w = stateOf(st, tile); let done = 0;
    for (const s of shops(st)) {
      const pu = purseOf(st, s);
      for (const g of shopGoods()) {
        while (done < budget && onShop(st, rooms, s, g) < tn(st, 'shop.stock') && onShelves(st, rooms, tile, g) > 0) {
          const sp = sellPrice(g, st), shelf = shelves(st, rooms, tile).find((k) => (Kk.contents(st, k)[g] || 0) > 0), into = shopShelves(st, rooms, s).find((k) => Kk.total(st, k) < Kk.CAP);
          if (shelf == null || into == null || pu.money < sp) break; Kk.remove(st, shelf, g, 1); Kk.put(st, into, g, 1); pu.money -= sp; pu.spent += sp; w.funds += sp; w.earned += sp; w.toShops = (w.toShops || 0) + 1; done++;
        }
      }
    }
    return done;
  }
  // the shopkeeper's hour: his wage comes from the shop's purse
  function shopWork(st, rooms, tile, c) { if (!isShopBlock(st, tile)) return 0; const pu = purseOf(st, tile); const wage = tn(st, 'economy.wage'); if (c && pu.money >= wage) { pu.money -= wage; pu.wages = (pu.wages || 0) + wage; c.money = (c.money || 0) + wage; return 1; } return 0; }
  const priceFor = (st, rooms, g) => shops(st).length ? (shops(st).some((t) => open(st, t) && onShop(st, rooms, t, g) > 0) ? retail(g, st) : null) : (warehouses(st).some((t) => onShelves(st, rooms, t, g) > 0) ? sellPrice(g, st) : null);
  const has = (st, rooms, g) => priceFor(st, rooms, g) != null;
  function shopInfo(st, rooms, tile) {
    const pu = purseOf(st, tile), goods = {}; for (const k of shopShelves(st, rooms, tile)) for (const [g, n] of Object.entries(K().contents(st, k))) goods[g] = (goods[g] || 0) + n;
    return ['Purse: ' + Math.floor(pu.money) + ' coins (the shopkeeper\'s wage comes from it; ' + SHOP_START + ' from the treasury to start). Sold so far: ' + (pu.sold || 0) + ' for ' + Math.floor(pu.earned) + ' coins. The courier stocks it from the warehouse (up to ' + SHOP_STOCK + ' of each of candles, soap, shoes and clothes); it sells at the warehouse price + ' + Math.round(RETAIL * 100) + ' %. As soon as a shop exists, residents buy only here.',
      open(st, tile) ? 'Open.' : 'Closed: no shopkeeper on the job.', 'On the shelves: ' + (Object.keys(goods).length ? Object.entries(goods).map(([g, n]) => n + ' ' + G().name(g).toLowerCase()).join(', ') : 'nothing (the shelves are the chests in this building)') + '.'];
  }
  function info(st, rooms, tile) {
    const w = stateOf(st, tile), out = [], goods = {};
    for (const k of shelves(st, rooms, tile)) for (const [g, n] of Object.entries(K().contents(st, k))) goods[g] = (goods[g] || 0) + n;
    out.push('Funds: ' + w.funds + ' coins' + (w.start ? ' (start funds from the treasury: ' + w.start + ')' : '') + '. The courier buys the surplus of the workplace stores (above ' + KEEP + ' of a kind, nothing perishable) at base price, paid to the treasury; residents buy from the shelves at base price + ' + Math.round(MARKUP * 100) + ' %. The markup stays in the funds: it pays the courier and the next purchases.');
    if (!w.funded) out.push(((st.colony && st.colony.money) || 0) > 0 ? 'Start funds follow in the next hour.' : 'The treasury has no money for start funds.');
    if (!staffed(st, tile).length) out.push('No courier on the job: nothing is bought.');
    if (w.funds < 5 && w.funded) out.push('The funds are nearly empty: the courier cannot buy.');
    out.push('So far: ' + w.bought + ' items bought (' + w.paid + ' coins), ' + w.sold + ' sold, ' + (w.delivered || 0) + ' delivered to workshops (' + w.earned + ' coins earned), wages ' + w.wages + '. On the shelves: ' + (Object.keys(goods).length ? Object.entries(goods).map(([g, n]) => n + ' ' + G().name(g).toLowerCase()).join(', ') : 'nothing') + '. Shelves: chests in the warehouse building.');
    return out;
  }
  const api = { START_FUNDS, KEEP, LOADS, MARKUP, PRICES, price, sellPrice, isWarehouse, warehouses, stateOf, funds, shelves, onShelves, staffed, hour, carries, surplus, work, sellTo, charge, pay, has, priceFor, retail, shops, isShopBlock, shopShelves, onShop, open, shopWork, shopInfo, stockShops, SHOP_START, SHOP_STOCK, RETAIL, deliver, purseOf, makerOf, isShop, PURSE_START, DELIVERIES, info };
  if (typeof module !== 'undefined') module.exports = api; else root.Warehouse = api;
})(typeof window !== 'undefined' ? window : globalThis);
