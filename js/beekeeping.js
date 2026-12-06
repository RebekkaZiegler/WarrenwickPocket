// THE APIARY (pure logic) - Warrenwick's ColonySim scripts/beekeeping.gd (docs/BEEKEEPER.md): the beekeeper keeps HIVES (the block's data: hours each has been filling), 2 per building level. A hive fills for
// 16 game hours, but only while at least 4 flowers grow within 15 tiles of the block (counted every 12 hours: no honey in the desert or the snow, none in the cold months of temperate and tundra land, when the
// flowers are gone). A ready hive gives a bottle of HONEY (it needs a glass bottle: the glassblower's glass) or 3 honeycombs (nothing needed); the player chooses on the card. The speeds are the original's
// placeholders. Honey is MEDICINE and an ingredient of medicine (healing.js: Rebekka 2026-12-06). Not here: the hive tool and placing hives (they are data), the flowers the bees are fed, drawn bees,
// the research Honey Pot (both at once), the beekeeper's skills.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const Cr = () => (typeof module !== 'undefined' ? require('./crops.js') : root.Crops);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const HIVES_PER_LEVEL = 2, FILL_HOURS = 16, FLOWER_RADIUS = 15, MIN_FLOWERS = 4, COMB_PER_HIVE = 3, HONEY_PER_HIVE = 1, FLOWER_REFRESH_H = 12, ACTIONS_PER_HOUR = 6;
  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const kindAt = (st, tile) => { const c = st.floors[0].cells[tile]; return c && c.t === 'item' && c.kind === 'beekeeper'; };
  const levelOf = (st, tile) => G().levelOf(st, tile);
  const maxHives = (st, tile) => levelOf(st, tile) * tn(st, 'bees.hivesPerLevel');
  // the hives of an apiary: hours each has been filling (a new level adds empty hives)
  function hives(st, tile) {
    st.apiaries = st.apiaries || {}; const a = st.apiaries[tile] = st.apiaries[tile] || { hives: [], collect: 'honey', honey: 0, comb: 0 };
    while (a.hives.length < maxHives(st, tile)) a.hives.push(0);
    return a.hives;
  }
  const apiary = (st, tile) => { hives(st, tile); return st.apiaries[tile]; };
  const ready = (st, tile) => hives(st, tile).filter((t) => t >= tn(st, 'bees.fillHours')).length;
  // the flowers within FLOWER_RADIUS (in the cold months of temperate and tundra land they are gone), counted again every 12 hours
  function flowersNear(st, tile) {
    const a = apiary(st, tile);
    if (a.flowers != null && st.time - (a.flowersAt == null ? -1e9 : a.flowersAt) < FLOWER_REFRESH_H) return a.flowers;
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w); let n = 0;
    if (!Cr().cold(st, Wd().biomeAt(st, tile))) for (let dy = -FLOWER_RADIUS; dy <= FLOWER_RADIUS; dy++) for (let dx = -FLOWER_RADIUS; dx <= FLOWER_RADIUS; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      const cell = st.floors[0].cells[y * st.w + x]; if (cell && cell.t) continue; // (a built tile has no flowers)
      n += Wd().flowersAt(st, y * st.w + x).length; if (n >= tn(st, 'bees.minFlowers')) break;
    }
    a.flowers = n; a.flowersAt = st.time; return n;
  }
  // every game hour: the hives of every apiary fill while enough flowers grow
  function hour(st) {
    for (const key of Object.keys(st.floors[0].cells)) {
      const tile = +key; if (!kindAt(st, tile)) continue;
      const h = hives(st, tile), ok = flowersNear(st, tile) >= tn(st, 'bees.minFlowers');
      if (ok) for (let i = 0; i < h.length; i++) h[i] = Math.min(h[i] + 1, tn(st, 'bees.fillHours'));
    }
  }
  const setCollect = (st, tile, what) => { if (what !== 'honey' && what !== 'comb' && what !== 'candle') return false; apiary(st, tile).collect = what; return true; };
  const cycleCollect = (st, tile) => { const a = apiary(st, tile); a.collect = a.collect === 'honey' ? 'comb' : a.collect === 'comb' ? 'candle' : 'honey'; return a.collect; };
  // what holds him up now: 'glass' (honey needs a bottle), or null
  function missing(st, rooms, tile) {
    const a = apiary(st, tile); if (a.collect !== 'honey' || !ready(st, tile)) return null;
    return K().nearest(st, rooms, tile, (k) => store(st, rooms)(k) && (K().contents(st, k).glass || 0) > 0) == null ? 'glass' : null;
  }
  // one hour of work: he harvests the ready hives (a hive that cannot be emptied stays ready)
  function work(st, rooms, tile) {
    if (!kindAt(st, tile)) return 0;
    const a = apiary(st, tile), ok = store(st, rooms), Kk = K(); let n = 0;
    for (let i = 0; i < a.hives.length && n < tn(st, 'bees.actions'); i++) {
      if (a.hives[i] < tn(st, 'bees.fillHours')) continue;
      if (a.collect === 'honey') {
        const glass = Kk.nearest(st, rooms, tile, (k) => ok(k) && (Kk.contents(st, k).glass || 0) > 0); if (glass == null) break;
        const hp = tn(st, 'bees.honeyPerHive'); if (Kk.deposit(st, rooms, tile, 'honey', hp, ok).n < hp) break; Kk.remove(st, glass, 'glass', 1); a.honey += hp;
      } else if (a.collect === 'candle') { if (Kk.deposit(st, rooms, tile, 'candle', 1, ok).n < 1) break; a.candles = (a.candles || 0) + 1; }
      else { const put = Kk.deposit(st, rooms, tile, 'honeycomb', tn(st, 'bees.combPerHive'), ok).n; if (!put) break; a.comb += put; }
      a.hives[i] = 0; n++;
    }
    return n;
  }
  function info(st, rooms, tile) {
    const a = apiary(st, tile), out = [], fl = flowersNear(st, tile), m = missing(st, rooms, tile);
    out.push('Hives: ' + ready(st, tile) + ' of ' + a.hives.length + ' ready (2 per building level; a hive fills in ' + FILL_HOURS + ' hours while at least ' + MIN_FLOWERS + ' flowers grow within ' + FLOWER_RADIUS + ' tiles).');
    if (fl < tn(st, 'bees.minFlowers')) out.push('Too few flowers around (' + fl + '): the bees stay in. No honey in the desert and the snow, nor in the cold months.');
    out.push('Collects: ' + (a.collect === 'honey' ? 'honey (1 bottle per hive; needs a glass in a store)' : a.collect === 'candle' ? 'candles (1 per hive; residents buy them to light their rooms)' : 'honeycomb (3 per hive; no use yet)') + '. Honey is a medicine on its own and an ingredient of medicine.');
    if (m) out.push('Waits for glass in a store (the glassblower makes it).');
    out.push('So far: ' + a.honey + ' honey, ' + a.comb + ' honeycomb, ' + (a.candles || 0) + ' candles.');
    return out;
  }
  const api = { HIVES_PER_LEVEL, FILL_HOURS, FLOWER_RADIUS, MIN_FLOWERS, COMB_PER_HIVE, HONEY_PER_HIVE, FLOWER_REFRESH_H, ACTIONS_PER_HOUR, kindAt, maxHives, hives, apiary, ready, flowersNear, hour, setCollect, cycleCollect, missing, work, info };
  if (typeof module !== 'undefined') module.exports = api; else root.Beekeeping = api;
})(typeof window !== 'undefined' ? window : globalThis);
