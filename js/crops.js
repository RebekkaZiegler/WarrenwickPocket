// CROPS (pure logic) - the plants of Warrenwick (ColonySim scripts/crops.gd, farming.gd, hunger.gd). A farm grows ONE crop at a time (the player picks it on the farm's card);
// only crops that grow naturally in the biome of the farm can be chosen (the original's lists, exactly); sugar cane is the planter's, not the farmer's (PLANTATION_CROPS);
// apples, cocoa, plantain and mango grow on trees there (not on a field). In temperate and tundra land the planted crops die in the cold months: nothing is hoed or planted
// in winter, so a farm there rests (the original: FROST, "winter: nothing is hoed or planted"); the snow biome has no crops at all. Wheat keeps its old good name "grain".
(function (root) {
  const Wd = () => typeof module !== 'undefined' ? require('./world.js') : root.World;   // (looked up when used: this file loads before art.js, which needs the colours)
  const Wx = () => typeof module !== 'undefined' ? require('./weather.js') : root.Weather;
  const NAMES = ['Potato', 'Carrot', 'Wheat', 'Beetroot', 'Pumpkin', 'Berries', 'Peppermint', 'Salad', 'Apple', 'Grapes', 'Flax', 'Hops', 'Herbs', 'Soy', 'Cocoa', 'Plantain', 'Coffee',
    'Sugarcane', 'Mango', 'Eggplant', 'Chilli', 'Peanut', 'Aloe', 'Durum', 'Garlic', 'Onion', 'Tomato', 'Cabbage', 'Chickpea', 'Bell pepper', 'Rice', 'Mushroom', 'Corn'];
  const LEAF = ['4a7c2a', '3f8a2e', 'b8a24a', '4a7a30', '3a7a28', '2f6b2a', '2fa05a', '7ac04a', '3f8a30', '5a8f2a', '4a8a4a', '6aa83a', '3a8a3a', '5a9a3a', '3a7a2a', '4a9a3a', '2a6a2a', '6ab84a', '3a8a2a',
    '3a7a3a', '3a8a2a', '4a6a2a', '7ab88a', 'c8b860', '6a9a4a', '5a9a3a', '3f8a30', '6aa85a', '5a8a3a', '3f7a2a', '7ab048', '7a5a3a', '5a9a30'];
  const FRUIT = ['b89b5e', 'e8742a', 'e8d27a', '8a1f3a', 'e07a1c', '3b3a8a', 'a8e8c0', 'b8e86a', 'c8281e', '7a2c8c', '5a7ad8', 'b8d86a', '9ac86a', 'd8c88a', '7a3a1a', 'e8d84a', 'b82a2a', 'd8e8a0', 'f0a830',
    '5a2a6a', 'd82a1a', '8a5a2a', 'e8a8a8', 'e8d070', 'f0ecd8', 'd8b080', 'd82a1a', 'a8d878', 'c8a860', 'e8a820', 'd8d8a0', '8a5a3a', 'e8c83a'];
  // which crops grow wild (and so on a farm) where; Pocket's biome numbers: temperate 0, desert 1, rainforest 2, tundra 3, snow 4
  const BY_BIOME = {
    0: [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 23, 24, 25, 26, 27, 29, 31, 32],
    1: [2, 12, 20, 10, 22, 23, 24, 25, 26, 28],
    2: [2, 6, 10, 12, 13, 16, 17, 19, 20, 21, 26, 29, 30, 32],
    3: [0, 1, 2, 3, 4, 5, 6, 24, 25, 27, 31],
    4: [],
  };
  const PLANTATION_CROPS = [17];
  // nutrition of the raw plant (hunger.gd value_of): what the cook can turn into meals; the others (durum, pumpkin, chilli, herbs ...) are ingredients for the baker and chef, not eaten raw
  const VALUE = { Carrot: 3, Plantain: 3, Berries: 2, Salad: 2, Grapes: 2, Eggplant: 2, Peanut: 2, Tomato: 2, Cabbage: 2, 'Bell pepper': 2, Mushroom: 2, Rice: 2, Corn: 2, Apple: 4, Mango: 4, Potato: 1, Beetroot: 1, Soy: 1, Onion: 1, Garlic: 1, Chickpea: 1 };
  const WHEAT = 2;
  const goodOf = (i) => i === WHEAT ? 'grain' : NAMES[i].toLowerCase().replace(/ /g, '_');
  const GOODS = NAMES.map((n, i) => goodOf(i));
  const indexOf = (good) => GOODS.indexOf(good);
  const isCrop = (good) => indexOf(good) >= 0 && good !== 'flax';  // (flax is the old flax of the weaver: it does not rot)
  const EDIBLE = ['grain', 'meat', 'fish'].concat(NAMES.filter((n) => VALUE[n]).map((n) => n.toLowerCase().replace(/ /g, '_')));   // what the cook turns into meals (wheat is ground and baked)
  // what the cook may preserve (spoilage.gd VEGETABLES / FRUIT_CROPS): pickled with vinegar and a bottle, or dried in the air
  const keyOf = (n) => n.toLowerCase().replace(/ /g, '_');
  const VEGETABLES = ['Carrot', 'Potato', 'Beetroot', 'Onion', 'Garlic', 'Cabbage', 'Tomato', 'Eggplant', 'Bell pepper', 'Salad', 'Chickpea'].map(keyOf);
  const FRUIT_CROPS = ['Apple', 'Grapes', 'Berries', 'Mango'].map(keyOf);
  const forBiome = (b) => (BY_BIOME[b] || []).filter((i) => PLANTATION_CROPS.indexOf(i) < 0);
  const farmBiome = (st, tile) => Wd().biomeAt(st, tile);
  const cold = (st, biome) => (biome === 0 || biome === 3) && Wx().seasonOf(st) === Wx().WINTER;
  // the crop a farm grows: its choice if that still fits the land, else wheat (or the first that fits)
  function cropOf(st, tile) {
    const ok = forBiome(farmBiome(st, tile)); if (!ok.length) return null;
    const want = st.farmCrop && st.farmCrop[tile];
    return ok.indexOf(want) >= 0 ? want : ok.indexOf(WHEAT) >= 0 ? WHEAT : ok[0];
  }
  function setCrop(st, tile, i) { if (forBiome(farmBiome(st, tile)).indexOf(i) < 0) return false; st.farmCrop = st.farmCrop || {}; st.farmCrop[tile] = i; return true; }
  // what the farm gives this hour: { good } or { why }
  function growing(st, tile) {
    const b = farmBiome(st, tile), i = cropOf(st, tile);
    if (i == null) return { why: 'Nothing grows in the snow biome.' };
    if (cold(st, b)) return { why: 'Winter: the crops freeze here, so nothing is planted until spring.', crop: i };
    return { good: goodOf(i), crop: i };
  }
  const api = { NAMES, LEAF, FRUIT, BY_BIOME, PLANTATION_CROPS, WHEAT, VEGETABLES, FRUIT_CROPS, VALUE, EDIBLE, GOODS, goodOf, indexOf, isCrop, forBiome, farmBiome, cold, cropOf, setCrop, growing };
  if (typeof module !== 'undefined') module.exports = api; else root.Crops = api;
})(typeof window !== 'undefined' ? window : globalThis);
