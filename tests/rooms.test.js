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

// a lamp is decoration and lights the room (it counts for the night view); a stove lights it too
{
  const f2 = floor(10, 8); box(f2, 1, 1, 6, 5);
  assert.strictEqual(R.findRooms(f2)[0].lit, false, 'no lamp: dark at night');
  set(f2, 3, 3, { t: 'item', kind: 'lamp' });
  const r2 = R.findRooms(f2)[0];
  assert.ok(r2.lit && r2.deco === 1 && r2.happiness === 1, 'a lamp lights the room and counts as decoration');
  set(f2, 3, 3, null); set(f2, 3, 3, { t: 'item', kind: 'stove' });
  assert.ok(R.findRooms(f2)[0].lit, 'a stove lights the room');
}
// the theme: a sprite the theme knows is used, everything else stays default
{
  const A = require('../js/art.js');
  assert.strictEqual(A.themed('bed'), null, 'default look: no themed sprite');
  A.setSpriteImage('bed', { width: 16, height: 32 }, [1, 2]);
  assert.ok(A.themed('bed') && A.themed('bed').tiles[1] === 2, 'a themed bed is found');
  const drawn = [];
  const ctx = { drawImage: (...a) => drawn.push(a) };
  A.draw(ctx, 'bed', 10, 20, 16);
  assert.strictEqual(drawn.length, 1, 'the themed bed is drawn as an image');
  assert.deepStrictEqual(drawn[0].slice(5, 9), [10, 20 + 16 - 32, 16, 32], 'image stands on the bottom edge of its tile, 1 tile wide and 2 high');
  A.setSpriteImage('wall', { width: 16, height: 32 }, [1, 2]);
  drawn.length = 0; A.draw(ctx, 'wall', 10, 20, 16, { side: true });
  assert.deepStrictEqual(drawn[0].slice(5, 9), [10, 20 + 16 - 32, 16, 32], 'a themed wall has no side picture: it is drawn as it is');
  assert.strictEqual(A.themed('table'), null, 'sprites the theme does not know stay default');
  A.setTheme(null);
  assert.strictEqual(A.themed('bed'), null, 'switching the theme back restores the default');
}
console.log('RESULT: PASS (lamp, theme)');

// a themed wall that is still rising shows only its lower part
{
  const A = require('../js/art.js');
  A.setTheme(null);
  A.setSpriteImage('wall', { width: 16, height: 32 }, [1, 2]);
  const calls = [];
  A.draw({ drawImage: (...a) => calls.push(a), imageSmoothingEnabled: true }, 'wall', 0, 0, 16, { p: 0.5 });
  assert.strictEqual(calls.length, 1);
  assert.deepStrictEqual(calls[0].slice(1, 5), [0, 16, 16, 16], 'only the lower half of the picture is cut out: x 0, y 16, 16 wide, 16 high');
  A.setTheme(null);
}
console.log('RESULT: PASS (rising themed wall)');

// ZONES: a tavern (public) connected by a door to a private living part; guests only get into public rooms
{
  const z = floor(16, 8);
  box(z, 1, 1, 6, 5);   // tavern room, interior x2..5
  box(z, 6, 1, 11, 5);  // living part, interior x7..10
  set(z, 3, 5, { t: 'door' });   // front door of the tavern (outside south)
  set(z, 6, 3, { t: 'door' });   // inner door tavern <-> living part
  set(z, 8, 3, { t: 'item', kind: 'table' }); set(z, 3, 3, { t: 'item', kind: 'table' });
  let rs = R.findRooms(z);
  const tav = rs.find((r) => r.cells.some(([x]) => x === 3)), liv = rs.find((r) => r.cells.some(([x]) => x === 8));
  assert.ok(tav.zone === 'public' && tav.guestOk, 'the tavern with an outside door is open to guests');
  assert.strictEqual(liv.zone, 'public', 'without a choice a room without a bed is public');
  assert.ok(liv.guestOk, 'public and reachable through the tavern');
  set(z, 8, 4, { t: 'item', kind: 'bed' });
  liv.zone; rs = R.findRooms(z);
  const liv2 = rs.find((r) => r.cells.some(([x]) => x === 8));
  assert.ok(liv2.zone === 'private' && !liv2.guestOk, 'a bedroom is private by default: guests stay out');
  z.zones = {}; for (const [x, y] of liv2.cells) z.zones[y * 16 + x] = 'public';
  assert.ok(R.findRooms(z).find((r) => r.cells.some(([x]) => x === 8)).guestOk, 'an explicit choice beats the default');
  z.zones = {}; for (const [x, y] of tav.cells) z.zones[y * 16 + x] = 'private';
  const rs3 = R.findRooms(z);
  assert.ok(rs3.every((r) => !r.guestOk), 'tavern private: guests cannot even enter, so the public room behind it is closed too');
}
console.log('RESULT: PASS (zones)');

// the new furniture: lights, decoration, room names; every piece has a material list and a place in the menu
{
  const mkRoom = (...kinds) => { const f = floor(12, 8); box(f, 1, 1, 9, 5); set(f, 4, 5, { t: 'door' }); kinds.forEach((k, i) => set(f, 2 + i, 3, { t: 'item', kind: k })); return R.findRooms(f)[0]; };
  assert.ok(mkRoom('candle').lit && mkRoom('fireplace').lit && !mkRoom('chest').lit);
  assert.strictEqual(mkRoom('vase', 'clock').deco, 2);
  assert.strictEqual(mkRoom('tub').kind, 'bathroom');
  assert.strictEqual(mkRoom('table', 'bench').kind, 'dining room');
  const B = require('../js/builder.js'), game = require('fs').readFileSync(__dirname + '/../js/game.js', 'utf8'), art = require('fs').readFileSync(__dirname + '/../js/art.js', 'utf8');
  for (const k of R.FURNITURE) {
    assert.ok(B.MATERIALS[k], k + ' has materials');
    assert.ok(game.includes("['" + k + "', '"), k + ' is in the menu');
    assert.ok(art.includes("case '" + k + "'") || art.includes('    ' + k + ': ('), k + ' has a picture');
  }
}
console.log('RESULT: PASS (new furniture)');
