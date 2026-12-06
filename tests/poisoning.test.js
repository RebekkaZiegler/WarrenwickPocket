// FOOD POISONING (Warrenwick spoilage.gd eat_check): 0.5 % of the meals were spoiled, twice that from a damp store, a tenth for preserved food; the patient falls ill with food poisoning (coffee cures it).
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), He = require('../js/healing.js');
const W = 24, H = 14, at = (x, y) => y * W + x;
function base() { const st = B.newState(W, H, 1), f = st.floors[0]; const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(3, 3, { t: 'item', kind: 'townhall' }); put(6, 3, { t: 'item', kind: 'chest' }); P.init(st); st.colony.started = true; return { st, f }; }
const realDamp = G.damp;
// ---- the risk: 0.5 %, damp x2, preserved x0.1
{ const { st } = base(); G.damp = () => false; assert.strictEqual(He.eatRisk(st, 'meals', at(6, 3)), 0.005); assert.strictEqual(He.eatRisk(st, 'bread', null), 0.005, 'the tavern: normal'); assert.ok(Math.abs(He.eatRisk(st, 'pickled_carrot', at(6, 3)) - 0.0005) < 1e-12 && Math.abs(He.eatRisk(st, 'cured', at(6, 3)) - 0.0005) < 1e-12 && Math.abs(He.eatRisk(st, 'dried_apple', null) - 0.0005) < 1e-12, 'preserved: a tenth');
  G.damp = () => true; assert.strictEqual(He.eatRisk(st, 'meals', at(6, 3)), 0.01, 'damp store: double'); assert.ok(Math.abs(He.eatRisk(st, 'smoked', at(6, 3)) - 0.001) < 1e-12); G.damp = realDamp; }
// ---- over many meals: about 0.5 % fall ill with food poisoning; healers... not special; the sick, guests and children do not
{ const { st } = base(); G.damp = () => false; const c = P.person(st, { x: 5, y: 5 }); st.citizens.push(c); let ill = 0; for (let n = 0; n < 20000; n++) { c.sick = false; c.disease = ''; if (He.eatCheck(st, c, 'meals', null, null)) { ill++; assert.strictEqual(c.disease, 'food_poisoning'); } }
  assert.ok(ill > 20000 * 0.0035 && ill < 20000 * 0.0065, 'about 0.5 %: ' + ill); c.sick = true; c.disease = 'influenza'; let again = 0; for (let n = 0; n < 5000; n++) if (He.eatCheck(st, c, 'meals', null, null)) again++; assert.strictEqual(again, 0, 'a sick one does not get a second illness'); assert.strictEqual(c.disease, 'influenza');
  const kid = P.person(st, { x: 5, y: 5, child: true }); let k = 0; for (let n = 0; n < 5000; n++) if (He.eatCheck(st, kid, 'meals', null, null)) k++; assert.strictEqual(k, 0, 'children are fed at home: not checked'); G.damp = realDamp; }
// ---- the cure is coffee: raw (2 sets) or as a medicine (coffee + honey)
{ const { st, f } = base(); const c = P.person(st, { x: 5, y: 5 }); st.citizens.push(c); He.fallIll(st, c, 'food_poisoning', null); assert.ok(c.sick); assert.deepStrictEqual(He.brewNeed('food_poisoning'), { coffee: 1, honey: 1 }); assert.strictEqual(G.name('medicine_food_poisoning'), 'Medicine for food poisoning'); assert.strictEqual(He.DISEASES.food_poisoning.rarity, 0, 'never at random'); }
// ---- eating really calls the check (a hungry resident in the hall)
{ const { st, f } = base(); const c = P.person(st, { x: 5, y: 5 }); c.fed = 30; st.citizens.push(c); K.put(st, at(6, 3), 'bread', 1); let seen = null; const real = He.eatCheck; He.eatCheck = (s, p, food, chest) => { seen = [food, chest]; return false; };
  const rooms = () => R.findRooms(f); for (let n = 0; n < 25 / 0.05; n++) C.update(st, rooms(), 0.05, 12); He.eatCheck = real; assert.deepStrictEqual(seen, ['bread', at(6, 3)], 'the meal from the hall chest was checked'); assert.strictEqual(c.fed, 55); }
console.log('RESULT: PASS (food poisoning: risk by store and kind, rate, who is checked, coffee cure, eating calls the check)');
