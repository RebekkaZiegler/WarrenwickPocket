// STOCK (pure logic): goods lie in CHESTS. st.stock = { chestTile: { grain: n, meals: n } }. A chest holds CAP goods in all. Producers and eaters use
// the NEAREST chest within RANGE tiles (goods carried over that short way are not walked yet: they are put in and taken out on the spot).
(function (root) {
  const CAP = 20, RANGE = 30;
  const lists = new WeakMap(); // rooms (they are found anew whenever something is built) -> the built chests

  function chests(st, rooms) {
    if (lists.has(rooms)) return lists.get(rooms);
    const fl = st.floors[0], out = [];
    for (const key of Object.keys(fl.cells)) { const i = +key, c = fl.cells[i]; if (c && c.t === 'item' && c.kind === 'chest' && fl.plan[i]) out.push(i); }
    lists.set(rooms, out);
    return out;
  }
  const contents = (st, i) => (st.stock && st.stock[i]) || {};
  const total = (st, i) => Object.values(contents(st, i)).reduce((n, v) => n + v, 0);
  const dist = (st, a, b) => Math.max(Math.abs(a % st.w - b % st.w), Math.abs(Math.floor(a / st.w) - Math.floor(b / st.w)));

  // the nearest chest within range for which ok(chest) holds
  function nearest(st, rooms, from, ok, range) {
    let best = null, bestD = (range == null ? RANGE : range) + 1;
    for (const k of chests(st, rooms)) { const d = dist(st, from, k); if (d < bestD && ok(k)) { best = k; bestD = d; } }
    return best;
  }
  function put(st, chest, good, n) { // as many as fit; returns how many went in
    const add = Math.max(0, Math.min(n, CAP - total(st, chest)));
    if (add) { st.stock = st.stock || {}; const s = st.stock[chest] = st.stock[chest] || {}; s[good] = (s[good] || 0) + add; }
    return add;
  }
  function remove(st, chest, good, n) { // as many as there are; returns how many came out
    const s = contents(st, chest), got = Math.min(n, s[good] || 0);
    if (got) { s[good] -= got; if (!s[good]) delete s[good]; }
    return got;
  }
  function deposit(st, rooms, from, good, n, ok) { // into the nearest chest with room (and ok(chest), if given); returns { n, chest }
    const chest = nearest(st, rooms, from, (k) => total(st, k) < CAP && (!ok || ok(k)));
    return chest == null ? { n: 0, chest: null } : { n: put(st, chest, good, n), chest };
  }
  function take(st, rooms, from, good, n) { // out of the nearest chest that has some; returns { n, chest }
    const chest = nearest(st, rooms, from, (k) => (contents(st, k)[good] || 0) > 0);
    return chest == null ? { n: 0, chest: null } : { n: remove(st, chest, good, n), chest };
  }
  // meals: fresh ones and CURED ones (salted: they keep) both feed; the fresh ones go first
  // (food that is eaten as it is: bread, flatbread, cured, smoked, and the pickled and dried crops)
  const FOOD = new Set(['bread', 'flatbread', 'golden_bread', 'manchet_bread', 'lembas_scone', 'sugary_bread', 'cookie', 'mintchoco_cheesecake', 'stew_trencher', 'steak_dinner', 'schnitzel', 'lamb_stew', 'hand_pie', 'fish_dinner', 'eggplant_dolma', 'borscht', 'pita_hummus', 'spicy_eggplant', 'stuffed_pepper', 'stuffed_pita', 'tacos', 'ramen', 'sushi_roll', 'muffin', 'pumpkin_pie', 'milky_bread', 'cake', 'mushroom_pizza', 'cheese_pizza', 'plain_cheesecake', 'cheddar', 'feta', 'yoghurt']); // (butter and cream cheese are only ingredients)
  const keeps = (g) => g === 'cured' || g === 'smoked' || FOOD.has(g) || g.startsWith('pickled_') || g.startsWith('dried_');
  // NUTRITION (hunger.gd value_of, spoilage.gd NUTRITION_*): Warrenwick's saturation points of one food (a citizen holds 20); Pocket's fed runs to 100, so one point is POINT_FED = 5 fed. The generic 'meals' of the
  // cook (anything cooked from the crops) is a full meal (20 points) as before; cheddar, feta, yoghurt 3 (placeholders there), pickled 3, dried 2.5, cured 6, smoked 7; the baker's foods bread 5, flatbread 5, cookie 2, muffin 4, manchet 6,
  // sugary / milky bread 7, lembas 8, pumpkin pie 8, cake / cheesecake 10, pizzas / mint-choc / golden bread 12; the chef's dishes 10-14 (hand pie, stew trencher, dolma, hummus, spicy eggplant, stuffed pita 10; fish dinner 11;
  // borscht, stuffed pepper, tacos, ramen, sushi roll, lamb stew 12; steak dinner, schnitzel 14).
  const NUTRITION = { meals: 20, bread: 5, flatbread: 5, cookie: 2, muffin: 4, manchet_bread: 6, sugary_bread: 7, milky_bread: 7, lembas_scone: 8, pumpkin_pie: 8, cake: 10, plain_cheesecake: 10, mushroom_pizza: 12, cheese_pizza: 12, mintchoco_cheesecake: 12, golden_bread: 12,
    cheddar: 3, feta: 3, yoghurt: 3, cured: 6, smoked: 7, hand_pie: 10, stew_trencher: 10, eggplant_dolma: 10, pita_hummus: 10, spicy_eggplant: 10, stuffed_pita: 10, fish_dinner: 11, borscht: 12, stuffed_pepper: 12, tacos: 12, ramen: 12, sushi_roll: 12, lamb_stew: 12, steak_dinner: 14, schnitzel: 14 };
  const POINT_FED = 5;
  const nutrition = (g) => NUTRITION[g] != null ? NUTRITION[g] : g.startsWith('pickled_') ? 3 : g.startsWith('dried_') ? 2.5 : 0;
  const meals = (st, i) => { const s = contents(st, i); let n = s.meals || 0; for (const g of Object.keys(s)) if (keeps(g)) n += s[g]; return n; };
  function takeMeal(st, chest) { if (remove(st, chest, 'meals', 1)) return 'meals'; const best = Object.keys(contents(st, chest)).filter(keeps).sort((a, b) => nutrition(b) - nutrition(a))[0]; return best != null && remove(st, chest, best, 1) ? best : null; } // (the plain meal first, then the most filling food there is)
  const text = (st, tiles) => { const sum = {}; for (const k of tiles) for (const [g, n] of Object.entries(contents(st, k))) sum[g] = (sum[g] || 0) + n; return Object.entries(sum).map(([g, n]) => g + ' ' + n).join(', '); };

  const api = { FOOD, meals, takeMeal, NUTRITION, POINT_FED, nutrition, CAP, RANGE, chests, contents, total, nearest, put, remove, deposit, take, text, dist };
  if (typeof module !== 'undefined') module.exports = api; else root.Stock = api;
})(typeof window !== 'undefined' ? window : globalThis);
