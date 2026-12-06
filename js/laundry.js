// THE LAUNDRY (pure logic) - Rebekka 2026-12-06: clothes get dirty over time (brown stains) and are washed in a laundry FOR MONEY. Prison Architect (fan wiki / forums, read 2026-12-06): dirty uniforms are
// collected in baskets, washed in a laundry machine, ironed, and brought back clean; a prisoner needs two sets; dirty clothes raise a need. Pocket keeps the idea (dirt -> wash -> clean) but not the baskets,
// ironing and walking (the wash happens at once, like the healer's cure). Everything is PLACEHOLDER numbers; Warrenwick has no laundry.
//  - DIRT: every morning (06:00, clothing.js) the worn garment gets dirtier: +3 a day, +5 for a resident with an outdoor job (0..100). From 35 the picture shows brown stains (from 70 many), from 70 he falls
//    ill a little more easily (+3 % a day, healing.js via Clothing.illness).
//  - THE LAUNDRY block (leveled, 5 levels: wash tub, double tub, washing machine, big, industrial) with a launderer on the job: at 07:00 every resident whose garment is dirty (>= 50) and who has the
//    price (2 coins, to the colony) has it washed, the dirtiest first, up to the level's capacity a day. A wash removes a share of the dirt (tub 50 %, industrial 90 %; with SOAP 80-100 %) and COSTS
//    DURABILITY, always: a share of the garment's whole life (tub 25 %, industrial 5 %; with soap 15-2.5 %), times the garment's own RESISTANCE (plain x1, trimmed x0.5, embroidered x0.25).
//  - SOAP (a good, made by the dyer: 1 meat + 1 coal = 2 soap): one soap serves 4 washes of the laundry when the stores hold some; without soap it washes with the weaker, rougher numbers.
//  - LIFE of a garment: plain 40 days, trimmed 120, embroidered 1000 (clothing.js): a fine garment in a good laundry lasts for years.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const Wh = () => (typeof module !== 'undefined' ? require('./warehouse.js') : root.Warehouse);
  const Dy = () => (typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const WASH_HOUR = 7, WASH_AT = 50, PRICE = 2, SOAP_WASHES = 4; // (the defaults)
  const LEVEL_NAMES = ['Wash tub', 'Double tub', 'Washing machine', 'Big washing machine', 'Industrial washing machine'];
  const CAPACITY = [4, 8, 14, 20, 30];
  const CLEAN = [0.5, 0.6, 0.7, 0.8, 0.9], CLEAN_SOAP = [0.8, 0.88, 0.94, 0.97, 1];
  const WEAR = [0.25, 0.18, 0.12, 0.08, 0.05], WEAR_SOAP = [0.15, 0.1, 0.07, 0.04, 0.025];
  const LIFE = { 1: 40, 2: 120, 3: 1000 }, RESIST = { 1: 1, 2: 0.5, 3: 0.25 };
  const tierOf = (c) => { const g = Dy().parse(c.garment); return g ? g.tier : 1; };
  const lifeOf = (tier, st) => tn(st, 'clothes.life' + (LIFE[tier] ? tier : 1));
  const resistOf = (tier, st) => (tier > 1 ? tn(st, 'clothes.resist' + tier + 'Pct') / 100 : 1);
  const isLaundry = (st, tile) => { const c = st.floors[0].cells[tile]; return !!c && c.t === 'item' && c.kind === 'laundry'; };
  const laundries = (st) => Object.keys(st.floors[0].cells).map(Number).filter((t) => isLaundry(st, t));
  const staffed = (st, tile) => (st.citizens || []).some((c) => c.job === tile && !c.child);
  const lvOf = (st, tile) => Math.min(5, G().levelOf(st, tile)) - 1;
  const stateOf = (st, tile) => { st.laundries = st.laundries || {}; return (st.laundries[tile] = st.laundries[tile] || { used: 0, soapLeft: 0, washed: 0, income: 0 }); };
  // soap for the next wash: a soap in a store serves SOAP_WASHES washes
  function soapFor(st, rooms, tile) {
    const s = stateOf(st, tile); if (s.soapLeft > 0) { s.soapLeft--; return true; }
    const Kk = K(), ok = (k) => C().chestKind(st, rooms, k).kind === 'public', chest = Kk.nearest(st, rooms, tile, (k) => ok(k) && (Kk.contents(st, k).soap || 0) > 0);
    if (chest == null) return false; Kk.remove(st, chest, 'soap', 1); s.soapLeft = tn(st, 'laundry.soapWashes') - 1; return true;
  }
  // wash one resident's garment: dirt down, life down (always), he pays
  function wash(st, rooms, tile, c) {
    const lv = lvOf(st, tile), soap = soapFor(st, rooms, tile), tier = tierOf(c), s = stateOf(st, tile);
    c.dirt = Math.max(0, (c.dirt || 0) * (1 - Math.min(1, (soap ? CLEAN_SOAP : CLEAN)[lv] * tn(st, 'laundry.cleanPct') / 100)));
    c.clothesDays = Math.max(0, (c.clothesDays || 0) - lifeOf(tier, st) * (soap ? WEAR_SOAP : WEAR)[lv] * tn(st, 'laundry.wearPct') / 100 * resistOf(tier, st));
    /* the wash is paid into the laundry's own purse, which buys the soap */ c.money -= tn(st, 'laundry.price'); { const pu = Wh().purseOf(st, tile); pu.money += tn(st, 'laundry.price'); pu.earned += tn(st, 'laundry.price'); } st.colony.washes = (st.colony.washes || 0) + 1; s.washed++; s.income += tn(st, 'laundry.price'); s.used++;
    return { soap, tier };
  }
  // 07:00: the dirty garments of the residents are washed, the dirtiest first, at the nearest staffed laundry that still has room today
  function daily(st, rooms, h) {
    if (h !== tn(st, 'laundry.hour')) return 0;
    const ls = laundries(st).filter((t) => staffed(st, t)); for (const t of laundries(st)) stateOf(st, t).used = 0; if (!ls.length) return 0;
    const dirty = (st.citizens || []).filter((c) => !c.guest && !c.child && c.clothes && (c.dirt || 0) >= tn(st, 'laundry.washAt') && (c.money || 0) >= tn(st, 'laundry.price')).sort((a, b) => b.dirt - a.dirt); let n = 0;
    for (const c of dirty) {
      const near = ls.filter((t) => stateOf(st, t).used < Math.max(1, Math.round(CAPACITY[lvOf(st, t)] * tn(st, 'laundry.capacityPct') / 100))).sort((a, b) => Math.hypot(c.x - (a % st.w), c.y - Math.floor(a / st.w)) - Math.hypot(c.x - (b % st.w), c.y - Math.floor(b / st.w)))[0];
      if (near == null) break; wash(st, rooms, near, c); n++;
    }
    return n;
  }
  // what the resident's card says about the next wash: where, what it costs, what it does to the garment (null without worn clothes)
  function quote(st, rooms, c) {
    if (!c || c.guest || c.child || !c.clothes) return [];
    const dirt = Math.round(c.dirt || 0), at = tn(st, 'laundry.washAt'), ls = laundries(st); if (!ls.length) return ['Dirt ' + dirt + ' of 100. There is no laundry in town: nobody can wash his clothes.'];
    const open = ls.filter((t) => staffed(st, t)); if (!open.length) return ['Dirt ' + dirt + ' of 100. The laundry has no launderer on the job.'];
    const near = open.sort((a, b) => Math.hypot(c.x - (a % st.w), c.y - Math.floor(a / st.w)) - Math.hypot(c.x - (b % st.w), c.y - Math.floor(b / st.w)))[0], lv = lvOf(st, near), price = tn(st, 'laundry.price');
    const soap = (stateOf(st, near).soapLeft || 0) > 0 || K().chests(st, rooms).some((k) => C().chestKind(st, rooms, k).kind === 'public' && (K().contents(st, k).soap || 0) > 0), tier = tierOf(c);
    const loss = Math.round(lifeOf(tier, st) * (soap ? WEAR_SOAP : WEAR)[lv] * tn(st, 'laundry.wearPct') / 100 * resistOf(tier, st));
    return ['Dirt ' + dirt + ' of 100: ' + (dirt >= at ? 'goes to the ' + LEVEL_NAMES[lv].toLowerCase() + ' at ' + tn(st, 'laundry.hour') + ':00' + ((c.money || 0) >= price ? '' : ' - but he cannot pay yet') : 'washed from ' + at) + ' for ' + price + ' coins' + (soap ? ' (with soap)' : ' (no soap in stock)') + '; the wash costs about ' + loss + ' of the ' + Math.round(c.clothesDays || 0) + ' days it has left.'];
  }
  function info(st, rooms, tile) {
    const lv = lvOf(st, tile), s = stateOf(st, tile), out = [];
    out.push(LEVEL_NAMES[lv] + ': washes ' + Math.max(1, Math.round(CAPACITY[lv] * tn(st, 'laundry.capacityPct') / 100)) + ' garments a day for ' + tn(st, 'laundry.price') + ' coins each (' + tn(st, 'laundry.hour') + ':00, garments with dirt of ' + tn(st, 'laundry.washAt') + ' or more). Removes ' + Math.round(CLEAN[lv] * 100) + ' % of the dirt, with soap ' + Math.round(CLEAN_SOAP[lv] * 100) + ' %.');
    out.push('Every wash costs durability, always: ' + Math.round(WEAR[lv] * 100) + ' % of a plain garment\'s life, with soap ' + Math.round(WEAR_SOAP[lv] * 100) + ' % (trimmed clothes take half of that, embroidered a quarter). Soap comes from the dyer (1 meat + 1 coal = 2 soap).');
    out.push(staffed(st, tile) ? 'Washed so far: ' + s.washed + ' garments, ' + s.income + ' coins.' : 'No launderer on the job: nothing is washed.');
    return out;
  }
  const api = { WASH_HOUR, WASH_AT, PRICE, SOAP_WASHES, LEVEL_NAMES, CAPACITY, CLEAN, CLEAN_SOAP, WEAR, WEAR_SOAP, LIFE, RESIST, tierOf, lifeOf, resistOf, quote, isLaundry, laundries, staffed, stateOf, wash, daily, info };
  if (typeof module !== 'undefined') module.exports = api; else root.Laundry = api;
})(typeof window !== 'undefined' ? window : globalThis);
