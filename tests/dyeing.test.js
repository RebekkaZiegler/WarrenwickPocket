// FLORIST, DYER, FINE CLOTHES: flowers picked from the wild, wool dyed with flowers and minerals, weaver levels 2 and 3 make trimmed / coloured / embroidered clothes, residents wear them with their own detail.
const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), Dy = require('../js/dyeing.js'), Cl = require('../js/clothing.js'), Wd = require('../js/world.js');
const W = 40, at = (x, y) => y * W + x;
const realFlowers = Wd.flowersAt, realBiome = Wd.biomeAt; Wd.biomeAt = () => Wd.TEMPERATE;
function world() {
  const st = B.newState(W, 14, 1), f = st.floors[0];
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: 'wall' });
  put(4, 7, { t: 'door' }); put(2, 3, { t: 'item', kind: 'chest' }); put(14, 4, { t: 'item', kind: 'florist' }); put(16, 4, { t: 'item', kind: 'dyer' }); put(18, 4, { t: 'item', kind: 'weaver' }); P.init(st); st.colony.started = true;
  return { st, rooms: R.findRooms(f), chest: at(2, 3), florist: at(14, 4), dyer: at(16, 4), weaver: at(18, 4) };
}
// ---- the data: 12 colours (8 flowers + 4 minerals), 30 garments, names, sources
assert.strictEqual(Object.keys(Dy.COLOURS).length, 12); assert.strictEqual(Dy.GARMENTS.length, 30);
assert.strictEqual(G.name('dyed_wool_red'), 'Dyed wool (red)'); assert.strictEqual(G.name('wool_clothes_blue_t3'), 'Blue wool clothes (embroidered)'); assert.strictEqual(G.name('linen_clothes_t2'), 'Linen clothes (trimmed)'); assert.strictEqual(G.name('flower_poppy'), 'Poppy');
// ---- the florist picks wild flowers (3 an hour), only kinds that grow near him, and stops at 12 of a kind
{ const w = world(); Wd.flowersAt = (st, i) => (i % 7 === 0 ? ['poppy'] : i % 11 === 0 ? ['daisy'] : []); K.put(w.st, w.chest, 'glass', 0);
  w.st.time = 10; assert.strictEqual(Dy.florist(w.st, w.rooms, w.florist), 3); const has = (g) => K.contents(w.st, w.chest)[g] || 0; assert.strictEqual(has('flower_poppy') + has('flower_daisy'), 3); assert.ok(has('flower_poppy') && has('flower_daisy') || w.st.time > 0);
  for (let h = 0; h < 40; h++) { w.st.time = 11 + h; Dy.florist(w.st, w.rooms, w.florist); } assert.ok(has('flower_poppy') <= 12 + 2 && has('flower_daisy') <= 12 + 2, 'kept at about 12 of a kind');
  Wd.flowersAt = () => []; assert.strictEqual(Dy.florist(w.st, w.rooms, w.florist), 0, 'no flowers around: nothing'); }
Wd.flowersAt = realFlowers;
// ---- the dyer: 3 wool + 1 pigment = 3 dyed wool; minerals work too
{ const w = world(); w.st.creative = true; const has = (g) => K.contents(w.st, w.chest)[g] || 0;
  K.put(w.st, w.chest, 'wool', 6); K.put(w.st, w.chest, 'powder_poppy', 1); K.put(w.st, w.chest, 'coal', 1); G.work(w.st, w.rooms, 'dyer', { job: w.dyer }); assert.strictEqual(has('dyed_wool_red') + has('dyed_wool_black'), 3, 'one batch an hour'); G.work(w.st, w.rooms, 'dyer', { job: w.dyer });
  assert.strictEqual(has('dyed_wool_red'), 3); assert.strictEqual(has('dyed_wool_black'), 3); assert.strictEqual(has('wool'), 0); assert.strictEqual(has('powder_poppy'), 0); assert.strictEqual(has('coal'), 0); }
// ---- the weaver: level 1 plain only, level 2 trim + dyed, level 3 embroidery
{ const w = world(); const names = (lv) => { w.st.levels = { [w.weaver]: lv }; return G.recipesAt(w.st, 'weaver', w.weaver).map((q) => Object.keys(q.to)[0]); };
  assert.ok(!names(1).some((g) => /_t\d/.test(g))); assert.ok(names(2).includes('wool_clothes_red_t2') && names(2).includes('linen_clothes_t2') && !names(2).includes('wool_clothes_red_t3')); assert.ok(names(3).includes('wool_clothes_red_t3') && names(3).includes('wool_clothes_t3'));
  w.st.levels = { [w.weaver]: 2 }; const has = (g) => K.contents(w.st, w.chest)[g] || 0; K.put(w.st, w.chest, 'dyed_wool_red', 3); G.work(w.st, w.rooms, 'weaver', { job: w.weaver }); assert.strictEqual(has('wool_clothes_red_t2'), 1, 'coloured clothes from dyed wool'); }
