// WEATHER ILLNESS (Warrenwick hunger.gd): sniffles from rain / snow outside (1 % an hour, x2 in the cold, x0.5 in the heat; peppermint cures it), heat syncope in the midday sun in the hot lands (0.4 % an hour, 11-16 o'clock, aloe cures it);
// of the daily illnesses 35 % are sniffles in the cold climate and heat syncope in the hot one; nothing inside a building, nothing while asleep, nothing in the first ten days.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), He = require('../js/healing.js'), Wd = require('../js/world.js'), Wx = require('../js/weather.js');
const W = 40, at = (x, y) => y * W + x;
const realBiome = Wd.biomeAt, realLook = Wx.look; let biome = Wd.TUNDRA, sky = { rain: 1, snow: 0 }; Wd.biomeAt = () => biome; Wx.look = () => Object.assign({ cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 }, sky);
function world(x, y) {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (a, b, c) => { f.cells[at(a, b)] = Object.assign({}, c); f.plan[at(a, b)] = Object.assign({}, c); };
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 7; b++) if (a === 1 || a === 9 || b === 1 || b === 7) put(a, b, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); P.init(st); st.colony.started = true; st.illStart = -9999;
  const c = P.person(st, { x, y }); st.citizens.push(c); return { st, c, rooms: R.findRooms(f), chest: at(2, 3) };
}
const sick = (x, y, h, n, setup) => { const w = world(x, y); let k = 0; for (let i = 0; i < n; i++) { w.st.time += 1; w.c.sick = false; w.c.disease = ''; w.c.immuneUntil = 0; w.c.state = 'up'; w.c.fed = 100; if (setup) setup(w); He.hourly(w.st, w.rooms, h, null); if (w.c.sick) { k++; assert.ok(['sniffles', 'heat_syncope'].includes(w.c.disease), w.c.disease); } } return k; };
// ---- rain outside: x2 in the cold (tundra), x1 in temperate land, x0.5 in the heat; nothing inside, asleep or in the first days
{ biome = Wd.TUNDRA; const cold = sick(14, 4, 12, 3000); assert.ok(cold > 3000 * 0.014 && cold < 3000 * 0.027, 'cold: about 2 % an hour: ' + cold);
  const inside = sick(5, 5, 12, 3000); assert.strictEqual(inside, 0, 'inside a building the rain does not reach him');
  const asleep = sick(14, 4, 12, 1000, (w) => { w.c.state = 'asleep'; }); assert.strictEqual(asleep, 0, 'asleep'); const young = sick(14, 4, 12, 1000, (w) => { w.st.illStart = w.st.time - 5; }); assert.strictEqual(young, 0, 'the first ten days');
  biome = Wd.DESERT; sky = { rain: 1, snow: 0 }; const hot = sick(14, 4, 12, 30000); assert.ok(hot > 30000 * 0.0035 && hot < 30000 * 0.0065, 'heat: 0.5 % an hour: ' + hot);
  biome = Wd.TUNDRA; sky = { rain: 0, snow: 1 }; assert.ok(sick(14, 4, 12, 2000) > 10, 'snow counts as wet'); }
// ---- the midday heat: hot lands, 11-16 o'clock, clear sky, outside
{ biome = Wd.DESERT; sky = { rain: 0, snow: 0 }; const noon = sick(14, 4, 12, 30000); assert.ok(noon > 30000 * 0.0028 && noon < 30000 * 0.0055, 'about 0.4 % an hour: ' + noon); assert.strictEqual(sick(14, 4, 20, 2000), 0, 'not in the evening'); assert.strictEqual(sick(14, 4, 11, 1) + sick(14, 4, 16, 3000), 0, 'not from 16 o\'clock');
  assert.strictEqual(sick(5, 5, 12, 3000), 0, 'not inside'); biome = Wd.TEMPERATE; const dayIn = (name) => { const t = { time: 0 }; for (let d = 0; d < 400; d++) { t.time = (d - Wx.START_DAY) * 24 + 12; if (Wx.SEASONS[Wx.seasonOf(t)] === name) return d; } };
  const inSeason = (name) => (w) => { w.st.time = (dayIn(name) - Wx.START_DAY) * 24 + 12; w.st.illStart = w.st.time - 5000; };
  assert.strictEqual(sick(14, 4, 12, 20000, inSeason('Spring')), 0, 'temperate spring (wool or linen, either): no heat syncope'); assert.ok(sick(14, 4, 12, 30000, inSeason('Summer')) > 30, 'temperate summer asks for linen: the midday sun can make him ill'); sky = { rain: 1, snow: 0 }; }
// ---- the daily illness: 35 % sniffles in the cold climate, 35 % heat syncope in the hot one, none in temperate spring
{ const share = (b) => { biome = b; const w = world(5, 5); const by = {}; for (let i = 0; i < 1500; i++) { w.st.time += 24; w.c.sick = false; w.c.immuneUntil = 0; w.c.fed = 0; He.hourly(w.st, w.rooms, 6, null); if (w.c.sick) by[w.c.disease] = (by[w.c.disease] || 0) + 1; } const n = Object.values(by).reduce((a, v) => a + v, 0); return { by, n }; };
  const cold = share(Wd.SNOW); assert.ok(cold.by.sniffles / cold.n > 0.28 && cold.by.sniffles / cold.n < 0.42, 'cold: about 35 % sniffles ' + JSON.stringify(cold.by)); assert.ok(!cold.by.heat_syncope);
  const hot = share(Wd.DESERT); assert.ok(hot.by.heat_syncope / hot.n > 0.28 && hot.by.heat_syncope / hot.n < 0.42 && !hot.by.sniffles, 'hot: about 35 % heat syncope ' + JSON.stringify(hot.by)); }
// ---- the cures: peppermint and aloe, raw (2 sets) or as medicine
{ biome = Wd.TUNDRA; const w = world(14, 4); K.put(w.st, w.chest, 'peppermint', 2); w.c.sick = true; w.c.disease = 'sniffles'; assert.strictEqual(He.remedy(w.st, w.rooms, 'sniffles'), 'raw', 'sniffles: 2 peppermint'); He.cure(w.st, w.rooms, w.c, 'raw'); assert.ok(!w.c.sick);
  assert.deepStrictEqual(He.brewNeed('heat_syncope'), { aloe: 1, honey: 1 }, 'medicine for heat syncope: aloe + honey'); assert.strictEqual(G.name('medicine_sniffles'), 'Medicine for sniffles'); assert.ok(He.LIST.includes('heat_syncope')); }
Wd.biomeAt = realBiome; Wx.look = realLook;
console.log('RESULT: PASS (weather illness: rain and snow, midday heat, daily share by climate, cures)');
