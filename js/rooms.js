// ROOMS (pure logic, no graphics; works in the browser and in node for the tests).
// A floor is a grid: cells hold {t: 'wall'|'window'|'door'|'item', kind?: 'bed'|'chair'|...} or nothing (free floor).
// A ROOM is a group of free/furniture cells closed all round by walls, windows and doors (it must not touch the edge of the plan = outside).
// What stands in it names it. Every room needs a door. Windows and decoration make residents happier.
(function (root) {
  const FURNITURE = ['bed', 'chair', 'table', 'stove', 'bookshelf', 'plant', 'rug', 'lamp'];
  const DECO = ['plant', 'rug', 'lamp'];

  function cellAt(floor, x, y) { return floor.cells[y * floor.w + x] || null; }

  function kindOf(items) {
    if (items.bed) return 'bedroom';
    if (items.stove) return 'kitchen';
    if (items.bookshelf) return 'reading corner';
    if (items.table && items.chair) return 'dining room';
    return 'room';
  }

  // Every closed room of one floor: [{cells:[[x,y]...], doors, windows, deco, items:{}, kind, needsDoor, happiness}]
  function findRooms(floor) {
    const { w, h } = floor;
    const seen = new Uint8Array(w * h);
    const rooms = [];
    for (let sy = 0; sy < h; sy++) {
      for (let sx = 0; sx < w; sx++) {
        const c0 = cellAt(floor, sx, sy);
        if (seen[sy * w + sx] || (c0 && c0.t !== 'item')) continue;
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
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) { open = true; continue; }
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
        const lit = !!(items.lamp || items.stove); // a lamp or a fire lights the room at night
        rooms.push({
          cells, items, kind: kindOf(items),
          doors: doors.size, windows: windows.size, deco,
          needsDoor: doors.size === 0, lit,
          happiness: windows.size + deco,
        });
      }
    }
    return rooms;
  }

  const api = { FURNITURE, DECO, findRooms, kindOf, cellAt };
  if (typeof module !== 'undefined') module.exports = api; else root.Rooms = api;
})(typeof window !== 'undefined' ? window : globalThis);
