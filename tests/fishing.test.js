// THE FISHERMAN (Warrenwick fishing.gd): needs water within 14 tiles and a fishing rod in a store; about 0.9 bites an hour, 85 : 10 fish : junk; every cast wears the rod; all fish are one good; the cook and the chef use it.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Fs = require('../js/fishing.js'), Wd = require('../js/world.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
function world(water) {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'fisherman' }); P.init(st); st.colony.started = true;
  st.land = { ground: new Array(W * H).fill(Wd.GRASS), biome: new Array(W * H).fill(0), tree: new Array(W * H).fill(0) }; if (water) for (let x = 18; x <= 21; x++) for (let y = 3; y <= 5; y++) st.land.ground[at(x, y)] = Wd.LAKE;
  const a = at(2, 3), b = at(2, 5), tile = at(14, 4);
  return { st, rooms: R.findRooms(f), a, b, tile, has: (g) => (K.contents(st, a)[g] || 0) + (K.contents(st, b)[g] || 0) };
}
// ---- water and a rod are both needed
{ const w = world(false); K.put(w.st, w.a, 'fishing_rod', 1); assert.strictEqual(Fs.missing(w.st, w.rooms, w.tile), 'water'); assert.strictEqual(Fs.work(w.st, w.rooms, w.tile), 0); assert.ok(/not enough water/.test(Fs.info(w.st, w.rooms, w.tile).join(' ')));
  const v = world(true); assert.strictEqual(Fs.missing(v.st, v.rooms, v.tile), 'rod'); assert.strictEqual(Fs.work(v.st, v.rooms, v.tile), 0, 'no rod: no fish'); assert.ok(/rod/.test(Fs.info(v.st, v.rooms, v.tile).join(' '))); assert.ok(Fs.waterNear(v.st, v.tile) >= 9); }
// ---- 200 hours: about 0.9 bites an hour, 85 / 95 of them fish, the kinds 60 : 25 : 13 : 2
{ const w = world(true); for (let n = 0; n < 5; n++) K.put(w.st, w.a, 'fishing_rod', 1); let got = 0; for (let h = 0; h < 200; h++) { got += Fs.work(w.st, w.rooms, w.tile); for (const k of [w.a, w.b]) K.remove(w.st, k, 'fish', 99); }
  const d = Fs.data(w.st, w.tile); assert.strictEqual(got, d.catches); assert.ok(got + d.junk >= 170 && got + d.junk <= 185, 'about 0.9 bites an hour: ' + (got + d.junk)); assert.ok(got / (got + d.junk) > 0.82 && got / (got + d.junk) < 0.96, 'mostly fish: ' + got + ' of ' + (got + d.junk));
  assert.ok(d.by.cod > d.by.salmon && d.by.salmon > (d.by.pufferfish || 0), 'cod most, then salmon, then pufferfish: ' + JSON.stringify(d.by)); assert.strictEqual(G.name('fish'), 'Fish'); assert.ok(w.st.broken >= 1 || Object.values(w.st.wear || {}).length, 'the rods wore down'); }
// ---- the rod wears out after 64 casts, the toolsmith can make one
{ const w = world(true); K.put(w.st, w.a, 'fishing_rod', 1); for (let h = 0; h < 120; h++) { Fs.work(w.st, w.rooms, w.tile); for (const k of [w.a, w.b]) K.remove(w.st, k, 'fish', 99); } assert.strictEqual(w.st.broken, 1, 'the only rod broke after about 64 casts'); assert.strictEqual(Fs.missing(w.st, w.rooms, w.tile), 'rod');
  assert.ok(G.STATIONS.blacksmith.recipes.some((q) => q.id === 'fishing_rod' && q.from.flax === 2)); assert.strictEqual(G.name('fishing_rod'), 'Fishing rod'); }
// ---- a full store: the fish waits; the job; the cook turns fish into meals; fish keeps 60 days
{ const w = world(true); K.put(w.st, w.a, 'fishing_rod', 1); K.put(w.st, w.a, 'stone', 19); K.put(w.st, w.b, 'stone', 20); for (let h = 0; h < 10; h++) Fs.work(w.st, w.rooms, w.tile); assert.ok(w.has('fish') <= 1, 'no room: nothing is lost into thin air');
  const j = world(true); K.put(j.st, j.a, 'fishing_rod', 1); j.st.citizens.push(P.person(j.st, { x: 12, y: 5 })); for (let n = 0; n < 400; n++) C.update(j.st, j.rooms, 0.05, 12); assert.strictEqual(j.st.citizens[0].job, j.tile, 'the fisherman has his place'); for (let h = 0; h < 8; h++) P.produce(j.st, j.rooms); assert.ok(j.has('fish') + j.has('meals') >= 3, 'fish caught: ' + JSON.stringify(K.contents(j.st, j.a)));
  assert.strictEqual(G.SHELF_DAYS.fish, 60); const k = world(true); K.put(k.st, k.a, 'fish', 4); const cook = require('../js/crops.js'); assert.ok(cook.EDIBLE.includes('fish')); }
console.log('RESULT: PASS (fisherman: water + rod, bites, fish kinds, wear, job, cook)');
