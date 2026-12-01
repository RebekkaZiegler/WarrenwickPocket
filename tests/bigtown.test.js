// A BIG COLONY must stay quick: 300 houses, 600 residents in the real world. The limits are generous (a slow computer passes);
// they are there to catch anything that looks at the whole map or at everything for every little thing.
const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js');
const W = Wd.W, H = Wd.H, at = (x, y) => y * W + x;
const ms = (fn, times) => { const t = process.hrtime.bigint(); for (let i = 0; i < (times || 1); i++) fn(); return Number(process.hrtime.bigint() - t) / 1e6 / (times || 1); };

const st = B.newState(W, H, 1); st.seed = 7;
const X0 = Wd.START.x - 90, Y0 = Wd.START.y - 70;
for (let y = Y0 - 3; y < Y0 + 140; y++) for (let x = X0 - 3; x < X0 + 185; x++) st.flat[at(x, y)] = 1; // level ground for the town
Wd.attach(st); P.init(st);
const put = (x, y, c) => { st.floors[0].cells[at(x, y)] = c; st.floors[0].plan[at(x, y)] = Object.assign({}, c); };
let houses = 0;
for (let row = 0; row < 15; row++) for (let col = 0; col < 20; col++) { // houses of 7 x 6 with two beds, ways in between
  const hx = X0 + col * 9, hy = Y0 + row * 9;
  for (let x = 0; x < 7; x++) for (let y = 0; y < 6; y++) if (x === 0 || x === 6 || y === 0 || y === 5) put(hx + x, hy + y, { t: x === 3 && y === 5 ? 'door' : 'wall' });
  put(hx + 1, hy + 2, { t: 'item', kind: 'bed' }); put(hx + 5, hy + 2, { t: 'item', kind: 'bed' }); put(hx + 5, hy + 4, { t: 'item', kind: 'house' });
  if (!houses) put(hx + 3, hy + 2, { t: 'item', kind: 'townhall' });
  houses++;
}
let rooms;
const tRooms = ms(() => { rooms = R.findRooms(st.floors[0]); }, 3);
assert.strictEqual(rooms.length, 300, 'all houses are rooms');
for (let n = 0; n < 600; n++) { const col = n % 20, row = Math.floor(n / 20) % 15; st.citizens.push(P.person(st, { x: X0 + col * 9 + 3, y: Y0 + row * 9 + 7 })); }
st.colony.started = true;
const tBeds = ms(() => C.assign(st, rooms));
assert.strictEqual(st.citizens.filter((c) => c.bed != null).length, 600, 'everybody has a bed');
// one frame of 600 people walking by day, and at bedtime when all of them look for their way at once
let hour = 12;
const tDay = ms(() => { hour += 0.05 / 8; C.update(st, rooms, 0.05, hour); }, 400);
hour = 20.99;
let worst = 0;
for (let n = 0; n < 600; n++) { hour = (hour + 0.05 / 8) % 24; worst = Math.max(worst, ms(() => C.update(st, rooms, 0.05, hour))); }
const tHour = ms(() => P.everyHour(st, rooms, 12, () => {}), 3);
// a new house at the edge of the town: the builder has plenty of orders at once
for (let x = 0; x < 7; x++) for (let y = 0; y < 6; y++) if (x === 0 || x === 6 || y === 0 || y === 5) B.draw(st, 0, X0 + 5 * 9 + x, Y0 + 15 * 9 + y, { t: x === 3 && y === 5 ? 'door' : 'wall' });
st.builder.x = X0 + 3; st.builder.y = Y0 + 7;
const tBuildCall = ms(() => B.build(st));
const tPending = ms(() => B.pending(st), 200);
let steps = 0, slowest = 0;
while (B.pending(st).length && steps++ < 8000) slowest = Math.max(slowest, ms(() => B.step(st, 0.05)));
assert.strictEqual(B.pending(st).length, 0, 'the builder walks across the town and builds the house (' + B.pending(st).length + ' left)');
// a job nobody can get to must not hold up the game
const sea = at(2, 2); st.chop[sea] = 1; Wd.treeAt(st, sea); st.land.tree[sea] = 1;
const tStuck = ms(() => B.step(st, 0.05)), tStuckLater = ms(() => B.step(st, 0.05), 100);
delete st.chop[sea];
{ const hx = X0 + 5 * 9 + 30, hy = Y0 + 15 * 9; // a closed room without a door, with a table inside
  for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) if (x === 0 || x === 5 || y === 0 || y === 4) put(hx + x, hy + y, { t: 'wall' });
  assert.ok(B.draw(st, 0, hx + 2, hy + 2, { t: 'item', kind: 'table' })); B.build(st); st.builder.x = hx - 3; st.builder.y = hy + 2; st.builder.aim = null; st.builder.path = []; }
const tShut = ms(() => B.step(st, 0.05));
assert.strictEqual(st.stuck, 1, 'the table behind walls cannot be reached');
assert.ok(tShut < 150, 'a place shut in by walls is seen at once (' + Math.round(tShut) + ' ms)');
console.log('shut-in job ms', Math.round(tShut));
const tSave = ms(() => JSON.stringify(B.pack(st)), 3), size = JSON.stringify(B.pack(st)).length;
const line = { houses, residents: st.citizens.length, rooms: tRooms, assignBeds: tBeds, frameByDay: tDay, worstFrameAtBedtime: worst, oneGameHour: tHour, build: tBuildCall, pending: tPending, slowestBuilderStep: slowest, unreachableFirst: tStuck, unreachableAfter: tStuckLater, save: tSave, saveKB: Math.round(size / 1024), landSquaresMade: st.land.made };
console.log(JSON.stringify(line, (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
assert.ok(tRooms < 250, 'finding 300 rooms');
assert.ok(tDay < 25, 'a frame by day');
assert.ok(tHour < 400, 'one game hour');
assert.ok(tPending < 5, 'asking for the open jobs');
assert.ok(slowest < 400, 'the builder never freezes the game');
assert.ok(tStuck < 1200 && tStuckLater < 5, 'an unreachable job');
assert.ok(size < 3 * 1024 * 1024, 'the save fits into the browser');
console.log('RESULT: PASS (a town of 300 houses and 600 residents)');
