const assert = require('assert');
const R = require('../js/rooms.js');

function floor(w, h) { return { w, h, cells: new Array(w * h).fill(null) }; }
function set(f, x, y, c) { f.cells[y * f.w + x] = c; }
function box(f, x0, y0, x1, y1) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++)
    if (x === x0 || x === x1 || y === y0 || y === y1) set(f, x, y, { t: 'wall' });
}

const f = floor(12, 10);
box(f, 2, 2, 7, 6); // interior 4 x 3
let rooms = R.findRooms(f);
assert.strictEqual(rooms.length, 1, 'a walled space is one room');
assert.strictEqual(rooms[0].cells.length, 12);
assert.strictEqual(rooms[0].needsDoor, true, 'no door yet: needs one');
assert.strictEqual(rooms[0].kind, 'room');

set(f, 4, 6, { t: 'door' });
set(f, 2, 4, { t: 'window' });
rooms = R.findRooms(f);
assert.strictEqual(rooms[0].doors, 1);
assert.strictEqual(rooms[0].windows, 1);
assert.strictEqual(rooms[0].needsDoor, false);
assert.strictEqual(rooms[0].happiness, 1, 'a window makes happier');

set(f, 5, 3, { t: 'item', kind: 'bed' });
assert.strictEqual(R.findRooms(f)[0].kind, 'bedroom', 'a bed makes a bedroom');
set(f, 5, 3, null);
set(f, 5, 4, { t: 'item', kind: 'stove' });
assert.strictEqual(R.findRooms(f)[0].kind, 'kitchen');
set(f, 5, 4, { t: 'item', kind: 'bookshelf' });
assert.strictEqual(R.findRooms(f)[0].kind, 'reading corner', 'a bookshelf alone is only a reading corner (a library needs a librarian)');
set(f, 5, 4, { t: 'item', kind: 'plant' });
set(f, 3, 3, { t: 'item', kind: 'rug' });
assert.strictEqual(R.findRooms(f)[0].happiness, 3, 'window + 2 decorations');

set(f, 7, 4, null); // gap in the wall
assert.strictEqual(R.findRooms(f).length, 0, 'a gap: no room');
set(f, 7, 4, { t: 'wall' });

// two rooms side by side sharing a wall
const g = floor(14, 8);
box(g, 1, 1, 6, 5);
box(g, 6, 1, 11, 5);
assert.strictEqual(R.findRooms(g).length, 2, 'two rooms next to each other');

// free ground at the plan edge is outside, a walled room on the edge is still a room
const e = floor(6, 6);
box(e, 0, 0, 5, 5);
assert.strictEqual(R.findRooms(e).length, 1, 'walls on the plan edge still close a room');
const o = floor(6, 6);
assert.strictEqual(R.findRooms(o).length, 0, 'open ground is outside, not a room');

console.log('RESULT: PASS');
