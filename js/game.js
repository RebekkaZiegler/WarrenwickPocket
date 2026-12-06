// WARRENWICK POCKET - proof of concept: draw a one-storey house with your finger, the builder builds it (walls visibly rise, furniture is simply placed),
// closed spaces are rooms named by their furniture, windows and lamps matter at night. Stardew-like view: everything seen from the front / slightly above.
// All pictures come from Art (js/art.js): default = drawn with shapes, exchangeable by a theme (?theme=name loads themes/name/theme.json).
(function () {
  const W = World.W, H = World.H;
  const SAVE = 'warrenwick-pocket-v8'; // (games saved under an earlier key start afresh and the old save is deleted: Rebekka 2026-12-06 - they were test games, and the many new systems (goods, economy, sadness, house levels) do not fit them)
  const OLD_SAVES = ['warrenwick-pocket-v7'];
  // the build menu: HOUSE (walls, windows, doors) and FURNITURE with its groups; Delete, Demolish and Zone are always there
  const HOUSE = [['wall', 'Wall'], ['window', 'Window'], ['door', 'Door'], ['bridge', 'Bridge']];
  const FURNITURE_MENU = [
    ['Blocks', [['house', 'House'], ['farm', 'Farm'], ['kitchen', 'Kitchen'], ['townhall', 'Town Hall'], ['tavernbar', 'Tavern bar']]],
    ['Bed', [['bed', 'Bed'], ['nightstand', 'Nightstand'], ['wardrobe', 'Wardrobe']]],
    ['Bath', [['toilet', 'Toilet'], ['shower', 'Shower'], ['tub', 'Bathtub']]],
    ['Seating', [['table', 'Table'], ['chair', 'Chair'], ['stool', 'Stool'], ['bench', 'Bench'], ['armchair', 'Armchair']]],
    ['Kitchen', [['stove', 'Stove'], ['counter', 'Counter'], ['sink', 'Sink'], ['barrel', 'Barrel']]],
    ['Storage', [['bookshelf', 'Books'], ['chest', 'Chest']]],
    ['Light', [['lamp', 'Lamp'], ['candle', 'Candle'], ['fireplace', 'Fireplace']]],
    ['Decor', [['plant', 'Plant'], ['rug', 'Rug'], ['vase', 'Flowers'], ['clock', 'Clock']]],
    ['Craft', [['sawmill', 'Sawmill'], ['glassblower', 'Glass'], ['smeltery', 'Smeltery'], ['weaver', 'Weaver'], ['dyer', 'Dyer'], ['laundry', 'Laundry'], ['warehouse', 'Warehouse'], ['shop', 'Shop'], ['florist', 'Florist'], ['baker', 'Baker'], ['shepherd', 'Sheep'], ['cowboy', 'Cows'], ['chickenherder', 'Chickens'], ['swineherder', 'Pigs'], ['planter', 'Planter'], ['beekeeper', 'Bees'], ['fisherman', 'Fisher'], ['hospital', 'Hospital'], ['alchemist', 'Alchemist'], ['lumberjack', 'Logger'], ['miner', 'Miner'], ['blacksmith', 'Smith']]],
  ];
  // what every block needs (shown under the build menu while the Blocks group is open)
  const BLOCK_RULES = [
    ['House', 'makes the rooms joined by doors a home. Needs a closed room with a door. One per house. Residents = beds in the house, at most ' + Citizens.HOUSE_MAX + '. Chests in the house add storage.'],
    ['Farm', 'stands in the open, not in a room. A farmer works there 7-17 and grows grain into the nearest chest (within 30 tiles).'],
    ['Kitchen', 'needs a closed room with a door and a stove in the same room. A cook works there 9-19: grain from a chest becomes meals in a chest.'],
    ['Town Hall', 'needs a closed room with a door. 3 settlers come with it, more can be invited here. Whoever has no bed sleeps on its floor.'],
    ['Tavern bar', 'needs a closed room with a door. Beds in a public room of the same building are guest beds.'],
  ];
  // the crafting blocks: select a built one to craft at it (from your bag)
  const CRAFT_RULES = [
    ['Sawmill', 'built of 4 logs. Select it: 1 log makes 4 planks.'],
    ['Glass', 'the glassblower: 1 sand makes 1 glass.'],
    ['Smeltery', '1 iron ore makes 1 iron, 1 gold ore makes 1 gold. Glass and the smeltery burn coal: 1 coal heats 8 items.'],
    ['Food', 'as in Warrenwick: grain keeps 60 days, meals 15, cured food 540; a damp chest (water close by) loses food twice as fast. Checked once a day at 06:00. The cook salts what lies above 12 fresh meals: 1 meal + 1 salt (from the miner) = 1 cured. Salt is for curing, not for every dish. Without salt the cook smokes with coal (1 meal + 1 coal = 1 smoked meal), and grinds grain above 24 into flour (keeps 540 days; cooked when the grain is gone). Together at most 6 items per hour. Work blocks (sawmill, glassblower, smeltery, blacksmith, weaver) take ORDERS as in RimWorld: select the block, choose product and amount, add an order (times, until that many are in stock, or forever); orders are done from the top, a paused one or one without ingredients is skipped. As in RimWorld, a chest shows small icons with numbers of its three biggest piles, and a work block with somebody working shows a progress bar (the hour) and the icon of what it makes.'],
    ['Weaver', '3 flax make 1 cloth.'],
    ['Paths', 'House > Dirt / Plank / Stone / Paved path: drag over open land (dirt is free, planks 1 planks, stone 1 stone, paved 2 stone). The higher the level the faster one walks (x1.3, 1.4, 1.5, 1.6); residents prefer paths unless the way round is much longer. Delete removes a path.'],
    ['Snow and leaves', 'Snow settles after a day or two of snowfall; fallen leaves lie under broadleaf trees in autumn. Both slow walking (snow to 75 %, leaves to 90 %), never lie inside rooms, and are cleared by whoever walks over them. Sweep (House menu) or the Clear button on a selected tile clears them at once. Snow comes back when it snows again.'],
    ['Smith', 'the blacksmith: wooden axe or pickaxe 5 planks, stone one 3 stone + 2 planks, iron / gold one 3 iron / gold + 2 planks, diamond one 3 diamonds + 2 planks. The lumberjack needs an axe in a store, the miner a pickaxe: every pickaxe brings only what the one below it can: wooden = stone, coal, salt; stone also iron ore; iron also gold ore; gold also diamonds. Tools wear out with every use; the better the tool the longer it lasts and the faster it works (+15 % a step, as in Warrenwick; a wooden axe breaks after 50 trees, a wooden pickaxe after 70 hours of work, better ones after 2, 4, 6, 10 times as much). The toolsmith keeps 2 of each in stock.'],
    ['Workers', 'a crafting block in a closed room with a door gets a worker (7-17) who crafts from the workplace store beside it into a store; the lumberjack (in the open) fells the nearest tree within 30 tiles, the logs go into a store and a sapling grows into a tree again in a day; the miner brings per work day (numbers of Warrenwick) 24 stone, 4 coal and 3 salt with a wooden pickaxe, 3 iron ore with a stone one, 1 gold ore with an iron one, half a diamond with a gold one (a little more with better ones; snow, tundra and desert are rich in gold and diamonds). All need a store (a chest outside any home) within 30 tiles. The builder fetches what he lacks from the stores by himself.'],
    ['Where from', 'select a tree (logs), mountain (stone), mountain peak (ore), sand, soil (clay) or grass (flax) and press the button. What the builder lacks shows as a number at the left: select it and press Add.'],
  ];
  const GROUP_INFO = { Blocks: BLOCK_RULES, Craft: CRAFT_RULES };
  const TOOLS = [
    ...HOUSE.map(([id, label]) => ({ id, label, cell: { t: id }, menu: 'house' })),
    ...FURNITURE_MENU.flatMap(([group, list]) => list.map(([id, label]) => ({ id, label, cell: { t: 'item', kind: id }, menu: group }))),
    ...['Dirt path', 'Plank path', 'Stone path', 'Paved path'].map((label, level) => ({ id: 'path' + level, label, cell: null, path: level, menu: 'house' })), // PATHS: placed at once from the bag (dirt is free), faster the higher the level
    { id: 'sweep', label: 'Sweep', cell: null, sweep: true, menu: 'house' },       // drag over snow or fallen leaves to clear them
    { id: 'erase', label: 'Delete', cell: null },                              // removes what is only drawn
    { id: 'demolish', label: 'Demolish', cell: null, demolish: true },         // the builder tears down what stands
    { id: 'move', label: 'Move', cell: null, move: true },                      // drag a piece of furniture to another place
    { id: 'zone', label: 'Zone', cell: null, zone: true },                     // tap a room: public (guests may enter) <-> private (residents only)
    { id: 'select', label: 'Select', cell: null, look: true, nav: true },      // THE NORMAL MODE: click = select and see what it is; drag = move the map
  ];
  const TIMES = ['day', 'dusk', 'night'];
  const WALL_H = 14 / 16; // wall height in tiles (the art: 14 pixels above the tile)

  let st = load() || freshGame();
  st.builder.sleeps = true;
  const PRESET = { day: 12, dusk: 18.8, night: 23 };
  const SELECT = TOOLS.find((t) => t.id === 'select');
  let picked = null; // what is selected: {person: id} | {builder: true} | {tile: index}
  let tool = SELECT, rooms = [], hour = st.hour != null ? st.hour : 12, playing = true; // hour: time of day 0..24; the clock runs unless paused
  const HOUR_SECONDS = 8;                                     // one game hour (a day lasts a bit over 3 minutes)
  let residentsText = '', saveIn = 5;
  const pops = {};                  // cell index -> time the furniture was placed (a little pop)
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let cs = 20, ox = 0, oy = 0, cw = 0, ch = 0, clock = 0;

  // the builder builds only with materials (they come from the bag, or are added for free in creative mode, which is on until switched off)
  function setup(s) { s.strict = true; if (s.creative === undefined) s.creative = true; s.mined = s.mined || {}; Goods.me(s); return s; }
  function freshGame() {
    const s = Builder.newState(W, H, 1); World.attach(s);
    s.builder.x = World.START.x - 5; s.builder.y = World.START.y - 6;
    return setup(s);
  }
  function load() {
    try { for (const k of OLD_SAVES) localStorage.removeItem(k); } catch (e) { /* no storage */ }
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (s && s.w === W && s.h === H && s.floors.length === 1) { Builder.unpack(s); s.builder.inv = s.builder.inv || {}; return setup(World.attach(s)); }
    } catch (e) { /* no save */ }
    return null;
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(Builder.pack(st))); } catch (e) { /* full */ } }

  // ------------------------------------------------------------------ the camera: which part of the big world is seen, and how large
  const ZOOMS = [0.5, 1, 2, 3, 4];
  const cam = { x: World.START.x, y: World.START.y, k: 2 }; // x, y: the tile in the middle of the screen; k: size of a tile in 16s
  let vx0 = 0, vy0 = 0, vx1 = 0, vy1 = 0; // the tiles on the screen
  function place() { // where tile (0,0) lies on the screen
    cs = 16 * cam.k;
    cam.x = Math.max(0, Math.min(W - 1, cam.x)); cam.y = Math.max(0, Math.min(H - 1, cam.y));
    ox = Math.round(cw / 2 - (cam.x + 0.5) * cs); oy = Math.round(ch / 2 - (cam.y + 0.5) * cs);
    vx0 = Math.max(0, Math.floor(-ox / cs)); vy0 = Math.max(0, Math.floor(-oy / cs));
    vx1 = Math.min(W - 1, Math.ceil((cw - ox) / cs)); vy1 = Math.min(H - 1, Math.ceil((ch - oy) / cs));
    if (st.land.needRect) st.land.needRect(vx0 - 2, vy0 - 2, vx1 + 2, vy1 + 5); // (the land is made when it is first looked at)
  }
  const pan = (dx, dy) => { cam.x -= dx / cs; cam.y -= dy / cs; place(); };
  function zoom(step, px, py) { // zoom in or out, the point (px, py) of the screen stays where it is
    const k = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, ZOOMS.indexOf(cam.k) + step))];
    if (k === cam.k) return;
    if (px == null) { px = cw / 2; py = ch / 2; }
    const tx = (px - ox) / cs, ty = (py - oy) / cs;
    cam.k = k; cs = 16 * k;
    cam.x = tx - 0.5 - (px - cw / 2) / cs; cam.y = ty - 0.5 - (py - ch / 2) / cs; place();
  }
  function lookAt(x, y) { cam.x = x; cam.y = y; place(); }

  function layout() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    cw = r.width; ch = r.height;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    place(); // (whole pixels only: the pixel art stays sharp)
  }

  const fl = () => st.floors[0];
  const cellAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : fl().cells[y * W + x];
  const isWallish = (c) => c && (c.t === 'wall' || c.t === 'window' || c.t === 'door');

  // ------------------------------------------------------------------ the picture
  let roomAt = new Map(), litTiles = new Set(); // tile -> its room; the tiles of rooms with a light
  function indexRooms() {
    roomAt = new Map(); litTiles = new Set();
    for (const r of rooms) {
      let x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0;
      for (const [x, y] of r.cells) { roomAt.set(y * W + x, r); if (r.lit) litTiles.add(y * W + x); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; }
      r.box = [x0, y0, x1, y1]; r.centre = [sx / r.cells.length, sy / r.cells.length];
    }
    inRoom = roomAt;
  }
  const onScreen = (r) => r.box[2] >= vx0 - 2 && r.box[0] <= vx1 + 2 && r.box[3] >= vy0 - 6 && r.box[1] <= vy1 + 2;
  function roomOf(x, y) { return roomAt.get(y * W + x) || null; }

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
  // THE BACK END of a side wall: where it meets a wall running sideways (a back corner, or a wall between two rooms joining the back
  // wall), it runs on up to the very back and ends under the top of the wall there, instead of stopping one tile short
  const backEnd = (x, y) => !solidAt(x, y - 1) && (solidAt(x - 1, y) || solidAt(x + 1, y)) && solidAt(x, y + 1) && isSide(x, y + 1) && !low(x, y);
  // how dark a side wall is: up to MAXSHADE percent at the top of its run, getting lighter down to nothing at the bottom (the front)
  const MAXSHADE = 32;
  function shadeOf(x, y) {
    let a = y, b = y; while (solidAt(x, a - 1)) a--; while (solidAt(x, b + 1)) b++;
    const top = a * 16 - 14, bottom = b * 16, A = (wy) => Math.round(MAXSHADE * (1 - Math.max(0, Math.min(1, (wy - top) / Math.max(1, bottom - top)))));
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
      const side = isSide(x, y) || (c.t === 'wall' && backEnd(x, y));
      o = Object.assign({}, o, { side, cap: !solidAt(x, y - 1) }, side ? shadeOf(x, y) : null);
    }
    if (c.t === 'wall') Art.draw(ctx, wallId(x, y), px, py, cs, o);
    else if (c.t === 'window') Art.draw(ctx, low(x, y) ? 'window_low' : 'window', px, py, cs, o);
    else if (c.t === 'door') Art.draw(ctx, 'door', px, py, cs, o);
    else Art.draw(ctx, c.kind === 'candle' && c.out ? 'candle_out' : c.kind, px, py - (c.kind === 'rug' ? rugShift(x, y) * cs / 16 : 0), cs, c.kind === 'chair' ? Object.assign({}, o, { face: faceOf(x, y) }) : o);
  }
  // a wall whose north side is the inside of a room is drawn low, so that one sees into the room (cutaway)
  let inRoom = new Set();
  function low(x, y) { return y > 0 && inRoom.has((y - 1) * W + x); }
  function wallId(x, y) { return low(x, y) ? 'wall_low' : 'wall'; }
  function wallOpts(x, y, o) { return Object.assign({}, o || {}); }

  const G_ = World;
  const GROUND_PIC = { [G_.SEA]: 'sea', [G_.SHALLOW]: 'shallow', [G_.RIVER]: 'fresh', [G_.LAKE]: 'fresh', [G_.ICE]: 'ice', [G_.SAND]: 'sand', [G_.DIRT]: 'soil', [G_.SNOWFIELD]: 'snow', [G_.ROCK]: 'rock', [G_.PEAK]: 'peak' };
  const scatter = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }; // a fixed random number per tile
  const CORNER = [6, 4, 3, 2, 1, 1]; // art pixels per row of a rounded shore corner
  const shoreColour = (i) => { const g = st.land.ground[i]; return g === World.GRASS ? Art.meadowColour(World.tintAt(st, i)) : g === World.SNOWFIELD ? '#e4eef4' : g === World.DIRT ? '#7a5228' : World.isRock(g) ? '#6a5d52' : '#d9b26e'; };
  const FRINGE = [3, 1, 2, 4, 2, 1, 3, 2, 1, 4, 2, 3, 1, 2, 3, 1]; // art pixels: how far the grass hangs over, along an edge
  function fringe(x, y, px, py, u) { // grass grows raggedly over the edge of sand, soil and snow next to it
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || st.land.ground[ny * W + nx] !== World.GRASS || inRoom.has(ny * W + nx)) continue;
      const colour = Art.meadowColour(World.tintAt(st, ny * W + nx)), dark = Art.shade(colour, -0.3), from = scatter(x + dx, y + dy) % 16;
      for (let k = 0; k < 16; k++) {
        const len = FRINGE[(k + from) % 16];
        const bar = (a, n, c) => { ctx.fillStyle = c; if (dy) ctx.fillRect(px + k * u, dy < 0 ? py + a * u : py + cs - (a + n) * u, u, n * u); else ctx.fillRect(dx < 0 ? px + a * u : px + cs - (a + n) * u, py + k * u, n * u, u); };
        bar(0, len, colour); bar(len, 1, dark);
      }
    }
  }
  const inRoomTest = (k) => inRoom.has(k);
  const LEAF_COLOURS = ['#c8641e', '#d9962a', '#a8431c', '#e0b43c', '#8f5a1c'];
  function drawCover(kind, x, y, px, py, v) { // snow: a white layer with a few blue-grey shadows; leaves: a handful of coloured leaves (fixed per tile)
    const u = cs / 16;
    if (kind === 'snow') {
      ctx.fillStyle = 'rgba(246,250,255,0.92)'; ctx.fillRect(px, py, cs, cs);
      for (let k = 0; k < 4; k++) { const h = scatter(x * 7 + k, y * 5 + k); ctx.fillStyle = 'rgba(190,208,230,0.7)'; ctx.fillRect(px + (h % 13) * u, py + ((h >>> 4) % 13) * u, 2 * u, u); }
      return;
    }
    for (let k = 0; k < 7; k++) { const h = scatter(x * 11 + k * 3, y * 13 + k); ctx.fillStyle = LEAF_COLOURS[h % LEAF_COLOURS.length]; ctx.fillRect(px + ((h >>> 3) % 14) * u, py + ((h >>> 8) % 14) * u, 2 * u, 2 * u); }
  }
  function drawGround(x, y) {
    const i = y * W + x, g = st.land.ground[i], px = ox + x * cs, py = oy + y * cs, v = scatter(x, y);
    const bridge = fl().cells[i] && fl().cells[i].t === 'bridge';
    if (inRoom.has(i) && !bridge) { Art.draw(ctx, 'floor', px, py, cs); return; }
    const water = World.isWater(g);
    if (g === World.GRASS) Art.draw(ctx, 'meadow', px, py, cs, { col: World.tintAt(st, i), v: v % 6 === 0 ? 3 : v % 5 === 0 ? 1 : v % 7 === 0 ? 4 : 0 });
    else {
      const pic = g === World.ROCK && st.land.biome[i] === World.DESERT ? 'drock' : GROUND_PIC[g];
      Art.draw(ctx, 'ground', px, py, cs, { g: pic, v: v % 3, f: water ? (Math.floor(clock * 1.6 + (x + y) * 0.35) % 3) : 0 });
    }
    if (!inRoom.has(i)) { const lv = Ground.pathAt(st, i); if (lv != null) Art.draw(ctx, 'path' + lv, px, py, cs); }
    const cv = Ground.coverAt(st, i, inRoomTest); if (cv) drawCover(cv, x, y, px, py, v);
    if (g === World.GRASS && !fl().cells[i] && !st.land.tree[i] && Ground.pathAt(st, i) == null) World.flowersAt(st, i).forEach((f, k) => Art.draw(ctx, 'flower', px, py, cs, { f: f.kind, n: f.blooms, v: (v >>> (3 + k * 4)) % 4, second: k }));
    const u = cs / 16, at = (xx, yy) => (xx < 0 || yy < 0 || xx >= W || yy >= H) ? g : st.land.ground[yy * W + xx];
    if (water) { // shallows and a line of foam where the water meets the land; a dark bank where the land lies above
      const land = (xx, yy) => !World.isWater(at(xx, yy)) && at(xx, yy) !== World.ICE;
      const side = (dx, dy, from, n, colour) => { ctx.fillStyle = colour; if (dy) ctx.fillRect(px, dy < 0 ? py + from * u : py + cs - (from + n) * u, cs, n * u); else ctx.fillRect(dx < 0 ? px + from * u : px + cs - (from + n) * u, py, n * u, cs); };
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        if (!land(x + dx, y + dy)) continue;
        side(dx, dy, 0, 6, 'rgba(110,200,190,0.16)'); side(dx, dy, 0, 3, 'rgba(120,210,195,0.2)');
        if (dy < 0) { side(dx, dy, 0, 3, '#3a2a18'); side(dx, dy, 0, 1, '#6e5030'); side(dx, dy, 3, 1, 'rgba(200,240,232,0.65)'); } else side(dx, dy, 0, 1, 'rgba(200,240,232,0.65)');
      }
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { // the bank is round where land lies on two sides of a corner
        if (!land(x + dx, y) || !land(x, y + dy)) continue;
        const colour = shoreColour(y * W + x + dx);
        CORNER.forEach((len, row) => {
          const ry = dy < 0 ? py + row * u : py + cs - (row + 1) * u;
          ctx.fillStyle = colour; ctx.fillRect(dx < 0 ? px : px + cs - len * u, ry, len * u, u);
          ctx.fillStyle = 'rgba(200,240,232,0.65)'; ctx.fillRect(dx < 0 ? px + len * u : px + cs - (len + 1) * u, ry, u, u);
        });
      }
    } else if (World.isRock(g) && !World.isRock(at(x, y + 1))) { // the foot of a mountain: a cliff face
      ctx.fillStyle = 'rgba(40,30,25,0.45)'; ctx.fillRect(px, py + cs - 6 * u, cs, 6 * u);
      ctx.fillStyle = 'rgba(255,240,220,0.35)'; ctx.fillRect(px, py + cs - 6 * u, cs, u);
      ctx.fillStyle = 'rgba(30,20,15,0.35)'; for (let k = 2; k < 16; k += 5) ctx.fillRect(px + k * u, py + cs - 5 * u, u, 5 * u);
    }
    if (!water && g !== World.GRASS && g !== World.ICE) fringe(x, y, px, py, u);
  }
  // walls throw a soft shadow onto the ground in front of them and beside them
  function wallShadows(x, y) {
    if (solidBuilt(x, y)) return;
    const px = ox + x * cs, py = oy + y * cs, u = cs / 16;
    if (solidBuilt(x, y - 1)) { ctx.fillStyle = 'rgba(10,8,4,0.28)'; ctx.fillRect(px, py, cs, 4 * u); ctx.fillStyle = 'rgba(10,8,4,0.14)'; ctx.fillRect(px, py + 4 * u, cs, 3 * u); }
    if (solidBuilt(x - 1, y)) { ctx.fillStyle = 'rgba(10,8,4,0.22)'; ctx.fillRect(px, py, 4 * u, cs); }
  }
  const solidBuilt = (x, y) => { const c = cellAt(x, y); return isWallish(c); };
  const busyTiles = () => { // tiles that a tree crown must not hide: what is built or drawn, and where somebody is
    const s = new Set([Math.round(st.builder.y) * W + Math.round(st.builder.x)]);
    for (const r of [...(st.citizens || []), ...(st.guests || [])]) s.add(Math.round(r.y) * W + Math.round(r.x));
    return s;
  };
  function crownHides(x, y, busy) { // is something just behind this tree?
    if (seeThrough()) return true;
    for (let dy = 1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y - dy, xx = x + dx; if (yy < 0 || xx < 0 || xx >= W) continue; const i = yy * W + xx; if (fl().cells[i] || fl().plan[i] || busy.has(i)) return true; }
    return false;
  }
  function drawTreeAt(x, y, busy) {
    const i = y * W + x, kind = st.land.tree[i], w = st.work, px = ox + x * cs, py = oy + y * cs;
    const felling = w && w.fell && w.i === i, marked = st.chop[i];
    ctx.save();
    if (crownHides(x, y, busy)) ctx.globalAlpha = 0.4;
    if (felling) { ctx.translate(px + cs / 2, py + cs); ctx.rotate(Math.sin(clock * 22) * 0.05 + (w.p > 0.75 ? (w.p - 0.75) * 4 : 0)); ctx.translate(-(px + cs / 2), -(py + cs)); } // it shakes, then tips over
    Art.drawTree(ctx, kind, px, py, cs);
    ctx.restore();
    if (marked && !felling) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.strokeRect(px + 2, py + 2, cs - 4, cs - 4); }
  }

  // RIMWORLD-STYLE STORAGE AND WORK (Rebekka 2026-12-05): a chest shows small icons of what is in it, each with its number (the three biggest piles, "+" when there are more);
  // a work block with somebody working at it shows a progress bar (the hour of work: it fills until the next batch is made) and the icon of what it makes.
  const MAKES = { farm: 'grain', kitchen: 'meals', lumberjack: 'log', miner: 'stone', shepherd: 'wool', cowboy: 'milk', chickenherder: 'egg', swineherder: 'meat', planter: 'sugar', beekeeper: 'honey', fisherman: 'fish', florist: 'flower_poppy', laundry: 'soap', hospital: 'medicine_influenza', alchemist: 'medicine_influenza' };
  const makesOf = (kind) => MAKES[kind] || (Goods.STATIONS[kind] && Object.keys(Goods.STATIONS[kind].recipes[0].to)[0]) || null;
  function goodIcon(g, px, py, size) {
    const pic = Art.sprite('g_' + g, { t: 0 }); if (!pic) return;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(pic, Math.round(px), Math.round(py), size, size);
  }
  function drawRack(x, y, i) {
    const s_ = Stock.contents(st, i), goods = Object.entries(s_).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]); if (!goods.length) return;
    const shown = goods.slice(0, 3), size = Math.round(cs * 0.42), gap = 2, w_ = shown.length * (size + gap) + gap, px = ox + x * cs + (cs - w_) / 2, py = oy + y * cs - Math.round(cs * 0.56);
    ctx.fillStyle = 'rgba(20,14,8,0.72)'; ctx.fillRect(px, py, w_, size + Math.round(cs * 0.3));
    ctx.font = 'bold ' + Math.max(8, Math.round(cs * 0.22)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    shown.forEach(([g, n], k) => {
      const ix = px + gap + k * (size + gap); goodIcon(g, ix, py + 1, size);
      ctx.fillStyle = '#fff'; ctx.fillText(String(n), ix + size / 2, py + size + 1);
    });
    if (goods.length > 3) { ctx.fillStyle = '#ffd36a'; ctx.fillText('+', px + w_ - 4, py + 1); }
  }
  function drawProgress(x, y, i, kind) {
    const worker = st.citizens.find((c) => c.job === i && c.state === 'working' && !c.child); if (!worker) return;
    const frac = hour - Math.floor(hour), bw = cs * 0.8, bh = Math.max(4, Math.round(cs * 0.12)), px = ox + x * cs + (cs - bw) / 2, py = oy + y * cs - Math.round(cs * 0.5);
    ctx.fillStyle = 'rgba(20,14,8,0.8)'; ctx.fillRect(px - 1, py - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#6fcf6a'; ctx.fillRect(px, py, bw * frac, bh);
    const gr = kind === 'farm' ? Crops.growing(st, i) : null, g = gr ? gr.good : makesOf(kind); if (g) goodIcon(g, px - Math.round(cs * 0.3), py - Math.round(cs * 0.09), Math.round(cs * 0.3));
  }
  // WEATHER (Warrenwick's numbers, js/weather.js): rain, snow, fog, clouds and lightning are drawn OUTSIDE only - not on a room tile (the roof keeps it off) and not on walls
  const DROPS = 260, hash01 = (n) => { const h = Math.sin(n * 127.1 + 311.7) * 43758.5453; return h - Math.floor(h); };
  const outdoors = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !inRoom.has(y * W + x) && !solidAt(x, y);
  function weatherBiome() { const cx = Math.floor((vx0 + vx1) / 2), cy = Math.floor((vy0 + vy1) / 2), i = Math.max(0, Math.min(H - 1, cy)) * W + Math.max(0, Math.min(W - 1, cx)); return st.land && st.land.biome ? st.land.biome[i] : 0; }
  function tint(rgba, y, x0, x1) { ctx.fillStyle = rgba; ctx.fillRect(ox + x0 * cs, oy + y * cs, (x1 - x0 + 1) * cs, cs); }
  function weatherFx() {
    const look = Weather.look(st, weatherBiome()); if (!(look.cloud || look.rain || look.snow || look.fog)) return;
    const layers = [];
    if (look.cloud) layers.push('rgba(36,46,66,' + (0.28 * look.cloud).toFixed(3) + ')');
    if (look.fog) layers.push('rgba(226,231,236,' + (0.55 * look.fog).toFixed(3) + ')');
    const flashAt = look.storm ? ((clock / 7) % 1) : 1, flash = look.storm && flashAt < 0.06 ? 0.55 * (1 - flashAt / 0.06) : 0; if (flash) layers.push('rgba(255,255,255,' + flash.toFixed(3) + ')');
    for (const col of layers) for (let y = vy0; y <= vy1; y++) { // a row of open tiles in one go (no seams)
      let x0 = null; for (let x = vx0; x <= vx1 + 1; x++) { const o = x <= vx1 && outdoors(x, y); if (o && x0 == null) x0 = x; else if (!o && x0 != null) { tint(col, y, x0, x - 1); x0 = null; } }
    }
    const rain = look.rain, snow = look.snow; if (!rain && !snow) return;
    const n = Math.round(DROPS * (rain || snow)); ctx.save();
    for (let k = 0; k < n; k++) {
      const u = hash01(k), v = hash01(k + 999), sp = rain ? 520 + 220 * hash01(k + 5) : 50 + 40 * hash01(k + 5), sway = snow ? Math.sin(clock * 1.2 + k) * 14 : -60 * clock;
      const px = (((u * cw + sway) % cw) + cw) % cw, py = (((v * ch + clock * sp) % ch) + ch) % ch;
      if (!outdoors(Math.floor((px - ox) / cs), Math.floor((py - oy) / cs))) continue;
      if (rain) { ctx.fillStyle = 'rgba(190,210,240,0.7)'; ctx.fillRect(px, py, 2, 9); } else { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(px, py, 3, 3); }
    }
    ctx.restore();
  }
  function render() {
    ctx.fillStyle = '#173f5c'; ctx.fillRect(0, 0, cw, ch);
    place();
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) drawGround(x, y);
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) wallShadows(x, y);
    const busy = busyTiles();
    const w = st.work, b = st.builder;
    for (const key of Object.keys(st.saplings || {})) { const i = +key, sx = i % W, sy = Math.floor(i / W); if (sx < vx0 || sx > vx1 || sy < vy0 || sy > vy1) continue; const gx = ox + sx * cs, gy = oy + sy * cs, u = cs / 16; ctx.fillStyle = '#2f6a2c'; ctx.fillRect(gx + 7 * u, gy + 8 * u, 2 * u, 5 * u); ctx.fillStyle = '#5ab04a'; ctx.fillRect(gx + 5 * u, gy + 6 * u, 3 * u, 2 * u); ctx.fillRect(gx + 8 * u, gy + 5 * u, 3 * u, 2 * u); }
    const night = darkness(hour) > 0.45;
    const lit = litTiles;
    // bridges lie flat on the water
    for (let y = vy0; y <= vy1; y++) for (let x = vx0; x <= vx1; x++) {
      const i = y * W + x, c = fl().cells[i], p = fl().plan[i];
      if (c && c.t === 'bridge') drawBridge(x, y, 1);
      if (p && p.t === 'bridge' && !c) drawBridge(x, y, w && w.i === i && !w.fell ? 0.4 + 0.6 * w.p : 0.4);
    }
    // everything in rows from the back to the front (so that the front hides the back); trees stand taller than a tile
    for (let y = vy0; y <= Math.min(H - 1, vy1 + 3); y++) {
      for (let x = Math.max(0, vx0 - 1); x <= Math.min(W - 1, vx1 + 1); x++) {
        const i = y * W + x, c = fl().cells[i] && fl().cells[i].t !== 'bridge' ? fl().cells[i] : null;
        const working = w && w.i === i && !w.fell;
        if (st.land.tree[i]) drawTreeAt(x, y, busy);
        if (c && !(working && w.erase)) {
          const o = { t: clock, lit: night && [[0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => lit.has((y + dy) * W + x + dx)) };
          if (c.t === 'item') {
            const pop = pops[i] != null ? clock - pops[i] : 9;
            const k = pop < 0.25 ? 1 + 0.25 * Math.sin(pop / 0.25 * Math.PI) : 1;       // placed: a little pop
            if (c.kind !== 'rug') Art.shadow(ctx, ox + (x + 0.55) * cs, oy + (y + 0.9) * cs, cs * 0.46, cs * 0.14, 0.3);
            if (k !== 1) { ctx.save(); ctx.translate(ox + (x + 0.5) * cs, oy + (y + 1) * cs); ctx.scale(k, k); ctx.translate(-(ox + (x + 0.5) * cs), -(oy + (y + 1) * cs)); }
            drawBlockAt(c, x, y, o);
            if (k !== 1) ctx.restore();
            if (c.kind === 'chest') drawRack(x, y, i); else if (makesOf(c.kind)) drawProgress(x, y, i, c.kind);
          } else drawBlockAt(c, x, y, wallOpts(x, y, o));
        }
        if (working && !w.erase && w.cell.t !== 'item' && w.cell.t !== 'bridge') {
          // the wall rises while the builder works on it, with a little dust
          drawBlockAt(w.cell, x, y, wallOpts(x, y, { p: Math.max(0.05, w.p), t: clock }));
          for (let k = 0; k < 4; k++) { const a = clock * 9 + k * 1.7; const u = cs / 16; ctx.fillStyle = 'rgba(240,230,210,' + (0.85 - k * 0.15) + ')'; ctx.fillRect(Math.round(ox + (x + 0.5) * cs + Math.cos(a) * cs * 0.4), Math.round(oy + (y + 1) * cs - Math.abs(Math.sin(a * 1.3)) * cs * 0.3), Math.round(u * 2), Math.round(u * 2)); }
        }
        // the plan, not yet built (a ghost); furniture ghosts appear on the floor
        const p = fl().plan[i];
        if (p && p.t === 'bridge') { if (!fl().cells[i] && !fl().ordered[i]) dashed(x, y); continue; }
        if (!p && fl().cells[i] && !c) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cs + 2, oy + y * cs + 2, cs - 4, cs - 4); continue; } // a bridge to be torn down
        if (p && !(c && c.t === p.t && c.kind === p.kind) && !(working && !w.erase)) {
          ctx.globalAlpha = 0.4; drawBlockAt(p, x, y, wallOpts(x, y, { t: clock })); ctx.globalAlpha = 1;
          if (!fl().ordered[i]) dashed(x, y);
        } else if (!p && c) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cs + 2, oy + y * cs - (isWallish(c) ? cs * WALL_H * 0.5 : 0), cs - 4, cs - 2); }
      }
      if (Math.floor(b.y + 0.5) === y) drawBuilder();
      for (const r of [...(st.citizens || []), ...(st.guests || [])]) if (Math.floor(r.y + 0.5) === y) drawResident(r);
    }
    weatherFx();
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
    drawPicked();
    labels();
    pointer();
  }
  function dashed(x, y) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.strokeRect(ox + x * cs + 1.5, oy + y * cs + 1.5, cs - 3, cs - 3); ctx.setLineDash([]); } // dashed = draft, not ordered yet
  function drawBridge(x, y, alpha) {
    const solid = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= W || yy >= H) return false; const c = fl().cells[yy * W + xx] || fl().plan[yy * W + xx]; return !!(c && c.t === 'bridge'); };
    const wet = (xx, yy) => World.isWater(st.land.ground[yy * W + xx]) && !solid(xx, yy);
    const ns = solid(x, y - 1) || solid(x, y + 1) || (!solid(x - 1, y) && !solid(x + 1, y) && !(wet(x, y - 1) || wet(x, y + 1)));
    ctx.globalAlpha = alpha; Art.draw(ctx, 'bridge', ox + x * cs, oy + y * cs, cs, { ns }); ctx.globalAlpha = 1;
  }
  // while the builder is off the screen, an arrow at the edge shows where he is working
  function pointer() {
    const b = st.builder, bx = ox + (b.x + 0.5) * cs, by = oy + (b.y + 0.5) * cs;
    if (st.builder.resting || !Builder.pending(st).length || (bx >= 0 && by >= 0 && bx <= cw && by <= ch)) return;
    const a = Math.atan2(by - ch / 2, bx - cw / 2), px = Math.max(26, Math.min(cw - 70, bx)), py = Math.max(26, Math.min(ch - 26, by));
    ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = '#f4c030'; ctx.strokeStyle = '#3a2a22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function drawBuilder() {
    const b = st.builder, working = !!st.work;
    if (b.resting && Citizens.sleeping(b)) { // asleep, in bed or (without one) on the ground
      const px = Math.round(ox + b.x * cs), py = Math.round(oy + b.y * cs);
      const zz = () => { const k = (clock * 0.7) % 1; ctx.font = 'bold ' + Math.round(cs * (0.3 + k * 0.2)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.fillText('z', px + cs * (0.85 + k * 0.25), py - cs * (0.5 + k * 0.6)); };
      if (b.state === 'asleep') Art.draw(ctx, 'sleeper', px, py, cs, { look: 0 }); else drawLying('builder', { t: clock, frame: 0 }, px, py, 1);
      zz(); return;
    }
    ctx.fillStyle = 'rgba(30,20,10,0.3)'; ctx.beginPath(); ctx.ellipse(ox + (b.x + 0.5) * cs, oy + (b.y + 0.93) * cs, cs * 0.3, cs * 0.1, 0, 0, 7); ctx.fill(); // shadow: he stands on the ground
    const bob = working ? 0 : Math.abs(Math.sin(clock * 10)) * cs * 0.05 * (b.path && b.path.length ? 1 : 0);
    const frame = working ? (Math.floor(clock * 5) % 2 ? 2 : 1) : 0;
    Art.draw(ctx, 'builder', Math.round(ox + b.x * cs), Math.round(oy + b.y * cs - bob), cs, { t: clock, frame });
  }

  const CHILD_SCALE = 0.62;
  function drawLying(id, o, px, py, size) { // asleep without a bed: lying on the floor or the ground
    ctx.fillStyle = 'rgba(30,20,10,0.3)'; ctx.beginPath(); ctx.ellipse(px + cs * 0.5, py + cs * 0.72, cs * 0.72 * size, cs * 0.2 * size, 0, 0, 7); ctx.fill();
    const k = cs / 16, half = 13 * k; // (the standing picture is about 26 art pixels high: it is turned round its middle)
    ctx.save(); ctx.translate(px + cs * 0.5, py + cs * 0.52); ctx.rotate(-Math.PI / 2); ctx.scale(size, size); ctx.translate(-(px + cs * 0.5), -(py + cs - half));
    Art.draw(ctx, id, px, py, cs, o); ctx.restore();
  }
  function drawResident(r) {
    const px = Math.round(ox + r.x * cs), py = Math.round(oy + r.y * cs), size = r.child ? CHILD_SCALE : 1;
    const zzz = () => { const k = (clock * 0.7 + r.id * 0.37) % 1; ctx.font = 'bold ' + Math.round(cs * (0.3 + k * 0.2)) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.fillText('z', px + cs * (0.85 + k * 0.25), py - cs * (0.5 + k * 0.6)); };
    if (r.state === 'asleep') { Art.draw(ctx, 'sleeper', px, py, cs, { look: r.look }); zzz(); return; } // in bed, with a "z" rising
    if (r.state === 'camping') { drawLying('villager', { look: r.look, frame: 0 }, px, py, size); zzz(); return; }
    ctx.fillStyle = 'rgba(30,20,10,0.3)'; ctx.beginPath(); ctx.ellipse(px + cs * 0.5, py + cs * 0.93, cs * 0.28 * size, cs * 0.09 * size, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(px + cs * 0.5, py + cs); ctx.scale(size, size); ctx.translate(-(px + cs * 0.5), -(py + cs)); // a child is smaller
    Art.draw(ctx, 'villager', px, py, cs, Object.assign({ look: r.look, frame: r.path.length ? Math.floor(clock * 6 + r.id) % 2 : 0 }, Clothing.look(r, st)));
    ctx.restore();
  }
  // who lives here, who visits and what they are doing
  const WORDS = { eating: 'eating a meal', working: 'working', asleep: 'asleep', camping: 'sleeping without a bed', walking: 'walking', up: 'up', 'cannot reach the bed': 'cannot reach the bed' };
  const doing = (c) => c.name + (c.child ? ' (child)' : '') + ' ' + (c.bed == null && !Citizens.sleeping(c) ? 'has no home' : WORDS[c.state]);
  function residentsLine() {
    const list = st.citizens || [], guests = st.guests || [];
    if (!list.length && !guests.length) return Population.townHall(st, rooms) ? '' : 'To get residents: put a Town Hall desk into a closed room with a door.';
    if (list.length + guests.length > 8) {
      const homeless = list.filter((c) => c.bed == null).length;
      return list.length + ' residents' + (homeless ? ' (' + homeless + ' without a home)' : '') + (guests.length ? ', ' + guests.length + ' guests' : '') + '. Click one to see who it is.';
    }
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
      if (!onScreen(rm) || (cam.k < 1 && !rm.needsDoor)) continue; // (far out the signs would only cover the village)
      const cx = ox + (rm.centre[0] + 0.5) * cs, cy = oy + (rm.centre[1] + 0.5) * cs - cs * 0.5;
      const text = rm.needsDoor ? 'needs a door!' : rm.kind + (rm.zone === 'private' ? ' (private)' : '');
      ctx.font = 'bold ' + Math.max(10, cs * 0.45) + 'px sans-serif';
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = rm.needsDoor ? '#b8402c' : 'rgba(201,166,122,0.94)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6, 3) : ctx.rect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6); ctx.fill();
      ctx.strokeStyle = '#2c180c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = rm.needsDoor ? '#fff4e0' : '#24140a'; ctx.fillText(text, cx, cy);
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
    for (let y = Math.max(0, vy0 - 6); y <= Math.min(H - 2, vy1); y++) for (let x = Math.max(0, vx0 - 4); x <= Math.min(W - 1, vx1 + 4); x++) {
      const c = cellAt(x, y);
      if (c && c.t === 'window' && !isSide(x, y) && inRoom.has((y + 1) * W + x)) fn(x, y);
    }
  }
  // SUNLIGHT THROUGH A WINDOW: it starts at the glass, spreads on its way down, has soft edges and makes the floor under it glow
  // (it BRIGHTENS what is there, so that it also shines on a dark floor), with a warm patch where it comes down. With many windows on
  // the screen it must stay quick: one beam is drawn ONCE (two pictures, until the sun or the zoom changes), all windows get a copy of
  // it on two light layers, and each layer is mixed into the picture once.
  let beamArt = null;
  function beamPictures(s) {
    const key = cs + '|' + s.a.toFixed(2) + '|' + s.len.toFixed(1) + '|' + s.slant.toFixed(2) + '|' + s.col.join(',');
    if (beamArt && beamArt.key === key) return beamArt;
    const reach = Math.abs(s.slant) * s.len + 1.5, w = Math.ceil(cs * (2 * reach + 1)), h = Math.ceil(cs * (s.len + 3.6)), left = reach * cs, above = cs; // (left, above): the window's tile in the picture
    const make = (strong) => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d'), c = s.col.join(',');
      const mid = left + 0.5 * cs, top = above + 0.35 * cs, len = cs * (s.len + 1.35), dx = s.slant * cs * s.len;
      for (const [wide, glow, lift] of [[1, 0.34, 0.13], [0.72, 0.26, 0.1], [0.42, 0.22, 0.08]]) { // three layers, one inside the other: soft edges, a bright middle
        const alpha = (strong ? glow * 1.7 : lift) * s.a, gr = g.createLinearGradient(0, top, 0, top + len);
        gr.addColorStop(0, 'rgba(' + c + ',' + alpha.toFixed(3) + ')'); gr.addColorStop(0.62, 'rgba(' + c + ',' + (alpha * 0.74).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        const a = cs * 0.27 * wide, b = cs * 0.72 * wide;
        g.beginPath(); g.moveTo(mid - a, top); g.lineTo(mid + a, top); g.lineTo(mid + dx + b, top + len); g.lineTo(mid + dx - b, top + len); g.closePath(); g.fillStyle = gr; g.fill();
      }
      const spot = (x, y, r, flat, alpha) => { g.save(); g.translate(x, y); g.scale(1, flat); const rg = g.createRadialGradient(0, 0, 0, 0, 0, r); rg.addColorStop(0, 'rgba(' + c + ',' + (alpha * s.a).toFixed(3) + ')'); rg.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore(); };
      spot(mid + s.slant * cs * s.len * 0.82, above + (1 + s.len * 0.82) * cs, cs * 1.25, 0.62, strong ? 0.5 : 0.17); // the patch of light on the floor
      if (!strong) spot(mid, above + 0.38 * cs, cs * 0.75, 1, 0.55);                                                 // the glass itself shines
      return cv;
    };
    beamArt = { key, strong: make(true), soft: make(false), left, above };
    return beamArt;
  }
  const lightLayers = [document.createElement('canvas'), document.createElement('canvas')];
  function sunlight(s) {
    const spots = [];
    beams((x, y) => spots.push([x, y]));
    if (!spots.length) return;
    const art = beamPictures(s), dpr = window.devicePixelRatio || 1;
    ctx.save(); clipLit();
    const passes = [[0, art.strong, 'overlay'], [1, art.soft, 'screen']].slice(0, cam.k < 1 ? 1 : 2); // (far out the faint second one cannot be seen)
    for (const [n, picture, mode] of passes) { // overlay makes the colours of the floor glow, screen lifts them a little
      const layer = lightLayers[n];
      if (layer.width !== canvas.width || layer.height !== canvas.height) { layer.width = canvas.width; layer.height = canvas.height; }
      const g = layer.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, layer.width, layer.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const [x, y] of spots) g.drawImage(picture, Math.round(ox + x * cs - art.left), Math.round(oy + y * cs - art.above));
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = mode; ctx.drawImage(layer, 0, 0); ctx.restore();
    }
    ctx.restore();
  }
  function clipLit() { // the rooms, and the lower part of every window that lets the light in
    ctx.beginPath();
    for (const r of rooms) if (onScreen(r)) for (const [x, y] of r.cells) ctx.rect(ox + x * cs, oy + y * cs, cs, cs);
    beams((x, y) => ctx.rect(ox + (x + 0.1) * cs, oy + (y - 0.2) * cs, cs * 0.8, cs * 1.2));
    ctx.clip();
  }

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
      for (let y = Math.max(0, vy0 - 5); y <= Math.min(H - 1, vy1 + 5); y++) for (let x = Math.max(0, vx0 - 5); x <= Math.min(W - 1, vx1 + 5); x++) { const c = cellAt(x, y); if (c && c.t === 'item' && (LIGHT_RADIUS[c.kind]) && !c.out) { const [cx, cy] = cellCentre(x, y); lights.push({ x: cx, y: cy - cs * (c.kind === 'lamp' || c.kind === 'candle' ? 0.2 : 0), r: cs * LIGHT_RADIUS[c.kind], kind: c.kind }); } }
      for (const L of lights) { const g = o.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, 'rgba(0,0,0,' + (0.95 * power) + ')'); g.addColorStop(0.5, 'rgba(0,0,0,' + (0.55 * power) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.beginPath(); o.arc(L.x, L.y, L.r, 0, 7); o.fill(); }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore();
      ctx.globalCompositeOperation = 'screen';
      for (const L of lights) { const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 0.8); const col = L.kind === 'stove' || L.kind === 'fireplace' ? '255,140,50' : '255,200,100'; g.addColorStop(0, 'rgba(' + col + ',' + (0.5 * power) + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, L.r * 0.8, 0, 7); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    }
    const sb = sunBeam(hour);
    if (sb.a > 0.01) sunlight(sb);
  }

  // ------------------------------------------------------------------ the panel: what the rooms are worth
  // windows only go into walls that are seen from the front; a door also goes into a side wall (seen edge-on)
  // (older saves may still hold a bed whose head sticks into something: it is taken away)
  function sanitize() {
    const f = fl();
    for (const key of Object.keys(f.plan)) {
      const i = +key;
      const p = f.plan[i], x = i % W, y = Math.floor(i / W);
      if (p && !f.cells[i] && p.t === 'window' && isSide(x, y)) f.plan[i] = { t: 'wall' };
      if (p && p.kind === 'bed' && (y === 0 || f.plan[i - W])) { delete f.plan[i]; if (f.cells[i]) f.ordered[i] = true; }
    }
  }
  let hintUntil = 0, hint = '';
  function showHint(text) { hint = text; hintUntil = clock + 4; refresh(); }
  function refresh() { // after something was built, drawn or changed
    sanitize();
    rooms = Rooms.findRooms(fl());
    indexRooms();
    updateInfo();
    save();
  }
  function updateInfo() {
    const lines = rooms.length > 3 ? [rooms.length + ' rooms. Click into one to see it.'] : rooms.map((rm) => rm.kind + (rm.zone === 'private' ? ' [private: residents only]' : rm.guestOk ? ' [public: guests welcome]' : ' [public, but guests cannot get in]') + (rm.needsDoor ? ' (needs a door)' : '') + ': doors ' + rm.doors + ', windows ' + rm.windows + ', decoration ' + rm.deco + (rm.lit ? ', lit at night' : ', dark at night') + ' = happiness ' + rm.happiness);
    const pend = Builder.pending(st).length, drawn = Builder.drafts(st).length;
    const bb = document.getElementById('build'); bb.textContent = 'Build' + (drawn ? ' (' + drawn + ')' : ''); bb.disabled = !drawn;
    const inv = Goods.list(st.builder.inv || {});
    document.getElementById('inv').textContent = 'Builder carries: ' + (inv || 'nothing');
    document.getElementById('hall').disabled = !Population.townHall(st, rooms);
    residentsText = residentsLine();
    renderPanel(); renderCard(); renderNeeds();
    document.getElementById('info').textContent = (clock < hintUntil ? hint + ' ' : '') + (residentsText ? residentsText + '\n' : '') + (pend ? (st.builder.resting ? 'The builder is resting for the night: ' + pend + (pend === 1 ? ' job waits' : ' jobs wait') + ' until 06:00. ' : st.stuck ? 'The builder cannot get to ' + st.stuck + (st.stuck === 1 ? ' job' : ' jobs') + ': is a door or a bridge missing? ' : st.unaffordable ? 'The builder waits for material (' + st.unaffordable + ' of ' + pend + ' jobs): select the numbers at the left and add it. ' : 'Builder: ' + pend + ' jobs to go. ') : '') + (lines.length ? lines.join('\n') : (drawn ? 'This is only a draft - press Build.' : 'Choose Wall, draw walls around a space and press Build: a closed space is a room.'));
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
    if (tool.look) { if (first) pickAt(x, y); return; }
    if (tool.sweep) { if (Ground.clear(st, y * W + x, inRoomTest)) refresh(); return; } // (a stroke over the ground clears what lies there)
    if (tool.path != null) { placePath(x, y, first); return; }
    if (tool.id === 'erase' && Ground.pathAt(st, y * W + x) != null) { Ground.removePath(st, y * W + x); refresh(); return; }
    if (tool.demolish) {
      if (!Builder.demolish(st, 0, x, y, first) && first && Builder.drafts(st).some((d) => d.i === Builder.occupant(st, 0, x, y))) showHint('That is only drawn - use Delete.'); else refresh();
      return;
    }
    if (tool.cell && tool.cell.t === 'window' && isSide(x, y)) { showHint('No windows in side walls - a door is fine there.'); return; }
    { const need = tool.cell && tool.cell.t === 'item' ? Candles.locked(st, tool.cell.kind) : null; if (need) { if (first) showHint('Only candles at first: a ' + tool.cell.kind + ' needs a built ' + need + ' (creative mode has no limits).'); return; } }
    if (!Builder.draw(st, 0, x, y, tool.cell)) { if (first) showHint(!tool.cell ? 'That is built or ordered - use Demolish.' : whyNot(tool.cell, x, y)); return; }
    refresh();
  }
  function placePath(x, y, first) { // a path costs goods from the bag (free in creative mode); a better one replaces a worse one
    const i = y * W + x, level = tool.path, p = Ground.PATHS[level];
    if (Ground.pathAt(st, i) === level) return;
    if (!Ground.canPath(st, i)) { if (first) showHint(inRoom.has(i) ? 'Floors are in rooms already.' : 'A path goes on open land: not on water, mountains, trees or buildings.'); return; }
    if (!st.creative) {
      const lack = Object.entries(p.cost).find(([g, n]) => Goods.have(st, g) < n);
      if (lack) { if (first) showHint(p.name + ' needs ' + Goods.list(p.cost) + ' from your bag.'); return; }
      for (const [g, n] of Object.entries(p.cost)) Goods.take(st, g, n);
    }
    if (Ground.setPath(st, i, level)) refresh();
  }
  function whyNot(cell, x, y) {
    const tiles = Builder.footprint(cell, x, y).filter(([tx, ty]) => tx >= 0 && ty >= 0 && tx < W && ty < H).map(([tx, ty]) => ty * W + tx);
    if (cell.t === 'bridge') { if (tiles.some((i) => !World.isWater(st.land.ground[i]))) return 'A bridge only goes over water.'; }
    else { const bad = tiles.find((i) => !World.buildable(st, i)); if (bad != null) { const g = st.land.ground[bad]; return g === World.ICE ? 'One cannot build on ice.' : World.isRock(g) ? 'One cannot build on a mountain.' : 'One cannot build on water - a Bridge goes there.'; } }
    return cell.kind === 'bed' ? 'No room: a bed needs two free tiles (this one and the one above).' : 'No room: this tile is taken - remove that first.';
  }
  // ------------------------------------------------------------------ selecting: a click shows what is there, it never builds
  const people = () => [...(st.citizens || []), ...(st.guests || [])];
  function pickAt(x, y) { // a person is taller than a tile: the tile above their feet counts too
    const at = (o) => Math.round(o.x) === x && (Math.round(o.y) === y || Math.round(o.y) === y + 1);
    const who = people().find(at);
    if (who) picked = { person: who.id };
    else if (at(st.builder)) picked = { builder: true };
    else { const o = Builder.occupant(st, 0, x, y), built = cellAt(x, y) ? y * W + x : isBedCell(cellAt(x, y + 1)) ? (y + 1) * W + x : -1; picked = { tile: built >= 0 ? built : o >= 0 ? o : y * W + x }; }
    cardText = ''; renderCard();
  }
  const isBedCell = (c) => !!c && c.kind === 'bed';
  function unpick() { picked = null; cardText = ''; renderCard(); }
  const labelOf = (id) => { const t = TOOLS.find((o) => o.id === id); return t ? t.label : id; };
  const roomText = (rm) => 'Room: ' + rm.kind + ' (' + (rm.zone === 'private' ? 'private: residents only' : rm.guestOk ? 'public: guests welcome' : 'public, but guests cannot get in') + ')' + (rm.needsDoor ? ', needs a door' : '') + '. Doors ' + rm.doors + ', windows ' + rm.windows + ', decoration ' + rm.deco + ', ' + (rm.lit ? 'lit at night' : 'dark at night') + ', happiness ' + rm.happiness + '.';
  function cardData() { // {title, lines}; null = nothing is selected (any more)
    if (!picked) return null;
    if (picked.need && picked.chest != null) { // a chest lacks something
      const g = picked.need, w = Goods.stockNeeds(st, rooms).find((q) => q.chest === picked.chest && q.good === g), have = Goods.have(st, g);
      if (!w) return null;
      const kind = Citizens.chestKind(st, rooms, picked.chest).kind;
      return { title: Goods.name(g) + ' needed: ' + w.n, lines: [(kind === 'hall' ? "The Town Hall's store" : 'This store') + ' holds ' + (Stock.text(st, [picked.chest]) || 'nothing') + ' and should have ' + ((Stock.contents(st, picked.chest)[g] || 0) + w.n) + ' ' + Goods.name(g).toLowerCase() + '.', st.creative ? 'Creative mode: it is simply added.' : 'In your bag: ' + have + '.' + (have ? '' : ' ' + Goods.SOURCE[g])], buttons: [{ label: 'Add ' + (st.creative ? w.n : Math.min(w.n, have)), act: 'givechest', arg: g, off: !st.creative && !have }] };
    }
    if (picked.need) { // what the open orders lack of one good
      const g = picked.need, short = Goods.needs(st)[g] || 0, have = Goods.have(st, g), low = Goods.name(g).toLowerCase();
      if (!short) return null;
      const carries = Goods.list(st.builder.inv || {});
      return { title: Goods.name(g) + ' needed: ' + short, lines: ['The builder lacks ' + short + ' ' + low + ' for the orders (he carries ' + (carries || 'nothing') + ').', st.creative ? 'Creative mode: it is simply added.' : 'In your bag: ' + have + '.' + (have ? '' : ' ' + Goods.SOURCE[g]) ], buttons: [{ label: 'Add ' + (st.creative ? short : Math.min(short, have)), act: 'give', arg: g, off: !st.creative && !have }] };
    }
    if (picked.bag) {
      const inv = Goods.list(Goods.me(st).inv);
      return { title: 'Your bag', lines: [inv ? 'You carry: ' + inv + '.' : 'Empty. Select a tree, a mountain, sand, soil or grass and collect something.', st.creative ? 'Creative mode is on: what the builder lacks is simply added, your bag is not touched.' : 'Creative mode is off: what the builder lacks is taken from your bag.'], buttons: [{ label: 'Creative: ' + (st.creative ? 'on - switch off' : 'off - switch on'), act: 'creative' }].concat(st.creative ? [{ label: 'Tuning: change the numbers' + (Tuning.changed(st) ? ' (' + Tuning.changed(st) + ' changed)' : ''), act: 'tuning', arg: '' }] : []) };
    }
    if (picked.tuning != null) { // CREATIVE TUNING: every placeholder number of the newer systems (tuning.js), saved with the game
      const g = picked.tuning;
      if (!g) return { title: 'Creative tuning', lines: ['Every placeholder number of the newer systems can be changed here; The rules taken over from Warrenwick (hunger, weather, food spoilage) are not in the list. Changed values are saved with the game. Pick a group.'], buttons: Tuning.GROUPS.map((n) => ({ label: n + (Tuning.changed(st, n) ? ' (' + Tuning.changed(st, n) + ' changed)' : ''), act: 'tuning', arg: n })).concat([{ label: 'Reset everything', act: 'tuningreset', arg: '', off: !Tuning.changed(st) }, { label: 'Back to the bag', act: 'tuningbag' }]) };
      const ps = Tuning.inGroup(g);
      return { title: 'Tuning: ' + g, lines: ps.map((p) => p.label + ': ' + Tuning.get(st, p.k) + (Tuning.get(st, p.k) !== p.def ? ' (default ' + p.def + ')' : '') + '  [' + p.min + ' to ' + p.max + ', step ' + p.step + ']'), buttons: ps.flatMap((p) => [{ label: '- ' + p.label, act: 'tunestep', arg: { k: p.k, d: -1 } }, { label: '+ ' + p.label, act: 'tunestep', arg: { k: p.k, d: 1 } }]).concat([{ label: 'Reset this group', act: 'tuningreset', arg: g, off: !Tuning.changed(st, g) }, { label: 'All groups', act: 'tuning', arg: '' }]) };
    }
    if (picked.builder) {
      const w = st.work, jobs = Builder.pending(st).length, inv = Goods.list(st.builder.inv || {});
      const b = st.builder, night = b.state === 'asleep' ? 'Asleep in bed.' : b.state === 'camping' ? 'Sleeping without a bed.' : 'Going to bed.';
      return { title: 'Your builder', lines: [b.bed != null ? 'Has a bed.' : 'Has no bed of their own: build one more bed in a house (a House block and a room with a door).', b.resting ? night : !jobs ? 'Nothing to do.' : st.stuck ? 'Cannot get to ' + st.stuck + ' of the jobs: is a door or a bridge missing?' : w ? (w.fell ? 'Felling a tree.' : w.erase ? 'Tearing something down.' : 'Building.') : 'On the way to the next job.', 'Jobs left: ' + jobs + '.', 'Carries: ' + (inv || 'nothing') + '.'] };
    }
    if (picked.person != null) {
      const c = people().find((o) => o.id === picked.person); if (!c) return null;
      const lines = [(c.guest ? (c.visitor ? 'A visitor at the tavern' : 'An overnight guest') : c.child ? 'A child' : 'A resident') + ', ' + (c.phase === 'leaving' ? 'leaving' : WORDS[c.state]) + '.'];
      if (!c.guest) lines.push(c.friend != null ? "Sleeps in a friend's bed tonight." : c.bed == null ? 'Has no home.' : 'Has a bed.');
      if (!c.guest && !c.child) lines.push((c.job != null && Citizens.JOBS[(fl().cells[c.job] || {}).kind] ? 'Works as ' + Citizens.JOBS[fl().cells[c.job].kind].name + ' (' + Citizens.JOBS[fl().cells[c.job].kind].from + ':00-' + Citizens.JOBS[fl().cells[c.job].kind].to + ':00).' : 'Has no job.') + ' Purse ' + (c.money || 0) + '.');
      if (!c.guest && !c.child) { const f = Citizens.fedOf(c); lines.push(f <= 0 ? 'Is too hungry to work.' : f < Citizens.HUNGRY_AT ? 'Is hungry.' : f < 70 ? 'Is getting hungry.' : 'Is well fed.'); }
      if (!c.guest && !c.child) lines.push(...Clothing.text(st, c), ...Laundry.quote(st, rooms, c), ...Mood.text(st, rooms, c), ...Hygiene.text(st, rooms, c));
      if (c.sick) lines.push(Healing.stateText(c) + ' Does not work until well.');
      if (c.partner != null) lines.push('Partner of ' + nameOf(c.partner) + '.');
      if (c.parents && c.parents.length) lines.push('Child of ' + c.parents.map(nameOf).join(' and ') + '.');
      const friends = Object.entries(c.rel || {}).filter(([id, v]) => v >= 50 && +id !== c.partner && st.citizens.some((o) => o.id === +id)).sort((a, b) => b[1] - a[1]).slice(0, 5);
      if (friends.length) lines.push('Friends: ' + friends.map(([id, v]) => nameOf(+id) + ' ' + v + '%').join(', ') + '.');
      if (c.visitor) lines.push(c.musician ? 'Travelling musician (pays no room).' : 'Purse ' + c.purse + (c.boredom > 60 ? ', getting bored.' : '.'));
      return { title: c.name, lines };
    }
    const i = picked.tile, x = i % W, y = Math.floor(i / W), f = fl(), c = f.cells[i], p = f.plan[i], lines = [];
    const thing = c || p; let title = thing ? labelOf(thing.kind || thing.t) : capital(World.describe(st, i));
    if (c && !p) lines.push('Marked: the builder will tear it down.');
    else if (thing && !c) lines.push(f.ordered[i] ? 'Ordered: the builder will build it.' : 'Only drawn: press Build.');
    if (thing) lines.push('Material: ' + Goods.list(Builder.materialsOf(thing.kind ? { t: 'item', kind: thing.kind } : thing, st)) + '.');
    if (c && c.kind === 'bed') { const who = [st.builder, ...people()].find((o) => Citizens.bedOf(o) === i); lines.push(who ? 'Bed of ' + (who === st.builder ? 'your builder' : who.name) + '.' : 'Nobody sleeps in it yet.'); if (c && p) { const k = Citizens.bedKinds(st, rooms); if (!k.home.includes(i) && !k.inn.includes(i)) lines.push('Nobody can live here yet: the house needs a House block (and a room with a door). A house has at most ' + Citizens.HOUSE_MAX + ' residents.'); } }
    if (c && c.kind === 'house' && p) {
      const h = Citizens.houseInfo(st, rooms, i), names = (h ? h.residents : []).map((o) => o === st.builder ? 'your builder' : o.name);
      if (!h) lines.push('Not in a closed room yet: put it into a room with a door. The rooms joined by doors with it are the house.');
      else if (!h.main) lines.push('This house has another House block, and that one counts. Take this one away.');
      else {
        const fams = new Set(h.residents.filter((o) => o !== st.builder).map((o) => o.family));
        title = !names.length ? 'Empty house' : fams.size === 1 && !h.residents.includes(st.builder) ? 'House ' + [...fams][0] : 'House of ' + names[0] + (names.length > 1 ? ' and ' + (names.length - 1) + (names.length > 2 ? ' others' : ' other') : '');
        lines.push(names.length ? 'Lives here (' + names.length + ' of ' + Math.min(h.beds, Citizens.HOUSE_MAX) + ' beds): ' + names.join(', ') + '.' : 'Nobody lives here yet.');
        lines.push('Beds: ' + h.beds + (h.beds > Citizens.HOUSE_MAX ? ' (only ' + Citizens.HOUSE_MAX + ' count: a house has at most ' + Citizens.HOUSE_MAX + ' residents)' : '') + '. Rooms: ' + h.kinds.join(', ') + '.');
        lines.push('Chests: ' + h.chests + (h.stock ? ' (' + h.stock + ')' : '') + '. Household money: ' + h.money + '.');
      }
    }
    if (c && c.kind === 'chest' && p) { const q = Citizens.chestKind(st, rooms, i).kind; lines.push(q === 'home' ? 'Belongs to the residents of this house.' : q === 'hall' ? "The town's store: happy, well supplied households donate meals here for people in need (no home, or no money)." : q === 'shop' ? 'A shop shelf: the courier stocks it from the warehouse; residents buy from it while the shopkeeper is on the job.' : q === 'warehouse' ? 'A warehouse shelf: the courier buys the surplus of the workplaces and brings it here; residents buy from it at base price + 30 %, and so do you: what you take costs the selling price from the treasury.' : 'A workplace store: meals from it are sold for ' + Citizens.MEAL_PRICE + '; farm and kitchen put their goods here.'); }
    if (c && c.kind === 'chest') lines.push('Holds ' + (Stock.text(st, [i]) || 'nothing') + ' (' + Stock.total(st, i) + ' of ' + Stock.CAP + ').');
    const buttons = [];
    if (c && p && Citizens.JOBS[c.kind]) {
      const j = Citizens.JOBS[c.kind], worker = people().find((q) => q.job === i), r0 = roomOf(x, y);
      lines.push(capital(j.name) + ' (' + j.from + ':00-' + j.to + ':00): ' + (worker ? worker.name : 'nobody yet') + '.');
      if (!worker) lines.push(j.outdoor ? (r0 ? 'This block has to stand in the open, not in a room.' : 'Waits for an adult without a job.') : !r0 || r0.needsDoor ? 'Needs a closed room with a door.' : j.needs && !r0.items[j.needs] ? 'Needs a ' + j.needs + ' in the same room.' : 'Waits for an adult without a job.');
      if (c.kind === 'farm') { const gr = Crops.growing(st, i), all = Crops.forBiome(Crops.farmBiome(st, i)); lines.push(gr.crop == null ? gr.why : 'Grows ' + Crops.NAMES[gr.crop].toLowerCase() + (gr.why ? ' - ' + gr.why : ' (3 an hour).') + ' This land allows: ' + all.map((q) => Crops.NAMES[q].toLowerCase()).join(', ') + '.'); if (all.length > 1) buttons.push({ label: 'Next crop: ' + Crops.NAMES[all[(all.indexOf(gr.crop) + 1) % all.length]], act: 'farmcrop' }); }
      if (['farm', 'kitchen', 'lumberjack', 'miner', ...Object.keys(Goods.STATIONS)].includes(c.kind)) lines.push(Stock.nearest(st, rooms, i, () => true) == null ? 'No chest within ' + Stock.RANGE + ' tiles: nothing is stored.' : 'Stores in the nearest chest.');
    }
    const h = !thing ? Goods.harvestInfo(st, i) : null;
    if (!thing && st.land.tree[i]) lines.push((st.chop[i] ? 'Marked for felling. ' : '') + 'Fell it yourself (button), or mark it with Demolish for the builder.');
    if (h && h.why) lines.push(h.why);
    else if (h) { lines.push('Gives ' + h.n + ' ' + Goods.name(h.good).toLowerCase() + (DIGS_LEFT(h, i) || '') + '.'); buttons.push({ label: h.verb + ': ' + h.n + ' ' + Goods.name(h.good).toLowerCase(), act: 'collect' }); }
    if (!thing && !st.floors[0].cells[i]) { // ground: a path, snow or leaves
      const lv = Ground.pathAt(st, i), cv = Ground.coverAt(st, i, inRoomTest);
      if (lv != null) { lines.push(Ground.PATHS[lv].name + ': walking x' + Ground.PATHS[lv].speed + ' (residents prefer paths, unless the way round is much longer).'); buttons.push({ label: 'Remove path', act: 'rmpath' }); }
      if (cv) { lines.push((cv === 'snow' ? 'Snow lies here: walking is slowed to ' + Ground.SNOW_SLOWDOWN * 100 + ' %' : 'Fallen leaves lie here: walking is slowed to ' + Ground.LEAF_SLOWDOWN * 100 + ' %') + '. Whoever walks over it clears it' + (cv === 'snow' ? ' (until it snows again).' : '.')); buttons.push({ label: 'Clear it', act: 'sweep', arg: 1 }, { label: 'Clear 3 x 3', act: 'sweep', arg: 3 }); }
    }
    if (c && c.kind === 'chest' && p && Goods.isStore(st, rooms, i)) buttons.push({ label: 'Put in what you carry', act: 'putall', off: !Object.keys(Goods.me(st).inv).length }, { label: 'Take everything', act: 'takeall', off: !Stock.total(st, i) });
    const station = c && !p ? null : c && Goods.STATIONS[c.kind];
    if (station && c.kind === 'blacksmith') lines.push('Tools worn out so far: ' + (st.broken || 0) + '. Every use wears a tool (a tree felled, an hour of mining); a better tool lasts longer and works faster.');
    const recs = station ? Goods.recipesAt(st, c.kind, i) : [];
    if (c && p && Herding.HUTS[c.kind]) lines.push(...Herding.info(st, rooms, i));
    if (c && p && c.kind === 'fisherman') lines.push(...Fishing.info(st, rooms, i));
    if (c && p && c.kind === 'florist') lines.push('Picks up to ' + Dyeing.FLOWERS_PER_HOUR + ' wild flowers an hour within ' + Dyeing.FLOWER_RADIUS + ' tiles (poppy, dandelion, cornflower, daisy; orchid, hibiscus, heliconia, bromeliad in the rainforest) into a store. The dyer uses them as pigments. Picked so far: ' + ((st.florists && st.florists[i]) || 0) + '.');
    if (c && p && Warehouse.isShop(st, i)) lines.push('Purse: ' + Math.floor(Warehouse.purseOf(st, i).money) + ' coins (the workshop pays for the inputs the courier brings from the warehouse, and is paid when the courier buys its product; the treasury gave ' + Warehouse.PURSE_START + ' to start).');
    if (c && p && c.kind === 'warehouse') lines.push(...Warehouse.info(st, rooms, i));
    if (c && p && c.kind === 'shop') lines.push(...Warehouse.shopInfo(st, rooms, i));
    if (c && p && c.kind === 'laundry') lines.push(...Laundry.info(st, rooms, i));
    if (c && p && c.kind === 'dyer') lines.push('Dyes 3 wool with 1 pigment: flower POWDER (flowers from the florist wilt in 6 days; the dyer grinds them into powder, which keeps 360 days, whenever he has nothing more urgent) or a mineral (coal = black, iron ore = brown, gold ore = gold, diamond = teal). Weavers of level 2 and 3 sew coloured, trimmed and embroidered clothes from it.');
    if (c && p && c.kind === 'beekeeper') { lines.push(...Beekeeping.info(st, rooms, i)); buttons.push({ label: 'Collects: ' + Beekeeping.apiary(st, i).collect + ' (change)', act: 'beecollect' }); }
    if (c && p && (c.kind === 'hospital' || c.kind === 'alchemist')) lines.push(...Healing.info(st, rooms, i));
    if (c && p && c.kind === 'planter') { lines.push(...Planting.info(st, i)); Planting.fields(st, i).forEach((q, k) => buttons.push({ label: 'Field ' + (k + 1) + ': ' + (q ? Planting.PLANT_NAMES[q] : 'empty') + ' (change)', act: 'planterfield', arg: k })); }
    if (c && p && Goods.LEVELED[c.kind]) { const lv = Goods.levelOf(st, i), later = station ? station.recipes.filter((q) => (q.level || 1) === lv + 1) : [], cost = Goods.upgradeCost(lv, st);
      lines.push('Level ' + lv + ' of ' + Goods.MAX_LEVEL + (lv < Goods.MAX_LEVEL ? '. Level ' + (lv + 1) + ' costs ' + Goods.list(cost) + (later.length ? ' and unlocks ' + later.map((q) => Goods.name(Object.keys(q.to)[0]).toLowerCase()).join(', ') : c.kind === 'planter' ? ' and adds one more field' : c.kind === 'house' ? ' and its residents expect more: a missing toilet makes them sadder, from level 3 poor or repeated food too' : c.kind === 'beekeeper' ? ' and adds ' + Beekeeping.HIVES_PER_LEVEL + ' more hives' : Herding.HUTS[c.kind] ? ' and lets him keep ' + Herding.PER_LEVEL + ' more adults' : ' (no new recipe yet: they come with the goods they need: sugar, honey, cocoa)') + '.' : '.'));
      if (lv < Goods.MAX_LEVEL) buttons.push({ label: 'Upgrade to level ' + (lv + 1), act: 'upgrade', off: !st.creative && Object.entries(cost).some(([g, n]) => Goods.have(st, g) < n) }); }
    const split = Dyeing.cardSplit(recs);
    if (split.coloured.length) lines.push('Coloured clothes: ' + split.coloured.length + ' recipes (3 dyed wool -> 1 garment, one per colour and level); give them as an ORDER below or let the weaver make them by himself from the dyed wool in the stores.');
    if (station) for (const r of split.shown) {
      const n = Goods.canCraft(st, c.kind, r.id);
      const tool = Goods.TOOLS[Object.keys(r.to)[0]];
      lines.push((tool ? Goods.name(Object.keys(r.to)[0]) + ' (lasts ' + tool.uses + ' uses, works x' + tool.speed + '): ' : '') + Goods.list(r.from) + ' -> ' + Goods.list(r.to) + '. In your bag: ' + Goods.list(Object.fromEntries(Object.keys(r.from).map((g) => [g, Goods.have(st, g)]))) + '.');
      buttons.push({ label: 'Craft 1', act: 'craft', arg: { s: c.kind, id: r.id, n: 1 }, off: n < 1 }, { label: 'Craft all' + (n ? ' (' + n + ')' : ''), act: 'craft', arg: { s: c.kind, id: r.id, n: 'all' }, off: n < 1 });
    }
    if (station && p && recs.length) { // ORDERS (bills) as in RimWorld: what the worker makes, how many, in this order
      const bl = Goods.billsOf(st, i), pk = picked || {}, rec = recs[(pk.rec || 0) % recs.length], good = Object.keys(rec.to)[0], amt = BILL_AMOUNTS[(pk.amt || 0) % BILL_AMOUNTS.length];
      lines.push(bl.length ? 'Orders (done from the top): ' + bl.map((b, k) => (k + 1) + ') ' + Goods.billText(b)).join('; ') + '.' : st.billed && st.billed[i] ? 'No orders: this block stands idle.' : 'No orders yet: the worker makes whatever he can. Add an order to choose what and how much.');
      if (recs.length > 1) buttons.push({ label: 'Order for: ' + Goods.name(good) + ' (next)', act: 'billrec' });
      buttons.push({ label: 'Amount: ' + amt + ' (next)', act: 'billamt' }, { label: 'Add: ' + amt + ' times', act: 'bill', arg: { good, mode: 'times', n: amt } }, { label: 'Add: until ' + amt + ' in stock', act: 'bill', arg: { good, mode: 'until', n: amt } }, { label: 'Add: forever', act: 'bill', arg: { good, mode: 'forever', n: 0 } });
      bl.forEach((b, k) => buttons.push({ label: (k + 1) + ') ' + (b.paused ? 'Resume' : 'Pause'), act: 'billpause', arg: k }, { label: (k + 1) + ') Remove', act: 'billdel', arg: k }));
      if (st.billed && st.billed[i]) buttons.push({ label: 'Back to automatic', act: 'billclear' });
    }
    const rm = roomOf(x, y); if (rm) lines.push(roomText(rm)); else if (!thing) lines.push('In the ' + World.BIOMES[st.land.biome[i]] + '.');
    return { title, lines, buttons };
  }
  const BILL_AMOUNTS = [1, 5, 10, 20, 50];
  const DIGS_LEFT = (h, i) => h.verb === 'Mine' ? ' (' + (3 - ((st.mined && st.mined[i]) || 0) - 1) + ' more after that)' : '';
  const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  let cardText = '';
  function renderCard() {
    const box = document.getElementById('card'), d = cardData();
    if (!d) { picked = null; box.hidden = true; cardText = ''; return; }
    box.hidden = false;
    const text = JSON.stringify(d); if (text === cardText) return;
    cardText = text; box.textContent = '';
    const head = el(box, 'div', null, 'phead'); el(head, 'b', d.title); el(head, 'button', 'Close').onclick = unpick;
    for (const line of d.lines) el(box, 'p', line);
    if (d.buttons && d.buttons.length) { const row = el(box, 'div', null, 'cardbtns'); for (const b of d.buttons) { const bt = el(row, 'button', b.label); bt.disabled = !!b.off; bt.style.margin = '3px 5px 2px 0'; bt.onclick = () => cardAct(b.act, b.arg); } }
  }
  function cardAct(act, arg) { // the buttons of a card
    const low = (g) => Goods.name(g).toLowerCase();
    if (act === 'give') { const n = Goods.give(st, arg); showHint(n ? 'Handed ' + n + ' ' + low(arg) + ' to the builder.' : 'Nothing to hand over.'); }
    else if (act === 'givechest' && picked) { const n = Goods.giveChest(st, rooms, picked.chest, arg); showHint(n ? 'Put ' + n + ' ' + low(arg) + ' into the chest.' : 'Nothing to add.'); }
    else if (act === 'putall' && picked && picked.tile != null) { const n = Goods.putAll(st, picked.tile); showHint(n ? 'You put ' + n + ' goods into the store.' : 'Nothing fits.'); }
    else if (act === 'takeall' && picked && picked.tile != null) { const n = Goods.takeAll(st, picked.tile, rooms); showHint(n ? 'You take ' + n + ' goods into your bag.' : 'The store is empty.'); }
    else if (act === 'collect' && picked && picked.tile != null) { const r = Goods.harvest(st, picked.tile); showHint(r.why || 'You collect ' + r.n + ' ' + low(r.good) + '.'); }
    else if (act === 'craft') { const made = Goods.craft(st, arg.s, arg.id, arg.n), r = Goods.STATIONS[arg.s].recipes.find((q) => q.id === arg.id); showHint(made ? 'Made ' + Goods.list(Object.fromEntries(Object.entries(r.to).map(([g, k]) => [g, k * made]))) + '.' : 'You lack the goods.'); }
    else if (act === 'sweep' && picked && picked.tile != null) { let n = 0; const r = (arg - 1) / 2, cx = picked.tile % W, cy = Math.floor(picked.tile / W); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (cx + dx >= 0 && cy + dy >= 0 && cx + dx < W && cy + dy < H && Ground.clear(st, (cy + dy) * W + cx + dx, inRoomTest)) n++; showHint(n ? 'Cleared ' + n + ' tile' + (n > 1 ? 's' : '') + '.' : 'Nothing to clear.'); }
    else if (act === 'rmpath' && picked && picked.tile != null) { Ground.removePath(st, picked.tile); showHint('Path removed.'); }
    else if (act === 'farmcrop' && picked && picked.tile != null) { const all = Crops.forBiome(Crops.farmBiome(st, picked.tile)), cur = Crops.cropOf(st, picked.tile), nx = all[(all.indexOf(cur) + 1) % all.length]; Crops.setCrop(st, picked.tile, nx); showHint('The farm now grows ' + Crops.NAMES[nx].toLowerCase() + '.'); }
    else if (act === 'upgrade' && picked && picked.tile != null) { const c = fl().cells[picked.tile], r = c && Goods.upgrade(st, picked.tile, c.kind); showHint(r.why || 'The ' + c.kind + ' is now level ' + r.level + '.'); }
    else if (act === 'beecollect' && picked && picked.tile != null) { const w = Beekeeping.cycleCollect(st, picked.tile); showHint('The beekeeper now collects ' + (w === 'honey' ? 'honey (needs glass)' : w === 'candle' ? 'candles' : 'honeycomb') + '.'); }
    else if (act === 'planterfield' && picked && picked.tile != null) Planting.cycle(st, picked.tile, arg);
    else if (act === 'billrec' && picked) picked.rec = (picked.rec || 0) + 1;
    else if (act === 'billamt' && picked) picked.amt = (picked.amt || 0) + 1;
    else if (act === 'bill' && picked && picked.tile != null) { const c = fl().cells[picked.tile], b = c && Goods.addBill(st, picked.tile, c.kind, arg.good, arg.mode, arg.n); showHint(b ? 'Order added: ' + Goods.billText(b) + '.' : 'No more than ' + Goods.MAX_BILLS + ' orders.'); }
    else if (act === 'billpause' && picked && picked.tile != null) Goods.pauseBill(st, picked.tile, arg);
    else if (act === 'billdel' && picked && picked.tile != null) Goods.removeBill(st, picked.tile, arg);
    else if (act === 'billclear' && picked && picked.tile != null) { Goods.clearBills(st, picked.tile); showHint('Back to automatic: the worker makes whatever he can.'); }
    else if (act === 'tuning') { if (st.creative) picked = { tuning: arg || '' }; else showHint('Tuning needs creative mode.'); }
    else if (act === 'tunestep' && st.creative) { Tuning.step(st, arg.k, arg.d); }
    else if (act === 'tuningreset' && st.creative) { const n = Tuning.reset(st, arg || null); showHint(n ? n + ' numbers back to their defaults.' : 'Nothing was changed.'); }
    else if (act === 'tuningbag') picked = { bag: true };
    else if (act === 'creative') { st.creative = !st.creative; showHint('Creative mode ' + (st.creative ? 'on: what the builder lacks is simply added.' : 'off: what the builder lacks is taken from your bag.')); }
    cardText = ''; refresh();
  }
  // the numbers at the left: what the builder lacks, one little picture with its number per good
  let needsText = '';
  function renderNeeds() {
    const box = document.getElementById('needs'), n = Goods.needs(st), sn = Goods.stockNeeds(st, rooms), text = JSON.stringify([n, sn]) + (picked && picked.need) + (picked && picked.chest);
    if (text === needsText) return;
    needsText = text; box.textContent = '';
    for (const [g, k] of Object.entries(n)) {
      const b = el(box, 'button', null, picked && picked.need === g ? 'on' : ''); b.title = Goods.name(g) + ': the builder lacks ' + k;
      const pic = Art.sprite('g_' + g, { t: 0 }), c = document.createElement('canvas'); c.width = 36; c.height = 36;
      if (pic) { const gx = c.getContext('2d'); gx.imageSmoothingEnabled = false; gx.drawImage(pic, 18 - pic.width, 18 - pic.height, pic.width * 2, pic.height * 2); }
      b.appendChild(c); el(b, 'span', k);
      b.onclick = () => { picked = { need: g }; cardText = ''; renderCard(); needsText = ''; renderNeeds(); };
    }
    for (const w of sn) { // a chest that lacks meals (Town Hall) or grain (kitchen)
      const b = el(box, 'button', null, picked && picked.chest === w.chest && picked.need === w.good ? 'on' : ''); b.title = Goods.name(w.good) + ': a chest lacks ' + w.n;
      const pic = Art.sprite('g_' + w.good, { t: 0 }), c = document.createElement('canvas'); c.width = 36; c.height = 36;
      if (pic) { const gx = c.getContext('2d'); gx.imageSmoothingEnabled = false; gx.drawImage(pic, 18 - pic.width, 18 - pic.height, pic.width * 2, pic.height * 2); }
      b.appendChild(c); el(b, 'span', w.n);
      b.onclick = () => { picked = { need: w.good, chest: w.chest }; cardText = ''; renderCard(); needsText = ''; renderNeeds(); };
    }
  }
  function drawPicked() { // a gold frame round what is selected
    if (!picked || picked.need || picked.bag) return;
    let x, y;
    if (picked.tile != null) { x = picked.tile % W; y = Math.floor(picked.tile / W); } else { const o = picked.builder ? st.builder : people().find((q) => q.id === picked.person); if (!o) return; x = o.x; y = o.y; }
    const px = Math.round(ox + x * cs), py = Math.round(oy + y * cs), bed = picked.tile != null && isBedCell(fl().cells[picked.tile] || fl().plan[picked.tile]), top = bed ? py - cs : py, h = bed ? 2 * cs : cs;
    ctx.strokeStyle = '#2c180c'; ctx.lineWidth = 4; ctx.strokeRect(px, top, cs, h);
    ctx.strokeStyle = '#ffd860'; ctx.lineWidth = 2; ctx.strokeRect(px, top, cs, h);
  }

  // -------- choosing a tool; clicking the chosen one again goes back to Select
  function choose(t) {
    tool = t; document.querySelectorAll('.toolbtn').forEach((b) => b.classList.toggle('on', b.dataset.tool === t.id));
    if (t !== SELECT) unpick();
  }

  // -------- input: look around with Select, two fingers, the right or middle mouse button, the wheel and the keys
  const fingers = new Map(); // pointer id -> last position
  let drag = null, pinch = null, waiting = null; // drag: looking around; waiting: a finger that has not drawn yet (a second one may follow)
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const middle = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  const flush = () => { if (!waiting) return; const e = waiting.e; clearTimeout(waiting.timer); waiting = null; drawing = true; paint(e, true); };
  canvas.addEventListener('pointerdown', (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ }
    fingers.set(e.pointerId, pos(e));
    if (fingers.size === 2) { if (waiting) { clearTimeout(waiting.timer); waiting = null; } drawing = false; carry = null; drag = null; pinch = middle(); return; }
    if (e.button === 1 || e.button === 2 || tool.look) { drag = Object.assign(pos(e), { far: 0, e, tap: tool.look && !e.button, back: e.button === 2 }); return; }
    if (e.pointerType === 'touch') { waiting = { e, timer: setTimeout(flush, 90) }; return; }
    drawing = true; paint(e, true);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, pos(e));
    if (pinch && fingers.size === 2) { // two fingers move the map; spreading or pinching them zooms
      const m = middle(); pan(m.x - pinch.x, m.y - pinch.y);
      if (m.d > pinch.d * 1.35) { zoom(1, m.x, m.y); pinch = m; } else if (m.d < pinch.d / 1.35) { zoom(-1, m.x, m.y); pinch = m; } else { pinch.x = m.x; pinch.y = m.y; }
      return;
    }
    if (drag) { const p = pos(e); drag.far += Math.hypot(p.x - drag.x, p.y - drag.y); pan(p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; return; }
    flush();
    if (drawing) paint(e);
  });
  const lift = (e) => { fingers.delete(e.pointerId); if (!fingers.size) pinch = null; };
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); zoom(e.deltaY < 0 ? 1 : -1, p.x, p.y); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { choose(SELECT); unpick(); return; }
    const d = { ArrowLeft: [1, 0], a: [1, 0], ArrowRight: [-1, 0], d: [-1, 0], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] }[e.key];
    if (d && e.target.tagName !== 'INPUT') { e.preventDefault(); pan(d[0] * cs * 2, d[1] * cs * 2); }
  });
  function drop() { // the carried piece is let go
    const c = carry; carry = null;
    if (!c) return;
    if (!Builder.move(st, 0, c.from, c.x, c.y)) showHint('No room there.'); else refresh();
  }
  canvas.addEventListener('pointerup', (e) => {
    const was = pinch; lift(e);
    if (drag) { if (drag.tap && drag.far < 6) paint(drag.e, true); else if (drag.back && drag.far < 6) { choose(SELECT); unpick(); } drag = null; return; }
    if (was) return;
    flush();
    if (drawing && carry) { paint(e, false); drop(); }
    carry = null; drawing = false;
  });
  canvas.addEventListener('pointercancel', (e) => { lift(e); if (waiting) { clearTimeout(waiting.timer); waiting = null; } drag = null; drawing = false; carry = null; });

  function setHour(h) {
    hour = ((h % 24) + 24) % 24;
    const sl = document.getElementById('hour'); if (sl) sl.value = hour;
    const hh = document.getElementById('hh'); if (hh) hh.textContent = String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor((hour % 1) * 60)).padStart(2, '0') + ' ' + Weather.SEASONS[Weather.seasonOf(st)] + ', ' + Weather.nameOf(st, weatherBiome());
    document.querySelectorAll('.timebtn').forEach((x) => x.classList.toggle('on', Math.abs(PRESET[x.dataset.t] - hour) < 0.01));
  }
  let tab = 'house', group = 'Blocks'; // which part of the menu is open
  function showMenu() {
    document.querySelectorAll('.tabbtn').forEach((b) => b.classList.toggle('open', b.dataset.tab === tab));
    document.querySelectorAll('.groupbtn').forEach((b) => b.classList.toggle('open', b.textContent === group));
    document.getElementById('groups').style.visibility = tab === 'house' ? 'hidden' : 'visible'; // (keeps its height: the map does not move)
    document.querySelectorAll('#items .toolbtn').forEach((b) => { b.style.display = b.dataset.menu === (tab === 'house' ? 'house' : group) ? '' : 'none'; });
    const rules = tab === 'furniture' ? GROUP_INFO[group] : null, info = document.getElementById('blockinfo'); info.hidden = !rules;
    if (rules && info.dataset.g !== group) { info.textContent = ''; info.dataset.g = group; for (const [name, text] of rules) { const line = document.createElement('div'); const b = document.createElement('b'); b.textContent = name + ': '; line.appendChild(b); line.appendChild(document.createTextNode(text)); info.appendChild(line); } }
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
      const b = button(t.nav ? document.getElementById('nav') : t.menu ? items : tabs, t.label, 'toolbtn' + (t === tool ? ' on' : ''), () => choose(tool === t ? SELECT : t));
      b.dataset.tool = t.id;
      if (t.menu) { b.dataset.menu = t.menu; b.prepend(icon(t.id)); }
    });
    const nav = document.getElementById('nav');
    button(nav, '+', 'navbtn', () => zoom(1)).title = 'zoom in';
    button(nav, '−', 'navbtn', () => zoom(-1)).title = 'zoom out';
    button(nav, 'Map', 'navbtn', () => openMap(document.getElementById('mapbox').hidden));
    button(nav, 'Bag', 'navbtn', () => { picked = { bag: true }; cardText = ''; renderCard(); });
    button(nav, 'Home', 'navbtn', () => { const h = homeSpot(); lookAt(h[0], h[1]); });
    document.getElementById('mapclose').onclick = () => openMap(false);
    const mc = document.getElementById('mapc');
    mc.addEventListener('pointerdown', (e) => { const r = mc.getBoundingClientRect(); lookAt(Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)); openMap(false); });
    showMenu();
  }
  // the middle of what has been built, else the start
  function homeSpot() {
    let sx = 0, sy = 0, n = 0;
    // the building nearest to the middle of all of them (so that Home never lands in the empty country between two villages)
    const f = fl(), list = Object.keys(f.cells).map(Number).filter((i) => f.cells[i] && f.cells[i].t !== 'bridge');
    for (const i of list) { sx += i % W; sy += Math.floor(i / W); n++; }
    if (!n) return [World.START.x, World.START.y];
    sx /= n; sy /= n;
    let near = list[0], best = Infinity;
    for (const i of list) { const d = Math.hypot(i % W - sx, Math.floor(i / W) - sy); if (d < best) { best = d; near = i; } }
    return best < 8 ? [Math.round(sx), Math.round(sy)] : [near % W, Math.floor(near / W)];
  }
  const MAP_COLORS = { [World.SEA]: [30, 60, 110], [World.SHALLOW]: [50, 100, 160], [World.RIVER]: [72, 150, 220], [World.LAKE]: [72, 150, 220], [World.ICE]: [196, 228, 244], [World.SAND]: [230, 212, 150], [World.DIRT]: [160, 120, 80], [World.SNOWFIELD]: [244, 248, 251], [World.ROCK]: [128, 118, 106], [World.PEAK]: [220, 224, 230] };
  const MAP_W = 512, MAP_H = 384, PER = W / MAP_W; // one dot of the map stands for PER x PER tiles
  let mapPicture = null, mapSeed = null;
  function landPicture() { // the land as seen from high above, from one tile out of every square (made once per world)
    if (mapPicture && mapSeed === st.world.seed) return mapPicture;
    const c = document.createElement('canvas'); c.width = MAP_W; c.height = MAP_H;
    const g = c.getContext('2d'), im = g.createImageData(MAP_W, MAP_H);
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = World.column(st.world.seed, Math.floor((x + 0.5) * PER), Math.floor((y + 0.5) * PER));
      let col = MAP_COLORS[t.ground];
      if (!col) { const n = parseInt(World.tintColour(t.tint).slice(1), 16); col = [n >> 16, (n >> 8) & 255, n & 255]; }
      if (t.tree) col = [col[0] * 0.5, col[1] * 0.62, col[2] * 0.5];
      im.data.set([col[0], col[1], col[2], 255], (y * MAP_W + x) * 4);
    }
    g.putImageData(im, 0, 0);
    mapSeed = st.world.seed; mapPicture = c;
    return c;
  }
  function openMap(show) {
    const box = document.getElementById('mapbox'); box.hidden = !show;
    if (!show) return;
    const g = document.getElementById('mapc').getContext('2d'), f = fl();
    g.drawImage(landPicture(), 0, 0);
    g.fillStyle = '#e13c32';
    for (const key of Object.keys(f.cells)) { const i = +key; if (f.cells[i]) g.fillRect(Math.floor(i % W / PER), Math.floor(Math.floor(i / W) / PER), 2, 2); }
    g.fillStyle = '#ffe030'; g.fillRect(Math.round(st.builder.x / PER) - 1, Math.round(st.builder.y / PER) - 1, 3, 3);
    g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(-ox / cs / PER + 0.5, -oy / cs / PER + 0.5, Math.max(3, cw / cs / PER), Math.max(3, ch / cs / PER));
    g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 3;
    for (const n of World.REGION_NAMES) { const [fx, fy, b] = World.SITES[n], label = ['Temperate', 'Desert', 'Rainforest', 'Tundra', 'Snow'][b], tx = Math.max(32, Math.min(MAP_W - 32, fx * MAP_W)), ty = Math.max(14, fy * MAP_H); g.strokeText(label, tx, ty); g.fillText(label, tx, ty); }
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
    document.getElementById('build').onclick = () => { Builder.build(st); choose(SELECT); refresh(); };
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
    document.getElementById('reset').onclick = () => { if (confirm('Start a new game? Your buildings and residents are removed.')) { st = freshGame(); st.builder.sleeps = true; Population.init(st); Population.setClock(st, hour); lookAt(World.START.x, World.START.y); document.getElementById('panel').hidden = true; picked = null; choose(SELECT); refresh(); } };
  }

  function liveOn(dt, passed) { // residents, guests and everything that happens by the hour
    const said = Population.update(st, rooms, dt, hour, passed);
    st.hour = hour;
    if (st.lightChanged) { st.lightChanged = false; refresh(); }
    if (said.length) showHint(said.join(' '));
    else if (residentsLine() !== residentsText) updateInfo();
    else { renderPanel(); renderCard(); }
  }
  function jumpTo(h) { setHour(h); Population.setClock(st, hour); st.hour = hour; } // set by hand: no hours pass
  let last = performance.now(), fetchIn = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    const before = hour;
    if (playing) setHour(hour + dt / HOUR_SECONDS);
    liveOn(dt, playing ? dt / HOUR_SECONDS : 0); // (moving the slider does not count as time passing)
    if ((saveIn -= dt) <= 0) { saveIn = 5; save(); }
    const was = Builder.pending(st).length, stuck = st.stuck || 0, waiting = st.unaffordable || 0;
    if (!st.builder.resting) Builder.step(st, dt, inRoomTest); // (at night he sleeps)
    for (const e of st.events) if (e.cell && e.cell.t === 'item') pops[e.i] = clock;
    const changed = st.events.length > 0;
    st.events.length = 0;
    if (changed || Builder.pending(st).length !== was || (st.stuck || 0) !== stuck || (st.unaffordable || 0) !== waiting) refresh();
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
  buildUi(); layout(); { const h = homeSpot(); lookAt(h[0], h[1]); } refresh();
  const themeName = new URLSearchParams(location.search).get('theme');
  if (themeName) Art.loadTheme('themes/' + themeName + '/theme.json').catch(() => { /* no such theme: default look */ });
  requestAnimationFrame(frame);
  window.__game = { Goods, cardAct, info: updateInfo, cam, lookAt, zoom, openMap, get rooms() { return rooms; }, setPlaying, live(hours) { for (let n = 0; n < Math.round(hours * HOUR_SECONDS / 0.05); n++) { setHour(hour + 0.05 / HOUR_SECONDS); liveOn(0.05, 0.05 / HOUR_SECONDS); } refresh(); render(); }, seeThrough, rugShift, geometry() { return { cs, ox, oy }; }, get st() { return st; }, setMode(m) { jumpTo(PRESET[m]); }, setHour: jumpTo, get hour() { return hour; }, shadeOf, isSide, darkness, sunBeam, setTool(id) { choose(TOOLS.find((t) => t.id === id)); }, get tool() { return tool.id; }, get picked() { return picked; }, refresh, get clock() { return clock; }, advance(sec) { const n = Math.ceil(sec / 0.05); for (let i = 0; i < n; i++) { Builder.step(st, 0.05); clock += 0.05; for (const e of st.events) if (e.cell && e.cell.t === 'item') pops[e.i] = clock; st.events.length = 0; } refresh(); render(); } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
