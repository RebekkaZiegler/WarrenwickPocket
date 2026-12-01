// A DOOR IN A SIDE WALL (a wall running north-south) is a real door: the rooms on both sides are closed rooms, joined into one building,
// and people walk through it (before, the passage had to be an empty tile, which left the room open = no room at all).
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');
const W = 24, H = 14, at = (x, y) => y * W + x;
const st = B.newState(W, H, 1), f = st.floors[0];
const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
for (let x = 1; x <= 14; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 7 || x === 14 || y === 1 || y === 7) put(x, y, { t: 'wall' });
put(7, 4, { t: 'door' }); put(1, 4, { t: 'door' }); // a door between the rooms and a door to the outside, both in side walls
const rooms = R.findRooms(f), m = C.map(st, rooms);
assert.strictEqual(rooms.length, 2, 'two closed rooms');
assert.ok(rooms.every((r) => !r.needsDoor), 'both have a door');
assert.strictEqual(m.building[m.roomAt.get(at(3, 3))], m.building[m.roomAt.get(at(10, 3))], 'joined into one building');
P.init(st); st.citizens.push(P.person(st, { x: 0, y: 4 }));
const c = st.citizens[0], goal = at(10, 4);
const prev = C.reach(st, rooms, m, Object.assign(c, { bed: at(10, 4) }), at(0, 4), goal);
assert.ok(prev.has(goal), 'one walks in through the side door and on through the next one');
console.log('RESULT: PASS (doors in side walls)');
