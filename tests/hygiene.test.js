// HYGIENE: toilet and shower in the resident's building: less illness (x0.85, x0.90), cleaner clothes (60 % of the dirt); the room becomes a bathroom; they count as decoration; tuning changes them.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), Hy = require('../js/hygiene.js'), Cl = require('../js/clothing.js'), He = require('../js/healing.js'), T = require('../js/tuning.js'), Wd = require('../js/world.js');
const W = 40, at = (x, y) => y * W + x; Wd.biomeAt = () => Wd.TEMPERATE;
function world(items) {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(3, 3, { t: 'item', kind: 'bed' }); put(3, 4, { t: 'item', kind: 'bed' }); put(2, 2, { t: 'item', kind: 'house' }); items.forEach((k, i) => put(6 + i, 3, { t: 'item', kind: k }));
  P.init(st); st.colony.started = true; st.illStart = -9999; const rooms = R.findRooms(f), c = P.person(st, { x: 4, y: 4 }); c.id = 1; c.bed = at(3, 4); st.citizens.push(c); return { st, rooms, c };
}
{ const none = world([]), t = world(['toilet']), s = world(['shower']), tub = world(['tub']), both = world(['toilet', 'shower']);
  assert.deepStrictEqual([none, t, s, tub, both].map((w) => { const f = Hy.facilities(w.st, w.rooms, w.c); return [f.toilet, f.wash]; }), [[false, false], [true, false], [false, true], [false, true], [true, true]], 'toilet; shower and bathtub both count as washing');
  assert.strictEqual(Hy.illFactor(none.st, none.rooms, none.c), 1); assert.ok(Math.abs(Hy.illFactor(t.st, t.rooms, t.c) - 0.85) < 1e-9); assert.ok(Math.abs(Hy.illFactor(s.st, s.rooms, s.c) - 0.9) < 1e-9); assert.ok(Math.abs(Hy.illFactor(both.st, both.rooms, both.c) - 0.765) < 1e-9);
  assert.strictEqual(Hy.dirtFactor(none.st, none.rooms, none.c), 1); assert.strictEqual(Hy.dirtFactor(t.st, t.rooms, t.c), 1, 'a toilet alone does not clean the clothes'); assert.ok(Math.abs(Hy.dirtFactor(s.st, s.rooms, s.c) - 0.6) < 1e-9);
  assert.strictEqual(none.rooms[0].kind, 'bedroom'); const bath = world(['toilet']); assert.ok(bath.rooms[0].items.toilet === 1); assert.ok(none.rooms[0].happiness < both.rooms[0].happiness, 'toilet and shower count as decoration');
  assert.ok(/No toilet/.test(Hy.text(none.st, none.rooms, none.c).join(' '))); assert.ok(/toilet and a shower or bathtub/.test(Hy.text(both.st, both.rooms, both.c).join(' '))); }
// ---- cleaner clothes: 10 days with a shower = 18 dirt instead of 30
{ const a = world([]), b = world(['shower']); for (const w of [a, b]) { w.c.clothes = 'wool'; w.c.garment = 'wool_clothes'; w.c.clothesDays = 40; w.c.dirt = 0; w.st.time = 6; for (let d = 0; d < 10; d++) Cl.morning(w.st, w.rooms, w.c); } assert.strictEqual(a.c.dirt, 30); assert.ok(Math.abs(b.c.dirt - 18) < 1e-9); }
// ---- less illness: the daily dice over many mornings (a seeded run) - a house with toilet + shower falls ill clearly less often
{ const count = (items) => { let n = 0; for (let k = 0; k < 3000; k++) { const w = world(items); w.st.healSeed = k * 7919 + 13; w.st.time = 24 * 30; w.st.illStart = 0; w.c.fed = 20; He.hourly(w.st, w.rooms, 6, () => {}); if (w.c.sick) n++; } return n; };
  const a = count([]), b = count(['toilet', 'shower']); assert.ok(a > 100, 'enough cases to compare: ' + a); assert.ok(b < a * 0.9, 'with toilet and shower: ' + b + ' vs ' + a); }
// ---- tuning
{ const w = world(['toilet', 'shower']); T.set(w.st, 'hygiene.toiletIllPct', 50); T.set(w.st, 'hygiene.washIllPct', 50); T.set(w.st, 'hygiene.washDirtPct', 0); assert.ok(Math.abs(Hy.illFactor(w.st, w.rooms, w.c) - 0.25) < 1e-9); assert.strictEqual(Hy.dirtFactor(w.st, w.rooms, w.c), 0); }
assert.deepStrictEqual(B.MATERIALS.toilet, { clay: 2, iron: 1 }); assert.deepStrictEqual(B.MATERIALS.shower, { iron: 2, glass: 1 });
console.log('RESULT: PASS (hygiene: toilet and shower at home, less illness, cleaner clothes, bathroom, decoration, tuning)');
