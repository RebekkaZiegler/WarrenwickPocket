// WARRENWICK POCKET - proof of concept: draw a one-storey house with your finger, the builder builds it (walls visibly rise, furniture is simply placed),
// closed spaces are rooms named by their furniture, windows and lamps matter at night. Stardew-like view: everything seen from the front / slightly above.
// All pictures come from Art (js/art.js): default = drawn with shapes, exchangeable by a theme (?theme=name loads themes/name/theme.json).
(function () {
  const W = 12, H = 14;
  const SAVE = 'warrenwick-pocket-v3';
  // the build menu: HOUSE (walls, windows, doors) and FURNITURE with its groups; Delete, Demolish and Zone are always there
  const HOUSE = [['wall', 'Wall'], ['window', 'Window'], ['door', 'Door']];
  const FURNITURE_MENU = [
    ['Work', [['townhall', 'Town Hall'], ['tavernbar', 'Tavern bar']]],
    ['Bed & Bath', [['bed', 'Bed'], ['nightstand', 'Nightstand'], ['wardrobe', 'Wardrobe'], ['tub', 'Bathtub']]],
    ['Seating', [['table', 'Table'], ['chair', 'Chair'], ['stool', 'Stool'], ['bench', 'Bench'], ['armchair', 'Armchair']]],
    ['Kitchen', [['stove', 'Stove'], ['counter', 'Counter'], ['sink', 'Sink'], ['barrel', 'Barrel']]],
    ['Storage', [['bookshelf', 'Books'], ['chest', 'Chest']]],
    ['Light', [['lamp', 'Lamp'], ['candle', 'Candle'], ['fireplace', 'Fireplace']]],
    ['Decor', [['plant', 'Plant'], ['rug', 'Rug'], ['vase', 'Flowers'], ['clock', 'Clock']]],
  ];
  const TOOLS = [
    ...HOUSE.map(([id, label]) => ({ id, label, cell: { t: id }, menu: 'house' })),
    ...FURNITURE_MENU.flatMap(([group, list]) => list.map(([id, label]) => ({ id, label, cell: { t: 'item', kind: id }, menu: group }))),
    { id: 'erase', label: 'Delete', cell: null },                              // removes what is only drawn
    { id: 'demolish', label: 'Demolish', cell: null, demolish: true },         // the builder tears down what stands
    { id: 'move', label: 'Move', cell: null, move: true },                      // drag a piece of furniture to another place
    { id: 'zone', label: 'Zone', cell: null, zone: true },                     // tap a room: public (guests may enter) <-> private (residents only)
  ];
  const TIMES = ['day', 'dusk', 'night'];
  const WALL_H = 14 / 16; // wall height in tiles (the art: 14 pixels above the tile)

  let st = load() || Builder.newState(W, H, 1);
  const PRESET = { day: 12, dusk: 18.8, night: 23 };
  let tool = TOOLS[0], rooms = [], hour = st.hour != null ? st.hour : 12, playing = true; // hour: time of day 0..24; the clock runs unless paused
  const HOUR_SECONDS = 8;                                     // one game hour (a day lasts a bit over 3 minutes)
  let residentsText = '', saveIn = 5;
  const pops = {};                  // cell index -> time the furniture was placed (a little pop)
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let cs = 20, ox = 0, oy = 0, cw = 0, ch = 0, clock = 0;

  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (s && s.w === W && s.h === H && s.floors.length === 1) { s.events = []; s.work = null; for (const f of s.floors) f.after = f.after || {}; for (const f of s.floors) if (!f.ordered) f.ordered = f.plan.map((p, i) => JSON.stringify(p) !== JSON.stringify(f.cells[i])); s.builder.inv = s.builder.inv || {}; return s; } } catch (e) { /* no save */ }
    return null;
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) { /* full */ } }

  function layout() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    cw = r.width; ch = r.height;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = Math.max(1, Math.floor(Math.min(cw / W, ch / (H + WALL_H)) / 16)); // whole pixels only: the pixel art stays sharp
    cs = 16 * k;
    ox = Math.floor((cw - cs * W) / 2);
    oy = Math.floor((ch - cs * (H + WALL_H)) / 2 + cs * WALL_H);
  }

  const fl = () => st.floors[0];
  const cellAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : fl().cells[y * W + x];
  const isWallish = (c) => c && (c.t === 'wall' || c.t === 'window' || c.t === 'door');

  // ------------------------------------------------------------------ the picture
  function roomCellSet() { const s = new Set(); for (const r of rooms) for (const [x, y] of r.cells) s.add(y * W + x); return s; }
  function roomOf(x, y) { for (const r of rooms) for (const [cx, cy] of r.cells) if (cx === x && cy === y) return r; return null; }

  // a wall of a vertical run (something solid north or south, nothing east or west) is seen edge-on: a narrow strip
  const solidAt = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = y * W + x; return isWallish(fl().cells[i]) || isWallish(fl().plan[i]); };
  // (a wall piece with nothing solid south of it is the end of a run: its end face is seen from the front, like any front wall, e.g. at a passage)
  function isSide(x, y) { return !solidAt(x - 1, y) && !solidAt(x + 1, y) && solidAt(x, y + 1); }
  // a chair turns to the table next to it, or away from the wall it stands at
  function faceOf(x, y) {
    const t = (xx, yy) => { const c = cellAt(xx, yy); return c && c.t === 'item' && c.kind === 'table'; };
    if (t(x + 1, y)) return 'e'; if (t(x - 1, y)) return 'w'; if (t(x, y - 1)) return 'n'; if (t(x, y + 1)) return '';
    if (solidAt(x - 1, y)) return 'e'; if (solidAt(x + 1, y)) return 'w';
    return '';
  }
  // how dark a side wall is: nothing at the top of its run (the colour of the back wall), up to MAXSHADE percent at the bottom
  const MAXSHADE = 32;
  function shadeOf(x, y) {
    let a = y, b = y; while (solidAt(x, a - 1)) a--; while (solidAt(x, b + 1)) b++;
    const top = a * 16 - 14, bottom = b * 16, A = (wy) => Math.round(MAXSHADE * Math.max(0, Math.min(1, (wy - top) / Math.max(1, bottom - top))));
    return { g0: A(y * 16 - 14), g1: A(y * 16 + 16) };
  }
  // the door or wall south of a tile sticks up into it and would hide a rug (a doormat behind the door): the rug moves up, clear of it (art pixels)
  function rugShift(x, y) {
    if (!solidAt(x, y + 1)) return 0;
    const s = fl().cells[(y + 1) * W + x] || fl().plan[(y + 1) * W + x];
    const over = s.t === 'door' ? 8 : low(x, y + 1) ? 4 : 14; // how many pixels it reaches up
    return Math.min(7, over - 2);                             // (the rug picture itself ends 2 pixels above the tile edge)
  }
  // SEE-THROUGH: while placing furniture, deleting or demolishing, whatever a wall or door hides of the tile behind it (north) is see-through
  const seeThrough = () => !!(tool.demolish || tool.move || tool.id === 'erase' || (tool.cell && tool.cell.t === 'item'));
  const SEE_ALPHA = 0.28;
  function drawBlockAt(c, x, y, o) {
    if (!isWallish(c) || !seeThrough() || y === 0 || solidAt(x, y - 1)) { drawSolid(c, x, y, o); return; }
    const top = oy + y * cs; // the own tile stays solid, the part sticking up into the tile behind is faint
    for (const [from, height, alpha] of [[top - cs, cs, SEE_ALPHA], [top, cs, 1]]) {
      ctx.save(); ctx.beginPath(); ctx.rect(ox + x * cs, from, cs, height); ctx.clip(); ctx.globalAlpha *= alpha; drawSolid(c, x, y, o); ctx.restore();
    }
  }
  function drawSolid(c, x, y, o) {
    const px = ox + x * cs, py = oy + y * cs;
    if (c.t === 'wall' || c.t === 'window' || c.t === 'door') {
      const side = isSide(x, y);
      o = Object.assign({}, o, { side, cap: !solidAt(x, y - 1) }, side ? shadeOf(x, y) : null);
    }
    if (c.t === 'wall') Art.draw(ctx, wallId(x, y), px, py, cs, o);
    else if (c.t === 'window') Art.draw(ctx, low(x, y) ? 'window_low' : 'window', px, py, cs, o);
    else if (c.t === 'door') Art.draw(ctx, 'door', px, py, cs, o);
    else Art.draw(ctx, c.kind, px, py - (c.kind === 'rug' ? rugShift(x, y) * cs / 16 : 0), cs, c.kind === 'chair' ? Object.assign({}, o, { face: faceOf(x, y) }) : o);
  }
  // a wall whose north side is the inside of a room is drawn low, so that one sees into the room (cutaway)
  let inRoom = new Set();
  function low(x, y) { return y > 0 && inRoom.has((y - 1) * W + x); }
  function wallId(x, y) { return low(x, y) ? 'wall_low' : 'wall'; }
  function wallOpts(x, y, o) { return Object.assign({}, o || {}); }

  function render() {
    clock += 0;
    ctx.fillStyle = '#1d2a22'; ctx.fillRect(0, 0, cw, ch);
    inRoom = roomCellSet();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      Art.draw(ctx, inRoom.has(y * W + x) ? 'floor' : 'grass', ox + x * cs, oy + y * cs, cs, { v: (x * 7 + y * 13) % 11 === 0 ? 2 : (x + y * 3) % 2 });
    }
    const w = st.work, b = st.builder;
    const night = darkness(hour) > 0.45;
    const lit = new Set(rooms.filter((r) => r.lit).flatMap((r) => r.cells.map(([x, y]) => y * W + x)));
    // everything in rows from the back to the front (so that the front hides the back)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, c = fl().cells[i];
        const working = w && w.i === i;
        if (c && !(working && w.erase)) {
          const o = { t: clock, lit: night && [[0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => lit.has((y + dy) * W + x + dx)) };
          if (c.t === 'item') {
            const pop = pops[i] != null ? clock - pops[i] : 9;
            const k = pop < 0.25 ? 1 + 0.25 * Math.sin(pop / 0.25 * Math.PI) : 1;       // placed: a little pop
            if (k !== 1) { ctx.save(); ctx.translate(ox + (x + 0.5) * cs, oy + (y + 1) * cs); ctx.scale(k, k); ctx.translate(-(ox + (x + 0.5) * cs), -(oy + (y + 1) * cs)); }
            drawBlockAt(c, x, y, o);
            if (k !== 1) ctx.restore();
          } else drawBlockAt(c, x, y, wallOpts(x, y, o));
        }
        if (working && !w.erase && w.cell.t !== 'item') {
          // the wall rises while the builder works on it, with a little dust
          drawBlockAt(w.cell, x, y, wallOpts(x, y, { p: Math.max(0.05, w.p), t: clock }));
          for (let k = 0; k < 4; k++) { const a = clock * 9 + k * 1.7; const u = cs / 16; ctx.fillStyle = 'rgba(240,230,210,' + (0.85 - k * 0.15) + ')'; ctx.fillRect(Math.round(ox + (x + 0.5) * cs + Math.cos(a) * cs * 0.4), Math.round(oy + (y + 1) * cs - Math.abs(Math.sin(a * 1.3)) * cs * 0.3), Math.round(u * 2), Math.round(u * 2)); }
        }
        // the plan, not yet built (a ghost); furniture ghosts appear on the floor
        const p = fl().plan[i];
        if (p && !(c && c.t === p.t && c.kind === p.kind) && !(working && !w.erase)) {
          ctx.globalAlpha = 0.4; drawBlockAt(p, x, y, wallOpts(x, y, { t: clock })); ctx.globalAlpha = 1;
          if (!fl().ordered[i]) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.strokeRect(ox + x * cs + 1.5, oy + y * cs + 1.5, cs - 3, cs - 3); ctx.setLineDash([]); } // dashed = draft, not ordered yet
        } else if (!p && c) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cs + 2, oy + y * cs - (isWallish(c) ? cs * WALL_H * 0.5 : 0), cs - 4, cs - 2); }
      }
      if (Math.floor(b.y + 0.5) === y || (y === H - 1 && b.y >= H - 0.5)) drawBuilder();
      for (const r of [...(st.citizens || []), ...(st.guests || [])]) if (Math.floor(r.y + 0.5) === y) drawResident(r);
    }
    lighting();
    if (tool.zone) for (const rm of rooms) { // zone tool: private rooms purple, public ones green
      ctx.fillStyle = rm.zone === 'private' ? 'rgba(150,70,200,0.32)' : 'rgba(70,190,110,0.25)';
      for (const [x, y] of rm.cells) ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
    }
    if (carry && fl().plan[carry.from] && carry.y * W + carry.x !== carry.from) { // the carried piece under the finger: green = fits, red = no room
      const piece = fl().plan[carry.from], ok = Builder.canMove(st, 0, carry.from, carry.x, carry.y);
      ctx.globalAlpha = 0.75; drawBlockAt(piece, carry.x, carry.y, { t: clock }); ctx.globalAlpha = 1;
      ctx.strokeStyle = ok ? '#7dff7a' : '#ff5050'; ctx.lineWidth = 2;
      for (const [tx, ty] of Builder.footprint(piece, carry.x, carry.y)) ctx.strokeRect(ox + tx * cs + 1, oy + ty * cs + 1, cs - 2, cs - 2);
    }
    labels();
  }

  function drawBuilder() {
    const b = st.builder, working = !!st.work;
    ctx.fillStyle = 'rgba(30,20,10,0.3)'; ctx.beginPath(); ctx.ellipse(ox + (b.x + 0.5) * cs, oy + (b.y + 0.93) * cs, cs * 0.3, cs * 0.1, 0, 0, 7); ctx.fill(); // shadow: he stands on the ground
    const bob = working ? 0 : Math.abs(Math.sin(clock * 10)) * cs * 0.05 * (Builder.pending(st).length ? 1 : 0);
    const frame = working ? (Math.floor(clock * 5) % 2 ? 2 : 1) : 0;
    Art.draw(ctx, 'builder', Math.round(ox + b.x * cs), Math.round(oy + b.y * cs - bob), cs, { t: clock, frame });
  }

  const CHILD_SCALE = 0.62;
  function drawResident(r) {
    const px = Math.round(ox + r.x * cs), py = Math.round(oy + r.y * cs), size = r.child ? CHILD_SCALE : 1;
    const zzz = () => { const k = (clock * 0.7 + r.id * 0.37) % 1; ctx.font = 'bold ' + Math.round(cs * (0.3 + k * 0.2)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.fillText('z', px + cs * (0.85 + k * 0.25), py - cs * (0.5 + k * 0.6)); };
    if (r.state === 'asleep') { Art.draw(ctx, 'sleeper', px, py, cs, { look: r.look }); zzz(); return; } // in bed, with a "z" rising
    ctx.fillStyle = 'rgba(30,20,10,0.3)'; ctx.beginPath(); ctx.ellipse(px + cs * 0.5, py + cs * 0.93, cs * 0.28 * size, cs * 0.09 * size, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(px + cs * 0.5, py + cs); ctx.scale(size, size); ctx.translate(-(px + cs * 0.5), -(py + cs)); // a child is smaller
    Art.draw(ctx, 'villager', px, py, cs, { look: r.look, frame: r.path.length ? Math.floor(clock * 6 + r.id) % 2 : 0 });
    ctx.restore();
    if (r.state === 'camping') zzz(); // sleeping without a bed
  }
  // who lives here, who visits and what they are doing
  const WORDS = { asleep: 'asleep', camping: 'sleeping without a bed', walking: 'walking', up: 'up', 'cannot reach the bed': 'cannot reach the bed' };
  const doing = (c) => c.name + (c.child ? ' (child)' : '') + ' ' + (c.bed == null && !Citizens.sleeping(c) ? 'has no home' : WORDS[c.state]);
  function residentsLine() {
    const list = st.citizens || [], guests = st.guests || [];
    if (!list.length && !guests.length) return Population.townHall(st, rooms) ? '' : 'To get residents: put a Town Hall desk into a closed room with a door.';
    return (list.length ? 'Residents: ' + list.map(doing).join(', ') + '.' : '') +
      (guests.length ? (list.length ? ' ' : '') + 'Guests: ' + guests.map((g) => g.name + (g.visitor ? ' (visitor)' : '') + ' ' + (g.phase === 'leaving' ? 'leaving' : WORDS[g.state])).join(', ') + '.' : '');
  }

  // ------------------------------------------------------------------ the Town Hall window
  let panelText = '';
  const el = (parent, tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; parent.appendChild(e); return e; };
  const nameOf = (id) => { const c = st.citizens.find((o) => o.id === id); return c ? c.name : '?'; };
  function panelData() {
    Population.init(st);
    const k = Citizens.bedKinds(st, rooms);
    return {
      money: st.colony.money, price: Population.price(st), why: Population.whyNotInvite(st, rooms), way: Population.onTheWay(st),
      free: Population.freeHomeBeds(st, rooms), inn: k.inn.length, innFree: Math.max(0, Population.freeRooms(st, rooms)), income: st.colony.guestIncome, nights: st.colony.guestNights, taverns: Population.taverns(st, rooms).length,
      visitors: st.guests.filter((g) => g.visitor && g.phase === 'stay').map((g) => ({ id: g.id, text: g.name + (g.musician ? ', travelling musician (pays no room)' : ', purse ' + g.purse + (g.boredom > 60 ? ', getting bored' : '')), why: Population.whyNotRecruit(st, rooms, g) })),
      people: st.citizens.map((c) => c.name + ': ' + [c.child ? 'child, grows up in ' + Math.max(1, Math.ceil((Population.CHILD_HOURS - (st.time - c.born)) / 24)) + ' days' : '', c.partner != null ? 'partner of ' + nameOf(c.partner) : '', c.parents.length ? 'child of ' + c.parents.map(nameOf).join(' and ') : '', c.bed == null ? 'no home' : '', Object.entries(c.rel).filter(([id, v]) => v >= 50 && +id !== c.partner && !c.parents.includes(+id) && !c.children.includes(+id) && st.citizens.some((o) => o.id === +id)).map(([id, v]) => 'friend of ' + nameOf(+id) + ' ' + v + '%').join(', ')].filter(Boolean).join('; ')),
    };
  }
  function renderPanel() {
    const box = document.getElementById('panel');
    if (box.hidden) return;
    const d = panelData(), text = JSON.stringify(d);
    if (text === panelText) return;
    panelText = text; box.textContent = '';
    const head = el(box, 'div', null, 'phead'); el(head, 'b', 'Town Hall'); el(head, 'button', 'Close').onclick = () => { box.hidden = true; };
    el(box, 'p', 'Colony money: ' + d.money + '. Free home beds: ' + d.free + '. On their way: ' + d.way + '.');
    const inv = el(box, 'button', 'Invite ' + Population.GROUP + ' settlers (' + d.price + ' money)'); inv.id = 'invite'; inv.disabled = !!d.why;
    inv.onclick = () => { const r = Population.invite(st, rooms); showHint(r || 'Invitation sent: they arrive in a day.'); panelText = ''; renderPanel(); };
    el(box, 'p', d.why ? 'Not now: ' + d.why + '.' : 'They arrive after ' + Population.DELAY_HOURS + ' hours. Every invitation costs more than the one before.', 'why');
    el(box, 'h4', 'Tavern');
    el(box, 'p', d.taverns ? 'Guest beds: ' + d.inn + ' (free tonight: ' + d.innFree + '). Earned from guests: ' + d.income + ' money, ' + d.nights + ' nights.' : 'No tavern yet.');
    el(box, 'p', 'A tavern is a building with a Tavern bar. Beds in a PUBLIC room of it are guest beds (a bedroom is private until you change it with Zone).', 'why');
    el(box, 'h4', 'Visitors');
    if (!d.visitors.length) el(box, 'p', 'None. They come to a tavern with a free guest bed while nobody is without a home.', 'why');
    for (const v of d.visitors) { const row = el(box, 'div', null, 'prow'); el(row, 'span', v.text + (v.why ? ' - ' + v.why : '')); const b = el(row, 'button', 'Recruit', 'recruit'); b.disabled = !!v.why; b.onclick = () => { const r = Population.recruit(st, rooms, v.id); showHint(r || 'Recruited: a new resident.'); panelText = ''; renderPanel(); }; }
    el(box, 'h4', 'Residents (' + d.people.length + ')');
    for (const line of d.people) el(box, 'p', line.endsWith(': ') ? line.slice(0, -2) : line);
  }

  function labels() {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const rm of rooms) {
      let sx = 0, sy = 0; for (const [x, y] of rm.cells) { sx += x; sy += y; }
      const cx = ox + (sx / rm.cells.length + 0.5) * cs, cy = oy + (sy / rm.cells.length + 0.5) * cs - cs * 0.5;
      const text = rm.needsDoor ? 'needs a door!' : rm.kind + (rm.zone === 'private' ? ' (private)' : '');
      ctx.font = 'bold ' + Math.max(10, cs * 0.45) + 'px sans-serif';
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = rm.needsDoor ? 'rgba(176,0,32,0.85)' : 'rgba(30,30,30,0.6)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6, 6) : ctx.rect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(text, cx, cy);
    }
  }

  // ------------------------------------------------------------------ light by the time of day: the sunbeams through the windows wander with the sun
  // (long, orange and slanted in the morning/evening, short and bright at noon); at night it is dark with lamps and fire, no moonlight
  const lerp = (a, b, t) => a + (b - a) * t;
  const LIGHT_RADIUS = { lamp: 4.2, candle: 2.4, fireplace: 3.6, stove: 2.6 }; // in tiles
  function darkness(h) { // 0 = bright day .. 1 = night
    if (h >= 7 && h <= 17) return 0;
    if (h > 17 && h < 20.5) return (h - 17) / 3.5;
    if (h >= 20.5 || h <= 4.5) return 1;
    return 1 - (h - 4.5) / 2.5;
  }
  function sunHeight(h) { return h <= 6 || h >= 18 ? 0 : Math.sin(Math.PI * (h - 6) / 12); } // 0 at sunrise/sunset, 1 at noon
  function sunBeam(h) { // {a: strength, len: in cells, slant: sideways per cell, col}; a = 0 when the sun is down
    const e = sunHeight(h);
    return { a: Math.min(1, e * 2.5) * 0.75, len: lerp(5.2, 2.8, e), slant: (h - 12) / 6 * 0.55, col: [Math.round(lerp(255, 255, e)), Math.round(lerp(176, 244, e)), Math.round(lerp(96, 170, e))] };
  }
  const cellCentre = (x, y) => [ox + (x + 0.5) * cs, oy + (y + 0.5) * cs];
  function beams(fn) {
    // a window in a wall with the inside of a room south of it throws a beam onto the floor
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) {
      const c = cellAt(x, y);
      if (c && c.t === 'window' && !isSide(x, y) && inRoom.has((y + 1) * W + x)) fn(x, y);
    }
  }
  function beamPath(x, y, s) {
    const bx = ox + x * cs, by = oy + (y + 1) * cs, len = cs * s.len, dx = s.slant * len;
    ctx.beginPath(); ctx.moveTo(bx + cs * 0.15, by); ctx.lineTo(bx + cs * 0.85, by); ctx.lineTo(bx + cs * 0.85 + dx, by + len); ctx.lineTo(bx + cs * 0.15 + dx, by + len); ctx.closePath();
  }
  function clipRooms() { ctx.beginPath(); for (const r of rooms) for (const [x, y] of r.cells) ctx.rect(ox + x * cs, oy + y * cs, cs, cs); ctx.clip(); }

  const off = document.createElement('canvas');
  function lighting() {
    const dk = darkness(hour);
    if (dk > 0.01) {
      const dpr = window.devicePixelRatio || 1;
      if (off.width !== canvas.width || off.height !== canvas.height) { off.width = canvas.width; off.height = canvas.height; }
      const o = off.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, cw, ch);
      o.fillStyle = 'rgba(' + Math.round(lerp(80, 8, dk)) + ',' + Math.round(lerp(44, 12, dk)) + ',' + Math.round(lerp(92, 48, dk)) + ',' + (0.66 * Math.min(1, dk * 1.15)).toFixed(3) + ')'; o.fillRect(0, 0, cw, ch);
      o.globalCompositeOperation = 'destination-out';
      const power = Math.min(1, dk * 1.6), lights = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = cellAt(x, y); if (c && c.t === 'item' && (LIGHT_RADIUS[c.kind])) { const [cx, cy] = cellCentre(x, y); lights.push({ x: cx, y: cy - cs * (c.kind === 'lamp' || c.kind === 'candle' ? 0.2 : 0), r: cs * LIGHT_RADIUS[c.kind], kind: c.kind }); } }
      for (const L of lights) { const g = o.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, 'rgba(0,0,0,' + (0.95 * power) + ')'); g.addColorStop(0.5, 'rgba(0,0,0,' + (0.55 * power) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.beginPath(); o.arc(L.x, L.y, L.r, 0, 7); o.fill(); }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore();
      ctx.globalCompositeOperation = 'screen';
      for (const L of lights) { const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 0.8); const col = L.kind === 'stove' || L.kind === 'fireplace' ? '255,140,50' : '255,200,100'; g.addColorStop(0, 'rgba(' + col + ',' + (0.5 * power) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, L.r * 0.8, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    }
    const sb = sunBeam(hour);
    if (sb.a > 0.01) {
      ctx.save(); clipRooms();
      beams((x, y) => { const g = ctx.createLinearGradient(0, oy + (y + 1) * cs, 0, oy + (y + 1 + sb.len) * cs); const c = sb.col.join(','); g.addColorStop(0, 'rgba(' + c + ',' + sb.a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); beamPath(x, y, sb); ctx.fillStyle = g; ctx.fill(); });
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ the panel: what the rooms are worth
  // windows and doors only go into walls that are seen from the front; in a side wall (or an inner wall) the passage is simply an empty tile
  // (older saves may still hold a bed whose head sticks into something: it is taken away)
  function sanitize() {
    const f = fl();
    for (let i = 0; i < f.plan.length; i++) {
      const p = f.plan[i], x = i % W, y = Math.floor(i / W);
      if (p && !f.cells[i] && (p.t === 'window' || p.t === 'door') && isSide(x, y)) f.plan[i] = { t: 'wall' };
      if (p && p.kind === 'bed' && (y === 0 || f.plan[i - W])) { f.plan[i] = null; if (f.cells[i]) f.ordered[i] = true; }
    }
  }
  let hintUntil = 0, hint = '';
  function showHint(text) { hint = text; hintUntil = clock + 4; refresh(); }
  function refresh() {
    sanitize();
    rooms = Rooms.findRooms(fl());
    const lines = rooms.map((rm) => rm.kind + (rm.zone === 'private' ? ' [private: residents only]' : rm.guestOk ? ' [public: guests welcome]' : ' [public, but guests cannot get in]') + (rm.needsDoor ? ' (needs a door)' : '') + ': doors ' + rm.doors + ', windows ' + rm.windows + ', decoration ' + rm.deco + (rm.lit ? ', lit at night' : ', dark at night') + ' = happiness ' + rm.happiness);
    const pend = Builder.pending(st).length, drawn = Builder.drafts(st).length;
    const bb = document.getElementById('build'); bb.textContent = 'Build' + (drawn ? ' (' + drawn + ')' : ''); bb.disabled = !drawn;
    const inv = Object.entries(st.builder.inv || {}).map(([m, n]) => n + ' ' + m).join(', ');
    document.getElementById('inv').textContent = 'Builder carries: ' + (inv || 'nothing');
    document.getElementById('hall').disabled = !Population.townHall(st, rooms);
    residentsText = residentsLine();
    renderPanel();
    document.getElementById('info').textContent = (clock < hintUntil ? hint + ' ' : '') + (residentsText ? residentsText + '\n' : '') + (pend ? 'Builder: ' + pend + ' blocks to go. ' : '') + (lines.length ? lines.join('\n') : (drawn ? 'This is only a draft - press Build.' : 'Draw walls around a space, then press Build: a closed space is a room.'));
    save();
  }

  // ------------------------------------------------------------------ input: draw with finger or mouse
  let drawing = false, carry = null; // carry = the piece of furniture on the finger (Move tool)
  function cellFromEvent(e) { const r = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left - ox) / cs), Math.floor((e.clientY - r.top - oy) / cs)]; }
  function toggleZone(x, y) {
    const rm = roomOf(x, y); if (!rm) return;
    const f = fl(); f.zones = f.zones || {};
    const next = rm.zone === 'private' ? 'public' : 'private';
    for (const [cx, cy] of rm.cells) f.zones[cy * W + cx] = next;
    refresh();
  }
  function paint(e, first) {
    const [x, y] = cellFromEvent(e);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    if (tool.zone) { if (first) toggleZone(x, y); return; }
    if (tool.move) {
      if (first) {
        const from = Builder.movable(st, 0, x, y);
        if (from >= 0) carry = { from, dx: from % W - x, dy: Math.floor(from / W) - y, x: from % W, y: Math.floor(from / W) }; // (a bed may be taken at its head)
        else if (cellAt(x, y) || fl().plan[y * W + x]) showHint('Only furniture can be moved.');
      } else if (carry) { carry.x = x + carry.dx; carry.y = y + carry.dy; }
      return;
    }
    if (tool.demolish) {
      if (!Builder.demolish(st, 0, x, y, first) && first && Builder.drafts(st).some((d) => d.i === Builder.occupant(st, 0, x, y))) showHint('That is only drawn - use Delete.'); else refresh();
      return;
    }
    if (tool.cell && (tool.cell.t === 'window' || tool.cell.t === 'door') && isSide(x, y)) { showHint('No windows or doors in side walls - leave a tile empty for a passage.'); return; }
    if (!Builder.draw(st, 0, x, y, tool.cell)) { if (first) showHint(!tool.cell ? 'That is built or ordered - use Demolish.' : tool.id === 'bed' ? 'No room: a bed needs two free tiles (this one and the one above).' : 'No room: this tile is taken - remove that first.'); return; }
    refresh();
  }
  canvas.addEventListener('pointerdown', (e) => { drawing = true; canvas.setPointerCapture(e.pointerId); paint(e, true); });
  canvas.addEventListener('pointermove', (e) => { if (drawing) paint(e); });
  function drop() { // the carried piece is let go
    const c = carry; carry = null;
    if (!c) return;
    if (!Builder.move(st, 0, c.from, c.x, c.y)) showHint('No room there.'); else refresh();
  }
  canvas.addEventListener('pointerup', (e) => { if (drawing && carry) { paint(e, false); drop(); } carry = null; drawing = false; });
  canvas.addEventListener('pointercancel', () => { drawing = false; carry = null; });

  function setHour(h) {
    hour = ((h % 24) + 24) % 24;
    const sl = document.getElementById('hour'); if (sl) sl.value = hour;
    const hh = document.getElementById('hh'); if (hh) hh.textContent = String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor((hour % 1) * 60)).padStart(2, '0');
    document.querySelectorAll('.timebtn').forEach((x) => x.classList.toggle('on', Math.abs(PRESET[x.dataset.t] - hour) < 0.01));
  }
  let tab = 'house', group = 'Bed & Bath'; // which part of the menu is open
  function showMenu() {
    document.querySelectorAll('.tabbtn').forEach((b) => b.classList.toggle('open', b.dataset.tab === tab));
    document.querySelectorAll('.groupbtn').forEach((b) => b.classList.toggle('open', b.textContent === group));
    document.getElementById('groups').style.visibility = tab === 'house' ? 'hidden' : 'visible'; // (keeps its height: the map does not move)
    document.querySelectorAll('#items .toolbtn').forEach((b) => { b.style.display = b.dataset.menu === (tab === 'house' ? 'house' : group) ? '' : 'none'; });
  }
  function icon(id) { // the picture of the thing on its button
    const c = document.createElement('canvas'); c.width = 34; c.height = 30;
    const pic = Art.sprite(id, { t: 0 }); if (!pic) return c;
    const k = Math.min(2, c.width / pic.width, c.height / pic.height), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(pic, (c.width - pic.width * k) / 2, c.height - pic.height * k, pic.width * k, pic.height * k);
    return c;
  }
  function button(parent, text, cls, onclick) { const b = document.createElement('button'); b.textContent = text; b.className = cls; b.onclick = onclick; parent.appendChild(b); return b; }
  function buildMenu() {
    const tabs = document.getElementById('tabs'), groups = document.getElementById('groups'), items = document.getElementById('items');
    button(tabs, 'House', 'tabbtn', () => { tab = 'house'; showMenu(); }).dataset.tab = 'house';
    button(tabs, 'Furniture', 'tabbtn', () => { tab = 'furniture'; showMenu(); }).dataset.tab = 'furniture';
    const gap = document.createElement('span'); gap.className = 'gap'; tabs.appendChild(gap);
    for (const [name] of FURNITURE_MENU) button(groups, name, 'groupbtn', () => { group = name; showMenu(); });
    TOOLS.forEach((t) => {
      const b = button(t.menu ? items : tabs, t.label, 'toolbtn' + (t === tool ? ' on' : ''), () => { tool = t; document.querySelectorAll('.toolbtn').forEach((x) => x.classList.toggle('on', x === b)); });
      if (t.menu) { b.dataset.menu = t.menu; b.prepend(icon(t.id)); }
    });
    showMenu();
  }
  function setPlaying(v) { playing = v; const pl = document.getElementById('play'); pl.classList.toggle('on', v); pl.innerHTML = v ? '&#10074;&#10074;' : '&#9654;'; }
  function buildUi() {
    buildMenu();
    const tm = document.getElementById('times');
    TIMES.forEach((t) => {
      const b = document.createElement('button');
      b.textContent = t === 'day' ? 'Day' : t === 'dusk' ? 'Dusk' : 'Night'; b.className = 'timebtn'; b.dataset.t = t;
      b.onclick = () => jumpTo(PRESET[t]);
      tm.appendChild(b);
    });
    document.getElementById('build').onclick = () => { Builder.build(st); refresh(); };
    const sl = document.getElementById('hour'), pl = document.getElementById('play');
    sl.oninput = () => jumpTo(parseFloat(sl.value));
    document.getElementById('hall').onclick = () => { const p = document.getElementById('panel'); p.hidden = !p.hidden; panelText = ''; renderPanel(); };
    pl.onclick = () => setPlaying(!playing);
    setPlaying(playing);
    setHour(hour);
    const LOOKS = ['', 'kenney_rpg'], LOOK_NAMES = ['Look: own', 'Look: Kenney'];
    let lookI = Math.max(0, LOOKS.indexOf(new URLSearchParams(location.search).get('theme') || ''));
    const lb = document.getElementById('look'); lb.textContent = LOOK_NAMES[lookI];
    lb.onclick = () => { lookI = (lookI + 1) % LOOKS.length; lb.textContent = LOOK_NAMES[lookI]; if (LOOKS[lookI]) Art.loadTheme('themes/' + LOOKS[lookI] + '/theme.json').catch(() => {}); else Art.setTheme(null); };
    document.getElementById('reset').onclick = () => { if (confirm('Start a new house?')) { st = Builder.newState(W, H, 1); Population.init(st); Population.setClock(st, hour); document.getElementById('panel').hidden = true; refresh(); } };
  }

  function liveOn(dt, passed) { // residents, guests and everything that happens by the hour
    const said = Population.update(st, rooms, dt, hour, passed);
    st.hour = hour;
    if (said.length) showHint(said.join(' '));
    else if (residentsLine() !== residentsText) refresh();
    else renderPanel();
  }
  function jumpTo(h) { setHour(h); Population.setClock(st, hour); st.hour = hour; } // set by hand: no hours pass
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    const before = hour;
    if (playing) setHour(hour + dt / HOUR_SECONDS);
    liveOn(dt, playing ? dt / HOUR_SECONDS : 0); // (moving the slider does not count as time passing)
    if ((saveIn -= dt) <= 0) { saveIn = 5; save(); }
    const was = Builder.pending(st).length;
    Builder.step(st, dt);
    for (const e of st.events) if (e.cell && e.cell.t === 'item') pops[e.i] = clock;
    st.events.length = 0;
    if (Builder.pending(st).length !== was) refresh();
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
  buildUi(); layout(); refresh();
  const themeName = new URLSearchParams(location.search).get('theme');
  if (themeName) Art.loadTheme('themes/' + themeName + '/theme.json').catch(() => { /* no such theme: default look */ });
  requestAnimationFrame(frame);
  window.__game = { get rooms() { return rooms; }, setPlaying, live(hours) { for (let n = 0; n < Math.round(hours * HOUR_SECONDS / 0.05); n++) { setHour(hour + 0.05 / HOUR_SECONDS); liveOn(0.05, 0.05 / HOUR_SECONDS); } refresh(); render(); }, seeThrough, rugShift, geometry() { return { cs, ox, oy }; }, get st() { return st; }, setMode(m) { jumpTo(PRESET[m]); }, setHour: jumpTo, get hour() { return hour; }, shadeOf, isSide, darkness, sunBeam, setTool(id) { tool = TOOLS.find((t) => t.id === id); }, refresh, get clock() { return clock; }, advance(sec) { const n = Math.ceil(sec / 0.05); for (let i = 0; i < n; i++) { Builder.step(st, 0.05); clock += 0.05; for (const e of st.events) if (e.cell && e.cell.t === 'item') pops[e.i] = clock; st.events.length = 0; } refresh(); render(); } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
