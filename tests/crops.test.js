// CROPS: a farm grows ONE crop (the player's choice) out of what grows naturally in its biome (the lists of Warrenwick's crops.gd); in temperate and tundra
// land nothing is planted in winter; the snow biome has no crops; the cook turns every edible crop into meals; the other raw crops are stored and rot in 60 days.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), Cr = require('../js/crops.js'), Wd = require('../js/world.js'), Wx = require('../js/weather.js'), G = require('../js/goods.js');
const W = 40, H = 14, at = (x, y) => y * W + x;
function world() {
  const st = B.newState(W, H, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(5, 3, { t: 'item', kind: 'kitchen' }); put(7, 3, { t: 'item', kind: 'stove' }); put(2, 3, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'farm' });
  P.init(st); st.colony.started = true;
  const people = [0, 1, 2].map((k) => P.person(st, { x: 5 + k, y: 5 }));
  st.citizens.push(...people);
  return { st, people, rooms: () => R.findRooms(f), chest: at(2, 3), farm: at(14, 4) };
}
const run = (st, rooms, hour, secs) => { for (let n = 0; n < secs / 0.05; n++) C.update(st, rooms(), 0.05, hour); };
const realBiome = Wd.biomeAt; let biome = Wd.TEMPERATE; Wd.biomeAt = () => biome; // (these tests choose the land's biome)

// ---- the lists, exactly the original's
{
  const t = Cr.forBiome(Wd.TEMPERATE).map((i) => Cr.NAMES[i]);
  for (const n of ['Potato', 'Carrot', 'Wheat', 'Corn', 'Mushroom', 'Durum', 'Cabbage']) assert.ok(t.includes(n), n + ' grows in temperate land');
  for (const n of ['Apple', 'Cocoa', 'Mango', 'Plantain', 'Sugarcane', 'Rice']) assert.ok(!t.includes(n), n + ' is not a field crop in temperate land');
  assert.ok(Cr.forBiome(Wd.RAINFOREST).map((i) => Cr.NAMES[i]).includes('Rice')); assert.ok(!Cr.forBiome(Wd.RAINFOREST).map((i) => Cr.NAMES[i]).includes('Sugarcane'), "sugar cane is the planter's");
  assert.deepStrictEqual(Cr.forBiome(Wd.SNOW), [], 'the snow biome has no crops'); assert.ok(Cr.forBiome(Wd.DESERT).length === 10 && Cr.forBiome(Wd.TUNDRA).length === 11);
  assert.strictEqual(Cr.goodOf(Cr.WHEAT), 'grain', 'wheat keeps the old name');
}
// ---- the player picks the crop; it must fit the land
{
  biome = Wd.TEMPERATE; const { st, farm } = world();
  assert.strictEqual(Cr.cropOf(st, farm), Cr.WHEAT, 'wheat by default'); assert.ok(Cr.setCrop(st, farm, 0)); assert.strictEqual(Cr.NAMES[Cr.cropOf(st, farm)], 'Potato');
  assert.strictEqual(Cr.setCrop(st, farm, 30), false, 'rice does not grow here'); assert.strictEqual(Cr.setCrop(st, farm, 17), false, 'no sugar cane on a field');
  biome = Wd.DESERT; assert.strictEqual(Cr.cropOf(st, farm), Cr.WHEAT, 'the land changed: potato does not fit any more, back to wheat'); biome = Wd.SNOW; assert.strictEqual(Cr.cropOf(st, farm), null);
  assert.ok(Cr.growing(st, farm).why, 'a reason on the card');
}
// ---- the farmer grows the chosen crop, the cook makes meals of it
{
  biome = Wd.TEMPERATE; const { st, people, rooms, chest, farm } = world(); Cr.setCrop(st, farm, 0);
  run(st, rooms, 12, 40); P.produce(st, rooms());
  assert.ok((K.contents(st, chest).potato || 0) >= 3 && !K.contents(st, chest).grain, 'potatoes in the chest, no grain: ' + JSON.stringify(K.contents(st, chest)));
  for (let n = 0; n < 4; n++) P.produce(st, rooms());
  assert.ok((K.contents(st, chest).meals || 0) >= 2, 'the cook turned potatoes into meals: ' + JSON.stringify(K.contents(st, chest)));
}
// ---- winter: nothing is planted in temperate and tundra land, a desert farm goes on
{
  const { st, rooms, chest, farm } = world(); st.time = (165 - Wx.START_DAY) * 24 + 12; assert.strictEqual(Wx.SEASONS[Wx.seasonOf(st)], 'Winter');
  run(st, rooms, 12, 40); biome = Wd.TEMPERATE; for (let n = 0; n < 3; n++) P.produce(st, rooms());
  assert.strictEqual(K.contents(st, chest).grain || 0, 0, 'temperate winter: nothing grows'); assert.ok(/Winter/.test(Cr.growing(st, farm).why));
  biome = Wd.TUNDRA; assert.ok(Cr.growing(st, farm).why, 'tundra too');
  biome = Wd.DESERT; for (let n = 0; n < 3; n++) P.produce(st, rooms()); assert.ok((K.contents(st, chest).grain || 0) + (K.contents(st, chest).meals || 0) >= 3, 'the desert has no winter');
}
// ---- ingredients (pumpkin, chilli ...) are not eaten raw; they are kept, and rot like grain
{
  biome = Wd.TEMPERATE; const { st, rooms, chest, farm } = world(); Cr.setCrop(st, farm, 4);
  run(st, rooms, 12, 40); for (let n = 0; n < 5; n++) P.produce(st, rooms());
  assert.ok((K.contents(st, chest).pumpkin || 0) >= 10 && !K.contents(st, chest).meals, 'pumpkins pile up, nobody cooks it: ' + JSON.stringify(K.contents(st, chest)));
  G.spoil(st, 60); assert.ok(!(K.contents(st, chest).pumpkin), 'after 60 days it has rotted'); assert.ok(G.name('durum') === 'Durum' && G.name('bell_pepper') === 'Bell pepper');
}
Wd.biomeAt = realBiome;
console.log('RESULT: PASS (crops: lists by biome, the farm card choice, winter, snow, cooking, ingredients)');
