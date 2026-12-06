// RESIDENTS (pure logic, no graphics). Rules taken over from Warrenwick (ColonySim): one bed per person, sleep from 21:00 to 06:00.
// Rooms joined by doors form a BUILDING. A resident may use every room of the building their bed is in; in other buildings only the
// rooms that are open to guests. Who comes and goes is in population.js; this file is about beds, the day and walking.
// INN BEDS: a bed in a room that is open to guests, in a building with a tavern bar. They are for guests and for the homeless.
// A HOME bed is a bed in a closed room with a door in a building that has a HOUSE BLOCK (one per building; the first 8 beds of a house count).
(function (root) {
  const Wd = typeof module !== 'undefined' ? require('./world.js') : root.World;
  const S = typeof module !== 'undefined' ? require('./search.js') : root.Search;
  const Gr = typeof module !== 'undefined' ? require('./ground.js') : root.Ground;
  const K = typeof module !== 'undefined' ? require('./stock.js') : root.Stock;
  const WAY_LIMIT = 30000;           // how many tiles a search for a way may look at
  const maps = new WeakMap();        // rooms -> their map (rooms are found anew whenever something is built)
  const STROLL = 12;                 // how far (tiles) one walks around, and how far from home
  const SLEEP_FROM = 21, SLEEP_TO = 6;
  const FRIEND_MIN = 50;             // friendship in % that must be EXCEEDED to sleep in a friend's free bed
  const FAR_HOME = 40;               // farther than this (tiles) from one's own bed at night: one cannot get home any more
  // JOBS: a work block in a closed room with a door has one place for a worker. An adult without a job takes a free one; during the
  // shift the worker stands beside the block; the colony pays a wage at the end of the day (population.js), which goes into the purse of the worker.
  // outdoor: the block stands on open ground (no room); needs: a piece of furniture that has to stand in the same room (the kitchen needs a stove)
  const JOBS = {
    tavernbar: { name: 'innkeeper', from: 10, to: 21 }, townhall: { name: 'town clerk', from: 7, to: 17 },
    farm: { name: 'farmer', from: 7, to: 17, outdoor: true }, kitchen: { name: 'cook', from: 9, to: 19, needs: 'stove' },
    // the raw materials chain: lumberjack (fells trees, plants a sapling on each stump) and miner work in the open; the crafting blocks need a closed room
    lumberjack: { name: 'lumberjack', from: 7, to: 17, outdoor: true }, miner: { name: 'miner', from: 7, to: 17, outdoor: true },
    sawmill: { name: 'carpenter', from: 7, to: 17 }, glassblower: { name: 'glassblower', from: 7, to: 17 }, smeltery: { name: 'smelter', from: 7, to: 17 }, weaver: { name: 'weaver', from: 7, to: 17 }, dyer: { name: 'dyer', from: 7, to: 17 }, laundry: { name: 'launderer', from: 6, to: 16 }, warehouse: { name: 'courier', from: 7, to: 17 }, shop: { name: 'shopkeeper', from: 9, to: 18 }, florist: { name: 'florist', from: 7, to: 17, outdoor: true }, blacksmith: { name: 'toolsmith', from: 7, to: 17 }, baker: { name: 'baker', from: 7, to: 17, needs: 'stove' },
    beekeeper: { name: 'beekeeper', from: 7, to: 17, outdoor: true }, fisherman: { name: 'fisherman', from: 7, to: 17, outdoor: true }, hospital: { name: 'healer', from: 7, to: 17 }, alchemist: { name: 'alchemist', from: 7, to: 17 },
    planter: { name: 'planter', from: 7, to: 17, outdoor: true },
    shepherd: { name: 'shepherd', from: 7, to: 17, outdoor: true }, cowboy: { name: 'cowhand', from: 7, to: 17, outdoor: true }, chickenherder: { name: 'chicken herder', from: 7, to: 17, outdoor: true }, swineherder: { name: 'swineherd', from: 7, to: 17, outdoor: true }, // (the herders: a pen in the open)
  };
  const blockLists = new WeakMap(); // rooms -> the work blocks that count (found once per set of rooms)
  const WAGE = 2;                    // money per hour of work (only while he is "working" at his block: whoever is not at work earns nothing)
  // HUNGER (first step): an adult loses 5 of 100 "fed" for every hour awake (population.js). Below HUNGRY_AT he walks to a tavern that is
  // OPEN (its innkeeper is on shift) and buys a meal from his own purse; the money goes to the colony. At 0 he is too hungry to work.
  const MEAL_PRICE = 4, HUNGRY_AT = 40;
  const mealPrice = (st) => (typeof module !== 'undefined' ? require('./tuning.js') : root.Tuning).get(st, 'economy.mealPrice'); // (creative mode can change it)
  const fedOf = (c) => c.fed == null ? 80 : c.fed;
  const HOUSE_MAX = 8;               // a house has at most this many residents (and never more than it has beds)
  const SPEED = 2.5;                 // tiles per second
  const NAMES = ['Ada', 'Bram', 'Cleo', 'Doran', 'Elin', 'Fenn', 'Greta', 'Holt', 'Isa', 'Joris', 'Kaja', 'Lorin', 'Mira', 'Nils', 'Odile', 'Piet', 'Runa', 'Silas', 'Tove', 'Wim'];

  const asleepTime = (hour) => hour >= SLEEP_FROM || hour < SLEEP_TO;

  // deterministic random numbers kept in the save, so that tests can repeat a run
  function random(st) { st.seed = ((st.seed || 12345) * 1103515245 + 12345) % 2147483648; return st.seed / 2147483648; }

  // room index of every tile that lies in a room, and the building number of every room
  function map(st, rooms) {
    if (maps.has(rooms)) return maps.get(rooms);
    const w = st.w, roomAt = new Map();
    rooms.forEach((r, i) => r.cells.forEach(([x, y]) => roomAt.set(y * w + x, i)));
    const building = rooms.map((r, i) => i);
    const find = (i) => { while (building[i] !== i) i = building[i] = building[building[i]]; return i; };
    const byDoor = new Map();
    rooms.forEach((r, i) => r.doorCells.forEach((d) => { if (byDoor.has(d)) building[find(i)] = find(byDoor.get(d)); else byDoor.set(d, i); }));
    const made = { roomAt, building: rooms.map((r, i) => find(i)) };
    maps.set(rooms, made);
    return made;
  }

  // the beds one can sleep in: built, inside a closed room that has a door
  function beds(st, rooms) {
    const fl = st.floors[0], { roomAt } = map(st, rooms), out = [];
    for (const [i, r] of roomAt) { // (only rooms are looked at: the map is big)
      const c = fl.cells[i];
      if (c && c.kind === 'bed' && fl.plan[i] && !rooms[r].needsDoor) out.push(i);
    }
    return out.sort((a, b) => a - b);
  }

  // home beds and inn beds
  function bedKinds(st, rooms) {
    const m = map(st, rooms), taverns = new Set(), houses = new Set(), count = new Map();
    rooms.forEach((r, i) => { if (r.items.tavernbar) taverns.add(m.building[i]); if (r.items.house && !r.needsDoor) houses.add(m.building[i]); });
    const home = [], inn = [];
    for (const b of beds(st, rooms)) {
      const r = m.roomAt.get(b), bld = m.building[r];
      if (rooms[r].guestOk && taverns.has(bld)) inn.push(b);
      else if (houses.has(bld) && (count.get(bld) || 0) < HOUSE_MAX) { count.set(bld, (count.get(bld) || 0) + 1); home.push(b); }
    }
    return { home, inn, m };
  }

  // what the card of a house block shows: the house = the rooms joined by doors with the block's room (null: the block is not in a closed room)
  function houseInfo(st, rooms, tile) {
    const m = map(st, rooms), r = m.roomAt.get(tile); if (r == null) return null;
    const bld = m.building[r], fl = st.floors[0], blocks = [], kinds = new Set();
    const chestTiles = []; let bedCount = 0;
    rooms.forEach((q, i) => {
      if (m.building[i] !== bld) return;
      kinds.add(q.kind);
      for (const [x, y] of q.cells) {
        const k = y * st.w + x, c = fl.cells[k]; if (!c || c.t !== 'item') continue;
        if (c.kind === 'house') blocks.push(k); else if (c.kind === 'chest') chestTiles.push(k); else if (c.kind === 'bed' && fl.plan[k]) bedCount++;
      }
    });
    blocks.sort((a, b) => a - b);
    const residents = people(st).filter((c) => c.bed != null && m.roomAt.has(c.bed) && m.building[m.roomAt.get(c.bed)] === bld);
    return { main: blocks[0] === tile, blocks: blocks.length, chests: chestTiles.length, stock: K.text(st, chestTiles), beds: bedCount, residents, kinds: [...kinds], money: residents.reduce((n, c) => n + (c.money || 0), 0) };
  }

  // may this person be on this tile? Guests and the homeless only use what is open to guests.
  function mayEnter(st, rooms, m, citizen, i) {
    const r = m.roomAt.get(i);
    if (r == null) return true; // outside, or a doorway
    if (rooms[r].guestOk) return true;
    if (!citizen || citizen.guest) return false;
    const inHome = (b) => b != null && m.roomAt.has(b) && m.building[m.roomAt.get(b)] === m.building[r]; // (one's own house, or the friend's one is staying at tonight)
    return inHome(citizen.bed) || inHome(citizen.friend);
  }

  function passable(st, rooms, m, citizen, i, goal) {
    return !Wd.blocked(st, i, goal) && mayEnter(st, rooms, m, citizen, i);
  }

  // the tiles that can be reached from "start": Map tile -> previous tile. With a goal the search aims at it and ends there; without
  // one the nearest tiles come first. "within" limits it to that many tiles around the start.
  function reach(st, rooms, m, citizen, start, goal, within) {
    const w = st.w, sx = start % w, sy = Math.floor(start / w);
    const pass = (k) => !(within && Math.max(Math.abs(k % w - sx), Math.abs(Math.floor(k / w) - sy)) > within) && passable(st, rooms, m, citizen, k, goal);
    const indoor = (k) => m.roomAt.has(k); // (residents prefer paths: with a goal the way is the CHEAPEST one, a step costs 1 / walking speed)
    return S.search(w, st.h, start, pass, goal == null ? null : (k) => k === goal, WAY_LIMIT, goal == null ? undefined : goal, goal == null ? undefined : Gr.stepCost(st, indoor), Gr.minCost(st)).prev;
  }
  // where somebody belongs: their bed, else the Town Hall (null: nowhere yet)
  function anchor(st, rooms, c) {
    if (bedOf(c) != null) return bedOf(c);
    for (const r of rooms) if (r.items.townhall) return r.cells[0][1] * st.w + r.cells[0][0];
    return null;
  }
  function pathTo(prev, goal) {
    if (!prev.has(goal)) return null;
    const out = [];
    for (let i = goal; prev.get(i) !== -1; i = prev.get(i)) out.unshift(i);
    return out;
  }

  // THE BUILDER IS A PERSON TOO (st.builder.sleeps, set by the game): he needs a bed and sleeps at night like everybody. He was the
  // first one there, so he is first in line for a bed.
  const people = (st) => (st.builder && st.builder.sleeps ? [st.builder] : []).concat(st.citizens || []);
  // homes: a resident whose bed is gone takes a free home bed, or is homeless until there is one. Returns the free home beds.
  function assign(st, rooms) {
    const list = bedKinds(st, rooms).home, valid = new Set(list), taken = new Set();
    const everybody = people(st);
    for (const c of everybody) { if (c.bed != null && valid.has(c.bed) && !taken.has(c.bed)) taken.add(c.bed); else c.bed = null; }
    for (const c of everybody) if (c.bed == null) { const b = list.find((i) => !taken.has(i)); if (b != null) { c.bed = b; taken.add(b); } }
    return list.filter((i) => !taken.has(i));
  }

  // inn beds: first the homeless, then the guests (Warrenwick: guests never take a citizen's bed). Returns the free inn beds.
  function assignInns(st, rooms) {
    const list = bedKinds(st, rooms).inn, valid = new Set(list), taken = new Set();
    const sleepers = [...people(st), ...(st.guests || []).filter((g) => g.phase === 'stay')];
    for (const c of sleepers) { if ((c.guest || (c.bed == null && c.friend == null)) && c.inn != null && valid.has(c.inn) && !taken.has(c.inn)) taken.add(c.inn); else c.inn = null; }
    for (const c of sleepers) if (c.inn == null && (c.guest || (c.bed == null && c.friend == null))) { const b = list.find((i) => !taken.has(i)); if (b != null) { c.inn = b; taken.add(b); } }
    return list.filter((i) => !taken.has(i));
  }
  const bedOf = (c) => c.friend != null ? c.friend : c.bed != null ? c.bed : c.inn != null ? c.inn : null; // where this person sleeps tonight

  // THE FRIEND'S BED (the old Warrenwick rule): at night somebody who has no home, or cannot get home any more (too far away), may
  // sleep in a FREE home bed of a house where a friend lives (friendship above 50 %). Only for the night; by day it is given back.
  function assignFriends(st, rooms, free, hour) {
    const everybody = people(st).filter((c) => c.rel); // (the builder has no friends yet)
    if (!asleepTime(hour) || !free.length) { for (const c of everybody) c.friend = null; return; }
    const m = map(st, rooms), w = st.w, houseOf = (k) => m.roomAt.has(k) ? m.building[m.roomAt.get(k)] : null;
    const dist = (c, k) => Math.max(Math.abs(c.x - k % w), Math.abs(c.y - Math.floor(k / w)));
    const lost = (c) => c.friend != null || c.bed == null || (c.state !== 'asleep' && c.phase !== 'leaving' && dist(c, c.bed) > FAR_HOME);
    const wanting = everybody.filter(lost); if (!wanting.length) return;
    const freeSet = new Set(free), taken = new Set(), byId = new Map(everybody.map((c) => [c.id, c]));
    const freeIn = new Map(); for (const k of free) { const h = houseOf(k); if (h != null) (freeIn.get(h) || freeIn.set(h, []).get(h)).push(k); }
    for (const c of wanting) { // whoever already has a friend's bed keeps it while it is still free and the friend still lives there
      if (c.friend != null && freeSet.has(c.friend) && !taken.has(c.friend) && friendHouses(c).has(houseOf(c.friend))) taken.add(c.friend); else c.friend = null;
    }
    function friendHouses(c) { const set = new Set(); for (const [id, v] of Object.entries(c.rel)) { const o = byId.get(+id); if (o && v > FRIEND_MIN && o.bed != null && o !== c) set.add(houseOf(o.bed)); } set.delete(null); return set; }
    for (const c of wanting) {
      if (c.friend != null || !lost(c)) continue;
      const own = c.bed != null ? houseOf(c.bed) : null; let best = null, bestD = Infinity;
      for (const h of friendHouses(c)) { if (h === own) continue; for (const k of freeIn.get(h) || []) if (!taken.has(k) && dist(c, k) < bestD) { best = k; bestD = dist(c, k); } }
      if (best != null) { c.friend = best; taken.add(best); }
    }
  }

  function jobBlocks(st, rooms) { // [tile...] of the work blocks that count: in a closed room with a door (and what they need), or outdoors for the farm
    if (blockLists.has(rooms)) return blockLists.get(rooms);
    const fl = st.floors[0], out = [], indoor = Object.keys(JOBS).filter((k) => !JOBS[k].outdoor);
    for (const r of rooms) {
      if (r.needsDoor || !indoor.some((k) => r.items[k])) continue;
      for (const [x, y] of r.cells) { const k = y * st.w + x, cell = fl.cells[k], j = cell && cell.t === 'item' && JOBS[cell.kind]; if (j && !j.outdoor && fl.plan[k] && (!j.needs || r.items[j.needs])) out.push(k); }
    }
    const inRoom = new Set(); for (const r of rooms) for (const [x, y] of r.cells) inRoom.add(y * st.w + x);
    for (const key of Object.keys(fl.cells)) { const k = +key, cell = fl.cells[k]; if (cell && cell.t === 'item' && JOBS[cell.kind] && JOBS[cell.kind].outdoor && fl.plan[k] && !inRoom.has(k)) out.push(k); }
    out.sort((a, b) => a - b); blockLists.set(rooms, out);
    return out;
  }
  function assignJobs(st, rooms) {
    const blocks = jobBlocks(st, rooms), valid = new Set(blocks), taken = new Set(), adults = (st.citizens || []).filter((c) => !c.child && !c.guest && c.phase !== 'leaving');
    for (const c of adults) { if (c.job != null && valid.has(c.job) && !taken.has(c.job)) taken.add(c.job); else c.job = null; }
    for (const c of adults) if (c.job == null) { const k = blocks.find((b) => !taken.has(b)); if (k != null) { c.job = k; taken.add(k); } }
  }
  // WHO OWNS A CHEST: one in a house (a building with a House block) belongs to its residents; one in the Town Hall is the town's store
  // (donations for people in need); any other (a kitchen, a barn, the open) is a workplace store. -> { kind: 'home'|'hall'|'public', building }
  function chestKind(st, rooms, chest) {
    const m = map(st, rooms), r = m.roomAt.get(chest);
    if (r == null) return { kind: 'public', building: null };
    if (!m.kinds) { m.kinds = { homes: new Set(), halls: new Set() }; rooms.forEach((q, i) => { if (q.needsDoor) return; if (q.items.townhall) m.kinds.halls.add(m.building[i]); if (q.items.house) m.kinds.homes.add(m.building[i]); }); }
    const b = m.building[r]; if (rooms[r].items.warehouse && !m.kinds.homes.has(b) && !m.kinds.halls.has(b)) return { kind: 'warehouse', building: b };
    if (rooms[r].items.shop && !m.kinds.homes.has(b) && !m.kinds.halls.has(b)) return { kind: 'shop', building: b }; // (the shelves of a shop) // (the shelves of a warehouse)
    return { kind: m.kinds.halls.has(b) ? 'hall' : m.kinds.homes.has(b) ? 'home' : 'public', building: b };
  }
  // somewhere to eat, in this order: a meal in a chest of the own house (free); one from a workplace store (paid from the own purse, into
  // the colony's funds); a meal from the Town Hall's chest for somebody who is poor or has no home (free, donated); then one from a workplace store (paid); a meal in an OPEN tavern
  // (innkeeper on shift, paid). Returns the tile to walk to; c.mealFrom is the chest (null: the tavern), c.mealPay says whether he pays.
  const beside = (st, rooms, m, c, k) => { for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const t = k + dy * st.w + dx; if (Wd.standable(st, t) && mayEnter(st, rooms, m, c, t)) return t; } return null; };
  function mealSpot(st, rooms, m, c, hour) {
    c.mealFrom = null; c.mealPay = false;
    if (c.child || c.guest || c.phase === 'leaving' || asleepTime(hour) || fedOf(c) >= HUNGRY_AT) return null;
    const w = st.w, from = Math.round(c.y) * w + Math.round(c.x), poor = (c.money || 0) < mealPrice(st) || c.bed == null;
    const myHouse = c.bed != null && m.roomAt.has(c.bed) ? m.building[m.roomAt.get(c.bed)] : null;
    const meals = (k) => K.meals(st, k) > 0 && beside(st, rooms, m, c, k) != null;
    const find = (wanted, pay) => {
      const chest = K.nearest(st, rooms, from, (k) => { if (!meals(k)) return false; const q = chestKind(st, rooms, k); return q.kind === wanted && (wanted !== 'home' || (myHouse != null && q.building === myHouse)); });
      if (chest == null) return null;
      c.mealFrom = chest; c.mealPay = pay; return beside(st, rooms, m, c, chest);
    };
    let spot = find('home', false);
    if (spot == null && poor) spot = find('hall', false);
    if (spot == null && (c.money || 0) >= mealPrice(st)) spot = find('public', true);
    if (spot != null) return spot;
    if ((c.money || 0) < mealPrice(st)) return null;
    const fl = st.floors[0], j = JOBS.tavernbar; if (hour < j.from || hour >= j.to) return null;
    const staffed = new Set(st.citizens.filter((q) => q.job != null && !q.child).map((q) => q.job));
    let best = null, bestD = Infinity;
    for (const bar of jobBlocks(st, rooms)) {
      if (!staffed.has(bar) || fl.cells[bar].kind !== 'tavernbar') continue;
      const r = m.roomAt.get(bar), bx = bar % w, by = Math.floor(bar / w);
      for (const [x, y] of rooms[r].cells) {
        const k = y * w + x, d = Math.max(Math.abs(x - bx), Math.abs(y - by));
        if (d > 0 && d < bestD && Wd.standable(st, k) && mayEnter(st, rooms, m, c, k)) { best = k; bestD = d; }
      }
    }
    return best;
  }
  function eatMeal(st, rooms, c) {
    c.goal = null; c.path = [];
    let food = 'meals'; if (c.mealFrom != null) { food = K.takeMeal(st, c.mealFrom); if (!food) { c.wait = 2; return; } } // (somebody else was quicker)
    const gain = K.nutrition(food) * K.POINT_FED, price = Math.max(1, Math.round(mealPrice(st) * gain / 100)); // (what he pays follows what it fills: a plain meal MEAL_PRICE)
    if (c.mealFrom == null || c.mealPay) { c.money -= price; st.colony.money += price; st.colony.meals = (st.colony.meals || 0) + 1; }
    c.fed = Math.min(100, fedOf(c) + gain); (typeof module !== 'undefined' ? require('./healing.js') : root.Healing).eatCheck(st, c, food, c.mealFrom, null); // (a small chance that it was spoiled: food poisoning)
    (typeof module !== 'undefined' ? require('./mood.js') : root.Mood).ate(st, rooms, c, food); c.state = 'eating'; c.wait = 2;
  }
  // where the worker stands during the shift (beside the block, in its room), or null when it is not his time
  function shiftSpot(st, rooms, m, c, hour) {
    if (c.job == null || c.child || c.guest || c.phase === 'leaving' || asleepTime(hour) || c.state === 'asleep' || fedOf(c) <= 0 || c.sick) return null; // (too hungry or too sick to work)
    const cell = st.floors[0].cells[c.job], j = cell && JOBS[cell.kind]; if (!j || hour < j.from || hour >= j.to) return null;
    const r = m.roomAt.get(c.job), w = st.w, x = c.job % w, y = Math.floor(c.job / w);
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const k = (y + dy) * w + x + dx; if (m.roomAt.get(k) === r && Wd.standable(st, k)) return k; }
    return null;
  }

  // a floor tile in the Town Hall for somebody without any bed, one tile each; null = none
  function hallSpot(st, rooms, m, c) {
    const used = new Set([...people(st), ...(st.guests || [])].filter((o) => o !== c && o.spot != null).map((o) => o.spot));
    for (const r of rooms) if (r.items.townhall) for (const [x, y] of r.cells) { const k = y * st.w + x; if (Wd.standable(st, k) && !used.has(k) && mayEnter(st, rooms, m, c, k)) return k; }
    return null;
  }

  // a free tile next to a bed (in the same room if possible)
  function besideBed(st, rooms, m, bed) {
    const w = st.w, x = bed % w, y = Math.floor(bed / w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1], [0, -2]]) {
      const nx = x + dx, ny = y + dy, k = ny * w + nx;
      if (nx >= 0 && ny >= 0 && nx < w && ny < st.h && m.roomAt.get(k) === m.roomAt.get(bed) && Wd.standable(st, k)) return k;
    }
    return bed;
  }

  function nearestFree(st, rooms, m, c, from) { // someone built onto the tile a resident stands on: step to the nearest free tile
    const k = S.nearestTile(st.w, st.h, from, (i) => passable(st, rooms, m, c, i, null) && Wd.standable(st, i));
    return k < 0 ? from : k;
  }

  const sleeping = (c) => c.state === 'asleep' || c.state === 'camping';
  function stepOne(st, rooms, m, c, dt, hour) {
    const w = st.w, here = Math.round(c.y) * w + Math.round(c.x);
    const night = asleepTime(hour) && c.phase !== 'leaving', mine = bedOf(c);
    if (night && mine != null) {
      c.spot = null;
      if (c.state === 'asleep' && here === mine) return;
      if (c.state === 'camping') { c.state = 'up'; }
      if (c.goal !== mine) { c.goal = mine; c.path = []; }
    } else if (night) { // no bed anywhere: on the floor of the Town Hall, else on the spot
      if (c.state === 'camping') return;
      if (c.spot == null) { const s = hallSpot(st, rooms, m, c); if (s != null) { c.spot = s; c.goal = s; c.path = []; } }
      if (c.spot == null || here === c.spot) { c.state = 'camping'; c.goal = null; c.path = []; c.x = Math.round(c.x); c.y = Math.round(c.y); return; }
    } else if (sleeping(c)) { // morning (or the bed is gone): get up
      const k = c.state === 'camping' ? here : mine != null ? besideBed(st, rooms, m, mine) : nearestFree(st, rooms, m, c, here);
      c.x = k % w; c.y = Math.floor(k / w); c.state = 'up'; c.goal = null; c.spot = null; c.path = []; c.wait = 0.5;
      return;
    } else if (c.phase !== 'leaving' && c.goal != null && (c.goal === mine || c.goal === c.spot)) { c.goal = null; c.spot = null; c.path = []; }

    // never stay inside something: built where one stands, or a bridge torn down under one's feet (a bed one is just leaving is fine)
    const own = mine != null && (here === mine || here === mine - w);
    if (Wd.blocked(st, here, own ? mine : c.goal)) { const k = nearestFree(st, rooms, m, c, here); c.x = k % w; c.y = Math.floor(k / w); c.path = []; return; }

    if (!c.path.length) {
      if (c.goal != null) {
        const p = pathTo(reach(st, rooms, m, c, here, c.goal), c.goal);
        if (here === c.goal) { arrive(c); return; }
        if (!p) { if (c.phase === 'leaving') { c.gone = true; return; } const toBed = c.goal === bedOf(c); c.state = toBed ? 'cannot reach the bed' : 'up'; if (!toBed) { c.goal = null; c.spot = null; } c.wait = 2; c.x = Math.round(c.x); c.y = Math.round(c.y); return; }
        if (c.x !== Math.round(c.x) || c.y !== Math.round(c.y)) p.unshift(here);
        c.path = p; c.state = 'walking';
      } else {
        if (c.state === 'eating' && c.wait > 0) { c.wait -= dt; return; }
        const meal = mealSpot(st, rooms, m, c, hour);
        if (meal != null) { if (here === meal) { eatMeal(st, rooms, c); return; } c.goal = meal; return; }
        const sp = shiftSpot(st, rooms, m, c, hour);
        if (sp != null) { if (here === sp) { c.state = 'working'; c.x = Math.round(c.x); c.y = Math.round(c.y); return; } c.goal = sp; return; }
        if (c.state === 'working' || c.state === 'eating') { c.state = 'up'; c.wait = 0.5; }
        c.wait -= dt;
        if (c.wait > 0) return;
        const home = anchor(st, rooms, c), far = (k) => home == null ? 0 : Math.max(Math.abs(k % w - home % w), Math.abs(Math.floor(k / w) - Math.floor(home / w)));
        if (far(here) > STROLL + 2) { c.goal = besideBed(st, rooms, m, home); return; } // too far from home: back first
        const spots = [...reach(st, rooms, m, c, here, null, STROLL).keys()].filter((k) => k !== here && Wd.standable(st, k) && far(k) <= STROLL);
        if (!spots.length) { c.wait = 2; return; }
        c.goal = spots[Math.floor(random(st) * spots.length)];
        return;
      }
    }
    // walk along the path, tile by tile
    let left = SPEED * dt; const indoor = (k) => m.roomAt.has(k);
    while (left > 0 && c.path.length) {
      const next = c.path[0];
      if (!passable(st, rooms, m, c, next, c.goal)) { c.path = []; c.x = Math.round(c.x); c.y = Math.round(c.y); return; } // the way changed: look again
      const tx = next % w, ty = Math.floor(next / w), d = Math.abs(tx - c.x) + Math.abs(ty - c.y);
      const fast = Gr.speed(st, next, indoor), need = d / fast; // (a path is faster, sand and a layer of snow or leaves slower)
      if (need <= left) { Gr.clear(st, next, indoor); c.x = tx; c.y = ty; left -= need; c.path.shift(); } // (walking over snow or leaves clears them)
      else { const run = left * fast; c.x += Math.sign(tx - c.x) * Math.min(run, Math.abs(tx - c.x)); c.y += Math.sign(ty - c.y) * Math.min(run, Math.abs(ty - c.y)); left = 0; }
    }
    if (!c.path.length && c.goal != null) arrive(c);
  }
  function arrive(c) {
    if (c.phase === 'leaving') { c.gone = true; return; }
    if (c.goal === bedOf(c)) c.state = 'asleep';
    else if (c.goal === c.spot) { c.state = 'camping'; c.goal = null; }
    else { c.state = 'up'; c.goal = null; c.wait = 1.5 + (c.id % 3); }
  }

  // THE BUILDER'S NIGHT. By day builder.js moves him; from bedtime on he is "resting": he leaves his work, walks to his bed like
  // everybody (the same rules for the way), sleeps, and gets up in the morning. While resting, builder.js must not be run for him.
  function builderNight(st, rooms, m, dt, hour) {
    const b = st.builder;
    if (asleepTime(hour)) {
      if (!b.resting) Object.assign(b, { resting: true, f: 0, path: [], goal: null, spot: null, aim: null, state: 'up', wait: 0, timer: 0, id: 0 }), st.work = null, st.stuck = 0;
      stepOne(st, rooms, m, b, dt, hour);
      if (b.state === 'cannot reach the bed') { b.state = 'camping'; b.goal = null; b.path = []; } // (no way there: he lies down where he is)
    } else if (b.resting) {
      if (sleeping(b)) stepOne(st, rooms, m, b, dt, hour); // gets up beside the bed
      Object.assign(b, { resting: false, path: [], goal: null, spot: null, aim: null, state: 'up' });
    }
  }

  // one frame: dt seconds of walking at the given time of day, for the residents and the guests
  function update(st, rooms, dt, hour) {
    st.citizens = st.citizens || []; st.guests = st.guests || [];
    const builder = !!(st.builder && st.builder.sleeps);
    if (!builder && !st.citizens.length && !st.guests.length) return;
    const free = assign(st, rooms); assignJobs(st, rooms); assignFriends(st, rooms, free, hour); assignInns(st, rooms);
    const m = map(st, rooms);
    if (builder) builderNight(st, rooms, m, dt, hour);
    for (const c of [...st.citizens, ...st.guests]) stepOne(st, rooms, m, c, dt, hour);
    st.guests = st.guests.filter((g) => !g.gone);
  }

  const api = { eatMeal, chestKind, K, MEAL_PRICE, HUNGRY_AT, fedOf, JOBS, WAGE, assignJobs, FRIEND_MIN, FAR_HOME, assignFriends, HOUSE_MAX, houseInfo, SLEEP_FROM, SLEEP_TO, NAMES, people, asleepTime, sleeping: (c) => c.state === 'asleep' || c.state === 'camping', beds, bedKinds, assign, assignInns, bedOf, besideBed, random, update, mayEnter, map, reach, passable };
  if (typeof module !== 'undefined') module.exports = api; else root.Citizens = api;
})(typeof window !== 'undefined' ? window : globalThis);
