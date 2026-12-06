// THE RAW MATERIALS CHAIN: workers at the crafting blocks, the lumberjack (a sapling on every stump), the miner; the builder fetches from
// the stores; the player puts goods into a store and takes them out.
const assert = require('assert');
const P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js'), K = require('../js/stock.js'), G = require('../js/goods.js'), C = require('../js/citizens.js'), Wd = require('../js/world.js');
const W = 60, H = 14, at = (x, y) => y * W + x;
function world(open) { // a workshop room (a sawmill and a store), and in the open a lumberjack, a miner and (if open) a store
  const st = B.newState(W, H, 1), f = st.floors[0];
  st.land = { ground: new Uint8Array(W * H).fill(Wd.GRASS), tree: new Uint8Array(W * H), biome: new Uint8Array(W * H), tint: [] };
  const put = (x, y, c) => { f.cells[at(x, y)] = Object.assign({}, c); f.plan[at(x, y)] = Object.assign({}, c); };
  for (let x = 1; x <= 9; x++) for (let y = 1; y <= 7; y++) if (x === 1 || x === 9 || y === 1 || y === 7) put(x, y, { t: x === 5 && y === 7 ? 'door' : 'wall' });
  put(2, 3, { t: 'item', kind: 'sawmill' }); put(7, 3, { t: 'item', kind: 'chest' });
  put(20, 3, { t: 'item', kind: 'lumberjack' }); put(20, 8, { t: 'item', kind: 'miner' }); if (open) put(22, 5, { t: 'item', kind: 'chest' });
  P.init(st); st.colony.started = true; st.citizens.length = 0; st.builder.x = 3; st.builder.y = 5;
  return { st, f, put, rooms: () => R.findRooms(f), shop: at(7, 3), open: at(22, 5) };
}
const worker = (w, tile) => { const c = P.person(w.st, { x: tile % W, y: Math.floor(tile / W) }); c.job = tile; c.state = 'working'; w.st.citizens.push(c); return c; };
const say = (w) => K.contents(w.st, w.shop);

// ---- the blocks are jobs: the crafting ones in a closed room with a door, the lumberjack and the miner outdoors
{
  const w = world(true), rooms = w.rooms();
  for (let n = 0; n < 5; n++) w.st.citizens.push(P.person(w.st, { x: 30 + n, y: 10 }));
  C.assignJobs(w.st, rooms);
  assert.deepStrictEqual(w.st.citizens.map((c) => c.job).filter((j) => j != null).map((j) => w.f.cells[j].kind).sort(), ['lumberjack', 'miner', 'sawmill'], 'one place each');
  assert.strictEqual(C.JOBS.sawmill.name, 'carpenter');
}
// ---- the carpenter: 2 logs an hour become 8 planks in the workplace store; nothing without logs
{
  const w = world(false), rooms = w.rooms(); worker(w, at(2, 3));
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), {}, 'no logs, no planks');
  K.put(w.st, w.shop, 'log', 5); P.produce(w.st, rooms);
  assert.deepStrictEqual(say(w), { log: 3, wood: 8 });
  P.produce(w.st, rooms); P.produce(w.st, rooms);
  assert.deepStrictEqual(say(w), { wood: 20 }, 'all 5 logs are planks now (the chest is full)');
}
{
  const w = world(false), rooms = w.rooms(); worker(w, at(2, 3));
  K.put(w.st, w.shop, 'wood', 19); K.put(w.st, w.shop, 'log', 1);
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { wood: 19, log: 1 }, 'no room for the planks: the log is not used up');
}
// ---- the other workshops: same worker, other recipes (the weaver needs 3 flax and is slower)
for (const [kind, from, to] of [['glassblower', { sand: 4 }, { glass: 2 }], ['smeltery', { ore: 3 }, { iron: 2 }], ['weaver', { flax: 6 }, { cloth: 1 }]]) {
  const w = world(false); w.f.cells[at(2, 3)] = { t: 'item', kind }; w.f.plan[at(2, 3)] = { t: 'item', kind };
  const rooms = w.rooms(); worker(w, at(2, 3)); for (const [g, n] of Object.entries(from)) K.put(w.st, w.shop, g, n); if (kind !== 'weaver') K.put(w.st, w.shop, 'coal', 1);
  P.produce(w.st, rooms);
  for (const [g, n] of Object.entries(to)) assert.strictEqual(say(w)[g], n, kind + ' made ' + n + ' ' + g + ' in an hour');
}
// ---- the weaver also makes wool clothes (3 wool) and shoes (1 leather): he picks what the stores hold the least of; 8 of each is enough
{ const w = world(false); w.f.cells[at(2, 3)] = { t: 'item', kind: 'weaver' }; w.f.plan[at(2, 3)] = { t: 'item', kind: 'weaver' }; const rooms = w.rooms(); worker(w, at(2, 3));
  K.put(w.st, w.shop, 'flax', 3); K.put(w.st, w.shop, 'wool', 3); K.put(w.st, w.shop, 'leather', 1);
  for (let n = 0; n < 3; n++) P.produce(w.st, rooms); assert.deepStrictEqual([say(w).cloth, say(w).wool_clothes, say(w).shoes], [1, 1, 1], 'one hour each: cloth, wool clothes, shoes: ' + JSON.stringify(say(w)));
  assert.ok(!say(w).wool && !say(w).leather && !say(w).flax, 'the materials were used'); assert.strictEqual(G.name('wool_clothes'), 'Wool clothes'); assert.strictEqual(G.name('shoes'), 'Shoes');
  K.put(w.st, w.shop, 'wool', 3); K.put(w.st, w.shop, 'leather', 1); K.put(w.st, w.shop, 'shoes', 7); for (let n = 0; n < 2; n++) P.produce(w.st, rooms); assert.strictEqual(say(w).shoes, 8, 'shoes stop at 8'); assert.strictEqual(say(w).wool_clothes, 2); assert.strictEqual(say(w).leather, 1, 'the leather is left'); }
