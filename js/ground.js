// THE GROUND (pure logic): PATHS, and SNOW / LEAVES lying on it.
// Warrenwick (blocks.gd WALK_SPEED, voxel_world.gd trample_snow, main.gd _trample_snow): a path is walked at 130 %, sand and snow ground at 85 %, ice 80 %; a snow layer multiplies by 0.75;
//   where somebody walked over a snow layer it is gone, the spot stays bare until it snows again (after SNOW_AGAIN_HOURS = 1 game hour of snowfall); the layer builds up per biome after a day or two of snowfall (weather.js).
// Rebekka 2026-12-06 (new, not in Warrenwick): four kinds of path in this order of level - dirt, planks, stone, paved - each faster than the one before (dirt = Warrenwick's 130 %, the others are my placeholders);
//   residents prefer paths: the way they choose costs 1 / speed per tile, so a path wins as long as the detour is not much longer; FALLEN LEAVES lie under broadleaf trees in autumn (modelled on the snow rules,
//   walking over them slows a little and clears them, they are gone again in early winter); both snow and leaves can also be swept away with a click.
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const Wx = typeof module !== 'undefined' ? require('./weather.js') : root.Weather;
  const PATHS = [
    { id: 'dirt', name: 'Dirt path', speed: 1.3, cost: {} },
    { id: 'wood', name: 'Plank path', speed: 1.4, cost: { wood: 1 } },
    { id: 'stone', name: 'Stone path', speed: 1.5, cost: { stone: 1 } },
    { id: 'paved', name: 'Paved path', speed: 1.6, cost: { stone: 2 } },
  ];
  const GROUND_SPEED = { [Wd.SAND]: 0.85, [Wd.SNOWFIELD]: 0.85, [Wd.ICE]: 0.8 };
  const SNOW_SLOWDOWN = 0.75, LEAF_SLOWDOWN = 0.9, SNOW_AGAIN_HOURS = 1;
  const MAX_SPEED = Math.max(...PATHS.map((p) => p.speed)), MIN_COST = 1 / MAX_SPEED; // (the cheapest tile: for the search's guess)
  const BROADLEAF = [Wd.TREES.indexOf('oak'), Wd.TREES.indexOf('birch'), Wd.TREES.indexOf('dwarf birch')];
  const LEAF_RADIUS = 2;
  const spot = (i, salt) => { let h = Math.imul(i, 374761393) + Math.imul(salt, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; // a fixed random number per tile

  // ------------------------------------------------------------------ paths
  const pathAt = (st, i) => (st.paths && st.paths[i] != null ? st.paths[i] : null);
  function canPath(st, i) { // open land: nothing built, no tree, no water or mountain
    return i >= 0 && i < st.w * st.h && Wd.buildable(st, i) && !Wd.treeAt(st, i) && !st.floors[0].cells[i] && !st.floors[0].plan[i];
  }
  function setPath(st, i, level) {
    if (!canPath(st, i) || level < 0 || level >= PATHS.length || pathAt(st, i) === level) return false;
    (st.paths = st.paths || {})[i] = level; st.pathMax = Math.max(st.pathMax == null ? -1 : st.pathMax, level); return true;
  }
  function removePath(st, i) { if (pathAt(st, i) == null) return false; delete st.paths[i]; return true; }

  // ------------------------------------------------------------------ leaves: a share of the ground under broadleaf trees, growing through autumn, gone in early winter
  function leafLevel(st, biome) {
    if (biome !== Wd.TEMPERATE && biome !== Wd.TUNDRA) return 0;
    const d = (Wx.dayOf(st) % Wx.DAYS_PER_YEAR) - 120; // autumn starts on day 120 (month 8)
    if (d < 0) return 0; if (d < 45) return Math.min(1, d / 30); if (d < 52) return 1 - (d - 45) / 7; return 0;
  }
  const nearLeafTree = (st, i) => {
    const x0 = i % st.w, y0 = Math.floor(i / st.w);
    for (let dy = -LEAF_RADIUS; dy <= LEAF_RADIUS; dy++) for (let dx = -LEAF_RADIUS; dx <= LEAF_RADIUS; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      if (BROADLEAF.includes(Wd.treeAt(st, y * st.w + x))) return true;
    }
    return false;
  };
  // ------------------------------------------------------------------ what lies on a tile: 'snow' | 'leaves' | null. indoor(i): true for a tile inside a room (nothing falls there)
  function coverAt(st, i, indoor) {
    const wx = st.wx; if (!wx) return null;
    if (indoor && indoor(i)) return null;
    const g = Wd.groundAt(st, i); if (g < Wd.SAND || g > Wd.SNOWFIELD) return null;
    const b = Wd.biomeAt(st, i), snow = wx.cover && wx.cover[b] > 0, lv = leafLevel(st, b);
    if (!snow && !lv) return null;
    if (st.floors[0].cells[i] || Wd.treeAt(st, i)) return null;
    const cl = st.cleared && st.cleared[i];
    if (snow && spot(i, 1) < wx.cover[b] && !(cl && cl.k === 'snow')) return 'snow';
    if (lv && spot(i, 2) < lv && !(cl && cl.k === 'leaves') && nearLeafTree(st, i)) return 'leaves';
    return null;
  }
  // somebody walks over it, or it is swept: it is gone from that tile (snow until it snows again, leaves until next autumn)
  function clear(st, i, indoor) {
    const k = coverAt(st, i, indoor); if (!k) return null;
    (st.cleared = st.cleared || {})[i] = { k, at: st.time || 0 }; st.swept = (st.swept || 0) + 1; return k;
  }
  // once a game hour: a swept spot may get snow again after SNOW_AGAIN_HOURS of snowfall; swept leaf spots are forgotten when the leaf time is over
  function hourly(st) {
    if (!st.cleared || !st.wx) return;
    for (const key of Object.keys(st.cleared)) {
      const i = +key, c = st.cleared[i], b = Wd.biomeAt(st, i);
      if (c.k === 'snow') {
        const falling = st.wx.state[b] === Wx.PRECIP && Wx.snows(b, Wx.seasonOf(st));
        if (!(st.wx.cover[b] > 0)) delete st.cleared[i]; else if (falling && (st.time || 0) - c.at >= SNOW_AGAIN_HOURS) delete st.cleared[i];
      } else if (!leafLevel(st, b)) delete st.cleared[i];
    }
  }
  // ------------------------------------------------------------------ walking: how fast one goes over a tile (1 = normal) and what a step costs the way-finding
  // is there any snow or leaf layer at all just now (anywhere)? Most of the year there is none: then the way-finding need not look at every tile for one
  const anyCover = (st) => !!(st.wx && ((st.wx.cover && st.wx.cover.some((c) => c > 0)) || leafLevel(st, Wd.TEMPERATE) || leafLevel(st, Wd.TUNDRA)));
  function speed(st, i, indoor, cover) { // cover: false = known to be none anywhere (skips the look)
    const p = pathAt(st, i);
    let s = p != null ? PATHS[p].speed : GROUND_SPEED[Wd.groundAt(st, i)] || 1;
    const c = cover === false ? null : coverAt(st, i, indoor); if (c === 'snow') s *= SNOW_SLOWDOWN; else if (c === 'leaves') s *= LEAF_SLOWDOWN;
    return s;
  }
  // the cheapest a step can be right now (for the search's guess; the tighter, the fewer tiles it has to look at): 1 on a land without paths
  const minCost = (st) => st.pathMax != null && st.pathMax >= 0 ? 1 / PATHS[st.pathMax].speed : 1;
  const stepCost = (st, indoor) => { const cover = anyCover(st); return (i) => 1 / speed(st, i, indoor, cover); };
  const api = { PATHS, SNOW_SLOWDOWN, LEAF_SLOWDOWN, SNOW_AGAIN_HOURS, MAX_SPEED, MIN_COST, pathAt, canPath, setPath, removePath, leafLevel, anyCover, minCost, coverAt, clear, hourly, speed, stepCost };
  if (typeof module !== 'undefined') module.exports = api; else root.Ground = api;
})(typeof window !== 'undefined' ? window : globalThis);
