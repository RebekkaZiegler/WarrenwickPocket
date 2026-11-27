// THE BUILDER (pure logic). The player only DRAWS a plan; the builder builds it, one block after the other (like in Warrenwick).
// State: {w, h, floors:[{plan:[], cells:[]}], builder:{f, x, y, timer}}. plan = what the player wants, cells = what stands.
(function (root) {
  const SPEED = 5;        // cells per second
  const BUILD_TIME = 0.45; // seconds per block
  const REACH = 1.3;

  function newState(w, h, nfloors) {
    const floors = [];
    for (let i = 0; i < nfloors; i++) floors.push({ w, h, plan: new Array(w * h).fill(null), cells: new Array(w * h).fill(null) });
    return { w, h, floors, builder: { f: 0, x: 1, y: 1, timer: 0 } };
  }

  function same(a, b) { return (a ? a.t + (a.kind || '') : '') === (b ? b.t + (b.kind || '') : ''); }

  // what to draw: set the plan of a cell (null = erase)
  function draw(st, f, x, y, cell) {
    if (x < 0 || y < 0 || x >= st.w || y >= st.h) return;
    st.floors[f].plan[y * st.w + x] = cell ? { t: cell.t, kind: cell.kind } : null;
  }

  function pending(st) {
    const out = [];
    st.floors.forEach((fl, f) => {
      for (let i = 0; i < fl.plan.length; i++) if (!same(fl.plan[i], fl.cells[i])) out.push({ f, x: i % st.w, y: Math.floor(i / st.w), i });
    });
    return out;
  }

  // the next job: on his own floor the nearest, else the nearest on another floor
  function nextJob(st) {
    const b = st.builder;
    let best = null, bd = Infinity;
    for (const p of pending(st)) {
      const d = Math.hypot(p.x - b.x, p.y - b.y) + (p.f === b.f ? 0 : 100 + Math.abs(p.f - b.f) * 10);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // the builder works dt seconds; returns the job he is on (or null)
  function step(st, dt) {
    const b = st.builder;
    const job = nextJob(st);
    if (!job) { b.timer = 0; return null; }
    if (job.f !== b.f) { b.f = job.f; } // (stairs are taken for granted in this proof of concept)
    const dx = job.x - b.x, dy = job.y - b.y;
    const d = Math.hypot(dx, dy);
    if (d > REACH) {
      const k = Math.min(1, SPEED * dt / d);
      b.x += dx * k; b.y += dy * k;
      b.timer = 0;
      return job;
    }
    b.timer += dt;
    if (b.timer >= BUILD_TIME) {
      b.timer = 0;
      const fl = st.floors[job.f];
      fl.cells[job.i] = fl.plan[job.i] ? { t: fl.plan[job.i].t, kind: fl.plan[job.i].kind } : null; // ONE block per BUILD_TIME
    }
    return job;
  }

  const api = { newState, draw, pending, nextJob, step, BUILD_TIME };
  if (typeof module !== 'undefined') module.exports = api; else root.Builder = api;
})(typeof window !== 'undefined' ? window : globalThis);