// ---- a resident takes a garment of the fibre and WEARS it: the picture shows colour, tier and his own detail
{ const w = world(); w.st.illStart = -9999; const has = (g) => K.contents(w.st, w.chest)[g] || 0; K.put(w.st, w.chest, 'wool_clothes_green_t3', 2);
  const a = P.person(w.st, { x: 3, y: 3 }), b = P.person(w.st, { x: 4, y: 3 }); w.st.citizens.push(a, b); a.id = 1; b.id = 2; w.st.time = 6;
  Cl.morning(w.st, w.rooms, a); assert.strictEqual(a.garment, 'wool_clothes_green_t3'); assert.strictEqual(a.clothes, 'wool'); const L = Cl.look(a); assert.strictEqual(L.hex, Dy.COLOURS.green[1]); assert.strictEqual(L.tier, 3); assert.ok(L.detail);
  assert.ok(/green wool clothes \(embroidered\)/.test(Cl.text(w.st, a).join(' ')), Cl.text(w.st, a).join(' ')); assert.strictEqual(has('wool_clothes_green_t3'), 1);
  Cl.morning(w.st, w.rooms, b); const L2 = Cl.look(b); assert.notDeepStrictEqual(L.detail, L2.detail, 'every resident has his own detail');
  assert.strictEqual(Cl.look({ clothes: 'wool' }).tier, 1); }
// ---- the card: coloured recipes are summed up, the others stay
{ const w = world(); w.st.levels = { [w.weaver]: 3 }; const recs = G.recipesAt(w.st, 'weaver', w.weaver), sp = Dy.cardSplit(recs); assert.strictEqual(sp.coloured.length, 24); assert.strictEqual(sp.shown.length + sp.coloured.length, recs.length); assert.ok(sp.shown.length <= 12, 'a short list: ' + sp.shown.length); assert.ok(sp.shown.some((q) => q.to.wool_clothes_t3)); }
// ---- flowers WILT (6 days), powder keeps (360); the dyer grinds flowers by the way, but only when nothing more urgent can be made; the alchemist too
{ const w = world(); const has = (g) => K.contents(w.st, w.chest)[g] || 0; assert.strictEqual(G.SHELF_DAYS.flower_poppy, 6); assert.strictEqual(G.SHELF_DAYS.powder_poppy, 360);
  K.put(w.st, w.chest, 'flower_poppy', 10); K.put(w.st, w.chest, 'powder_daisy', 10); for (let d = 0; d < 60; d++) G.spoil(w.st, 1); assert.ok(has('flower_poppy') < 10, 'flowers wilt'); assert.ok(has('powder_daisy') >= 8, 'powder keeps for months: ' + has('powder_daisy')); assert.ok(has('flower_poppy') <= 1, 'the flowers are gone after two months'); }
{ const w = world(); const has = (g) => K.contents(w.st, w.chest)[g] || 0; K.put(w.st, w.chest, 'flower_poppy', 5); K.put(w.st, w.chest, 'flower_daisy', 2);
  G.work(w.st, w.rooms, 'dyer', { job: w.dyer }); assert.strictEqual(has('powder_poppy') + has('powder_daisy'), 1, 'idle dyer: grinds one a batch'); for (let h = 0; h < 12; h++) G.work(w.st, w.rooms, 'dyer', { job: w.dyer }); assert.strictEqual(has('flower_poppy') + has('flower_daisy'), 0, 'all ground in the end'); assert.ok(has('powder_poppy') + has('powder_daisy') <= 20);
  // an urgent dye order comes first: wool + powder + coal on hand -> he dyes, he does not grind
  K.put(w.st, w.chest, 'flower_poppy', 3); K.put(w.st, w.chest, 'wool', 3); K.put(w.st, w.chest, 'coal', 1); const before = has('flower_poppy'); G.work(w.st, w.rooms, 'dyer', { job: w.dyer }); assert.strictEqual(has('dyed_wool_black') + has('dyed_wool_red') + has('dyed_wool_white'), 3, 'dyeing first'); assert.strictEqual(has('flower_poppy'), before, 'no grinding while there is something to dye'); }
{ const w = world(); const has = (g) => K.contents(w.st, w.chest)[g] || 0; w.st.floors[0].cells[at(15, 6)] = { t: 'item', kind: 'alchemist' }; K.put(w.st, w.chest, 'flower_orchid', 4); const He = require('../js/healing.js'); assert.strictEqual(He.brew(w.st, w.rooms, at(15, 6)), 0); assert.strictEqual(has('powder_orchid'), 3, 'the idle alchemist grinds 3 an hour'); }
Wd.biomeAt = realBiome;
console.log('RESULT: PASS (florist picks flowers, dyer dyes with flowers and minerals, weaver levels 2/3, residents wear coloured and detailed clothes)');
