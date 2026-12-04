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
  const rooms = w.rooms(); worker(w, at(2, 3)); for (const [g, n] of Object.entries(from)) K.put(w.st, w.shop, g, n);
  P.produce(w.st, rooms);
  for (const [g, n] of Object.entries(to)) assert.strictEqual(say(w)[g], n, kind + ' made ' + n + ' ' + g + ' in an hour');
}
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
// ---- the miner: 2 stone an hour, every third hour 1 iron ore too
{
  const w = world(true), rooms = w.rooms(); worker(w, at(20, 8));
  for (let h = 0; h < 3; h++) P.produce(w.st, rooms); assert.deepStrictEqual(K.contents(w.st, w.open), {}, 'no pickaxe: nothing');
  K.put(w.st, w.open, 'pickaxe', 1); for (let h = 0; h < 3; h++) P.produce(w.st, rooms);
  assert.deepStrictEqual(K.contents(w.st, w.open), { pickaxe: 1, stone: 6 }, 'a wooden pickaxe brings stone, never ore');
  K.remove(w.st, w.open, 'stone', 6); K.put(w.st, w.open, 'pickaxe_stone', 1); for (let h = 0; h < 3; h++) P.produce(w.st, rooms);
  assert.strictEqual(K.contents(w.st, w.open).ore, 1, 'a stone pickaxe also gets ore'); assert.strictEqual(K.contents(w.st, w.open).stone, 6);
}
// ---- the toolsmith: makes the tools the stores lack (2 of each at most), the lumberjack and miner chips ask for an axe / pickaxe
{
  const w = world(false); w.f.cells[at(2, 3)] = { t: 'item', kind: 'blacksmith' }; w.f.plan[at(2, 3)] = { t: 'item', kind: 'blacksmith' };
  const rooms = w.rooms(); worker(w, at(2, 3)); K.put(w.st, w.shop, 'wood', 15);
  P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { wood: 10, axe: 1 }, 'the first tool he makes: an axe');
  P.produce(w.st, rooms); P.produce(w.st, rooms); assert.deepStrictEqual(say(w), { axe: 2, pickaxe: 1 }, 'axe 2, then the wooden pickaxe (5 planks each)');
  K.put(w.st, w.shop, 'wood', 2); K.put(w.st, w.shop, 'stone', 3); P.produce(w.st, rooms);
  assert.strictEqual(say(w).pickaxe_stone, 1, 'a stone pickaxe from 3 stone + 2 planks'); assert.strictEqual(K.total(w.st, w.shop) <= 20, true);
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
