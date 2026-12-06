// SADNESS and the HOUSE LEVEL (pure logic) - Warrenwick: the level of a citizen is the level of his HOUSE (docs/FOOD_ECONOMY.md: residence level 1-5; the higher it is, the more he expects), and sadness is
// the mood value (docs/FAITH.md, HEALING.md). Rebekka 2026-12-06: no toilet in the house = the resident goes outside = less comfort = sadder, and the higher his level the sadder it makes him.
// Pocket: the House block is leveled 1-5 (goods.js LEVELED, upgrade button on its card); a resident's level = the highest House block level in his building (no home: 1).
// c.sad 0..100. Every morning (06:00, after the clothes): sad += causes - RELIEF. Causes (PLACEHOLDER numbers except the clothes ones, which are Warrenwick's: no fitting clothes 1.0 a day, no shoes 0.5):
//   no toilet in the building: TOILET_PER_LEVEL x house level;  no fitting clothes: 1.0;  no shoes: 0.5;  meals eaten that day (see ate()): from house level 3 a meal with less nutrition than level + 1 adds
//   2 per point below (at most 3 points), and the same dish again within his last L meals adds 1 (not the cook's plain 'meals').
// Effect: illness chance x (1 + sad x ILL_PCT %) (healing.js). Not here: faces on the picture, anger, the church / leisure that lower it, work speed.
(function (root) {
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const Hy = () => (typeof module !== 'undefined' ? require('./hygiene.js') : root.Hygiene);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k);
  const DAILY_HOUR = 6, NAMES = ['Content', 'A little down', 'Sad', 'Miserable'];
  const sadOf = (c) => Math.max(0, Math.min(100, c.sad || 0));
  const nameOf = (c) => { const s = sadOf(c); return s < 20 ? NAMES[0] : s < 50 ? NAMES[1] : s < 80 ? NAMES[2] : NAMES[3]; };
  // the level of the resident's house (the best House block of his building), 1 without a home
  function houseLevel(st, rooms, c) {
    if (!c || c.bed == null || !rooms) return 1;
    const m = C().map(st, rooms), r = m.roomAt.get(c.bed); if (r == null) return 1; const b = m.building[r]; let lv = 1;
    rooms.forEach((q, i) => { if (m.building[i] !== b || !q.items.house) return; for (const [x, y] of q.cells) { const k = y * st.w + x, cell = st.floors[0].cells[k]; if (cell && cell.t === 'item' && cell.kind === 'house') lv = Math.max(lv, G().levelOf(st, k)); } });
    return lv;
  }
  // today's causes of sadness: [{ why, n }]
  function causes(st, rooms, c) {
    const out = [], lv = houseLevel(st, rooms, c), f = Hy().facilities(st, rooms, c);
    if (!f.toilet) out.push({ why: 'no toilet in the house: he goes outside (a level ' + lv + ' resident minds it)', n: tn(st, 'mood.toiletPerLevel') * lv });
    if (c.unclothed) out.push({ why: 'no clothes that fit the weather', n: tn(st, 'mood.unclothed') });
    if (c.unshod) out.push({ why: 'no shoes', n: tn(st, 'mood.unshod') });
    if (c.mealSad) out.push({ why: 'meals below what a level ' + lv + ' house expects', n: c.mealSad });
    return out;
  }
  // a meal was eaten: from house level 3 poor or repeated food makes him sadder (collected for the morning)
  function ate(st, rooms, c, food) {
    if (!c || c.guest || c.child || !food || food === 'meals') return 0;
    const lv = houseLevel(st, rooms, c); if (lv < 3) return 0;
    const below = Math.min(3, Math.max(0, lv + 1 - K().nutrition(food))); let add = below * tn(st, 'mood.mealBelow');
    c.eaten = c.eaten || []; if (c.eaten.slice(-lv).includes(food)) add += tn(st, 'mood.repeat'); c.eaten.push(food); if (c.eaten.length > 5) c.eaten.shift();
    c.mealSad = (c.mealSad || 0) + add; return add;
  }
  // every game hour: at 06:00 the day's causes and the relief are added up
  function hourly(st, rooms, h) {
    if (h !== DAILY_HOUR) return;
    for (const c of st.citizens) { if (c.guest || c.child) continue; c.sad = Math.max(0, Math.min(100, sadOf(c) + causes(st, rooms, c).reduce((n, q) => n + q.n, 0) - tn(st, 'mood.relief'))); c.mealSad = 0; }
  }
  const illFactor = (st, c) => 1 + sadOf(c) * tn(st, 'mood.illPct') / 100;
  function text(st, rooms, c) {
    if (!c || c.guest || c.child) return [];
    const lv = houseLevel(st, rooms, c), cs = causes(st, rooms, c), s = Math.round(sadOf(c));
    const out = ['Mood: ' + nameOf(c).toLowerCase() + ' (sadness ' + s + ' of 100). House level ' + lv + '.'];
    if (cs.length) out.push('Makes him sadder every day: ' + cs.map((q) => q.why + ' (+' + (Math.round(q.n * 10) / 10) + ')').join('; ') + '. Rests: -' + tn(st, 'mood.relief') + ' a day.');
    if (s >= 20) out.push('Sad people fall ill more easily (x' + (Math.round(illFactor(st, c) * 100) / 100) + ').');
    return out;
  }
  const api = { DAILY_HOUR, NAMES, sadOf, nameOf, houseLevel, causes, ate, hourly, illFactor, text };
  if (typeof module !== 'undefined') module.exports = api; else root.Mood = api;
})(typeof window !== 'undefined' ? window : globalThis);
