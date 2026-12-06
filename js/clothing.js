// CLOTHES AND SHOES (pure logic) - Warrenwick's scripts/weaving.gd (Rebekka's idea, IDEAS.md "Clothes"): every resident wears ONE garment that lasts 40 days and a pair of shoes that lasts 60 days. Every morning (06:00)
// he looks whether his clothes fit the weather: cold biomes (snow, tundra) want WOOL all year, hot ones (desert, rainforest) LINEN, temperate land wool in winter, linen in summer and either in spring and autumn.
// A misfitting or worn-out garment is changed for a fitting one from a store (wool clothes / linen clothes from the weaver), shoes likewise (leather shoes); the first ten days of a colony nobody lacks anything
// (settlers come with their clothes). Warrenwick: no fitting clothes = sad (1.0 a day), no shoes = a little sadder (0.5). Pocket has no sadness yet, so the cost is ILLNESS (healing.js): +5 % a day without
// fitting clothes, +2 % without shoes (placeholders). The garment and the shoes are DRAWN on the resident (look(): wool = warm beige tunic with a brown collar, linen = pale tunic with a stripe, shoes = dark boots, no shoes = bare feet). Not here: dyeing, buying clothes.
(function (root) {
  const K = () => (typeof module !== 'undefined' ? require('./stock.js') : root.Stock);
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const Wd = () => (typeof module !== 'undefined' ? require('./world.js') : root.World);
  const Wx = () => (typeof module !== 'undefined' ? require('./weather.js') : root.Weather);
  const CLOTHES_DAYS = 40, SHOES_DAYS = 60, GRACE_HOURS = 240, ILL_UNCLOTHED = 0.05, ILL_UNSHOD = 0.02, ILL_DIRTY = 0.03, DIRT_DAY = 3, DIRT_DAY_OUTDOORS = 5, DIRTY_AT = 70, STAIN_AT = 35, DAILY_HOUR = 6;
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k); // (creative mode can change the numbers: tuning.js)
  const Hy = () => (typeof module !== 'undefined' ? require('./hygiene.js') : root.Hygiene);
  const Ld = () => (typeof module !== 'undefined' ? require('./laundry.js') : root.Laundry);
  const GARMENT = { wool: 'wool_clothes', linen: 'linen_clothes' };
  const store = (st, rooms) => (k) => C().chestKind(st, rooms, k).kind === 'public';
  const Wh = () => (typeof module !== 'undefined' ? require('./warehouse.js') : root.Warehouse);
  const tileOf = (st, c) => Math.max(0, Math.min(st.h - 1, Math.floor(c.y))) * st.w + Math.max(0, Math.min(st.w - 1, Math.floor(c.x)));
  const Dy = () => (typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing);
  const takeOne = (st, rooms, g, c) => { const k = K().chests(st, rooms).find((q) => store(st, rooms)(q) && (K().contents(st, q)[g] || 0) > 0); if (k != null) return K().remove(st, k, g, 1) > 0; return !!c && Wh().sellTo(st, rooms, c, g, tileOf(st, c)); }; // (from a workplace store free, else bought from a warehouse at its markup)
  // a garment of this fibre from a store: of the kinds that are in stock he takes one by his id and the day, so the colours and the details mix; returns the good or null
  function takeGarment(st, rooms, fibre, c) {
    const seed = Math.abs(Math.floor(c.id || 0)) + Math.floor(st.time / 24), have = Dy().garments(fibre).filter((g) => K().chests(st, rooms).some((q) => store(st, rooms)(q) && (K().contents(st, q)[g.id] || 0) > 0));
    if (have.length) { const pick = have[seed % have.length]; return takeOne(st, rooms, pick.id) ? pick.id : null; }
    const shop = Dy().garments(fibre).filter((g) => { const pf = Wh().priceFor(st, rooms, g.id); return pf != null && (c.money || 0) >= pf; }); if (!shop.length) return null; // (none in a workplace store: one he can pay for from a warehouse)
    const buy = shop[seed % shop.length]; return takeOne(st, rooms, buy.id, c) ? buy.id : null;
  }
  const biomeOf = (st, c) => Wd().biomeAt(st, Math.max(0, Math.min(st.h - 1, Math.floor(c.y))) * st.w + Math.max(0, Math.min(st.w - 1, Math.floor(c.x))));
  // what the weather asks for where he lives now: 'wool', 'linen' or 'either'
  function required(st, c) {
    const b = biomeOf(st, c); if (b === Wd().SNOW || b === Wd().TUNDRA) return 'wool'; if (b === Wd().DESERT || b === Wd().RAINFOREST) return 'linen';
    const s = Wx().seasonOf(st); return s === Wx().WINTER ? 'wool' : s === Wx().SUMMER ? 'linen' : 'either';
  }
  const fits = (worn, req) => !!worn && (req === 'either' || worn === req);
  const grace = (st) => st.illStart == null || st.time - st.illStart < GRACE_HOURS;
  // one morning for one resident
  function morning(st, rooms, c) {
    if (c.clothes) { c.clothesDays = (c.clothesDays || 0) - 1; if (c.clothesDays <= 0) { c.clothes = ''; c.garment = ''; } }
    const req = required(st, c);
    if (!fits(c.clothes, req)) {
      const kinds = req === 'either' ? (Wx().seasonOf(st) === Wx().SPRING ? ['linen', 'wool'] : ['wool', 'linen']) : [req];
      for (const k of kinds) { const g = takeGarment(st, rooms, k, c); if (g) { c.clothes = k; c.garment = g; c.clothesDays = Ld().lifeOf(Dy().parse(g).tier, st); c.dirt = 0; break; } }
    }
    if (c.shoes) { c.shoesDays = (c.shoesDays || 0) - 1; if (c.shoesDays <= 0) c.shoes = false; }
    if (!c.shoes && takeOne(st, rooms, 'shoes', c)) { c.shoes = true; c.shoesDays = tn(st, 'clothes.shoesDays'); }
    if (c.clothes) { const cell = c.job != null ? st.floors[0].cells[c.job] : null, jb = cell && C().JOBS[cell.kind]; c.dirt = Math.min(100, (c.dirt || 0) + (jb && jb.outdoor ? tn(st, 'clothes.dirtOutdoors') : tn(st, 'clothes.dirtDay')) * Hy().dirtFactor(st, rooms, c)); } // (the worn garment gets dirtier; the laundry washes it)
    c.unshod = !c.shoes && !grace(st); c.unclothed = !fits(c.clothes, req) && !grace(st);
  }
  // every game hour: at 06:00 all residents take care of their clothes
  function hourly(st, rooms, h) { if (h !== DAILY_HOUR) return; for (const c of st.citizens) morning(st, rooms, c); }
  const stain = (c, st) => (c.clothes ? ((c.dirt || 0) >= tn(st, 'clothes.dirtyAt') ? 2 : (c.dirt || 0) >= tn(st, 'clothes.stainAt') ? 1 : 0) : 0); // brown stains on the picture
  const illness = (c, st) => (c.unclothed ? tn(st, 'clothes.illUnclothedPct') / 100 : 0) + (c.unshod ? tn(st, 'clothes.illUnshodPct') / 100 : 0) + ((c.dirt || 0) >= tn(st, 'clothes.dirtyAt') && c.clothes ? tn(st, 'clothes.illDirtyPct') / 100 : 0);
  function text(st, c) {
    const out = [], req = required(st, c);
    const g = Dy().parse(c.garment), d = g && g.tier > 1 ? Dy().detail(c) : null;
    out.push(c.clothes ? 'Wears ' + (g ? Dy().garmentName(g).toLowerCase() : c.clothes + ' clothes') + (d ? ' with ' + (g.tier === 3 ? ['dotted', 'striped', 'diamond'][d.pattern] + ' embroidery' : ['a hem border', 'a belt', 'buttons and a collar'][d.style]) : '') + ' (' + Math.max(0, Math.round(c.clothesDays)) + ' days left).' : 'Wears no clothes of his own.');
    if (c.unclothed) out.push('Has no clothes that fit the weather (' + (req === 'either' ? 'wool or linen' : req) + '): falls ill more easily.');
    if (c.clothes) out.push(stain(c, st) === 2 ? 'The clothes are very dirty (brown stains): a laundry would help; dirty clothes make him fall ill more easily.' : stain(c, st) === 1 ? 'The clothes have brown stains.' : 'The clothes are clean.');
    out.push(c.shoes ? 'Wears shoes (' + Math.max(0, Math.round(c.shoesDays)) + ' days left).' : c.unshod ? 'Has no shoes: falls ill a little more easily.' : 'Has no shoes yet.');
    return out;
  }
  const api = { CLOTHES_DAYS, SHOES_DAYS, GRACE_HOURS, ILL_UNCLOTHED, ILL_UNSHOD, GARMENT, required, fits, morning, hourly, look: (c, st) => Object.assign(Dy().look(c), { stain: stain(c, st) }), stain, ILL_DIRTY, DIRT_DAY, DIRT_DAY_OUTDOORS, DIRTY_AT, STAIN_AT, takeGarment, illness, text };
  if (typeof module !== 'undefined') module.exports = api; else root.Clothing = api;
})(typeof window !== 'undefined' ? window : globalThis);
