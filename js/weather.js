// WEATHER (pure logic) - the numbers of Warrenwick (ColonySim scripts/weather.gd): per biome a Markov chain that advances once per game hour:
//   clear, cloudy, precipitation (rain, or snow where it snows), thunderstorm, fog. The longer a state lasts, the likelier it ends; where it goes next depends on the biome and the season.
//   Weather is OUTSIDE only: nothing falls, no fog drifts and no lightning flashes inside a room (the drawing in game.js skips room tiles).
//   Seasons: a year of 180 days, 12 months of 15 days (Warrenwick game_clock.gd); a game starts on day 30 (1 March, spring). st.time counts hours from the start.
// The SNOW LAYER (weather.gd _snow_step): after about a day or two of snowfall (24 snowy hours; showers add up, the count fades by 0.5 per dry hour) there is a chance of 1/24 per snowy hour that a thin layer starts
//   to settle; it then spreads over 6 hours; where it stops snowing for the season (tundra and temperate land: when winter ends) it is gone. wx.cover[biome] 0..1 = the share of the ground with a layer (js/ground.js).
// Not taken over yet: the "early signs" of the next season, animals seeking shelter.
(function (root) {
  const CLEAR = 0, CLOUDY = 1, PRECIP = 2, STORM = 3, FOG = 4, NAMES = ['clear', 'cloudy', 'rain', 'thunderstorm', 'fog'];
  const TEMPERATE = 0, DESERT = 1, RAINFOREST = 2, TUNDRA = 3, SNOW = 4;
  const SPRING = 0, SUMMER = 1, AUTUMN = 2, WINTER = 3, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const MONTH_SEASON = [WINTER, WINTER, SPRING, SPRING, SPRING, SUMMER, SUMMER, SUMMER, AUTUMN, AUTUMN, AUTUMN, WINTER];
  const DAYS_PER_MONTH = 15, DAYS_PER_YEAR = 180, START_DAY = 30;
  const LEAVE = [[0.04, 0.010], [0.12, 0.020], [0.08, 0.020], [0.30, 0.080], [0.15, 0.050]]; // chance per hour to leave a state: base + rise * hours in it
  const SNOW_LEAVE = [0.02, 0.005];                                                          // snowfall in the snow biome often lasts 1-2 days
  const WEIGHTS = [[4.0, 3.0, 2.5, 0.6, 1.0], [8.0, 1.5, 0.12, 0.03, 0.1], [2.0, 2.0, 4.0, 2.0, 1.5], [3.0, 3.0, 2.5, 0.2, 1.0], [3.0, 3.0, 3.0, 0.0, 1.0]]; // [clear, cloudy, precip, storm, fog] per biome
  const SNOW_HOURS_NEEDED = 24, SNOW_HOURS_FADE = 0.5, SNOW_START_CHANCE = 1 / 24, SNOW_SPREAD = 1 / 6;
  const PACE = 0.28; // phases last longer: on average half a game day (Rebekka's wish in Warrenwick, 2026-11)

  const dayOf = (st) => START_DAY + Math.floor((st.time || 0) / 24);
  const seasonOf = (st) => MONTH_SEASON[Math.floor((((dayOf(st) % DAYS_PER_YEAR) + DAYS_PER_YEAR) % DAYS_PER_YEAR) / DAYS_PER_MONTH)];
  const snows = (biome, season) => biome === SNOW || (biome === TUNDRA && season === WINTER) || (biome === TEMPERATE && season === WINTER);
  function rnd(w) { w.s = (Math.imul(w.s, 1664525) + 1013904223) >>> 0; return w.s / 4294967296; } // (its own little random generator: part of the saved state)
  function init(st) {
    if (!st.wx) st.wx = { state: [CLEAR, CLEAR, CLEAR, CLEAR, CLEAR], hoursIn: [0, 0, 0, 0, 0], s: ((st.seed || 1) * 2654435761 + 12345) >>> 0 };
    const w = st.wx; if (!w.cover) { w.cover = [0, 0, 0, 0, 0]; w.snowHours = [0, 0, 0, 0, 0]; } // (older saves)
    return w;
  }
  function pick(w, weights) { let total = 0; for (const v of weights) total += v; let r = rnd(w) * total; for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; } return CLEAR; }
  // one game hour for one biome (hod: hour of the day 0..23)
  function stepBiome(w, b, season, hod, pace) {
    w.hoursIn[b] += 1; const s = w.state[b];
    const lv = s === PRECIP && b === SNOW ? SNOW_LEAVE : LEAVE[s];
    let p = (lv[0] + lv[1] * w.hoursIn[b]) * (pace == null ? PACE : pace);
    if (s === FOG && hod >= 11) p += 0.5; // morning fog lifts around noon
    if (rnd(w) >= p) return;
    const wt = WEIGHTS[b].slice(); wt[s] = 0;
    if (s === PRECIP || s === STORM) wt[CLEAR] *= 2; // after rain or snow it tends to clear up a bit
    if (b === TEMPERATE) { if (season === SUMMER) wt[STORM] *= 2; else if (season === AUTUMN) wt[FOG] *= 2; else if (season === WINTER) wt[STORM] = 0; } // like Germany
    else if (b === RAINFOREST && season === SUMMER) { wt[PRECIP] *= 1.8; wt[STORM] *= 2.5; wt[CLEAR] *= 0.5; } // the rainy season
    if (snows(b, season)) wt[STORM] = 0;
    wt[FOG] *= hod >= 4 && hod <= 9 ? 3 : 0.2; // fog mostly in the morning
    w.state[b] = pick(w, wt); w.hoursIn[b] = 0;
  }
  function stepSnow(w, b, season) {
    if (!snows(b, season)) { w.cover[b] = 0; w.snowHours[b] = 0; return; } // the cold season is over: the layer is gone
    if (w.state[b] === PRECIP) {
      w.snowHours[b] += 1;
      if (w.cover[b] > 0) w.cover[b] = Math.min(1, w.cover[b] + SNOW_SPREAD);
      else if (w.snowHours[b] >= SNOW_HOURS_NEEDED && rnd(w) < SNOW_START_CHANCE) w.cover[b] = SNOW_SPREAD;
    } else w.snowHours[b] = Math.max(0, w.snowHours[b] - SNOW_HOURS_FADE);
  }
  function hourly(st, hod, pace) { const w = init(st), season = seasonOf(st); for (let b = 0; b < 5; b++) { stepBiome(w, b, season, hod, pace); stepSnow(w, b, season); } }
  // what the sky looks like (strengths 0..1), as params() in Warrenwick
  function look(st, biome) {
    const w = init(st), season = seasonOf(st), p = { cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 }, strength = biome === DESERT ? 0.6 : 1;
    switch (w.state[biome]) {
      case CLOUDY: p.cloud = 0.55; break;
      case PRECIP: p.cloud = 0.85; p[snows(biome, season) ? 'snow' : 'rain'] = strength; break;
      case STORM: p.cloud = 1; p.rain = 1; p.storm = 1; break;
      case FOG: p.cloud = 0.45; p.fog = 1; break;
    }
    return p;
  }
  const nameOf = (st, biome) => { const w = init(st), s = w.state[biome]; return s === PRECIP && snows(biome, seasonOf(st)) ? 'snowfall' : NAMES[s]; };
  const api = { CLEAR, CLOUDY, PRECIP, STORM, FOG, NAMES, SEASONS, SPRING, SUMMER, AUTUMN, WINTER, LEAVE, WEIGHTS, PACE, START_DAY, DAYS_PER_YEAR, init, hourly, stepSnow, look, nameOf, snows, seasonOf, dayOf, stepBiome };
  if (typeof module !== 'undefined') module.exports = api; else root.Weather = api;
})(typeof window !== 'undefined' ? window : globalThis);
