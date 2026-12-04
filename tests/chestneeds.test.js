// WHAT THE CHESTS LACK: the Town Hall's chest wants 8 meals, the chest of a kitchen 8 grain; Add puts them in (creative: free, else from the bag)
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js');
const W = 40, H = 12, at = (x, y) => y * W + x;
const st = B.newState(W, H, 1), f = st.floors[0];
const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
const room = (x0) => { for (let x = x0; x <= x0 + 8; x++) for (let y = 1; y <= 7; y++) if (x === x0 || x === x0 + 8 || y === 1 || y === 7) put(x, y, { t: x === x0 + 4 && y === 7 ? 'door' : 'wall' }); };
room(1); put(2, 3, { t: 'item', kind: 'townhall' }); put(5, 5, { t: 'item', kind: 'chest' });   // the Town Hall and its chest
room(11); put(12, 3, { t: 'item', kind: 'kitchen' }); put(15, 5, { t: 'item', kind: 'chest' }); // a kitchen and its chest
P.init(st); st.colony.started = true;
const rooms = R.findRooms(f), hall = at(5, 5), shop = at(15, 5);

let n = G.stockNeeds(st, rooms);
assert.deepStrictEqual(n.map((q) => [q.chest, q.good, q.n]).sort(), [[hall, 'meals', 8], [shop, 'grain', 8]].sort(), 'both chests lack something');
K.put(st, hall, 'meals', 5); K.put(st, shop, 'grain', 8);
n = G.stockNeeds(st, rooms);
assert.deepStrictEqual(n.map((q) => [q.chest, q.good, q.n]), [[hall, 'meals', 3]], 'what is there counts; a full kitchen chest lacks nothing');
// not creative: from the bag, as far as it goes
assert.strictEqual(G.giveChest(st, rooms, hall, 'meals'), 0, 'an empty bag gives nothing');
G.add(st, 'meals', 2); assert.strictEqual(G.giveChest(st, rooms, hall, 'meals'), 2);
assert.strictEqual(K.contents(st, hall).meals, 7); assert.strictEqual(G.have(st, 'meals'), 0);
// creative: out of nothing, the bag stays
st.creative = true; G.add(st, 'meals', 1);
assert.strictEqual(G.giveChest(st, rooms, hall, 'meals'), 1); assert.strictEqual(K.contents(st, hall).meals, 8); assert.strictEqual(G.have(st, 'meals'), 1);
assert.deepStrictEqual(G.stockNeeds(st, rooms), []); assert.strictEqual(G.giveChest(st, rooms, hall, 'meals'), 0, 'nothing is lacking any more');
// a full chest asks only for what fits
K.put(st, hall, 'grain', 12); K.remove(st, hall, 'meals', 8);
assert.strictEqual(G.stockNeeds(st, rooms)[0].n, 8, 'the room left (20 - 12) is exactly 8');
K.put(st, hall, 'grain', 4); assert.strictEqual(G.stockNeeds(st, rooms)[0].n, 4, 'only 4 fit');
console.log('RESULT: PASS (chest needs: Town Hall meals, kitchen grain, Add)');
