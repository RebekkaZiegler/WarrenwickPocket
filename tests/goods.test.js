const assert = require('assert');
const Wd = require('../js/world.js'), B = require('../js/builder.js'), G = require('../js/goods.js');

function flat() {
  const st = B.newState(20, 14, 1);
  st.land = { ground: new Uint8Array(280).fill(Wd.GRASS), tree: new Uint8Array(280), biome: new Uint8Array(280), tint: [] };
  st.builder.x = 2; st.builder.y = 2;
  return st;
}
const q = (x, y) => y * 20 + x;
const work = (st) => { let n = 0; while (B.pending(st).length && n++ < 20000) B.step(st, 0.05); return B.pending(st).length; };

// ---- collecting: a click on a tree, mountain, sand, soil or grass puts goods in the bag
{
  const st = flat();
  st.land.tree[q(3, 3)] = 1; st.land.ground[q(5, 5)] = Wd.ROCK; st.land.ground[q(6, 5)] = Wd.PEAK; st.land.ground[q(7, 5)] = Wd.SAND; st.land.ground[q(8, 5)] = Wd.DIRT; st.land.ground[q(9, 5)] = Wd.RIVER;
  assert.deepStrictEqual(G.harvestInfo(st, q(3, 3)), { good: 'log', n: Wd.WOOD[1], verb: 'Fell' }, 'a tree gives logs, nothing is said about planks yet');
  assert.deepStrictEqual(G.harvest(st, q(3, 3)), { good: 'log', n: Wd.WOOD[1] });
  assert.strictEqual(G.have(st, 'log'), Wd.WOOD[1]); assert.strictEqual(st.land.tree[q(3, 3)], 0, 'the tree is gone'); assert.ok(st.felled[q(3, 3)]);
  assert.strictEqual(G.harvestInfo(st, q(3, 3)).good, 'flax', 'it is not felled twice: the grass under it is left');
  assert.deepStrictEqual(G.harvest(st, q(7, 5)), { good: 'sand', n: 2 }); assert.deepStrictEqual(G.harvest(st, q(7, 5)), { good: 'sand', n: 2 }, 'sand comes back');
  assert.deepStrictEqual(G.harvest(st, q(8, 5)), { good: 'clay', n: 1 });
  assert.deepStrictEqual(G.harvest(st, q(4, 4)), { good: 'flax', n: 1 }, 'grass gives flax');
  assert.strictEqual(G.harvest(st, q(9, 5)).why, 'Nothing to collect here.', 'water gives nothing');
  for (let k = 0; k < 3; k++) assert.deepStrictEqual(G.harvest(st, q(5, 5)), { good: 'stone', n: 2 });
  assert.strictEqual(G.harvest(st, q(5, 5)).why, 'This place is mined out.', 'a mountain tile runs out');
  assert.strictEqual(G.have(st, 'stone'), 6);
  for (let k = 0; k < 3; k++) G.harvest(st, q(6, 5));
  assert.strictEqual(G.have(st, 'ore'), 3); assert.ok(G.harvest(st, q(6, 5)).why);
  B.draw(st, 0, 10, 10, { t: 'wall' });
  assert.strictEqual(G.harvestInfo(st, q(10, 10)), null, 'nothing is collected from under a block or a drawing');
}

// ---- crafting: sawmill 1 log = 4 planks; needs the goods in the bag; "all" uses everything
{
  const st = flat();
  assert.strictEqual(G.craft(st, 'sawmill', 'planks', 1), 0, 'no logs, no planks');
  G.add(st, 'log', 5);
  assert.strictEqual(G.canCraft(st, 'sawmill', 'planks'), 5);
  assert.strictEqual(G.craft(st, 'sawmill', 'planks', 2), 2); assert.strictEqual(G.have(st, 'wood'), 8); assert.strictEqual(G.have(st, 'log'), 3);
  assert.strictEqual(G.craft(st, 'sawmill', 'planks', 'all'), 3); assert.strictEqual(G.have(st, 'wood'), 20); assert.ok(!('log' in st.me.inv), 'an empty good leaves the bag');
  G.add(st, 'flax', 7); assert.strictEqual(G.craft(st, 'weaver', 'cloth', 'all'), 2, '3 flax make 1 cloth'); assert.strictEqual(G.have(st, 'flax'), 1);
  G.add(st, 'sand', 2); G.add(st, 'ore', 1);
  assert.strictEqual(G.craft(st, 'glassblower', 'glass', 'all'), 2); assert.strictEqual(G.craft(st, 'smeltery', 'iron', 'all'), 1);
  assert.deepStrictEqual([G.have(st, 'glass'), G.have(st, 'iron'), G.have(st, 'cloth')], [2, 1, 2]);
  assert.strictEqual(G.craft(st, 'sawmill', 'nonsense', 1), 0); assert.strictEqual(G.craft(st, 'nowhere', 'planks', 1), 0);
}

