// THE HERDERS (pure logic) - Warrenwick's ColonySim scripts/herding.gd (docs/HERDERS.md): four huts, each keeps ONE species of its class: shepherd (sheep, goat, bighorn, llama: wool),
// cowhand (cow, reindeer, camel, deer: milk), chicken herder (chicken, cassowary, penguin: eggs), swineherd (pig, boar, capybara: only meat). The animals live in the block's DATA
// (st.herds[tile]: records with age in game hours, rest time and product timer). The herder TAMES the first two wild animals of a species that lives in the biome (Warrenwick: the nearest wild
// one within 80 blocks; Pocket has no wild animals on the map, so the biome's species list decides), then only BREEDS: two adults that are off cooldown and food (wheat; pigs carrots), one
// item per attempt. He BUTCHERS an adult with an AXE when more than 3 adults live there, with the chance 0.5 x (adults / max)^4 per decision (max = 2 animals per building level):
// a herd hovers at 3-4 adults and the surplus becomes meat (+ 1 leather). Babies grow up in 40 hours, an adult rests 10 hours after breeding; per adult a product every 12 h (milk),
// 24 h (wool), 8 h (egg); a pen holds 2 x max + 2. The speeds are the original's placeholders; ACTIONS_PER_HOUR (what he does in one hour of work) is Pocket's own placeholder.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const G = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const HUTS = { shepherd: 'sheep', cowboy: 'cow', chickenherder: 'chicken', swineherder: 'pig' };
  const CLASSES = { shepherd: ['sheep', 'goat', 'bighorn', 'llama'], cowboy: ['cow', 'reindeer', 'camel', 'deer'], chickenherder: ['chicken', 'cassowary', 'penguin'], swineherder: ['pig', 'boar', 'capybara'] };
  // what lives where (animals.gd BIOME_SPECIES, the herd animals only): Pocket's biomes temperate 0, desert 1, rainforest 2, tundra 3, snow 4
  const BIOME_SPECIES = [
    { sheep: 1.0, cow: 1.0, pig: 1.0, chicken: 1.0, goat: 0.6, deer: 1.2, boar: 0.8 },
    { camel: 1.0, goat: 1.0 },
    { capybara: 1.0, pig: 0.7, cassowary: 0.8 },
    { reindeer: 1.0, deer: 0.6, sheep: 0.8, llama: 0.6 },
    { reindeer: 0.8, bighorn: 1.2, penguin: 1.2 },
  ];
  const PRODUCT = { sheep: ['wool', 24], llama: ['wool', 24], cow: ['milk', 12], goat: ['milk', 12], reindeer: ['milk', 12], camel: ['milk', 12], chicken: ['egg', 8], cassowary: ['egg', 8], penguin: ['egg', 8] };
  const MEAT = { sheep: 2, cow: 4, pig: 3, chicken: 1, goat: 2, reindeer: 3, camel: 4, capybara: 2, cassowary: 2, deer: 3, boar: 3, bighorn: 2, penguin: 1, llama: 3 };
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const PER_LEVEL = 2, START_ANIMALS = 2, BUTCHER_MIN = 3, BABY_HOURS = 40, BREED_COOLDOWN_H = 10, ACTIONS_PER_HOUR = 6;
  const NAMES = { shepherd: 'Shepherd', cowboy: 'Cowhand', chickenherder: 'Chicken herder', swineherder: 'Swineherd' };
  const JOBNAME = { shepherd: 'shepherd', cowboy: 'cowhand', chickenherder: 'chicken herder', swineherder: 'swineherd' };

  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const herdOf = (st, tile) => { st.herds = st.herds || {}; return st.herds[tile] || (st.herds[tile] = { animals: [], rid: 0, tamed: 0, born: 0, butchered: 0, collected: 0 }); };
  const kindAt = (st, tile) => { const c = st.floors[0].cells[tile]; return c && c.t === 'item' && HUTS[c.kind] ? c.kind : null; };
  const levelOf = (st, tile) => G().levelOf(st, tile);
  const maxAnimals = (st, tile) => levelOf(st, tile) * tn(st, 'herding.perLevel');
  const penCap = (st, tile) => maxAnimals(st, tile) * 2 + 2;
  const adultsOf = (h) => h.animals.filter((r) => r.age >= 0);
  const rnd = (st) => { st.herdSeed = (Math.imul(st.herdSeed || 12345, 1103515245) + 12345) >>> 0; return (st.herdSeed >>> 8) / 16777216; };
  const newRec = (h, age) => ({ id: ++h.rid, age, cool: 0, prod: 0 });
  const breedFood = (sp) => (sp === 'pig' || sp === 'boar' ? 'carrot' : 'grain'); // (carrots for pigs and boars, wheat for the others)
  // the species the herder can tame here: the usual one of the hut if it lives in the biome, else the most common of his class (null: none lives here)
  function wild(st, tile, kind) {
    const w = BIOME_SPECIES[Wd().biomeAt(st, tile)] || {}; let best = null; if (w[HUTS[kind]]) return HUTS[kind]; // (the usual animal of the hut if it lives here)
    for (const sp of CLASSES[kind]) if (w[sp] && (!best || w[sp] > w[best])) best = sp;
    return best;
  }
  const speciesOf = (st, tile, kind) => herdOf(st, tile).species || null;
  const butcherChance = (st, tile) => { const a = adultsOf(herdOf(st, tile)).length, m = Math.max(maxAnimals(st, tile), 1); return a <= BUTCHER_MIN ? 0 : 0.5 * Math.pow(a, 4) / Math.pow(m, 4); };

  // every game hour: the animals grow up, rest and ripen their products
  function hour(st) {
    for (const key of Object.keys(st.herds || {})) {
      const tile = +key, h = st.herds[tile]; if (!kindAt(st, tile)) continue;
      const prod = PRODUCT[h.species];
      for (const r of h.animals) {
        if (r.age < 0) { r.age = Math.min(r.age + 1, 0); continue; }
        r.cool = Math.max(0, r.cool - 1);
        if (prod) r.prod = Math.min(r.prod + 1, prod[1] * 3);
      }
    }
  }
  // what is missing now (shown on the card): 'axe', a food, or null
  function missing(st, rooms, tile) {
    const h = herdOf(st, tile), a = adultsOf(h);
    if (h.animals.length < START_ANIMALS || !a.length) return null;
    if (a.length > BUTCHER_MIN && !G().bestTool(st, rooms, 'axe', tile)) return 'axe';
    if (h.animals.length < penCap(st, tile) && a.filter((r) => r.cool <= 0).length >= 2 && !K().nearest(st, rooms, tile, (k) => store(st, rooms)(k) && (K().contents(st, k)[breedFood(h.species)] || 0) > 0)) return breedFood(h.species);
    return null;
  }
  // ONE action of the herder; returns what he did ('tame', 'butcher', 'collect', 'breed') or ''
  function act(st, rooms, tile, kind) {
    const h = herdOf(st, tile), ok = store(st, rooms), Kk = K();
    const free = () => Kk.chests(st, rooms).reduce((n, k) => n + (ok(k) ? Kk.CAP - Kk.total(st, k) : 0), 0);
    if (h.animals.length < START_ANIMALS) { // the start: he tames animals that live here, one at a time (the first decides the species)
      const sp = h.species || wild(st, tile, kind);
      if (!sp) { h.noWild = true; return ''; }
      h.noWild = false; h.species = sp; h.animals.push(newRec(h, 0)); h.tamed++; return 'tame';
    }
    const sp = h.species, adults = adultsOf(h);
    if (adults.length && rnd(st) < butcherChance(st, tile)) {
      const axe = G().bestTool(st, rooms, 'axe', tile);
      if (axe && free() >= (MEAT[sp] || 2) + 1) {
        const r = adults[Math.floor(rnd(st) * adults.length)]; h.animals.splice(h.animals.indexOf(r), 1);
        Kk.deposit(st, rooms, tile, 'meat', MEAT[sp] || 2, ok); Kk.deposit(st, rooms, tile, 'leather', 1, ok); G().wear(st, axe); h.butchered++; return 'butcher';
      }
    }
    const prod = PRODUCT[sp];
    if (prod && free() >= 1) { const r = adults.find((q) => q.prod >= prod[1]); if (r) { r.prod -= prod[1]; Kk.deposit(st, rooms, tile, prod[0], 1, ok); h.collected++; return 'collect'; } }
    if (h.animals.length < penCap(st, tile)) {
      const ready = adults.filter((r) => r.cool <= 0);
      if (ready.length >= 2) {
        const food = Kk.nearest(st, rooms, tile, (k) => ok(k) && (Kk.contents(st, k)[breedFood(sp)] || 0) > 0);
        if (food != null) { Kk.remove(st, food, breedFood(sp), 1); ready[0].cool = ready[1].cool = tn(st, 'herding.breedCooldown'); h.animals.push(newRec(h, -BABY_HOURS)); h.born++; return 'breed'; }
      }
    }
    return '';
  }
  // one hour of work of the herder standing at the block
  function work(st, rooms, tile) {
    const kind = kindAt(st, tile); if (!kind) return 0;
    let n = 0; for (let i = 0; i < tn(st, 'herding.actions'); i++) { if (!act(st, rooms, tile, kind)) break; n++; }
    return n;
  }
  // the lines for the card of a herder block
  function info(st, rooms, tile) {
    const kind = kindAt(st, tile); if (!kind) return [];
    const h = herdOf(st, tile), a = adultsOf(h), out = [];
    if (!h.species) { const w = wild(st, tile, kind); out.push(w ? 'No animals yet: the ' + JOBNAME[kind] + ' tames ' + START_ANIMALS + ' ' + w + ' that live here, then he breeds them.' : 'No ' + CLASSES[kind].join(' / ') + ' live in this biome: nothing to tame here.'); return out; }
    const prod = PRODUCT[h.species];
    out.push('Keeps ' + h.species + ': ' + a.length + ' adults, ' + (h.animals.length - a.length) + ' young; at most ' + maxAnimals(st, tile) + ' adults are kept (2 per building level), the pen holds ' + penCap(st, tile) + '. ' + (prod ? 'Each adult gives ' + prod[0] + ' every ' + prod[1] + ' hours. ' : 'It gives meat only. ') + 'More than ' + BUTCHER_MIN + ' adults: the surplus is butchered (needs an axe in a store) for ' + (MEAT[h.species] || 2) + ' meat and 1 leather.');
    const m = missing(st, rooms, tile); if (m) out.push(m === 'axe' ? 'Waits for an axe in a store (to butcher).' : 'Waits for ' + m + ' in a store (to breed).');
    out.push('So far: ' + h.tamed + ' tamed, ' + h.born + ' born, ' + h.collected + ' ' + (prod ? prod[0] : 'products') + ', ' + h.butchered + ' butchered.');
    return out;
  }
  const api = { HUTS, CLASSES, BIOME_SPECIES, PRODUCT, MEAT, NAMES, JOBNAME, PER_LEVEL, START_ANIMALS, BUTCHER_MIN, BABY_HOURS, BREED_COOLDOWN_H, ACTIONS_PER_HOUR, herdOf, kindAt, maxAnimals, penCap, adultsOf, breedFood, wild, butcherChance, hour, missing, act, work, info, speciesOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Herding = api;
})(typeof window !== 'undefined' ? window : globalThis);
