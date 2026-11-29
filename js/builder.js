// THE BUILDER (pure logic). The player only DRAWS a plan; the builder builds it, one block after the other (like in Warrenwick).
// State: {w, h, floors:[{plan:[], cells:[], ordered:[]}], builder:{f, x, y, timer, inv}}. plan = what the player wants, cells = what stands.
// First the player draws a DRAFT (free to change); build() turns it into an ORDER for the builder. What is ordered or built can only be
// taken away with demolish(): the builder tears it down and keeps the materials in his inventory.
(function (root) {
  const SPEED = 5;        // cells per second
  const BUILD_TIME = 0.6;  // seconds per wall / window / door block (the wall visibly rises meanwhile)
  const FURNITURE_TIME = 0.2; // furniture is simply placed
  const ERASE_TIME = 0.25;
  const REACH = 1.3;
  // what each thing is made of (placeholder amounts). Building uses what the builder carries; what he lacks costs nothing for now.
  const MATERIALS = {
    wall: { stone: 2 }, window: { wood: 1, glass: 1 }, door: { wood: 3 }, bed: { wood: 3, cloth: 2 }, chair: { wood: 1 }, table: { wood: 2 },
    stove: { iron: 3, stone: 1 }, bookshelf: { wood: 3 }, plant: { clay: 1 }, rug: { cloth: 2 }, lamp: { iron: 1, glass: 1 },
    nightstand: { wood: 2 }, wardrobe: { wood: 4 }, tub: { iron: 2, clay: 2 }, stool: { wood: 1 }, bench: { wood: 2 }, armchair: { wood: 2, cloth: 2 },
    counter: { wood: 2, stone: 1 }, sink: { wood: 2, stone: 1, iron: 1 }, barrel: { wood: 2, iron: 1 }, chest: { wood: 2, iron: 1 },
    candle: { wax: 1, iron: 1 }, fireplace: { stone: 4 }, vase: { clay: 2 }, clock: { wood: 3, iron: 1, glass: 1 },
  };
  const materialsOf = (c) => MATERIALS[c.t === 'item' ? c.kind : c.t] || {};
  const copy = (c) => c ? { t: c.t, kind: c.kind } : null;

  function newState(w, h, nfloors) {
    const floors = [];
    for (let i = 0; i < nfloors; i++) floors.push({ w, h, plan: new Array(w * h).fill(null), cells: new Array(w * h).fill(null), ordered: new Array(w * h).fill(false) });
    return { w, h, floors, builder: { f: 0, x: 1, y: 1, timer: 0, inv: {} }, work: null, events: [] };
  }

  // how long the builder works on this change
  function workTime(plan) { return !plan ? ERASE_TIME : plan.t === 'item' ? FURNITURE_TIME : BUILD_TIME; }

  function same(a, b) { return (a ? a.t + (a.kind || '') : '') === (b ? b.t + (b.kind || '') : ''); }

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

  // free, or the very same thing again; in the draft a wall, window or door may replace one another
  function canPlace(st, f, x, y, cell) {
    const anchor = y * st.w + x, plan = st.floors[f].plan;
    return footprint(cell, x, y).every(([tx, ty]) => {
      if (tx < 0 || ty < 0 || tx >= st.w || ty >= st.h) return false;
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

  function differences(st) {
    const out = [];
    st.floors.forEach((fl, f) => {
      for (let i = 0; i < fl.plan.length; i++) if (!same(fl.plan[i], fl.cells[i])) out.push({ f, x: i % st.w, y: Math.floor(i / st.w), i });
    });
    return out;
  }
  // the builder's open jobs: ordered and not done
  function pending(st) { return differences(st).filter((p) => st.floors[p.f].ordered[p.i]); }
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
    const i = fixed(st, f, x, y); if (i < 0) return null;
    const fl = st.floors[f];
    if (fl.cells[i] && fl.plan[i]) { fl.plan[i] = null; fl.ordered[i] = true; return 'marked'; }
    if (!canCancel) return null;
    fl.plan[i] = copy(fl.cells[i]); fl.ordered[i] = false;
    return 'cancelled';
  }

  // where the builder stands for a job: NEXT to the block (in front of it, else beside it, else behind it), never on a wall, window or door
  function standSpot(st, job) {
    const fl = st.floors[job.f];
    const solid = (x, y) => { const i = y * st.w + x; const c = fl.cells[i], p = fl.ordered[i] ? fl.plan[i] : null; return (c && c.t !== 'item') || (p && p.t !== 'item'); };
    for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -1], [0, 2], [0, -2]]) {
      const x = job.x + dx, y = job.y + dy;
      if (x >= 0 && y >= 0 && x < st.w && y < st.h && !solid(x, y)) return { x, y };
    }
    return { x: job.x, y: job.y };
  }

  // the next job: on his own floor the nearest, else the nearest on another floor
  function nextJob(st) {
    const b = st.builder;
    let best = null, bd = Infinity;
    for (const p of pending(st)) {
      const s = standSpot(st, p), d = Math.hypot(s.x - b.x, s.y - b.y) + (p.f === b.f ? 0 : 100 + Math.abs(p.f - b.f) * 10);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // the builder works dt seconds; returns the job he is on (or null)
  function step(st, dt) {
    const b = st.builder;
    const job = nextJob(st);
    if (!job) { b.timer = 0; st.work = null; return null; }
    const key = job.f + ':' + job.i + ':' + (st.floors[job.f].plan[job.i] ? 'build' : 'demolish');
    if (b.job !== key) { b.job = key; b.timer = 0; }
    if (job.f !== b.f) { b.f = job.f; } // (stairs are taken for granted in this proof of concept)
    const spot = standSpot(st, job), dx = spot.x - b.x, dy = spot.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d > REACH) {
      const k = Math.min(1, SPEED * dt / d);
      b.x += dx * k; b.y += dy * k;
      b.timer = 0; st.work = null;
      return job;
    }
    b.x = spot.x; b.y = spot.y; // arrived: he stands exactly on his spot
    const fl = st.floors[job.f];
    const need = workTime(fl.plan[job.i]);
    b.timer += dt;
    st.work = { f: job.f, i: job.i, x: job.x, y: job.y, p: Math.min(1, b.timer / need), cell: fl.plan[job.i], erase: !fl.plan[job.i] }; // for the building animation
    if (b.timer >= need) {
      b.timer = 0;
      const old = fl.cells[job.i], inv = b.inv || (b.inv = {});
      fl.cells[job.i] = copy(fl.plan[job.i]); // ONE block at a time
      fl.ordered[job.i] = false;
      if (old) for (const [m, n] of Object.entries(materialsOf(old))) inv[m] = (inv[m] || 0) + n; // torn down: he keeps the materials
      if (fl.cells[job.i]) for (const [m, n] of Object.entries(materialsOf(fl.cells[job.i]))) if (inv[m]) { inv[m] = Math.max(0, inv[m] - n); if (!inv[m]) delete inv[m]; }
      st.events.push({ f: job.f, i: job.i, cell: fl.cells[job.i] });
      st.work = null;
    }
    return job;
  }

  const api = { MATERIALS, drafts, build, demolish, footprint, occupant, canPlace, standSpot, newState, draw, pending, nextJob, step, workTime, BUILD_TIME, FURNITURE_TIME };
  if (typeof module !== 'undefined') module.exports = api; else root.Builder = api;
})(typeof window !== 'undefined' ? window : globalThis);
