// MOOD: house level 1-5 (the House block), sadness every morning (no toilet x level, no clothes, no shoes, poor / repeated meals from level 3), illness x (1 + sadness x 0.5 %), the card, tuning;
// and the regression: eating sets the state again (a comment once swallowed it).
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), Mo = require('../js/mood.js'), Cl = require('../js/clothing.js'), He = require('../js/healing.js'), T = require('../js/tuning.js'), G = require('../js/goods.js'), C = require('../js/citizens.js'), Wd = require('../js/world.js');
const W = 40, at = (x, y) => y * W + x; Wd.biomeAt = () => Wd.TEMPERATE;
function world(items) {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(3, 3, { t: 'item', kind: 'bed' }); put(3, 4, { t: 'item', kind: 'bed' }); put(2, 2, { t: 'item', kind: 'house' }); items.forEach((k, i) => put(6 + i, 3, { t: 'item', kind: k }));
  P.init(st); st.colony.started = true; st.illStart = -9999; const rooms = R.findRooms(f), c = P.person(st, { x: 4, y: 4 }); c.id = 1; c.bed = at(3, 4); st.citizens.push(c); return { st, rooms, c, house: at(2, 2) };
}
const day = (w) => Mo.hourly(w.st, w.rooms, 6);
// ---- the house is leveled 1-5; the resident's level is the best House block of his building
{ const w = world([]); assert.ok(G.LEVELED.house); assert.strictEqual(Mo.houseLevel(w.st, w.rooms, w.c), 1); w.st.levels = { [w.house]: 3 }; assert.strictEqual(Mo.houseLevel(w.st, w.rooms, w.c), 3);
  assert.strictEqual(Mo.houseLevel(w.st, w.rooms, { bed: null }), 1, 'no home: level 1'); }
// ---- no toilet: sadder the higher the level (0.6 x level a day, 0.5 rests)
{ const sad = (lv, items) => { const w = world(items); w.st.levels = { [w.house]: lv }; w.c.sad = 0; for (let d = 0; d < 10; d++) day(w); return Mo.sadOf(w.c); };
  const l1 = sad(1, []), l3 = sad(3, []), l5 = sad(5, []); assert.ok(Math.abs(l1 - 1) < 1e-9 && Math.abs(l3 - 13) < 1e-9 && Math.abs(l5 - 25) < 1e-9, [l1, l3, l5].join());
  assert.strictEqual(sad(5, ['toilet']), 0, 'with a toilet nothing makes him sad'); }
// ---- no clothes (1.0) and no shoes (0.5) as in Warrenwick
{ const w = world(['toilet']); w.c.unclothed = true; w.c.unshod = true; w.c.sad = 0; day(w); assert.ok(Math.abs(Mo.sadOf(w.c) - 1) < 1e-9, 'sad ' + Mo.sadOf(w.c)); }
// ---- meals: level 3+ wants nutrition >= level + 1; the cook's plain meals and level 1-2 never matter; the same dish again within L meals adds 1
{ const w = world(['toilet']); assert.strictEqual(Mo.ate(w.st, w.rooms, w.c, 'cookie'), 0, 'level 1: any food'); w.st.levels = { [w.house]: 3 };
  assert.strictEqual(Mo.ate(w.st, w.rooms, w.c, 'meals'), 0); assert.strictEqual(Mo.ate(w.st, w.rooms, w.c, 'bread'), 0, 'bread 5 >= 4'); assert.strictEqual(Mo.ate(w.st, w.rooms, w.c, 'cookie'), 4, 'cookie 2 < 4: 2 points x 2');
  assert.strictEqual(Mo.ate(w.st, w.rooms, w.c, 'bread'), 1, 'bread again within 3 meals'); w.c.sad = 0; day(w); assert.ok(Math.abs(Mo.sadOf(w.c) - 4.5) < 1e-9, 'sad ' + Mo.sadOf(w.c)); assert.strictEqual(w.c.mealSad, 0, 'collected once'); }
// ---- illness: x (1 + sad x 0.5 %)
{ const w = world([]); w.c.sad = 60; assert.ok(Math.abs(Mo.illFactor(w.st, w.c) - 1.3) < 1e-9); w.c.sad = 0; assert.strictEqual(Mo.illFactor(w.st, w.c), 1);
  const count = (sad) => { let n = 0; for (let k = 0; k < 3000; k++) { const x = world(['toilet']); x.st.healSeed = k * 7919 + 13; x.st.time = 24 * 30; x.st.illStart = 0; x.c.fed = 20; x.c.sad = sad; He.hourly(x.st, x.rooms, 6, () => {}); if (x.c.sick) n++; } return n; };
  const a = count(0), b = count(100); assert.ok(b > a * 1.2, 'sad residents fall ill more: ' + b + ' vs ' + a); }
// ---- the card, children and guests, tuning
{ const w = world([]); w.st.levels = { [w.house]: 4 }; w.c.sad = 35; const t = Mo.text(w.st, w.rooms, w.c).join(' ');
  assert.ok(/a little down \(sadness 35 of 100\)\. House level 4/.test(t) && /no toilet in the house/.test(t) && /\+2\.4/.test(t), t);
  assert.deepStrictEqual(Mo.text(w.st, w.rooms, Object.assign({}, w.c, { child: true })), []); w.c.guest = true; day(w); assert.strictEqual(w.c.sad, 35, 'guests do not change');
  const x = world([]); T.set(x.st, 'mood.relief', 0); T.set(x.st, 'mood.toiletPerLevel', 2); x.c.sad = 0; day(x); assert.strictEqual(Mo.sadOf(x.c), 2); }
// ---- regression: eating sets the state (the comment once swallowed 'c.state = eating')
{ const st = B.newState(W, 14, 1); P.init(st); const c = P.person(st, { x: 1, y: 1 }); c.fed = 10; c.money = 50; st.citizens.push(c); C.eatMeal(st, [], c); assert.strictEqual(c.state, 'eating'); assert.ok(c.fed > 10, 'the meal fills him'); }
console.log('RESULT: PASS (mood: house level, sadness from toilet / clothes / meals, illness, card, tuning)');
