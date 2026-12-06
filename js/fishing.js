// THE FISHERMAN (pure logic) - Warrenwick's ColonySim scripts/fishing.gd (docs/FISHERMAN.md, MineColonies EntityAIWorkFisherman): he needs a FISHING ROD in a store (it wears), fishes at water, and every catch is a fish
// (cod 60, salmon 25, pufferfish 13, tropical fish 2 of the fish share) or junk (nothing here; 85 : 10). Warrenwick: a 5 x 5 pond within 50 blocks, one bite after about an hour of game time. Pocket: the water (a
// pond, lake, river or the sea) within 14 tiles of the block, at least 9 water tiles; 0.9 bites an hour (the original's wait, 1060-1300 ticks x 0.6, is about 1.1 game hours: a placeholder); all fish are ONE good
// 'fish' (Rebekka: meat and fish are general in recipes); the card counts the kinds. The cook turns spare fish into meals like meat; the chef's fish dinner and sushi roll use it.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const REACH = 14, MIN_WATER = 9, BITES_PER_HOUR = 0.9, FISH_WEIGHT = 85, JUNK_WEIGHT = 10, MAX_BITES_PER_HOUR = 3;
  const KINDS = [['cod', 60], ['salmon', 25], ['pufferfish', 13], ['tropical fish', 2]];
  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const kindAt = (st, tile) => { const c = st.floors[0].cells[tile]; return !!c && c.t === 'item' && c.kind === 'fisherman'; };
  const rnd = (st) => { st.fishSeed = (Math.imul(st.fishSeed || 777, 1103515245) + 12345) >>> 0; return (st.fishSeed >>> 8) / 16777216; };
  function waterNear(st, tile) {
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w); let n = 0;
    if (!st.land || !st.land.ground) return 0;
    for (let dy = -tn(st, 'fishing.reach'); dy <= tn(st, 'fishing.reach'); dy++) for (let dx = -tn(st, 'fishing.reach'); dx <= tn(st, 'fishing.reach'); dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue; if (Wd().isWater(st.land.ground[y * st.w + x])) n++; }
    return n;
  }
  const data = (st, tile) => { st.fishers = st.fishers || {}; return st.fishers[tile] || (st.fishers[tile] = { acc: 0, catches: 0, junk: 0, by: {} }); };
  const pickKind = (st) => { let r = rnd(st) * KINDS.reduce((n, k) => n + k[1], 0); for (const [name, w] of KINDS) { r -= w; if (r < 0) return name; } return 'cod'; };
  // what holds him up now: 'rod' (a fishing rod in a store), 'water', or null
  function missing(st, rooms, tile) { if (waterNear(st, tile) < tn(st, 'fishing.minWater')) return 'water'; return G().bestTool(st, rooms, 'rod', tile) ? null : 'rod'; }
  // one hour of work: bites come 0.9 an hour; each is a fish (85) or junk (10); every cast wears the rod
  function work(st, rooms, tile) {
    if (!kindAt(st, tile) || missing(st, rooms, tile)) return 0;
    const d = data(st, tile), ok = store(st, rooms); d.acc = Math.min(d.acc + tn(st, 'fishing.bites'), Math.max(MAX_BITES_PER_HOUR, tn(st, 'fishing.bites'))); let n = 0;
    while (d.acc >= 1) {
      const rod = G().bestTool(st, rooms, 'rod', tile); if (!rod) break;
      if (rnd(st) * (FISH_WEIGHT + JUNK_WEIGHT) >= FISH_WEIGHT) { d.acc -= 1; d.junk++; G().wear(st, rod); continue; }
      if (K().deposit(st, rooms, tile, 'fish', 1, ok).n < 1) break; // (no room: the fish waits in the water)
      d.acc -= 1; d.catches++; const kind = pickKind(st); d.by[kind] = (d.by[kind] || 0) + 1; G().wear(st, rod); n++;
    }
    return n;
  }
  function info(st, rooms, tile) {
    const d = data(st, tile), out = [], m = missing(st, rooms, tile), w = waterNear(st, tile);
    out.push('Fishes at the water within ' + REACH + ' tiles (' + w + ' water tiles near; at least ' + MIN_WATER + ' are needed): about ' + BITES_PER_HOUR + ' bites an hour, mostly fish, sometimes junk. Needs a fishing rod in a store (it wears). All fish are one good: fish.');
    if (m === 'water') out.push('There is not enough water near: build the fisherman by a pond, lake, river or the sea.'); if (m === 'rod') out.push('Waits for a fishing rod in a store (the toolsmith makes it).');
    out.push('So far: ' + d.catches + ' fish' + (d.catches ? ' (' + Object.entries(d.by).map(([k, n]) => n + ' ' + k).join(', ') + ')' : '') + ', ' + d.junk + ' junk.');
    return out;
  }
  const api = { REACH, MIN_WATER, BITES_PER_HOUR, KINDS, kindAt, waterNear, missing, work, info, data };
  if (typeof module !== 'undefined') module.exports = api; else root.Fishing = api;
})(typeof window !== 'undefined' ? window : globalThis);
