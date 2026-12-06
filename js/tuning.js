// TUNING (pure logic) - Rebekka 2026-12-06: "in creative sollte alles einstellbar sein". Every placeholder number of the newer systems (candles, laundry, clothes, economy, warehouse and shop, florist, bees, food poisoning)
// is listed here with its default, a range and a step; the creative mode's Tuning card changes them (st.tuning = { key: value }, saved with the game; only differences from the default are stored). The modules read them with
// Tuning.get(st, key) (no st = the default). Warrenwick's own numbers (hunger, weather, spoilage of food...) are not listed: they are the game's rules, not placeholders.
(function (root) {
  // [key, group, label, default, min, max, step]
  const LIST = [
    ['candles.burn', 'Candles', 'Hours a candle burns', 36, 1, 1000, 6], ['candles.price', 'Candles', 'Candle price (coins)', 3, 0, 50, 1], ['candles.buyHour', 'Candles', 'Hour residents replace burnt candles', 8, 0, 23, 1],
    ['candles.darkFrom', 'Candles', 'Dark from (hour)', 18, 0, 23, 1], ['candles.darkTo', 'Candles', 'Dark until (hour)', 6, 0, 23, 1],
    ['laundry.washAt', 'Laundry', 'Dirt at which clothes are washed', 50, 0, 100, 5], ['laundry.price', 'Laundry', 'Wash price (coins)', 2, 0, 50, 1], ['laundry.hour', 'Laundry', 'Hour of the wash', 7, 0, 23, 1],
    ['laundry.soapWashes', 'Laundry', 'Washes one soap serves', 4, 1, 50, 1], ['laundry.capacityPct', 'Laundry', 'Washes a day (% of the level)', 100, 10, 1000, 25], ['laundry.cleanPct', 'Laundry', 'Dirt removed (% of the level)', 100, 10, 200, 10],
    ['laundry.wearPct', 'Laundry', 'Durability lost per wash (% of the level)', 100, 0, 500, 10],
    ['clothes.life1', 'Clothes', 'Life of plain clothes (days)', 40, 1, 5000, 5], ['clothes.life2', 'Clothes', 'Life of trimmed clothes (days)', 120, 1, 5000, 10], ['clothes.life3', 'Clothes', 'Life of embroidered clothes (days)', 1000, 1, 10000, 50],
    ['clothes.resist2Pct', 'Clothes', 'Wash wear of trimmed clothes (%)', 50, 0, 200, 5], ['clothes.resist3Pct', 'Clothes', 'Wash wear of embroidered clothes (%)', 25, 0, 200, 5],
    ['clothes.shoesDays', 'Clothes', 'Life of shoes (days)', 60, 1, 5000, 5], ['clothes.dirtDay', 'Clothes', 'Dirt a day', 3, 0, 50, 1], ['clothes.dirtOutdoors', 'Clothes', 'Dirt a day, outdoor job', 5, 0, 50, 1],
    ['clothes.stainAt', 'Clothes', 'Stains show from dirt', 35, 0, 100, 5], ['clothes.dirtyAt', 'Clothes', 'Very dirty from', 70, 0, 100, 5],
    ['clothes.illDirtyPct', 'Clothes', 'Illness chance a day when very dirty (%)', 3, 0, 100, 1], ['clothes.illUnclothedPct', 'Clothes', 'Illness chance a day without fitting clothes (%)', 5, 0, 100, 1], ['clothes.illUnshodPct', 'Clothes', 'Illness chance a day without shoes (%)', 2, 0, 100, 1],
    ['economy.wage', 'Economy', 'Wage an hour of work (coins)', 2, 0, 50, 1], ['economy.mealPrice', 'Economy', 'Price of a plain meal (coins)', 4, 0, 50, 1],
    ['warehouse.startFunds', 'Warehouse', 'Start funds from the treasury', 60, 0, 5000, 10], ['warehouse.keep', 'Warehouse', 'Items of a kind the workplaces keep', 12, 0, 100, 1], ['warehouse.loads', 'Warehouse', 'Courier loads an hour at level 1', 6, 1, 200, 1],
    ['warehouse.markupPct', 'Warehouse', 'Warehouse markup (%)', 30, 0, 500, 5], ['warehouse.minShelfDays', 'Warehouse', 'Courier takes only goods that keep this many days', 100, 0, 1000, 10], ['workshop.purseStart', 'Warehouse', 'Starting purse of a workshop', 10, 0, 1000, 5],
    ['shop.start', 'Shop', 'Starting purse of a shop', 20, 0, 1000, 5], ['shop.stock', 'Shop', 'Items of each good the courier stocks', 3, 1, 50, 1], ['shop.retailPct', 'Shop', 'Shop markup on the warehouse price (%)', 25, 0, 500, 5],
    ['flowers.perHour', 'Florist and dyer', 'Flowers the florist picks an hour', 3, 1, 50, 1], ['flowers.radius', 'Florist and dyer', 'Florist reach (tiles)', 12, 1, 40, 1], ['powder.grindPerHour', 'Florist and dyer', 'Flowers the alchemist grinds an hour', 3, 1, 50, 1],
    ['bees.fillHours', 'Bees', 'Hours a hive takes to fill', 16, 1, 500, 2], ['bees.hivesPerLevel', 'Bees', 'Hives per building level', 2, 1, 20, 1], ['bees.minFlowers', 'Bees', 'Flowers needed around the apiary', 4, 0, 50, 1],
    ['build.costPct', 'Building', 'Block and furniture costs (%)', 100, 0, 1000, 25], ['upgrade.costPct', 'Building', 'Level upgrade costs (%)', 100, 0, 1000, 25],
    ['healing.treats', 'Healing', 'Patients the healer treats an hour', 6, 1, 100, 1], ['healing.doses', 'Healing', 'Doses the alchemist brews an hour', 3, 1, 100, 1], ['healing.medicineStock', 'Healing', 'Doses of each medicine the alchemist keeps', 6, 1, 100, 1],
    ['herding.perLevel', 'Herders and fisher', 'Animals per building level', 2, 1, 50, 1], ['herding.actions', 'Herders and fisher', 'Herder actions an hour', 6, 1, 100, 1], ['herding.breedCooldown', 'Herders and fisher', 'Hours between breedings', 10, 0, 500, 2],
    ['fishing.bites', 'Herders and fisher', 'Bites an hour', 0.9, 0.1, 10, 0.1], ['fishing.reach', 'Herders and fisher', 'Fisher reach (tiles)', 14, 1, 40, 1], ['fishing.minWater', 'Herders and fisher', 'Water tiles needed', 9, 0, 200, 1],
    ['bees.actions', 'Bees', 'Beekeeper actions an hour', 6, 1, 100, 1], ['bees.honeyPerHive', 'Bees', 'Honey per ready hive', 1, 1, 50, 1], ['bees.combPerHive', 'Bees', 'Honeycomb per ready hive', 3, 1, 50, 1],
    ['hygiene.toiletIllPct', 'Hygiene', 'Illness chance with a toilet at home (%)', 85, 0, 200, 5], ['hygiene.washIllPct', 'Hygiene', 'Illness chance with a shower or tub at home (%)', 90, 0, 200, 5], ['hygiene.washDirtPct', 'Hygiene', 'Dirt on the clothes with a shower or tub at home (%)', 60, 0, 200, 5],
    ['mood.relief', 'Sadness', 'Sadness that goes away every day', 0.5, 0, 10, 0.1], ['mood.toiletPerLevel', 'Sadness', 'Sadness a day without a toilet, per house level', 0.6, 0, 5, 0.1], ['mood.unclothed', 'Sadness', 'Sadness a day without fitting clothes', 1, 0, 10, 0.1], ['mood.unshod', 'Sadness', 'Sadness a day without shoes', 0.5, 0, 10, 0.1],
    ['mood.mealBelow', 'Sadness', 'Sadness per nutrition point a meal is below the house level (from level 3)', 2, 0, 10, 0.5], ['mood.repeat', 'Sadness', 'Sadness for the same dish again (from level 3)', 1, 0, 10, 0.5], ['mood.illPct', 'Sadness', 'Illness chance per sadness point (%)', 0.5, 0, 5, 0.1],
    ['poison.permille', 'Food poisoning', 'Chance per meal (per mille)', 5, 0, 1000, 1], ['poison.preservedPct', 'Food poisoning', 'Preserved food: share of the chance (%)', 10, 0, 500, 5], ['poison.damp', 'Food poisoning', 'Damp store: multiplier', 2, 0, 20, 1]];
  const PARAMS = LIST.map(([k, group, label, def, min, max, step]) => ({ k, group, label, def, min, max, step }));
  const BY = Object.fromEntries(PARAMS.map((p) => [p.k, p]));
  const GROUPS = [...new Set(PARAMS.map((p) => p.group))];
  const clamp = (p, v) => Math.max(p.min, Math.min(p.max, v));
  const get = (st, k) => (st && st.tuning && st.tuning[k] != null ? st.tuning[k] : BY[k].def);
  function set(st, k, v) { const p = BY[k]; if (!p || !st) return null; v = clamp(p, Math.round(+v * 1000) / 1000); st.tuning = st.tuning || {}; if (v === p.def) delete st.tuning[k]; else st.tuning[k] = v; return v; }
  const step = (st, k, dir) => set(st, k, get(st, k) + dir * BY[k].step);
  function reset(st, group) { if (!st || !st.tuning) return 0; let n = 0; for (const p of PARAMS) if ((group == null || p.group === group) && st.tuning[p.k] != null) { delete st.tuning[p.k]; n++; } return n; }
  const changed = (st, group) => PARAMS.filter((p) => (group == null || p.group === group) && st && st.tuning && st.tuning[p.k] != null).length;
  const inGroup = (group) => PARAMS.filter((p) => p.group === group);
  const api = { PARAMS, GROUPS, BY, get, set, step, reset, changed, inGroup };
  if (typeof module !== 'undefined') module.exports = api; else root.Tuning = api;
})(typeof window !== 'undefined' ? window : globalThis);
