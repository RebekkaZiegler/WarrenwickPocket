// DYEING AND FINE CLOTHES (pure data + the florist's work) - Rebekka 2026-12-06: higher weavers make coloured and more detailed clothes. Warrenwick's weaver has no colours (docs/WEAVER.md: only wool + linen,
// "dyeing" is listed as not done), so everything here is my design with placeholder numbers:
//  - the FLORIST (new block, outdoors) picks the wild flowers growing within 12 tiles (World.flowersAt) into a store, 3 an hour: poppy, dandelion, cornflower, daisy, orchid, hibiscus, heliconia, bromeliad.
//  - the DYER (new block) dyes wool: 3 wool + 1 pigment = 3 dyed wool of one colour. Pigments: eight FLOWERS (plants) and four MINERALS from the mine (coal, iron ore, gold ore, diamond) = 12 colours.
//  - the WEAVER is leveled: level 1 plain clothes; level 2 clothes with a small TRIM (tier 2) and clothes of dyed wool; level 3 embroidered clothes (tier 3), also of dyed wool. Linen stays undyed.
//  - a garment is a good: <fibre>_clothes (tier 1), <fibre>_clothes_t2 / _t3, wool_clothes_<colour>_t2 / _t3. The wearer keeps the good's name (c.garment) and is drawn with it (look()): the shirt takes the
//    colour, every resident has his own small detail (trim style, accent colour, embroidery) by his id, so no two look quite alike.
(function (root) {
  // colour id -> [name, hex, pigment good]
  const COLOURS = {
    red: ['Red', '#c8453a', 'flower_poppy'], yellow: ['Yellow', '#e6c23a', 'flower_dandelion'], blue: ['Blue', '#4a78c8', 'flower_cornflower'], white: ['White', '#f2eee4', 'flower_daisy'],
    purple: ['Purple', '#8a58b8', 'flower_orchid'], pink: ['Pink', '#e88aa8', 'flower_hibiscus'], orange: ['Orange', '#e8852a', 'flower_heliconia'], green: ['Green', '#5aa84a', 'flower_bromeliad'],
    black: ['Black', '#34323a', 'coal'], brown: ['Brown', '#8a5a36', 'ore'], gold: ['Gold', '#d8a82a', 'goldore'], teal: ['Teal', '#2aa8a8', 'diamond'] };
  const FLOWERS = ['poppy', 'dandelion', 'cornflower', 'daisy', 'orchid', 'hibiscus', 'heliconia', 'bromeliad'];
  const FIBRES = ['wool', 'linen'], TIERS = [1, 2, 3], TIER_NAMES = { 1: '', 2: 'trimmed ', 3: 'embroidered ' };
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const FLOWER_RADIUS = 12, FLOWERS_PER_HOUR = 3, FLOWER_KEEP = 12;
  const dyed = (c) => 'dyed_wool_' + c;
  const powderOf = (f) => 'powder_' + f, FLOWER_SHELF_DAYS = 6, POWDER_SHELF_DAYS = 360, POWDER_KEEP = 10, GRIND_PER_HOUR = 3;
  const pigmentOf = (c) => { const p = COLOURS[c][2]; return p.indexOf('flower_') === 0 ? powderOf(p.slice(7)) : p; }; // (a plant dye is used as POWDER, a mineral as it is)
  const garmentId = (fibre, colour, tier) => fibre + '_clothes' + (colour ? '_' + colour : '') + (tier > 1 ? '_t' + tier : '');
  // every garment good: [{ id, fibre, colour, tier }]
  const GARMENTS = [];
  for (const f of FIBRES) for (const t of TIERS) GARMENTS.push({ id: garmentId(f, null, t), fibre: f, colour: null, tier: t });
  for (const c of Object.keys(COLOURS)) for (const t of [2, 3]) GARMENTS.push({ id: garmentId('wool', c, t), fibre: 'wool', colour: c, tier: t });
  const BY_ID = Object.fromEntries(GARMENTS.map((g) => [g.id, g]));
  const parse = (id) => BY_ID[id] || null;
  const garments = (fibre) => GARMENTS.filter((g) => g.fibre === fibre);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const garmentName = (g) => cap((g.colour ? COLOURS[g.colour][0].toLowerCase() + ' ' : '') + g.fibre + ' clothes' + (g.tier > 1 ? ' (' + TIER_NAMES[g.tier].trim() + ')' : ''));
  // recipes for the weaver (level 2: trim and dyed wool; level 3: embroidery) and the dyer
  const weaverRecipes = () => GARMENTS.filter((g) => g.tier > 1).map((g) => ({ id: g.id, from: g.colour ? { [dyed(g.colour)]: 3 } : g.fibre === 'wool' ? { wool: 3 } : { flax: 3 }, to: { [g.id]: 1 }, level: g.tier, cap: 4 }));
  const dyerRecipes = () => Object.entries(COLOURS).map(([c, v]) => ({ id: dyed(c), from: { wool: 3, [pigmentOf(c)]: 1 }, to: { [dyed(c)]: 3 }, cap: 12 }));
  // the grinding of flowers into powder: done by the dyer and the alchemist only when they have nothing more urgent (idle: true)
  const grindRecipes = () => FLOWERS.map((f) => ({ id: powderOf(f), from: { ['flower_' + f]: 1 }, to: { [powderOf(f)]: 1 }, cap: POWDER_KEEP, idle: true }));
  // names and where-from texts for goods.js
  function names() {
    const N = {}, S = {};
    for (const f of FLOWERS) { N['flower_' + f] = cap(f); S['flower_' + f] = 'A florist picks it where it grows wild. It WILTHERS after ' + FLOWER_SHELF_DAYS + ' days: the dyer and the alchemist grind it into powder when they have nothing more urgent to do.'.replace('WILTHERS', 'wilts'); N[powderOf(f)] = cap(f) + ' powder'; S[powderOf(f)] = 'Ground ' + f + ' flowers (the dyer or the alchemist, when idle): keeps ' + POWDER_SHELF_DAYS + ' days. The pigment the dyer dyes wool with.'; }
    for (const [c, v] of Object.entries(COLOURS)) { N[dyed(c)] = 'Dyed wool (' + v[0].toLowerCase() + ')'; S[dyed(c)] = 'The dyer dyes 3 wool with 1 ' + ({ coal: 'coal', ore: 'iron ore', goldore: 'gold ore', diamond: 'diamond' }[v[2]] || v[2].replace('flower_', '') + ' powder') + ': 3 ' + v[0].toLowerCase() + ' wool. A level 2 weaver makes coloured clothes of it.'; }
    for (const g of GARMENTS) if (g.tier > 1) { N[g.id] = garmentName(g); S[g.id] = 'A weaver of level ' + g.tier + (g.tier === 2 ? ' sews it with a small trim' : ' embroiders it') + ' from ' + (g.colour ? '3 ' + COLOURS[g.colour][0].toLowerCase() + ' wool' : g.fibre === 'wool' ? '3 wool' : '3 flax') + '. Residents change into it when their clothes are worn out or do not fit the weather.'; }
    return { N, S };
  }
  // a resident's own small detail (by his id): trim style 0-2, an accent colour, embroidery pattern 0-2
  const ACCENTS = ['#e8c23a', '#c8453a', '#4a78c8', '#f2eee4', '#5aa84a'];
  function detail(c) { const n = Math.abs(Math.floor(c.id != null ? c.id : (c.name ? c.name.length * 7 : 0))); return { style: n % 3, accent: ACCENTS[(n >> 1) % ACCENTS.length], pattern: (n >> 2) % 3 }; }
  // what the picture needs for a resident: the fibre, the shirt colour, the tier and his detail
  function look(c) {
    const g = parse(c.garment), fibre = c.clothes === 'wool' || c.clothes === 'linen' ? c.clothes : '';
    return { cloth: fibre, shoes: !!c.shoes, hex: g && g.colour ? COLOURS[g.colour][1] : '', tier: g ? g.tier : 1, detail: g && g.tier > 1 ? detail(c) : null };
  }
  // the florist's hour: pick up to FLOWERS_PER_HOUR flowers of the kinds that grow around the block (a kind he already holds FLOWER_KEEP of is left)
  function florist(st, rooms, tile) {
    const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World, K = typeof module !== 'undefined' ? require('./stock.js') : root.Stock, C = typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens;
    const cell = st.floors[0].cells[tile]; if (!cell || cell.kind !== 'florist') return 0;
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w), found = {}, R = tn(st, 'flowers.radius');
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      const i = y * st.w + x, b = st.floors[0].cells[i]; if (b && b.t) continue;
      for (const f of Wd.flowersAt(st, i)) found[f] = (found[f] || 0) + 1;
    }
    const ok = (k) => C.chestKind(st, rooms, k).kind === 'public', held = (g) => K.chests(st, rooms).reduce((n, k) => n + (ok(k) ? (K.contents(st, k)[g] || 0) : 0), 0);
    const kinds = Object.keys(found).filter((f) => held('flower_' + f) < FLOWER_KEEP).sort(); if (!kinds.length) return 0;
    let n = 0; const start = Math.floor(st.time || 0);
    for (let k = 0; k < tn(st, 'flowers.perHour'); k++) { const f = kinds[(start + k) % kinds.length]; n += K.deposit(st, rooms, tile, 'flower_' + f, 1, ok).n; }
    st.florists = st.florists || {}; st.florists[tile] = (st.florists[tile] || 0) + n; return n;
  }
  // the card of a block lists every recipe with buttons; the 24 coloured garments would drown it, so they are summed up in one line (they stay available as ORDERS and in the worker's automatic work)
  function cardSplit(recs) { const coloured = (q) => { const g = parse(Object.keys(q.to)[0]); return !!(g && g.colour); }; return { shown: recs.filter((q) => !coloured(q)), coloured: recs.filter(coloured) }; }
  // grinding by the way (the alchemist): up to GRIND_PER_HOUR flowers from the stores into powder, the kinds he holds fewest powder of first; returns how many
  function grind(st, rooms, tile, max) {
    const K = typeof module !== 'undefined' ? require('./stock.js') : root.Stock, C = typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens, ok = (k) => C.chestKind(st, rooms, k).kind === 'public';
    const held = (g) => K.chests(st, rooms).reduce((n, k) => n + (ok(k) ? (K.contents(st, k)[g] || 0) : 0), 0); let n = 0;
    while (n < (max == null ? tn(st, 'powder.grindPerHour') : max)) {
      const f = FLOWERS.filter((x) => held('flower_' + x) > 0 && held(powderOf(x)) < POWDER_KEEP).sort((a, b) => held(powderOf(a)) - held(powderOf(b)))[0]; if (!f) break;
      const chest = K.nearest(st, rooms, tile, (k) => ok(k) && (K.contents(st, k)['flower_' + f] || 0) > 0); if (chest == null) break;
      if (K.deposit(st, rooms, tile, powderOf(f), 1, ok).n < 1) break; K.remove(st, chest, 'flower_' + f, 1); n++;
    }
    return n;
  }
  const api = { powderOf, pigmentOf, grindRecipes, grind, FLOWER_SHELF_DAYS, POWDER_SHELF_DAYS, POWDER_KEEP, GRIND_PER_HOUR, cardSplit, COLOURS, FLOWERS, FIBRES, TIERS, FLOWER_RADIUS, FLOWERS_PER_HOUR, FLOWER_KEEP, dyed, garmentId, GARMENTS, parse, garments, garmentName, weaverRecipes, dyerRecipes, names, detail, look, florist };
  if (typeof module !== 'undefined') module.exports = api; else root.Dyeing = api;
})(typeof window !== 'undefined' ? window : globalThis);
