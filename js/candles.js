// CANDLES (pure logic): the first light of a colony. A candle is set once, burns only while it is dark (18:00-06:00) and is used up after BURN_HOURS of burning; a burnt candle gives no light
// (the room is dark again, rooms.js counts it as 'candle_out') until a resident of the colony BUYS a new one from a workplace store and puts it in. Candles are made by the BEEKEEPER (collect
// setting "candles": 1 candle per ready hive, beekeeping.js) and kept in his store; later a shop will sell them (not built). The numbers are my placeholders (Warrenwick has no candles).
// Not here: who owns which candle (any resident with money buys, the nearest one to the candle first), walking to the store, lamps and fireplaces as the later light (still open).
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const Wh = () => (typeof module !== 'undefined' ? require('./warehouse.js') : root.Warehouse);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const BURN_HOURS = 36, PRICE = 3, DARK_FROM = 18, DARK_TO = 6, BUY_HOUR = 8; // (the defaults; the game reads tuning.js)
  const dark = (h, st) => h >= tn(st, 'candles.darkFrom') || h < tn(st, 'candles.darkTo');
  const isCandle = (c) => !!c && c.t === 'item' && c.kind === 'candle';
  const left = (c, st) => (c.out ? 0 : c.burn == null ? tn(st, 'candles.burn') : c.burn);
  const burnt = (st) => Object.keys(st.floors[0].cells).filter((k) => isCandle(st.floors[0].cells[k]) && st.floors[0].cells[k].out).map(Number);
  // the residents nearest to the tile first
  function buyers(st, tile) {
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w);
    return (st.citizens || []).filter((c) => !c.guest && !c.child && (c.money || 0) >= tn(st, 'candles.price')).sort((a, b) => Math.hypot(a.x - x0, a.y - y0) - Math.hypot(b.x - x0, b.y - y0));
  }
  function buy(st, rooms, tile) {
    const Kk = K(), Cc = C(), ok = (k) => Cc.chestKind(st, rooms, k).kind === 'public';
    const who = buyers(st, tile)[0]; if (!who) return false;
    const chest = Kk.nearest(st, rooms, tile, (k) => ok(k) && (Kk.contents(st, k).candle || 0) > 0);
    if (chest != null) { Kk.remove(st, chest, 'candle', 1); who.money -= tn(st, 'candles.price'); st.colony.money = (st.colony.money || 0) + tn(st, 'candles.price'); } // (bought straight from the maker's store)
    else if (!Wh().sellTo(st, rooms, who, 'candle', tile)) return false; // (else from a warehouse, at its markup)
    st.colony.candles = (st.colony.candles || 0) + 1;
    const cell = st.floors[0].cells[tile]; cell.out = false; cell.burn = tn(st, 'candles.burn'); return true;
  }
  // every game hour: burn the lit candles in the dark (true when a room's light changed), and in the morning replace the burnt ones
  function hourly(st, rooms, h) {
    let changed = false; const cells = st.floors[0].cells;
    if (dark(h, st)) for (const key of Object.keys(cells)) {
      const c = cells[key]; if (!isCandle(c) || c.out) continue;
      c.burn = left(c, st) - 1; if (c.burn <= 0) { c.out = true; c.burn = 0; changed = true; }
    }
    if (h === tn(st, 'candles.buyHour')) for (const tile of burnt(st)) if (buy(st, rooms, tile)) changed = true;
    if (changed) st.lightChanged = true;
    return changed;
  }
  const api = { BURN_HOURS, PRICE, DARK_FROM, DARK_TO, BUY_HOUR, dark, isCandle, left, burnt, buy, hourly };
  if (typeof module !== 'undefined') module.exports = api; else root.Candles = api;
})(typeof window !== 'undefined' ? window : globalThis);
