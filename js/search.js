// SEARCHING WAYS on a big map (pure logic). Only the tiles that are looked at cost anything, and every search has a limit, so that a way
// that does not exist never means looking at the whole world.
(function (root) {
  // from "start" over the tiles for which pass(k) is true. Without "aim": the nearest tiles first. With "aim" (a tile index): towards it
  // first (A*). Stops when done(k) is true, or after "limit" tiles. {prev: Map tile -> tile before it, found: tile or -1}
  function search(w, h, start, pass, done, limit, aim, cost, minCost) { // cost(k): what stepping onto tile k costs (default 1; 1 / walking speed: paths are cheap), minCost: the least it can be (for the guess)
    const prev = new Map([[start, -1]]);
    if (done && done(start)) return { prev, found: start };
    const around = (i, visit) => { const x = i % w; if (x > 0) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); };
    let found = -1, seen = 1;
    if (aim == null && !cost) {
      const queue = [start];
      for (let n = 0; n < queue.length && found < 0 && seen < limit; n++) {
        const i = queue[n];
        around(i, (k) => { if (found >= 0 || prev.has(k) || !pass(k)) return; prev.set(k, i); seen++; if (done && done(k)) found = k; else queue.push(k); });
      }
      return { prev, found };
    }
    const ax = aim % w, ay = (aim / w) | 0, least = cost ? minCost || 1 : 1, away = (k) => aim == null ? 0 : least * (Math.abs(k % w - ax) + Math.abs(((k / w) | 0) - ay)); // (no aim but a cost: the cheapest tile first, no guess)
    const steps = new Map([[start, 0]]), heap = [[away(start), 0, start]];
    const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] > b[1]);
    const push = (e) => { let n = heap.push(e) - 1; while (n > 0) { const p = (n - 1) >> 1; if (!less(e, heap[p])) break; heap[n] = heap[p]; n = p; } heap[n] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let n = 0; for (;;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], e)) break; heap[n] = heap[c]; n = c; } heap[n] = e; } return top; };
    while (heap.length && found < 0 && seen < limit) {
      const [, g, i] = pop();
      if (g > steps.get(i)) continue;
      if (cost && done && done(i)) { found = i; break; } // (with costs a tile is only the best one when it is TAKEN, not when it is first seen)
      around(i, (k) => {
        if (found >= 0) return;
        const next = g + (cost ? cost(k) : 1);
        if (steps.has(k) && steps.get(k) <= next) return;
        if (!pass(k)) return;
        prev.set(k, i); steps.set(k, next); seen++;
        if (!cost && done && done(k)) found = k; else push([next + away(k), next, k]);
      });
    }
    return { prev, found };
  }
  // the tiles from the one after the start up to "goal"; null if it was not reached
  function pathTo(prev, goal) {
    if (!prev.has(goal)) return null;
    const out = [];
    for (let i = goal; prev.get(i) !== -1; i = prev.get(i)) out.push(i);
    return out.reverse();
  }
  // the nearest tile around "from" (in growing squares) for which test(k) is true, or -1
  function nearestTile(w, h, from, test, farthest) {
    const x = from % w, y = (from / w) | 0;
    for (let r = 0; r <= (farthest || 200); r++) {
      let best = -1, bd = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r || 1) {
        const nx = x + dx, ny = y + dy, d = Math.abs(dx) + Math.abs(dy);
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || d >= bd || !test(ny * w + nx)) continue;
        best = ny * w + nx; bd = d;
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  const api = { search, pathTo, nearestTile };
  if (typeof module !== 'undefined') module.exports = api; else root.Search = api;
})(typeof window !== 'undefined' ? window : globalThis);
