// ROOMS (pure logic, no graphics; works in the browser and in node for the tests).
// A floor is a grid: cells hold {t: 'wall'|'window'|'door'|'item', kind?: 'bed'|'chair'|...} or nothing (free floor).
// A ROOM is a group of free/furniture cells closed all round by walls, windows and doors (it must not touch the edge of the plan = outside).
// What stands in it names it. Every room needs a door. Windows and decoration make residents happier.
(function (root) {
  const FURNITURE = ['bed', 'nightstand', 'wardrobe', 'tub', 'chair', 'stool', 'bench', 'armchair', 'table', 'stove', 'counter', 'sink', 'barrel',
    'townhall', 'tavernbar', 'bookshelf', 'chest', 'lamp', 'candle', 'fireplace', 'plant', 'rug', 'vase', 'clock'];
  const DECO = ['plant', 'rug', 'lamp', 'candle', 'vase', 'clock'];
  const LIGHTS = ['lamp', 'candle', 'fireplace', 'stove'];
  const SEATS = ['chair', 'stool', 'bench', 'armchair'];

  function cellAt(floor, x, y) { return floor.cells[y * floor.w + x] || null; }

  function kindOf(items) {
    if (items.townhall) return 'town hall';
    if (items.tavernbar) return 'tavern';
    if (items.bed) return 'bedroom';
    if (items.stove) return 'kitchen';
    if (items.tub) return 'bathroom';
    if (items.bookshelf) return 'reading corner';
    if (items.table && SEATS.some((k) => items[k])) return 'dining room';
    return 'room';
  }

  // Every closed room of one floor: [{cells:[[x,y]...], doors, windows, deco, items:{}, kind, needsDoor, happiness}]
  function findRooms(floor) {
    const { w, h } = floor;
    const seen = new Uint8Array(w * h);
    const rooms = [];
    // a room can only lie between walls: the box around all walls, windows and doors, one tile wider. What reaches its border is outside.
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < w * h; i++) {
      const c = floor.cells[i];
      if (c && (c.t === 'wall' || c.t === 'window' || c.t === 'door')) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return rooms;
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(w - 1, x1 + 1); y1 = Math.min(h - 1, y1 + 1);
    for (let sy = y0; sy <= y1; sy++) {
      for (let sx = x0; sx <= x1; sx++) {
        const c0 = cellAt(floor, sx, sy);
        if (seen[sy * w + sx] || (c0 && c0.t !== 'item' && c0.t !== 'bridge')) continue;
        const cells = [], items = {};
        const doors = new Set(), windows = new Set();
        let open = false;
        const stack = [[sx, sy]];
        seen[sy * w + sx] = 1;
        while (stack.length) {
          const [x, y] = stack.pop();
          cells.push([x, y]);
          const c = cellAt(floor, x, y);
          if (c && c.t === 'item') items[c.kind] = (items[c.kind] || 0) + 1;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < x0 || ny < y0 || nx > x1 || ny > y1) { open = true; continue; }
            const n = cellAt(floor, nx, ny);
            if (n && n.t === 'door') { doors.add(nx + ',' + ny); continue; }
            if (n && n.t === 'window') { windows.add(nx + ',' + ny); continue; }
            if (n && n.t === 'wall') continue;
            if (seen[ny * w + nx]) continue;
            seen[ny * w + nx] = 1;
            stack.push([nx, ny]);
          }
        }
        if (open) continue;
        const deco = DECO.reduce((n, k) => n + (items[k] || 0), 0);
        const lit = LIGHTS.some((k) => items[k]); // a lamp, a candle or a fire lights the room at night
        const kind = kindOf(items);
        const zones = floor.zones || {};
        let zone = null; for (const [x, y] of cells) if (zones[y * w + x]) { zone = zones[y * w + x]; break; }
        if (!zone) zone = kind === 'bedroom' ? 'private' : 'public'; // without a choice a bedroom is private, everything else public
        rooms.push({
          cells, items, kind, zone, doorCells: [...doors],
          doors: doors.size, windows: windows.size, deco,
          needsDoor: doors.size === 0, lit,
          happiness: windows.size + deco,
          guestOk: false,
        });
      }
    }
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
