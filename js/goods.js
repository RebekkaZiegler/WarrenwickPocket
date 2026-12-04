// GOODS (pure logic): what the player collects, crafts and hands to the builder.
//   st.me = { inv: {good: n} }  is the player's BAG; st.creative (true: goods the builder lacks are simply added, nothing is taken from the bag).
//   The builder builds only with materials he carries (st.strict, see builder.js). What an open order lacks is shown as a number per good
//   (needs); "Add" (give) hands it over: in creative mode out of nothing, otherwise out of the bag.
//   Collecting: click a tree (logs), mountain (stone), mountain peak (iron ore), sand (sand), soil (clay) or grass (flax).
//   Crafting: the work blocks sawmill (log -> planks), glassblower (sand -> glass), smeltery (ore -> iron), weaver (flax -> cloth).
//   "wood" is PLANKS, "log" is what the trees give. Amounts are placeholders (the sawmill's 1 log = 4 planks is the MineColonies / vanilla rule).
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const K = typeof module !== 'undefined' ? require('./stock.js') : root.Stock;
  const C = typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens;
  const B = typeof module !== 'undefined' ? require('./builder.js') : root.Builder;

  const NAMES = { log: 'Logs', wood: 'Planks', stone: 'Stone', sand: 'Sand', glass: 'Glass', ore: 'Iron ore', iron: 'Iron', flax: 'Flax', cloth: 'Cloth', clay: 'Clay', wax: 'Wax', grain: 'Grain', meals: 'Meals' };
  // where a good comes from (shown on the cards)
  const SOURCE = { log: 'Fell trees: select a tree and press Fell.', wood: 'Craft planks from logs at a Sawmill.', stone: 'Mine mountains: select a mountain tile.', sand: 'Dig sand: select a sand tile.', glass: 'Craft glass from sand at a Glassblower.', ore: 'Mine a mountain peak.', iron: 'Smelt iron ore at a Smeltery.', flax: 'Cut grass: select a grass tile.', cloth: 'Weave flax into cloth at a Weaver.', clay: 'Dig soil: select a soil tile.', wax: 'Not to be had yet (it comes with the beekeeper).', grain: 'Nothing in the bag yet makes grain: the farm grows it into its chest.', meals: 'Nothing in the bag yet makes meals: the kitchen cooks them from grain.' };
  const name = (g) => NAMES[g] || g;
  const list = (o) => Object.entries(o).map(([g, n]) => n + ' ' + (g === 'log' && n === 1 ? 'log' : name(g).toLowerCase())).join(', ');

  const me = (st) => { if (!st.me) st.me = { inv: {} }; if (!st.me.inv) st.me.inv = {}; return st.me; };
  const have = (st, g) => me(st).inv[g] || 0;
  function add(st, g, n) { const inv = me(st).inv; inv[g] = (inv[g] || 0) + n; return n; }
  function take(st, g, n) { const inv = me(st).inv, got = Math.min(n, inv[g] || 0); if (got) { inv[g] -= got; if (!inv[g]) delete inv[g]; } return got; }

  // ------------------------------------------------------------------ collecting
  const DIGS = { [Wd.ROCK]: { good: 'stone', n: 2, digs: 3 }, [Wd.PEAK]: { good: 'ore', n: 1, digs: 3 } }; // a mountain tile runs out
  const FREE = { [Wd.SAND]: { good: 'sand', n: 2 }, [Wd.DIRT]: { good: 'clay', n: 1 }, [Wd.GRASS]: { good: 'flax', n: 1 } };       // these come back
  // what a tile gives now: { good, n, verb } | { why } | null (nothing to collect there)
  function harvestInfo(st, i) {
    if (st.floors[0].cells[i] || st.floors[0].plan[i]) return null;
    const t = Wd.treeAt(st, i);
    if (t) return { good: 'log', n: Wd.WOOD[t], verb: 'Fell' };
    const g = st.land.ground[i], d = DIGS[g];
    if (d) { const used = (st.mined && st.mined[i]) || 0; return used >= d.digs ? { why: 'This place is mined out.' } : { good: d.good, n: d.n, verb: 'Mine' }; }
    const f = FREE[g];
    return f ? { good: f.good, n: f.n, verb: g === Wd.GRASS ? 'Cut' : 'Dig' } : null;
  }
  // do it: the goods go into the bag. Returns { good, n } or { why }
  function harvest(st, i) {
    const h = harvestInfo(st, i);
    if (!h) return { why: 'Nothing to collect here.' };
    if (h.why) return h;
    if (h.good === 'log') { const before = have(st, 'log'); B.fell(st, i); return { good: 'log', n: have(st, 'log') - before }; } // (the tree is gone, the logs are in the bag)
    if (DIGS[st.land.ground[i]]) { st.mined = st.mined || {}; st.mined[i] = (st.mined[i] || 0) + 1; }
    add(st, h.good, h.n);
    return { good: h.good, n: h.n };
  }

  // ------------------------------------------------------------------ crafting at the work blocks
  const STATIONS = {
    sawmill: { name: 'Sawmill', recipes: [{ id: 'planks', from: { log: 1 }, to: { wood: 4 } }] },
    glassblower: { name: 'Glassblower', recipes: [{ id: 'glass', from: { sand: 1 }, to: { glass: 1 } }] },
    smeltery: { name: 'Smeltery', recipes: [{ id: 'iron', from: { ore: 1 }, to: { iron: 1 } }] },
    weaver: { name: 'Weaver', recipes: [{ id: 'cloth', from: { flax: 3 }, to: { cloth: 1 } }] },
  };
  // how many times could this recipe be done with the bag?
  function canCraft(st, station, id) {
    const r = ((STATIONS[station] || {}).recipes || []).find((q) => q.id === id);
    return r ? Math.min(...Object.entries(r.from).map(([g, n]) => Math.floor(have(st, g) / n))) : 0;
  }
  // craft "times" times (or as often as possible when times is 'all'); returns how many times it was done
  function craft(st, station, id, times) {
    const r = ((STATIONS[station] || {}).recipes || []).find((q) => q.id === id);
    if (!r) return 0;
    const n = Math.min(times === 'all' ? Infinity : times, canCraft(st, station, id));
    if (n <= 0) return 0;
    for (const [g, k] of Object.entries(r.from)) take(st, g, k * n);
    for (const [g, k] of Object.entries(r.to)) add(st, g, k * n);
    return n;
  }

  // ------------------------------------------------------------------ what the builder lacks, and handing it over
  const needs = (st) => st.strict ? B.lacking(st) : {};
  // hand over what the open orders lack of this good. Creative: out of nothing. Otherwise out of the bag (as much as there is).
  function give(st, g) {
    const short = needs(st)[g] || 0;
    if (!short) return 0;
    const n = st.creative ? short : Math.min(short, have(st, g));
    if (!n) return 0;
    if (!st.creative) take(st, g, n);
    const inv = st.builder.inv || (st.builder.inv = {});
    inv[g] = (inv[g] || 0) + n;
    return n;
  }

  // ------------------------------------------------------------------ what the chests lack (the same numbers, the same Add)
  // the Town Hall's chest wants WANT_MEALS meals (for people in need); the chest a kitchen stores into wants WANT_GRAIN grain.
  const WANT_MEALS = 8, WANT_GRAIN = 8;
  function stockNeeds(st, rooms) { // [{ chest, good, n }]
    const out = [], fl = st.floors[0], seen = new Set();
    for (const k of K.chests(st, rooms)) if (C.chestKind(st, rooms, k).kind === 'hall') { const n = Math.min(WANT_MEALS - (K.contents(st, k).meals || 0), K.CAP - K.total(st, k)); if (n > 0) out.push({ chest: k, good: 'meals', n }); }
    for (const key of Object.keys(fl.cells)) {
      const i = +key, c = fl.cells[i]; if (!c || c.kind !== 'kitchen' || !fl.plan[i]) continue;
      const k = K.nearest(st, rooms, i, () => true); if (k == null || seen.has(k)) continue; seen.add(k);
      const n = Math.min(WANT_GRAIN - (K.contents(st, k).grain || 0), K.CAP - K.total(st, k)); if (n > 0) out.push({ chest: k, good: 'grain', n });
    }
    return out;
  }
  // put what such a chest lacks into it: creative out of nothing, otherwise out of the bag. Returns how many went in.
  function giveChest(st, rooms, chest, good) {
    const w = stockNeeds(st, rooms).find((q) => q.chest === chest && q.good === good);
    if (!w) return 0;
    const n = st.creative ? w.n : Math.min(w.n, have(st, good));
    if (!n) return 0;
    const put = K.put(st, chest, good, n);
    if (!st.creative) take(st, good, put);
    return put;
  }

  const api = { stockNeeds, giveChest, WANT_MEALS, WANT_GRAIN, NAMES, SOURCE, name, list, me, have, add, take, harvestInfo, harvest, STATIONS, canCraft, craft, needs, give };
  if (typeof module !== 'undefined') module.exports = api; else root.Goods = api;
})(typeof window !== 'undefined' ? window : globalThis);
