// THE BUILDER (pure logic). The player only DRAWS a plan; the builder builds it, one block after the other (like in Warrenwick).
// State: {w, h, floors:[{plan:[], cells:[], ordered:[]}], builder:{f, x, y, timer, inv}}. plan = what the player wants, cells = what stands.
// First the player draws a DRAFT (free to change); build() turns it into an ORDER for the builder. What is ordered or built can only be
// taken away with demolish(): the builder tears it down and keeps the materials in his inventory.
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const S = typeof module !== 'undefined' ? require('./search.js') : root.Search;
  const Gr = typeof module !== 'undefined' ? require('./ground.js') : root.Ground;
  let indoorNow = null; // (set by step(): which tiles are inside rooms, for snow and leaves)
  const NEARBY = 12000, FAR = 160000, AROUND = 14, SHUT = 2500; // how many tiles a search may look at; how far around a new block is checked; a shut-in place is smaller than this
  // THE MAP IS BIG AND MOSTLY EMPTY: plan, cells and ordered are sparse lists, only tiles with something on them take room
  const used = (list) => Object.keys(list).map(Number).filter((i) => list[i]);
  const put = (list, i, v) => { if (v) list[i] = v; else delete list[i]; };
  const FELL_TIME = 1.2;   // seconds to fell a tree
  const SPEED = 5;        // cells per second
  const BUILD_TIME = 0.6;  // seconds per wall / window / door block (the wall visibly rises meanwhile)
  const FURNITURE_TIME = 0.2; // furniture is simply placed
  const ERASE_TIME = 0.25;
  // what each thing is made of (placeholder amounts). Building uses what the builder carries; what he lacks costs nothing for now.
  const MATERIALS = {
    bridge: { wood: 2 }, wall: { stone: 2 }, window: { wood: 1, glass: 1 }, door: { wood: 3 }, bed: { wood: 3, cloth: 2 }, chair: { wood: 1 }, table: { wood: 2 },
    stove: { iron: 3, stone: 1 }, bookshelf: { wood: 3 }, plant: { clay: 1 }, rug: { cloth: 2 }, lamp: { iron: 1, glass: 1 },
    nightstand: { wood: 2 }, wardrobe: { wood: 4 }, tub: { iron: 2, clay: 2 }, toilet: { clay: 2, iron: 1 }, shower: { iron: 2, glass: 1 }, stool: { wood: 1 }, bench: { wood: 2 }, armchair: { wood: 2, cloth: 2 },
    counter: { wood: 2, stone: 1 }, sink: { wood: 2, stone: 1, iron: 1 }, barrel: { wood: 2, iron: 1 }, chest: { wood: 2, iron: 1 },
    house: { wood: 3 }, farm: { wood: 3 }, kitchen: { wood: 3, iron: 1 }, townhall: { wood: 5 }, tavernbar: { wood: 4, iron: 1 },
    candle: { candle: 1 }, fireplace: { stone: 4 }, vase: { clay: 2 }, clock: { wood: 3, iron: 1, glass: 1 },
    sawmill: { log: 4 }, glassblower: { wood: 3, stone: 2 }, smeltery: { stone: 6 }, weaver: { wood: 4 }, dyer: { wood: 4, stone: 1 }, laundry: { wood: 4, iron: 1 }, warehouse: { wood: 6, stone: 2 }, shop: { wood: 5, glass: 1 }, florist: { wood: 3 }, baker: { wood: 3, stone: 2 }, planter: { wood: 4 }, shepherd: { wood: 4 }, cowboy: { wood: 4 }, chickenherder: { wood: 4 }, swineherder: { wood: 4 }, fisherman: { wood: 4 }, beekeeper: { wood: 4 }, hospital: { wood: 4, stone: 3 }, alchemist: { wood: 3, stone: 2 }, lumberjack: { wood: 3 }, blacksmith: { wood: 4, stone: 3 }, miner: { wood: 3, stone: 2 }, // (the work blocks where the player crafts; the sawmill is built of logs, so the first planks can be made)
  };
  // GOODS: "wood" is planks. Trees give LOGS; they go to the player's bag (st.me.inv), the sawmill turns them into planks. With st.strict the builder
  // only builds what he has the materials for (the game sets it; plain logic tests build for free): they come from the player (js/goods.js).
  const materialsOf = (c, st) => { // (creative mode can scale the costs: tuning.js build.costPct)
    const base = MATERIALS[c.t === 'item' ? c.kind : c.t] || {}, pct = st && st.tuning && st.tuning['build.costPct'] != null ? st.tuning['build.costPct'] : 100; if (pct === 100) return base;
    const out = {}; for (const [m, n] of Object.entries(base)) { const v = pct === 0 ? 0 : Math.max(1, Math.round(n * pct / 100)); if (v) out[m] = v; } return out;
  };
  const copy = (c) => c ? { t: c.t, kind: c.kind } : null;

  function newState(w, h, nfloors) {
    const floors = [];
    for (let i = 0; i < nfloors; i++) floors.push({ w, h, plan: [], cells: [], ordered: [], after: {} }); // after[to] = from: a moved thing is set down only once it is taken away at "from"
    return { w, h, floors, builder: { f: 0, x: 1, y: 1, timer: 0, inv: {} }, work: null, events: [], chop: {}, felled: {}, flat: {} };
  }

  // how long the builder works on this change
  function workTime(plan) { return !plan ? ERASE_TIME : plan.t === 'item' ? FURNITURE_TIME : BUILD_TIME; }

  function same(a, b) { return a === b || (!a && !b) || (!!a && !!b && a.t === b.t && a.kind === b.kind); }

  // COLLISION: every tile holds one thing. A bed is two tiles long: it is stored on its foot tile and also fills the tile north of it (the head).
  const isBed = (c) => !!c && c.t === 'item' && c.kind === 'bed';
  function footprint(cell, x, y) { return isBed(cell) ? [[x, y], [x, y - 1]] : [[x, y]]; }

  // index of the thing in a grid (plan or cells) that fills this tile, or -1
  function occ(st, grid, x, y) {
    const i = y * st.w + x;
    if (grid[i]) return i;
    if (y + 1 < st.h && isBed(grid[i + st.w])) return i + st.w;
    return -1;
  }
  const occupant = (st, f, x, y) => occ(st, st.floors[f].plan, x, y);

  // index of what is BUILT or ORDERED on this tile (it cannot be changed by drawing any more), or -1
  function fixed(st, f, x, y) {
    const fl = st.floors[f], c = occ(st, fl.cells, x, y);
    if (c >= 0) return c;
    const p = occ(st, fl.plan, x, y);
    return p >= 0 && fl.ordered[p] ? p : -1;
  }

  function groundFits(st, i, cell) { return cell.t === 'bridge' ? Wd.isWater(Wd.groundAt(st, i)) : Wd.buildable(st, i); }

  // free, or the very same thing again; in the draft a wall, window or door may replace one another
  function canPlace(st, f, x, y, cell) {
    const anchor = y * st.w + x, plan = st.floors[f].plan;
    return footprint(cell, x, y).every(([tx, ty]) => {
      if (tx < 0 || ty < 0 || tx >= st.w || ty >= st.h) return false;
      if (!groundFits(st, ty * st.w + tx, cell)) return false;
      const fx = fixed(st, f, tx, ty);
      if (fx >= 0) return fx === anchor && same(plan[anchor], cell);
      const o = occupant(st, f, tx, ty);
      if (o < 0) return true;
      if (o !== anchor) return false;
      return same(plan[o], cell) || (plan[o].t !== 'item' && cell.t !== 'item');
    });
  }

  // change the DRAFT: draw a thing (null = delete whatever is drawn on the tile). Returns false if not possible.
  function draw(st, f, x, y, cell) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return false;
    const plan = st.floors[f].plan;
    if (!cell) {
      if (fixed(st, f, x, y) >= 0) return false;
      const o = occupant(st, f, x, y); if (o >= 0) plan[o] = null; return true;
    }
    if (!canPlace(st, f, x, y, cell)) return false;
    plan[y * st.w + x] = copy(cell);
    return true;
  }

  // the open move that tile index i belongs to (as the old or the new place), or null
  function moveOf(fl, i) {
    for (const [to, from] of Object.entries(fl.after || {})) if (+to === i || from === i) return { to: +to, from };
    return null;
  }
  function cancelMove(fl, m) {
    fl.plan[m.to] = null; fl.ordered[m.to] = false;
    fl.plan[m.from] = copy(fl.cells[m.from]); fl.ordered[m.from] = false;
    delete fl.after[m.to];
  }

  // MOVE: only furniture can be moved. The index of the piece that can be picked up on this tile, or -1
  function movable(st, f, x, y) {
    const i = occupant(st, f, x, y), p = i >= 0 ? st.floors[f].plan[i] : null;
    return p && p.t === 'item' ? i : -1;
  }

  // would the piece at index "from" fit on (x, y)? (its own old place does not count as taken, nor does it when taking a move back)
  function canMove(st, f, from, x, y) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return false;
    const fl = st.floors[f], cell = fl.plan[from], to = y * st.w + x;
    if (!cell || cell.t !== 'item') return false;
    if (to === from || (fl.after || {})[from] === to) return true;
    const keep = [fl.plan[from], fl.cells[from], fl.ordered[from]];
    fl.plan[from] = null; fl.cells[from] = null; fl.ordered[from] = false;
    const ok = canPlace(st, f, x, y, cell) && !(fl.plan[to] && same(fl.plan[to], cell));
    [fl.plan[from], fl.cells[from], fl.ordered[from]] = keep;
    return ok;
  }

  // A drawn piece (or an order not built yet) moves at once. A built piece is carried by the builder: he takes it away, then sets it
  // down at the new place (the materials go through his inventory, so nothing is gained or lost). No "Build" is needed.
  function move(st, f, from, x, y) {
    if (!canMove(st, f, from, x, y)) return false;
    const fl = st.floors[f], to = y * st.w + x, cell = copy(fl.plan[from]);
    if (to === from) return true;
    fl.after = fl.after || {};
    if (fl.after[from] === to) { cancelMove(fl, { to: from, from: to }); return true; } // carried back before the builder was there
    if (fl.cells[from]) { // built
      fl.plan[from] = null; fl.ordered[from] = true;
      fl.plan[to] = cell; fl.ordered[to] = true; fl.after[to] = from;
    } else {
      const ordered = fl.ordered[from];
      fl.plan[from] = null; fl.ordered[from] = false;
      fl.plan[to] = cell; fl.ordered[to] = ordered;
      if (fl.after[from] != null) { fl.after[to] = fl.after[from]; delete fl.after[from]; }
    }
    return true;
  }

  const differ = (st, f, i) => !same(st.floors[f].plan[i], st.floors[f].cells[i]);
  const entry = (st, f, i) => ({ f, x: i % st.w, y: Math.floor(i / st.w), i });
  function differences(st) {
    const out = [];
    st.floors.forEach((fl, f) => { for (const i of new Set([...used(fl.plan), ...used(fl.cells)])) if (differ(st, f, i)) out.push(entry(st, f, i)); });
    return out;
  }
  // the builder's open jobs: ordered and not done, and the trees marked for felling
  function pending(st) {
    const out = [];
    st.floors.forEach((fl, f) => { for (const i of used(fl.ordered)) if (differ(st, f, i)) out.push(entry(st, f, i)); });
    for (const k of Object.keys(st.chop || {})) { const i = +k; out.push({ f: 0, x: i % st.w, y: Math.floor(i / st.w), i, chop: true }); }
    return out;
  }
  // a tree standing where this job wants to build (index), or -1: it has to be felled first
  function treeInTheWay(st, job) {
    const plan = job.f === 0 ? st.floors[0].plan[job.i] : null;
    if (!plan) return -1;
    for (const [x, y] of footprint(plan, job.x, job.y)) if (Wd.treeAt(st, y * st.w + x)) return y * st.w + x;
    return -1;
  }
  function fell(st, i) {
    const me = st.me || (st.me = { inv: {} }), logs = Wd.WOOD[Wd.treeAt(st, i)];
    if (logs) { me.inv = me.inv || {}; me.inv.log = (me.inv.log || 0) + logs; }
    Wd.treeAt(st, i); st.land.tree[i] = 0; st.felled[i] = 1; delete st.chop[i];
    st.events.push({ f: 0, i, cell: null, felled: true });
  }
  // what is drawn but not yet ordered
  function drafts(st) { return differences(st).filter((p) => !st.floors[p.f].ordered[p.i]); }

  // "Build": the whole draft becomes the builder's order
  function build(st) {
    const list = drafts(st);
    for (const p of list) st.floors[p.f].ordered[p.i] = true;
    return list.length;
  }

  // "Demolish": a standing thing is marked for the builder; an order that is not built yet is cancelled. With canCancel a second
  // tap takes the mark back. Returns 'marked', 'cancelled', or null (nothing built or ordered here).
  function demolish(st, f, x, y, canCancel) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return null;
    const i = fixed(st, f, x, y);
    if (i < 0) { // nothing built or ordered here: a tree can be marked for felling
      const t = y * st.w + x;
      if (f !== 0 || !Wd.treeAt(st, t) || occupant(st, f, x, y) >= 0) return null;
      if (!st.chop[t]) { st.chop[t] = 1; return 'marked'; }
      if (!canCancel) return null;
      delete st.chop[t]; return 'cancelled';
    }
    const fl = st.floors[f], link = moveOf(fl, i);
    if (fl.cells[i] && fl.plan[i]) { fl.plan[i] = null; fl.ordered[i] = true; return 'marked'; }
    if (!canCancel) return null;
    if (link) { cancelMove(fl, link); return 'cancelled'; } // either end of an open move: it stays where it was
    fl.plan[i] = copy(fl.cells[i]); fl.ordered[i] = false;
    return 'cancelled';
  }

  // THE BUILDER'S WAY. He walks like everybody else: round walls, trees, rock and water, through doors and over bridges. He works on a
  // block from a tile next to it. NEIGHBOURS first (in front, beside, behind); two tiles away only if nothing is between.
  const REACHES = [[0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -1], [-1, -1], [1, -1], [0, 2], [0, -2]];

  // from which tiles can the block at index "t" be worked on? [[tile, how good (0 = best)]]
  function spotsFor(st, f, job, t) {
    const x = t % st.w, y = Math.floor(t / st.w), fl = st.floors[f], out = [];
    const own = new Set([t]), cell = job.chop ? null : fl.plan[job.i] || fl.cells[job.i];
    if (cell && t === job.i) for (const [fx, fy] of footprint(cell, x, y)) own.add(fy * st.w + fx);
    REACHES.forEach(([dx, dy], rank) => {
      const sx = x + dx, sy = y + dy, k = sy * st.w + sx;
      if (sx < 0 || sy < 0 || sx >= st.w || sy >= st.h || own.has(k)) return;
      let over = -1; // two tiles away: the tile between, over which he works, has to stay free
      if (Math.abs(dy) === 2) { const between = (y + dy / 2) * st.w + x; if (!own.has(between)) { if (Wd.blocked(st, between, null, f)) return; over = between; } }
      const ordered = fl.ordered[k] && Wd.blocksWay(fl.plan[k]); // (better not on a tile where something will stand)
      out.push([k, rank + (ordered ? 100 : 0), over]);
    });
    return out;
  }

  // the square around a new block: whatever leads out of it leads away
  function surroundings(st, closed) {
    let x0 = st.w, y0 = st.h, x1 = 0, y1 = 0;
    for (const i of closed) { const x = i % st.w, y = Math.floor(i / st.w); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return [Math.max(0, x0 - AROUND), Math.max(0, y0 - AROUND), Math.min(st.w - 1, x1 + AROUND), Math.min(st.h - 1, y1 + AROUND)];
  }
  // what can be walked to from "from" inside that square, with the tiles "closed" built up?
  function walkAround(st, f, from, closed, box) {
    const w = st.w, seen = new Set([from]), queue = [from];
    let outside = false;
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n], x = i % w, y = Math.floor(i / w);
      if (x <= box[0] || y <= box[1] || x >= box[2] || y >= box[3]) outside = true;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const k = ny * w + nx;
        if (nx < box[0] || ny < box[1] || nx > box[2] || ny > box[3]) continue;
        if (!seen.has(k) && !(closed && closed.has(k)) && !Wd.blocked(st, k, null, f)) { seen.add(k); queue.push(k); }
      }
    }
    return { seen, outside };
  }
  // may the block "closed" be put up from the tile "from"? Not if he would wall himself in, and not if another job, which he can get
  // to now, would be cut off by it (say, a stove right behind the door before the room is furnished)
  function keepsOpen(st, f, from, closed, job, spots) {
    const box = surroundings(st, closed);
    if (from % st.w < box[0] || from % st.w > box[2]) return true;
    const before = walkAround(st, f, from, null, box), after = walkAround(st, f, from, closed, box);
    if (before.outside && !after.outside) return false;
    return spots.every((o) => o.job === job || !o.tiles.some(([k]) => before.seen.has(k)) || o.tiles.some(([k, over]) => after.seen.has(k) && !closed.has(k) && !closed.has(over)));
  }

  // the jobs he could do now: a moved thing is set down only after it was taken away at its old place
  const waitsFor = (st, p) => { const fl = st.floors[p.f], wait = (fl.after || {})[p.i]; return wait != null && fl.cells[wait]; };
  const open = (st) => pending(st).filter((p) => !waitsFor(st, p));

  // does he carry what this job costs? (only a job that BUILDS costs something; tearing down and felling are free)
  function affordable(st, job) {
    if (!st.strict || job.chop) return true;
    const p = st.floors[job.f].plan[job.i];
    if (!p) return true;
    const inv = st.builder.inv || {};
    return Object.entries(materialsOf(p, st)).every(([m, n]) => (inv[m] || 0) >= n);
  }
  // what the open building jobs lack (good -> how many): costs, less what he carries and what the tearing down in the queue gives back
  function lacking(st) {
    const need = {}, inv = st.builder.inv || {};
    for (const job of pending(st)) {
      if (job.chop) continue;
      const fl = st.floors[job.f], p = fl.plan[job.i], c = fl.cells[job.i];
      if (p) for (const [m, n] of Object.entries(materialsOf(p, st))) need[m] = (need[m] || 0) + n;
      if (c) for (const [m, n] of Object.entries(materialsOf(c, st))) need[m] = (need[m] || 0) - n;
    }
    const out = {};
    for (const [m, n] of Object.entries(need)) { const short = n - (inv[m] || 0); if (short > 0) out[m] = short; }
    return out;
  }

  // the next job: the one with the shortest WAY. {job, f, spot, path} or null if none can be reached
  function plan(st, jobs, here) {
    const b = st.builder, w = st.w, hx = here % w, hy = Math.floor(here / w);
    const away = (j) => Math.abs(j.x - hx) + Math.abs(j.y - hy);
    const floors = [...new Set(jobs.map((j) => j.f))].sort((a, c) => Math.abs(a - b.f) - Math.abs(c - b.f));
    for (const f of floors) { // (stairs are taken for granted: first his own floor)
      const at = new Map(), spots = []; // tile -> the jobs that can be done from there; and for every job its tiles
      const list = jobs.filter((j) => j.f === f).sort((a, c) => away(a) - away(c)).slice(0, 300); // (the closest ones are enough to choose from)
      for (const job of list) {
        const tree = job.chop ? job.i : treeInTheWay(st, job), t = tree >= 0 ? tree : job.i, tiles = spotsFor(st, f, job, t);
        spots.push({ job, tiles: tiles.map((o) => [o[0], o[2]]) });
        for (const [k, rank] of tiles) { if (!at.has(k)) at.set(k, []); at.get(k).push({ job, t, tree, rank }); }
      }
      let second = null, last = null, chosen = null; // second best: cuts nothing off, but he stands where something will be; last: only if nothing else is left
      const judge = (i) => { // may he work from tile i? remembers the second and last best
        const here_ = at.get(i);
        if (!here_) return false;
        here_.sort((a, c) => a.rank - c.rank);
        for (const o of here_) {
          if (second && last && o.rank >= 100) continue; // (only a good tile can still be better than what is known)
          const p = o.tree < 0 && st.floors[f].plan[o.job.i];
          const closed = p && Wd.blocksWay(p) ? new Set(footprint(p, o.job.x, o.job.y).map(([fx, fy]) => fy * w + fx)) : null;
          const good = !closed || keepsOpen(st, f, i, closed, o.job, spots);
          if (good && o.rank < 100) { chosen = { o, spot: i }; return true; }
          if (good) { if (!second) second = { o, spot: i }; } else if (!last) last = { o, spot: i };
        }
        return false;
      };
      const walk = (k) => !Wd.blocked(st, k, null, f);
      const cost = Gr.stepCost(st, indoorNow); // (he walks like everybody: paths are cheap, snow and leaves dear)
      let result = S.search(w, st.h, here, walk, judge, NEARBY, undefined, cost, Gr.minCost(st));
      if (!chosen && !second && !last && list.length) { // far off: aimed at the closest job that is not shut in
        // (seen from the job: a place with only a few tiles round it and him not among them cannot be walked to from anywhere)
        const shutIn = (tiles) => tiles.every(([k]) => { if (!walk(k)) return true; const r = S.search(w, st.h, k, walk, (t) => t === here, SHUT); return r.found < 0 && r.prev.size < SHUT; });
        const open_ = spots.slice(0, 8).find((o) => !shutIn(o.tiles));
        if (open_) result = S.search(w, st.h, here, walk, judge, FAR, open_.job.y * w + open_.job.x, cost, Gr.minCost(st));
      }
      const pick = chosen || second || last;
      if (pick) return { job: pick.o.job, f, spot: pick.spot, path: S.pathTo(result.prev, pick.spot) || [] };
    }
    return null;
  }

  // Only TREES between him and the work? Then he cuts his way: the first tree on the shortest way through the wood is to be felled.
  // (Walls, water and rock stay what they are.) Returns that tree's index, or -1.
  function treeToClear(st, jobs, here) {
    if (!st.land) return -1;
    const w = st.w, f = 0, at = new Set(), hx = here % w, hy = Math.floor(here / w);
    const list = jobs.filter((j) => j.f === f).sort((a, c) => Math.abs(a.x - hx) + Math.abs(a.y - hy) - Math.abs(c.x - hx) - Math.abs(c.y - hy)).slice(0, 40);
    if (!list.length) return -1;
    for (const job of list) {
      const tree = job.chop ? job.i : treeInTheWay(st, job);
      for (const [k] of spotsFor(st, f, job, tree >= 0 ? tree : job.i)) at.add(k);
    }
    const passes = (k) => { if (!Wd.treeAt(st, k)) return !Wd.blocked(st, k, null, f); const kept = st.land.tree[k]; st.land.tree[k] = 0; const free = !Wd.blocked(st, k, null, f); st.land.tree[k] = kept; return free; };
    const result = S.search(w, st.h, here, passes, (k) => at.has(k), NEARBY * 2, list[0].y * w + list[0].x);
    if (result.found < 0) return -1;
    let first = -1;
    for (let k = result.found; k !== -1; k = result.prev.get(k)) if (Wd.treeAt(st, k)) first = k; // (the one nearest to him: he stands in front of it)
    return first;
  }

  // somebody put something where he stands (or an old save left him in a wall or the water): onto the nearest free tile
  function stepOut(st, f, here) {
    const k = S.nearestTile(st.w, st.h, here, (i) => Wd.standable(st, i, f));
    return k < 0 ? here : k;
  }

  // the builder works dt seconds; returns the job he is on (or null). st.stuck = how many jobs are left that he cannot get to
  function step(st, dt, indoor) {
    indoorNow = indoor || null; const b = st.builder, w = st.w;
    const all = open(st), jobs = st.strict ? all.filter((j) => affordable(st, j)) : all;
    st.unaffordable = all.length - jobs.length; // (jobs that wait for material)
    if (!jobs.length) { b.timer = 0; b.aim = null; b.path = []; st.work = null; st.stuck = 0; return null; }
    const here = Math.round(b.y) * w + Math.round(b.x);
    if (Wd.blocked(st, here, null, b.f)) { const k = stepOut(st, b.f, here); b.x = k % w; b.y = Math.floor(k / w); b.aim = null; b.path = []; return null; }
    let job = b.aim && jobs.find((j) => j.f === b.aim.f && j.i === b.aim.i);
    if (job && ((b.path.length && Wd.blocked(st, b.path[0], null, b.f)) || Wd.blocked(st, b.aim.spot, null, b.f))) job = null; // the way changed
    if (!job) {
      const signature = jobs.map((j) => j.f + ':' + j.i).join(',') + '|' + here;
      if (b.wait > 0 && b.gaveUp === signature) { b.wait -= dt; st.work = null; return null; } // (nothing has changed: look again in a moment)
      const found = plan(st, jobs, here);
      if (!found) {
        const wood = treeToClear(st, jobs, here);
        if (wood >= 0 && !st.chop[wood]) { st.chop[wood] = 1; b.aim = null; b.path = []; st.work = null; st.stuck = 0; return null; } b.aim = null; b.path = []; b.timer = 0; b.wait = 1; b.gaveUp = signature; st.work = null; st.stuck = jobs.length; return null; }
      job = found.job; b.aim = { f: found.f, i: job.i, spot: found.spot };
      b.path = found.path;
      if (b.x !== Math.round(b.x) || b.y !== Math.round(b.y)) b.path.unshift(here); // (back to the middle of the tile first: no corners are cut)
      if (found.f !== b.f) b.f = found.f;
    }
    st.stuck = 0;
    // walk, tile by tile
    if (b.path.length) {
      let left = SPEED * dt;
      while (left > 0 && b.path.length) {
        const k = b.path[0], tx = k % w, ty = Math.floor(k / w), d = Math.abs(tx - b.x) + Math.abs(ty - b.y), fast = Gr.speed(st, k, indoorNow), need = d / fast; // (a path is faster, snow and leaves slower: the same for him as for every resident)
        if (need <= left) { Gr.clear(st, k, indoorNow); b.x = tx; b.y = ty; left -= need; b.path.shift(); } else { const run = left * fast; if (b.x !== tx) b.x += Math.sign(tx - b.x) * Math.min(run, Math.abs(tx - b.x)); else b.y += Math.sign(ty - b.y) * Math.min(run, Math.abs(ty - b.y)); left = 0; }
      }
      b.timer = 0; st.work = null;
      return job;
    }
    const tree = job.chop ? job.i : treeInTheWay(st, job);
    const key = job.f + ':' + job.i + ':' + (tree >= 0 ? 'fell ' + tree : st.floors[job.f].plan[job.i] ? 'build' : 'demolish');
    if (b.job !== key) { b.job = key; b.timer = 0; }
    const fl = st.floors[job.f];
    if (tree >= 0) { // first the tree
      b.timer += dt;
      st.work = { f: 0, i: tree, x: tree % st.w, y: Math.floor(tree / st.w), p: Math.min(1, b.timer / FELL_TIME), cell: null, erase: false, fell: true };
      if (b.timer >= FELL_TIME) { b.timer = 0; fell(st, tree); st.work = null; b.aim = null; }
      return job;
    }
    const need = workTime(fl.plan[job.i]);
    b.timer += dt;
    st.work = { f: job.f, i: job.i, x: job.x, y: job.y, p: Math.min(1, b.timer / need), cell: fl.plan[job.i], erase: !fl.plan[job.i] }; // for the building animation
    if (b.timer >= need) {
      b.timer = 0; b.aim = null;
      const old = fl.cells[job.i], inv = b.inv || (b.inv = {});
      put(fl.cells, job.i, copy(fl.plan[job.i])); // ONE block at a time
      if (!fl.plan[job.i]) delete fl.plan[job.i];
      delete fl.ordered[job.i];
      if (fl.after) { delete fl.after[job.i]; if (!fl.cells[job.i]) for (const k of Object.keys(fl.after)) if (fl.after[k] === job.i) delete fl.after[k]; }
      if (old) for (const [m, n] of Object.entries(materialsOf(old, st))) inv[m] = (inv[m] || 0) + n; // torn down: he keeps the materials
      if (fl.cells[job.i]) for (const [m, n] of Object.entries(materialsOf(fl.cells[job.i], st))) if (inv[m]) { inv[m] = Math.max(0, inv[m] - n); if (!inv[m]) delete inv[m]; }
      st.events.push({ f: job.f, i: job.i, cell: fl.cells[job.i] });
      st.work = null;
    }
    return job;
  }

  // SAVING: only what is there is written
  function pack(st) {
    const floors = st.floors.map((fl) => {
      const some = (list) => { const o = {}; for (const i of used(list)) o[i] = list[i]; return o; };
      return Object.assign({}, fl, { plan: some(fl.plan), cells: some(fl.cells), ordered: used(fl.ordered) });
    });
    return Object.assign({}, st, { packed: true, floors, land: undefined, events: [], work: null });
  }
  function unpack(s) {
    if (!s.packed) return s;
    for (const fl of s.floors) {
      const full = (o) => { const list = []; for (const [i, v] of Object.entries(o)) if (v) list[+i] = v; return list; };
      const ordered = []; for (const i of fl.ordered) ordered[i] = true;
      fl.plan = full(fl.plan); fl.cells = full(fl.cells); fl.ordered = ordered; fl.after = fl.after || {};
    }
    delete s.packed; s.events = []; s.work = null; s.builder.aim = null; s.builder.path = [];
    return s;
  }
  const api = { FELL_TIME, fell, lacking, affordable, materialsOf, pack, unpack, MATERIALS, movable, canMove, move, drafts, build, demolish, footprint, occupant, canPlace, newState, draw, pending, step, workTime, BUILD_TIME, FURNITURE_TIME };
  if (typeof module !== 'undefined') module.exports = api; else root.Builder = api;
})(typeof window !== 'undefined' ? window : globalThis);
