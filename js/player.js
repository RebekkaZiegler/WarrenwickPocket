// THE PLAYER'S OWN FIGURE (pure logic): she walks where she is sent (point and click, on the phone a tap), tile by tile, never slantwise, by the
// same rule as everybody else (World.blocked): no way through walls, windows, furniture, trees, rock or water. A tap on something one cannot
// stand on (a wall, a tree, a piece of furniture) sends her to the nearest free tile beside it. st.player = { x, y, path, face }
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const S = typeof module !== 'undefined' ? require('./search.js') : root.Search;
  const SPEED = 4.5, LIMIT = 40000; // tiles per second; the most tiles one search may look at (a way that does not exist never means the whole world)

  const free = (st, k) => !Wd.blocked(st, k, null, 0);
  function make(st, x, y) { st.player = { x, y, path: [], face: 1 }; return st.player; }
  // the player of this game: made if there is none yet (old saves), put onto a free tile if she stands in something
  function ensure(st, x, y) {
    const p = st.player && typeof st.player.x === 'number' ? st.player : make(st, x, y);
    p.path = []; // (a way that was being walked when the game was saved is not kept)
    const here = Math.round(p.y) * st.w + Math.round(p.x);
    if (!Wd.standable(st, here)) { const k = S.nearestTile(st.w, st.h, here, (i) => Wd.standable(st, i)); if (k >= 0) { p.x = k % st.w; p.y = Math.floor(k / st.w); } }
    return p;
  }
  // send her to tile (x, y); true if there is a way. Not reachable: she stays where she is and the answer is false.
  function goTo(st, x, y) {
    const p = st.player, w = st.w; if (!p || x < 0 || y < 0 || x >= w || y >= st.h) return false;
    const here = Math.round(p.y) * w + Math.round(p.x);
    let goal = y * w + x;
    if (!free(st, goal)) { // something stands there: to the nearest free tile beside it
      goal = S.nearestTile(w, st.h, goal, (k) => free(st, k), 3);
      if (goal < 0) return false;
    }
    const found = S.search(w, st.h, here, (k) => free(st, k), (k) => k === goal, LIMIT, goal);
    const way = found.found < 0 ? null : S.pathTo(found.prev, goal);
    if (!way) return false;
    p.path = way;
    if (p.x !== Math.round(p.x) || p.y !== Math.round(p.y)) p.path.unshift(here); // (back to the middle of the tile first: no corners are cut)
    return true;
  }
  function step(st, dt) {
    const p = st.player, w = st.w; if (!p || !p.path.length) return false;
    if (Wd.blocked(st, p.path[0], null, 0)) { p.path = []; return false; } // (something was built in her way: she stops)
    let left = SPEED * dt;
    while (left > 0 && p.path.length) {
      const k = p.path[0], tx = k % w, ty = Math.floor(k / w), d = Math.abs(tx - p.x) + Math.abs(ty - p.y);
      if (tx !== p.x) p.face = Math.sign(tx - p.x);
      if (d <= left) { p.x = tx; p.y = ty; left -= d; p.path.shift(); if (p.path.length && Wd.blocked(st, p.path[0], null, 0)) { p.path = []; break; } }
      else { if (p.x !== tx) p.x += Math.sign(tx - p.x) * Math.min(left, Math.abs(tx - p.x)); else p.y += Math.sign(ty - p.y) * Math.min(left, Math.abs(ty - p.y)); left = 0; }
    }
    return true;
  }
  const api = { SPEED, make, ensure, goTo, step };
  if (typeof module !== 'undefined') module.exports = api; else root.Player = api;
})(typeof window !== 'undefined' ? window : globalThis);
