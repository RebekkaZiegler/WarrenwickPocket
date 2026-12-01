const assert = require('assert');
const C = require('../js/citizens.js'), P = require('../js/population.js'), R = require('../js/rooms.js'), B = require('../js/builder.js');

const W = 20, H = 14, at = (x, y) => y * W + x;
const bed = { t: 'item', kind: 'bed' }, door = { t: 'door' }, home = { t: 'item', kind: 'house' }, desk = { t: 'item', kind: 'townhall' }, bar = { t: 'item', kind: 'tavernbar' };
function build(st, x, y, cell) { const f = st.floors[0]; f.cells[at(x, y)] = cell ? Object.assign({}, cell) : null; f.plan[at(x, y)] = cell ? Object.assign({}, cell) : null; }
function box(st, x0, y0, x1, y1) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (x === x0 || x === x1 || y === y0 || y === y1) build(st, x, y, { t: 'wall' }); }
function fresh() { const st = B.newState(W, H, 1); P.init(st); st.time = 12; return st; }
const roomsOf = (st) => R.findRooms(st.floors[0]);
function bedroom(st, x0, y0, beds) { box(st, x0, y0, x0 + 5, y0 + 4); build(st, x0 + 2, y0 + 4, door); for (let k = 0; k < beds; k++) build(st, x0 + 1 + k, y0 + 2, bed); build(st, x0 + 4, y0 + 3, home); }
function townHall(st) { box(st, 0, 8, 6, 13 - 1); build(st, 3, 8, door); build(st, 2, 10, desk); }
// a tavern: bar room (public) with a door outside, and a guest room with beds that is set to public with the Zone tool
function tavern(st, nbeds) {
  box(st, 7, 1, 11, 7); box(st, 11, 1, 18, 7); build(st, 9, 7, door); build(st, 11, 4, door); build(st, 9, 3, bar);
  for (let k = 0; k < nbeds; k++) build(st, 12 + k * 2 > 17 ? 12 : 12 + k * 2, 3, bed);
  st.floors[0].zones = {}; for (const r of roomsOf(st)) if (r.cells.some(([x]) => x === 13)) for (const [x, y] of r.cells) st.floors[0].zones[at(x, y)] = 'public';
}
// like the game: the clock runs, 8 seconds per hour
function live(st, hours, said) {
  for (let n = 0; n < Math.round(hours * 8 / 0.1); n++) {
    const passed = 0.1 / 8, hour = (st.time + passed) % 24;
    const s = P.update(st, roomsOf(st), 0.1, hour, passed); if (said) said.push(...s);
  }
}

