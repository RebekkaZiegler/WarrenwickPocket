// THE HERDERS (Warrenwick herding.gd): the herder tames 2 animals that live in the biome, breeds them (food + 2 rested adults), collects milk / wool / eggs, butchers the surplus
// above 3 adults with an axe (meat + 1 leather); 2 adults per building level; babies grow up in 40 hours.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), H = require('../js/herding.js'), Wd = require('../js/world.js'), Cr = require('../js/crops.js');
const W = 40, at = (x, y) => y * W + x;
const realBiome = Wd.biomeAt; let biome = Wd.TEMPERATE; Wd.biomeAt = () => biome;
function world(kind) {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(2, 5, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: kind || 'cowboy' }); P.init(st); st.colony.started = true;
  const a = at(2, 3), b = at(2, 5), tile = at(14, 4);
  return { st, rooms: R.findRooms(f), a, b, tile, has: (g) => (K.contents(st, a)[g] || 0) + (K.contents(st, b)[g] || 0) };
}
const hours = (st, n) => { for (let i = 0; i < n; i++) H.hour(st); };
// ---- taming: what lives in the biome decides
{ const w = world('cowboy'); H.work(w.st, w.rooms, w.tile); const h = H.herdOf(w.st, w.tile); assert.strictEqual(h.species, 'cow', 'the usual animal of the cowhand lives in temperate land'); assert.strictEqual(h.animals.length, 2, 'two tamed, then he stops'); assert.strictEqual(h.tamed, 2);
  biome = Wd.TUNDRA; const t = world('cowboy'); H.work(t.st, t.rooms, t.tile); assert.strictEqual(H.herdOf(t.st, t.tile).species, 'reindeer', 'tundra: reindeer, no cows');
  biome = Wd.DESERT; const d = world('chickenherder'); H.work(d.st, d.rooms, d.tile); assert.strictEqual(H.herdOf(d.st, d.tile).animals.length, 0, 'no chickens in the desert'); assert.ok(/No chicken/.test(H.info(d.st, d.rooms, d.tile)[0]));
  const g = world('shepherd'); biome = Wd.DESERT; H.work(g.st, g.rooms, g.tile); assert.strictEqual(H.herdOf(g.st, g.tile).species, 'goat', 'desert: goats for the shepherd'); biome = Wd.SNOW; const s = world('shepherd'); H.work(s.st, s.rooms, s.tile); assert.strictEqual(H.herdOf(s.st, s.tile).species, 'bighorn'); biome = Wd.TEMPERATE; }
// ---- products
{ const w = world('cowboy'); H.work(w.st, w.rooms, w.tile); hours(w.st, 12); H.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('milk'), 2, 'two cows, 12 hours: 2 milk'); assert.strictEqual(H.herdOf(w.st, w.tile).collected, 2); }
{ const w = world('chickenherder'); H.work(w.st, w.rooms, w.tile); hours(w.st, 16); H.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('egg'), 4, 'two chickens, 16 hours: 4 eggs'); }
{ const w = world('swineherder'); H.work(w.st, w.rooms, w.tile); hours(w.st, 50); H.work(w.st, w.rooms, w.tile); assert.strictEqual(w.has('milk') + w.has('egg') + w.has('wool'), 0, 'pigs give meat only'); }
// ---- breeding needs food; babies grow up; the pen has a cap
{ const w = world('cowboy'); H.work(w.st, w.rooms, w.tile); H.work(w.st, w.rooms, w.tile); const h = H.herdOf(w.st, w.tile); assert.strictEqual(h.animals.length, 2, 'no food: no calf'); assert.strictEqual(H.missing(w.st, w.rooms, w.tile), 'grain');
  K.put(w.st, w.a, 'grain', 10); H.work(w.st, w.rooms, w.tile); assert.strictEqual(h.animals.length, 3, 'a calf'); assert.strictEqual(w.has('grain'), 9, 'one wheat per attempt'); assert.ok(h.animals[2].age < 0); assert.strictEqual(H.adultsOf(h).length, 2);
  hours(w.st, 40); assert.strictEqual(H.adultsOf(h).length, 3, 'grown up after 40 hours'); for (let n = 0; n < 12; n++) { hours(w.st, 10); H.work(w.st, w.rooms, w.tile); } assert.ok(h.animals.length <= H.penCap(w.st, w.tile), 'the pen holds ' + H.penCap(w.st, w.tile) + ' at level 1: ' + h.animals.length); }
// ---- butchering above 3 adults, with an axe
{ const w = world('cowboy'); const h = H.herdOf(w.st, w.tile); h.species = 'cow'; for (let n = 0; n < 5; n++) h.animals.push({ id: ++h.rid, age: 0, cool: 99, prod: 0 });
  assert.strictEqual(H.missing(w.st, w.rooms, w.tile), 'axe'); H.work(w.st, w.rooms, w.tile); assert.strictEqual(h.animals.length, 5, 'no axe: nothing is butchered'); assert.strictEqual(w.has('meat'), 0);
  K.put(w.st, w.b, 'axe', 1); H.work(w.st, w.rooms, w.tile); assert.strictEqual(H.adultsOf(h).length, 3, 'down to 3 adults'); assert.strictEqual(w.has('meat'), 8, 'a cow gives 4 meat, two were butchered'); assert.strictEqual(w.has('leather'), 2, '1 leather each'); assert.strictEqual(h.butchered, 2); }
// ---- building levels: 2 adults per level
{ const w = world('cowboy'); assert.strictEqual(H.maxAnimals(w.st, w.tile), 2); assert.strictEqual(H.penCap(w.st, w.tile), 6); w.st.creative = true; G.upgrade(w.st, w.tile, 'cowboy'); assert.strictEqual(H.maxAnimals(w.st, w.tile), 4); assert.strictEqual(H.penCap(w.st, w.tile), 10); }
// ---- the job, the meat and the cook
{ const w = world('cowboy'); w.st.citizens.push(P.person(w.st, { x: 12, y: 5 })); for (let n = 0; n < 400; n++) C.update(w.st, w.rooms, 0.05, 12); assert.strictEqual(w.st.citizens[0].job, w.tile, 'the cowhand has his pen'); assert.strictEqual(w.st.citizens[0].state, 'working'); P.produce(w.st, w.rooms); assert.strictEqual(H.herdOf(w.st, w.tile).animals.length, 2, 'the hourly production made him tame'); assert.ok(Cr.EDIBLE.includes('meat'), 'the cook makes meals of meat'); assert.strictEqual(G.SHELF_DAYS.meat, 60); }
Wd.biomeAt = realBiome;
console.log('RESULT: PASS (herders: taming by biome, products, breeding, butchering, levels, job)');
