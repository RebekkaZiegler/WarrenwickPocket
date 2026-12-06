// WEATHER with the numbers of Warrenwick (weather.gd): a chain per biome, once per game hour; seasons of a 180-day year; snow instead of rain where it snows
const assert = require('assert');
const Wx = require('../js/weather.js'), B = require('../js/builder.js'), P = require('../js/population.js');
const run = (biome, hours, from) => { // share of the hours spent in each state (mean over 5 worlds)
  const cnt = [0, 0, 0, 0, 0];
  for (let seed = 1; seed <= 5; seed++) { const st = { time: from || 0, seed }; for (let h = 0; h < hours; h++) { st.time++; Wx.hourly(st, st.time % 24); cnt[Wx.init(st).state[biome]]++; } }
  return cnt.map((n) => n / (hours * 5));
};
// ---- seasons: a game starts on day 30 = 1 March (spring); month = 15 days; winter = Dec, Jan, Feb
{
  const at = (day) => Wx.SEASONS[Wx.seasonOf({ time: (day - Wx.START_DAY) * 24 })];
  assert.strictEqual(at(30), 'Spring'); assert.strictEqual(at(75), 'Summer'); assert.strictEqual(at(120), 'Autumn'); assert.strictEqual(at(165), 'Winter'); assert.strictEqual(at(179), 'Winter'); assert.strictEqual(at(180), 'Winter'); assert.strictEqual(at(210), 'Spring', 'the year starts again');
  assert.strictEqual(Wx.SEASONS[Wx.seasonOf({ time: 12 })], 'Spring', 'a new game: spring');
}
// ---- snow only where it snows
assert.strictEqual(Wx.snows(4, Wx.SUMMER), true, 'the snow biome always'); assert.strictEqual(Wx.snows(3, Wx.WINTER), true); assert.strictEqual(Wx.snows(3, Wx.SUMMER), false); assert.strictEqual(Wx.snows(0, Wx.WINTER), true); assert.strictEqual(Wx.snows(0, Wx.AUTUMN), false); assert.strictEqual(Wx.snows(1, Wx.WINTER), false);
// ---- the biomes differ: the desert is mostly clear, the rainforest is wet and stormy, the snow biome never has a thunderstorm
{
  const desert = run(1, 24 * 360), forest = run(2, 24 * 360), snow = run(4, 24 * 360), temperate = run(0, 24 * 360);
  assert.ok(desert[0] > 0.55 && desert[0] > temperate[0] + 0.1, 'desert clear ' + desert[0]); assert.ok(desert[2] < 0.05, 'desert: rain is rare ' + desert[2]);
  assert.ok(forest[2] + forest[3] > temperate[2] + temperate[3], 'rainforest wetter than temperate'); assert.ok(forest[3] > temperate[3], 'more storms');
  assert.strictEqual(snow[3], 0, 'no thunderstorm in the snow biome'); assert.ok(snow[2] > 0.15, 'but a lot of snowfall ' + snow[2]);
  assert.ok(Math.abs(temperate.reduce((a, b) => a + b) - 1) < 1e-9);
}
// ---- temperate land: no thunderstorm in winter, fog mostly in the morning; phases last long (PACE: about half a day on average)
{
  const st = { time: 0, seed: 5 }; let storm = 0, fogMorning = 0, fogOther = 0, changes = 0, last = -1;
  let w2 = { state: [0, 0, 0, 0, 0], hoursIn: [0, 0, 0, 0, 0], s: 99 };
  for (let h = 0; h < 24 * 2000; h++) { Wx.stepBiome(w2, 0, Wx.WINTER, h % 24); if (w2.state[0] === Wx.STORM) storm++; if (w2.state[0] !== last) { changes++; last = w2.state[0]; } }
  assert.strictEqual(storm, 0, 'no storm in a temperate winter');
  w2 = { state: [0, 0, 0, 0, 0], hoursIn: [0, 0, 0, 0, 0], s: 7 }; last = -1; changes = 0;
  for (let h = 0; h < 24 * 2000; h++) { const hod = h % 24; Wx.stepBiome(w2, 0, Wx.AUTUMN, hod); const f = w2.state[0] === Wx.FOG; if (f && hod >= 4 && hod <= 11) fogMorning++; else if (f) fogOther++; if (w2.state[0] !== last) { changes++; last = w2.state[0]; } }
  assert.ok(fogMorning > fogOther, 'fog is a morning thing: ' + fogMorning + ' vs ' + fogOther);
  const mean = 24 * 2000 / changes; assert.ok(mean > 6 && mean < 30, 'a phase lasts ' + mean.toFixed(1) + ' hours on average');
}
// ---- the look: rain / snow / fog / storm strengths; the desert shower is weaker
{
  const st = { time: 12, seed: 1 }; const w = Wx.init(st);
  w.state[0] = Wx.PRECIP; let l = Wx.look(st, 0); assert.strictEqual(l.rain, 1); assert.strictEqual(l.snow, 0); assert.strictEqual(Wx.nameOf(st, 0), 'rain');
  w.state[4] = Wx.PRECIP; l = Wx.look(st, 4); assert.strictEqual(l.snow, 1); assert.strictEqual(l.rain, 0); assert.strictEqual(Wx.nameOf(st, 4), 'snowfall');
  w.state[1] = Wx.PRECIP; assert.strictEqual(Wx.look(st, 1).rain, 0.6, 'desert: weaker');
  w.state[0] = Wx.STORM; l = Wx.look(st, 0); assert.ok(l.storm === 1 && l.rain === 1 && l.cloud === 1);
  w.state[0] = Wx.FOG; l = Wx.look(st, 0); assert.ok(l.fog === 1 && l.cloud === 0.45);
  w.state[0] = Wx.CLEAR; l = Wx.look(st, 0); assert.deepStrictEqual(l, { cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 });
}
// ---- it runs with the game clock (population steps it every hour) and is saved with the game
{
  const st = B.newState(40, 12, 1); P.init(st); st.colony.started = true;
  const before = JSON.stringify(Wx.init(st)); for (let h = 0; h < 48; h++) P.update(st, [], 0, 12, 1);
  assert.notStrictEqual(JSON.stringify(Wx.init(st)), before, 'the weather moved on'); assert.ok(Wx.init(st).hoursIn.some((n) => n > 0));
  const back = JSON.parse(JSON.stringify(B.pack(st))); assert.deepStrictEqual(back.wx.state, st.wx.state, 'saved');
}
console.log('RESULT: PASS (weather: seasons, biomes, snow, fog, storms, look, clock, save)');
