// GOODS (pure logic): what the player collects, crafts and hands to the builder.
//   st.me = { inv: {good: n} }  is the player's BAG; st.creative (true: goods the builder lacks are simply added, nothing is taken from the bag).
//   The builder builds only with materials he carries (st.strict, see builder.js). What an open order lacks is shown as a number per good
//   (needs); "Add" (give) hands it over: in creative mode out of nothing, otherwise out of the bag.
//   Collecting: click a tree (logs), mountain (stone), mountain peak (iron ore), sand (sand), soil (clay) or grass (flax).
//   Crafting: the work blocks sawmill (log -> planks), glassblower (sand -> glass), smeltery (ore -> iron), weaver (flax -> cloth).
//   "wood" is PLANKS, "log" is what the trees give. Amounts are placeholders (the sawmill's 1 log = 4 planks is the MineColonies / vanilla rule).
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const K = typeof module !== 'undefined' ? require('./stock.js') : root.Stock;
  const C = typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens;
  const B = typeof module !== 'undefined' ? require('./builder.js') : root.Builder;

  const NAMES = { log: 'Logs', wood: 'Planks', stone: 'Stone', sand: 'Sand', glass: 'Glass', ore: 'Iron ore', iron: 'Iron', flax: 'Flax', cloth: 'Cloth', clay: 'Clay', wax: 'Wax', cured: 'Cured meals', smoked: 'Smoked meals', flour: 'Flour', coal: 'Coal', salt: 'Salt', goldore: 'Gold ore', gold: 'Gold', diamond: 'Diamond', grain: 'Grain', meals: 'Meals', axe: 'Wooden axe', axe_stone: 'Stone axe', axe_iron: 'Iron axe', axe_gold: 'Gold axe', axe_diamond: 'Diamond axe', pickaxe_gold: 'Gold pickaxe', pickaxe_diamond: 'Diamond pickaxe', pickaxe: 'Wooden pickaxe', pickaxe_stone: 'Stone pickaxe', pickaxe_iron: 'Iron pickaxe' };
  // where a good comes from (shown on the cards)
  const SOURCE = { log: 'Fell trees: select a tree and press Fell.', wood: 'Craft planks from logs at a Sawmill.', stone: 'Mine mountains: select a mountain tile.', sand: 'Dig sand: select a sand tile.', glass: 'Craft glass from sand at a Glassblower.', ore: 'Mine a mountain peak.', iron: 'Smelt iron ore at a Smeltery.', flax: 'Cut grass: select a grass tile.', cloth: 'Weave flax into cloth at a Weaver.', clay: 'Dig soil: select a soil tile.', wax: 'Not to be had (candles come ready-made from the beekeeper).', cured: 'The cook salts meals above 12 fresh ones (1 meal + 1 salt).', smoked: 'The cook smokes meals above 12 fresh ones over a fire (1 meal + 1 coal) when there is no salt: keeps like cured food.', flour: 'The cook grinds the grain above 24 into flour (1 : 1): it keeps 540 days and is cooked like grain when the grain is gone.', coal: 'A miner brings it (any pickaxe): fuel for glass and iron.', salt: 'A miner brings it (any pickaxe). Salt is for CURING food so that it keeps.', goldore: 'Mine it with an iron pickaxe or better (a miner brings it).', gold: 'Smelt gold ore at a Smeltery.', diamond: 'Mine it with a gold pickaxe or better (a miner brings it).', axe_gold: 'Craft it at a Blacksmith (3 gold, 2 planks).', axe_diamond: 'Craft it at a Blacksmith (3 diamonds, 2 planks).', pickaxe_gold: 'Craft it at a Blacksmith (3 gold, 2 planks).', pickaxe_diamond: 'Craft it at a Blacksmith (3 diamonds, 2 planks).', grain: 'Nothing in the bag yet makes grain: the farm grows it into its chest.', meals: 'Nothing in the bag yet makes meals: the kitchen cooks them from grain.', axe: 'Craft it at a Blacksmith (5 planks).', axe_stone: 'Craft it at a Blacksmith (3 stone, 2 planks).', axe_iron: 'Craft it at a Blacksmith (3 iron, 2 planks).', pickaxe: 'Craft it at a Blacksmith (5 planks).', pickaxe_stone: 'Craft it at a Blacksmith (3 stone, 2 planks).', pickaxe_iron: 'Craft it at a Blacksmith (3 iron, 2 planks).' };
  const Cr = typeof module !== 'undefined' ? require('./crops.js') : root.Crops;
  const Dy = typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing;
  Cr.NAMES.forEach((n, i) => { const g = Cr.goodOf(i); if (g === 'grain' || g === 'flax') return; NAMES[g] = n; SOURCE[g] = 'Grown on a Farm (choose the crop on the farm card; only what grows naturally in the biome).'; });
  NAMES.bread = 'Bread'; SOURCE.bread = 'Bake it at a Baker block (3 grain -> 5 bread; needs fuel: coal, or logs and planks). Automatic only from the grain above 24; an order bakes whatever you ask. Cooked food: keeps 15 days.';
  NAMES.flatbread = 'Flatbread'; SOURCE.flatbread = 'Bake it at a Baker block (2 durum -> 2 flatbread; needs fuel). Cooked food: keeps 15 days.';
  Object.assign(NAMES, { wool: 'Wool', milk: 'Milk', egg: 'Egg', meat: 'Meat', leather: 'Leather' });
  Object.assign(SOURCE, { wool: 'A shepherd gets it from sheep and llamas (every 24 hours per adult). No use yet.', milk: 'A cowhand gets it from cows, goats, reindeer and camels (every 12 hours per adult).', egg: 'A chicken herder gets it from chickens, cassowaries and penguins (every 8 hours per adult).', meat: 'A herder butchers the surplus of his herd (needs an axe in a store). All meat is one kind. Raw: the cook makes meals of it.', leather: 'Every butchered animal gives 1 leather. No use yet.' });
  Object.assign(NAMES, { butter: 'Butter', cheddar: 'Cheddar', feta: 'Feta', yoghurt: 'Yoghurt', cream_cheese: 'Cream cheese', manchet_bread: 'Manchet bread', lembas_scone: 'Lembas scone', cookie: 'Cookie', mintchoco_cheesecake: 'Mint-choc cheesecake', sugary_bread: 'Sugary bread', muffin: 'Muffin', pumpkin_pie: 'Pumpkin pie', milky_bread: 'Milky bread', cake: 'Cake', mushroom_pizza: 'Mushroom pizza', cheese_pizza: 'Cheese pizza', plain_cheesecake: 'Cheesecake', sugar: 'Sugar' });
  for (const g of ['butter', 'cheddar', 'feta', 'yoghurt', 'cream_cheese']) SOURCE[g] = 'The cook makes it from milk by the way (butter 6 milk -> 3, cheddar 4 -> 2, feta 2 -> 1, yoghurt 2 -> 2, cream cheese 4 -> 2); he keeps 8 of each.';
  for (const g of ['manchet_bread', 'lembas_scone', 'sugary_bread', 'cookie', 'mintchoco_cheesecake', 'muffin', 'pumpkin_pie', 'milky_bread', 'cake', 'mushroom_pizza', 'cheese_pizza', 'plain_cheesecake']) SOURCE[g] = 'Bake it at a Baker block' + ({ pumpkin_pie: ' of level 3', sugary_bread: ' of level 3', cookie: ' of level 2', mintchoco_cheesecake: ' of level 4', milky_bread: ' of level 4', cake: ' of level 4', mushroom_pizza: ' of level 4', cheese_pizza: ' of level 4', plain_cheesecake: ' of level 4' }[g] || '') + ' (needs fuel; the ingredients are on its card).';
  SOURCE.sugar = 'The planter turns sugar cane into sugar (1 : 1, up to 32). Only the rainforest grows sugar cane.';
  NAMES.sugarbeet = 'Sugar beet'; SOURCE.sugarbeet = 'A planter grows it in temperate and tundra land (not in winter): it is made into sugar like sugar cane.';
  Object.assign(NAMES, { bamboo: 'Bamboo', cactus: 'Cactus', kelp: 'Kelp', paper: 'Paper' }); Object.assign(SOURCE, { bamboo: 'A planter grows it in the rainforest. No use yet.', cactus: 'A planter grows it in the desert. No use yet.', kelp: 'A planter grows it where there is water within 14 tiles (not in the snow). The baker dries it.', paper: 'The planter makes it from sugar cane (3 -> 3, up to 16) once there is enough sugar. No use yet.' });
  for (const g of ["stew_trencher","steak_dinner","schnitzel","lamb_stew","hand_pie","fish_dinner","eggplant_dolma","bowl","cooked_rice","chicken_broth","borscht","pita_hummus","spicy_eggplant","stuffed_pepper","stuffed_pita","cornmeal","tortillas","raw_noodle","soy_sauce","tacos","ramen","sushi_roll"]) { NAMES[g] = NAMES[g] || (g[0].toUpperCase() + g.slice(1)).replace(/_/g, ' '); }
  NAMES.cooked_rice = 'Cooked rice'; NAMES.raw_noodle = 'Raw noodle'; NAMES.soy_sauce = 'Soy sauce'; NAMES.chicken_broth = 'Chicken broth'; NAMES.stew_trencher = 'Stew trencher'; NAMES.steak_dinner = 'Steak dinner'; NAMES.lamb_stew = 'Lamb stew'; NAMES.hand_pie = 'Hand pie'; NAMES.fish_dinner = 'Fish dinner'; NAMES.eggplant_dolma = 'Eggplant dolma'; NAMES.pita_hummus = 'Pita hummus'; NAMES.spicy_eggplant = 'Spicy eggplant'; NAMES.stuffed_pepper = 'Stuffed pepper'; NAMES.stuffed_pita = 'Stuffed pita'; NAMES.sushi_roll = 'Sushi roll'; NAMES.fish = 'Fish';
  for (const g of ["stew_trencher","steak_dinner","schnitzel","lamb_stew","hand_pie","fish_dinner","eggplant_dolma","borscht","pita_hummus","spicy_eggplant","stuffed_pepper","stuffed_pita","tacos","ramen","sushi_roll"]) SOURCE[g] = 'A dish of the chef: the Kitchen block of level 4 makes it (the ingredients are on its card; he keeps 6).';
  for (const g of ["bowl","cooked_rice","chicken_broth","cornmeal","tortillas","raw_noodle","soy_sauce"]) SOURCE[g] = 'A preparation of the chef (nobody eats it): made at a level 4 Kitchen only when a dish needs it.';
  SOURCE.fish = 'A fisherman catches it at a pond, lake, river or the sea (needs a fishing rod). Raw: the cook turns spare fish into meals, the chef makes fish dinner and sushi roll of it. Keeps 60 days.';
  NAMES.fishing_rod = 'Fishing rod'; SOURCE.fishing_rod = 'Craft it at a Blacksmith (3 planks + 2 flax). A fisherman needs one in a store; it wears (64 casts).';
  NAMES.book = 'Book'; SOURCE.book = 'A planter binds it from 1 leather + 3 paper (up to 8). No use yet (Warrenwick: the school and research use paper).';
  NAMES.dried_kelp = 'Dried kelp'; SOURCE.dried_kelp = 'Dry it at a Baker block (1 kelp -> 1; needs fuel; he keeps 8). An ingredient of ramen and sushi (the chef is not built yet). Never spoils.';
  NAMES.linen_clothes = 'Linen clothes'; SOURCE.linen_clothes = 'Weave it at a Weaver block (3 flax -> 1; he keeps 8). Hot lands want linen. Residents wear one for 40 days.';
  Object.assign(NAMES, { wool_clothes: 'Wool clothes', shoes: 'Shoes' }); Object.assign(SOURCE, { wool_clothes: 'Weave it at a Weaver block (3 wool -> 1; he keeps 8).', shoes: 'Make them at a Weaver block (1 leather -> 1 pair; he keeps 8).' });
  Object.assign(NAMES, { honey: 'Honey', honeycomb: 'Honeycomb' }); Object.assign(SOURCE, { honey: 'A beekeeper gets a bottle from every ready hive (needs a glass bottle). A MEDICINE on its own (3 honey cure any disease at the hospital) and an ingredient of medicine and of smallpox cures. Never spoils.', honeycomb: 'A beekeeper set to honeycomb gets 3 from every ready hive. Not used yet (the beekeeper can make candles instead).' });
  for (const d of ['influenza', 'measles', 'smallpox', 'food_poisoning', 'sniffles', 'heat_syncope']) { const dn = d.replace(/_/g, ' '); NAMES['medicine_' + d] = 'Medicine for ' + dn; SOURCE['medicine_' + d] = 'The alchemist brews it from one cure set + 1 honey. The healer cures with it (twice as efficient as the raw items) and the patient is protected against ' + dn + ' for 45 days. Never spoils.'; }
  NAMES.candle = 'Candle'; SOURCE.candle = 'A beekeeper set to candles makes 1 from every ready hive. A candle is set once (Light menu), burns 36 hours of darkness, then a resident buys a new one from a store for 3 coins. Never spoils.';
  NAMES.soap = 'Soap'; SOURCE.soap = 'The dyer boils 1 meat (fat) + 1 coal (ash) into 2 soap. The laundry uses 1 soap for 4 washes: cleaner and gentler on the clothes. Never spoils.';
  { const dn = Dy.names(); Object.assign(NAMES, dn.N); Object.assign(SOURCE, dn.S); }
  NAMES.golden_bread = 'Golden bread'; SOURCE.golden_bread = 'Bake it at a Baker block of level 5 (8 durum + 1 gold -> 4 golden bread; needs fuel).';
  NAMES.vinegar = 'Vinegar'; SOURCE.vinegar = 'The cook makes it from fruit above 12 fresh ones (1 fruit = 10 vinegar, up to 30): it keeps for ever.';
  for (const g of Cr.VEGETABLES.concat(Cr.FRUIT_CROPS)) { const n = NAMES[g] || g; NAMES['pickled_' + g] = 'Pickled ' + n.toLowerCase(); NAMES['dried_' + g] = 'Dried ' + n.toLowerCase();
    SOURCE['pickled_' + g] = 'The cook pickles ' + n.toLowerCase() + ' above 12 fresh ones (1 + 1 glass as the bottle + 1 vinegar): keeps 540 days, eaten as it is.'; SOURCE['dried_' + g] = 'The cook dries ' + n.toLowerCase() + ' in the air above 12 fresh ones (nothing needed): keeps 540 days, eaten as it is.'; }
  for (const g of Object.keys(NAMES)) { const nu = K.nutrition(g); if (nu > 0 && SOURCE[g] && g !== 'meals') SOURCE[g] += ' Eaten as it is: fills ' + nu + ' of 20 points (' + Math.round(nu * K.POINT_FED) + ' of 100).'; } // (the nutrition of every food, stock.js)
  const name = (g) => NAMES[g] || g;
  const list = (o) => Object.entries(o).map(([g, n]) => n + ' ' + (g === 'log' && n === 1 ? 'log' : name(g).toLowerCase())).join(', ');

  const me = (st) => { if (!st.me) st.me = { inv: {} }; if (!st.me.inv) st.me.inv = {}; return st.me; };
  const have = (st, g) => me(st).inv[g] || 0;
  function add(st, g, n) { const inv = me(st).inv; inv[g] = (inv[g] || 0) + n; return n; }
  function take(st, g, n) { const inv = me(st).inv, got = Math.min(n, inv[g] || 0); if (got) { inv[g] -= got; if (!inv[g]) delete inv[g]; } return got; }

  // ------------------------------------------------------------------ collecting
  const DIGS = { [Wd.ROCK]: { good: 'stone', n: 2, digs: 3 }, [Wd.PEAK]: { good: 'ore', n: 1, digs: 3 } }; // a mountain tile runs out
  const FREE = { [Wd.SAND]: { good: 'sand', n: 2 }, [Wd.DIRT]: { good: 'clay', n: 1 }, [Wd.GRASS]: { good: 'flax', n: 1 } };       // these come back
  // what a tile gives now: { good, n, verb } | { why } | null (nothing to collect there)
  function harvestInfo(st, i) {
    if (st.floors[0].cells[i] || st.floors[0].plan[i]) return null;
    const t = Wd.treeAt(st, i);
    if (t) return { good: 'log', n: Wd.WOOD[t], verb: 'Fell' };
    const g = st.land.ground[i], d = DIGS[g];
    if (d) { const used = (st.mined && st.mined[i]) || 0; return used >= d.digs ? { why: 'This place is mined out.' } : { good: d.good, n: d.n, verb: 'Mine' }; }
    const f = FREE[g];
    return f ? { good: f.good, n: f.n, verb: g === Wd.GRASS ? 'Cut' : 'Dig' } : null;
  }
  // do it: the goods go into the bag. Returns { good, n } or { why }
  function harvest(st, i) {
    const h = harvestInfo(st, i);
    if (!h) return { why: 'Nothing to collect here.' };
    if (h.why) return h;
    if (h.good === 'log') { const before = have(st, 'log'); B.fell(st, i); return { good: 'log', n: have(st, 'log') - before }; } // (the tree is gone, the logs are in the bag)
    if (DIGS[st.land.ground[i]]) { st.mined = st.mined || {}; st.mined[i] = (st.mined[i] || 0) + 1; }
    add(st, h.good, h.n);
    return { good: h.good, n: h.n };
  }

  // ------------------------------------------------------------------ crafting at the work blocks
  const STATIONS = {
    sawmill: { name: 'Sawmill', recipes: [{ id: 'planks', from: { log: 1 }, to: { wood: 4 } }] },
    glassblower: { name: 'Glassblower', recipes: [{ id: 'glass', from: { sand: 1 }, to: { glass: 1 } }] },
    smeltery: { name: 'Smeltery', recipes: [{ id: 'iron', from: { ore: 1 }, to: { iron: 1 } }, { id: 'gold', from: { goldore: 1 }, to: { gold: 1 } }] },
    blacksmith: { name: 'Blacksmith', recipes: [{ id: 'axe', from: { wood: 5 }, to: { axe: 1 } }, { id: 'axe_stone', from: { stone: 3, wood: 2 }, to: { axe_stone: 1 } }, { id: 'axe_iron', from: { iron: 3, wood: 2 }, to: { axe_iron: 1 } }, { id: 'axe_gold', from: { gold: 3, wood: 2 }, to: { axe_gold: 1 } }, { id: 'axe_diamond', from: { diamond: 3, wood: 2 }, to: { axe_diamond: 1 } }, { id: 'pickaxe', from: { wood: 5 }, to: { pickaxe: 1 } }, { id: 'pickaxe_stone', from: { stone: 3, wood: 2 }, to: { pickaxe_stone: 1 } }, { id: 'pickaxe_iron', from: { iron: 3, wood: 2 }, to: { pickaxe_iron: 1 } }, { id: 'pickaxe_gold', from: { gold: 3, wood: 2 }, to: { pickaxe_gold: 1 } }, { id: 'pickaxe_diamond', from: { diamond: 3, wood: 2 }, to: { pickaxe_diamond: 1 } }, { id: 'fishing_rod', from: { wood: 3, flax: 2 }, to: { fishing_rod: 1 } }] },
    // THE CHEF (cooking.gd chef_recipes, the jar's crafterrecipes/chef: 15 dishes, all building level 4): the cook's Kitchen block, once it is level 4, also makes these; 'prep' = a preparation nobody eats, made only when a dish needs it
    kitchen: { name: 'Chef', recipes: [
      { id: 'stew_trencher', from: {manchet_bread:1,tomato:1,cabbage:1,onion:2}, to: { stew_trencher: 1 }, level: 4, cap: 6 },
      { id: 'steak_dinner', from: {garlic:2,onion:1,manchet_bread:1,meat:1,potato:2}, to: { steak_dinner: 1 }, level: 4, cap: 6 },
      { id: 'schnitzel', from: {durum:2,manchet_bread:1,meat:1,egg:1,potato:1}, to: { schnitzel: 1 }, level: 4, cap: 6 },
      { id: 'lamb_stew', from: {onion:1,garlic:1,carrot:2,potato:2,mushroom:1,cabbage:1,meat:2}, to: { lamb_stew: 1 }, level: 4, cap: 6 },
      { id: 'hand_pie', from: {durum:2,garlic:1,mushroom:1,onion:1,meat:1}, to: { hand_pie: 1 }, level: 4, cap: 6 },
      { id: 'fish_dinner', from: {garlic:2,cabbage:2,onion:1,fish:1,mushroom:1}, to: { fish_dinner: 1 }, level: 4, cap: 6 },
      { id: 'eggplant_dolma', from: {eggplant:1,feta:1,garlic:1,tomato:1,durum:1,onion:1}, to: { eggplant_dolma: 1 }, level: 4, cap: 6 },
      { id: 'bowl', from: {wood:3}, to: { bowl: 4 }, level: 4, cap: 8, prep: true },
      { id: 'cooked_rice', from: {rice:1,bowl:1}, to: { cooked_rice: 1 }, level: 4, cap: 4, prep: true },
      { id: 'chicken_broth', from: {garlic:1,onion:1,meat:1,bowl:2}, to: { chicken_broth: 2 }, level: 4, cap: 4, prep: true },
      { id: 'borscht', from: {garlic:1,onion:1,chicken_broth:1,potato:1,beetroot:2,bowl:1}, to: { borscht: 1 }, level: 4, cap: 6 },
      { id: 'pita_hummus', from: {flatbread:1,chickpea:2,eggplant:1,onion:1,garlic:1}, to: { pita_hummus: 1 }, level: 4, cap: 6 },
      { id: 'spicy_eggplant', from: {chilli:2,eggplant:2,garlic:1,onion:1,bowl:1}, to: { spicy_eggplant: 1 }, level: 4, cap: 6 },
      { id: 'stuffed_pepper', from: {cooked_rice:1,bell_pepper:1,tomato:1,carrot:1,garlic:1,eggplant:1}, to: { stuffed_pepper: 1 }, level: 4, cap: 6 },
      { id: 'stuffed_pita', from: {flatbread:1,tomato:1,onion:1,eggplant:1,garlic:1}, to: { stuffed_pita: 1 }, level: 4, cap: 6 },
      { id: 'cornmeal', from: {corn:4}, to: { cornmeal: 3 }, level: 4, cap: 8, prep: true },
      { id: 'tortillas', from: {cornmeal:2}, to: { tortillas: 2 }, level: 4, cap: 8, prep: true },
      { id: 'raw_noodle', from: {durum:1}, to: { raw_noodle: 1 }, level: 4, cap: 4, prep: true },
      { id: 'soy_sauce', from: {soy:1}, to: { soy_sauce: 1 }, level: 4, cap: 4, prep: true },
      { id: 'tacos', from: {chilli:1,garlic:1,tortillas:1,meat:1,tomato:1}, to: { tacos: 1 }, level: 4, cap: 6 },
      { id: 'ramen', from: {dried_kelp:1,garlic:1,onion:1,raw_noodle:1,soy_sauce:2}, to: { ramen: 1 }, level: 4, cap: 6 },
      { id: 'sushi_roll', from: {cooked_rice:1,fish:1,garlic:1,dried_kelp:1,onion:1}, to: { sushi_roll: 1 }, level: 4, cap: 6 }] },
    weaver: { name: 'Weaver', recipes: [{ id: 'cloth', from: { flax: 3 }, to: { cloth: 1 } }, { id: 'wool_clothes', from: { wool: 3 }, to: { wool_clothes: 1 }, cap: 8 }, { id: 'linen_clothes', from: { flax: 3 }, to: { linen_clothes: 1 }, cap: 8 }, { id: 'shoes', from: { leather: 1 }, to: { shoes: 1 }, cap: 8 }].concat(Dy.weaverRecipes()) }, // (level 2: trimmed + dyed wool clothes, level 3: embroidered; dyeing.js)
    dyer: { name: 'Dyer', recipes: Dy.dyerRecipes().concat(Dy.grindRecipes(), [{ id: 'soap', from: { meat: 1, coal: 1 }, to: { soap: 2 }, cap: 12 }]) }, // (weaving.gd: wool clothes 3 wool, shoes 1 leather)
    // the baker (cooking.gd, level 1): 3 wheat -> bread dough -> 5 bread; 2 durum -> 2 flatbread. "keep": on its own the baker leaves this much of a good (the grain for the meals and the dough reserve of 24), an order ignores it
    // "cap": on its own the baker stops when the stores hold this many of the product (cooking.gd: no recipe hoards all the ingredients); he makes the kind of which there is least.
    // The dough is skipped: a recipe makes the baked food at once (3 wheat -> dough -> 5 bread; manchet dough 2 -> 2 breads; a batter or a raw pie -> one cake / pie).
    baker: { name: 'Baker', recipes: [{ id: 'bread', from: { grain: 3 }, to: { bread: 5 }, keep: { grain: 24 } }, { id: 'flatbread', from: { durum: 2 }, to: { flatbread: 2 }, cap: 8 },
      { id: 'manchet_bread', from: { durum: 2, butter: 1 }, to: { manchet_bread: 2 } },
      { id: 'lembas_scone', from: { durum: 1, butter: 1, honey: 1 }, to: { lembas_scone: 1 }, cap: 8, keep: { honey: 6 } }, // (the baker bakes it only from honey above 6 bottles: the medicine comes first)
      { id: 'muffin', from: { durum: 1, butter: 1, sugar: 1, egg: 1, berries: 1 }, to: { muffin: 1 } },
      { id: 'pumpkin_pie', from: { pumpkin: 1, sugar: 1, egg: 1 }, to: { pumpkin_pie: 1 }, level: 3, cap: 2 },
      { id: 'milky_bread', from: { durum: 8, milk: 1 }, to: { milky_bread: 4 }, level: 4, cap: 8 },
      { id: 'cake', from: { grain: 3, milk: 3, sugar: 2, egg: 1 }, to: { cake: 1 }, level: 4, cap: 2 },
      { id: 'mushroom_pizza', from: { durum: 2, tomato: 2, garlic: 1, cheddar: 1, mushroom: 2 }, to: { mushroom_pizza: 1 }, level: 4, cap: 8 },
      { id: 'cheese_pizza', from: { durum: 3, tomato: 2, garlic: 1, cheddar: 1 }, to: { cheese_pizza: 2 }, level: 4, cap: 8 },
      { id: 'plain_cheesecake', from: { cream_cheese: 2, durum: 1, butter: 1, sugar: 1, egg: 2 }, to: { plain_cheesecake: 1 }, level: 4, cap: 4 },
      { id: 'dried_kelp', from: { kelp: 1 }, to: { dried_kelp: 1 }, cap: 8 }, // (cooking.gd: kelp is dried in the furnace; the ingredient of ramen and sushi, which the chef will make)
      { id: 'cookie', from: { grain: 2, cocoa: 2 }, to: { cookie: 16 }, level: 2, cap: 16 }, // (cooking.gd: 2 wheat + 2 cocoa -> 8 cookie dough, each baked to 2 cookies)
      { id: 'mintchoco_cheesecake', from: { plain_cheesecake: 1, peppermint: 1, cocoa: 2 }, to: { mintchoco_cheesecake: 1 }, level: 4, cap: 8 },
      { id: 'sugary_bread', from: { durum: 8, honey: 1 }, to: { sugary_bread: 4 }, level: 3, cap: 8, keep: { honey: 6 } },
      { id: 'golden_bread', from: { durum: 8, gold: 1 }, to: { golden_bread: 4 }, level: 5, cap: 8 }] }, // (cooking.gd: level 5)
  };
  // how many times could this recipe be done with the bag?
  function canCraft(st, station, id) {
    const r = ((STATIONS[station] || {}).recipes || []).find((q) => q.id === id);
    return r ? Math.min(...Object.entries(r.from).map(([g, n]) => Math.floor(have(st, g) / n))) : 0;
  }
  // craft "times" times (or as often as possible when times is 'all'); returns how many times it was done
  function craft(st, station, id, times) {
    const r = ((STATIONS[station] || {}).recipes || []).find((q) => q.id === id);
    if (!r) return 0;
    const n = Math.min(times === 'all' ? Infinity : times, canCraft(st, station, id));
    if (n <= 0) return 0;
    for (const [g, k] of Object.entries(r.from)) take(st, g, k * n);
    for (const [g, k] of Object.entries(r.to)) add(st, g, k * n);
    return n;
  }

  // ------------------------------------------------------------------ what the builder lacks, and handing it over
  const needs = (st) => st.strict ? B.lacking(st) : {};
  // hand over what the open orders lack of this good. Creative: out of nothing. Otherwise out of the bag (as much as there is).
  function give(st, g) {
    const short = needs(st)[g] || 0;
    if (!short) return 0;
    const n = st.creative ? short : Math.min(short, have(st, g));
    if (!n) return 0;
    if (!st.creative) take(st, g, n);
    const inv = st.builder.inv || (st.builder.inv = {});
    inv[g] = (inv[g] || 0) + n;
    return n;
  }

  // ------------------------------------------------------------------ what the chests lack (the same numbers, the same Add)
  // the Town Hall's chest wants WANT_MEALS meals (for people in need); the chest a kitchen stores into wants WANT_GRAIN grain.
  const WANT_MEALS = 8, WANT_GRAIN = 8;
  function stockNeeds(st, rooms) { // [{ chest, good, n }]
    const out = [], fl = st.floors[0], seen = new Set();
    for (const k of K.chests(st, rooms)) if (C.chestKind(st, rooms, k).kind === 'hall') { const n = Math.min(WANT_MEALS - K.meals(st, k), K.CAP - K.total(st, k)); if (n > 0) out.push({ chest: k, good: 'meals', n }); }
    for (const key of Object.keys(fl.cells)) {
      const i = +key, c = fl.cells[i]; if (!c || c.kind !== 'kitchen' || !fl.plan[i]) continue;
      const k = K.nearest(st, rooms, i, () => true); if (k == null || seen.has(k)) continue; seen.add(k);
      const n = Math.min(WANT_GRAIN - (K.contents(st, k).grain || 0), K.CAP - K.total(st, k)); if (n > 0) out.push({ chest: k, good: 'grain', n });
    }
    for (const key of Object.keys(fl.cells)) { // a lumberjack needs an axe, a miner a pickaxe in a store
      const i = +key, c = fl.cells[i]; if (!c || !fl.plan[i] || (c.kind !== 'lumberjack' && c.kind !== 'miner')) continue;
      const good = c.kind === 'lumberjack' ? 'axe' : 'pickaxe';
      if (bestTool(st, rooms, c.kind === 'miner' ? 'pick' : 'axe', i)) continue;
      const k = K.nearest(st, rooms, i, (q) => isStore(st, rooms, q) && space(st, q) >= 1); if (k == null || seen.has(k + good)) continue; seen.add(k + good);
      out.push({ chest: k, good, n: 1 });
    }
    return out;
  }
  // put what such a chest lacks into it: creative out of nothing, otherwise out of the bag. Returns how many went in.
  function giveChest(st, rooms, chest, good) {
    const w = stockNeeds(st, rooms).find((q) => q.chest === chest && q.good === good);
    if (!w) return 0;
    const n = st.creative ? w.n : Math.min(w.n, have(st, good));
    if (!n) return 0;
    const put = K.put(st, chest, good, n);
    if (!st.creative) take(st, good, put);
    return put;
  }

  // ------------------------------------------------------------------ the stores: what the builder fetches, what the player puts in and takes out
  // a store is a chest that is nobody's home: a workplace store or the Town Hall's chest
  const isStore = (st, rooms, k) => { const q = C.chestKind(st, rooms, k).kind; return q === 'public' || q === 'hall' || q === 'warehouse'; }; // (a warehouse shelf is paid for from the treasury: Warehouse.charge)
  const Wh = () => (typeof module !== 'undefined' ? require('./warehouse.js') : root.Warehouse);
  const here = (st) => Math.round(st.builder.y) * st.w + Math.round(st.builder.x);
  // THE COURIER brings the builder the materials his orders lack from the stores within reach (the builder fetches nothing himself: Rebekka 2026-12-06); the treasury pays (warehouse.js pay). Up to `limit` goods. Returns how many.
  function fetch(st, rooms, limit) {
    let got = 0; const cap = limit == null ? Infinity : limit;
    for (const [g, short] of Object.entries(needs(st))) {
      let left = short;
      while (left > 0 && got < cap) {
        const k = K.nearest(st, rooms, here(st), (c) => isStore(st, rooms, c) && (K.contents(st, c)[g] || 0) > 0);
        if (k == null) break;
        const aff = Wh().pay(st, rooms, k, g, Math.min(left, cap - got, K.contents(st, k)[g] || 0)); if (!aff) break; // (the treasury must afford them)
        const n = K.remove(st, k, g, aff); if (!n) break;
        const inv = st.builder.inv || (st.builder.inv = {}); inv[g] = (inv[g] || 0) + n; left -= n; got += n;
      }
    }
    return got;
  }
  // the player puts everything from the bag that fits into a store / takes everything out of it. Return how many goods moved.
  function putAll(st, chest) {
    let moved = 0;
    for (const [g, n] of Object.entries({ ...me(st).inv })) { const put = K.put(st, chest, g, n); if (put) { take(st, g, put); moved += put; } }
    return moved;
  }
  function takeAll(st, chest, rooms) {
    let moved = 0;
    for (const [g, n] of Object.entries({ ...K.contents(st, chest) })) { const got = K.remove(st, chest, g, rooms ? Wh().charge(st, rooms, chest, g, n) : n); if (got) { add(st, g, got); moved += got; } }
    return moved;
  }

  // ------------------------------------------------------------------ the workers (called every hour for whoever is working at a block)
  // crafting blocks: the worker turns goods of a workplace store into the product, into a workplace store (nothing if there is no input or no room)
  const RATE = { kitchen: 1, sawmill: 2, glassblower: 2, smeltery: 2, weaver: 1, dyer: 1, blacksmith: 1, baker: 1 };
  const FUEL = { glassblower: 8, smeltery: 8, baker: 8 }; // items one coal heats (Warrenwick: 1 coal smelts 8 items); without coal nothing is made
  const FUEL_ALT = { baker: { wood: 1.5, log: 1.5 } }; // the baker's furnace also burns planks and logs: 1.5 items each (cooking.gd)
  const TOOL_STOCK = 2; // the toolsmith makes a tool only while the stores hold fewer than this many of it (and it is not made for nothing)
  // numbers of Warrenwick (woodcutting.gd / mining.gd): +15 % speed per tier; an axe breaks with 2 % per felled tree (50 trees on average), a pickaxe with 15 % per trip of
  // a day (7 days = 70 hours of work). Here a tool WEARS: it breaks after that many uses; a better tier lasts longer (x2, x4, x6, x10: placeholders, Warrenwick has no
  // durability by tier). One use = a tree felled / an hour of mining. The tiers: wood, stone, iron, gold, diamond.
  const TIERS = ['', '_stone', '_iron', '_gold', '_diamond'], LAST = [1, 2, 4, 6, 10], TOOLS = {};
  TIERS.forEach((t, tier) => { TOOLS['axe' + t] = { kind: 'axe', tier, speed: 1 + 0.15 * tier, uses: 50 * LAST[tier] }; TOOLS['pickaxe' + t] = { kind: 'pick', tier, speed: 1 + 0.15 * tier, uses: 70 * LAST[tier] }; });
  TOOLS.fishing_rod = { kind: 'rod', tier: 0, speed: 1, uses: 64 }; // (the fisherman's rod: 64 casts like vanilla)
  // the best tool of a kind in the stores: { good, chest, tool } or null (the nearest store that holds the best tier)
  function bestTool(st, rooms, kind, from) {
    const goods = Object.keys(TOOLS).filter((g) => TOOLS[g].kind === kind).sort((a, b) => TOOLS[b].tier - TOOLS[a].tier);
    for (const g of goods) { const chest = K.nearest(st, rooms, from, (k) => isStore(st, rooms, k) && (K.contents(st, k)[g] || 0) > 0); if (chest != null) return { good: g, chest, tool: TOOLS[g] }; }
    return null;
  }
  // one use: the tool in this store wears; when its uses are up it breaks (is taken out of the store; st.broken counts them)
  function wear(st, pick) {
    const key = pick.chest + ':' + pick.good, w = st.wear = st.wear || {};
    w[key] = (w[key] || 0) + 1;
    if (w[key] >= pick.tool.uses) { K.remove(st, pick.chest, pick.good, 1); delete w[key]; st.broken = (st.broken || 0) + 1; return true; }
    return false;
  }
  const worn = (st, chest, good) => (st.wear && st.wear[chest + ':' + good]) || 0;
  const inStores = (st, rooms, g) => K.chests(st, rooms).reduce((n, k) => n + (isStore(st, rooms, k) ? (K.contents(st, k)[g] || 0) : 0), 0); // times the recipe per hour
  const space = (st, k) => K.CAP - K.total(st, k);
  // BILLS (RimWorld): a work block has a list of orders; the worker does the first one that is not paused, whose ingredients are in the stores and that is not finished:
  //   mode 'times' (n left, the bill goes when done), 'until' (until the stores hold n of the product), 'forever'. A block that never had a bill works as before (the first recipe it can do); once it has had one, it does only what its bills say (none left = idle) until clearBills.
  const outOf = (r) => Object.keys(r.to)[0];
  function billsOf(st, tile) { return ((st.bills = st.bills || {})[tile]) || []; }
  // BUILDING LEVELS (Warrenwick: hut level 1..5, recipes are never taught, they are blocked behind the level only): a leveled block starts at 1; the player upgrades it for materials from the bag
  // (placeholder costs: Warrenwick pays with the blueprint's materials). Only the Baker has levelled recipes so far; the others stay at their one level.
  const MAX_LEVEL = 5, LEVELED = { house: true, warehouse: true, laundry: true, weaver: true, kitchen: true, beekeeper: true, baker: true, planter: true, shepherd: true, cowboy: true, chickenherder: true, swineherder: true }; // (herders: 2 adults per level)
  const levelOf = (st, tile) => (st.levels && st.levels[tile]) || 1;
  const upgradeCost = (level, st) => { const pct = st && st.tuning && st.tuning['upgrade.costPct'] != null ? st.tuning['upgrade.costPct'] : 100, f = (n) => (pct === 0 ? 0 : Math.max(1, Math.round(n * pct / 100))), o = { wood: f(3 * level), stone: f(2 * level) }; for (const k of Object.keys(o)) if (!o[k]) delete o[k]; return o; }; // (creative tuning: upgrade.costPct)
  const usable = (st, tile, q) => (q.level || 1) <= levelOf(st, tile);
  // what the level 4 kitchen keeps for the chef: the cook turns only what is above this into meals
  const rawNeed = (q, g, d) => (q.from[g] || 0) + Object.entries(q.from).reduce((n, [p, m]) => { const z = d < 4 && STATIONS.kitchen.recipes.find((y) => y.prep && y.to[p]); return n + (z && p !== g ? Math.ceil(m / z.to[p]) * rawNeed(z, g, d + 1) : 0); }, 0); // (what one batch of a recipe needs of g, preparations included)
  const chefReserve = (st, tile, g) => levelOf(st, tile) < 4 ? 0 : Math.max(0, ...STATIONS.kitchen.recipes.map((q) => rawNeed(q, g, 0)));
  const recipesAt = (st, kind, tile) => STATIONS[kind].recipes.filter((q) => usable(st, tile, q));
  function upgrade(st, tile, kind) {
    const lv = levelOf(st, tile); if (!LEVELED[kind]) return { why: 'This block has only one level.' }; if (lv >= MAX_LEVEL) return { why: 'Already at the highest level.' };
    const cost = upgradeCost(lv, st), lack = Object.entries(cost).filter(([g, n]) => !st.creative && have(st, g) < n);
    if (lack.length) return { why: 'You lack ' + lack.map(([g, n]) => (n - have(st, g)) + ' ' + name(g).toLowerCase()).join(' and ') + '.' };
    if (!st.creative) for (const [g, n] of Object.entries(cost)) take(st, g, n);
    (st.levels = st.levels || {})[tile] = lv + 1; return { level: lv + 1 };
  }
  function addBill(st, tile, kind, good, mode, n) {
    const rec = STATIONS[kind] && recipesAt(st, kind, tile).find((q) => outOf(q) === good); if (!rec) return null;
    const list = billsOf(st, tile); st.bills[tile] = list; (st.billed = st.billed || {})[tile] = true; if (list.length >= MAX_BILLS) return null;
    const b = { good, mode, n: mode === 'forever' ? 0 : Math.max(1, Math.floor(n || 1)), left: mode === 'times' ? Math.max(1, Math.floor(n || 1)) : 0, paused: false }; list.push(b); return b;
  }
  function removeBill(st, tile, k) { const list = billsOf(st, tile); if (k < 0 || k >= list.length) return false; list.splice(k, 1); if (!list.length) delete st.bills[tile]; return true; } // (the block stays bill-driven: with no bill left it is idle, like a RimWorld bench)
  function clearBills(st, tile) { if (st.bills) delete st.bills[tile]; if (st.billed) delete st.billed[tile]; } // back to automatic: the block makes what it can
  function pauseBill(st, tile, k) { const b = billsOf(st, tile)[k]; if (!b) return false; b.paused = !b.paused; return true; }
  const MAX_BILLS = 8;
  const billText = (b) => name(b.good) + ': ' + (b.mode === 'times' ? b.left + ' times' : b.mode === 'until' ? 'until ' + b.n + ' are in stock' : 'forever') + (b.paused ? ' (paused)' : '');
  function workshop(st, rooms, kind, tile, c) {
    c = c || {};
    const public_ = (k) => C.chestKind(st, rooms, k).kind === 'public', all = recipesAt(st, kind, tile);
    let made = 0;
    for (let t = 0; t < RATE[kind]; t++) {
      // (the toolsmith picks the first tool that the stores lack and that he can make from what is there; the others have one recipe)
      const held = (g) => K.chests(st, rooms).reduce((n, k) => n + (public_(k) ? (K.contents(st, k)[g] || 0) : 0), 0);
      const can = (q, auto) => Object.entries(q.from).every(([g, n]) => K.chests(st, rooms).some((k) => public_(k) && (K.contents(st, k)[g] || 0) >= n)) && (!auto || !q.keep || Object.entries(q.keep).every(([g, n]) => held(g) >= n + q.from[g])) && (!auto || !q.cap || held(outOf(q)) < q.cap);
      // (a preparation is made only when a dish, or a preparation of a dish, that needs it could be made with what the stores hold)
      const avail = (h, n, d) => { if (held(h) >= n) return true; const z = d < 4 && all.find((y) => y.prep && outOf(y) === h); if (!z) return false; const batches = Math.ceil((n - held(h)) / z.to[h]); return Object.entries(z.from).every(([g2, m]) => avail(g2, m * batches, d + 1)); }; // (in the stores, or a preparation that can be made from what is there)
      const wanted = (q, depth) => { if (!q.prep) return true; const g = outOf(q), need = all.filter((z) => z.from[g] && z !== q && (depth || 0) < 4 && Object.entries(z.from).every(([h, n]) => h === g || avail(h, n, (depth || 0) + 1)) && wanted(z, (depth || 0) + 1)); return held(g) < Math.max(0, ...need.map((z) => z.from[g])) && need.length > 0; };
      const bills = billsOf(st, tile); let cur = null, r = null;
      if (bills.length || (st.billed && st.billed[tile])) {
        for (const b of bills) {
          if (b.paused || (b.mode === 'times' && b.left <= 0) || (b.mode === 'until' && inStores(st, rooms, b.good) >= b.n)) continue;
          const q = all.find((z) => outOf(z) === b.good); if (q && can(q)) { cur = b; r = q; break; }
        }
      } else r = kind === 'blacksmith' ? all.find((q) => inStores(st, rooms, Object.keys(q.to)[0]) < TOOL_STOCK && can(q)) : kind === 'baker' || kind === 'weaver' || kind === 'dyer' || kind === 'kitchen' ? ((l) => (l.some((q) => !q.idle) ? l.filter((q) => !q.idle) : l).sort((x, y) => held(outOf(x)) - held(outOf(y)))[0])(all.filter((q) => can(q, true) && wanted(q))) : all.find((q) => can(q, true)); // (a smeltery smelts what is there: iron ore first, then gold ore)
      if (!r) break;
      if (FUEL[kind]) { // fuel for the batch: a coal heats 8 items (the baker: or a log / plank, 1.5 items each); what is left carries over to the next batch
        const need = r.to[Object.keys(r.to)[0]];
        while (!(c.fuel >= need)) {
          const coal = K.nearest(st, rooms, tile, (k) => public_(k) && (K.contents(st, k).coal || 0) > 0);
          if (coal != null) { K.remove(st, coal, 'coal', 1); c.fuel = (c.fuel || 0) + FUEL[kind]; continue; }
          const alt = FUEL_ALT[kind] && Object.keys(FUEL_ALT[kind]).find((q) => held(q) > 0); if (!alt) break;
          K.remove(st, K.nearest(st, rooms, tile, (k) => public_(k) && (K.contents(st, k)[alt] || 0) > 0), alt, 1); c.fuel = (c.fuel || 0) + FUEL_ALT[kind][alt];
        }
        if (!(c.fuel >= need)) break;
      }
      const out = Object.entries(r.to)[0];
      const srcs = {}; for (const [g, n] of Object.entries(r.from)) srcs[g] = K.nearest(st, rooms, tile, (k) => public_(k) && (K.contents(st, k)[g] || 0) >= n); // (every ingredient from the nearest store that holds enough of it: they may lie in different chests)
      if (Object.values(srcs).some((k) => k == null)) break;
      for (const [g, n] of Object.entries(r.from)) K.remove(st, srcs[g], g, n);
      const dst = K.nearest(st, rooms, tile, (k) => public_(k) && space(st, k) >= out[1]);
      if (dst == null) { for (const [g, n] of Object.entries(r.from)) K.put(st, srcs[g], g, n); break; } // (no room for the product: the input stays)
      K.put(st, dst, out[0], out[1]); made++; if (FUEL[kind]) c.fuel -= out[1];
      if (cur && cur.mode === 'times' && --cur.left <= 0) removeBill(st, tile, bills.indexOf(cur)); // (a finished bill is taken off the list)
    }
    return made;
  }
  // the lumberjack fells the nearest tree within LUMBER_RANGE, its logs go into a store, a sapling is planted on the stump (a tree again after SAPLING_HOURS)
  const LUMBER_RANGE = 30, SAPLING_HOURS = 24;
  function nearestTree(st, tile) {
    const x0 = tile % st.w, y0 = Math.floor(tile / st.w);
    for (let r = 1; r <= LUMBER_RANGE; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      const i = y * st.w + x; if (Wd.treeAt(st, i) && !st.floors[0].cells[i] && !st.floors[0].plan[i]) return i;
    }
    return -1;
  }
  function fellOne(st, rooms, tile) { // one tree; returns the logs (0: no tree, no store with room)
    const i = nearestTree(st, tile); if (i < 0) return 0;
    const kind = Wd.treeAt(st, i), logs = Wd.WOOD[kind];
    const dst = K.nearest(st, rooms, tile, (k) => C.chestKind(st, rooms, k).kind === 'public' && space(st, k) >= logs);
    if (dst == null) return 0; // (no store with room: he does not fell)
    st.land.tree[i] = 0; st.felled[i] = 1; delete st.chop[i]; st.events.push({ f: 0, i, cell: null, felled: true });
    K.put(st, dst, 'log', logs);
    (st.saplings = st.saplings || {})[i] = { kind, left: SAPLING_HOURS };
    return logs;
  }
  // an axe is needed in a store; he fells as many trees an hour as the best axe allows (speed 1 / 1.5 / 2: a fraction carries over to the next hour)
  function lumberjack(st, rooms, tile, c) {
    let got = 0; c = c || {};
    c.acc = (c.acc || 0);
    const first = bestTool(st, rooms, 'axe', tile); if (!first) return 0; // (no axe in any store: he waits)
    c.acc += first.tool.speed;
    while (c.acc >= 1) {
      const axe = bestTool(st, rooms, 'axe', tile); if (!axe) break;
      const logs = fellOne(st, rooms, tile); if (!logs) { c.acc = 0; break; }
      got += logs; c.acc -= 1; wear(st, axe);
    }
    return got;
  }
  // the miner brings what his pickaxe step allows, at the hourly rates of MINERALS
  // what a pickaxe of each STEP can bring: a wooden one only stone and the minerals that are needed (coal, salt), a stone one also iron ore, an iron one also gold ore, a gold one also diamonds
  const MINERALS = [{ good: 'stone', tier: 0, n: 2.4 }, { good: 'coal', tier: 0, n: 0.4 }, { good: 'salt', tier: 0, n: 0.3 }, { good: 'ore', tier: 1, n: 0.3 }, { good: 'goldore', tier: 2, n: 0.1 }, { good: 'diamond', tier: 3, n: 0.05 }]; // an hour's expected yield (Warrenwick: per day 24 stone, 4 coal, 3 salt, 3 iron, 1 gold, 0.5 diamonds)
  const RICH = { 4: 2, 3: 1.6, 1: 1.6 }, RICH_GOODS = ['goldore', 'diamond']; // snow, tundra and desert are rich in gold and diamonds (biome index -> factor)
  function mine(st, rooms, tile, c) {
    const pick = bestTool(st, rooms, 'pick', tile); if (!pick) return 0; // (no pickaxe in any store: he waits)
    c.mineTick = (c.mineTick || 0) + 1; const acc = c.acc = c.acc || {}, goods = [];
    for (const m of MINERALS) { // every step needs the one below it: wood -> stone (and coal, salt), stone -> iron, iron -> gold, gold -> diamonds
      if (pick.tool.tier < m.tier) continue;
      const rich = RICH_GOODS.includes(m.good) ? (RICH[st.land.biome[tile]] || 1) : 1;
      acc[m.good] = (acc[m.good] || 0) + m.n * pick.tool.speed * rich; const n = Math.floor(acc[m.good] + 1e-9); acc[m.good] -= n; goods.push([m.good, n]);
    }
    wear(st, pick);
    let moved = 0;
    for (const [g, n] of goods) { if (!n) continue; const d = K.deposit(st, rooms, tile, g, n, (k) => C.chestKind(st, rooms, k).kind === 'public'); moved += d.n; }
    return moved;
  }
  function work(st, rooms, kind, c) {
    if (STATIONS[kind]) return workshop(st, rooms, kind, c.job, c);
    if (kind === 'lumberjack') return lumberjack(st, rooms, c.job, c);
    if (kind === 'miner') return mine(st, rooms, c.job, c);
    return 0;
  }
  // FOOD SPOILS - the numbers of Warrenwick (scripts/spoilage.gd, Rebekka 2026-11-23): every day at 06:00 a share of the food in every store is thrown away; raw food (grain) keeps 60 days, cooked
  // dishes (meals) 15 days, preserved food (cured) 540 days. A DAMP store (water within 3 tiles) loses its food twice as fast (pests x2 later, when Pocket has animals). A fraction carries over
  // (rot per good and chest), whole items go when it reaches 1. Salt keeps for ever. Spoiled food is thrown away (st.spoiled counts it).
  const SHELF_DAYS = { grain: 60, meals: 15, cured: 540, smoked: 540, flour: 540 }, DAMP_FACTOR = 2, DAMP_RADIUS = 3, SPOIL_HOUR = 6;
  for (let i = 0; i < Cr.NAMES.length; i++) if (Cr.isCrop(Cr.goodOf(i))) SHELF_DAYS[Cr.goodOf(i)] = 60; // (every raw crop keeps 60 days like grain)
  for (const g of Cr.VEGETABLES.concat(Cr.FRUIT_CROPS)) { SHELF_DAYS['pickled_' + g] = 540; SHELF_DAYS['dried_' + g] = 540; } // (vinegar keeps for ever: no entry)
  for (const f of Dy.FLOWERS) { SHELF_DAYS['flower_' + f] = Dy.FLOWER_SHELF_DAYS; SHELF_DAYS[Dy.powderOf(f)] = Dy.POWDER_SHELF_DAYS; } // (flowers wilt in 6 days, powder keeps 360)
  for (const g of ['butter', 'cheddar', 'feta', 'cream_cheese']) SHELF_DAYS[g] = 60; // (raw food: dairy and eggs; yoghurt and everything baked are cooked food)
  for (const g of ['cooked_rice', 'chicken_broth', 'tortillas'].concat(["stew_trencher","steak_dinner","schnitzel","lamb_stew","hand_pie","fish_dinner","eggplant_dolma","borscht","pita_hummus","spicy_eggplant","stuffed_pepper","stuffed_pita","tacos","ramen","sushi_roll"])) SHELF_DAYS[g] = 15; // (cooked food; bowls, cornmeal, raw noodles and soy sauce keep)
  for (const g of ['yoghurt', 'cookie', 'mintchoco_cheesecake', 'lembas_scone', 'sugary_bread', 'manchet_bread', 'muffin', 'pumpkin_pie', 'milky_bread', 'cake', 'mushroom_pizza', 'cheese_pizza', 'plain_cheesecake']) SHELF_DAYS[g] = 15;
  SHELF_DAYS.sugarbeet = 60; // (a raw root)
  SHELF_DAYS.fish = 60; SHELF_DAYS.meat = 60; SHELF_DAYS.egg = 60; SHELF_DAYS.milk = 60; SHELF_DAYS.bread = 15; SHELF_DAYS.flatbread = 15; SHELF_DAYS.golden_bread = 15; // (baked: cooked food)
  const SHELF = {}, ROT = {}; for (const g of Object.keys(SHELF_DAYS)) { SHELF[g] = SHELF_DAYS[g] * 24; ROT[g] = 1 / SHELF_DAYS[g]; } // ROT: the part that goes bad per DAY
  function damp(st, i) {
    const x0 = i % st.w, y0 = Math.floor(i / st.w);
    if (st.land && st.land.biome && st.land.biome[i] === Wd.RAINFOREST) return true;
    for (let dy = -DAMP_RADIUS; dy <= DAMP_RADIUS; dy++) for (let dx = -DAMP_RADIUS; dx <= DAMP_RADIUS; dx++) {
      const x = x0 + dx, y = y0 + dy; if (x < 0 || y < 0 || x >= st.w || y >= st.h) continue;
      if (st.land && st.land.ground && Wd.isWater(st.land.ground[y * st.w + x])) return true;
    }
    return false;
  }
  function spoil(st, days) {
    const rot = st.rot = st.rot || {};
    for (const key of Object.keys(st.stock || {})) {
      const s = st.stock[key], f = damp(st, +key) ? DAMP_FACTOR : 1;
      for (const g of Object.keys(ROT)) {
        if (!s[g]) continue;
        const k = key + ':' + g; rot[k] = (rot[k] || 0) + s[g] * ROT[g] * f * (days || 1);
        const gone = Math.min(s[g], Math.floor(rot[k] + 1e-9)); if (gone) { rot[k] -= gone; s[g] -= gone; if (!s[g]) delete s[g]; st.spoiled = (st.spoiled || 0) + gone; }
      }
    }
  }
  // CURING (pökeln), as the cook does it in Warrenwick: one item + one salt = one cured item (BATCH_PER_HOUR 6 at full speed), and ONLY what lies above a reserve of fresh food (RESERVE_FRESH 12):
  // fresh food is used first. (In Warrenwick this is meat and fish; Pocket has no meat yet, so the cooked meal stands in for it.)
  const RESERVE_FRESH = 12, CURE_BATCH = 6;
  function cure(st, rooms, tile, budget) {
    const store = (k) => C.chestKind(st, rooms, k).kind === 'public';
    const salt = K.nearest(st, rooms, tile, (k) => store(k) && (K.contents(st, k).salt || 0) >= 1);
    const fresh = K.nearest(st, rooms, tile, (k) => store(k) && (K.contents(st, k).meals || 0) > RESERVE_FRESH);
    if (salt == null || fresh == null) return 0;
    const n = Math.min(budget == null ? CURE_BATCH : budget, (K.contents(st, fresh).meals || 0) - RESERVE_FRESH, K.contents(st, salt).salt || 0);
    K.remove(st, salt, 'salt', n); K.remove(st, fresh, 'meals', n); K.put(st, fresh, 'cured', n);
    st.curedMade = (st.curedMade || 0) + n;
    return n;
  }
  // SMOKING (as the cook does it in Warrenwick: meat over a fire, FUEL instead of salt): 1 meal + 1 coal = 1 smoked meal, again only above the reserve; salt is used first (cure), so smoking is what is left
  function smoke(st, rooms, tile, budget) {
    const store = (k) => C.chestKind(st, rooms, k).kind === 'public';
    const fuel = K.nearest(st, rooms, tile, (k) => store(k) && (K.contents(st, k).coal || 0) >= 1);
    const fresh = K.nearest(st, rooms, tile, (k) => store(k) && (K.contents(st, k).meals || 0) > RESERVE_FRESH);
    if (fuel == null || fresh == null) return 0;
    const n = Math.min(budget == null ? CURE_BATCH : budget, (K.contents(st, fresh).meals || 0) - RESERVE_FRESH, K.contents(st, fuel).coal || 0);
    if (n <= 0) return 0;
    K.remove(st, fuel, 'coal', n); K.remove(st, fresh, 'meals', n); K.put(st, fresh, 'smoked', n);
    st.smokedMade = (st.smokedMade || 0) + n;
    return n;
  }
  // FLOUR (Warrenwick: the baker; Pocket has no baker yet, the cook grinds): grain above WHEAT_RESERVE 24 (over all stores, a chest holds only 20) becomes flour 1 : 1; flour keeps 540 days
  const WHEAT_RESERVE = 24;
  function flour(st, rooms, tile, budget) {
    const store = (k) => C.chestKind(st, rooms, k).kind === 'public';
    const chests = K.chests(st, rooms).filter(store);
    const grain = (k) => K.contents(st, k).grain || 0, total = chests.reduce((n, k) => n + grain(k), 0);
    const from = chests.filter((k) => grain(k) > 0).sort((a, b) => grain(b) - grain(a))[0];
    if (from == null || total <= WHEAT_RESERVE) return 0;
    const n = Math.min(budget == null ? CURE_BATCH : budget, total - WHEAT_RESERVE, grain(from), K.CAP - K.total(st, from) + grain(from));
    if (n <= 0) return 0;
    K.remove(st, from, 'grain', n); K.put(st, from, 'flour', n);
    st.flourMade = (st.flourMade || 0) + n;
    return n;
  }
  // VINEGAR, PICKLES, DRYING (spoilage.gd cook_step): only what is above RESERVE_FRESH 12 fresh items of a kind (counted over all workplace stores, a chest holds only 20).
  // 1 fruit = 10 vinegar until there are 30; a pickle = 1 vegetable or fruit + 1 bottle + 1 vinegar (Pocket's bottle is 1 glass); drying needs nothing. Vegetables first, then fruit.
  const VINEGAR_PER_FRUIT = 10, VINEGAR_KEEP = 30;
  function pantry(st, rooms) {
    const chests = K.chests(st, rooms).filter((k) => C.chestKind(st, rooms, k).kind === 'public');
    const total = (g) => chests.reduce((n, k) => n + (K.contents(st, k)[g] || 0), 0);
    const take = (g, n) => { let got = 0; for (const k of chests.filter((q) => (K.contents(st, q)[g] || 0) > 0).sort((a, b) => (K.contents(st, b)[g] || 0) - (K.contents(st, a)[g] || 0))) { if (got >= n) break; got += K.remove(st, k, g, n - got); } return got; };
    const give = (g, n) => { let put = 0; for (const k of chests.slice().sort((a, b) => K.total(st, a) - K.total(st, b))) { if (put >= n) break; put += K.put(st, k, g, n - put); } return put; };
    return { total, take, give, chests };
  }
  const surplusOf = (p, goods) => goods.find((g) => p.total(g) > RESERVE_FRESH);
  function vinegar(st, rooms, budget) {
    const p = pantry(st, rooms); let made = 0;
    while (made < budget && p.total('vinegar') < VINEGAR_KEEP) {
      const f = surplusOf(p, Cr.FRUIT_CROPS); if (f == null) break;
      if (p.chests.reduce((n, k) => n + K.CAP - K.total(st, k), 0) < VINEGAR_PER_FRUIT - 1) break; // (no room for the bottles)
      p.take(f, 1); p.give('vinegar', VINEGAR_PER_FRUIT); made++; st.vinegarMade = (st.vinegarMade || 0) + VINEGAR_PER_FRUIT;
    }
    return made;
  }
  function pickle(st, rooms, budget) {
    const p = pantry(st, rooms); let made = 0;
    while (made < budget && p.total('glass') > 0 && p.total('vinegar') > 0) {
      const g = surplusOf(p, Cr.VEGETABLES) || surplusOf(p, Cr.FRUIT_CROPS); if (g == null) break;
      p.take(g, 1); p.take('glass', 1); p.take('vinegar', 1); p.give('pickled_' + g, 1); made++; st.pickledMade = (st.pickledMade || 0) + 1;
    }
    return made;
  }
  function dry(st, rooms, budget) {
    const p = pantry(st, rooms); let made = 0;
    while (made < budget) {
      const g = surplusOf(p, Cr.VEGETABLES) || surplusOf(p, Cr.FRUIT_CROPS); if (g == null) break;
      p.take(g, 1); p.give('dried_' + g, 1); made++; st.driedMade = (st.driedMade || 0) + 1;
    }
    return made;
  }
  // DAIRY (cooking.gd, the cook's craft): milk -> butter (6 -> 3), cheddar (4 -> 2), feta (2 -> 1), yoghurt (2 -> 2), cream cheese (4 -> 2); he makes the product of which there is least until the stores hold DAIRY_STOCK 8 of it
  const DAIRY = [{ out: 'butter', milk: 6, n: 3 }, { out: 'cheddar', milk: 4, n: 2 }, { out: 'feta', milk: 2, n: 1 }, { out: 'yoghurt', milk: 2, n: 2 }, { out: 'cream_cheese', milk: 4, n: 2 }], DAIRY_STOCK = 8;
  function dairy(st, rooms, budget) {
    const p = pantry(st, rooms); let made = 0;
    while (made < budget) {
      const r = DAIRY.filter((d) => p.total(d.out) < DAIRY_STOCK && p.total('milk') >= d.milk).sort((a, b) => p.total(a.out) - p.total(b.out))[0]; if (!r) break;
      if (p.chests.reduce((n, k) => n + K.CAP - K.total(st, k), 0) < r.n) break;
      p.take('milk', r.milk); p.give(r.out, r.n); made++; st[r.out + 'Made'] = (st[r.out + 'Made'] || 0) + r.n;
    }
    return made;
  }
  // ONE hour of preserving "by the way": at most CURE_BATCH items per hour (6 at full speed), in the original's order: vinegar, salt, pickles, smoking, drying, then flour
  function preserve(st, rooms, tile) {
    let left = CURE_BATCH;
    left -= dairy(st, rooms, left);
    if (left > 0) left -= vinegar(st, rooms, left);
    if (left > 0) left -= cure(st, rooms, tile, left);
    if (left > 0) left -= pickle(st, rooms, left);
    if (left > 0) left -= smoke(st, rooms, tile, left);
    if (left > 0) left -= dry(st, rooms, left);
    if (left > 0) left -= flour(st, rooms, tile, left);
    return CURE_BATCH - left;
  }
  // saplings grow: after SAPLING_HOURS a tree stands there again (not where something was built meanwhile)
  function hourly(st, hour) {
    if (hour === SPOIL_HOUR) spoil(st, 1); // (once a day, at 06:00)
    for (const key of Object.keys(st.saplings || {})) {
      const i = +key, s = st.saplings[i];
      if (--s.left > 0) continue;
      delete st.saplings[i];
      if (!st.floors[0].cells[i] && !st.floors[0].plan[i] && !Wd.treeAt(st, i) && st.land.ground[i] === Wd.GRASS) st.land.tree[i] = s.kind;
    }
  }

  const api = { SHELF, SHELF_DAYS, RICH, billsOf, addBill, clearBills, removeBill, pauseBill, billText, MAX_BILLS, spoil, damp, cure, smoke, flour, dairy, DAIRY_STOCK, MAX_LEVEL, LEVELED, levelOf, upgradeCost, upgrade, recipesAt, chefReserve, vinegar, pickle, dry, preserve, WHEAT_RESERVE, ROT, RESERVE_FRESH, SPOIL_HOUR, MINERALS, FUEL, TOOLS, bestTool, wear, worn, fetch, putAll, takeAll, isStore, work, workshop, lumberjack, mine, hourly, RATE, LUMBER_RANGE, SAPLING_HOURS, stockNeeds, giveChest, WANT_MEALS, WANT_GRAIN, NAMES, SOURCE, name, list, me, have, add, take, harvestInfo, harvest, STATIONS, canCraft, craft, needs, give };
  if (typeof module !== 'undefined') module.exports = api; else root.Goods = api;
})(typeof window !== 'undefined' ? window : globalThis);
