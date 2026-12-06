// WHO COMES AND GOES (pure logic). The rules are those of Warrenwick (ColonySim: settlers.gd, guests.gd, families.gd, relations.gd).
// - TOWN HALL (a Town Hall desk in a closed room with a door): 3 settlers come with it. More are invited there: 2 people, 200 money,
//   every invitation 1.5 times dearer, they arrive after 24 game hours. The colony starts with 1000 money.
// - TAVERN (a building with a tavern bar; its guest beds are "inn beds"): overnight guests come between 16:00 and 19:30, pay 12 for
//   the night and leave at 08:00. VISITORS come when nobody is homeless; they stay for days and can be recruited into a free home bed.
// - FAMILIES: friendship grows; at 75 % couples form (18:00); at night (05:00) a couple may have a child, a single may adopt.
// Not here yet (needs things this game does not have): food and hunger, drinks, the riding animals, old age and death.
(function (root) {
  const C = typeof module !== 'undefined' ? require('./citizens.js') : root.Citizens;
  const Stock = typeof module !== 'undefined' ? require('./stock.js') : root.Stock;
  const G = typeof module !== 'undefined' ? require('./goods.js') : root.Goods;
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const S = typeof module !== 'undefined' ? require('./search.js') : root.Search;
  const Wx = typeof module !== 'undefined' ? require('./weather.js') : root.Weather;
  const Hr = typeof module !== 'undefined' ? require('./herding.js') : root.Herding;
  const Pl = typeof module !== 'undefined' ? require('./planting.js') : root.Planting;
  const Fs = typeof module !== 'undefined' ? require('./fishing.js') : root.Fishing;
  const Cl = typeof module !== 'undefined' ? require('./clothing.js') : root.Clothing;
  const Bk = typeof module !== 'undefined' ? require('./beekeeping.js') : root.Beekeeping;
  const Dy = typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing;
  const Ld = typeof module !== 'undefined' ? require('./laundry.js') : root.Laundry;
  const Mo = typeof module !== 'undefined' ? require('./mood.js') : root.Mood;
  const Wh = typeof module !== 'undefined' ? require('./warehouse.js') : root.Warehouse;
  const Tn = typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning;
  const Cd = typeof module !== 'undefined' ? require('./candles.js') : root.Candles;
  const He = typeof module !== 'undefined' ? require('./healing.js') : root.Healing;
  const Cr = typeof module !== 'undefined' ? require('./crops.js') : root.Crops;
  const Gr = typeof module !== 'undefined' ? require('./ground.js') : root.Ground;
  const START_MONEY = 1000, PRICE_BASE = 200, PRICE_GROWTH = 1.5, GROUP = 2, DELAY_HOURS = 24, START_SETTLERS = 3;
  const ROOM_PRICE = 12, PLAN_HOUR = 6, LEAVE_HOUR = 8, ARRIVE_FROM = 16, ARRIVE_TO = 19.5, GUEST_CHANCE = 0.55;
  const VISITOR_CHANCE = 0.35, VISITOR_MAX_PER_ROOMS = 0.5, PURSE_MIN = 60, PURSE_MAX = 140, MUSICIAN_SHARE = 0.4;
  const LEISURE_RISE = 2, LEAVE_BORED = 85, TALK_CHANCE = 0.6, TALK_RELIEF = 8, EVENING_FROM = 17, EVENING_TO = 22;
  const PARTNER_AT = 75, PARTNER_CHANCE = 0.5, PARTNER_HOUR = 18, BIRTH_HOUR = 5, BIRTH_CHANCE = 0.12, ADOPT_CHANCE = 0.04, KIDS_EASY = 2;
  const ARRIVE_STEPS = 20;
  const MOVE_OUT_HOUR = 7, HOME_GRACE_HOURS = 5 * 24, CHILD_HOURS = 2880, NEAR = 2, GAIN_NEAR = 1, GAIN_HOME = 2, CHILD_START = 50, RELATIVE_GENERATIONS = 3;
  // FAMILY NAMES: everybody has one. A couple shares one (the one without children keeps the name of the other; else the first keeps theirs),
  // a child gets the name of the parents.
  const FAMILY = ['Ashdown', 'Bellamy', 'Cobb', 'Dunmore', 'Fairley', 'Greaves', 'Hollis', 'Ingram', 'Jessop', 'Kemp', 'Lowell', 'Marsh', 'Nash', 'Orwell', 'Pike', 'Quill', 'Rudd', 'Sutter', 'Thorne', 'Wick'];
  const rename = (c, family) => { c.family = family; c.name = c.first + ' ' + family; };
  const FIRST = ['Ada', 'Bram', 'Cleo', 'Doran', 'Elin', 'Fenn', 'Greta', 'Holt', 'Isa', 'Joris', 'Kaja', 'Lorin', 'Mira', 'Nils', 'Odile', 'Piet', 'Runa', 'Silas', 'Tove', 'Wim', 'Alva', 'Bodo', 'Cora', 'Dag', 'Edda', 'Falk', 'Gesa', 'Henk', 'Ina', 'Jon'];
  const LOOKS = 4, GUEST_LOOK = 4;

  function init(st) {
    st.citizens = st.citizens || []; st.guests = st.guests || []; st.book = st.book || {};
    st.colony = st.colony || { money: START_MONEY, invites: 0, arrivals: [], guestsDue: [], started: false, guestIncome: 0, guestNights: 0, recruited: 0, left: 0 };
    for (const c of st.citizens) { if (!c.family) { c.first = c.name; rename(c, FAMILY[(c.id * 7 + 3) % FAMILY.length]); } c.rel = c.rel || {}; c.parents = c.parents || []; c.children = c.children || []; if (c.partner === undefined) c.partner = null; } // (residents from an older save)
    if (st.time == null) st.time = st.hour != null ? st.hour : 12; // game hours since the first day, 0 = 00:00
    return st.colony;
  }
  const rand = (st) => C.random(st);
  const pick = (st, list) => list[Math.floor(rand(st) * list.length)];

  function person(st, extra) {
    const id = st.nextId = (st.nextId || 0) + 1;
    const first = FIRST[(id - 1) % FIRST.length] + (id > FIRST.length ? ' ' + Math.ceil(id / FIRST.length) : ''), family = FAMILY[(id * 7 + 3) % FAMILY.length];
    return Object.assign({ id, first, family, name: first + ' ' + family, look: (id - 1) % LOOKS, bed: null, inn: null, friend: null, job: null, money: 0, fed: 80, x: 0, y: 0, path: [], goal: null, state: 'up', wait: 0.5, rel: {}, partner: null, parents: [], children: [], child: false }, extra || {});
  }

  // tiles "far off" that can be walked to from "from": about ARRIVE_STEPS steps away, or the farthest there are
  function farTiles(st, rooms, m, c, from) {
    const prev = C.reach(st, rooms, m, c, from, null, ARRIVE_STEPS + 6), steps = new Map([[from, 0]]);
    let max = 0;
    for (const [k, p] of prev) if (p !== -1) { const d = steps.get(p) + 1; steps.set(k, d); if (d > max) max = d; } // (the nearest come first)
    const want = Math.min(ARRIVE_STEPS, Math.max(0, max - 2)), out = [];
    for (const [k, d] of steps) if (d >= want && d <= want + 6 && Wd.standable(st, k) && !m.roomAt.has(k)) out.push(k);
    return out;
  }
  // no way there at all: they wait on dry free ground as near as possible (never out in the sea)
  function dryTile(st, rooms, m, what) {
    const r = rooms.find((o) => o.items[what]), [fx, fy] = r ? r.cells[0] : [Wd.START.x % st.w, Wd.START.y % st.h];
    return Math.max(0, S.nearestTile(st.w, st.h, fy * st.w + fx, (i) => !m.roomAt.has(i) && !st.floors[0].cells[i] && !Wd.treeAt(st, i) && Wd.buildable(st, i)));
  }
  // newcomers appear a good way off, on a tile from which there is a way to where they are going ("what": the Town Hall or the tavern bar)
  function toEdge(st, rooms, c, what) {
    const m = C.map(st, rooms);
    let good = [];
    for (const r of rooms) { // (looked for from the doors: a free tile inside may be boxed in by furniture)
      if (!r.items[what]) continue;
      for (const d of r.doorCells) {
        const [x, y] = d.split(',').map(Number);
        good = farTiles(st, rooms, m, c, y * st.w + x);
        if (good.length) break;
      }
      if (good.length) break;
    }
    const k = good.length ? pick(st, good) : dryTile(st, rooms, m, what); c.x = k % st.w; c.y = Math.floor(k / st.w); return c;
  }

  function townHall(st, rooms) { return rooms.some((r) => r.items.townhall && !r.needsDoor); }
  function taverns(st, rooms) { // building numbers that have a tavern bar
    const m = C.map(st, rooms), set = new Set();
    rooms.forEach((r, i) => { if (r.items.tavernbar) set.add(m.building[i]); });
    return [...set];
  }

  // -------------------------------------------------------------- the numbers the Town Hall shows
  const homeless = (st) => st.citizens.filter((c) => c.bed == null).length;
  const freeHomeBeds = (st, rooms) => C.assign(st, rooms).length;
  // inn beds that stay free for guests tonight (Warrenwick: the homeless come first)
  function freeRooms(st, rooms) {
    const due = st.colony.guestsDue.length;
    const builderToo = st.builder && st.builder.sleeps && st.builder.bed == null ? 1 : 0;
    return C.bedKinds(st, rooms).inn.length - homeless(st) - builderToo - st.guests.filter((g) => g.phase === 'stay').length - due;
  }
  const price = (st) => Math.round(PRICE_BASE * Math.pow(PRICE_GROWTH, init(st).invites));
  const onTheWay = (st) => init(st).arrivals.reduce((n, a) => n + a.n, 0);
  function whyNotInvite(st, rooms) {
    const col = init(st);
    if (!townHall(st, rooms)) return 'the Town Hall has to be built first';
    if (col.money < price(st)) return 'not enough money (' + price(st) + ' needed)';
    if (freeHomeBeds(st, rooms) + Math.max(freeRooms(st, rooms), 0) - onTheWay(st) < 1) return 'no free bed for them - build a house (a House block and bedrooms) or a tavern first';
    return '';
  }
  function invite(st, rooms) {
    const why = whyNotInvite(st, rooms); if (why) return why;
    const col = st.colony;
    col.money -= price(st); col.invites++;
    col.arrivals.push({ at: st.time + DELAY_HOURS, n: GROUP });
    return '';
  }

  function whyNotRecruit(st, rooms, g) {
    if (!g || !g.visitor || g.phase !== 'stay') return 'this one is not staying here';
    if (freeHomeBeds(st, rooms) < 1) return 'no free home bed - build a house (a House block and bedrooms) first';
    return '';
  }
  function recruit(st, rooms, id) {
    const g = st.guests.find((o) => o.id === id), why = whyNotRecruit(st, rooms, g);
    if (why) return why;
    st.guests.splice(st.guests.indexOf(g), 1);
    Object.assign(g, { guest: false, visitor: false, musician: false, phase: null, inn: null, goal: null, path: [], look: (g.id - 1) % LOOKS });
    st.citizens.push(g); st.colony.recruited++;
    C.assign(st, rooms);
    return '';
  }

  function leave(st, rooms, g, why, say) {
    if (g.phase === 'leaving') return;
    g.phase = 'leaving'; g.inn = null; g.spot = null; g.path = [];
    if (C.sleeping(g)) g.state = 'up';
    g.x = Math.round(g.x); g.y = Math.round(g.y);
    const here = g.y * st.w + g.x, m = C.map(st, rooms), out = farTiles(st, rooms, m, g, here);
    if (out.length) g.goal = pick(st, out); else g.gone = true;
    if (g.visitor) { st.colony.left++; say(g.name + ' leaves: ' + why + '.'); }
  }

  // -------------------------------------------------------------- invited settlers and the first ones
  function settlersArrive(st, rooms, say) {
    const col = st.colony;
    for (const a of col.arrivals) {
      if (a.at > st.time) continue;
      let came = 0;
      while (a.n > 0) {
        const homeFree = freeHomeBeds(st, rooms) > 0 && !homeless(st);
        if (!homeFree && freeRooms(st, rooms) < 1) break; // nobody comes without a roof: they wait
        st.citizens.push(toEdge(st, rooms, person(st), 'townhall')); a.n--; came++;
        C.assign(st, rooms);
      }
      if (came) say(came + (came === 1 ? ' settler has' : ' settlers have') + ' arrived.');
    }
    col.arrivals = col.arrivals.filter((a) => a.n > 0);
  }
  function foundColony(st, rooms, say) {
    const col = st.colony;
    if (col.started || !townHall(st, rooms)) return;
    col.started = true;
    for (let k = 0; k < START_SETTLERS; k++) st.citizens.push(toEdge(st, rooms, person(st), 'townhall'));
    C.assign(st, rooms);
    say(START_SETTLERS + ' settlers have come to your new Town Hall.');
  }

  // -------------------------------------------------------------- the tavern
  function planGuests(st, rooms) {
    const list = taverns(st, rooms); if (!list.length) return;
    const day = Math.floor(st.time / 24) * 24;
    for (let t = 0; t < list.length; t++) {
      const free = freeRooms(st, rooms);
      if (free <= 0) break;
      if (rand(st) >= GUEST_CHANCE) continue;
      const n = Math.min(free, 1 + Math.floor(rand(st) * 2));
      for (let k = 0; k < n; k++) st.colony.guestsDue.push(day + ARRIVE_FROM + rand(st) * (ARRIVE_TO - ARRIVE_FROM));
    }
    // visitors: only while nobody is homeless and a room is free; at most one new one a day
    const rooms_ = C.bedKinds(st, rooms).inn.length, visitors = st.guests.filter((g) => g.visitor && g.phase === 'stay').length;
    if (!homeless(st) && freeRooms(st, rooms) > 0 && visitors < Math.max(1, rooms_ * VISITOR_MAX_PER_ROOMS) && rand(st) < VISITOR_CHANCE) newGuest(st, rooms, true);
  }
  function newGuest(st, rooms, visitor) {
    const g = toEdge(st, rooms, person(st, { guest: true, visitor, phase: 'stay', look: GUEST_LOOK }), 'tavernbar');
    if (visitor) { g.musician = rand(st) < MUSICIAN_SHARE; g.purse = PURSE_MIN + Math.floor(rand(st) * (PURSE_MAX - PURSE_MIN + 1)); g.boredom = 20; }
    st.guests.push(g);
    return g;
  }
  function guestsArrive(st, rooms, say) {
    const due = st.colony.guestsDue.filter((at) => at <= st.time);
    if (!due.length) return;
    st.colony.guestsDue = st.colony.guestsDue.filter((at) => at > st.time);
    for (let k = 0; k < due.length; k++) { if (freeRooms(st, rooms) < 1) break; const g = newGuest(st, rooms, false); say(g.name + ' has arrived at the tavern as a guest.'); }
  }
  function guestHour(st, rooms, h, say) {
    for (const g of st.guests.filter((o) => o.phase === 'stay')) {
      if (h === LEAVE_HOUR && !g.visitor) { leave(st, rooms, g, '', say); continue; }
      if (!g.visitor) continue;
      if (!C.sleeping(g)) g.boredom += LEISURE_RISE;
      if (h >= EVENING_FROM && h < EVENING_TO && !C.sleeping(g) && st.citizens.some((c) => !c.child && !C.sleeping(c)) && rand(st) < TALK_CHANCE) g.boredom = Math.max(0, g.boredom - TALK_RELIEF);
      if (g.boredom >= LEAVE_BORED && !g.musician) leave(st, rooms, g, 'bored, there is nothing to do here', say);
      else if (h === LEAVE_HOUR && g.purse < ROOM_PRICE && !g.musician) leave(st, rooms, g, 'the money ran out', say);
    }
    if (h === C.SLEEP_FROM) { // bedtime: a guest without a room rides on, the others pay for the night
      C.assignInns(st, rooms);
      for (const g of st.guests.filter((o) => o.phase === 'stay')) {
        if (g.inn == null) { leave(st, rooms, g, 'no free bed', say); continue; }
        if (g.musician) continue;
        if (g.visitor) { if (g.purse < ROOM_PRICE) { leave(st, rooms, g, 'the money ran out', say); continue; } g.purse -= ROOM_PRICE; }
        st.colony.money += ROOM_PRICE; st.colony.guestIncome += ROOM_PRICE; st.colony.guestNights++;
      }
    }
  }

  // -------------------------------------------------------------- friendships and families
  const bump = (a, b, n) => { a.rel[b.id] = Math.min(100, (a.rel[b.id] || 0) + n); b.rel[a.id] = Math.min(100, (b.rel[a.id] || 0) + n); };
  const buildingOf = (m, c) => c.bed != null && m.roomAt.has(c.bed) ? m.building[m.roomAt.get(c.bed)] : null;
  function friendships(st, rooms) {
    const m = C.map(st, rooms), awake = st.citizens.filter((c) => !C.sleeping(c));
    const roomNow = (c) => m.roomAt.get(Math.round(c.y) * st.w + Math.round(c.x));
    for (let i = 0; i < awake.length; i++) for (let j = i + 1; j < awake.length; j++) {
      const a = awake[i], b = awake[j];
      let gain = 0;
      if ((roomNow(a) != null && roomNow(a) === roomNow(b)) || Math.hypot(a.x - b.x, a.y - b.y) <= NEAR) gain += GAIN_NEAR;
      if (buildingOf(m, a) != null && buildingOf(m, a) === buildingOf(m, b)) gain += GAIN_HOME;
      if (gain) bump(a, b, gain);
    }
  }
  function ancestors(st, id) {
    const out = new Set([id]); let gen = [id];
    for (let g = 0; g < RELATIVE_GENERATIONS; g++) { const next = []; for (const u of gen) for (const p of st.book[u] || []) if (!out.has(p)) { out.add(p); next.push(p); } gen = next; }
    return out;
  }
  function related(st, a, b) { if (a.id === b.id) return true; const sa = ancestors(st, a.id); return [...ancestors(st, b.id)].some((u) => sa.has(u)); }
  const byId = (st, id) => st.citizens.find((c) => c.id === id);

  // the free home bed of one building, or null
  function freeBedIn(st, rooms, building) {
    const free = C.assign(st, rooms), m = C.map(st, rooms);
    const b = free.find((i) => m.building[m.roomAt.get(i)] === building);
    return b == null ? null : b;
  }
  function moveTogether(st, rooms, a, b) {
    const m = C.map(st, rooms);
    if (buildingOf(m, a) != null && buildingOf(m, a) === buildingOf(m, b)) return;
    let order = [[a, b], [b, a]]; // [who moves, whose home]
    if (a.children.length && !b.children.length) order = [[b, a]];
    else if (!a.children.length && b.children.length) order = [[a, b]];
    else if (a.children.length && b.children.length) return;
    for (const [mover, host] of order) {
      const home = buildingOf(m, host); if (home == null) continue;
      const bed = freeBedIn(st, rooms, home);
      if (bed != null) { mover.bed = bed; mover.goal = null; mover.path = []; return; }
    }
  }
  function pairUp(st, rooms, say) {
    const cands = [];
    for (const a of st.citizens) for (const b of st.citizens) if (b.id > a.id && !a.child && !b.child && a.partner == null && b.partner == null && (a.rel[b.id] || 0) >= PARTNER_AT && (b.rel[a.id] || 0) >= PARTNER_AT && !related(st, a, b)) cands.push([a, b, Math.min(a.rel[b.id], b.rel[a.id])]);
    cands.sort((x, y) => y[2] - x[2]);
    for (const [a, b] of cands) {
      if (a.partner != null || b.partner != null || rand(st) >= PARTNER_CHANCE) continue;
      a.partner = b.id; b.partner = a.id;
      if (!a.children.length && b.children.length) rename(a, b.family); else if (!b.children.length || !a.children.length) rename(b, a.family); // (both have children: each keeps their name)
      moveTogether(st, rooms, a, b);
      say(a.name + ' and ' + b.name + ' are a couple now.');
    }
  }
  // THE CHANCE OF A CHILD (per night and household). Up to two children it is the plain chance, a little more when the house is a happy one.
  // From the second child on it falls with every child and depends strongly on how happy the people are (and, later, on how much money
  // the household has: "money" is 1 until households have money). happy: 0..1, money: 0..1.
  function birthChance(base, kids, happy, money) {
    const h = Math.max(0, Math.min(1, happy)), mo = money == null ? 1 : Math.max(0, Math.min(1, money));
    if (kids < KIDS_EASY) return base * (0.5 + 0.5 * h) * (0.5 + 0.5 * mo);
    return base * Math.pow(0.5, kids - KIDS_EASY + 1) * h * h * mo;
  }
  // how happy a house is: its windows and decoration (happiness of its rooms), 3 per room = fully happy
  function houseHappiness(rooms, m, building) {
    const mine = rooms.filter((r, i) => m.building[i] === building); if (!mine.length) return 0;
    return Math.min(1, mine.reduce((n, r) => n + r.happiness, 0) / mine.length / 3);
  }
  function births(st, rooms, say) {
    C.assign(st, rooms);
    const m = C.map(st, rooms), homes = new Map();
    for (const c of st.citizens) { const h = buildingOf(m, c); if (h != null) { if (!homes.has(h)) homes.set(h, []); homes.get(h).push(c); } }
    for (const [home, house] of homes) {
      const grown = house.filter((c) => !c.child);
      if (!grown.length) continue;
      const bed = freeBedIn(st, rooms, home);
      if (bed == null) continue;
      let p1 = null, p2 = null, chance = ADOPT_CHANCE;
      if (grown.length === 1) { if (byId(st, grown[0].partner)) continue; p1 = grown[0]; } else {
        for (const p of grown) { const q = byId(st, p.partner); if (q && grown.includes(q)) { p1 = p; p2 = q; break; } }
        if (!p1) continue;
        chance = BIRTH_CHANCE;
      }
      if (rand(st) >= birthChance(chance, house.length - grown.length, houseHappiness(rooms, m, home) * (0.5 + 0.5 * house.reduce((n, c) => n + C.fedOf(c), 0) / house.length / 100), Math.min(1, householdMoney(house) / MONEY_FOR_CHILD))) continue;
      const m2 = C.map(st, rooms), at = C.besideBed(st, rooms, m2, bed);
      const kid = person(st, { child: true, born: st.time, bed, x: at % st.w, y: Math.floor(at / st.w) });
      if (p2) kid.look = rand(st) < 0.5 ? p1.look : p2.look;
      rename(kid, p1.family);
      for (const p of [p1, p2]) if (p) { kid.parents.push(p.id); p.children.push(kid.id); kid.rel[p.id] = Math.max(kid.rel[p.id] || 0, CHILD_START); p.rel[kid.id] = Math.max(p.rel[kid.id] || 0, CHILD_START); }
      st.book[kid.id] = kid.parents.slice();
      st.citizens.push(kid);
      say(kid.name + (p2 ? ' was born.' : ' was adopted.'));
    }
  }
  function growUp(st, say) { for (const c of st.citizens) if (c.child && st.time - c.born >= CHILD_HOURS) { c.child = false; c.grownAt = st.time; say(c.name + ' has grown up.'); } }
  // a grown-up child still in the building of a parent wants an own home after five days
  function moveOut(st, rooms, say) {
    for (const c of st.citizens) {
      if (c.grownAt == null || c.child || st.time - c.grownAt < HOME_GRACE_HOURS) continue;
      const free = C.assign(st, rooms), m = C.map(st, rooms), mine = buildingOf(m, c);
      if (mine == null || !c.parents.some((p) => byId(st, p) && buildingOf(m, byId(st, p)) === mine)) continue;
      const far = (i) => Math.hypot(i % st.w - c.bed % st.w, Math.floor(i / st.w) - Math.floor(c.bed / st.w));
      const bed = free.filter((i) => m.building[m.roomAt.get(i)] !== mine).sort((x, y) => far(x) - far(y))[0]; // the closest to the parents
      if (bed != null) { c.bed = bed; c.goal = null; c.path = []; say(c.name + ' has moved into a home of their own.'); }
    }
  }

  // -------------------------------------------------------------- wages (household money comes from a job)
  const MONEY_FOR_CHILD = 100; // a household with this much money has no worries about a child
  // every full hour the colony pays those who ARE WORKING right now (the wage is for work done, not for a job)
  function payWages(st, say) {
    const col = init(st);
    for (const c of st.citizens) {
      if (c.job == null || c.child || c.state !== 'working') continue;
      if (st.floors[0].cells[c.job] && (st.floors[0].cells[c.job].kind === 'warehouse' || st.floors[0].cells[c.job].kind === 'shop')) continue; // (the courier is paid from the warehouse's funds, the shopkeeper from the shop's purse)
      const wage = Tn.get(st, 'economy.wage'); if (col.money < wage) { say(c.name + ' got no wage today: the colony has no money.'); continue; }
      col.money -= wage; col.wages = (col.wages || 0) + wage; c.money = (c.money || 0) + wage;
    }
  }
  // every hour awake an adult gets hungrier; asleep he does not
  const HUNGER_PER_HOUR = 5;
  function hunger(st) { for (const c of st.citizens) if (!c.child && !C.sleeping(c)) c.fed = Math.max(0, C.fedOf(c) - HUNGER_PER_HOUR); }
  // PRODUCTION, every hour, by whoever is WORKING at a block right now: the farmer grows grain into the nearest chest, the cook turns grain
  // from a chest into meals in a chest (nothing without a chest in reach, without grain, or when the chests are full)
  const GRAIN_PER_HOUR = 3, MEALS_PER_HOUR = 2;
  function produce(st, rooms) {
    for (const c of st.citizens) {
      if (c.job == null || c.child || c.state !== 'working') continue;
      const cell = st.floors[0].cells[c.job], kind = cell && cell.kind;
      const store = (k) => C.chestKind(st, rooms, k).kind === 'public'; // (goods of the work go to a workplace store, never into somebody's home)
      if (kind === 'farm') { const gr = Cr.growing(st, c.job); if (gr.good) Stock.deposit(st, rooms, c.job, gr.good, GRAIN_PER_HOUR, store); } // (the crop the farm is set to; nothing in winter or in the snow)
      else if (Hr.HUTS[kind]) Hr.work(st, rooms, c.job);
      else if (kind === 'planter') Pl.work(st, rooms, c.job);
      else if (kind === 'beekeeper') Bk.work(st, rooms, c.job);
      else if (kind === 'fisherman') Fs.work(st, rooms, c.job);
      else if (kind === 'florist') Dy.florist(st, rooms, c.job);
      else if (kind === 'warehouse') Wh.work(st, rooms, c.job, c);
      else if (kind === 'shop') Wh.shopWork(st, rooms, c.job, c);
      else if (kind === 'hospital') He.treat(st, rooms, c.job);
      else if (kind === 'alchemist') He.brew(st, rooms, c.job);
      else if (kind !== 'kitchen') G.work(st, rooms, kind, c);
      else if (kind === 'kitchen') {
        G.work(st, rooms, 'kitchen', c); // (a level 4 kitchen: the chef first, his dishes are better than meals; nothing below that level)
        const raw = (k) => Cr.EDIBLE.find((g) => (Stock.contents(st, k)[g] || 0) > G.chefReserve(st, c.job, g)), got = { n: 0, chest: Stock.nearest(st, rooms, c.job, (k) => store(k) && raw(k)) }; // (grain first, then every other edible crop)
        if (got.chest != null) got.good = raw(got.chest);
        if (got.chest == null) got.chest = Stock.nearest(st, rooms, c.job, (k) => store(k) && (Stock.contents(st, k).flour || 0) > 0), got.good = 'flour'; // (grain first, flour when the grain is gone)
        if (got.chest != null) got.n = Stock.remove(st, got.chest, got.good || 'grain', MEALS_PER_HOUR);
        if (got.n) { const put = Stock.deposit(st, rooms, c.job, 'meals', got.n, store); if (put.n < got.n) Stock.put(st, got.chest, got.good || 'grain', got.n - put.n); } // (no room for the meals: the grain stays)
        G.preserve(st, rooms, c.job); // (and keeps what is too much to eat soon: salts, smokes, grinds)
      }
    }
  }
  // DONATIONS (only if the Town Hall has a chest): once a day a household that is happy and well supplied may put a meal from its own
  // chests into the Town Hall's chest, for people in need. The chance rises with the happiness of the house and with how much it has.
  const DONATE_HOUR = 18, DONATE_CHANCE = 0.5, DONATE_FROM = 3, DONATE_FULL = 8; // (at least 3 meals at home; with 8 or more the supply counts fully)
  function donations(st, rooms, say) {
    const hall = Stock.chests(st, rooms).filter((k) => C.chestKind(st, rooms, k).kind === 'hall'); if (!hall.length) return;
    const m = C.map(st, rooms), homes = new Map();
    for (const c of st.citizens) { const h = buildingOf(m, c); if (h != null && !c.child) { if (!homes.has(h)) homes.set(h, []); homes.get(h).push(c); } }
    for (const [home, house] of homes) {
      const mine = Stock.chests(st, rooms).filter((k) => { const q = C.chestKind(st, rooms, k); return q.kind === 'home' && q.building === home; });
      const meals = mine.reduce((n, k) => n + Stock.meals(st, k), 0); if (meals < DONATE_FROM) continue;
      const chance = DONATE_CHANCE * houseHappiness(rooms, m, home) * Math.min(1, meals / DONATE_FULL);
      if (rand(st) >= chance) continue;
      const to = hall.find((k) => Stock.total(st, k) < Stock.CAP), from = mine.find((k) => Stock.meals(st, k) > 0); if (to == null || from == null) continue;
      Stock.put(st, to, Stock.takeMeal(st, from), 1); st.colony.donated = (st.colony.donated || 0) + 1;
      say(house[0].name + ' put a meal into the Town Hall chest for those in need.');
    }
  }
  const householdMoney = (people) => people.reduce((n, c) => n + (c.money || 0), 0);

  // -------------------------------------------------------------- the clock
  function everyHour(st, rooms, h, say) {
    growUp(st, say);
    friendships(st, rooms);
    if (h === DONATE_HOUR) donations(st, rooms, say);
    produce(st, rooms);
    G.hourly(st, h); Hr.hour(st); Bk.hour(st); Cl.hourly(st, rooms, h); Mo.hourly(st, rooms, h); He.hourly(st, rooms, h, say); Cd.hourly(st, rooms, h); Ld.daily(st, rooms, h); Wh.hour(st); // (the herds grow up, rest and ripen their products)
    Wx.hourly(st, h); // (the weather of every biome, one step)
    Gr.hourly(st);    // (swept spots get snow again when it snows)
    hunger(st);
    payWages(st, say);
    if (h === BIRTH_HOUR) births(st, rooms, say);
    if (h === PLAN_HOUR) planGuests(st, rooms);
    if (h === MOVE_OUT_HOUR) moveOut(st, rooms, say);
    guestHour(st, rooms, h, say);
    if (h === PARTNER_HOUR) pairUp(st, rooms, say);
    settlersArrive(st, rooms, say);
  }

  // one frame. "passed" = game hours that went by in this frame (0 while the clock is paused or the slider is moved).
  // Returns what happened, as sentences.
  function update(st, rooms, dt, hour, passed) {
    init(st);
    const said = [], say = (t) => said.push(t);
    foundColony(st, rooms, say);
    if (passed > 0) {
      const before = st.time;
      st.time = before + passed;
      for (let h = Math.floor(before) + 1; h <= Math.floor(st.time); h++) everyHour(st, rooms, ((h % 24) + 24) % 24, say);
      guestsArrive(st, rooms, say);
    }
    C.update(st, rooms, dt, hour);
    return said;
  }
  // the clock was set by hand (slider): the colony's time follows to the same time of day, without hours passing
  function setClock(st, hour) { init(st); st.time = Math.floor(st.time / 24) * 24 + hour; }

  const api = { donations, produce, GRAIN_PER_HOUR, MEALS_PER_HOUR, hunger, payWages, householdMoney, MONEY_FOR_CHILD, birthChance, houseHappiness, START_MONEY, PRICE_BASE, GROUP, DELAY_HOURS, START_SETTLERS, ROOM_PRICE, CHILD_HOURS, PARTNER_AT, init, person, townHall, taverns, price, onTheWay, whyNotInvite, invite, whyNotRecruit, recruit, freeHomeBeds, freeRooms, homeless, newGuest, related, friendships, pairUp, births, growUp, moveOut, guestHour, planGuests, everyHour, update, setClock };
  if (typeof module !== 'undefined') module.exports = api; else root.Population = api;
})(typeof window !== 'undefined' ? window : globalThis);