// ================ nobody comes by themselves (the old placeholder rule is gone)
{
  const st = fresh(); bedroom(st, 1, 1, 3);
  live(st, 72);
  assert.strictEqual(st.citizens.length, 0, 'free beds alone bring nobody');
}
// ================ TOWN HALL: 3 settlers come with it; inviting costs, takes a day, gets dearer
{
  const st = fresh(); bedroom(st, 1, 1, 4); townHall(st);
  assert.strictEqual(st.colony.money, 1000);
  live(st, 0.1);
  assert.strictEqual(st.citizens.length, 3, 'three settlers with the Town Hall');
  assert.strictEqual(st.citizens.filter((c) => c.bed != null).length, 3, 'they take the free beds');
  live(st, 30);
  assert.strictEqual(st.citizens.length, 3, 'only once');
  assert.strictEqual(P.price(st), 200);
  assert.strictEqual(P.invite(st, roomsOf(st)), '');
  assert.ok(st.colony.money + (st.colony.wages || 0) === 800 && P.price(st) === 300 && P.onTheWay(st) === 2, 'paid, the next one is 1.5 times dearer');
  assert.ok(/no free bed/.test(P.invite(st, roomsOf(st))), 'one free bed, two already on the way');
  live(st, 23);
  assert.strictEqual(st.citizens.length, 3, 'not before 24 hours');
  live(st, 2);
  assert.strictEqual(st.citizens.length, 4, 'one arrives, there is one bed');
  assert.strictEqual(P.onTheWay(st), 1, 'the other waits: no roof, no settler');
  build(st, 1 + 4, 2 + 0, null); box(st, 8, 8, 13, 12); build(st, 10, 8, door); build(st, 9, 10, bed); build(st, 12, 11, home);
  live(st, 2);
  assert.ok(st.citizens.length === 5 && P.onTheWay(st) === 0, 'a new bed: they come');
  st.colony.money = 10;
  assert.ok(/not enough money/.test(P.whyNotInvite(st, roomsOf(st))));
}
{
  const st = fresh(); bedroom(st, 1, 1, 2);
  assert.ok(/Town Hall/.test(P.invite(st, roomsOf(st))), 'no Town Hall, no invitation');
}
// ================ homeless people sleep on the floor of the Town Hall
{
  const st = fresh(); townHall(st);
  live(st, 11);   // 23:00
  const m = C.map(st, roomsOf(st));
  const spots = st.citizens.map((c) => at(Math.round(c.x), Math.round(c.y)));
  assert.ok(st.citizens.every((c) => c.state === 'camping'), 'all three sleep without a bed');
  assert.ok(spots.every((k) => m.roomAt.has(k)), 'inside the Town Hall');
  assert.strictEqual(new Set(spots).size, 3, 'one tile each');
}
// ================ TAVERN: inn beds, the homeless first, guests pay 12 and leave in the morning
{
  const st = fresh(); tavern(st, 3);
  const k = C.bedKinds(st, roomsOf(st));
  assert.deepStrictEqual([k.inn.length, k.home.length], [3, 0], 'public beds in the tavern are guest beds');
  st.colony.started = true;
  const poor = P.person(st, { x: 9, y: 10 }); st.citizens.push(poor);
  assert.strictEqual(P.freeRooms(st, roomsOf(st)), 2, 'a homeless citizen needs one of the rooms');
  const g1 = P.newGuest(st, roomsOf(st), false), g2 = P.newGuest(st, roomsOf(st), false), g3 = P.newGuest(st, roomsOf(st), false);
  st.time = 17; live(st, 4.2);   // over 21:00
  assert.ok(poor.inn != null, 'the homeless sleeps in the tavern');
  assert.strictEqual(st.colony.guestNights, 2, 'two guests have a room and pay');
  assert.strictEqual(st.colony.money + (st.colony.wages || 0), 1000 + 24);
  assert.strictEqual(st.guests.filter((g) => g.phase === 'stay').length, 2, 'the third one rides on');
  live(st, 3);
  assert.ok(st.citizens[0].state === 'asleep' && st.guests.filter((g) => g.state === 'asleep').length === 2, 'they all sleep');
  st.time = 24 + 7.9; live(st, 3);
  assert.strictEqual(st.guests.length, 0, 'at 08:00 the guests leave and are gone');
}
{
  const st = fresh(); tavern(st, 3); st.colony.started = true;
  let came = 0, days = 60;
  for (let d = 0; d < days; d++) { st.guests = []; st.colony.guestsDue = []; P.planGuests(st, roomsOf(st)); came += st.colony.guestsDue.length; assert.ok(st.colony.guestsDue.every((t) => (t % 24) >= 16 && (t % 24) <= 19.5)); assert.ok(st.colony.guestsDue.length + st.guests.length <= 3, 'never more than the free rooms'); }
  assert.ok(came > 30 && came < 120, 'guests come on many days (' + came + ' in ' + days + ')');
}
// ================ VISITORS: only without homeless; they stay, get bored, and can be recruited
{
  const st = fresh(); tavern(st, 3); st.colony.started = true;
  let seen = 0;
  for (let d = 0; d < 80; d++) { st.guests = []; st.colony.guestsDue = []; P.planGuests(st, roomsOf(st)); seen += st.guests.filter((g) => g.visitor).length; }
  assert.ok(seen > 10, 'visitors come (' + seen + ' in 80 days)');
  st.citizens.push(P.person(st, {}));
  for (let d = 0; d < 80; d++) { st.guests = []; st.colony.guestsDue = []; P.planGuests(st, roomsOf(st)); assert.strictEqual(st.guests.length, 0, 'no visitor while somebody is homeless'); }
}
{
  const st = fresh(); tavern(st, 2); st.colony.started = true;
  const v = P.newGuest(st, roomsOf(st), true); v.musician = false; v.purse = 100; v.boredom = 20;
  assert.ok(/no free home bed/.test(P.recruit(st, roomsOf(st), v.id)), 'recruiting needs a home bed (an inn bed does not count)');
  const said = []; st.time = 12; live(st, 96, said);
  assert.ok(!st.guests.includes(v) && said.some((t) => t.includes(v.name + ' leaves: bored')), 'nobody to talk to: bored, leaves');
  const w = P.newGuest(st, roomsOf(st), true); w.musician = false; w.purse = 20; w.boredom = 0;
  const said2 = []; st.time = 12; live(st, 48, said2);
  assert.ok(said2.some((t) => t.includes(w.name + ' leaves: the money ran out')), 'pays one night, then the purse is empty');
  const u = P.newGuest(st, roomsOf(st), true);
  box(st, 1, 8, 6, 12); build(st, 3, 8, door); build(st, 2, 10, bed); build(st, 5, 11, home);
  assert.strictEqual(P.recruit(st, roomsOf(st), u.id), '');
  assert.ok(st.citizens.includes(u) && !u.guest && u.bed === at(2, 10) && !st.guests.includes(u), 'recruited: a citizen with a home');
}
// ================ FAMILIES
{
  const st = fresh(); bedroom(st, 1, 1, 2); bedroom(st, 8, 1, 3); st.colony.started = true;
  const [a, b] = [P.person(st, { x: 2, y: 3 }), P.person(st, { x: 9, y: 3 })]; st.citizens.push(a, b);
  a.bed = at(2, 3); b.bed = at(9, 3);
  // friendship grows by being near each other
  a.x = 5; a.y = 10; b.x = 6; b.y = 10; a.state = b.state = 'up';
  P.friendships(st, roomsOf(st)); assert.deepStrictEqual([a.rel[b.id], b.rel[a.id]], [1, 1]);
  a.state = 'asleep'; P.friendships(st, roomsOf(st)); assert.strictEqual(a.rel[b.id], 1, 'not while asleep');
  a.state = 'up';
  // no couple below 75, then a couple that moves together
  a.rel[b.id] = b.rel[a.id] = 74; for (let k = 0; k < 40; k++) P.pairUp(st, roomsOf(st), () => {});
  assert.strictEqual(a.partner, null, 'not below 75');
  a.rel[b.id] = b.rel[a.id] = 75; for (let k = 0; k < 40; k++) P.pairUp(st, roomsOf(st), () => {});
  assert.ok(a.partner === b.id && b.partner === a.id, 'a couple');
  const m = C.map(st, roomsOf(st)), home = (c) => m.building[m.roomAt.get(c.bed)];
  assert.strictEqual(home(a), home(b), 'they live in one house now');
  // births: only with a free bed in their house; at most two children
  const before = st.citizens.length; for (let k = 0; k < 400 && st.citizens.length === before; k++) P.births(st, roomsOf(st), () => {});
  const kids = () => st.citizens.filter((c) => c.child);
  const inHouse = C.beds(st, roomsOf(st)).filter((i) => C.map(st, roomsOf(st)).building[C.map(st, roomsOf(st)).roomAt.get(i)] === home(a)).length;
  if (inHouse === 2) { // they moved into the two-bed house: no bed for a child, add two beds
    assert.strictEqual(kids().length, 0, 'no free bed, no child'); const bx = home(a) === home({ bed: a.bed }) ? Math.floor(a.bed % W) : 0; build(st, bx < 7 ? 3 : 10, 3, bed); build(st, bx < 7 ? 4 : 11, 3, bed);
    for (let k = 0; k < 400 && !kids().length; k++) P.births(st, roomsOf(st), () => {});
  }
  assert.ok(kids().length >= 1, 'a child');
  const kid = kids()[0];
  assert.ok(kid.parents.includes(a.id) && kid.parents.includes(b.id) && kid.bed != null && kid.rel[a.id] === 50, 'child of both, with a bed, friends from the start');
  assert.ok([a.look, b.look].includes(kid.look), 'a born child looks like a parent');
  for (let k = 0; k < 600; k++) P.births(st, roomsOf(st), () => {});
  assert.ok(kids().length <= 2, 'at most two children');
  // relatives never pair up
  assert.ok(P.related(st, a, kid) && !P.related(st, a, b));
  // growing up after 120 days; five days later a home of their own
  st.time = kid.born + P.CHILD_HOURS - 1; P.growUp(st, () => {}); assert.ok(kid.child);
  st.time += 2; P.growUp(st, () => {}); assert.ok(!kid.child && kid.grownAt === st.time);
  box(st, 14, 8, 19, 12); build(st, 16, 8, door); build(st, 15, 10, bed); build(st, 18, 11, home);
  P.moveOut(st, roomsOf(st), () => {}); assert.notStrictEqual(kid.bed, at(15, 10), 'the first five days at home');
  st.time += 121; P.moveOut(st, roomsOf(st), () => {}); assert.strictEqual(kid.bed, at(3, 3), 'then into an own home: the closest free one (the empty house), not the far one');
}
{
  const st = fresh(); bedroom(st, 1, 1, 2); st.colony.started = true;
  const solo = P.person(st, { x: 2, y: 3 }); st.citizens.push(solo);
  let nights = 0; while (st.citizens.length === 1 && nights < 1000) { P.births(st, roomsOf(st), () => {}); nights++; }
  assert.ok(st.citizens.length === 2 && st.citizens[1].child && st.citizens[1].parents.join() === String(solo.id), 'a single adult may adopt');
}
console.log('RESULT: PASS (town hall, tavern guests, visitors, recruiting, families)');

// ================ newcomers never appear in a corner of the map from which they cannot get to the house they come to
{
  for (let seed = 1; seed <= 40; seed++) {
    const st = fresh(); st.seed = seed;
    for (let x = 0; x < W; x++) { build(st, x, 4, { t: 'wall' }); } // a wall right across the map cuts off the northern part
    townHall(st); for (let k = 1; k <= 4; k++) build(st, k, 11, null);
    P.update(st, roomsOf(st), 0, 12, 0);
    assert.strictEqual(st.citizens.length, 3);
    assert.ok(st.citizens.every((c) => c.y > 4), 'seed ' + seed + ': a settler appeared behind the wall');
  }
}
console.log('RESULT: PASS (newcomers appear where there is a way)');
