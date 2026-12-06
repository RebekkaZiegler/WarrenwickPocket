// THE PLANTATION (pure logic) - Warrenwick's scripts/planting.gd (docs/PLANTATION.md): the planter grows what farmers cannot (sugar cane, bamboo, cactus, kelp). One FIELD per building level,
// each planted with ONE plant; only plants that occur naturally here: sugar cane and bamboo (rainforest), cactus (desert), kelp (any biome with water - a pond, lake or the sea - within
// 14 tiles, except the frozen snow biome). Every planted field gives 3 plants per working hour (+15 % per building level above 1), at most 48 of a kind in the stores. Crafting: sugar cane ->
// sugar (1 : 1, up to 32 sugar), then paper (3 cane -> 3 paper, up to 16). The first time the planter looks he fills the empty fields himself; after that the player's choice counts.
// Where nothing fits (temperate land without water, the snow) the block says so: sugar then has to come by trade (Pocket has no trade yet). The speeds are the original's placeholders.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const PLANTS = ['sugarcane', 'sugarbeet', 'bamboo', 'cactus', 'kelp'], PLANT_NAMES = { sugarcane: 'Sugar cane', sugarbeet: 'Sugar beet', bamboo: 'Bamboo', cactus: 'Cactus', kelp: 'Kelp' };
  const Cr = () => (typeof module !== 'undefined' ? require('./crops.js') : root.Crops);
  const PER_FIELD = 3, LEVEL_BONUS = 0.15, KEEP_PLANTS = 48, KEEP_SUGAR = 32, KEEP_PAPER = 16, WATER_REACH = 14, PAPER_BATCH = 3, KEEP_BOOKS = 8, BOOK_PAPER = 3;
  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const total = (st, rooms, g) => K().chests(st, rooms).reduce((n, k) => n + (store(st, rooms)(k) ? (K().contents(st, k)[g] || 0) : 0), 0);
  const freeRoom = (st, rooms) => K().chests(st, rooms).reduce((n, k) => n + (store(st, rooms)(k) ? K().CAP - K().total(st, k) : 0), 0);
  function waterNear(st, tile) {
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w);
    for (let dy = -WATER_REACH; dy <= WATER_REACH; dy++) for (let dx = -WATER_REACH; dx <= WATER_REACH; dx++) { const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue; if (st.land && st.land.ground && Wd().isWater(st.land.ground[y * st.w + x])) return true; }
    return false;
  }
  const kindAt = (st, tile) => { const c = st.floors[0].cells[tile]; return c && c.t === 'item' && c.kind === 'planter'; };
  // the plants that grow naturally around this block
  function natural(st, tile) {
    const b = Wd().biomeAt(st, tile), out = [];
    if (b === Wd().RAINFOREST) out.push('sugarcane', 'bamboo'); if (b === Wd().DESERT) out.push('cactus');
    if (b === Wd().TEMPERATE || b === Wd().TUNDRA) out.push('sugarbeet'); // (Rebekka 2026-12-06: the sugar of the cold lands; Warrenwick has no sugar beet, its sugar only comes from cane)
    if (b !== Wd().SNOW && waterNear(st, tile)) out.push('kelp');
    return out;
  }
  const levelOf = (st, tile) => G().levelOf(st, tile);
  // the fields: [plant | null] one per building level; empty ones are filled with what grows here the first time
  function fields(st, tile) {
    st.fields = st.fields || {}; const f = st.fields[tile] = st.fields[tile] || [], n = levelOf(st, tile), nat = natural(st, tile);
    while (f.length < n) f.push(undefined); // (undefined = not looked at yet: he fills it himself; null = the player left it empty)
    for (let i = 0; i < n; i++) { if (f[i] === undefined) f[i] = nat.length ? nat[i % nat.length] : null; if (f[i] && nat.indexOf(f[i]) < 0 && nat.length) { /* (the land changed: it does not grow; shown on the card) */ } }
    return f.slice(0, n);
  }
  // the player cycles a field: empty, then each plant that grows here
  function cycle(st, tile, i) {
    const f = fields(st, tile), opts = [null].concat(natural(st, tile)); if (i < 0 || i >= f.length) return false;
    const at = Math.max(0, opts.indexOf(f[i])); st.fields[tile][i] = opts[(at + 1) % opts.length]; return true;
  }
  const growsHere = (st, tile, plant) => natural(st, tile).indexOf(plant) >= 0;
  // one hour of work: harvest the fields (3 per field, +15 % per level above 1), then sugar, then paper
  function work(st, rooms, tile) {
    if (!kindAt(st, tile)) return { plants: 0, sugar: 0, paper: 0, books: 0 };
    const f = fields(st, tile), lv = levelOf(st, tile), p = (st.planterAcc = st.planterAcc || {}), ok = store(st, rooms), Kk = K(); let plants = 0, sugar = 0, paper = 0, books = 0;
    for (const plant of f) {
      if (!plant || !growsHere(st, tile, plant)) continue;
      if (plant === 'sugarbeet' && Cr().cold(st, Wd().biomeAt(st, tile))) continue; // (like the farm's crops: nothing is planted in the cold months of temperate and tundra land)
      p[tile + plant] = (p[tile + plant] || 0) + PER_FIELD * (1 + LEVEL_BONUS * (lv - 1));
      let n = Math.floor(p[tile + plant] + 1e-9); n = Math.min(n, Math.max(0, KEEP_PLANTS - total(st, rooms, plant)), freeRoom(st, rooms));
      if (n > 0) { p[tile + plant] -= n; const put = Kk.deposit(st, rooms, tile, plant, n, ok).n; plants += put; if (put < n) p[tile + plant] += n - put; } else p[tile + plant] = Math.min(p[tile + plant], PER_FIELD * 2); // (a full store: the growth waits)
    }
    const take = (g, n) => { let got = 0; for (const k of Kk.chests(st, rooms).filter((q) => ok(q) && (Kk.contents(st, q)[g] || 0) > 0)) { if (got >= n) break; got += Kk.remove(st, k, g, n - got); } return got; };
    while (sugar < 6 && total(st, rooms, 'sugarcane') + total(st, rooms, 'sugarbeet') >= 1 && total(st, rooms, 'sugar') < KEEP_SUGAR && freeRoom(st, rooms) >= 1) { if (!take('sugarcane', 1)) take('sugarbeet', 1); Kk.deposit(st, rooms, tile, 'sugar', 1, ok); sugar++; }
    if (sugar === 0 && total(st, rooms, 'sugarcane') >= PAPER_BATCH && total(st, rooms, 'paper') < KEEP_PAPER && freeRoom(st, rooms) >= PAPER_BATCH) { take('sugarcane', PAPER_BATCH); Kk.deposit(st, rooms, tile, 'paper', PAPER_BATCH, ok); paper += PAPER_BATCH; }
    if (sugar === 0 && paper === 0 && total(st, rooms, 'paper') >= BOOK_PAPER && total(st, rooms, 'leather') >= 1 && total(st, rooms, 'book') < KEEP_BOOKS && freeRoom(st, rooms) >= 1) { take('paper', BOOK_PAPER); take('leather', 1); Kk.deposit(st, rooms, tile, 'book', 1, ok); books++; st.booksMade = (st.booksMade || 0) + 1; } // (books: 1 leather + 3 paper -> 1 book, up to 8; the leather comes from the herders)
    st.sugarMade = (st.sugarMade || 0) + sugar;
    return { plants, sugar, paper, books };
  }
  // the lines for the card
  function info(st, tile) {
    const nat = natural(st, tile), f = fields(st, tile), out = [];
    out.push(nat.length ? 'Grows here: ' + nat.map((q) => PLANT_NAMES[q].toLowerCase()).join(', ') + '.' : 'Nothing grows around here (sugar cane and bamboo need the rainforest, sugar beet temperate or tundra land, cactus the desert, kelp water within ' + WATER_REACH + ' tiles): sugar would have to come by trade.');
    out.push('Fields (one per building level): ' + f.map((q, i) => (i + 1) + ') ' + (q ? PLANT_NAMES[q].toLowerCase() + (growsHere(st, tile, q) ? '' : ' (does not grow here)') : 'empty')).join(', ') + '. Each gives ' + PER_FIELD + ' plants an hour (+15 % per level above 1), up to ' + KEEP_PLANTS + ' in the stores; sugar cane and sugar beet are made into sugar (1 : 1, up to ' + KEEP_SUGAR + '), then paper (up to ' + KEEP_PAPER + '); with 1 leather + ' + BOOK_PAPER + ' paper he binds a book (up to ' + KEEP_BOOKS + ').');
    return out;
  }
  const api = { PLANTS, PLANT_NAMES, PER_FIELD, LEVEL_BONUS, KEEP_PLANTS, KEEP_SUGAR, KEEP_PAPER, KEEP_BOOKS, BOOK_PAPER, WATER_REACH, kindAt, natural, fields, cycle, growsHere, work, info };
  if (typeof module !== 'undefined') module.exports = api; else root.Planting = api;
})(typeof window !== 'undefined' ? window : globalThis);
