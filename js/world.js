// THE WORLD (pure logic, no graphics): a continent with the five biomes of Warrenwick, sea, rivers, lakes, mountains and forests.
// Taken over from Warrenwick (ColonySim: biomes.gd, terrain.gd, trees.gd): where the biomes lie, who may touch whom, mountain ranges
// with passes along some borders, many rivers and lakes except in the dry desert, which trees grow where and how dense. The map is
// much smaller (one tile here is about 12 blocks there) and the noise is our own, so it is the same layout, not the same map.
// Everything comes from the seed. Only what changes (felled trees) is saved.
(function (root) {
  const W = 256, H = 192;
  const TEMPERATE = 0, DESERT = 1, RAINFOREST = 2, TUNDRA = 3, SNOW = 4, WATER = 5;
  const BIOMES = ['temperate forest land', 'desert', 'rainforest', 'tundra', 'snow'];
  // ground
  const SEA = 0, SHALLOW = 1, RIVER = 2, LAKE = 3, ICE = 4, SAND = 5, GRASS = 6, DIRT = 7, SNOWFIELD = 8, ROCK = 9, PEAK = 10;
  const GROUND = ['open sea', 'shallow sea', 'river', 'lake', 'ice', 'sand', 'grass', 'soil', 'snow', 'mountain', 'mountain peak'];
  // trees (0 = none)
  const OAK = 1, BIRCH = 2, SPRUCE = 3, TUNDRA_SPRUCE = 4, DWARF_BIRCH = 5, JUNGLE_BIG = 6, JUNGLE_SMALL = 7, PALM = 8;
  const TREES = ['', 'oak', 'birch', 'spruce', 'small spruce', 'dwarf birch', 'jungle giant', 'jungle tree', 'palm'];
  const WOOD = [0, 4, 3, 4, 2, 1, 8, 3, 2]; // wood one tree gives (placeholder amounts)

  // positions as fractions of the world (Warrenwick biomes.gd, SITES)
  const SITES = [
    [0.78, 0.40, TEMPERATE], [0.88, 0.42, TEMPERATE], [0.84, 0.20, TEMPERATE], [0.70, 0.15, TEMPERATE], [0.62, 0.54, TEMPERATE],
    [0.32, 0.78, DESERT], [0.48, 0.76, DESERT], [0.20, 0.76, DESERT], [0.40, 0.66, DESERT],
    [0.73, 0.63, RAINFOREST], [0.85, 0.68, RAINFOREST], [0.64, 0.76, RAINFOREST],
    [0.32, 0.50, TUNDRA], [0.50, 0.26, TUNDRA], [0.55, 0.42, TUNDRA], [0.12, 0.58, TUNDRA],
    [0.19, 0.25, SNOW], [0.29, 0.30, SNOW],
  ];
  const MOUNTAIN_RANGES = [[17, 13], [4, 14], [6, 11], [8, 12]];
  const GRASS_COLORS = [[0x6f, 0xb2, 0x3f], [0xd8, 0xc8, 0x70], [0x1f, 0x9a, 0x30], [0x8d, 0x9c, 0x63], [0x8f, 0xae, 0x86]];
  const TINT_STRENGTH = [1.0, 2.5, 1.0, 1.0, 1.0];
  const START = { x: Math.round(0.78 * W), y: Math.round(0.40 * H) }; // the home spot in the temperate land
  const CLEAR_X = 10, CLEAR_Y = 11; // the building ground around the start is dry and free of trees

  // ------------------------------------------------------------------ noise (seeded value noise)
  function hash(x, y, s) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  const fade = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => fade(clamp((v - a) / (b - a), 0, 1));
  function value(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y), tx = fade(x - ix), ty = fade(y - iy);
    return lerp(lerp(hash(ix, iy, s), hash(ix + 1, iy, s), tx), lerp(hash(ix, iy + 1, s), hash(ix + 1, iy + 1, s), tx), ty) * 2 - 1;
  }
  // -1..1, "size" = width of the big features in tiles
  function noise(x, y, s, size, octaves) {
    let v = 0, a = 1, f = 1 / size, sum = 0;
    for (let o = 0; o < (octaves || 3); o++) { v += a * value(x * f + o * 17.3, y * f - o * 9.1, s + o * 101); sum += a; a *= 0.5; f *= 2; }
    return v / sum;
  }
  const noise01 = (x, y, s, size) => clamp(0.5 + noise(x, y, s, size) * 0.85, 0, 1);

  // ------------------------------------------------------------------ the shape of the land
  const sites = SITES.map(([x, y, t]) => ({ x: x * W, y: y * H, t }));
  function distances(x, y, seed) { // from the wobbled point to every biome site
    const px = x + noise(x, y, seed + 1, 34) * 9, py = y + noise(x + 83, y - 83, seed + 2, 34) * 9;
    return { px, py, d: sites.map((s) => Math.hypot(px - s.x, py - s.y)) };
  }
  function nearest(d) { let b = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[b]) b = i; return b; }
  const nearSite = (x, y, r) => sites.some((s) => Math.hypot(x - s.x, y - s.y) < r);
  function desertWeight(d) {
    let dd = Infinity, dn = Infinity;
    d.forEach((v, i) => { if (sites[i].t === DESERT) dd = Math.min(dd, v); else dn = Math.min(dn, v); });
    return clamp((dn - dd) / 26 + 0.5, 0, 1);
  }
  // tiles from the coast: positive inland, negative out at sea
  function landDistance(x, y, d, seed) {
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y), R = 75;
    const qx = Math.max(Math.abs(x - W / 2) - (W / 2 - R), 0), qy = Math.max(Math.abs(y - H / 2) - (H / 2 - R), 0);
    let v = Math.min(edge, R - Math.hypot(qx, qy)) - 18 + noise(x, y, seed + 3, 56, 4) * 42 + noise(x, y, seed + 4, 110, 2) * 10 + noise(x, y, seed + 5, 8, 2) * 2;
    v += desertWeight(d) * 34; // the desert is dry: no gulfs or inland seas there
    if (v < 0 && v > -35) { const isl = noise(x, y, seed + 6, 22); if (isl > 0.45) v = Math.max(v, (isl - 0.45) * 30); }
    return Math.min(v, edge - 6 + noise(x, y, seed + 7, 20) * 3);
  }
  // 0..1: how much of a mountain stands here (ranges run along the border between two sites, with passes)
  function mountain(x, y, d, seed) {
    const order = d.map((v, i) => i).sort((a, b) => d[a] - d[b]), [i1, i2, i3] = order;
    if (!MOUNTAIN_RANGES.some(([a, b]) => (a === i1 && b === i2) || (a === i2 && b === i1))) return 0;
    const across = 1 - smooth(0, 6.5, (d[i2] - d[i1]) / 2);
    if (across <= 0) return 0;
    const taper = smooth(0, 7, (d[i3] - d[i2]) / 2), along = smooth(-0.34, -0.06, noise(x, y, seed + 8, 26));
    return fade(across * taper * along) * (0.8 + 0.35 * (1 - Math.abs(noise(x, y, seed + 9, 6))));
  }
  // rivers: the lines where a slow noise crosses zero; the distance to the line is estimated, so a river keeps its width
  const riverNoise = (x, y, seed) => noise(x, y, seed + 10, 62, 2);
  function riverDistance(px, py, seed) {
    const v = riverNoise(px, py, seed), gx = riverNoise(px + 0.5, py, seed) - riverNoise(px - 0.5, py, seed), gy = riverNoise(px, py + 0.5, seed) - riverNoise(px, py - 0.5, seed);
    return Math.abs(v) / Math.max(Math.hypot(gx, gy), 0.006);
  }

  function makeLakes(seed) {
    const CELL = 20, out = [];
    for (let j = 0; j * CELL < H; j++) for (let i = 0; i * CELL < W; i++) {
      const x = (i + 0.25 + 0.5 * hash(i, j, seed + 20)) * CELL, y = (j + 0.25 + 0.5 * hash(i, j, seed + 21)) * CELL;
      if (x >= W || y >= H) continue;
      const q = distances(x, y, seed), desert = sites[nearest(q.d)].t === DESERT;
      if (hash(i, j, seed + 22) >= (desert ? 0.2 : 0.75)) continue;
      const r = 1.6 + hash(i, j, seed + 23) * 4;
      if (nearSite(x, y, r + 6) || landDistance(x, y, q.d, seed) < r * 2 + 4 || mountain(x, y, q.d, seed) > 0.05) continue;
      out.push({ x, y, r });
    }
    return out;
  }

  // ------------------------------------------------------------------ generating
  function generate(seed) {
    const n = W * H;
    const biome = new Uint8Array(n), ground = new Uint8Array(n), tree = new Uint8Array(n), tint = new Array(n);
    const lakes = makeLakes(seed), beach = new Uint8Array(n);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, q = distances(x, y, seed), best = nearest(q.d), b = sites[best].t;
      biome[i] = b;
      // grass colour: a soft mix of the biome colours
      let r = 0, g = 0, bl = 0, sum = 0;
      for (let k = 0; k < sites.length; k++) {
        let w = Math.max(0, q.d[best] + 20 - q.d[k]); if (!w) continue;
        w = w * w * TINT_STRENGTH[sites[k].t]; const c = GRASS_COLORS[sites[k].t];
        r += w * c[0]; g += w * c[1]; bl += w * c[2]; sum += w;
      }
      const step = (v) => clamp(Math.round(v / sum / 10) * 10, 0, 255); // (in steps, so that only a few pictures are needed)
      tint[i] = '#' + ((1 << 24) | (step(r) << 16) | (step(g) << 8) | step(bl)).toString(16).slice(1);

      const land = landDistance(x, y, q.d, seed);
      if (land <= 0) { ground[i] = land > -4 ? SHALLOW : SEA; if (b === SNOW && land > -2.5) ground[i] = ICE; continue; }
      let lake = false;
      for (const l of lakes) if (Math.hypot(x - l.x, y - l.y) < l.r * (1 + 0.85 * noise(x, y, seed + 24, 4))) { lake = true; break; }
      if (lake) { ground[i] = b === SNOW ? ICE : LAKE; continue; }
      const mask = noise(x, y, seed + 11, 70);
      if (mask > (b === DESERT ? 0.02 : -0.58) && !nearSite(x, y, 7) && riverDistance(q.px, q.py, seed) < 1.15) { ground[i] = RIVER; continue; } // (flowing water never freezes)
      const m = mountain(x, y, q.d, seed);
      if (m > 0.32) { ground[i] = m > 0.78 && b !== DESERT ? PEAK : ROCK; continue; }
      if (land < 1.8) { ground[i] = b === SNOW ? SNOWFIELD : SAND; beach[i] = 1; continue; }
      ground[i] = b === SNOW ? SNOWFIELD : b === DESERT ? SAND : GRASS;
    }
    const wetDist = waterDistance(ground, 8);
    // oases: soil and some grass near the water in the desert
    for (let i = 0; i < n; i++) {
      if (biome[i] === DESERT && ground[i] === SAND && !beach[i] && wetDist[i] <= 4) {
        const x = i % W, y = Math.floor(i / W), q = noise01(x, y, seed + 30, 7);
        if (q < 0.75 - wetDist[i] * 0.1) ground[i] = q < 0.45 ? GRASS : DIRT;
      }
    }
    // the building ground at the start: dry meadow
    for (let y = START.y - CLEAR_Y; y <= START.y + CLEAR_Y; y++) for (let x = START.x - CLEAR_X; x <= START.x + CLEAR_X; x++) ground[y * W + x] = GRASS;
    // trees
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, g = ground[i], b = biome[i];
      if (Math.abs(x - START.x) <= CLEAR_X && Math.abs(y - START.y) <= CLEAR_Y) continue;
      const palmGround = b === DESERT && (g === GRASS || ((g === SAND || g === DIRT) && wetDist[i] <= 2));
      const beachPalm = b === RAINFOREST && g === SAND && wetDist[i] <= 3;
      if (g !== GRASS && !palmGround && !beachPalm) continue;
      const q = hash(x, y, seed + 40), kind = hash(x, y, seed + 41);
      let share = 0, species = 0;
      if (b === TEMPERATE) { // single trees on open land, and whole forests
        share = lerp(0.02, 0.5, smooth(0.52, 0.68, noise01(x, y, seed + 42, 22)));
        species = kind < lerp(0.12, 0.85, noise01(x, y, seed + 43, 34)) ? SPRUCE : hash(x, y, seed + 44) < 0.62 ? OAK : BIRCH;
      } else if (b === TUNDRA) { share = lerp(0.01, 0.09, smooth(0.5, 0.68, noise01(x, y, seed + 42, 22))); species = kind < 0.55 ? TUNDRA_SPRUCE : DWARF_BIRCH; }
      else if (b === RAINFOREST) { // many big trees, with clearings to build in
        const open = smooth(0.5, 0.62, noise01(x, y, seed + 45, 18));
        share = beachPalm ? 0.14 : lerp(0.58, 0.03, open); species = beachPalm ? PALM : kind < 0.45 ? JUNGLE_BIG : JUNGLE_SMALL;
      } else if (b === DESERT) { share = 0.14; species = PALM; }
      if (q < share) tree[i] = species;
    }
    return { seed, w: W, h: H, biome, ground, tree, tint, lakes };
  }

  // steps to the nearest water (4 neighbours), counted up to "max"
  function waterDistance(ground, max) {
    const n = W * H, d = new Uint8Array(n).fill(max + 1), queue = [];
    for (let i = 0; i < n; i++) if (ground[i] <= ICE) { d[i] = 0; queue.push(i); }
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k]; if (d[i] >= max) continue;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && d[j] > d[i] + 1) { d[j] = d[i] + 1; queue.push(j); }
    }
    return d;
  }

  // ------------------------------------------------------------------ the world of a saved game (st.land is made from the seed and never saved)
  const cacheBySeed = {};
  function attach(st, seed) {
    st.world = st.world || { seed: seed || 4 };
    st.felled = st.felled || {}; st.chop = st.chop || {};
    const base = cacheBySeed[st.world.seed] || (cacheBySeed[st.world.seed] = generate(st.world.seed));
    const tree = base.tree.slice();
    for (const i of Object.keys(st.felled)) tree[i] = 0;
    st.land = { biome: base.biome, ground: base.ground, tint: base.tint, tree };
    return st;
  }
  // (a state without a world, as in some tests, is flat free ground)
  const groundAt = (st, i) => st.land ? st.land.ground[i] : GRASS;
  const treeAt = (st, i) => st.land ? st.land.tree[i] : 0;
  const isWater = (g) => g <= LAKE;                         // open water: only a bridge goes there
  const isRock = (g) => g === ROCK || g === PEAK;
  const buildable = (st, i) => { const g = groundAt(st, i); return g >= SAND && g <= SNOWFIELD; };
  // WHAT STANDS IN THE WAY, the same rule for everybody who walks (builder, residents, guests): walls and windows, furniture one cannot
  // step on, both tiles of a bed, trees, mountains, and open water without a bridge. "goal": the piece one is going to (one's own bed).
  const WALKABLE = ['rug', 'chair', 'stool', 'armchair', 'bench'];
  const bedHead = (st, i, f) => { const s = st.floors[f || 0].cells[i + st.w]; return !!s && s.kind === 'bed'; }; // (a bed also fills the tile north of it)
  function blocksWay(c) { return !!c && (c.t === 'wall' || c.t === 'window' || (c.t === 'item' && !WALKABLE.includes(c.kind))); }
  function blocked(st, i, goal, f) {
    const c = st.floors[f || 0].cells[i];
    if (blocksWay(c) && !(c.t === 'item' && i === goal)) return true;
    if (bedHead(st, i, f) && i + st.w !== goal) return true;
    if (f) return false; // (nature is on the ground floor)
    return !!treeAt(st, i) || isRock(groundAt(st, i)) || (isWater(groundAt(st, i)) && !(c && c.t === 'bridge'));
  }
  // a free tile to stand on: nothing built on it (a door or bridge is not counted as free here) and not in the way
  const standable = (st, i, f) => !st.floors[f || 0].cells[i] && !blocked(st, i, null, f);

  function describe(st, i) {
    if (treeAt(st, i)) return TREES[treeAt(st, i)];
    return GROUND[groundAt(st, i)];
  }

  const api = { W, H, START, SITES, BIOMES, GROUND, TREES, WOOD, TEMPERATE, DESERT, RAINFOREST, TUNDRA, SNOW, WATER, SEA, SHALLOW, RIVER, LAKE, ICE, SAND, GRASS, DIRT, SNOWFIELD, ROCK, PEAK, PALM, generate, attach, groundAt, treeAt, isWater, isRock, buildable, describe, WALKABLE, bedHead, blocksWay, blocked, standable, waterDistance, noise };
  if (typeof module !== 'undefined') module.exports = api; else root.World = api;
})(typeof window !== 'undefined' ? window : globalThis);
