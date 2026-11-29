// THE BUILDER (pure logic). The player only DRAWS a plan; the builder builds it, one block after the other (like in Warrenwick).
// State: {w, h, floors:[{plan:[], cells:[]}], builder:{f, x, y, timer}}. plan = what the player wants, cells = what stands.
(function (root) {
  const SPEED = 5;        // cells per second
  const BUILD_TIME = 0.6;  // seconds per wall / window / door block (the wall visibly rises meanwhile)
  const FURNITURE_TIME = 0.2; // furniture is simply placed
  const ERASE_TIME = 0.25;
  const REACH = 1.3;

  function newState(w, h, nfloors) {
    const floors = [];
    for (let i = 0; i < nfloors; i++) floors.push({ w, h, plan: new Array(w * h).fill(null), cells: new Array(w * h).fill(null) });
    return { w, h, floors, builder: { f: 0, x: 1, y: 1, timer: 0 }, work: null, events: [] };
  }

  // how long the builder works on this change
  function workTime(plan) { return !plan ? ERASE_TIME : plan.t === 'item' ? FURNITURE_TIME : BUILD_TIME; }

  function same(a, b) { return (a ? a.t + (a.kind || '') : '') === (b ? b.t + (b.kind || '') : ''); }

  // COLLISION: every tile holds one thing. A bed is two tiles long: it is stored on its foot tile and also fills the tile north of it (the head).
  const isBed = (c) => !!c && c.t === 'item' && c.kind === 'bed';
  function footprint(cell, x, y) { return isBed(cell) ? [[x, y], [x, y - 1]] : [[x, y]]; }

  // index (in the plan) of the thing that fills this tile, or -1
  function occupant(st, f, x, y) {
    const plan = st.floors[f].plan, i = y * st.w + x;
    if (plan[i]) return i;
    if (y + 1 < st.h && isBed(plan[i + st.w])) return i + st.w;
    return -1;
  }

  // free, or the very same thing again; a wall, window or door may replace one another
  function canPlace(st, f, x, y, cell) {
    const anchor = y * st.w + x, plan = st.floors[f].plan;
    return footprint(cell, x, y).every(([tx, ty]) => {
      if (tx < 0 || ty < 0 || tx >= st.w || ty >= st.h) return false;
      const o = occupant(st, f, tx, ty);
      if (o < 0) return true;
      if (o !== anchor) return false;
      return same(plan[o], cell) || (plan[o].t !== 'item' && cell.t !== 'item');
    });
  }

  // what to draw: set the plan of a cell (null = delete whatever fills the tile). Returns false if there is no room for it.
  function draw(st, f, x, y, cell) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return false;
    const plan = st.floors[f].plan;
    if (!cell) { const o = occupant(st, f, x, y); if (o >= 0) plan[o] = null; return true; }
    if (!canPlace(st, f, x, y, cell)) return false;
    plan[y * st.w + x] = { t: cell.t, kind: cell.kind };
    return true;
  }

  function pending(st) {
    const out = [];
    st.floors.forEach((fl, f) => {
      for (let i = 0; i < fl.plan.length; i++) if (!same(fl.plan[i], fl.cells[i])) out.push({ f, x: i % st.w, y: Math.floor(i / st.w), i });
    });
    return out;
  }

  // where the builder stands for a job: NEXT to the block (in front of it, else beside it, else behind it), never on a wall, window or door
  function standSpot(st, job) {
    const fl = st.floors[job.f];
    const solid = (x, y) => { const i = y * st.w + x; const c = fl.cells[i], p = fl.plan[i]; return (c && c.t !== 'item') || (p && p.t !== 'item'); };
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
      fl.cells[job.i] = fl.plan[job.i] ? { t: fl.plan[job.i].t, kind: fl.plan[job.i].kind } : null; // ONE block at a time
      st.events.push({ f: job.f, i: job.i, cell: fl.cells[job.i] });
      st.work = null;
    }
    return job;
  }

  const api = { footprint, occupant, canPlace, standSpot, newState, draw, pending, nextJob, step, workTime, BUILD_TIME, FURNITURE_TIME };
  if (typeof module !== 'undefined') module.exports = api; else root.Builder = api;
})(typeof window !== 'undefined' ? window : globalThis);
