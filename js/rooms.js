// ROOMS (pure logic, no graphics; works in the browser and in node for the tests).
// A floor is a grid: cells hold {t: 'wall'|'window'|'door'|'item', kind?: 'bed'|'chair'|...} or nothing (free floor).
// A ROOM is a group of free/furniture cells closed all round by walls, windows and doors (it must not touch the edge of the plan = outside).
// What stands in it names it. Every room needs a door. Windows and decoration make residents happier.
(function (root) {
  const FURNITURE = ['bed', 'nightstand', 'wardrobe', 'tub', 'chair', 'stool', 'bench', 'armchair', 'table', 'stove', 'counter', 'sink', 'barrel',
    'house', 'farm', 'kitchen', 'townhall', 'tavernbar', 'bookshelf', 'chest', 'lamp', 'candle', 'fireplace', 'plant', 'rug', 'vase', 'clock', 'toilet', 'shower'];
  const DECO = ['plant', 'rug', 'lamp', 'candle', 'vase', 'clock', 'toilet', 'shower'];
  const LIGHTS = ['lamp', 'candle', 'fireplace', 'stove'];
  const SEATS = ['chair', 'stool', 'bench', 'armchair'];

  function cellAt(floor, x, y) { return floor.cells[y * floor.w + x] || null; }

  function kindOf(items) {
    if (items.townhall) return 'town hall';
    if (items.tavernbar) return 'tavern';
    if (items.bed) return 'bedroom';
    if (items.stove) return 'kitchen';
    if (items.tub || items.toilet || items.shower) return 'bathroom';
    if (items.bookshelf) return 'reading corner';
    if (items.table && SEATS.some((k) => items[k])) return 'dining room';
    return 'room';
  }

  // Every closed room of one floor: [{cells:[[x,y]...], doors, windows, deco, items:{}, kind, needsDoor, happiness}]
  // The map is big, so the search starts beside the walls only. A space of more than MAX_ROOM tiles counts as the open country.
  const MAX_ROOM = 900;
  const isEdge = (c) => !!c && (c.t === 'wall' || c.t === 'window' || c.t === 'door');
  function findRooms(floor) {
    const { w, h } = floor;
    const seen = new Set(), rooms = [], seeds = [];
    for (const key of Object.keys(floor.cells)) {
      const i = +key; if (!isEdge(floor.cells[i])) continue;
      const x = i % w, y = (i - x) / w;
      if (x > 0) seeds.push(i - 1); if (x < w - 1) seeds.push(i + 1); if (y > 0) seeds.push(i - w); if (y < h - 1) seeds.push(i + w);
    }
    for (const seed of seeds) {
      if (seen.has(seed) || isEdge(floor.cells[seed])) continue;
      const cells = [], items = {}, found = [];
      const doors = new Set(), windows = new Set();
      let open = false;
      const stack = [seed];
      seen.add(seed);
      while (stack.length && !open) {
        const i = stack.pop(), x = i % w, y = (i - x) / w;
        found.push(i);
        if (found.length > MAX_ROOM) { open = true; break; }
        const c = floor.cells[i];
        if (c && c.t === 'item') { const k = c.kind === 'candle' && c.out ? 'candle_out' : c.kind; items[k] = (items[k] || 0) + 1; } // (a burnt candle lights nothing)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = ny * w + nx;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) { open = true; continue; }
          const n = floor.cells[k];
          if (n && n.t === 'door') { doors.add(nx + ',' + ny); continue; }
          if (n && n.t === 'window') { windows.add(nx + ',' + ny); continue; }
          if (n && n.t === 'wall') continue;
          if (seen.has(k)) { if (!found.includes(k) && !stack.includes(k)) open = true; continue; } // (it belongs to a space already found open)
          seen.add(k); stack.push(k);
        }
      }
      if (open) continue;
      found.sort((a, b) => a - b);
      for (const i of found) cells.push([i % w, Math.floor(i / w)]);
      const deco = DECO.reduce((n, k) => n + (items[k] || 0), 0);
      const lit = LIGHTS.some((k) => items[k]); // a lamp, a candle or a fire lights the room at night
      const kind = kindOf(items);
      const zones = floor.zones || {};
      let zone = null; for (const i of found) if (zones[i]) { zone = zones[i]; break; }
      if (!zone) zone = kind === 'bedroom' ? 'private' : 'public'; // without a choice a bedroom is private, everything else public
      rooms.push({
        cells, items, kind, zone, doorCells: [...doors],
        doors: doors.size, windows: windows.size, deco,
        needsDoor: doors.size === 0, lit,
        happiness: windows.size + deco,
        guestOk: false, first: found[0],
      });
    }
    rooms.sort((a, b) => a.first - b.first);
    markGuestAccess(floor, rooms);
    return rooms;
  }

  // Guests come in through a door to the outside and may walk through PUBLIC rooms only (doors lead from room to room).
  // A public room that can only be reached through a private one is closed to guests too.
  function markGuestAccess(floor, rooms) {
    const { w } = floor;
    const byCell = new Map();
    rooms.forEach((r, i) => r.cells.forEach(([x, y]) => byCell.set(y * w + x, i)));
    const roomsAtDoor = (key) => {
      const [dx, dy] = key.split(',').map(Number); const set = new Set(); let outside = false;
      for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = dx + ax, ny = dy + ay;
        if (nx < 0 || ny < 0 || nx >= floor.w || ny >= floor.h) { outside = true; continue; }
        const n = cellAt(floor, nx, ny);
        if (n && n.t !== 'item') continue; // wall / window / door
        if (byCell.has(ny * w + nx)) set.add(byCell.get(ny * w + nx)); else outside = true;
      }
      return { set, outside };
    };
    const queue = [];
    rooms.forEach((r, i) => {
      if (r.zone === 'public' && r.doorCells.some((d) => roomsAtDoor(d).outside)) { r.guestOk = true; queue.push(i); }
    });
    while (queue.length) {
      const r = rooms[queue.pop()];
      for (const d of r.doorCells) for (const j of roomsAtDoor(d).set) {
        if (!rooms[j].guestOk && rooms[j].zone === 'public') { rooms[j].guestOk = true; queue.push(j); }
      }
    }
  }

  const api = { FURNITURE, DECO, findRooms, kindOf, cellAt };
  if (typeof module !== 'undefined') module.exports = api; else root.Rooms = api;
})(typeof window !== 'undefined' ? window : globalThis);
