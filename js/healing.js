// ILLNESS, THE HOSPITAL AND THE ALCHEMIST (pure logic) - Warrenwick's ColonySim scripts/healing.gd, hunger.gd (the daily dice), alchemy.gd (docs/HEALING.md, docs/ALCHEMIST.md).
// Three diseases with weights 100 : 10 : 1: influenza (cure carrot + potato), measles (herbs + peppermint: Warrenwick has poppy + dandelion + herbs, but Pocket has no flower goods), smallpox (honey + apple:
// MineColonies' honey bottle + golden apple). Once a day at 06:00 an adult may fall ill: 1 % + 25 % x (1 - fed / 100)^2 (starving: 26 %), a tenth of that in the first 10 days of the colony. A sick
// citizen does not work; he gets better by himself after 48-96 hours (not while he starves) and is immune for 60 hours. HEALER (Hospital block, the healer's job): treats the sick, with a dose of MEDICINE
// first (the alchemist's: protects against that disease for 45 days), else with the raw cure items - they are LESS EFFICIENT, 2 sets - else with HONEY alone (Rebekka 2026-12-06: honey is a medicine
// itself): 3 honey cure any disease; the patient is immune for 5 days. ALCHEMIST block: brews 'Medicine for <disease>' from one cure set + 1 HONEY (honey is the ingredient: Rebekka 2026-12-06), up to
// 6 doses of each in the stores. Healers never fall ill. Placeholders of Pocket: the healer treats up to 6 patients an hour without walking, the alchemist brews 3 doses an hour. Not here: sickness
// spreading by contact, hospital beds, death by long illness (Pocket has no death), the other diseases of Warrenwick (food poisoning, sniffles, heat syncope), the free cure by Knowledge.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const Wx = () => (typeof module !== 'undefined' ? require('./weather.js') : root.Weather);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const SNIFFLES_SHARE = 0.35, RAIN_SICK = 0.01, HEAT_SICK = 0.004, HEAT_FROM = 11, HEAT_TO = 16;
  const Cl = () => (typeof module !== 'undefined' ? require('./clothing.js') : root.Clothing);
  const DISEASES = {
    influenza: { rarity: 100, name: 'Influenza', cure: { carrot: 1, potato: 1 } },
    measles: { rarity: 10, name: 'Measles', cure: { herbs: 1, peppermint: 1 } },
    smallpox: { rarity: 1, name: 'Smallpox', cure: { honey: 1, apple: 1 } },
    food_poisoning: { rarity: 0, name: 'Food poisoning', cure: { coffee: 1 } }, // never at random: a meal that had gone off (coffee cures it)
    sniffles: { rarity: 0, name: 'Sniffles', cure: { peppermint: 1 } },         // never at random: the cold and wet weather (peppermint cures it)
    heat_syncope: { rarity: 0, name: 'Heat syncope', cure: { aloe: 1 } },       // never at random: the midday sun in the hot lands (aloe cures it)
  };
  const LIST = Object.keys(DISEASES), medicineOf = (d) => 'medicine_' + d;
  const SICK_BASE = 0.01, SICK_HUNGER = 0.25, GRACE_HOURS = 240, GRACE_FACTOR = 0.1, SICK_MIN = 48, SICK_MAX = 96, SELF_IMMUNE = 60, CURE_IMMUNE = 120, MED_PROTECT = 1080;
  const tnh = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k);
  const RAW_FACTOR = 2, HONEY_ALONE = 3, TREATS_PER_HOUR = 6, STOCK = 6, DOSES_PER_HOUR = 3, DAILY_HOUR = 6;
  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const total = (st, rooms, g) => K().chests(st, rooms).reduce((n, k) => n + (store(st, rooms)(k) ? (K().contents(st, k)[g] || 0) : 0), 0);
  const freeRoom = (st, rooms) => K().chests(st, rooms).reduce((n, k) => n + (store(st, rooms)(k) ? K().CAP - K().total(st, k) : 0), 0);
  const takeFrom = (st, rooms, g, n) => { let got = 0; for (const k of K().chests(st, rooms).filter((q) => store(st, rooms)(q) && (K().contents(st, q)[g] || 0) > 0)) { if (got >= n) break; got += K().remove(st, k, g, n - got); } return got; };
  const kindAt = (st, tile) => { const c = st.floors[0].cells[tile]; return c && c.t === 'item' && (c.kind === 'hospital' || c.kind === 'alchemist') ? c.kind : null; };
  const rnd = (st) => { st.healSeed = (Math.imul(st.healSeed || 54321, 1103515245) + 12345) >>> 0; return (st.healSeed >>> 8) / 16777216; };
  const adults = (st) => st.citizens.filter((c) => !c.child);
  const isHealer = (st, c) => { const cell = c.job != null && st.floors[0].cells[c.job]; return !!cell && cell.kind === 'hospital'; };
  const protectedFrom = (st, c, d) => st.time < ((c.protectedUntil || {})[d] || 0);
  const needs = (d, factor) => Object.fromEntries(Object.entries(DISEASES[d].cure).map(([g, n]) => [g, n * (factor || 1)]));
  const randomDisease = (st) => { let r = rnd(st) * LIST.reduce((n, d) => n + DISEASES[d].rarity, 0); for (const d of LIST) { r -= DISEASES[d].rarity; if (r < 0) return d; } return 'influenza'; };
  function fallIll(st, c, d, say, why) {
    d = d || randomDisease(st); if (protectedFrom(st, c, d)) return false;
    c.sick = true; c.disease = d; c.sickLeft = SICK_MIN + rnd(st) * (SICK_MAX - SICK_MIN); st.illCount = (st.illCount || 0) + 1;
    if (say) say(c.name + ' fell ill with ' + DISEASES[d].name.toLowerCase() + (why || '') + '.'); return true;
  }
  // EATING SOMETHING THAT WENT OFF (spoilage.gd eat_check): at every meal the chance that it was spoiled is 0.5 %, twice that from a damp store (the stores' damp rule), a tenth of it for preserved food (cured, smoked, pickled,
  // dried); then he falls ill with food poisoning (coffee cures it). Warrenwick's extras (Knowledge lowers it, sadness raises it, spoiled food overlooked on the shelf) have no counterpart here: Pocket throws spoiled food away.
  const POISON_BASE = 0.005, POISON_PRESERVED = 0.1, POISON_DAMP = 2;
  const Gd = () => (typeof module !== 'undefined' ? require('./goods.js') : root.Goods);
  const preservedFood = (g) => g === 'cured' || g === 'smoked' || g.startsWith('pickled_') || g.startsWith('dried_');
  const eatRisk = (st, food, chest) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, 'poison.permille') / 1000 * (chest != null && Gd().damp(st, chest) ? (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, 'poison.damp') : 1) * (preservedFood(food) ? (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, 'poison.preservedPct') / 100 : 1);
  function eatCheck(st, c, food, chest, say) { if (c.sick || c.guest || c.child || rnd(st) >= eatRisk(st, food, chest)) return false; st.poisonings = (st.poisonings || 0) + 1; return fallIll(st, c, 'food_poisoning', say, ' (he ate spoiled food)'); }
  // the weather (hunger.gd): of the daily illnesses 35 % are sniffles in the cold climate (wool) and heat syncope in the hot one (linen); outside in the rain / snow he may catch sniffles
  // (1 % an hour, x2 in the cold, x0.5 in the heat); outside in the midday sun (11-16 o'clock, no rain) in the hot lands heat syncope (0.4 % an hour)
  function climateDisease(st, c) { const req = Cl().required(st, c); if (req === 'wool' && rnd(st) < SNIFFLES_SHARE) return 'sniffles'; if (req === 'linen' && rnd(st) < SNIFFLES_SHARE) return 'heat_syncope'; return null; }
  const outside = (st, rooms, c) => !C().map(st, rooms).roomAt.has(Math.floor(c.y) * st.w + Math.floor(c.x));
  function weatherIll(st, rooms, c, h, say) {
    if (!outside(st, rooms, c)) return;
    const b = Wd().biomeAt(st, Math.floor(c.y) * st.w + Math.floor(c.x)), w = Wx().look(st, b), req = Cl().required(st, c), wet = w.rain + w.snow > 0.25;
    if (wet) { if (rnd(st) < RAIN_SICK * (req === 'wool' ? 2 : req === 'linen' ? 0.5 : 1)) fallIll(st, c, 'sniffles', say, ' (caught in the rain)'); }
    else if (h >= HEAT_FROM && h < HEAT_TO && req === 'linen' && w.rain <= 0.25 && rnd(st) < HEAT_SICK) fallIll(st, c, 'heat_syncope', say, ' (the midday heat)');
  }
  // every game hour: the sick get better by themselves in time (not while they starve); at 06:00 the dice fall for new illness
  function hourly(st, rooms, h, say) {
    if (st.illStart == null) st.illStart = st.time;
    for (const c of adults(st)) {
      if (c.sick) {
        if (C().fedOf(c) > 0) c.sickLeft -= 1;
        if (c.sickLeft <= 0) { c.sick = false; c.disease = ''; c.immuneUntil = st.time + SELF_IMMUNE; if (say) say(c.name + ' is well again.'); }
      } else if (h === DAILY_HOUR && st.time >= (c.immuneUntil || 0) && !isHealer(st, c) && !c.guest) {
        const hunger = 1 - Math.max(0, Math.min(100, C().fedOf(c))) / 100; let p = SICK_BASE + SICK_HUNGER * hunger * hunger;
        if (st.time - st.illStart < GRACE_HOURS) p *= GRACE_FACTOR; else p += Cl().illness(c, st);
        p *= (typeof module !== 'undefined' ? require('./mood.js') : root.Mood).illFactor(st, c); // (sad people fall ill more easily)
        p *= (typeof module !== 'undefined' ? require('./hygiene.js') : root.Hygiene).illFactor(st, rooms, c); // (a toilet and a shower or tub at home: less illness) // (no fitting clothes or no shoes: cold and heat make him ill, clothing.js)
        if (rnd(st) < p) fallIll(st, c, climateDisease(st, c), say, hunger > 0.6 ? ' (hunger)' : '');
      } else if (st.time >= (c.immuneUntil || 0) && !isHealer(st, c) && !c.guest && !c.child && !C().sleeping(c) && st.time - st.illStart >= GRACE_HOURS) weatherIll(st, rooms, c, h, say);
    }
  }
  // the doses of medicine in the stores, and what one cure needs
  const doses = (st, rooms, d) => total(st, rooms, medicineOf(d));
  const hasAll = (st, rooms, need) => Object.entries(need).every(([g, n]) => total(st, rooms, g) >= n);
  const takeAll = (st, rooms, need) => { for (const [g, n] of Object.entries(need)) takeFrom(st, rooms, g, n); };
  // how the healer would treat this patient now: 'medicine', 'raw', 'honey' or null (and what is missing is shown on the card)
  function remedy(st, rooms, d) {
    if (doses(st, rooms, d) >= 1) return 'medicine'; if (hasAll(st, rooms, needs(d, RAW_FACTOR))) return 'raw';
    return total(st, rooms, 'honey') >= HONEY_ALONE ? 'honey' : null;
  }
  function cure(st, rooms, c, how) {
    const d = c.disease;
    if (how === 'medicine') takeFrom(st, rooms, medicineOf(d), 1); else if (how === 'raw') takeAll(st, rooms, needs(d, RAW_FACTOR)); else takeFrom(st, rooms, 'honey', HONEY_ALONE);
    c.sick = false; c.disease = ''; c.sickLeft = 0; c.immuneUntil = st.time + CURE_IMMUNE;
    if (how === 'medicine') (c.protectedUntil = c.protectedUntil || {})[d] = st.time + MED_PROTECT;
    st.cured = (st.cured || 0) + 1; return how;
  }
  // one hour of the healer: he treats the sick that he can help (medicine first, then the raw cure items, then honey alone)
  function treat(st, rooms, tile) {
    if (kindAt(st, tile) !== 'hospital') return 0; let n = 0;
    for (const c of adults(st).filter((q) => q.sick)) { if (n >= tnh(st, 'healing.treats')) break; const how = remedy(st, rooms, c.disease); if (how) { cure(st, rooms, c, how); n++; } }
    return n;
  }
  // one hour of the alchemist: medicine of the disease of which the stores hold the fewest (up to STOCK), from one cure set + 1 honey
  const brewNeed = (d) => Object.assign(needs(d), { honey: (DISEASES[d].cure.honey || 0) + 1 });
  function brew(st, rooms, tile) {
    if (kindAt(st, tile) !== 'alchemist') return 0; let made = 0;
    while (made < tnh(st, 'healing.doses') && freeRoom(st, rooms) >= 1) {
      const best = LIST.filter((d) => doses(st, rooms, d) < STOCK && hasAll(st, rooms, brewNeed(d))).sort((a, b) => doses(st, rooms, a) - doses(st, rooms, b))[0]; if (!best) break;
      takeAll(st, rooms, brewNeed(best)); K().deposit(st, rooms, tile, medicineOf(best), 1, store(st, rooms)); made++; st.brewed = (st.brewed || 0) + 1;
    }
    if (!made) { const Dy = typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing; st.ground = (st.ground || 0) + Dy.grind(st, rooms, tile); } // (nothing urgent to brew: he grinds flowers into powder by the way)
    return made;
  }
  const sickList = (st) => adults(st).filter((c) => c.sick);
  const list = (o) => Object.entries(o).map(([g, n]) => n + ' ' + g.replace(/_/g, ' ')).join(' + ');
  function info(st, rooms, tile) {
    const kind = kindAt(st, tile), out = []; if (!kind) return out;
    if (kind === 'hospital') {
      const sick = sickList(st);
      out.push('The healer treats the sick with a dose of medicine, else with the raw cure items (' + RAW_FACTOR + ' sets: less efficient), else with ' + HONEY_ALONE + ' honey alone (honey is a medicine on its own). Cures: ' + LIST.map((d) => DISEASES[d].name.toLowerCase() + ' = ' + list(DISEASES[d].cure)).join('; ') + '.');
      out.push(sick.length ? 'Sick: ' + sick.map((c) => c.name + ' (' + DISEASES[c.disease].name.toLowerCase() + (remedy(st, rooms, c.disease) ? '' : ', waits for a cure') + ')').join(', ') + '.' : 'Nobody is sick.');
      out.push('Medicine in the stores: ' + LIST.map((d) => doses(st, rooms, d) + ' for ' + DISEASES[d].name.toLowerCase()).join(', ') + '. A cure with medicine protects against that disease for 45 days. So far ' + (st.cured || 0) + ' cured.');
    } else {
      out.push('The alchemist brews "Medicine for <disease>" from one cure set + 1 honey (honey is the ingredient), up to ' + STOCK + ' doses of each in the stores, ' + DOSES_PER_HOUR + ' doses an hour: ' + LIST.map((d) => DISEASES[d].name.toLowerCase() + ' = ' + list(brewNeed(d))).join('; ') + '.');
      out.push('Doses in the stores: ' + LIST.map((d) => doses(st, rooms, d) + ' for ' + DISEASES[d].name.toLowerCase()).join(', ') + '. So far ' + (st.brewed || 0) + ' brewed.');
    }
    return out;
  }
  const stateText = (c) => c.sick ? 'Is sick (' + DISEASES[c.disease].name.toLowerCase() + ').' : null;
  const api = { eatRisk, eatCheck, POISON_BASE, POISON_PRESERVED, POISON_DAMP, DISEASES, LIST, medicineOf, SICK_MIN, SICK_MAX, SELF_IMMUNE, CURE_IMMUNE, MED_PROTECT, RAW_FACTOR, HONEY_ALONE, TREATS_PER_HOUR, STOCK, DOSES_PER_HOUR, kindAt, fallIll, hourly, doses, remedy, cure, treat, brew, brewNeed, sickList, isHealer, info, stateText };
  if (typeof module !== 'undefined') module.exports = api; else root.Healing = api;
})(typeof window !== 'undefined' ? window : globalThis);