// ---- the lumberjack: the nearest tree, logs into a store, a sapling on the stump, a tree again after 24 hours; no store, no felling
{
  const w = world(true), rooms = w.rooms(); worker(w, at(20, 3)); K.put(w.st, w.open, 'axe', 1);
  w.st.land.tree[at(24, 3)] = 1; w.st.land.tree[at(30, 3)] = 3; w.st.land.tree[at(58, 3)] = 1; // (the last one is out of his reach)
  P.produce(w.st, rooms);
  assert.strictEqual(w.st.land.tree[at(24, 3)], 0, 'the nearest tree is felled'); assert.strictEqual(w.st.land.tree[at(30, 3)], 3);
  assert.strictEqual(K.contents(w.st, w.open).log, Wd.WOOD[1]); assert.strictEqual(K.contents(w.st, w.open).axe, 1, 'the axe is not used up'); assert.ok(w.st.felled[at(24, 3)]); assert.deepStrictEqual(w.st.saplings[at(24, 3)], { kind: 1, left: G.SAPLING_HOURS });
  for (let h = 0; h < G.SAPLING_HOURS - 1; h++) P.update(w.st, rooms, 0, 12, 1);
  assert.strictEqual(w.st.land.tree[at(24, 3)], 0, 'still a sapling after 23 hours');
  P.update(w.st, rooms, 0, 12, 1); assert.strictEqual(w.st.land.tree[at(24, 3)], 1, 'the same kind of tree again after 24'); assert.ok(!w.st.saplings[at(24, 3)]);
  w.st.citizens[0].state = 'working'; P.produce(w.st, rooms); assert.strictEqual(w.st.land.tree[at(24, 3)], 0, 'the grown tree is the nearest one: he fells it again (forest work goes round)'); assert.ok(w.st.saplings[at(24, 3)]);
  assert.strictEqual(w.st.land.tree[at(58, 3)], 1, 'out of reach stays');
}
{
  const w = world(false), rooms = w.rooms(); worker(w, at(20, 3)); w.st.land.tree[at(24, 3)] = 1; K.put(w.st, w.shop, 'axe', 1);
  P.produce(w.st, rooms); assert.strictEqual(w.st.land.tree[at(24, 3)], 0, 'the store of the workshop is 13 tiles away (range 30): he uses it');
  const noAxe = world(true); noAxe.st.land.tree[at(24, 3)] = 1; worker(noAxe, at(20, 3)); P.produce(noAxe.st, noAxe.rooms()); assert.strictEqual(noAxe.st.land.tree[at(24, 3)], 1, 'no axe in any store: he waits');
  const far = world(false); far.f.cells[at(7, 3)] = null; far.f.plan[at(7, 3)] = null; far.st.land.tree[at(24, 3)] = 1; worker(far, at(20, 3));
  P.produce(far.st, far.rooms()); assert.strictEqual(far.st.land.tree[at(24, 3)], 1, 'no store at all: nothing is felled');
  const built = world(true); built.put(24, 5, { t: 'wall' }); built.st.land.tree[at(24, 5)] = 1; // a tree under a block is not his
  worker(built, at(20, 3)); K.put(built.st, built.open, 'axe', 1); P.produce(built.st, built.rooms()); assert.strictEqual(built.st.land.tree[at(24, 5)], 1);
}
// ---- the miner: what each pickaxe step brings per work day (10 hours), the numbers of Warrenwick's mining.gd: 24 stone, 4 coal, 3 salt, 3 iron ore, 1 gold ore, 0.5 diamonds (x tool speed)
const mined = (pickaxe, hours, biome) => { // totals brought in 'hours' hours of work (the store is emptied every hour: it holds only 20)
  const m = world(true); if (biome != null) m.st.land.biome.fill(biome); worker(m, at(20, 8)); K.put(m.st, m.open, pickaxe, 1);
  const got = {}; for (let h = 0; h < hours; h++) { P.produce(m.st, m.rooms()); for (const [g, n] of Object.entries(K.contents(m.st, m.open))) if (g !== pickaxe) { got[g] = (got[g] || 0) + n; K.remove(m.st, m.open, g, n); } }
  return got;
};
{
  assert.deepStrictEqual(mined('pickaxe', 0), {}); assert.deepStrictEqual(world(true).st.stock || {}, {});
  assert.deepStrictEqual(mined('pickaxe', 10), { stone: 24, coal: 4, salt: 3 }, 'a wooden pickaxe: a day brings 24 stone, 4 coal, 3 salt - no ore');
  const stone = mined('pickaxe_stone', 10); assert.deepStrictEqual(Object.keys(stone).sort(), ['coal', 'ore', 'salt', 'stone'], 'a stone pickaxe also gets iron ore'); assert.strictEqual(stone.stone, 27, '24 x 1.15 = 27.6'); assert.strictEqual(stone.ore, 3, '3 x 1.15 = 3.45');
  const iron = mined('pickaxe_iron', 10); assert.ok(!iron.diamond && iron.stone === 31, 'an iron pickaxe: no diamonds, 24 x 1.3 = 31.2 stone'); assert.strictEqual(iron.goldore, 1, '1 gold ore a day (x1.3)');
  assert.ok(!mined('pickaxe_iron', 20).diamond, 'diamonds need a gold pickaxe');
  assert.strictEqual(mined('pickaxe_gold', 20).diamond, 1, 'a gold pickaxe: diamonds, 0.5 a day x 1.45 over two days = 1.45');
  const dia = mined('pickaxe_diamond', 20); assert.strictEqual(dia.diamond, 1); assert.ok(dia.stone > mined('pickaxe_gold', 20).stone, 'the diamond pickaxe is the fastest');
  // the poor biomes are rich in gold and diamonds (snow x2, tundra and desert x1.6)
  const temperate = mined('pickaxe_iron', 40, 0).goldore, snow = mined('pickaxe_iron', 40, 4).goldore;
  assert.strictEqual(temperate, 5); assert.strictEqual(snow, 10, 'snow doubles gold ore'); assert.strictEqual(mined('pickaxe_iron', 40, 1).goldore, 8, 'desert x1.6');
  assert.strictEqual(mined('pickaxe', 10, 4).stone, 24, 'stone is the same everywhere');
  const w = world(true); worker(w, at(20, 8)); for (let h = 0; h < 5; h++) P.produce(w.st, w.rooms()); assert.deepStrictEqual(K.contents(w.st, w.open), {}, 'no pickaxe in any store: nothing');
}
// ---- tools wear out with every use; better tools last longer and work faster (+15 % per tier, as in Warrenwick)
{
  assert.deepStrictEqual(Object.keys(G.TOOLS).filter((g) => G.TOOLS[g].kind !== 'rod').length, 10, 'axe and pickaxe in five steps (and the fishing rod besides)');
  for (const k of ['axe', 'pickaxe']) { const steps = ['', '_stone', '_iron', '_gold', '_diamond'].map((t) => G.TOOLS[k + t]); steps.forEach((x, i) => { if (i) assert.ok(x.uses > steps[i - 1].uses && x.speed > steps[i - 1].speed, k + ' step ' + i + ' lasts longer and works faster'); }); }
  assert.strictEqual(G.TOOLS.axe.uses, 50, 'a wooden axe: 2 % per tree = 50 trees'); assert.strictEqual(G.TOOLS.pickaxe.uses, 70, 'a wooden pickaxe: 15 % per trip = 7 days of 10 hours'); assert.strictEqual(G.TOOLS.axe_iron.speed, 1.3);
  const trees = (w, n) => { for (let k = 0; k < n; k++) w.st.land.tree[at(24 + k, 3)] = 1; };
  const felled = (w, n) => { let c = 0; for (let k = 0; k < n; k++) if (!w.st.land.tree[at(24 + k, 3)]) c++; return c; };
  const day = (axe) => { const w = world(true); worker(w, at(20, 3)); trees(w, 30); K.put(w.st, w.open, axe, 1); for (let h = 0; h < 10; h++) { P.produce(w.st, w.rooms()); K.remove(w.st, w.open, 'log', 99); } return { felled: felled(w, 30), w }; };
  assert.deepStrictEqual(['axe', 'axe_stone', 'axe_iron', 'axe_gold', 'axe_diamond'].map((a) => day(a).felled), [10, 11, 13, 14, 16], 'trees in a day of 10 hours: 1 an hour x 1, 1.15, 1.3, 1.45, 1.6 (the fraction carries over)');
  const d = day('axe'); assert.strictEqual(G.worn(d.w.st, d.w.open, 'axe'), 10, 'ten uses so far'); assert.ok(K.contents(d.w.st, d.w.open).axe === 1, 'not broken yet');
  // the 50th use breaks the wooden axe
  const old = world(true); worker(old, at(20, 3)); trees(old, 3); K.put(old.st, old.open, 'axe', 1); old.st.wear = { [old.open + ':axe']: 49 };
  P.produce(old.st, old.rooms()); assert.ok(!K.contents(old.st, old.open).axe, 'the 50th tree breaks the axe'); assert.strictEqual(old.st.broken, 1);
  P.produce(old.st, old.rooms()); assert.strictEqual(felled(old, 3), 1, 'no axe left: he waits for the toolsmith');
  // the best tool of the stores is used, the other stays untouched
  const both = world(true); worker(both, at(20, 3)); trees(both, 4); K.put(both.st, both.open, 'axe', 1); K.put(both.st, both.open, 'axe_iron', 1);
  P.produce(both.st, both.rooms()); P.produce(both.st, both.rooms());
  assert.strictEqual(G.worn(both.st, both.open, 'axe_iron'), 2, 'the iron axe is used'); assert.strictEqual(G.worn(both.st, both.open, 'axe'), 0);
  // a wooden pickaxe breaks after 70 hours of work
  const mn = world(true); worker(mn, at(20, 8)); K.put(mn.st, mn.open, 'pickaxe', 1); mn.st.wear = { [mn.open + ':pickaxe']: 69 };
  P.produce(mn.st, mn.rooms()); assert.ok(!K.contents(mn.st, mn.open).pickaxe && mn.st.broken === 1, 'the 70th hour breaks it');
}
// ---- fuel: glass and the smeltery burn coal, 1 coal heats 8 items; no coal, nothing made; the smeltery also smelts gold ore
{
  const w = world(false); w.f.cells[at(2, 3)] = { t: 'item', kind: 'smeltery' }; w.f.plan[at(2, 3)] = { t: 'item', kind: 'smeltery' };
  const rooms = w.rooms(), c = worker(w, at(2, 3)); K.put(w.st, w.shop, 'ore', 12);
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { ore: 12 }, 'no coal: nothing is smelted');
  K.put(w.st, w.shop, 'coal', 1);
  for (let h = 0; h < 4; h++) P.produce(w.st, rooms); // 2 an hour: the 1 coal heats 8, the 5th item has no fire
  assert.deepStrictEqual(say(w), { ore: 4, iron: 8 }, 'one coal = 8 items');
  K.put(w.st, w.shop, 'coal', 1); K.put(w.st, w.shop, 'goldore', 2); K.remove(w.st, w.shop, 'ore', 4);
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { iron: 8, gold: 2 }, 'gold ore is smelted too');
}
// ---- the toolsmith: makes the tools the stores lack (2 of each at most), the lumberjack and miner chips ask for an axe / pickaxe
{
  const w = world(false); w.f.cells[at(2, 3)] = { t: 'item', kind: 'blacksmith' }; w.f.plan[at(2, 3)] = { t: 'item', kind: 'blacksmith' };
  const rooms = w.rooms(); worker(w, at(2, 3)); K.put(w.st, w.shop, 'wood', 15);
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { wood: 10, axe: 1 }, 'the first tool he makes: a wooden axe');
  P.produce(w.st, rooms); P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { axe: 2, pickaxe: 1 }, 'axe 2, then the wooden pickaxe (5 planks each)');
  K.put(w.st, w.shop, 'wood', 2); K.put(w.st, w.shop, 'stone', 3); P.produce(w.st, rooms);
  assert.strictEqual(say(w).axe_stone, 1, 'a stone axe from 3 stone + 2 planks (the axes come before the pickaxes)'); assert.strictEqual(K.total(w.st, w.shop) <= 20, true);
  assert.ok(G.canCraft(w.st, 'blacksmith', 'axe') === 0);
}
{
  const w = world(true), rooms = w.rooms(); w.st.citizens.length = 0;
  const n = G.stockNeeds(w.st, rooms).filter((q) => q.good === 'axe' || q.good === 'pickaxe');
  assert.deepStrictEqual(n.map((q) => q.good).sort(), ['axe', 'pickaxe'], 'both want a tool, in the nearest store with room');
  K.put(w.st, w.open, 'axe', 1); K.put(w.st, w.open, 'pickaxe_iron', 1);
  assert.deepStrictEqual(G.stockNeeds(w.st, rooms).filter((q) => q.good === 'axe' || q.good === 'pickaxe'), [], 'an iron pickaxe will do for the miner');
  assert.strictEqual(B.MATERIALS.blacksmith.wood, 4);
}
// ---- the builder fetches what his orders lack from the stores within reach (not from a house)
{
  const w = world(true); w.st.strict = true; K.put(w.st, w.shop, 'wood', 5);
  B.draw(w.st, 0, 12, 10, { t: 'door' }); B.draw(w.st, 0, 13, 10, { t: 'door' }); B.build(w.st);
  assert.deepStrictEqual(G.needs(w.st), { wood: 6 });
  assert.strictEqual(G.fetch(w.st, w.rooms()), 5, 'he takes what the stores have'); assert.strictEqual(w.st.builder.inv.wood, 5); assert.deepStrictEqual(say(w), {});
  assert.deepStrictEqual(G.needs(w.st), { wood: 1 }); assert.strictEqual(G.fetch(w.st, w.rooms()), 0);
  K.put(w.st, w.open, 'wood', 3); assert.strictEqual(G.fetch(w.st, w.rooms()), 1, 'the second store helps with the rest'); assert.strictEqual(K.contents(w.st, w.open).wood, 2);
  const far = world(true); far.st.strict = true; far.st.builder.x = 59; far.st.builder.y = 13; K.put(far.st, far.shop, 'wood', 5); B.draw(far.st, 0, 12, 10, { t: 'door' }); B.build(far.st);
  assert.strictEqual(G.fetch(far.st, far.rooms()), 0, 'a store farther than ' + K.RANGE + ' tiles from the builder is not reached');
}
// ---- the player puts goods into a store and takes them out
{
  const w = world(true); G.add(w.st, 'log', 3); G.add(w.st, 'wood', 2);
  assert.strictEqual(G.putAll(w.st, w.shop), 5); assert.deepStrictEqual(say(w), { log: 3, wood: 2 }); assert.deepStrictEqual(w.st.me.inv, {});
  G.add(w.st, 'stone', 30); assert.strictEqual(G.putAll(w.st, w.shop), 15, 'only what fits (20 in all)'); assert.strictEqual(G.have(w.st, 'stone'), 15);
  assert.strictEqual(G.takeAll(w.st, w.shop), 20); assert.deepStrictEqual(say(w), {}); assert.strictEqual(G.have(w.st, 'log'), 3);
}
console.log('RESULT: PASS (production: crafting workers, lumberjack + saplings, miner, builder fetches, put in / take out)');
