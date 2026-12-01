// RESIDENTS (pure logic, no graphics). Rules taken over from Warrenwick (ColonySim): one bed per person, sleep from 21:00 to 06:00.
// Rooms joined by doors form a BUILDING. A resident may use every room of the building their bed is in; in other buildings only the
// rooms that are open to guests. Who comes and goes is in population.js; this file is about beds, the day and walking.
// INN BEDS: a bed in a room that is open to guests, in a building with a tavern bar. They are for guests and for the homeless.
// Every other bed in a closed room with a door is a HOME bed.
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const STROLL = 12;                 // how far (tiles) one walks around, and how far from home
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
    for (const [i, r] of roomAt) { // (only rooms are looked at: the map is big)
      const c = fl.cells[i];
      if (c && c.kind === 'bed' && fl.plan[i] && !rooms[r].needsDoor) out.push(i);
    }
    return out.sort((a, b) => a - b);
  }

  // home beds and inn beds
  function bedKinds(st, rooms) {
    const m = map(st, rooms), fl = st.floors[0], taverns = new Set();
    rooms.forEach((r, i) => { if (r.items.tavernbar) taverns.add(m.building[i]); });
    const home = [], inn = [];
    for (const b of beds(st, rooms)) { const r = m.roomAt.get(b); (rooms[r].guestOk && taverns.has(m.building[r]) ? inn : home).push(b); }
    return { home, inn, m };
  }

  // may this person be on this tile? Guests and the homeless only use what is open to guests.
  function mayEnter(st, rooms, m, citizen, i) {
    const r = m.roomAt.get(i);
    if (r == null) return true; // outside, or a doorway
    if (rooms[r].guestOk) return true;
    if (!citizen || citizen.guest || citizen.bed == null) return false;
    const home = m.roomAt.get(citizen.bed);
    return home != null && m.building[home] === m.building[r];
  }

  function passable(st, rooms, m, citizen, i, goal) {
    const c = st.floors[0].cells[i];
    if (c) {
      if (c.t === 'wall' || c.t === 'window') return false;
      if (c.t === 'item' && !WALKABLE.includes(c.kind) && i !== goal) return false;
    }
    // nature: nobody walks through a tree, into a mountain or over open water (a bridge helps; ice carries)
    if (Wd.treeAt(st, i) || Wd.isRock(Wd.groundAt(st, i)) || (Wd.isWater(Wd.groundAt(st, i)) && !(c && c.t === 'bridge'))) return false;
    return mayEnter(st, rooms, m, citizen, i);
  }

  // the tiles that can be reached from "start": Map tile -> previous tile (breadth first search, the nearest first).
  // The search ends as soon as the goal is found; "within" limits it to that many tiles around the start.
  function reach(st, rooms, m, citizen, start, goal, within) {
    const w = st.w, h = st.h, prev = new Map([[start, -1]]), queue = [start], sx = start % w, sy = Math.floor(start / w);
    for (let n = 0; n < queue.length; n++) {
      const i = queue[n], x = i % w, y = Math.floor(i / w);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const k = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || prev.has(k) || (within && Math.max(Math.abs(nx - sx), Math.abs(ny - sy)) > within) || !passable(st, rooms, m, citizen, k, goal)) continue;
        prev.set(k, i); if (k === goal) return prev; queue.push(k);
      }
    }
    return prev;
  }
  // where somebody belongs: their bed, else the Town Hall (null: nowhere yet)
  function anchor(st, rooms, c) {
    if (bedOf(c) != null) return bedOf(c);
    for (const r of rooms) if (r.items.townhall) return r.cells[0][1] * st.w + r.cells[0][0];
    return null;
  }
  function pathTo(prev, goal) {
    if (!prev.has(goal)) return null;
    const out = [];
    for (let i = goal; prev.get(i) !== -1; i = prev.get(i)) out.unshift(i);
    return out;
  }

  // homes: a resident whose bed is gone takes a free home bed, or is homeless until there is one. Returns the free home beds.
  function assign(st, rooms) {
    const list = bedKinds(st, rooms).home, taken = new Set();
    for (const c of st.citizens || []) { if (c.bed != null && list.includes(c.bed) && !taken.has(c.bed)) taken.add(c.bed); else c.bed = null; }
    for (const c of st.citizens || []) if (c.bed == null) { const b = list.find((i) => !taken.has(i)); if (b != null) { c.bed = b; taken.add(b); } }
    return list.filter((i) => !taken.has(i));
  }

  // inn beds: first the homeless, then the guests (Warrenwick: guests never take a citizen's bed). Returns the free inn beds.
  function assignInns(st, rooms) {
    const list = bedKinds(st, rooms).inn, taken = new Set();
    const people = [...(st.citizens || []), ...(st.guests || []).filter((g) => g.phase === 'stay')];
    for (const c of people) { if ((c.guest || c.bed == null) && c.inn != null && list.includes(c.inn) && !taken.has(c.inn)) taken.add(c.inn); else c.inn = null; }
    for (const c of people) if (c.inn == null && (c.guest || c.bed == null)) { const b = list.find((i) => !taken.has(i)); if (b != null) { c.inn = b; taken.add(b); } }
    return list.filter((i) => !taken.has(i));
  }
  const bedOf = (c) => c.bed != null ? c.bed : c.inn != null ? c.inn : null; // where this person sleeps tonight

  // a floor tile in the Town Hall for somebody without any bed, one tile each; null = none
  function hallSpot(st, rooms, m, c) {
    const used = new Set([...(st.citizens || []), ...(st.guests || [])].filter((o) => o !== c && o.spot != null).map((o) => o.spot));
    for (const r of rooms) if (r.items.townhall) for (const [x, y] of r.cells) { const k = y * st.w + x; if (!st.floors[0].cells[k] && !used.has(k) && mayEnter(st, rooms, m, c, k)) return k; }
    return null;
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

  const sleeping = (c) => c.state === 'asleep' || c.state === 'camping';
  function stepOne(st, rooms, m, c, dt, hour) {
    const w = st.w, here = Math.round(c.y) * w + Math.round(c.x);
    const night = asleepTime(hour) && c.phase !== 'leaving', mine = bedOf(c);
    if (night && mine != null) {
      c.spot = null;
      if (c.state === 'asleep' && here === mine) return;
      if (c.state === 'camping') { c.state = 'up'; }
      if (c.goal !== mine) { c.goal = mine; c.path = []; }
    } else if (night) { // no bed anywhere: on the floor of the Town Hall, else on the spot
      if (c.state === 'camping') return;
      if (c.spot == null) { const s = hallSpot(st, rooms, m, c); if (s != null) { c.spot = s; c.goal = s; c.path = []; } }
      if (c.spot == null || here === c.spot) { c.state = 'camping'; c.goal = null; c.path = []; c.x = Math.round(c.x); c.y = Math.round(c.y); return; }
    } else if (sleeping(c)) { // morning (or the bed is gone): get up
      const k = c.state === 'camping' ? here : mine != null ? besideBed(st, rooms, m, mine) : nearestFree(st, rooms, m, c, here);
      c.x = k % w; c.y = Math.floor(k / w); c.state = 'up'; c.goal = null; c.spot = null; c.path = []; c.wait = 0.5;
      return;
    } else if (c.phase !== 'leaving' && c.goal != null && (c.goal === mine || c.goal === c.spot)) { c.goal = null; c.spot = null; c.path = []; }

    // never stay inside something that was built where one stands
    const cell = st.floors[0].cells[here];
    if (cell && !passable(st, rooms, m, c, here, c.goal) && (cell.t !== 'door')) { const k = nearestFree(st, rooms, m, c, here); c.x = k % w; c.y = Math.floor(k / w); c.path = []; return; }

    if (!c.path.length) {
      if (c.goal != null) {
        const p = pathTo(reach(st, rooms, m, c, here, c.goal), c.goal);
        if (here === c.goal) { arrive(c); return; }
        if (!p) { if (c.phase === 'leaving') { c.gone = true; return; } const toBed = c.goal === bedOf(c); c.state = toBed ? 'cannot reach the bed' : 'up'; if (!toBed) { c.goal = null; c.spot = null; } c.wait = 2; c.x = Math.round(c.x); c.y = Math.round(c.y); return; }
        c.path = p; c.state = 'walking';
      } else {
        c.wait -= dt;
        if (c.wait > 0) return;
        const home = anchor(st, rooms, c), far = (k) => home == null ? 0 : Math.max(Math.abs(k % w - home % w), Math.abs(Math.floor(k / w) - Math.floor(home / w)));
        if (far(here) > STROLL + 2) { c.goal = besideBed(st, rooms, m, home); return; } // too far from home: back first
        const spots = [...reach(st, rooms, m, c, here, null, STROLL).keys()].filter((k) => k !== here && !st.floors[0].cells[k] && far(k) <= STROLL);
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
    if (c.phase === 'leaving') { c.gone = true; return; }
    if (c.goal === bedOf(c)) c.state = 'asleep';
    else if (c.goal === c.spot) { c.state = 'camping'; c.goal = null; }
    else { c.state = 'up'; c.goal = null; c.wait = 1.5 + (c.id % 3); }
  }

  // one frame: dt seconds of walking at the given time of day, for the residents and the guests
  function update(st, rooms, dt, hour) {
    st.citizens = st.citizens || []; st.guests = st.guests || [];
    if (!st.citizens.length && !st.guests.length) return;
    assign(st, rooms); assignInns(st, rooms);
    const m = map(st, rooms);
    for (const c of [...st.citizens, ...st.guests]) stepOne(st, rooms, m, c, dt, hour);
    st.guests = st.guests.filter((g) => !g.gone);
  }

  const api = { SLEEP_FROM, SLEEP_TO, NAMES, asleepTime, sleeping: (c) => c.state === 'asleep' || c.state === 'camping', beds, bedKinds, assign, assignInns, bedOf, besideBed, random, update, mayEnter, map, reach, passable };
  if (typeof module !== 'undefined') module.exports = api; else root.Citizens = api;
})(typeof window !== 'undefined' ? window : globalThis);
