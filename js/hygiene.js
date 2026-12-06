// HYGIENE AT HOME (pure logic) - Rebekka 2026-12-06: "es wäre auch gut wenn häuser Toiletten, Duschen etc. haben". New furniture: TOILET and SHOWER (a bathtub counts as a place to wash, too). They name a room a bathroom, count as
// decoration (a little happiness, rooms.js) and give the residents of the building two things (PLACEHOLDER numbers, Warrenwick has none; all in the creative Tuning card):
//  - a TOILET in the building: the daily illness dice (healing.js) are x0.85 (hygiene.toiletIllPct);
//  - a SHOWER or bathtub in the building: x0.90 on the illness dice (hygiene.washIllPct) AND the worn clothes get only 60 % of the dirt (hygiene.washDirtPct, clothing.js) - a clean body keeps the clothes clean.
// "The building" is the one the resident's bed stands in (a house with several rooms counts together). Not here: walking to the toilet, queues, water or sewage, a need that rises over time, the shower using soap.
(function (root) {
  const C = () => (typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens);
  const tn = (st, k) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, k);
  const TOILET = 'toilet', WASH = ['shower', 'tub'];
  // what the building of a resident's bed offers: { toilet, wash, building }
  function facilities(st, rooms, c) {
    const out = { toilet: false, wash: false, building: null }; if (!c || c.bed == null || !rooms) return out;
    const m = C().map(st, rooms), r = m.roomAt.get(c.bed); if (r == null) return out; const b = m.building[r]; out.building = b;
    rooms.forEach((q, i) => { if (m.building[i] !== b) return; if (q.items[TOILET]) out.toilet = true; if (WASH.some((k) => q.items[k])) out.wash = true; });
    return out;
  }
  // the factor on the daily illness chance and on the dirt of the worn clothes
  const illFactor = (st, rooms, c) => { const f = facilities(st, rooms, c); return (f.toilet ? tn(st, 'hygiene.toiletIllPct') / 100 : 1) * (f.wash ? tn(st, 'hygiene.washIllPct') / 100 : 1); };
  const dirtFactor = (st, rooms, c) => (facilities(st, rooms, c).wash ? tn(st, 'hygiene.washDirtPct') / 100 : 1);
  function text(st, rooms, c) {
    const f = facilities(st, rooms, c); if (f.building == null) return [];
    return [f.toilet || f.wash ? 'At home: ' + [f.toilet ? 'a toilet' : null, f.wash ? 'a shower or bathtub' : null].filter(Boolean).join(' and ') + ' (less illness' + (f.wash ? ', cleaner clothes' : '') + ').' : 'No toilet and no shower in his house: he falls ill a little more easily and his clothes get dirtier.'];
  }
  const api = { facilities, illFactor, dirtFactor, text };
  if (typeof module !== 'undefined') module.exports = api; else root.Hygiene = api;
})(typeof window !== 'undefined' ? window : globalThis);