// ---- the builder only builds with materials (st.strict); the missing goods are counted; "Add" hands them over
{
  const st = flat(); st.strict = true;
  B.draw(st, 0, 5, 5, { t: 'door' }); B.draw(st, 0, 6, 5, { t: 'door' }); B.draw(st, 0, 7, 5, { t: 'item', kind: 'chair' }); B.build(st);
  assert.deepStrictEqual(G.needs(st), { wood: 3 + 3 + 1 }, 'two doors and a chair: 7 planks');
  assert.strictEqual(work(st), 3, 'nothing is built without the materials'); assert.strictEqual(st.unaffordable, 3);
  assert.ok(!st.floors[0].cells[q(5, 5)]);
  // not creative: from the bag, as far as it goes
  assert.strictEqual(G.give(st, 'wood'), 0, 'nothing in the bag, nothing to give'); assert.deepStrictEqual(st.builder.inv, {});
  G.add(st, 'wood', 4);
  assert.strictEqual(G.give(st, 'wood'), 4); assert.strictEqual(G.have(st, 'wood'), 0); assert.deepStrictEqual(G.needs(st), { wood: 3 });
  work(st);
  const built = [q(5, 5), q(6, 5), q(7, 5)].filter((i) => st.floors[0].cells[i]).length;
  assert.ok(built >= 1 && built < 3, 'with 4 planks not everything (7) is built: ' + built);
  assert.strictEqual(B.pending(st).length, 3 - built);
  // creative: out of nothing; the bag stays as it is
  st.creative = true; G.add(st, 'wood', 2);
  const short = G.needs(st).wood; assert.ok(short > 0);
  assert.strictEqual(G.give(st, 'wood'), short); assert.strictEqual(G.have(st, 'wood'), 2, 'creative takes nothing from the bag');
  assert.strictEqual(work(st), 0, 'now everything is built'); assert.deepStrictEqual(G.needs(st), {});
  assert.deepStrictEqual(st.builder.inv, {}, 'he used it all up');
}

// ---- tearing something down gives its materials back to him, and the count knows it (no double asking)
{
  const st = flat(); st.strict = true; st.creative = true;
  B.draw(st, 0, 5, 5, { t: 'door' }); B.build(st); G.give(st, 'wood'); assert.strictEqual(work(st), 0);
  assert.ok(st.floors[0].cells[q(5, 5)]);
  B.demolish(st, 0, 5, 5, true); B.draw(st, 0, 8, 8, { t: 'door' }); B.build(st);
  assert.deepStrictEqual(G.needs(st), {}, 'the old door pays for the new one');
  assert.strictEqual(work(st), 0); assert.ok(st.floors[0].cells[q(8, 8)] && !st.floors[0].cells[q(5, 5)]);
}

// ---- a moved piece of furniture needs nothing new
{
  const st = flat(); st.strict = true; st.creative = true;
  B.draw(st, 0, 5, 5, { t: 'item', kind: 'table' }); B.build(st); G.give(st, 'wood'); work(st);
  assert.ok(B.move(st, 0, q(5, 5), 9, 9));
  assert.deepStrictEqual(G.needs(st), {}); assert.strictEqual(work(st), 0); assert.ok(st.floors[0].cells[q(9, 9)]);
}

// ---- the work blocks cost something the player can get: the sawmill is made of logs (the first planks come from it)
assert.deepStrictEqual(B.MATERIALS.sawmill, { log: 4 });
for (const k of Object.keys(G.STATIONS)) assert.ok(B.MATERIALS[k], k + ' can be built');

// ---- the old behaviour stays where nobody asked for materials (no st.strict): everything is built for free
{
  const st = flat(); B.draw(st, 0, 5, 5, { t: 'door' }); B.build(st);
  assert.strictEqual(work(st), 0); assert.deepStrictEqual(G.needs(st), {});
}
console.log('RESULT: PASS (goods: collecting, crafting, materials, give, creative)');
