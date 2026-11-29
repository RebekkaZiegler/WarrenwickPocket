// RESIDENTS (pure logic, no graphics). Rules taken over from Warrenwick (ColonySim): one bed per person, sleep from 21:00 to 06:00.
// Rooms joined by doors form a BUILDING. A resident may use every room of the building their bed is in; in other buildings only the
// rooms that are open to guests. Move-in (placeholder rule): every morning at 06:00 ONE new resident arrives if a bed is free.
(function (root) {
  const SLEEP_FROM = 21, SLEEP_TO = 6;
  const SPEED = 2.5;                 // tiles per second
  const NAMES = ['Ada', 'Bram', 'Cleo', 'Doran', 'Elin', 'Fenn', 'Greta', 'Holt', 'Isa', 'Joris', 'Kaja', 'Lorin', 'Mira', 'Nils', 'Odile', 'Piet', 'Runa', 'Silas', 'Tove', 'Wim'];
  const WALKABLE = ['rug', 'chair', 'stool', 'armchair', 'bench']; // furniture one can step on (a bed only to lie down in it)

  const asleepTime = (hour) => hour >= SLEEP_FROM || hour < SLEEP_TO;

  // deterministic random numbers kept in the save, so that tests can repeat a run
  function random(st) { st.seed = ((st.seed || 12345) * 1103515245 + 12345) % 2147483648; return st.seed / 2147483648; }

  // room index of every tile that lies in a room, and the building number of every room
  function map(st, rooms) {
    const w = st.w, roomAt = new Map();
    rooms.forEach((r, i) => r.cells.forEach(([x, y]) => roomAt.set(y * w + x, i)));
    const building = rooms.map((r, i) => i);
    const find = (i) => { while (building[i] !== i) i = building[i] = building[building[i]]; return i; };
    const byDoor = new Map();
    rooms.forEach((r, i) => r.doorCells.forEach((d) => { if (byDoor.has(d)) building[find(i)] = find(byDoor.get(d)); else byDoor.set(d, i); }));
    return { roomAt, building: rooms.map((r, i) => find(i)) };
  }

  // the beds one can sleep in: built, inside a closed room that has a door
  function beds(st, rooms) {
    const fl = st.floors[0], { roomAt } = map(st, rooms), out = [];
    for (let i = 0; i < fl.cells.length; i++) {
      const c = fl.cells[i];
      if (c && c.kind === 'bed' && fl.plan[i] && roomAt.has(i) && !rooms[roomAt.get(i)].needsDoor) out.push(i);
    }
    return out;
  }

  // may this resident be on this tile? (null = homeless)
  function mayEnter(st, rooms, m, citizen, i) {
    const r = m.roomAt.get(i);
    if (r == null) return true; // outside, or a doorway
    if (rooms[r].guestOk) return true;
    const home = citizen && citizen.bed != null ? m.roomAt.get(citizen.bed) : null;
    return home != null && m.building[home] === m.building[r];
  }

  function passable(st, rooms, m, citizen, i, goal) {
    const c = st.floors[0].cells[i];
    if (c) {
      if (c.t === 'wall' || c.t === 'window') return false;
      if (c.t === 'item' && !WALKABLE.includes(c.kind) && i !== goal) return false;
    }
    return mayEnter(st, rooms, m, citizen, i);
  }

  // all tiles that can be reached from "start": Map tile -> previous tile (breadth first search)
  function reach(st, rooms, m, citizen, start, goal) {
    const w = st.w, h = st.h, prev = new Map([[start, -1]]), queue = [start];
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n], x = i % w, y = Math.floor(i / w);
      if (i === goal && i !== start) continue; // (one does not walk on through the goal)
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const k = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || prev.has(k) || !passable(st, rooms, m, citizen, k, goal)) continue;
        prev.set(k, i); queue.push(k);
      }
    }
    return prev;
  }
  function pathTo(prev, goal) {
    if (!prev.has(goal)) return null;
    const out = [];
    for (let i = goal; prev.get(i) !== -1; i = prev.get(i)) out.unshift(i);
    return out;
  }

  // homes: a resident whose bed is gone takes a free one, or is homeless until there is one
  function assign(st, rooms) {
    const list = beds(st, rooms), taken = new Set();
    for (const c of st.citizens) { if (c.bed != null && list.includes(c.bed) && !taken.has(c.bed)) taken.add(c.bed); else c.bed = null; }
    for (const c of st.citizens) if (c.bed == null) { const b = list.find((i) => !taken.has(i)); if (b != null) { c.bed = b; taken.add(b); } }
    return list.filter((i) => !taken.has(i));
  }

  // a free tile next to a bed (in the same room if possible)
  function besideBed(st, rooms, m, bed) {
    const w = st.w, x = bed % w, y = Math.floor(bed / w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [0, -2]]) {
      const nx = x + dx, ny = y + dy, k = ny * w + nx;
      if (nx >= 0 && ny >= 0 && nx < w && ny < st.h && m.roomAt.get(k) === m.roomAt.get(bed) && !st.floors[0].cells[k]) return k;
    }
    return bed;
  }

  // 06:00: one new resident if a bed is free (and nobody is without a home). Returns them or null.
  function morning(st, rooms) {
    const free = assign(st, rooms);
    if (!free.length || st.citizens.some((c) => c.bed == null)) return null;
    const m = map(st, rooms), at = besideBed(st, rooms, m, free[0]);
    const n = st.nextId = (st.nextId || 0) + 1;
    const c = { id: n, name: NAMES[(n - 1) % NAMES.length] + (n > NAMES.length ? ' ' + Math.ceil(n / NAMES.length) : ''), look: (n - 1) % 4, bed: free[0], x: at % st.w, y: Math.floor(at / st.w), path: [], goal: null, state: 'up', wait: 1 };
    st.citizens.push(c);
    return c;
  }

  function nearestFree(st, rooms, m, c, from) { // someone built onto the tile a resident stands on: step to the nearest free tile
    const w = st.w, fx = from % w, fy = Math.floor(from / w);
    let best = from, bd = Infinity;
    for (let k = 0; k < w * st.h; k++) {
      if (!passable(st, rooms, m, c, k, null) || st.floors[0].cells[k]) continue;
      const d = Math.abs(k % w - fx) + Math.abs(Math.floor(k / w) - fy);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  function stepOne(st, rooms, m, c, dt, hour) {
    const w = st.w, here = Math.round(c.y) * w + Math.round(c.x);
    const night = asleepTime(hour);
    if (night && c.bed != null) {
      if (c.state === 'asleep' && here === c.bed) return;
      if (c.goal !== c.bed) { c.goal = c.bed; c.path = []; }
    } else if (c.state === 'asleep') { // morning (or the bed is gone): get up
      const k = c.bed != null ? besideBed(st, rooms, m, c.bed) : nearestFree(st, rooms, m, c, here);
      c.x = k % w; c.y = Math.floor(k / w); c.state = 'up'; c.goal = null; c.path = []; c.wait = 0.5;
      return;
    } else if (c.goal != null && c.goal === c.bed) { c.goal = null; c.path = []; }

    // never stay inside something that was built where one stands
    const cell = st.floors[0].cells[here];
    if (cell && !passable(st, rooms, m, c, here, c.goal) && (cell.t !== 'door')) { const k = nearestFree(st, rooms, m, c, here); c.x = k % w; c.y = Math.floor(k / w); c.path = []; return; }

    if (!c.path.length) {
      if (c.goal != null) {
        const p = pathTo(reach(st, rooms, m, c, here, c.goal), c.goal);
        if (here === c.goal) { arrive(c); return; }
        if (!p) { c.state = c.goal === c.bed ? 'cannot reach the bed' : 'up'; if (c.goal !== c.bed) c.goal = null; c.wait = 2; c.x = Math.round(c.x); c.y = Math.round(c.y); return; }
        c.path = p; c.state = 'walking';
      } else {
        c.wait -= dt;
        if (c.wait > 0) return;
        const spots = [...reach(st, rooms, m, c, here, null).keys()].filter((k) => k !== here && !st.floors[0].cells[k]);
        if (!spots.length) { c.wait = 2; return; }
        c.goal = spots[Math.floor(random(st) * spots.length)];
        return;
      }
    }
    // walk along the path, tile by tile
    let left = SPEED * dt;
    while (left > 0 && c.path.length) {
      const next = c.path[0];
      if (!passable(st, rooms, m, c, next, c.goal)) { c.path = []; c.x = Math.round(c.x); c.y = Math.round(c.y); return; } // the way changed: look again
      const tx = next % w, ty = Math.floor(next / w), d = Math.abs(tx - c.x) + Math.abs(ty - c.y);
      if (d <= left) { c.x = tx; c.y = ty; left -= d; c.path.shift(); } else { c.x += Math.sign(tx - c.x) * Math.min(left, Math.abs(tx - c.x)); c.y += Math.sign(ty - c.y) * Math.min(left, Math.abs(ty - c.y)); left = 0; }
    }
    if (!c.path.length && c.goal != null) arrive(c);
  }
  function arrive(c) {
    if (c.goal === c.bed) c.state = 'asleep'; else { c.state = 'up'; c.goal = null; c.wait = 1.5 + (c.id % 3); }
  }

  // one frame: dt seconds of walking at the given time of day; prevHour..hour is the game time that has just passed
  function update(st, rooms, dt, hour, prevHour) {
    st.citizens = st.citizens || [];
    let arrived = null;
    const passed = prevHour == null ? 0 : (hour - prevHour + 24) % 24;
    if (passed > 0 && passed < 6 && (SLEEP_TO - prevHour + 24) % 24 <= passed && prevHour !== SLEEP_TO) arrived = morning(st, rooms);
    if (!st.citizens.length) return arrived;
    assign(st, rooms);
    const m = map(st, rooms);
    for (const c of st.citizens) stepOne(st, rooms, m, c, dt, hour);
    return arrived;
  }

  const api = { SLEEP_FROM, SLEEP_TO, NAMES, asleepTime, beds, assign, morning, update, mayEnter, map, reach, passable };
  if (typeof module !== 'undefined') module.exports = api; else root.Citizens = api;
})(typeof window !== 'undefined' ? window : globalThis);
