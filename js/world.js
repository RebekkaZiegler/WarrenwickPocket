// THE WORLD (pure logic, no graphics): a continent with the five biomes of Warrenwick, sea, rivers, lakes, mountains and forests.
// Taken over from Warrenwick (ColonySim: biomes.gd, terrain.gd, trees.gd): where the biomes lie, who may touch whom, mountain ranges
// with passes along some borders, many rivers and lakes except in the dry desert, which trees grow where and how dense. The noise is
// our own, so it is the same layout, not the same map.
// THE WORLD IS BIG (a colony of hundreds of houses fills only a small part of one biome), so it is not made all at once: every tile
// can be worked out on its own from the seed, and a square of 32 x 32 tiles is made the first time somebody needs it.
// Only what changes (felled trees, ground levelled for a moved house) is saved.
(function (root) {
  const W = 4096, H = 3072; // (the map data is a rectangle; the land in it is a continent with sea all round)
  const CHUNK = 32;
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
    // EVERY BIOME OCCURS MORE THAN ONCE: further regions of their own, far from the first ones
    [0.930, 0.540, DESERT],     // 18: a desert in the east
    [0.100, 0.900, RAINFOREST], // 19: a rainforest in the south west
    [0.470, 0.930, TEMPERATE],  // 20: temperate land in the south
    [0.881, 0.062, TUNDRA],     // 21: and in the north east a second snow land ...
    [0.988, 0.019, SNOW],       // 22
    [0.976, 0.133, TUNDRA],     // 23: ... with its own ring of tundra
  ];
  const REGION_NAMES = [0, 5, 9, 12, 16, 18, 19, 20, 21, 22]; // one place of every region, for the names on the world map
  const MOUNTAIN_RANGES = [[17, 13], [4, 14], [6, 11], [8, 12], [3, 13], [1, 2], [12, 14], [9, 10]];
  const GRASS_COLORS = [[0x6f, 0xb2, 0x3f], [0xd8, 0xc8, 0x70], [0x1f, 0x9a, 0x30], [0x8d, 0x9c, 0x63], [0x8f, 0xae, 0x86]];
  const TINT_STRENGTH = [1.0, 2.5, 1.0, 1.0, 1.0];
  const START = { x: Math.round((0.5 + 0.28 * 0.84) * W), y: Math.round((0.5 - 0.07 * 0.92) * H) }; // the home spot in the temperate land
  const CLEAR_X = 16, CLEAR_Y = 16; // the building ground around the start is dry and free of trees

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

  // ------------------------------------------------------------------ the shape of the land (all lengths in tiles)
  const PLACES = SITES.map(([x, y, t]) => [0.5 + (x - 0.5) * 0.84, 0.5 + (y - 0.47) * 0.92, t]);
  const sites = PLACES.map(([x, y, t]) => ({ x: x * W, y: y * H, t }));
  function distances(x, y, seed) { // from the wobbled point to every biome site
    const px = x + noise(x, y, seed + 1, 460) * 135 + noise(x, y, seed + 12, 70, 2) * 12, py = y + noise(x + 1383, y - 1383, seed + 2, 460) * 135 + noise(x, y, seed + 13, 70, 2) * 12;
    const d = new Array(sites.length);
    for (let i = 0; i < sites.length; i++) { const dx = px - sites[i].x, dy = py - sites[i].y; d[i] = Math.sqrt(dx * dx + dy * dy); }
    return { px, py, d };
  }
  function nearest(d) { let b = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[b]) b = i; return b; }
  const nearSite = (x, y, r) => sites.some((q) => Math.abs(x - q.x) < r && Math.abs(y - q.y) < r && Math.hypot(x - q.x, y - q.y) < r);
  function desertWeight(d) {
    let dd = Infinity, dn = Infinity;
    for (let i = 0; i < d.length; i++) if (sites[i].t === DESERT) { if (d[i] < dd) dd = d[i]; } else if (d[i] < dn) dn = d[i];
    return clamp((dn - dd) / 420 + 0.5, 0, 1);
  }
  // THE SHAPE OF THE CONTINENT (lengths as parts of the map width): a lump of land round every biome place, necks of land between
  // neighbours (so that everything hangs together), peninsulas that reach out into the sea and bays that cut into the land
  const LUMP = [0.083, 0.07, 0.078, 0.072, 0.09, 0.098, 0.1, 0.085, 0.095, 0.082, 0.068, 0.078, 0.092, 0.082, 0.09, 0.07, 0.08, 0.075, 0.074, 0.072, 0.07, 0.06, 0.056, 0.05];
  const NECKS = [[0, 1], [0, 2], [2, 3], [0, 4], [3, 13], [13, 14], [14, 4], [4, 9], [9, 10], [9, 11], [11, 6], [6, 5], [5, 7], [6, 8], [8, 12], [12, 15], [14, 12], [12, 17], [17, 16], [13, 17], [0, 3], [4, 8], [1, 18], [10, 18], [7, 19], [5, 19], [6, 20], [11, 20], [2, 21], [21, 22], [2, 23], [23, 22], [1, 4]];
  const PENINSULAS = [ // [from place, to x, to y, width at the root, width at the tip]
    [1, 0.975, 0.30, 0.055, 0.012], [3, 0.74, 0.045, 0.045, 0.014], [7, 0.075, 0.93, 0.05, 0.012], [15, 0.035, 0.47, 0.04, 0.011],
    [10, 0.955, 0.86, 0.05, 0.016], [16, 0.075, 0.12, 0.05, 0.02], [13, 0.47, 0.05, 0.05, 0.016], [11, 0.66, 0.965, 0.04, 0.012], [6, 0.36, 0.96, 0.045, 0.016],
  ];
  const BAYS = [[0.385, 0.12, 0.085], [0.99, 0.43, 0.075], [0.56, 0.975, 0.045], [0.05, 0.70, 0.075], [0.29, 0.985, 0.055], [0.76, 0.93, 0.06], [0.13, 0.36, 0.06], [0.64, 0.055, 0.055], [0.955, 0.73, 0.05]]; // [x, y, size]
  const segment = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return [Math.hypot(px - ax - dx * t, py - ay - dy * t), t]; };
  const softMax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
  // tiles from the coast: positive inland, negative out at sea
  function landDistance(x, y, d, seed) {
    // the coast is bent twice, in big sweeps and in small ones, so that nothing looks round or straight
    const px = x + noise(x, y, seed + 3, 620, 3) * 230 + noise(x, y, seed + 15, 190, 3) * 85, py = y + noise(x, y, seed + 4, 620, 3) * 230 + noise(x, y, seed + 16, 190, 3) * 85;
    let v = -1e9, spine = -1e9;
    for (let i = 0; i < sites.length; i++) { const r = LUMP[i] * W - Math.hypot(px - sites[i].x, py - sites[i].y); if (r > v - 130) v = softMax(v, r, 130); }
    for (const [a, b] of NECKS) {
      const far = segment(px, py, sites[a].x, sites[a].y, sites[b].x, sites[b].y)[0];
      v = softMax(v, 0.055 * W - far, 130);
      spine = Math.max(spine, 0.022 * W - far);
    }
    for (const [a, tx, ty, r0, r1] of PENINSULAS) { const [far, t] = segment(px, py, sites[a].x, sites[a].y, tx * W, ty * H); v = softMax(v, lerp(r0, r1, t) * W - far, 70); }
    for (const [bx, by, r] of BAYS) { const cut_ = Math.hypot(px - bx * W, py - by * H) - r * W; if (cut_ < v) v = cut_; }
    v = Math.max(v, spine); // (a bay never cuts a neck of land through)
    v += noise(x, y, seed + 17, 90, 3) * 26 + noise(x, y, seed + 5, 28, 2) * 6 + desertWeight(d) * 22;
    return Math.min(v, Math.min(x, y, W - 1 - x, H - 1 - y) - 40 + noise(x, y, seed + 7, 200) * 30);
  }
  // ISLANDS: there is one continent, everything on it can be walked to (there are no ships). Looked at roughly (every 8th tile), all
  // land that does not hang together with the start counts as sea.
  const ROUGH = 8, mainlands = new Map();
  function mainland(seed) {
    let m = mainlands.get(seed);
    if (m) return m;
    const rw = Math.ceil(W / ROUGH), rh = Math.ceil(H / ROUGH), land = new Uint8Array(rw * rh);
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) { const x = i * ROUGH + ROUGH / 2, y = j * ROUGH + ROUGH / 2; land[j * rw + i] = landDistance(x, y, distances(x, y, seed).d, seed) > 0 ? 1 : 0; }
    const main = new Uint8Array(rw * rh), start = Math.floor(START.y / ROUGH) * rw + Math.floor(START.x / ROUGH), queue = [start];
    main[start] = 1;
    for (let n = 0; n < queue.length; n++) {
      const k = queue[n], i = k % rw;
      for (const j of [i > 0 ? k - 1 : -1, i < rw - 1 ? k + 1 : -1, k - rw, k + rw]) if (j >= 0 && j < rw * rh && land[j] && !main[j]) { main[j] = 1; queue.push(j); }
    }
    // a tile belongs to the continent if the rough square it lies in, or one next to it, does
    m = { river: makeRivers(seed, rw, rh, main), on: (x, y) => { const i = Math.floor(x / ROUGH), j = Math.floor(y / ROUGH); if (main[j * rw + i]) return true; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (main[(j + b) * rw + i + a] && !land[j * rw + i]) return true; return false; } };
    mainlands.set(seed, m);
    return m;
  }
  // RIVERS, as on real maps: every piece of land gets a height (it rises from the coast, with hills and the mountains); from the sea
  // upwards each piece is given the way down which its water runs (so every river ends in the sea); rain is added up along the ways,
  // much in the rainforest, little in the desert. Where enough water comes together a river begins; it grows wider on its way down.
  const RAIN = [1.0, 0.16, 1.7, 0.75, 0.55]; // temperate, desert, rainforest, tundra, snow
  const RIVER_FROM = 230;                    // how much water (in rough squares of rain) makes a river
  function makeRivers(seed, rw, rh, main) {
    const n = rw * rh, height = new Float32Array(n), water = new Float32Array(n);
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
      const k = j * rw + i; if (!main[k]) continue;
      const x = i * ROUGH + ROUGH / 2, y = j * ROUGH + ROUGH / 2, q = distances(x, y, seed);
      height[k] = Math.min(landDistance(x, y, q.d, seed), 500) / 500 * 0.5 + mountain(x, y, q.d, seed) * 1.3 + noise(x, y, seed + 60, 330, 3) * 0.55 + noise(x, y, seed + 61, 90, 2) * 0.2 + hash(i, j, seed + 62) * 0.02;
      water[k] = RAIN[sites[nearest(q.d)].t];
    }
    // from the coast upwards, always the lowest next (so a hollow fills up until it runs over)
    const down = new Int32Array(n).fill(-1), seen = new Uint8Array(n), order = [], heap = [];
    const push = (h, k) => { let c = heap.push([h, k]) - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= h) break; heap[c] = heap[p]; c = p; } heap[c] = [h, k]; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let c = 0; for (;;) { let d = 2 * c + 1; if (d >= heap.length) break; if (d + 1 < heap.length && heap[d + 1][0] < heap[d][0]) d++; if (heap[d][0] >= e[0]) break; heap[c] = heap[d]; c = d; } heap[c] = e; } return top; };
    for (let j = 1; j < rh - 1; j++) for (let i = 1; i < rw - 1; i++) { const k = j * rw + i; if (!main[k]) { seen[k] = 1; if (main[k - 1] || main[k + 1] || main[k - rw] || main[k + rw]) push(-1, k); } }
    while (heap.length) {
      const [h, k] = pop(); order.push(k);
      for (const j of [k - 1, k + 1, k - rw, k + rw, k - rw - 1, k - rw + 1, k + rw - 1, k + rw + 1]) if (j >= 0 && j < n && !seen[j]) { seen[j] = 1; down[j] = k; push(Math.max(height[j], h + 0.0001), j); }
    }
    const upstream = new Int32Array(n).fill(-1); // the biggest river that flows into this piece
    for (let m = order.length - 1; m >= 0; m--) { const k = order[m], d = down[k]; if (d < 0) continue; water[d] += water[k]; if (main[d] && (upstream[d] < 0 || water[k] > water[upstream[d]])) upstream[d] = k; }
    // the points the river runs through: not in the middle of the squares, and rounded off along the way
    const rawX = new Float32Array(n), rawY = new Float32Array(n), px = new Float32Array(n), py = new Float32Array(n);
    for (let k = 0; k < n; k++) { rawX[k] = (k % rw + 0.2 + 0.6 * hash(k, 1, seed + 63)) * ROUGH; rawY[k] = (Math.floor(k / rw) + 0.2 + 0.6 * hash(k, 2, seed + 63)) * ROUGH; px[k] = rawX[k]; py[k] = rawY[k]; }
    for (let pass = 0; pass < 2; pass++) {
      const ax = px.slice(), ay = py.slice();
      for (let k = 0; k < n; k++) { const d = down[k], u = upstream[k]; if (!main[k] || water[k] < RIVER_FROM || d < 0 || u < 0 || water[u] < RIVER_FROM) continue; px[k] = ax[k] * 0.5 + (ax[d] + ax[u]) * 0.25; py[k] = ay[k] * 0.5 + (ay[d] + ay[u]) * 0.25; }
    }
    const width = new Float32Array(n), near = new Uint8Array(n); // half the width of the river that leaves a square; near: a river is close by
    for (let k = 0; k < n; k++) {
      if (!main[k] || down[k] < 0 || water[k] < RIVER_FROM) continue;
      width[k] = Math.min(8, 1.15 + Math.sqrt(water[k] - RIVER_FROM) / 21);
      const i = k % rw, j = Math.floor(k / rw);
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (i + a >= 0 && i + a < rw && j + b >= 0 && j + b < rh) near[(j + b) * rw + i + a] = 1;
    }
    // tiles from (x, y) to the nearest river bank (negative: in the river), 99 = no river anywhere near
    riverDistance.net = { rw, rh, main, down, width }; // (for the tests)
    return riverDistance;
    function riverDistance(x, y) {
      const home = Math.floor(y / ROUGH) * rw + Math.floor(x / ROUGH);
      if (!near[home]) return 99;
      const qx = x + noise(x, y, seed + 64, 34, 2) * 7 + noise(x, y, seed + 66, 11, 2) * 2.2, qy = y + noise(x, y, seed + 65, 34, 2) * 7 + noise(x, y, seed + 67, 11, 2) * 2.2; // meanders
      const ci = Math.floor(qx / ROUGH), cj = Math.floor(qy / ROUGH);
      let best = 99;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= rw || j >= rh) continue;
        const k = j * rw + i, w = width[k]; if (!w) continue;
        const d = down[k], [far, t] = segment(qx, qy, px[k], py[k], px[d], py[d]), here = far - lerp(w, width[d] || w, t);
        if (here < best) best = here;
      }
      return best;
    }
  }
  const rivers = (seed) => mainland(seed).river.net; // the river network, square by square: where each one flows to and how wide it is
  // 0..1: how much of a mountain stands here (ranges run along the border between two sites, with passes)
  const rangeKey = new Set(MOUNTAIN_RANGES.flatMap(([a, b]) => [a * 32 + b, b * 32 + a]));
  function mountain(x, y, d, seed) {
    let i1 = -1, i2 = -1, i3 = -1;
    for (let i = 0; i < d.length; i++) if (i1 < 0 || d[i] < d[i1]) { i3 = i2; i2 = i1; i1 = i; } else if (i2 < 0 || d[i] < d[i2]) { i3 = i2; i2 = i; } else if (i3 < 0 || d[i] < d[i3]) i3 = i;
    const ragged = 0.8 + 0.35 * (1 - Math.abs(noise(x, y, seed + 9, 30)));
    // massifs: here and there a group of mountains by itself, with valleys through it
    const lone = smooth(0.4, 0.62, noise(x, y, seed + 50, 340, 3)) * smooth(0.03, 0.2, Math.abs(noise(x, y, seed + 51, 130, 2))) * (nearSite(x, y, 170) ? 0 : 1) * ragged * 0.95;
    if (!rangeKey.has(i1 * 32 + i2)) return lone;
    const across = 1 - smooth(0, 52, (d[i2] - d[i1]) / 2);
    if (across <= 0) return lone;
    const taper = smooth(0, 70, (d[i3] - d[i2]) / 2), along = smooth(-0.34, -0.06, noise(x, y, seed + 8, 300));
    return Math.max(lone, fade(across * taper * along) * ragged);
  }
  // lakes: at most one per square of LAKE_CELL tiles, worked out when first asked for
  const LAKE_CELL = 90, lakeCache = new Map();
  const LAKE_SHARE = [0.09, 0.05, 0.06, 0.24, 0.17]; // temperate, desert (oases), rainforest, tundra, snow
  function lakeIn(ci, cj, seed) {
    const key = seed + ':' + ci + ':' + cj;
    let l = lakeCache.get(key);
    if (l !== undefined) return l;
    l = null;
    const x = (ci + 0.25 + 0.5 * hash(ci, cj, seed + 20)) * LAKE_CELL, y = (cj + 0.25 + 0.5 * hash(ci, cj, seed + 21)) * LAKE_CELL;
    if (x >= 0 && y >= 0 && x < W && y < H) {
      const q = distances(x, y, seed);
      const r = 4 + Math.pow(hash(ci, cj, seed + 23), 3) * 36; // (many small ones, now and then a big one)
      if (hash(ci, cj, seed + 22) < LAKE_SHARE[sites[nearest(q.d)].t] && !nearSite(x, y, r + 40) && landDistance(x, y, q.d, seed) > r * 2 + 20 && mountain(x, y, q.d, seed) <= 0.05) l = { x, y, r };
    }
    lakeCache.set(key, l);
    return l;
  }
  function lakeDistance(x, y, seed) { // tiles to the nearest lake shore (negative: in the lake), at most 99
    const ci = Math.floor(x / LAKE_CELL), cj = Math.floor(y / LAKE_CELL);
    let best = 99;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const l = lakeIn(i, j, seed); if (!l) continue;
      const far = Math.hypot(x - l.x, y - l.y);
      if (far - l.r * 1.9 > best) continue;
      best = Math.min(best, far - l.r * (1 + 0.62 * noise(x, y, seed + 24, 17) + 0.2 * noise(x, y, seed + 25, 6, 2)));
    }
    return best;
  }

  // ------------------------------------------------------------------ one tile: everything about it comes from the seed
  const palette = [], paletteIx = new Map();
  function tintIndex(r, g, b) {
    const key = (r << 16) | (g << 8) | b;
    let k = paletteIx.get(key);
    if (k === undefined) { k = palette.length; palette.push('#' + ((1 << 24) | key).toString(16).slice(1)); paletteIx.set(key, k); }
    return k;
  }
  const inClearing = (x, y) => Math.abs(x - START.x) <= CLEAR_X && Math.abs(y - START.y) <= CLEAR_Y;
  function column(seed, x, y) { // {biome, ground, tree, tint (index into the palette)}
    const q = distances(x, y, seed), best = nearest(q.d), b = sites[best].t;
    // grass colour: a soft mix of the biome colours
    let r = 0, g = 0, bl = 0, sum = 0;
    for (let k = 0; k < sites.length; k++) {
      let w = q.d[best] + 300 - q.d[k]; if (w <= 0) continue;
      w = w * w * TINT_STRENGTH[sites[k].t]; const c = GRASS_COLORS[sites[k].t];
      r += w * c[0]; g += w * c[1]; bl += w * c[2]; sum += w;
    }
    const step = (v) => clamp(Math.round(v / sum / 5) * 5, 0, 255); // (in small steps: few pictures, no visible blocks)
    const tint = tintIndex(step(r), step(g), step(bl));
    const out = (ground, tree) => ({ biome: b, ground, tree: tree || 0, tint });

    const clear = inClearing(x, y);
    if (clear) return out(GRASS);
    let land = landDistance(x, y, q.d, seed);
    if (land > 0 && !mainland(seed).on(x, y)) land = -40; // (an island: open sea)
    if (land <= 0) return out(b === SNOW && land > -14 ? ICE : land > -12 ? SHALLOW : SEA);
    const lake = lakeDistance(x, y, seed);
    if (lake < 0) return out(b === SNOW ? ICE : LAKE);
    const river = mainland(seed).river(x, y);
    if (river < 0) return out(RIVER); // (flowing water never freezes)
    const m = mountain(x, y, q.d, seed);
    if (m > 0.32) return out(m > 0.76 && b !== DESERT ? PEAK : ROCK);
    const water = Math.min(land, lake, river); // tiles to the nearest water
    let ground = b === SNOW ? SNOWFIELD : b === DESERT ? SAND : GRASS;
    const beach = land < 4;
    if (beach) ground = b === SNOW ? SNOWFIELD : SAND;
    else if (b === DESERT && water <= 14) { // oases: soil and some grass near the water
      const o = noise01(x, y, seed + 30, 12);
      if (o < 0.78 - water * 0.036) ground = o < 0.46 ? GRASS : DIRT;
    }
    // trees
    const palmGround = b === DESERT && (ground === GRASS || ((ground === SAND || ground === DIRT) && water <= 5));
    const beachPalm = b === RAINFOREST && ground === SAND && water <= 7;
    if (ground !== GRASS && !palmGround && !beachPalm) return out(ground);
    const roll = hash(x, y, seed + 40), kind = hash(x, y, seed + 41);
    let share = 0, species = 0;
    if (b === TEMPERATE) { // single trees on open land, and whole forests
      share = lerp(0.015, 0.5, smooth(0.54, 0.68, noise01(x, y, seed + 42, 70)));
      species = kind < lerp(0.12, 0.85, noise01(x, y, seed + 43, 130)) ? SPRUCE : hash(x, y, seed + 44) < 0.62 ? OAK : BIRCH;
    } else if (b === TUNDRA) { share = lerp(0.008, 0.09, smooth(0.52, 0.68, noise01(x, y, seed + 42, 70))); species = kind < 0.55 ? TUNDRA_SPRUCE : DWARF_BIRCH; }
    else if (b === RAINFOREST) { // many big trees, with clearings to build in
      const open = smooth(0.49, 0.6, noise01(x, y, seed + 45, 55));
      share = beachPalm ? 0.14 : lerp(0.56, 0.03, open); species = beachPalm ? PALM : kind < 0.45 ? JUNGLE_BIG : JUNGLE_SMALL;
    } else if (b === DESERT) { share = 0.13; species = PALM; }
    return out(ground, roll < share ? species : 0);
  }

  // ------------------------------------------------------------------ the world of a saved game (st.land is made from the seed and never saved)
  function makeLand(st) {
    const n = W * H, cw = Math.ceil(W / CHUNK), ready = new Uint8Array(cw * Math.ceil(H / CHUNK));
    const land = { biome: new Uint8Array(n), ground: new Uint8Array(n), tree: new Uint8Array(n), tintIx: new Uint16Array(n), made: 0 };
    function make(ci, cj) {
      ready[cj * cw + ci] = 1; land.made++;
      const seed = st.world.seed;
      for (let y = cj * CHUNK; y < Math.min(H, (cj + 1) * CHUNK); y++) for (let x = ci * CHUNK; x < Math.min(W, (ci + 1) * CHUNK); x++) {
        const i = y * W + x, c = column(seed, x, y);
        land.biome[i] = c.biome; land.tintIx[i] = c.tint;
        land.ground[i] = st.flat[i] ? GRASS : c.ground;
        land.tree[i] = st.felled[i] || st.flat[i] ? 0 : c.tree;
      }
    }
    // makes sure that the tile "i" (or all tiles of a rectangle) has been worked out
    land.need = (i) => { const ci = ((i % W) / CHUNK) | 0, cj = (i / W / CHUNK) | 0; if (!ready[cj * cw + ci]) make(ci, cj); };
    land.needRect = (x0, y0, x1, y1) => { for (let cj = Math.max(0, (y0 / CHUNK) | 0); cj <= Math.min(Math.ceil(H / CHUNK) - 1, (y1 / CHUNK) | 0); cj++) for (let ci = Math.max(0, (x0 / CHUNK) | 0); ci <= Math.min(cw - 1, (x1 / CHUNK) | 0); ci++) if (!ready[cj * cw + ci]) make(ci, cj); };
    return land;
  }
  function attach(st, seed) {
    st.world = st.world || { seed: seed || 4 };
    st.felled = st.felled || {}; st.chop = st.chop || {}; st.flat = st.flat || {};
    st.land = makeLand(st);
    return st;
  }
  // (a state without a world, as in some tests, is flat free ground)
  const need = (st, i) => { const l = st.land; if (l.need && i >= 0 && i < W * H) l.need(i); return l; };
  const groundAt = (st, i) => st.land ? need(st, i).ground[i] : GRASS;
  const treeAt = (st, i) => st.land ? need(st, i).tree[i] : 0;
  const biomeAt = (st, i) => st.land ? need(st, i).biome[i] : TEMPERATE;
  const tintAt = (st, i) => { const l = need(st, i); return l.tint ? l.tint[i] : palette[l.tintIx[i]]; };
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

  // FLOWERS (the kinds of Warrenwick, cover.gd). Every kind has patches of its own, so patches of different kinds run into each other
  // and mix where they meet; here and there a single flower stands by itself, but not as often. Only for the eye: they block nothing.
  const FLOWERS = [['poppy', 'dandelion', 'cornflower', 'daisy'], [], ['orchid', 'hibiscus', 'heliconia', 'bromeliad'], ['cornflower', 'daisy'], []]; // by biome
  const PATCH_SIZE = 15, SINGLE = 0.009;
  function flowers(seed, x, y, biome) { // the flowers of one meadow tile: [] or up to two of {kind, blooms}
    const list = FLOWERS[biome], out = [];
    for (let k = 0; k < list.length && out.length < 2; k++) {
      const id = ['poppy', 'dandelion', 'cornflower', 'daisy', 'orchid', 'hibiscus', 'heliconia', 'bromeliad'].indexOf(list[k]);
      const thick = smooth(0.3, 0.52, noise(x, y, seed + 80 + id * 7, PATCH_SIZE, 2)); // 0 outside this kind's patches .. 1 in their middle
      if (thick > 0 && hash(x, y, seed + 81 + id * 7) < thick * (biome === TUNDRA ? 0.38 : 0.62)) out.push({ kind: list[k], blooms: 1 + Math.floor(hash(x, y, seed + 82 + id * 7) * (1.2 + thick * 1.8)) });
    }
    if (!out.length && list.length && hash(x, y, seed + 90) < SINGLE) out.push({ kind: list[Math.floor(hash(x, y, seed + 91) * list.length)], blooms: 1 });
    return out;
  }
  const flowersAt = (st, i) => st.world ? flowers(st.world.seed, i % W, Math.floor(i / W), biomeAt(st, i)) : [];

  // the colour of a place on the world map, worked out without making the land there
  const tintColour = (k) => palette[k];
  function describe(st, i) {
    if (treeAt(st, i)) return TREES[treeAt(st, i)];
    return GROUND[groundAt(st, i)];
  }

  const api = { W, H, CHUNK, START, SITES: PLACES, REGION_NAMES, BIOMES, GROUND, TREES, WOOD, TEMPERATE, DESERT, RAINFOREST, TUNDRA, SNOW, WATER, SEA, SHALLOW, RIVER, LAKE, ICE, SAND, GRASS, DIRT, SNOWFIELD, ROCK, PEAK, PALM, column, FLOWERS, flowers, flowersAt, rivers, tintColour, attach, groundAt, treeAt, biomeAt, tintAt, isWater, isRock, buildable, describe, WALKABLE, bedHead, blocksWay, blocked, standable, noise };
  if (typeof module !== 'undefined') module.exports = api; else root.World = api;
})(typeof window !== 'undefined' ? window : globalThis);
