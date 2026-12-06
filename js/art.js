// ART: every picture of the game goes through here, so the graphics can be exchanged later (own or bought).
// Default: PIXEL ART made in code (own designs, license free): every sprite is built from single pixels on a 16 x 16 tile (taller sprites are 16 wide and stand on the bottom edge of their tile),
// then scaled up WITHOUT smoothing so that the pixels stay sharp. A THEME replaces single sprites with images:
//   themes/<name>/theme.json  =  { "name": "...", "sprites": { "bed": {"src": "bed.png", "tiles": [1, 1.25]} } }
// The image is drawn `tiles[0]` tiles wide and `tiles[1]` tiles high, standing on the bottom edge of its tile (draw it with imageSmoothing off, so pixel art stays crisp). Sprites that the theme does not
// know stay in the default look. Sprite ids: floor grass wall wall_low window window_low door bed chair table stove bookshelf plant rug lamp
// nightstand wardrobe tub stool bench armchair counter sink barrel chest candle fireplace vase clock builder.
(function (root) {
  const theme = { name: 'default', sprites: {} };
  const IDS = ['floor', 'grass', 'wall', 'wall_low', 'window', 'window_low', 'door', 'bed', 'chair', 'table', 'stove', 'bookshelf', 'plant', 'rug', 'lamp', 'house', 'farm', 'kitchen', 'townhall', 'tavernbar', 'nightstand', 'wardrobe', 'tub', 'stool', 'bench', 'armchair', 'counter', 'sink', 'barrel', 'chest', 'candle', 'fireplace', 'vase', 'clock', 'builder', 'sawmill', 'glassblower', 'smeltery', 'weaver', 'lumberjack', 'miner', 'blacksmith', 'baker', 'shepherd', 'cowboy', 'chickenherder', 'swineherder', 'planter', 'beekeeper', 'hospital', 'alchemist', 'fisherman', 'dyer', 'florist', 'laundry', 'warehouse', 'shop', 'toilet', 'shower'];
  const TILE = 16;           // pixels of the default art per tile
  const WALL_PX = 14;        // a tall wall is this many pixels higher than its tile
  const LOW_PX = 4;          // the low (cutaway) wall

  function shade(hex, k) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1); }

  // ------------------------------------------------------------------ themes
  function setTheme(t) { theme.name = (t && t.name) || 'default'; theme.sprites = (t && t.sprites) || {}; }
  function themed(id) { const s = theme.sprites[id]; return s && s.img ? s : null; }
  function loadTheme(url) { // browser only: reads theme.json and its pictures (single images, or cells cut from one sheet)
    return fetch(url).then((r) => r.json()).then((j) => {
      const base = url.replace(/[^/]*$/, '');
      const load = (src) => new Promise((res) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null); img.src = base + src; });
      const sheetP = j.sheet ? load(j.sheet.src) : Promise.resolve(null);
      return sheetP.then((sheet) => {
        const T = (j.sheet && j.sheet.tile) || 16, M = (j.sheet && j.sheet.margin) || 0, sprites = {};
        return Promise.all(Object.keys(j.sprites || {}).map((id) => {
          const d = j.sprites[id], tiles = d.tiles || [1, 1];
          if (d.cells && sheet) { // [col, row, tileY (, tileX)] cut from the sheet and stacked
            const c = document.createElement('canvas'); c.width = T * tiles[0]; c.height = T * tiles[1];
            const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
            for (const [col, row, ty, tx] of d.cells) g.drawImage(sheet, col * (T + M), row * (T + M), T, T, (tx || 0) * T, ty * T, T, T);
            sprites[id] = { img: c, tiles }; return null;
          }
          if (d.src) return load(d.src).then((img) => { if (img) sprites[id] = { img, tiles }; }); // a missing picture: that sprite stays in the default look
          return null;
        })).then(() => { setTheme({ name: j.name, sprites }); return theme.name; });
      });
    });
  }
  function setSpriteImage(id, img, tiles) { theme.sprites[id] = { img, tiles: tiles || [1, 1] }; } // (for tests and tools)

  // ------------------------------------------------------------------ pixel helpers
  const rn = (x, y, s) => (((x * 73856093) ^ (y * 19349663) ^ ((s || 1) * 83492791)) >>> 0) % 1000 / 1000; // deterministic noise 0..1
  function mk(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    fn((x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
    return c;
  }
  function px(c, x, y, col) { const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  // a 1 pixel dark outline around everything that is drawn (the classic pixel art look); only outside the shapes
  function outline(c, col) {
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), a = im.data, src = new Uint8ClampedArray(a);
    const n = parseInt(col.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4; if (src[i + 3] > 0) continue;
      const nb = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && src[(yy * w + xx) * 4 + 3] > 0;
      if (nb(x - 1, y) || nb(x + 1, y) || nb(x, y - 1) || nb(x, y + 1)) { a[i] = R; a[i + 1] = G; a[i + 2] = B; a[i + 3] = 255; }
    }
    g.putImageData(im, 0, 0); return c;
  }
  const OL = '#1e100a';

  // ------------------------------------------------------------------ the sprites (all original, drawn pixel by pixel)
  const WOOD = { d: '#3f220f', m: '#6d3c1a', l: '#8f5626', h: '#bd7c38' };

  function grassTile(v) {
    return mk(16, 16, (r) => {
      r(0, 0, 16, 16, '#78c24e');
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const q = rn(x, y, 3 + v); if (q > 0.86) r(x, y, 1, 1, '#5fa83e'); else if (q < 0.07) r(x, y, 1, 1, '#92d862'); }
      const t = [[3, 4], [11, 9], [7, 13]]; // a few grass tufts (a dark V of 3 pixels)
      for (const [x, y] of t.slice(0, 2 + (v % 2))) { r(x, y, 1, 2, '#4f9434'); r(x + 2, y, 1, 2, '#4f9434'); r(x + 1, y + 1, 1, 1, '#4f9434'); }
      if (v === 2) { r(12, 3, 1, 1, '#fff6b0'); r(11, 3, 1, 1, '#ffffff'); r(13, 3, 1, 1, '#ffffff'); r(12, 2, 1, 1, '#ffffff'); r(12, 4, 1, 1, '#ffffff'); }
    });
  }
  function floorTile() { // planks laid slantwise (the pattern repeats every 16 pixels both ways)
    return mk(16, 16, (r) => {
      const tones = ['#82491f', '#7c451d', '#874e22', '#7e471e'];
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = (x + y) % 16, p = Math.floor(d / 4), in_ = d % 4, along = (x - y + 32) % 16;
        let col = tones[p];
        if (in_ === 3) col = '#603414'; else if (in_ === 0) col = shade(col, 0.06);
        if (along === (p * 6 + 2) % 16 && in_ !== 3) col = '#603414';                         // where a plank ends
        else if (in_ === 2 && rn(along, p, 7) > 0.84) col = shade(tones[p], -0.08);            // grain
        r(x, y, 1, 1, col);
      }
    });
  }
  // a wall of rounded field stones under a heavy top. h = pixels above the ground square + 16 (the rows repeat every 16 pixels)
  const MORTAR = '#6a4c38';
  function brickWall(h) {
    return mk(16, h, (r) => {
      const tones = ['#a98666', '#a07e60', '#b18e6c', '#987658'];
      r(0, 0, 16, h, MORTAR);
      for (let top = 5; top < h; top += 4) {
        const band = ((top - 5) / 4) % 4, widths = [[6, 5, 5], [4, 7, 5], [5, 5, 6], [7, 4, 5]][band];
        let x = -[0, 3, 1, 4][band];
        for (let k = 0; k < 5 && x < 16; k++) {
          const w = widths[k % 3], tone = tones[Math.floor(rn(k % 3, band, 5) * 4)];
          for (let yy = 0; yy < 3 && top + yy < h; yy++) for (let xx = 0; xx < w - 1; xx++) {
            if ((xx === 0 || xx === w - 2) && (yy === 0 || yy === 2)) continue;                // round corners
            r((x + xx + 16) % 16, top + yy, 1, 1, yy === 0 ? shade(tone, 0.15) : yy === 2 ? shade(tone, -0.14) : tone);
          }
          x += w;
        }
      }
      r(0, 0, 16, 5, '#c9a478'); r(0, 0, 16, 1, '#2c1a10'); r(0, 1, 16, 1, '#e8c898'); r(0, 4, 16, 1, '#3a2418'); // the top of the wall
      for (let x = 1; x < 16; x += 5) r(x, 2, 3, 1, '#b8946a');
      r(0, h - 3, 16, 3, 'rgba(15,8,5,0.35)');                                                 // shade at the foot
    });
  }
  function windowOn(wall, lit, small) {
    const c = document.createElement('canvas'); c.width = 16; c.height = wall.height; c.getContext('2d').drawImage(wall, 0, 0);
    const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const y0 = small ? 8 : 9, h = small ? 8 : 14, sky = lit ? ['#ffe58a', '#f0b43a'] : ['#a9e0e4', '#4f93a8'];
    r(2, y0 - 1, 12, h + 2, '#1e100a'); r(3, y0, 10, h, WOOD.m); r(3, y0, 10, 1, WOOD.h); r(4, y0 + 1, 8, h - 2, sky[0]); // frame + glass
    r(4, y0 + Math.floor(h / 2), 8, Math.ceil(h / 2) - 1, sky[1]);                             // darker lower half
    r(7, y0 + 1, 2, h - 2, WOOD.d); r(4, y0 + Math.floor(h / 2) - 1, 8, 1, WOOD.d);              // mullions
    r(5, y0 + 2, 1, 2, '#eaffff'); r(6, y0 + 2, 1, 1, '#eaffff');                               // a shine
    r(1, y0 + h, 14, 2, '#c39a72'); r(1, y0 + h + 1, 14, 1, '#5a3c2b');                          // sill
    return c;
  }
  function doorSprite() {
    const wall = brickWall(16 + LOW_PX + 4), c = document.createElement('canvas'); c.width = 16; c.height = wall.height;
    const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    g.drawImage(wall, 0, 0);
    r(1, 0, 14, c.height, '#1e100a'); r(2, 1, 12, c.height - 1, WOOD.d); r(3, 2, 10, c.height - 2, WOOD.m);  // frame + door
    r(3, 2, 1, 1, WOOD.d); r(12, 2, 1, 1, WOOD.d);                                              // rounded top corners
    for (let x = 5; x < 13; x += 3) { r(x, 3, 1, c.height - 3, WOOD.d); r(x + 1, 3, 1, c.height - 3, WOOD.l); }
    for (const y of [6, c.height - 7]) { r(3, y, 10, 2, '#2c2a2e'); r(3, y, 10, 1, '#6a6670'); r(4, y, 1, 1, '#b8b4c0'); r(11, y, 1, 1, '#b8b4c0'); } // iron bands
    r(10, Math.floor(c.height / 2), 2, 2, '#e8b43a'); r(10, Math.floor(c.height / 2), 1, 1, '#fff0a0'); // handle
    return c;
  }

  // A left/right wall: the inside face of the wall is seen (darker than the front walls, which face the light), no windows or doors. The tall picture stacks cell after cell into one tall wall; only the first cell has a cap (cap = nothing solid north of it).
  function sideFace(kind, cap, g0, g1) { // g0 / g1: how dark (percent) the picture is at its top / bottom edge: the wall is lighter towards the top
    const c = document.createElement('canvas'); c.width = 16; c.height = 30;
    const g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    g.drawImage(brickWall(cap ? 30 : 46), 0, cap ? 0 : -16);
    const gr = g.createLinearGradient(0, 0, 0, 30); gr.addColorStop(0, 'rgba(25,12,8,' + g0 / 100 + ')'); gr.addColorStop(1, 'rgba(25,12,8,' + g1 / 100 + ')'); g.fillStyle = gr; g.fillRect(0, cap ? 5 : 0, 16, cap ? 25 : 30); // in the shade (the top of the wall stays light)
    const from = cap ? 5 : 0; r(0, from, 2, 30 - from, 'rgba(255,240,210,0.18)'); r(14, from, 2, 30 - from, 'rgba(20,10,30,0.25)');  // the corner towards the room is lit, the far one dark
    return c;
  }
  // A DOOR IN A SIDE WALL: the doorway seen edge-on - a wooden frame round the opening, the floor of the room showing through (darker
  // further in), the open leaf standing along one post
  // (the wall piece south of it covers the lower half of the picture, so the doorway is made to show in its upper 16 rows)
  function sideDoor(cap, g0, g1) {
    const c = sideFace('wall', cap, g0, g1), g = c.getContext('2d'), r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    r(0, 2, 16, 28, '#1e100a');                                                         // the opening with its dark edge
    g.save(); g.beginPath(); g.rect(3, 6, 10, 24); g.clip(); g.drawImage(floorTile(), 0, 6); g.drawImage(floorTile(), 0, 22); g.restore();
    const gr = g.createLinearGradient(0, 6, 0, 16); gr.addColorStop(0, 'rgba(15,8,5,0.5)'); gr.addColorStop(1, 'rgba(15,8,5,0)'); g.fillStyle = gr; g.fillRect(3, 6, 10, 10);
    r(1, 2, 14, 3, WOOD.l); r(1, 2, 14, 1, WOOD.h); r(1, 5, 14, 1, WOOD.d);              // lintel
    r(1, 5, 3, 25, WOOD.m); r(1, 5, 1, 25, WOOD.l); r(12, 5, 3, 25, WOOD.m); r(14, 5, 1, 25, WOOD.d); // posts
    r(4, 6, 2, 24, WOOD.d); r(4, 6, 1, 24, WOOD.m); r(5, 11, 1, 2, '#e8b43a');           // the open door leaf, edge-on, with its handle
    return c;
  }
  // a bed is two tiles long (the head is drawn on the tile north of the one it stands on): headboard, two pillows, blanket, footboard
  function bedSprite() {
    return outline(mk(16, 32, (r) => {                                                                                       // exactly two tiles: it never reaches into the wall
      r(1, 1, 14, 7, WOOD.m); r(1, 1, 14, 1, WOOD.h); r(1, 7, 14, 1, WOOD.d); r(2, 2, 12, 4, WOOD.l); r(2, 2, 12, 1, WOOD.h);   // headboard
      r(2, 8, 12, 19, '#f4f0e6');                                                                                            // mattress
      r(3, 9, 5, 5, '#ffffff'); r(3, 13, 5, 1, '#cfcabc'); r(9, 9, 5, 5, '#ffffff'); r(9, 13, 5, 1, '#cfcabc'); r(3, 9, 5, 1, '#fffef8'); // two pillows
      r(2, 15, 12, 12, '#e0566a'); r(2, 15, 12, 1, '#f58a98'); r(2, 26, 12, 1, '#a8344a');                                    // blanket
      r(2, 15, 12, 3, '#fff2f2'); r(2, 17, 12, 1, '#ffd6dc');                                                                 // the folded sheet
      for (let y = 19; y < 25; y += 4) for (let x = 2 + (y % 8 === 3 ? 2 : 0); x < 14; x += 4) r(x, y, 2, 2, '#f58a98');        // checks
      r(1, 27, 14, 4, WOOD.m); r(1, 27, 14, 1, WOOD.h); r(1, 30, 14, 1, WOOD.d); r(2, 28, 12, 1, WOOD.l);                       // footboard
    }), OL);
  }
  // a chair seen from the front (default), from the side facing east / west, or from behind (face 'n')
  function chairSprite(face) {
    if (face === 'e' || face === 'w') {
      const c = outline(mk(16, 20, (r) => {
        r(3, 1, 3, 13, WOOD.m); r(3, 1, 3, 1, WOOD.h); r(3, 1, 1, 13, WOOD.l); r(5, 3, 1, 9, WOOD.d);                 // back post with the backrest
        r(3, 10, 10, 3, WOOD.l); r(3, 10, 10, 1, WOOD.h); r(3, 12, 10, 1, WOOD.d);                                  // seat in profile
        r(3, 13, 2, 6, WOOD.m); r(11, 13, 2, 6, WOOD.m); r(3, 13, 1, 6, WOOD.l);                                    // legs
      }), OL);
      if (face === 'e') return c;
      const f = mk(16, 20, () => {}), g = f.getContext('2d'); g.translate(16, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); return f;
    }
    if (face === 'n') return outline(mk(16, 20, (r) => {                                                              // from behind: the big back
      r(4, 1, 8, 11, WOOD.m); r(4, 1, 8, 1, WOOD.h); r(5, 3, 1, 8, WOOD.d); r(8, 3, 1, 8, WOOD.d); r(10, 3, 1, 8, WOOD.d); r(4, 11, 8, 1, WOOD.d);
      r(3, 12, 10, 2, WOOD.l); r(3, 13, 10, 1, WOOD.d); r(3, 14, 2, 5, WOOD.m); r(11, 14, 2, 5, WOOD.m);
    }), OL);
    return outline(mk(16, 20, (r) => {
      r(4, 1, 8, 9, WOOD.m); r(4, 1, 8, 1, WOOD.h); r(5, 3, 1, 6, WOOD.d); r(8, 3, 1, 6, WOOD.d); r(10, 3, 1, 6, WOOD.d); r(4, 9, 8, 1, WOOD.d); // back with slats
      r(3, 10, 10, 4, WOOD.l); r(3, 10, 10, 1, WOOD.h); r(3, 13, 10, 1, WOOD.d);                                  // seat
      r(3, 14, 2, 5, WOOD.m); r(11, 14, 2, 5, WOOD.m); r(3, 14, 1, 5, WOOD.l); r(11, 14, 1, 5, WOOD.l);           // legs
    }), OL);
  }
  function tableSprite() {
    return outline(mk(16, 18, (r) => {
      r(1, 4, 14, 5, WOOD.l); r(1, 4, 14, 1, WOOD.h); r(1, 8, 14, 1, WOOD.d); r(3, 6, 4, 1, WOOD.m); r(9, 5, 3, 1, WOOD.m); // top with grain
      r(2, 9, 12, 2, WOOD.m); r(2, 10, 12, 1, WOOD.d);                                                               // apron
      r(2, 11, 2, 6, WOOD.m); r(12, 11, 2, 6, WOOD.m); r(2, 11, 1, 6, WOOD.l);
      r(6, 2, 4, 2, '#f4f0e6'); r(6, 3, 4, 1, '#bdb8a8'); r(7, 1, 2, 1, '#e8a23a');                                    // a bowl with something in it
    }), OL);
  }
  // a kitchen range: enamel body, hob with two burners and a pot, knobs, oven door with a window (and a glowing fire inside)
  function stoveSprite(frame) {
    return outline(mk(16, 21, (r) => {
      r(1, 8, 14, 12, '#e9e5da'); r(1, 8, 14, 1, '#ffffff'); r(1, 19, 14, 1, '#b5b0a2'); r(14, 9, 1, 10, '#cfcabb'); r(1, 9, 1, 10, '#f6f3ea'); // enamel body
      r(1, 4, 14, 5, '#3c4048'); r(1, 4, 14, 1, '#6a707a'); r(1, 8, 14, 1, '#25272c');                                                       // hob plate
      r(2, 5, 5, 3, '#1e2024'); r(3, 6, 3, 1, '#8a3a2a'); r(9, 5, 5, 3, '#1e2024'); r(10, 6, 3, 1, '#c0502a');                                // burners
      r(9, 1, 5, 4, '#8a8f98'); r(9, 1, 5, 1, '#c9ced6'); r(14, 2, 1, 1, '#5c6068'); r(8, 2, 1, 1, '#5c6068');                                 // pot with lid and handles
      if (frame % 2) { r(11, 0, 1, 1, '#ffffff'); } else { r(10, 0, 1, 1, '#ffffff'); }                                                      // steam
      r(3, 10, 2, 2, '#8a8f98'); r(7, 10, 2, 2, '#8a8f98'); r(11, 10, 2, 2, '#8a8f98'); r(3, 10, 2, 1, '#c9ced6'); r(7, 10, 2, 1, '#c9ced6'); r(11, 10, 2, 1, '#c9ced6'); // knobs
      r(3, 13, 10, 6, '#9fa4af'); r(4, 14, 8, 4, '#1b1d22'); r(4, 14, 8, 1, '#0e0f12');                                                       // oven door with window
      r(5, 16, 6, 2, frame % 2 ? '#ff9a3a' : '#ff7a2a'); r(6, 17, 4, 1, '#ffe070');                                                           // fire inside
      r(3, 12, 10, 1, '#c9ced6'); r(2, 20, 2, 1, '#6a6558'); r(12, 20, 2, 1, '#6a6558');                                                      // handle bar, feet
    }), OL);
  }
  function bookshelfSprite() {
    return outline(mk(16, 34, (r) => {
      r(1, 1, 14, 32, WOOD.m); r(1, 1, 14, 1, WOOD.h); r(1, 32, 14, 1, WOOD.d);
      r(2, 3, 12, 28, '#3b2616');
      const cols = ['#d4574d', '#4f86d6', '#5fb36a', '#e2b43e', '#9b5fd6', '#e8e0cc', '#d6803a'];
      for (let s = 0; s < 3; s++) {
        const y0 = 4 + s * 9;
        let x = 3;
        while (x < 13) { const w = 1 + Math.floor(rn(x, s, 9) * 2.2), hgt = 6 + Math.floor(rn(x, s, 11) * 3), col = cols[Math.floor(rn(x, s, 13) * cols.length)]; if (x + w > 13) break; r(x, y0 + 7 - hgt + 1, w, hgt, col); r(x, y0 + 7 - hgt + 1, w, 1, shade(col, 0.35)); x += w; }
        r(2, y0 + 8, 12, 1, WOOD.l); r(2, y0 + 9, 12, 1, WOOD.d);                                                 // shelf board
      }
    }), OL);
  }
  function plantSprite() {
    return outline(mk(16, 22, (r) => {
      r(4, 13, 8, 8, '#c4643c'); r(3, 12, 10, 3, '#d9784a'); r(3, 12, 10, 1, '#f0996c'); r(4, 20, 8, 1, '#8a3f22'); r(5, 15, 1, 5, '#e08a5e'); // terracotta pot
      r(4, 12, 8, 1, '#4a3322');                                                                                  // soil
      r(8, 6, 1, 6, '#2f7d3a');
      const leaf = (x, y, w, h, c1, c2) => { r(x, y, w, h, c1); r(x, y, w, 1, c2); };
      leaf(4, 7, 4, 2, '#3fa24a', '#6fcf6a'); leaf(9, 5, 4, 2, '#3fa24a', '#6fcf6a'); leaf(3, 4, 3, 2, '#2f8a3c', '#5cc060'); leaf(10, 8, 4, 2, '#2f8a3c', '#5cc060'); leaf(7, 2, 3, 3, '#46b052', '#7fdc78');
    }), OL);
  }
  function rugSprite() {
    return mk(16, 16, (r) => {
      r(1, 5, 14, 8, '#7a3a6e'); r(0, 6, 16, 6, '#7a3a6e'); r(2, 6, 12, 6, '#c8689c');                              // blocky oval border + field
      r(4, 7, 8, 4, '#e8a6c8'); r(7, 8, 2, 2, '#fff0f6');                                                          // inner pattern
      for (let x = 2; x < 14; x += 3) { r(x, 6, 1, 1, '#f4c6dc'); r(x + 1, 11, 1, 1, '#f4c6dc'); }
      r(1, 13, 14, 1, 'rgba(60,40,30,0.25)');
    });
  }
  function lampSprite() {
    return outline(mk(16, 34, (r) => {
      r(7, 11, 2, 19, '#8a6a2e'); r(7, 11, 1, 19, '#c9a24a'); r(4, 30, 8, 3, '#6f5424'); r(4, 30, 8, 1, '#a88438');      // pole + base
      r(3, 3, 10, 8, '#f4c542'); r(4, 2, 8, 1, '#f4c542'); r(2, 9, 12, 2, '#d9a62a'); r(3, 3, 10, 1, '#fff0a0');         // shade
      r(6, 5, 4, 4, '#fff6c4'); r(7, 6, 2, 2, '#ffffff');                                                              // the bulb
    }), OL);
  }
  const STONE = { d: '#6f6a62', m: '#98928a', l: '#bcb6ac', h: '#dcd7cc' };
  const MORE = {
    nightstand: () => outline(mk(16, 17, (r) => {
      r(2, 5, 12, 3, WOOD.l); r(2, 5, 12, 1, WOOD.h); r(3, 8, 10, 7, WOOD.m); r(4, 9, 8, 3, WOOD.l); r(4, 11, 8, 1, WOOD.d); r(7, 10, 2, 1, '#f2c84b');
      r(3, 15, 2, 1, WOOD.d); r(11, 15, 2, 1, WOOD.d);
      r(8, 2, 5, 2, '#4f86d6'); r(8, 3, 5, 1, '#f4f0e6'); r(4, 2, 2, 3, '#bfeaff'); r(4, 2, 2, 1, '#ffffff');                  // a book and a glass
    }), OL),
    wardrobe: () => outline(mk(16, 31, (r) => {
      r(1, 1, 14, 3, WOOD.l); r(1, 1, 14, 1, WOOD.h); r(2, 4, 12, 24, WOOD.m); r(1, 27, 14, 2, WOOD.d); r(2, 29, 2, 1, WOOD.d); r(12, 29, 2, 1, WOOD.d);
      r(3, 6, 4, 19, WOOD.l); r(9, 6, 4, 19, WOOD.l); r(3, 6, 4, 1, WOOD.h); r(9, 6, 4, 1, WOOD.h); r(8, 4, 1, 23, WOOD.d);
      r(6, 15, 1, 3, '#f2c84b'); r(10, 15, 1, 3, '#f2c84b');
    }), OL),
    toilet: () => outline(mk(16, 18, (r) => { // a cistern, a seat and a bowl
      r(4, 1, 8, 6, '#e8edf0'); r(4, 1, 8, 1, '#ffffff'); r(10, 3, 2, 1, '#9aa0aa'); r(3, 8, 10, 3, '#f4f6f8'); r(3, 8, 10, 1, '#ffffff'); r(4, 9, 8, 1, '#c9d2d9'); r(5, 11, 6, 4, '#e8edf0'); r(4, 15, 8, 2, '#d6dde4'); r(6, 15, 4, 1, '#aab4bd');
    }), OL),
    shower: () => outline(mk(16, 22, (r) => { // a pipe with a rose, falling water and a drain tray
      r(11, 1, 2, 17, '#9aa0aa'); r(4, 2, 9, 2, '#9aa0aa'); r(3, 4, 4, 2, '#c9ced6'); for (const [x, y] of [[3, 7], [5, 9], [4, 11], [6, 8], [5, 13], [3, 12]]) r(x, y, 1, 2, '#7cc4ee');
      r(1, 18, 14, 3, '#d6dde4'); r(1, 18, 14, 1, '#f4f6f8'); r(5, 19, 5, 1, '#9aa0aa');
    }), OL),
    tub: () => outline(mk(16, 18, (r) => {
      r(1, 6, 14, 3, '#f4f6f8'); r(1, 6, 14, 1, '#ffffff'); r(2, 9, 12, 5, '#d6dde4'); r(3, 14, 10, 1, '#aab4bd'); r(3, 7, 10, 2, '#7cc4ee');
      r(4, 6, 2, 1, '#ffffff'); r(7, 5, 3, 2, '#ffffff'); r(11, 6, 1, 1, '#ffffff'); r(12, 2, 1, 4, '#9aa0aa'); r(10, 2, 3, 1, '#c9ced6'); // foam and tap
      r(3, 15, 2, 2, '#c9a24a'); r(11, 15, 2, 2, '#c9a24a');                                                                     // brass feet
    }), OL),
    stool: () => outline(mk(16, 14, (r) => {
      r(4, 4, 8, 3, WOOD.l); r(4, 4, 8, 1, WOOD.h); r(4, 6, 8, 1, WOOD.d); r(5, 7, 2, 6, WOOD.m); r(9, 7, 2, 6, WOOD.m); r(7, 9, 2, 1, WOOD.d);
    }), OL),
    bench: () => outline(mk(16, 16, (r) => {
      r(1, 2, 14, 3, WOOD.m); r(1, 2, 14, 1, WOOD.h); r(2, 5, 2, 3, WOOD.d); r(12, 5, 2, 3, WOOD.d); r(1, 8, 14, 3, WOOD.l); r(1, 8, 14, 1, WOOD.h); r(1, 10, 14, 1, WOOD.d);
      r(2, 11, 2, 4, WOOD.m); r(12, 11, 2, 4, WOOD.m);
    }), OL),
    armchair: () => outline(mk(16, 20, (r) => {
      r(3, 2, 10, 10, '#3f8f6a'); r(3, 2, 10, 1, '#6fbf96'); r(5, 4, 6, 6, '#4ca87c'); r(7, 6, 2, 2, '#35795a');                 // high back
      r(1, 9, 3, 8, '#35795a'); r(12, 9, 3, 8, '#35795a'); r(1, 9, 3, 2, '#6fbf96'); r(12, 9, 3, 2, '#6fbf96');                 // arms
      r(4, 12, 8, 3, '#63c595'); r(4, 15, 8, 2, '#2c654b'); r(2, 17, 2, 2, WOOD.d); r(12, 17, 2, 2, WOOD.d);
    }), OL),
    counter: () => outline(mk(16, 18, (r) => {
      r(1, 4, 14, 4, STONE.l); r(1, 4, 14, 1, STONE.h); r(1, 7, 14, 1, STONE.d); r(1, 8, 14, 9, WOOD.m); r(2, 9, 5, 7, WOOD.l); r(9, 9, 5, 7, WOOD.l);
      r(5, 12, 1, 2, '#f2c84b'); r(10, 12, 1, 2, '#f2c84b');
      r(3, 3, 5, 2, '#d99a4a'); r(3, 3, 5, 1, '#f0c078'); r(10, 2, 3, 3, '#d4574d'); r(11, 1, 1, 1, '#3fa24a');                  // bread and an apple
    }), OL),
    sink: () => outline(mk(16, 20, (r) => {
      r(1, 6, 14, 4, STONE.l); r(1, 6, 14, 1, STONE.h); r(4, 7, 8, 2, '#7cc4ee'); r(4, 7, 8, 1, '#4f8fb8'); r(1, 10, 14, 9, WOOD.m); r(2, 11, 5, 7, WOOD.l); r(9, 11, 5, 7, WOOD.l);
      r(5, 14, 1, 2, '#f2c84b'); r(10, 14, 1, 2, '#f2c84b'); r(7, 2, 2, 5, '#9aa0aa'); r(7, 2, 5, 1, '#c9ced6'); r(11, 3, 1, 2, '#9aa0aa'); // pump spout
    }), OL),
    barrel: () => outline(mk(16, 20, (r) => {
      r(4, 2, 8, 3, WOOD.l); r(4, 2, 8, 1, WOOD.h); r(3, 4, 10, 14, WOOD.m); r(2, 7, 12, 8, WOOD.m); r(4, 18, 8, 1, WOOD.d);
      for (let x = 5; x < 12; x += 3) r(x, 5, 1, 13, WOOD.d); r(4, 6, 1, 11, WOOD.l); r(2, 7, 12, 2, '#5c6068'); r(2, 13, 12, 2, '#5c6068'); r(2, 7, 12, 1, '#8a8f98');
      r(7, 16, 2, 2, '#f2c84b');
    }), OL),
    chest: () => outline(mk(16, 15, (r) => {
      r(2, 2, 12, 2, WOOD.l); r(2, 2, 12, 1, WOOD.h); r(1, 4, 14, 3, WOOD.m); r(1, 7, 14, 7, WOOD.m); r(1, 7, 14, 1, WOOD.d);
      r(3, 2, 2, 12, '#5c6068'); r(11, 2, 2, 12, '#5c6068'); r(3, 2, 2, 1, '#8a8f98'); r(11, 2, 2, 1, '#8a8f98'); r(7, 6, 2, 4, '#f2c84b'); r(7, 8, 2, 1, '#6f5424');
    }), OL),
    candle: (frame) => outline(mk(16, 22, (r) => {
      r(5, 19, 6, 2, '#c9a24a'); r(5, 19, 6, 1, '#f2d878'); r(7, 11, 2, 8, '#c9a24a'); r(5, 10, 6, 2, '#a88438'); r(6, 5, 4, 5, '#fff6e0'); r(9, 6, 1, 4, '#d8cfb4');
      r(7, frame ? 1 : 2, 2, frame ? 4 : 3, '#ff9a3a'); r(7, 3, 2, 2, '#ffe070'); r(7, 4, 1, 1, '#ffffff');
    }), OL),
    fireplace: (frame) => outline(mk(16, 28, (r) => {
      r(3, 1, 10, 9, STONE.m); r(3, 1, 10, 1, STONE.h); r(1, 10, 14, 3, STONE.l); r(1, 10, 14, 1, STONE.h); r(1, 13, 14, 14, STONE.m);
      for (let y = 4; y < 27; y += 4) r(y > 10 ? 1 : 3, y, y > 10 ? 14 : 10, 1, STONE.d);
      r(3, 16, 10, 11, '#231a14'); r(4, 15, 8, 1, '#231a14');
      r(4, 24, 8, 2, '#6e4222'); r(5, frame ? 19 : 20, 3, frame ? 5 : 4, '#ff7a2a'); r(8, frame ? 21 : 18, 3, frame ? 3 : 6, '#ff9a3a'); r(6, 22, 4, 2, '#ffe070');
    }), OL),
    vase: () => outline(mk(16, 19, (r) => {
      r(5, 11, 6, 6, '#4f86d6'); r(6, 9, 4, 2, '#4f86d6'); r(5, 9, 6, 1, '#8cb4ee'); r(6, 12, 1, 4, '#8cb4ee'); r(5, 17, 6, 1, '#35609c');
      r(8, 5, 1, 4, '#2f7d3a'); r(5, 6, 1, 3, '#2f7d3a'); r(11, 6, 1, 3, '#2f7d3a');
      const flower = (x, y, c) => { r(x - 1, y, 3, 1, c); r(x, y - 1, 1, 3, c); r(x, y, 1, 1, '#fff6b0'); };
      flower(8, 3, '#e0566a'); flower(4, 5, '#f4f0e6'); flower(12, 5, '#9b5fd6');
    }), OL),
    clock: (frame) => outline(mk(16, 33, (r) => {
      r(4, 1, 8, 2, WOOD.h); r(3, 3, 10, 10, WOOD.m); r(5, 4, 6, 7, '#f4f0e6'); r(4, 5, 8, 5, '#f4f0e6'); r(8, 5, 1, 3, '#2a2a2a'); r(8, 7, 3, 1, '#2a2a2a');
      r(4, 13, 8, 16, WOOD.m); r(6, 15, 4, 11, '#3b2616'); r(frame ? 6 : 8, 22, 2, 2, '#f2c84b'); r(frame ? 7 : 8, 15, 1, 7, '#c9a24a');
      r(3, 29, 10, 3, WOOD.d); r(3, 29, 10, 1, WOOD.l); r(4, 14, 1, 14, WOOD.l);
    }), OL),
  };
  // the two work blocks: the desk of the Town Hall (map, papers, a banner) and the bar of a tavern (counter with a tap and mugs)
  Object.assign(MORE, {
    farm: () => outline(mk(16, 26, (r) => { // a plot of wheat with a scarecrow
      r(0, 17, 16, 8, '#6a4624'); r(0, 17, 16, 1, '#8a5e30'); for (const y of [19, 22]) r(0, y, 16, 1, '#4a301a');
      for (let x = 1; x < 16; x += 3) { r(x, 12, 1, 9, '#c9a24a'); r(x - 1, 10, 3, 3, '#e8c25a'); r(x, 9, 1, 2, '#f2d878'); }
      r(7, 2, 2, 17, WOOD.d); r(3, 7, 10, 2, WOOD.m); r(6, 0, 4, 4, '#e8c8a0'); r(5, 0, 6, 1, '#b8502e'); r(7, 1, 1, 1, '#23140e'); r(9, 1, 1, 1, '#23140e'); r(2, 8, 2, 4, '#4f86d6'); r(12, 8, 2, 4, '#4f86d6');
    }), OL),
    kitchen: () => outline(mk(16, 24, (r) => { // a cook's table with a pot on the fire, a loaf and a ladle
      r(1, 13, 14, 3, WOOD.l); r(1, 13, 14, 1, WOOD.h); r(2, 16, 12, 7, WOOD.m); r(2, 16, 1, 7, WOOD.l); r(13, 16, 1, 7, WOOD.d); r(2, 22, 12, 1, WOOD.d);
      r(3, 6, 7, 7, '#3c4048'); r(2, 7, 9, 2, '#5c6068'); r(3, 6, 7, 1, '#8a8f98'); r(4, 8, 5, 1, '#c97a3a'); r(5, 3, 1, 3, '#e8e4dc'); r(8, 2, 1, 4, '#e8e4dc'); // pot and steam
      r(11, 9, 4, 4, '#d99a4a'); r(11, 9, 4, 1, '#f0c070'); r(12, 10, 2, 1, '#b87a2e');                                                                         // a loaf
      r(1, 10, 1, 3, WOOD.d); r(0, 9, 3, 1, WOOD.d);                                                                                                          // ladle
    }), OL),
    house: () => outline(mk(16, 26, (r) => { // a signpost with a little house on its plaque
      r(7, 9, 2, 15, WOOD.d); r(7, 9, 1, 15, WOOD.m); r(4, 23, 8, 2, WOOD.d); r(4, 23, 8, 1, WOOD.m);
      r(1, 1, 14, 10, WOOD.m); r(1, 1, 14, 1, WOOD.h); r(1, 10, 14, 1, WOOD.d); r(2, 2, 1, 7, WOOD.l);
      r(7, 2, 2, 1, '#b8502e'); r(6, 3, 4, 1, '#b8502e'); r(5, 4, 6, 1, '#b8502e'); r(4, 5, 8, 1, '#8c3a22');
      r(5, 6, 6, 3, '#f4f0e6'); r(7, 7, 2, 2, WOOD.d); r(5, 6, 1, 1, '#4f86d6'); r(10, 6, 1, 1, '#4f86d6');
    }), OL),
    townhall: () => outline(mk(16, 28, (r) => {
      r(7, 1, 1, 14, WOOD.d); r(8, 2, 6, 7, '#4f86d6'); r(8, 9, 2, 2, '#4f86d6'); r(12, 9, 2, 2, '#4f86d6'); r(10, 4, 2, 3, '#f2c84b');          // banner
      r(1, 14, 14, 4, WOOD.l); r(1, 14, 14, 1, WOOD.h); r(2, 18, 12, 8, WOOD.m); r(3, 19, 4, 6, WOOD.d); r(9, 19, 4, 6, WOOD.d); r(2, 26, 2, 1, WOOD.d); r(12, 26, 2, 1, WOOD.d);
      r(2, 12, 6, 3, '#f4f0e6'); r(3, 13, 4, 1, '#bdb8a8'); r(10, 11, 2, 3, '#2a2a2a'); r(11, 9, 1, 2, '#f4f0e6');                                // paper, ink and quill
    }), OL),
    tavernbar: () => outline(mk(16, 22, (r) => {
      r(0, 9, 16, 4, WOOD.h); r(0, 12, 16, 1, WOOD.d); r(1, 13, 14, 8, WOOD.m); for (let x = 4; x < 15; x += 4) r(x, 13, 1, 8, WOOD.d); r(1, 18, 14, 1, '#c9a24a');
      r(2, 5, 3, 4, '#d99a4a'); r(2, 4, 3, 1, '#fff6e0'); r(5, 6, 1, 2, '#d99a4a'); r(8, 2, 2, 7, '#c9a24a'); r(6, 2, 4, 2, '#f2d878'); r(11, 6, 3, 3, '#d99a4a'); r(11, 5, 3, 1, '#fff6e0'); // mugs and the tap
    }), OL),
  });
  // the crafting blocks (the player crafts at them) and the little pictures of the goods (g_<good>: bag, needs, cards)
  Object.assign(MORE, {
    sawmill: () => outline(mk(16, 22, (r) => { // a log on a trestle with a big saw, planks beside it
      r(1, 15, 2, 6, WOOD.d); r(13, 15, 2, 6, WOOD.d); r(1, 14, 14, 2, WOOD.l); r(1, 14, 14, 1, WOOD.h);
      r(2, 8, 12, 6, WOOD.m); r(2, 8, 12, 1, WOOD.h); r(2, 13, 12, 1, WOOD.d); r(2, 9, 2, 4, '#c9935a'); r(3, 10, 1, 2, WOOD.d);
      r(5, 1, 1, 7, '#8f5626'); r(10, 1, 1, 7, '#8f5626'); r(5, 1, 6, 1, '#8f5626'); r(6, 3, 4, 5, '#b9bfc8'); r(6, 3, 4, 1, '#e8ecf0'); for (let x = 6; x < 10; x += 1) r(x, 8, 1, 1, x % 2 ? '#6f7680' : '#b9bfc8');
    }), OL),
    glassblower: () => outline(mk(16, 24, (r) => { // a small furnace with a glowing mouth, a blowpipe and a glass bottle
      r(1, 9, 14, 14, STONE.m); r(1, 9, 14, 2, STONE.h); r(1, 21, 14, 2, STONE.d); for (let y = 12; y < 22; y += 4) r(1, y, 14, 1, STONE.d);
      r(4, 13, 8, 7, '#2a1c14'); r(5, 15, 6, 5, '#ff8a2a'); r(6, 16, 4, 3, '#ffd060'); r(3, 7, 10, 2, STONE.l);
      r(6, 0, 4, 2, STONE.d); r(7, 2, 2, 5, STONE.d); r(11, 2, 1, 5, '#7a4a26'); r(10, 1, 3, 3, '#9fd8e8'); r(10, 1, 1, 1, '#e8fbff');
    }), OL),
    smeltery: () => outline(mk(16, 26, (r) => { // a tall furnace with a chimney, a fire and iron ingots in front
      r(3, 0, 5, 7, STONE.d); r(3, 0, 5, 1, STONE.m); r(1, 6, 14, 16, STONE.m); r(1, 6, 14, 2, STONE.h); for (let y = 10; y < 22; y += 4) r(1, y, 14, 1, STONE.d);
      r(4, 11, 8, 8, '#241410'); r(5, 13, 6, 6, '#ff6a1a'); r(6, 14, 4, 4, '#ffb040'); r(7, 15, 2, 2, '#fff0a0'); r(0, 22, 16, 3, STONE.l); r(0, 22, 16, 1, STONE.h);
      r(1, 21, 5, 2, '#aeb6c2'); r(1, 21, 5, 1, '#e8ecf2'); r(8, 21, 5, 2, '#9aa2b0'); r(8, 21, 5, 1, '#d4dae4');
    }), OL),
    // the herders: a little fenced pen on grass with the animal of the hut
    planter: () => outline(mk(16, 22, (r) => { // a bed of soil with sugar cane stalks and a few cacti
      r(0, 16, 16, 5, '#7a5a3a'); r(0, 16, 16, 1, '#9a7a52'); r(0, 19, 16, 1, '#5a4028');
      for (const x of [2, 5, 8]) { r(x, 4, 2, 13, '#9ac85a'); r(x, 4, 2, 1, '#c8e878'); r(x, 8, 2, 1, '#5a8a30'); r(x, 12, 2, 1, '#5a8a30'); r(x - 1, 3, 1, 3, '#6aa83a'); r(x + 2, 5, 1, 3, '#6aa83a'); }
      r(12, 9, 3, 8, '#4a9a4a'); r(10, 11, 2, 2, '#4a9a4a'); r(12, 8, 3, 1, '#6ac86a'); r(13, 7, 1, 1, '#e86a8a');
    }), OL),
    beekeeper: () => outline(mk(16, 20, (r) => { // two white hive boxes with straw roofs, a bee and a flower
      r(0, 17, 16, 2, '#6a8a3a'); r(1, 11, 6, 6, '#f2e8c8'); r(1, 10, 6, 2, '#d8b858'); r(1, 13, 6, 1, '#d8c898'); r(3, 14, 2, 2, '#3a2a18'); r(8, 8, 6, 9, '#f2e8c8'); r(8, 6, 6, 3, '#d8b858'); r(8, 12, 6, 1, '#d8c898'); r(10, 14, 2, 2, '#3a2a18');
      r(14, 3, 1, 1, '#f0c020'); r(13, 3, 1, 1, '#3a2a18'); r(0, 14, 1, 3, '#e86a8a');
    }), OL),
    fisherman: () => outline(mk(16, 20, (r) => { // a jetty over blue water with a rod and a line
      r(0, 10, 16, 9, '#3a78b8'); r(0, 10, 16, 1, '#6aa8d8'); r(3, 13, 3, 1, '#8ac0e8'); r(9, 15, 4, 1, '#8ac0e8'); r(0, 8, 8, 3, '#8a6a42'); r(0, 8, 8, 1, '#b08a58'); r(2, 11, 1, 3, '#6a4a2a'); r(6, 11, 1, 3, '#6a4a2a');
      r(2, 1, 1, 8, '#7a5a32'); r(3, 1, 8, 1, '#7a5a32'); r(11, 1, 1, 9, '#e8e8e8'); r(11, 10, 1, 2, '#c82a2a'); r(10, 12, 3, 1, '#c8c8d0');
    }), OL),
    hospital: () => outline(mk(16, 22, (r) => { // a white house with a red cross and a door
      r(1, 6, 14, 15, '#e8e4dc'); r(1, 6, 14, 2, '#c8c4bc'); r(0, 4, 16, 3, '#9a6a52'); r(6, 9, 4, 8, '#c82a2a'); r(4, 11, 8, 4, '#c82a2a'); r(6, 17, 4, 4, '#7a5a3a');
    }), OL),
    alchemist: () => outline(mk(16, 22, (r) => { // a table with a bubbling flask and a bottle of medicine
      r(1, 15, 14, 2, '#8a6a42'); r(2, 17, 2, 4, '#6a4a2a'); r(12, 17, 2, 4, '#6a4a2a'); r(3, 8, 6, 7, '#7ac8d8'); r(4, 5, 4, 3, '#cdeef4'); r(3, 8, 6, 2, '#c8f0f8'); r(5, 3, 1, 2, '#e8f8fc'); r(7, 2, 1, 2, '#e8f8fc'); r(11, 9, 3, 6, '#c8501a'); r(12, 7, 1, 2, '#8a6a42');
    }), OL),
    dyer: () => outline(mk(16, 22, (r) => { // a dye vat with coloured cloths drying on a line
      r(1, 3, 14, 1, '#7a5a38'); r(1, 3, 1, 8, '#7a5a38'); r(14, 3, 1, 8, '#7a5a38'); r(2, 4, 3, 6, '#c8453a'); r(6, 4, 3, 7, '#4a78c8'); r(10, 4, 3, 5, '#e6c23a');
      r(3, 13, 10, 7, '#6a4a2a'); r(3, 13, 10, 2, '#8a6a42'); r(4, 14, 8, 2, '#8a58b8'); r(3, 19, 10, 1, '#4a3018');
    }), OL),
    laundry: () => outline(mk(16, 22, (r) => { // a wooden tub with suds and a washing line
      r(1, 2, 14, 1, '#7a5a38'); r(1, 2, 1, 6, '#7a5a38'); r(14, 2, 1, 6, '#7a5a38'); r(3, 3, 3, 5, '#e8e4dc'); r(9, 3, 3, 4, '#c9b08a');
      r(2, 12, 12, 8, '#8a6a42'); r(2, 12, 12, 2, '#a8825a'); r(3, 11, 10, 2, '#f4f4f8'); r(4, 9, 3, 3, '#f4f4f8'); r(8, 10, 3, 2, '#f4f4f8'); r(2, 17, 12, 1, '#4a3018'); r(2, 20, 12, 1, '#4a3018');
    }), OL),
    warehouse: () => outline(mk(16, 22, (r) => { // a big wooden hall with a wide door, crates and a sack
      r(0, 5, 16, 3, '#7a4a32'); r(1, 8, 14, 13, '#a8825a'); r(1, 8, 14, 1, '#c8a278'); r(5, 12, 6, 9, '#4a3018'); r(8, 12, 1, 9, '#6a4a2a'); r(2, 17, 3, 3, '#c89a5a'); r(12, 17, 3, 3, '#c89a5a'); r(13, 14, 2, 3, '#e8e0c8');
    }), OL),
    shop: () => outline(mk(16, 22, (r) => { // a small shop: striped awning, window with goods, door
      r(0, 4, 16, 4, '#c8453a'); for (const x of [2, 6, 10, 14]) r(x, 4, 2, 4, '#f2eee4'); r(1, 8, 14, 13, '#c8a278'); r(2, 10, 7, 6, '#7ac8d8'); r(3, 13, 2, 3, '#e8c23a'); r(6, 12, 2, 4, '#c9b08a'); r(10, 11, 4, 10, '#6a4a2a'); r(12, 16, 1, 1, '#e8c23a');
    }), OL),
    florist: () => outline(mk(16, 22, (r) => { // a stand with buckets of flowers
      r(1, 14, 14, 2, '#8a6a42'); r(2, 16, 2, 5, '#6a4a2a'); r(12, 16, 2, 5, '#6a4a2a'); r(2, 11, 5, 4, '#a8825a'); r(9, 11, 5, 4, '#a8825a');
      for (const [x, y, c] of [[3, 7, '#d8402a'], [5, 5, '#f0d030'], [4, 9, '#f4f4f0'], [10, 6, '#4a6ad8'], [12, 8, '#f06a98'], [11, 4, '#a860c8']]) { r(x, y, 2, 2, c); r(x, y + 2, 1, 4, '#4a8a3a'); }
    }), OL),
    shepherd: () => outline(mk(16, 18, (r) => { pen(r); r(4, 7, 8, 5, '#f0f0ea'); r(5, 6, 6, 2, '#ffffff'); r(3, 8, 2, 3, '#f0f0ea'); r(11, 8, 2, 3, '#f0f0ea'); r(11, 5, 3, 3, '#3a3030'); r(5, 12, 1, 2, '#3a3030'); r(10, 12, 1, 2, '#3a3030'); }), OL),
    cowboy: () => outline(mk(16, 18, (r) => { pen(r); r(3, 7, 9, 5, '#f4f0e8'); r(5, 8, 3, 2, '#3a2a22'); r(9, 9, 2, 2, '#3a2a22'); r(11, 5, 3, 4, '#f4f0e8'); r(13, 5, 1, 1, '#e8c8c0'); r(11, 4, 1, 1, '#d8d0b0'); r(13, 4, 1, 1, '#d8d0b0'); r(4, 12, 1, 2, '#3a2a22'); r(10, 12, 1, 2, '#3a2a22'); }), OL),
    chickenherder: () => outline(mk(16, 18, (r) => { pen(r); r(5, 8, 6, 4, '#f6f2e8'); r(9, 5, 3, 4, '#f6f2e8'); r(10, 4, 2, 1, '#d82a1a'); r(12, 6, 2, 1, '#e8a020'); r(4, 9, 2, 2, '#e0dccc'); r(6, 12, 1, 2, '#e8a020'); r(9, 12, 1, 2, '#e8a020'); r(1, 13, 3, 2, '#f6f2e8'); }), OL),
    swineherder: () => outline(mk(16, 18, (r) => { pen(r); r(3, 8, 9, 5, '#e8a8a0'); r(11, 7, 3, 4, '#e8a8a0'); r(13, 9, 2, 2, '#d88880'); r(11, 6, 1, 1, '#d88880'); r(12, 8, 1, 1, '#3a2a22'); r(4, 13, 2, 2, '#e8a8a0'); r(9, 13, 2, 2, '#e8a8a0'); r(2, 9, 1, 2, '#d88880'); }), OL),
    baker: () => outline(mk(16, 22, (r) => { // a brick oven with a glowing mouth, a peel and loaves on top
      r(1, 8, 14, 13, '#9a6a52'); r(1, 8, 14, 2, '#b88268'); for (let y = 11; y < 21; y += 3) r(1, y, 14, 1, '#7a4e3a'); r(3, 4, 10, 5, '#b88268'); r(3, 4, 10, 1, '#d4a088'); r(6, 1, 4, 4, '#7a4e3a');
      r(4, 12, 8, 7, '#2a1a14'); r(5, 14, 6, 5, '#e8742a'); r(6, 15, 4, 3, '#f2c84a'); r(2, 20, 12, 1, '#5a3a2a');
      r(4, 6, 3, 2, '#c88a3a'); r(8, 6, 3, 2, '#c88a3a'); r(4, 6, 3, 1, '#e0a858'); r(8, 6, 3, 1, '#e0a858');
    }), OL),
    weaver: () => outline(mk(16, 24, (r) => { // a loom: frame, taut threads and a strip of cloth
      r(1, 1, 2, 22, WOOD.d); r(13, 1, 2, 22, WOOD.d); r(1, 1, 14, 2, WOOD.m); r(1, 1, 14, 1, WOOD.h); r(1, 20, 14, 3, WOOD.m); r(1, 22, 14, 1, WOOD.d);
      for (let x = 4; x < 13; x += 2) r(x, 3, 1, 12, '#efe6d0'); r(3, 15, 10, 4, '#b8502e'); r(3, 15, 10, 1, '#e08a6a'); for (let x = 3; x < 13; x += 3) r(x, 16, 1, 3, '#8c3a22'); r(3, 12, 10, 1, '#c9a24a');
    }), OL),
    lumberjack: () => outline(mk(16, 22, (r) => { // a chopping block with an axe, a stack of logs and a young tree
      r(0, 14, 16, 7, '#5a8a36'); r(0, 14, 16, 1, '#78b04a');
      r(1, 12, 7, 8, WOOD.m); r(1, 12, 7, 2, '#d9a868'); r(2, 13, 5, 1, WOOD.d); r(1, 19, 7, 1, WOOD.d);
      r(3, 4, 1, 9, WOOD.l); r(1, 3, 5, 3, '#aeb6c2'); r(1, 3, 5, 1, '#e8ecf2');
      r(9, 15, 6, 4, WOOD.l); r(9, 15, 6, 1, WOOD.h); r(10, 17, 4, 1, WOOD.d); r(9, 19, 6, 1, WOOD.d);
      r(12, 7, 1, 7, '#6a4222'); r(10, 5, 5, 3, '#3f8a3a'); r(11, 4, 3, 1, '#5ab04a'); r(10, 8, 3, 1, '#2f6a2c');
    }), OL),
    miner: () => outline(mk(16, 22, (r) => { // a mine mouth in a rock face, with a pickaxe and a cart of ore
      r(0, 3, 16, 17, STONE.m); r(0, 3, 16, 2, STONE.h); for (const y of [8, 13, 18]) r(0, y, 16, 1, STONE.d);
      r(4, 8, 8, 12, '#1c1410'); r(3, 9, 1, 11, WOOD.m); r(12, 9, 1, 11, WOOD.m); r(3, 7, 10, 2, WOOD.l); r(3, 7, 10, 1, WOOD.h);
      r(5, 15, 6, 4, '#5a5650'); r(5, 15, 6, 1, '#78726a'); r(6, 13, 2, 2, '#d8843a'); r(0, 20, 16, 1, WOOD.d);
      r(13, 11, 1, 8, WOOD.l); r(11, 10, 4, 1, '#8c919c'); r(11, 11, 1, 1, '#8c919c'); r(14, 11, 1, 1, '#8c919c');
    }), OL),
    blacksmith: () => outline(mk(16, 22, (r) => { // an anvil on a block, hammer and tongs, a glowing bit of iron
      r(2, 15, 12, 6, WOOD.m); r(2, 15, 12, 1, WOOD.h); r(2, 20, 12, 1, WOOD.d); r(4, 8, 9, 3, '#6f7680'); r(2, 9, 4, 2, '#6f7680'); r(4, 8, 9, 1, '#aeb6c2'); r(6, 11, 5, 4, '#555c66'); r(5, 14, 7, 1, '#555c66');
      r(7, 6, 4, 2, '#ff8a2a'); r(8, 6, 2, 1, '#ffd060'); r(13, 2, 1, 7, WOOD.l); r(11, 1, 5, 2, '#8c919c'); r(11, 1, 5, 1, '#d4d8e0');
    }), OL),
    g_axe: () => outline(mk(16, 16, (r) => { r(7, 3, 2, 11, WOOD.l); r(7, 3, 1, 11, WOOD.h); r(2, 2, 6, 5, '#aeb6c2'); r(2, 2, 6, 1, '#e8ecf2'); r(2, 6, 3, 1, '#7a8290'); }), OL),
    g_axe_stone: () => outline(mk(16, 16, (r) => { r(7, 3, 2, 11, WOOD.l); r(7, 3, 1, 11, WOOD.h); r(2, 2, 6, 5, STONE.m); r(2, 2, 6, 1, STONE.h); r(2, 6, 3, 1, STONE.d); }), OL),
    g_axe_iron: () => outline(mk(16, 16, (r) => { r(7, 3, 2, 11, WOOD.l); r(7, 3, 1, 11, WOOD.h); r(2, 2, 6, 5, '#c9d0da'); r(2, 2, 6, 1, '#ffffff'); r(2, 6, 3, 1, '#8f98a6'); }), OL),
    g_axe_gold: () => outline(mk(16, 16, (r) => { r(7, 3, 2, 11, WOOD.l); r(7, 3, 1, 11, WOOD.h); r(2, 2, 6, 5, '#e8b43a'); r(2, 2, 6, 1, '#ffe888'); r(2, 6, 3, 1, '#b8841e'); }), OL),
    g_axe_diamond: () => outline(mk(16, 16, (r) => { r(7, 3, 2, 11, WOOD.l); r(7, 3, 1, 11, WOOD.h); r(2, 2, 6, 5, '#4fd8e8'); r(2, 2, 6, 1, '#c8fbff'); r(2, 6, 3, 1, '#2a9fb4'); }), OL),
    g_pickaxe_gold: () => outline(mk(16, 16, (r) => { r(7, 4, 2, 10, WOOD.l); r(2, 3, 12, 2, '#e8b43a'); r(1, 4, 2, 2, '#e8b43a'); r(13, 4, 2, 2, '#e8b43a'); r(2, 3, 12, 1, '#ffe888'); }), OL),
    g_pickaxe_diamond: () => outline(mk(16, 16, (r) => { r(7, 4, 2, 10, WOOD.l); r(2, 3, 12, 2, '#4fd8e8'); r(1, 4, 2, 2, '#4fd8e8'); r(13, 4, 2, 2, '#4fd8e8'); r(2, 3, 12, 1, '#c8fbff'); }), OL),
    g_goldore: () => outline(mk(16, 16, (r) => { r(3, 5, 10, 8, '#5a5650'); r(4, 4, 7, 2, '#6f6a62'); r(3, 5, 3, 5, '#78726a'); r(10, 8, 3, 5, '#403c38'); for (const [x, y] of [[6, 7], [9, 6], [7, 10], [11, 10]]) r(x, y, 2, 2, '#f2c84b'); }), OL),
    g_gold: () => outline(mk(16, 16, (r) => { r(2, 7, 12, 6, '#e8b43a'); r(4, 5, 8, 3, '#f6d466'); r(4, 5, 8, 1, '#fff3b0'); r(2, 12, 12, 1, '#b8841e'); r(11, 8, 3, 4, '#c9962a'); }), OL),
    g_diamond: () => outline(mk(16, 16, (r) => { r(4, 4, 8, 3, '#7ee8f4'); r(2, 6, 12, 2, '#4fd8e8'); r(3, 8, 10, 2, '#38b8cc'); r(5, 10, 6, 2, '#2a9fb4'); r(7, 12, 2, 1, '#2a9fb4'); r(5, 4, 3, 1, '#ffffff'); r(4, 6, 2, 1, '#c8fbff'); }), OL),
    g_coal: () => outline(mk(16, 16, (r) => { r(3, 6, 10, 7, '#2a2a30'); r(4, 4, 7, 3, '#3a3a42'); r(4, 4, 7, 1, '#5a5a66'); r(3, 6, 3, 4, '#484852'); r(10, 9, 3, 4, '#1a1a1e'); r(7, 8, 2, 1, '#6a6a76'); }), OL),
    g_salt: () => outline(mk(16, 16, (r) => { r(3, 8, 10, 5, '#f0eee6'); r(5, 5, 6, 4, '#fbfaf5'); r(5, 5, 3, 1, '#ffffff'); r(3, 12, 10, 1, '#c8c4b8'); r(9, 9, 3, 2, '#dcd8cc'); }), OL),
    g_cured: () => outline(mk(16, 16, (r) => { r(2, 9, 12, 4, '#e8e4dc'); r(2, 12, 12, 1, '#b8b4aa'); r(4, 5, 8, 5, '#b8683a'); r(5, 4, 6, 2, '#d08a52'); r(6, 6, 2, 1, '#f4f0e6'); r(9, 7, 2, 1, '#f4f0e6'); r(5, 8, 1, 1, '#f4f0e6'); }), OL),
    g_smoked: () => outline(mk(16, 16, (r) => { r(2, 9, 12, 4, '#e8e4dc'); r(2, 12, 12, 1, '#b8b4aa'); r(4, 5, 8, 5, '#8a4a28'); r(5, 4, 6, 2, '#a8683a'); r(6, 6, 2, 1, '#5a3018'); r(9, 7, 2, 1, '#5a3018'); r(5, 1, 1, 2, '#9a9aa0'); r(8, 0, 1, 3, '#b8b8be'); r(11, 1, 1, 2, '#9a9aa0'); }), OL),
    g_flour: () => outline(mk(16, 16, (r) => { r(3, 8, 10, 5, '#f4f0e6'); r(5, 5, 6, 4, '#fffcf4'); r(6, 4, 4, 2, '#ffffff'); r(3, 12, 10, 1, '#cfc8b4'); r(9, 9, 3, 2, '#e6dfcc'); }), OL),
    g_pickaxe: () => outline(mk(16, 16, (r) => { r(7, 4, 2, 10, WOOD.l); r(2, 3, 12, 2, '#c9935a'); r(1, 4, 2, 2, '#c9935a'); r(13, 4, 2, 2, '#c9935a'); r(2, 3, 12, 1, '#e0b078'); }), OL),
    g_pickaxe_stone: () => outline(mk(16, 16, (r) => { r(7, 4, 2, 10, WOOD.l); r(2, 3, 12, 2, STONE.m); r(1, 4, 2, 2, STONE.m); r(13, 4, 2, 2, STONE.m); r(2, 3, 12, 1, STONE.h); }), OL),
    g_pickaxe_iron: () => outline(mk(16, 16, (r) => { r(7, 4, 2, 10, WOOD.l); r(2, 3, 12, 2, '#aeb6c2'); r(1, 4, 2, 2, '#aeb6c2'); r(13, 4, 2, 2, '#aeb6c2'); r(2, 3, 12, 1, '#eef1f5'); }), OL),
    // PATHS (flat ground pictures, no outline): dirt, planks, stone, paved - the higher the level, the tidier
    path0: () => mk(16, 16, (r) => { r(0, 0, 16, 16, '#8a6a42'); for (let k = 0; k < 22; k++) { const x = rn(k, 1, 7) * 15 | 0, y = rn(k, 2, 7) * 15 | 0; r(x, y, 1 + (k % 2), 1, k % 3 === 0 ? '#9c7a4e' : k % 3 === 1 ? '#6b4e2e' : '#7a5a36'); } r(0, 0, 16, 1, '#755a38'); r(0, 15, 16, 1, '#755a38'); }),
    path1: () => mk(16, 16, (r) => { r(0, 0, 16, 16, WOOD.d); for (let k = 0; k < 16; k += 4) { r(0, k, 16, 3, WOOD.m); r(0, k, 16, 1, WOOD.h); r(((k * 5 + 3) % 11) + 2, k, 1, 3, WOOD.d); r((k * 3 + 9) % 12 + 1, k + 1, 2, 1, WOOD.l); } }),
    path2: () => mk(16, 16, (r) => { r(0, 0, 16, 16, '#4d4943'); for (const [x, y, w, h] of [[0, 0, 7, 5], [8, 0, 8, 6], [0, 6, 5, 5], [6, 7, 6, 4], [13, 7, 3, 4], [0, 12, 8, 4], [9, 12, 7, 4]]) { r(x, y, w - 1, h - 1, '#8f897e'); r(x, y, w - 1, 1, '#b3ada1'); r(x + w - 2, y + 1, 1, h - 2, '#767166'); } }),
    path3: () => mk(16, 16, (r) => { r(0, 0, 16, 16, '#4b4842'); for (let row = 0; row < 4; row++) for (let col = 0; col < 2; col++) { const x = col * 8 - (row % 2 ? 4 : 0), c = rn(row, col, 9); for (const xx of [x, x + 8]) if (xx >= -3 && xx < 16) { const w = Math.min(7, 16 - xx), x0 = Math.max(0, xx); r(x0, row * 4, Math.min(w, 16 - x0) - (xx < 0 ? 0 : 0), 3, c > 0.6 ? '#a49e92' : c > 0.3 ? '#9a9488' : '#8c867b'); r(x0, row * 4, Math.min(w, 16 - x0), 1, '#bcb6aa'); } } }),
    sweep: () => outline(mk(16, 16, (r) => { for (let k = 0; k < 9; k++) r(11 - k, 1 + k, 2, 1, WOOD.l); r(2, 10, 8, 4, '#d8b04a'); r(2, 10, 8, 1, '#ecd07a'); r(2, 13, 8, 1, '#a07a24'); for (let k = 3; k < 10; k += 2) r(k, 11, 1, 3, '#a07a24'); }), OL),
    g_log: () => outline(mk(16, 16, (r) => { r(3, 5, 11, 7, WOOD.m); r(3, 5, 11, 1, WOOD.h); r(3, 11, 11, 1, WOOD.d); r(1, 4, 4, 9, WOOD.l); r(2, 5, 2, 7, '#d9a868'); r(2, 7, 2, 3, WOOD.m); r(6, 7, 6, 1, WOOD.d); }), OL),
    g_wood: () => outline(mk(16, 16, (r) => { for (const [y, c] of [[2, WOOD.h], [6, WOOD.l], [10, '#a8672d']]) { r(1, y, 14, 3, c); r(1, y + 2, 14, 1, WOOD.d); r(1, y, 14, 1, shade(c, 0.2)); r(4, y + 1, 3, 1, WOOD.m); r(10, y + 1, 2, 1, WOOD.m); } }), OL),
    g_stone: () => outline(mk(16, 16, (r) => { r(3, 6, 10, 7, STONE.m); r(4, 4, 7, 3, STONE.m); r(4, 4, 7, 1, STONE.h); r(3, 6, 3, 5, STONE.l); r(10, 8, 3, 5, STONE.d); r(7, 8, 2, 1, STONE.d); }), OL),
    g_sand: () => outline(mk(16, 16, (r) => { r(2, 10, 12, 3, '#d9b26e'); r(4, 7, 8, 4, '#e0bd7c'); r(6, 5, 4, 3, '#e8c98a'); r(6, 5, 2, 1, '#f4dca0'); r(3, 12, 10, 1, '#c39a58'); r(9, 9, 2, 1, '#c39a58'); }), OL),
    g_glass: () => outline(mk(16, 16, (r) => { r(3, 2, 10, 12, '#9fd8e8'); r(4, 3, 8, 10, '#c8eef6'); r(4, 3, 2, 8, '#ffffff'); r(8, 5, 1, 1, '#ffffff'); r(3, 13, 10, 1, '#6aaecb'); }), OL),
    g_ore: () => outline(mk(16, 16, (r) => { r(3, 5, 10, 8, '#5a5650'); r(4, 4, 7, 2, '#6f6a62'); r(3, 5, 3, 5, '#78726a'); r(10, 8, 3, 5, '#403c38'); for (const [x, y] of [[6, 7], [9, 6], [7, 10], [11, 10]]) r(x, y, 2, 2, '#d8843a'); }), OL),
    g_iron: () => outline(mk(16, 16, (r) => { r(2, 7, 12, 6, '#aeb6c2'); r(4, 5, 8, 3, '#c9d0da'); r(4, 5, 8, 1, '#eef1f5'); r(2, 12, 12, 1, '#7a8290'); r(11, 8, 3, 4, '#8f98a6'); }), OL),
    g_flax: () => outline(mk(16, 16, (r) => { for (const x of [4, 7, 10]) r(x, 5, 1, 9, '#5aa03c'); for (const [x, y] of [[3, 3], [6, 2], [9, 3]]) { r(x, y, 3, 3, '#6aa8f0'); r(x + 1, y + 1, 1, 1, '#f4f0e4'); } r(3, 13, 9, 1, '#3c7a28'); }), OL),
    g_cloth: () => outline(mk(16, 16, (r) => { r(2, 4, 12, 4, '#e8e0cc'); r(2, 4, 12, 1, '#fff'); r(2, 8, 12, 4, '#cfc6ae'); r(3, 12, 11, 1, '#a89e86'); r(11, 5, 2, 6, '#b8502e'); }), OL),
    g_clay: () => outline(mk(16, 16, (r) => { r(3, 7, 10, 6, '#b8683a'); r(5, 5, 6, 3, '#c97a48'); r(5, 5, 6, 1, '#e09a68'); r(3, 12, 10, 1, '#8a4a28'); r(9, 8, 3, 3, '#a05a30'); }), OL),
    g_grain: () => outline(mk(16, 16, (r) => { for (const x of [3, 6, 9, 12]) { r(x, 5, 1, 9, '#c9a24a'); r(x - 1, 3, 3, 4, '#e8c25a'); r(x, 2, 1, 2, '#f2d878'); } r(2, 13, 12, 1, '#8a6a2a'); }), OL),
    g_meals: () => outline(mk(16, 16, (r) => { r(2, 9, 12, 4, '#e8e4dc'); r(2, 12, 12, 1, '#b8b4aa'); r(4, 5, 8, 5, '#c97a3a'); r(5, 4, 6, 2, '#e09a4a'); r(6, 6, 2, 1, '#f2c070'); r(9, 7, 2, 1, '#8a4a22'); }), OL),
    g_wax: () => outline(mk(16, 16, (r) => { r(3, 6, 10, 7, '#e8c25a'); r(3, 6, 10, 2, '#f6dc86'); r(3, 12, 10, 1, '#b8923a'); r(6, 8, 1, 3, '#d8aa44'); r(9, 8, 1, 3, '#d8aa44'); }), OL),
  });
  // the harvested crops of the farm (every crop of the original except wheat): a tuft of leaves in the plant's own colour with its fruit, the colours of crops.gd
  (function () {
    const Cr = root.Crops || (typeof require !== 'undefined' ? require('./crops.js') : null); if (!Cr) return;
    const plant = (r, leaf, fruit) => { r(7, 8, 2, 6, leaf); r(3, 6, 4, 3, leaf); r(9, 5, 4, 3, leaf); r(5, 3, 3, 3, leaf); r(2, 13, 12, 1, '#8a6a2a');
      r(4, 9, 3, 3, fruit); r(9, 9, 3, 3, fruit); r(6, 5, 3, 3, fruit); r(5, 10, 1, 1, '#ffffff55'); r(10, 10, 1, 1, '#ffffff55'); };
    Cr.NAMES.forEach((n, i) => { const g = Cr.goodOf(i); if (g === 'grain' || g === 'flax') return; const leaf = '#' + Cr.LEAF[i], fruit = '#' + Cr.FRUIT[i];
      MORE['g_' + g] = () => outline(mk(16, 16, (r) => plant(r, leaf, fruit)), OL);
      if (Cr.VEGETABLES.includes(g) || Cr.FRUIT_CROPS.includes(g)) {
        MORE['g_pickled_' + g] = () => outline(mk(16, 16, (r) => { plant(r, leaf, fruit); r(11, 9, 4, 6, '#c8d8e0'); r(12, 10, 2, 4, '#c0282a'); r(12, 8, 2, 1, '#8a5a2a'); }), OL); // (what it was + a small red bottle)
        MORE['g_dried_' + g] = () => outline(mk(16, 16, (r) => { plant(r, '#8a7a4a', '#a8864a'); r(5, 9, 1, 2, '#6a5430'); r(10, 9, 1, 2, '#6a5430'); }), OL); // (shrivelled, dull, yellow-brown)
      } });
    MORE.g_bread = () => outline(mk(16, 16, (r) => { r(2, 6, 12, 7, '#c88a3a'); r(3, 5, 10, 2, '#d9a050'); r(2, 12, 12, 1, '#8a5a22'); r(5, 7, 1, 3, '#a8692a'); r(8, 7, 1, 3, '#a8692a'); r(11, 7, 1, 3, '#a8692a'); }), OL);
    MORE.g_golden_bread = () => outline(mk(16, 16, (r) => { r(2, 6, 12, 7, '#e0b030'); r(3, 5, 10, 2, '#f6d860'); r(2, 12, 12, 1, '#a07818'); r(5, 7, 1, 3, '#c09020'); r(8, 7, 1, 3, '#c09020'); r(11, 7, 1, 3, '#c09020'); r(4, 6, 2, 1, '#fff6b0'); }), OL);
    MORE.g_flatbread = () => outline(mk(16, 16, (r) => { r(2, 8, 12, 4, '#e0b868'); r(3, 7, 10, 1, '#e8c680'); r(4, 9, 2, 1, '#b8863c'); r(9, 10, 2, 1, '#b8863c'); }), OL);
    // dairy and baked foods: a few shapes in the colours of the food
    const sh = { jar: (r, a, b) => { r(4, 4, 8, 2, '#8a5a2a'); r(3, 6, 10, 8, a); r(3, 6, 10, 1, b); r(5, 9, 6, 3, b); },
      round: (r, a, b) => { r(2, 8, 12, 5, a); r(3, 6, 10, 3, b); r(4, 5, 8, 1, b); r(2, 12, 12, 1, '#00000030'); r(5, 7, 2, 1, '#ffffff66'); },
      loaf: (r, a, b) => { r(2, 7, 12, 6, a); r(3, 5, 10, 3, b); r(5, 6, 1, 3, a); r(8, 6, 1, 3, a); r(11, 6, 1, 3, a); },
      wedge: (r, a, b) => { r(2, 9, 12, 4, a); r(4, 7, 9, 2, b); r(6, 5, 6, 2, b); r(5, 10, 2, 2, b); r(10, 9, 2, 2, b); },
      disc: (r, a, b) => { r(2, 5, 12, 8, '#d8a860'); r(3, 6, 10, 6, a); r(5, 7, 2, 2, b); r(9, 8, 2, 2, b); r(7, 10, 2, 1, b); r(4, 10, 2, 1, '#ffffff66'); },
      cake: (r, a, b) => { r(2, 8, 12, 5, a); r(2, 6, 12, 3, b); r(4, 4, 1, 3, '#d82a1a'); r(8, 4, 1, 3, '#d82a1a'); r(11, 4, 1, 3, '#d82a1a'); } };
    for (const [g, shape, a, b] of [['butter', 'jar', '#f2d860', '#f8eaa0'], ['cream_cheese', 'jar', '#f6f2e6', '#ffffff'], ['yoghurt', 'jar', '#f0f0f4', '#a8c8e8'], ['cheddar', 'wedge', '#e8a830', '#f4c850'], ['feta', 'wedge', '#f4f0e0', '#ffffff'],
      ['manchet_bread', 'loaf', '#b87a3a', '#d89850'], ['lembas_scone', 'round', '#e8c878', '#f8e4a8'], ['cookie', 'round', '#8a5a32', '#4a2a18'], ['stew_trencher', 'loaf', '#a87a4a', '#8a3a1a'], ['steak_dinner', 'round', '#6a3a22', '#c8a060'], ['schnitzel', 'round', '#d8a050', '#f0c878'], ['lamb_stew', 'round', '#8a5a3a', '#c88a4a'], ['hand_pie', 'loaf', '#d8a858', '#a87a3a'], ['fish_dinner', 'round', '#c8c0a8', '#e8a060'], ['eggplant_dolma', 'round', '#5a2a5a', '#8a5aa0'], ['borscht', 'round', '#a82a3a', '#e8c8c0'], ['pita_hummus', 'disc', '#e8d8a8', '#c8a060'], ['spicy_eggplant', 'round', '#7a2a2a', '#c85a2a'], ['stuffed_pepper', 'round', '#c82a2a', '#e8c850'], ['stuffed_pita', 'disc', '#e8d8a8', '#5a9a3a'], ['tacos', 'wedge', '#e8c870', '#5a9a3a'], ['ramen', 'round', '#e8d890', '#3a3a3a'], ['sushi_roll', 'round', '#1a2a22', '#f4f0e4'], ['bowl', 'round', '#8a6a42', '#c8a070'], ['cooked_rice', 'round', '#f4f0e8', '#d8d0c0'], ['chicken_broth', 'jar', '#e8c870', '#f4e4a8'], ['cornmeal', 'jar', '#e8d070', '#f8e8a0'], ['tortillas', 'disc', '#f0dca0', '#d8b870'], ['raw_noodle', 'loaf', '#f0e8b8', '#d8c890'], ['soy_sauce', 'jar', '#3a2418', '#6a4428'], ['mintchoco_cheesecake', 'round', '#5a3a2a', '#9ad8b0'], ['sugary_bread', 'loaf', '#d8a050', '#f0c878'], ['milky_bread', 'loaf', '#e0b878', '#f4d8a0'], ['muffin', 'round', '#a8682a', '#c88a44'], ['pumpkin_pie', 'round', '#d89040', '#e8a850'], ['plain_cheesecake', 'round', '#f2e0a0', '#f8eec0'],
      ['cake', 'cake', '#c88a5a', '#f0e8f0'], ['mushroom_pizza', 'disc', '#e8b040', '#8a6a4a'], ['cheese_pizza', 'disc', '#f0c050', '#d82a1a']]) MORE['g_' + g] = () => outline(mk(16, 16, (r) => sh[shape](r, a, b)), OL);
    MORE.g_sugarbeet = () => outline(mk(16, 16, (r) => { r(5, 6, 6, 8, '#f0e4e8'); r(4, 7, 8, 5, '#f4eaee'); r(6, 13, 4, 1, '#d8c4cc'); r(7, 14, 2, 1, '#d8c4cc'); r(4, 2, 3, 5, '#5a9a3a'); r(7, 1, 3, 6, '#6ab048'); r(10, 2, 2, 5, '#5a9a3a'); r(6, 8, 1, 3, '#d8b8c4'); }), OL);
    MORE.g_bamboo = () => outline(mk(16, 16, (r) => { for (const x of [4, 7, 10]) { r(x, 1, 2, 14, '#8ab040'); r(x, 5, 2, 1, '#5a8020'); r(x, 10, 2, 1, '#5a8020'); r(x, 1, 1, 14, '#a8cc58'); } }), OL);
    MORE.g_cactus = () => outline(mk(16, 16, (r) => { r(6, 3, 4, 11, '#4a9a4a'); r(2, 6, 4, 2, '#4a9a4a'); r(2, 4, 2, 3, '#4a9a4a'); r(10, 8, 4, 2, '#4a9a4a'); r(12, 5, 2, 4, '#4a9a4a'); r(7, 4, 1, 9, '#6ac86a'); r(8, 2, 1, 1, '#e86a8a'); r(6, 12, 1, 1, '#e8e8a0'); }), OL);
    MORE.g_kelp = () => outline(mk(16, 16, (r) => { r(3, 12, 10, 3, '#3a5a2a'); for (const [x, h] of [[4, 9], [7, 11], [10, 8]]) { r(x, 14 - h, 2, h, '#4a7a2a'); r(x + 1, 14 - h, 1, h - 2, '#6a9a3a'); r(x - 1, 14 - h + 2, 1, 2, '#4a7a2a'); r(x + 2, 14 - h + 4, 1, 2, '#4a7a2a'); } }), OL);
    MORE.g_paper = () => outline(mk(16, 16, (r) => { r(3, 3, 10, 11, '#f4f0e0'); r(3, 3, 10, 1, '#ffffff'); r(5, 6, 6, 1, '#a8a498'); r(5, 8, 6, 1, '#a8a498'); r(5, 10, 4, 1, '#a8a498'); r(11, 11, 3, 3, '#d8d4c4'); }), OL);
    MORE.g_sugar = () => outline(mk(16, 16, (r) => { r(4, 6, 8, 8, '#f4f4f4'); r(4, 6, 8, 2, '#ffffff'); r(5, 4, 6, 2, '#d8d8d8'); r(6, 9, 1, 1, '#c8c8c8'); r(9, 11, 1, 1, '#c8c8c8'); }), OL);
    MORE.g_wool_clothes = () => outline(mk(16, 16, (r) => { r(2, 3, 12, 10, '#b8503a'); r(0, 3, 3, 6, '#b8503a'); r(13, 3, 3, 6, '#b8503a'); r(6, 3, 4, 2, '#7a2a1a'); r(3, 10, 10, 1, '#d8785a'); r(3, 7, 10, 1, '#d8785a'); }), OL);
    MORE.g_linen_clothes = () => outline(mk(16, 16, (r) => { r(2, 3, 12, 10, '#e8e0c8'); r(0, 3, 3, 6, '#e8e0c8'); r(13, 3, 3, 6, '#e8e0c8'); r(6, 3, 4, 2, '#b8aa88'); r(3, 10, 10, 1, '#fff'); r(3, 7, 10, 1, '#d8ceb0'); }), OL);
    MORE.g_shoes = () => outline(mk(16, 16, (r) => { r(2, 6, 5, 7, '#7a4a26'); r(2, 11, 8, 3, '#7a4a26'); r(2, 13, 8, 1, '#3a2412'); r(8, 8, 5, 5, '#8a5a30'); r(8, 12, 7, 2, '#8a5a30'); r(8, 14, 7, 1, '#3a2412'); r(3, 6, 3, 1, '#a87a4a'); }), OL);
    MORE.g_dried_kelp = () => outline(mk(16, 16, (r) => { r(2, 4, 12, 9, '#2a4a32'); r(2, 4, 12, 2, '#3a6a44'); r(4, 7, 8, 1, '#1a3022'); r(3, 10, 9, 1, '#1a3022'); r(11, 6, 2, 3, '#3a6a44'); }), OL);
    MORE.g_book = () => outline(mk(16, 16, (r) => { r(3, 3, 10, 11, '#7a3a2a'); r(3, 3, 2, 11, '#5a2618'); r(5, 4, 8, 9, '#f2ead0'); r(5, 12, 8, 1, '#d8ccaa'); r(7, 6, 4, 1, '#a89a76'); r(7, 8, 4, 1, '#a89a76'); r(3, 3, 10, 1, '#9a5a42'); }), OL);
    MORE.g_fish = () => outline(mk(16, 16, (r) => { r(3, 6, 9, 5, '#8aa8c0'); r(3, 6, 9, 2, '#a8c4d8'); r(3, 9, 9, 2, '#d8e4ec'); r(11, 5, 3, 7, '#8aa8c0'); r(4, 7, 1, 1, '#1a1a22'); r(7, 8, 1, 2, '#6a88a0'); }), OL);
    MORE.g_fishing_rod = () => outline(mk(16, 16, (r) => { r(3, 2, 1, 12, '#8a6a42'); r(4, 2, 8, 1, '#8a6a42'); r(12, 2, 1, 8, '#e8e8e8'); r(11, 10, 3, 1, '#c82a2a'); r(11, 11, 1, 2, '#c8c8d0'); }), OL);
    MORE.g_honey = () => outline(mk(16, 16, (r) => { r(5, 2, 6, 3, '#8a6a42'); r(4, 5, 8, 9, '#e8a820'); r(4, 5, 8, 2, '#f8c840'); r(5, 8, 2, 4, '#f8d870'); r(10, 7, 1, 6, '#c88a10'); }), OL);
    MORE.g_honeycomb = () => outline(mk(16, 16, (r) => { r(3, 4, 10, 9, '#e8a820'); for (const [x, y] of [[4, 5], [8, 5], [6, 8], [10, 8], [4, 11], [8, 11]]) { r(x, y, 3, 2, '#fbd860'); r(x + 1, y + 2, 1, 1, '#c88a10'); } }), OL);
    for (const [d, col] of [['influenza', '#7ac8d8'], ['measles', '#e8a0b8'], ['smallpox', '#a890d8']]) MORE['g_medicine_' + d] = () => outline(mk(16, 16, (r) => { r(6, 2, 4, 3, '#8a6a42'); r(5, 5, 6, 9, col); r(5, 5, 6, 2, '#ffffff'); r(6, 8, 1, 4, '#ffffff'); r(7, 9, 3, 1, '#c82a2a'); r(8, 8, 1, 3, '#c82a2a'); }), OL);
    MORE.g_candle = () => outline(mk(16, 16, (r) => { r(5, 12, 6, 2, '#c9a24a'); r(7, 5, 2, 7, '#fff6e0'); r(6, 4, 4, 2, '#e8dcb8'); r(7, 1, 2, 3, '#ff9a3a'); r(7, 2, 2, 1, '#ffe070'); }), OL);
    MORE.candle_out = () => outline(mk(16, 22, (r) => { r(5, 19, 6, 2, '#c9a24a'); r(7, 15, 2, 4, '#c9a24a'); r(6, 14, 4, 2, '#a88438'); r(7, 12, 2, 2, '#8a7a5a'); r(7, 11, 1, 1, '#3a2a1a'); }), OL);
    { const D = typeof module !== 'undefined' ? require('./dyeing.js') : root.Dyeing; // the goods of the florist, the dyer and the finer weaver
      const FCOL = { poppy: '#d8402a', dandelion: '#f0d030', cornflower: '#4a6ad8', daisy: '#f4f4f0', orchid: '#a860c8', hibiscus: '#f06a98', heliconia: '#f08a2a', bromeliad: '#6ab84a' };
      for (const f of D.FLOWERS) MORE['g_powder_' + f] = () => outline(mk(16, 16, (r) => { r(3, 10, 10, 3, FCOL[f]); r(4, 8, 8, 2, FCOL[f]); r(6, 6, 4, 2, FCOL[f]); r(4, 10, 3, 1, 'rgba(255,255,255,0.4)'); r(10, 11, 2, 1, 'rgba(0,0,0,0.2)'); }), OL);
      for (const f of D.FLOWERS) MORE['g_flower_' + f] = () => outline(mk(16, 16, (r) => { r(7, 8, 2, 7, '#4a8a3a'); r(4, 3, 3, 3, FCOL[f]); r(9, 3, 3, 3, FCOL[f]); r(6, 1, 4, 3, FCOL[f]); r(6, 5, 4, 3, FCOL[f]); r(7, 4, 2, 2, '#f8e060'); }), OL);
      for (const [c, v] of Object.entries(D.COLOURS)) MORE['g_' + D.dyed(c)] = () => outline(mk(16, 16, (r) => { r(3, 5, 10, 8, v[1]); r(4, 4, 8, 1, v[1]); r(4, 13, 8, 1, v[1]); r(4, 6, 2, 1, '#ffffff'); r(9, 9, 3, 1, 'rgba(0,0,0,0.25)'); r(3, 10, 10, 1, 'rgba(0,0,0,0.18)'); }), OL);
      for (const g of D.GARMENTS) if (g.tier > 1) { const col = g.colour ? D.COLOURS[g.colour][1] : g.fibre === 'wool' ? '#c9b08a' : '#e8e0c8'; MORE['g_' + g.id] = () => outline(mk(16, 16, (r) => { r(2, 3, 12, 10, col); r(0, 3, 3, 6, col); r(13, 3, 3, 6, col); r(6, 3, 4, 2, 'rgba(0,0,0,0.3)'); r(3, 11, 10, 1, '#e8c23a'); r(0, 8, 3, 1, '#e8c23a'); r(13, 8, 3, 1, '#e8c23a'); if (g.tier > 2) for (const x of [4, 6, 8, 10]) r(x, 8, 1, 1, '#ffffff'); }), OL); }
    }
    MORE.g_soap = () => outline(mk(16, 16, (r) => { r(3, 6, 10, 6, '#e8f0f4'); r(3, 6, 10, 2, '#ffffff'); r(4, 9, 8, 1, '#b8d0d8'); r(5, 2, 2, 2, '#cfe8f4'); r(9, 3, 2, 2, '#cfe8f4'); }), OL);
    MORE.g_wool = () => outline(mk(16, 16, (r) => { r(3, 5, 10, 8, '#f4f0e6'); r(4, 4, 8, 2, '#ffffff'); r(2, 7, 2, 4, '#e8e4d8'); r(12, 7, 2, 4, '#e8e4d8'); r(5, 8, 2, 2, '#d8d4c6'); r(9, 9, 2, 2, '#d8d4c6'); }), OL);
    MORE.g_milk = () => outline(mk(16, 16, (r) => { r(5, 2, 6, 3, '#a8a8b0'); r(4, 5, 8, 9, '#f6f6f6'); r(4, 5, 8, 1, '#ffffff'); r(5, 8, 6, 3, '#4a78c8'); r(11, 6, 1, 7, '#d8d8de'); }), OL);
    MORE.g_egg = () => outline(mk(16, 16, (r) => { r(5, 4, 6, 9, '#f2e4c4'); r(6, 3, 4, 1, '#f2e4c4'); r(6, 13, 4, 1, '#d8c498'); r(6, 5, 2, 2, '#fff8e4'); r(9, 9, 2, 3, '#d8c498'); }), OL);
    MORE.g_meat = () => outline(mk(16, 16, (r) => { r(3, 4, 10, 8, '#b84a4a'); r(4, 3, 8, 1, '#c85a5a'); r(5, 6, 6, 4, '#e07878'); r(10, 7, 3, 3, '#f4e8d8'); r(11, 8, 1, 1, '#d8c8b0'); }), OL);
    MORE.g_leather = () => outline(mk(16, 16, (r) => { r(3, 4, 10, 9, '#9a6a3a'); r(2, 6, 2, 3, '#9a6a3a'); r(12, 6, 2, 3, '#9a6a3a'); r(4, 5, 8, 2, '#b88450'); r(5, 9, 6, 2, '#7a5028'); r(7, 7, 1, 1, '#e8d8a0'); }), OL);
    MORE.g_vinegar = () => outline(mk(16, 16, (r) => { r(6, 2, 4, 3, '#8a5a2a'); r(7, 5, 2, 2, '#c8d8e0'); r(4, 7, 8, 7, '#c8d8e0'); r(5, 9, 6, 4, '#d8b84a'); r(5, 8, 6, 1, '#e8d878'); }), OL);
  })();
  function pen(r) { r(0, 12, 16, 6, '#5a8a36'); r(0, 12, 16, 1, '#78b04a'); r(0, 4, 1, 12, WOOD.m); r(15, 4, 1, 12, WOOD.m); r(0, 6, 16, 1, WOOD.l); r(0, 11, 16, 1, WOOD.l); r(0, 4, 16, 1, WOOD.m); }
  const ANIMATED = { candle: 6, fireplace: 6, clock: 1.2 }; // frames per second of the two-frame pictures

  // residents: four looks (hair, shirt, trousers or skirt); frame 1 = the other step. "sleeper" lies in the bed (head on the pillow)
  const LOOKS = [['#7a4a26', '#4f86d6', '#46557a'], ['#e2b43e', '#5fb36a', '#6e4222'], ['#2f2a2a', '#9b5fd6', '#4a3a5c'], ['#b8502e', '#e8a23a', '#3c4048'], ['#2f2a2a', '#7a2f6a', '#2f2433']]; // (the last one: guests in fine clothes with a golden collar)
  function head(r, skin) { // a big round head with large eyes, like in a top down adventure
    r(4, 5, 9, 9, skin); r(3, 7, 11, 5, skin); r(4, 5, 9, 1, shade(skin, 0.18)); r(4, 13, 9, 1, shade(skin, -0.18));
    for (const x of [5, 10]) { r(x, 9, 2, 3, '#23140e'); r(x, 9, 1, 1, '#ffffff'); }
    r(4, 12, 1, 1, '#e8907a'); r(12, 12, 1, 1, '#e8907a');
  }
  function villagerSprite(look, frame, cloth, shoes, hex, tier, det, stain) {
    let [hair, shirt, legs] = LOOKS[look % LOOKS.length]; if (cloth === 'wool') shirt = '#c9b08a'; else if (cloth === 'linen') shirt = '#e8e0c8'; // (the garment he wears: the shirt's colour)
    if (hex) shirt = hex; // (dyed wool: the colour)
    const foot = shoes ? '#35200f' : '#f0b98c'; // (boots, or bare feet)
    return outline(mk(17, 26, (r) => {
      r(5, 22, 3, frame ? 2 : 3, foot); r(9, 22, 3, frame ? 3 : 2, foot); r(5, 20, 3, 2, legs); r(9, 20, 3, 2, shade(legs, -0.2));
      r(4, 14, 9, 7, shirt); r(4, 14, 9, 1, shade(shirt, 0.25)); r(11, 15, 2, 6, shade(shirt, -0.25)); r(4, 19, 9, 1, shade(shirt, -0.4));
      r(2, 15, 2, 4, shade(shirt, -0.1)); r(13, 15, 2, 4, shade(shirt, -0.3)); r(2, 19, 2, 2, '#f0b98c'); r(13, 19, 2, 2, '#d89c72');
      if (tier > 1 && det) { // a trimmed (tier 2) or embroidered (tier 3) garment: every resident his own small detail
        const a = det.accent;
        if (det.style === 0) { r(4, 19, 9, 1, a); r(2, 18, 2, 1, a); r(13, 18, 2, 1, a); } else if (det.style === 1) { r(4, 17, 9, 1, a); r(8, 17, 1, 1, '#ffffff'); } else { r(5, 14, 7, 1, a); for (const y of [15, 17, 19]) r(8, y, 1, 1, a); }
        if (tier > 2) { if (det.pattern === 0) for (const x of [5, 7, 9, 11]) r(x, 20, 1, 1, a); else if (det.pattern === 1) { r(4, 15, 1, 5, a); r(12, 15, 1, 5, a); } else { r(7, 16, 3, 1, a); r(8, 15, 1, 3, a); r(2, 16, 1, 2, a); r(14, 16, 1, 2, a); } }
      }
      else if (cloth === 'wool') r(4, 14, 9, 2, hex ? shade(hex, -0.3) : '#7a5a38'); else if (cloth === 'linen') { r(4, 17, 9, 1, '#b8a888'); r(4, 15, 9, 1, '#f6f0e0'); }
      else if (look === 4) { r(4, 14, 9, 1, '#e8b43a'); r(8, 15, 1, 6, '#e8b43a'); }
      if (stain) for (const [x, y, w] of [[5, 17, 2], [9, 19, 2], [7, 15, 1], [11, 16, 1], [5, 20, 1], [10, 17, 1], [3, 16, 1]].slice(0, stain === 2 ? 7 : 3)) r(x, y, w, 1, '#6a4526'); // brown stains
      head(r, '#f4c096');
      r(4, 2, 9, 4, hair); r(3, 3, 11, 4, hair); r(2, 5, 2, 7, hair); r(13, 5, 2, 7, hair); r(5, 1, 6, 1, hair);
      r(4, 7, 3, 1, hair); r(10, 7, 2, 1, hair); r(5, 2, 4, 1, shade(hair, 0.4)); r(4, 3, 2, 1, shade(hair, 0.4)); r(12, 5, 2, 3, shade(hair, -0.25));
    }), OL);
  }
  function sleeperSprite(look) {
    const hair = LOOKS[look % LOOKS.length][0];
    return mk(16, 32, (r) => {
      r(5, 9, 6, 6, '#ffd2a8'); r(5, 8, 6, 3, hair); r(4, 9, 1, 4, hair); r(11, 9, 1, 4, hair); r(6, 12, 2, 1, '#5a3a2a'); r(9, 12, 2, 1, '#5a3a2a'); // head, closed eyes
      r(4, 18, 8, 8, 'rgba(120,20,40,0.28)'); r(5, 17, 6, 1, 'rgba(255,255,255,0.35)');                                                         // the body under the blanket
    });
  }

  // the builder: three frames (0 idle, 1 hammer raised, 2 hammer struck)
  function builderSprite(frame) {
    return outline(mk(18, 28, (r) => {
      r(5, 25, 3, 3, '#35200f'); r(9, 25, 3, 3, '#35200f'); r(5, 21, 3, 4, '#33405e'); r(9, 21, 3, 4, '#283250');
      r(4, 14, 9, 8, '#a8342a'); r(4, 14, 9, 1, '#d05a46'); r(11, 15, 2, 7, '#7c201c'); r(4, 19, 9, 2, '#4a2a14'); r(8, 19, 2, 2, '#e8b43a'); // coat with belt
      r(2, 15, 2, 5, '#8e2a22'); r(2, 20, 2, 2, '#f0b98c');                                          // left arm + hand
      head(r, '#f4c096');
      r(2, 7, 2, 4, '#6a3a1a'); r(13, 7, 2, 4, '#6a3a1a');
      r(4, 1, 9, 4, '#e8a820'); r(3, 3, 11, 3, '#e8a820'); r(2, 6, 13, 1, '#a87012'); r(2, 5, 13, 1, '#f0bc34'); r(5, 2, 3, 3, '#ffd866'); r(8, 1, 1, 4, '#c88a14'); // hard hat with a brim
      if (frame === 0) { r(13, 15, 2, 5, '#8e2a22'); r(13, 20, 2, 2, '#d89c72'); r(14, 21, 1, 6, WOOD.l); r(13, 25, 4, 3, '#8c919c'); r(13, 25, 4, 1, '#d4d8e0'); }          // hammer hangs down
      else if (frame === 1) { r(13, 13, 2, 3, '#8e2a22'); r(13, 11, 2, 2, '#d89c72'); r(14, 4, 1, 8, WOOD.l); r(12, 1, 5, 4, '#8c919c'); r(12, 1, 5, 1, '#d4d8e0'); } // raised
      else { r(13, 17, 2, 3, '#8e2a22'); r(14, 19, 2, 2, '#d89c72'); r(15, 21, 1, 4, WOOD.l); r(13, 24, 4, 4, '#8c919c'); r(13, 24, 4, 1, '#d4d8e0'); } // struck
    }), OL);
  }

  // ------------------------------------------------------------------ nature: ground, water, rock, bridge, trees
  const speckle = (r, v, base, dark, light, nd, nl) => { r(0, 0, 16, 16, base); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const q = rn(x, y, 11 + v * 7); if (q > 1 - nd) r(x, y, 1, 1, dark); else if (q < nl) r(x, y, 1, 1, light); } };
  // the world gives a bright colour per biome; the meadow is painted in its deeper, warmer olive tone
  const hex = (r, g, b) => '#' + ((1 << 24) | (Math.min(255, Math.round(r)) << 16) | (Math.min(255, Math.round(g)) << 8) | Math.min(255, Math.round(b))).toString(16).slice(1);
  function meadowColour(col) { const n = parseInt(col.slice(1), 16); return hex((n >> 16) * 0.66, ((n >> 8) & 255) * 0.63, (n & 255) * 0.46); }
  function grassTuft(r, x, y, tall, base) { // a clump of blades: dark at the root, light at the tips
    const dark = shade(base, -0.34), mid = shade(base, 0.12), tip = hex(parseInt(base.slice(1, 3), 16) * 1.28 + 22, parseInt(base.slice(3, 5), 16) * 1.22 + 26, parseInt(base.slice(5, 7), 16) * 1.05);
    const blades = tall ? [[0, 4, -1], [2, 6, 0], [4, 5, 0], [6, 4, 1], [3, 3, 1]] : [[0, 2, -1], [2, 3, 0], [4, 2, 1]];
    r(x, y + 1, tall ? 7 : 5, 1, dark);
    for (const [dx, len, lean] of blades) for (let k = 0; k < len; k++) r(x + dx + (k > len - 3 ? lean : 0), y - k, 1, 1, k === len - 1 ? tip : k > len / 2 - 1 ? mid : dark);
  }
  function meadowTile(col, v) { // v: 0 plain, 1 small tuft, 2 flowers, 3 tall grass, 4 two small tufts
    const base = meadowColour(col);
    return mk(16, 16, (r) => {
      r(0, 0, 16, 16, base);
      for (let y = 0; y < 16; y += 2) for (let x = 0; x < 16; x += 2) { const q = rn(x, y, 31 + v * 3); if (q > 0.88) r(x, y, 2, 1, shade(base, -0.1)); else if (q < 0.09) r(x, y, 1, 2, shade(base, 0.09)); }
      if (v === 1) grassTuft(r, 5, 10, false, base);
      if (v === 4) { grassTuft(r, 2, 6, false, base); grassTuft(r, 9, 13, false, base); }
      if (v === 3) { grassTuft(r, 1, 9, true, base); grassTuft(r, 8, 13, true, base); }
    });
  }
  // flowers: a bloom is a few pixels round (x, y); the stem goes down from it
  const STEM = '#2c4a12', LEAFLET = '#4c7a1c';
  const BLOOM = {
    poppy: (r, x, y) => { r(x, y + 1, 1, 3, STEM); r(x - 1, y - 1, 3, 2, '#d8321e'); r(x - 2, y, 1, 1, '#d8321e'); r(x + 2, y, 1, 1, '#a81e12'); r(x - 1, y - 1, 2, 1, '#f46a4a'); r(x, y, 1, 1, '#26120c'); },
    dandelion: (r, x, y) => { r(x, y + 1, 1, 2, STEM); r(x - 1, y - 1, 3, 3, '#e8a818'); r(x - 1, y - 1, 2, 2, '#ffd830'); r(x, y - 1, 1, 1, '#fff4a0'); r(x + 1, y + 2, 2, 1, LEAFLET); },
    cornflower: (r, x, y) => { r(x, y + 1, 1, 3, STEM); for (const [dx, dy] of [[0, -2], [-2, 0], [2, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) r(x + dx, y + dy, 1, 1, dy < 0 ? '#7ab0ff' : '#3c6ee0'); r(x - 1, y, 3, 1, '#4c82ee'); r(x, y - 1, 1, 1, '#4c82ee'); r(x, y, 1, 1, '#24347c'); r(x - 1, y + 3, 1, 1, LEAFLET); },
    daisy: (r, x, y) => { r(x, y + 1, 1, 2, STEM); r(x - 2, y, 5, 1, '#f4f0e4'); r(x, y - 2, 1, 5, '#f4f0e4'); r(x - 1, y - 1, 1, 1, '#d8d2c0'); r(x + 1, y - 1, 1, 1, '#d8d2c0'); r(x - 1, y + 1, 1, 1, '#d8d2c0'); r(x + 1, y + 1, 1, 1, '#d8d2c0'); r(x, y, 1, 1, '#f0b420'); },
    orchid: (r, x, y) => { r(x, y + 1, 1, 4, STEM); r(x + 1, y + 3, 2, 1, LEAFLET); r(x, y - 2, 1, 2, '#e478e0'); r(x - 2, y, 2, 2, '#c84cc8'); r(x + 1, y, 2, 2, '#c84cc8'); r(x - 2, y, 1, 1, '#f4a8f0'); r(x, y, 1, 2, '#fff0fa'); r(x, y + 1, 1, 1, '#f0c030'); },
    hibiscus: (r, x, y) => { r(x - 3, y + 3, 3, 1, LEAFLET); r(x + 1, y + 3, 3, 1, STEM); r(x, y + 2, 1, 3, STEM);                    // five petals with gaps between them
      r(x - 1, y - 3, 3, 2, '#f4608a'); r(x - 3, y - 1, 2, 2, '#e8386a'); r(x + 2, y - 1, 2, 2, '#c01c4c'); r(x - 2, y + 1, 2, 2, '#c01c4c'); r(x + 1, y + 1, 2, 2, '#a8103c');
      r(x - 1, y - 1, 3, 2, '#d82458'); r(x, y, 1, 1, '#6a0420'); r(x + 1, y - 2, 1, 1, '#ffe040'); r(x + 2, y - 3, 1, 1, '#ffe040'); },
    heliconia: (r, x, y) => { r(x, y - 3, 1, 8, STEM); for (let k = 0; k < 3; k++) { const yy = y - 3 + k * 2, left = k % 2 === 0; r(left ? x - 3 : x + 1, yy, 3, 1, '#f45a1a'); r(left ? x - 2 : x + 1, yy + 1, 2, 1, '#c8340c'); r(left ? x - 3 : x + 3, yy, 1, 1, '#ffd028'); } r(x - 2, y + 4, 2, 1, LEAFLET); r(x + 1, y + 3, 2, 1, LEAFLET); },
    bromeliad: (r, x, y) => { for (const [dx, dy, w] of [[-4, 2, 3], [2, 2, 3], [-3, 0, 2], [2, 0, 2], [-2, -1, 2], [1, -1, 2], [-3, 3, 7]]) r(x + dx, y + dy, w, 1, '#2f8a30'); r(x - 2, y + 1, 5, 2, '#46a83c'); r(x - 4, y + 2, 1, 1, '#7ccc5a'); r(x + 4, y + 2, 1, 1, '#7ccc5a'); r(x - 1, y - 1, 3, 3, '#e03428'); r(x, y - 3, 1, 2, '#ff6a40'); r(x, y, 1, 1, '#ffd040'); },
  };
  // where the blooms of a tile stand: four looks, and a second set for a second kind on the same tile
  const SPOTS = [[[[4, 5], [11, 9], [7, 12]], [[10, 4], [4, 10], [12, 12]], [[7, 6], [3, 12], [12, 6]], [[5, 8], [12, 4], [10, 12]]],
    [[[11, 4], [5, 10], [12, 12]], [[5, 5], [11, 10], [7, 12]], [[10, 11], [4, 5], [7, 11]], [[4, 12], [8, 4], [12, 8]]]];
  function flowerTile(kind, blooms, v, second) {
    return outline(mk(16, 18, (r) => { for (const [x, y] of SPOTS[second ? 1 : 0][v % 4].slice(0, Math.max(1, Math.min(3, blooms)))) BLOOM[kind](r, x, y + 1); }), '#18300a');
  }
  const GROUND_ART = {
    sand: (v) => mk(16, 16, (r) => { speckle(r, v, '#d9b26e', '#c39a58', '#e8c98a', 0.07, 0.07); for (const [x, y, w] of [[2, 4, 5], [9, 11, 4]]) { const xx = (x + v * 4) % 11; r(xx, y, w, 1, '#c39a58'); r(xx + 1, y + 1, w - 2, 1, '#ead099'); } if (v === 2) { r(11, 4, 2, 2, '#9c7842'); r(11, 4, 1, 1, '#c8a468'); } }),
    soil: (v) => mk(16, 16, (r) => { speckle(r, v, '#7a5228', '#5e3c1c', '#946838', 0.14, 0.08); if (v === 1) { r(4, 9, 3, 2, '#a08050'); r(4, 10, 3, 1, '#5e3c1c'); } }),
    snow: (v) => mk(16, 16, (r) => { speckle(r, v, '#e4eef4', '#cfdfea', '#fbfdff', 0.05, 0.1); if (v === 2) { r(3, 10, 7, 1, '#b8d0e0'); r(4, 9, 5, 1, '#ffffff'); } if (v === 1) { r(10, 5, 4, 1, '#c2d8e6'); } }),
    ice: (v) => mk(16, 16, (r) => { speckle(r, v, '#a8d4e0', '#92c2d2', '#c4e6ee', 0.08, 0.06); r(2 + v * 3, 4, 5, 1, '#eafcff'); r(5 + v, 11, 4, 1, '#d2f2f8'); r(9 - v, 7, 1, 3, '#7aaec0'); }),
    rock: (v) => mk(16, 16, (r) => stones(r, v, '#6a5d52', '#8a7c6e', '#40362f')),
    drock: (v) => mk(16, 16, (r) => stones(r, v, '#a8743e', '#c8955a', '#6e4822')),
    peak: (v) => mk(16, 16, (r) => stones(r, v, '#b8c2cc', '#e6eef4', '#7e8896')),
    sea: (v, f) => waterTile('#173f5c', '#1f5070', '#4f8aa4', v, f),
    shallow: (v, f) => waterTile('#215a70', '#2a6a80', '#66a8b4', v, f),
    fresh: (v, f) => waterTile('#276a80', '#31798e', '#7cc0c4', v, f),
  };
  function stones(r, v, base, light, dark) { // boulders packed together
    r(0, 0, 16, 16, dark);
    for (const [x, y, w, h] of [[0, 0, 8, 6], [9, 0, 7, 8], [0, 7, 5, 9], [6, 7, 4, 5], [6, 13, 10, 3], [11, 9, 5, 3]]) {
      const xx = (x + v * 5) % 16;
      for (let yy = 0; yy < h - 1; yy++) for (let k = 0; k < w - 1; k++) { if ((k === 0 || k === w - 2) && (yy === 0 || yy === h - 2)) continue; r((xx + k) % 16, y + yy, 1, 1, yy === 0 || k === 0 ? light : yy === h - 2 ? shade(base, -0.2) : base); }
    }
  }
  function waterTile(base, mid, foam, v, f) {
    return mk(16, 16, (r) => {
      r(0, 0, 16, 16, base);
      for (const [x, y, w] of [[1, 3, 6], [9, 8, 5], [3, 13, 4]]) { const xx = (x + v * 5 + f * 2) % 13; r(xx, y, w > 16 - xx ? 16 - xx : w, 1, mid); r(xx + 2, y + 1, Math.min(w, 14 - xx), 1, mid); if ((v + y) % 3 === f % 3) r(xx + 1, y - 1, 2, 1, foam); }
    });
  }
  function bridgeTile(acrossY) { // planks lie across the way; acrossY = one walks north-south
    return mk(16, 16, (r) => {
      r(0, 0, 16, 16, WOOD.m);
      for (let k = 0; k < 16; k += 4) { if (acrossY) { r(0, k, 16, 1, WOOD.h); r(0, k + 3, 16, 1, WOOD.d); r((k * 3 + 5) % 14, k + 1, 1, 1, WOOD.d); } else { r(k, 0, 1, 16, WOOD.h); r(k + 3, 0, 1, 16, WOOD.d); r(k + 1, (k * 3 + 5) % 14, 1, 1, WOOD.d); } }
      if (acrossY) { r(0, 0, 2, 16, WOOD.d); r(14, 0, 2, 16, WOOD.d); r(0, 0, 1, 16, WOOD.l); r(15, 0, 1, 16, '#3a2414'); } else { r(0, 0, 16, 2, WOOD.d); r(0, 14, 16, 2, WOOD.d); r(0, 0, 16, 1, WOOD.l); r(0, 15, 16, 1, '#3a2414'); }
    });
  }
  // trees: wider and much higher than their tile; the trunk stands in the middle of it
  function blob(r, cx, cy, rx, ry, col, seed) { // a round crown with ragged edge, light on top, dark below
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry); if (d > 1 + (rn(x + 40, y + 40, seed) - 0.5) * 0.35) continue;
      const q = rn(x + 20, y + 20, seed + 3);
      r(cx + x, cy + y, 1, 1, y < -ry * 0.35 && q > 0.45 ? shade(col, 0.22) : y > ry * 0.4 && q > 0.35 ? shade(col, -0.28) : q > 0.85 ? shade(col, -0.18) : col);
    }
  }
  const trunk = (r, x, y, w, h, col) => { r(x, y, w, h, col); r(x, y, 1, h, shade(col, 0.25)); r(x + w - 1, y, 1, h, shade(col, -0.3)); r(x - 1, y + h - 2, w + 2, 2, col); };
  function cone(r, cx, top, tiers, widest, col) { // the needle tiers of a spruce
    for (let t = 0; t < tiers; t++) {
      const y0 = top + t * 5, half = Math.round(3 + (widest - 3) * t / Math.max(1, tiers - 1));
      for (let k = 0; k < 7; k++) { const w = Math.max(1, Math.round(half * (k + 1) / 7)); r(cx - w, y0 + k, w * 2, 1, k > 4 ? shade(col, -0.25) : col); r(cx - w, y0 + k, Math.max(1, w >> 1), 1, shade(col, 0.18)); }
    }
  }
  const TREE_ART = [null,
    () => mk(32, 40, (r) => { trunk(r, 14, 25, 5, 15, '#7a4e2a'); blob(r, 16, 17, 14, 12, '#4a9a38', 1); blob(r, 11, 11, 8, 7, '#55a840', 2); blob(r, 21, 12, 8, 7, '#4a9a38', 3); }),            // oak
    () => mk(26, 40, (r) => { trunk(r, 11, 18, 4, 22, '#e8e4d8'); for (let y = 21; y < 38; y += 4) r(11 + (y % 3), y, 2, 1, '#3c3a34'); blob(r, 13, 13, 10, 11, '#7cba48', 4); blob(r, 13, 7, 7, 6, '#8cc854', 5); }), // birch
    () => mk(26, 42, (r) => { trunk(r, 11, 32, 4, 10, '#5c3a22'); cone(r, 13, 2, 6, 12, '#2a6a42'); }),                                                                                    // spruce
    () => mk(22, 32, (r) => { trunk(r, 9, 23, 4, 9, '#5c3a22'); cone(r, 11, 2, 4, 9, '#3c6a52'); r(10, 2, 2, 1, '#e8f0f4'); }),                                                              // small spruce
    () => mk(20, 22, (r) => { trunk(r, 8, 13, 3, 9, '#d8d2c0'); blob(r, 10, 9, 8, 6, '#9aa84c', 6); blob(r, 6, 12, 4, 3, '#a8b454', 7); }),                                                  // dwarf birch
    () => mk(46, 60, (r) => { trunk(r, 19, 24, 8, 36, '#6e4426'); r(22, 26, 1, 30, '#4a2c16'); r(17, 55, 3, 5, '#6e4426'); r(26, 55, 3, 5, '#6e4426'); blob(r, 23, 18, 21, 13, '#1f7a2c', 8); blob(r, 13, 12, 11, 8, '#2a8a34', 9); blob(r, 32, 11, 11, 8, '#1f7a2c', 10); blob(r, 23, 8, 10, 7, '#34973c', 11); for (const x of [8, 15, 31, 38]) r(x, 26, 1, 7 + (x % 5), '#2a8a34'); }), // jungle giant with vines
    () => mk(28, 36, (r) => { trunk(r, 12, 20, 4, 16, '#7a5030'); blob(r, 14, 14, 12, 10, '#2c9038', 12); blob(r, 10, 9, 7, 5, '#3aa044', 13); }),                                              // jungle tree
    () => mk(34, 42, (r) => { for (let y = 12; y < 42; y++) { const x = 15 + Math.round(Math.sin((42 - y) / 30 * 1.6) * 3); r(x, y, 4, 1, y % 4 === 0 ? '#8a6436' : '#b08650'); r(x, y, 1, 1, '#c9a064'); }
      const frond = (dx, dy, col) => { for (let k = 0; k < 15; k++) { const x = 18 + dx * k, y = 11 + Math.round(dy * k + k * k * 0.055); r(Math.round(x), y, 2, 3, col); r(Math.round(x), y, 2, 1, shade(col, 0.22)); } };
      frond(-1.05, -0.55, '#3c9a3a'); frond(1.0, -0.6, '#3c9a3a'); frond(-0.9, 0.05, '#2f8a34'); frond(0.95, 0, '#2f8a34'); frond(-0.35, -0.75, '#4cac44'); frond(0.4, -0.7, '#4cac44'); r(15, 13, 3, 3, '#8a5a2a'); r(19, 14, 3, 3, '#7a4a20'); }), // palm
  ];
  const trees = {};
  function tree(kind) { return trees[kind] || (trees[kind] = outline(TREE_ART[kind](), '#24321c')); }
  // a soft shadow on the ground
  function shadow(ctx, cx, cy, rx, ry, alpha) { ctx.fillStyle = 'rgba(8,14,6,' + alpha + ')'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, 7); ctx.fill(); }
  // draws a tree standing on the tile whose top left corner is (x, y)
  function drawTree(ctx, kind, x, y, s) {
    const c = tree(kind), k = s / TILE;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, Math.round(x + s / 2 - c.width * k / 2), Math.round(y + s - c.height * k), Math.round(c.width * k), Math.round(c.height * k));
  }

  // ------------------------------------------------------------------ the cache: made once, in the browser
  const cache = {};
  function sprite(id, o) {
    o = o || {};
    let key = id;
    if (id === 'grass') key += (o.v || 0) % 3;
    else if (id === 'stove') key += ((o.t || 0) * 6 | 0) % 2;
    else if (id === 'builder') key += o.frame || 0;
    else if (id === 'villager') key += (o.look || 0) + '_' + (o.frame || 0) + '_' + (o.cloth || '') + (o.shoes ? 's' : 'b') + (o.hex || '') + (o.tier || 1) + (o.detail ? o.detail.style + o.detail.accent + o.detail.pattern : '') + 't' + (o.stain || 0);
    else if (id === 'sleeper') key += o.look || 0;
    else if (id === 'meadow') key += o.col + '_' + (o.v || 0);
    else if (id === 'ground') key += o.g + (o.v || 0) + '_' + (o.f || 0);
    else if (id === 'bridge') key += o.ns ? 'v' : 'h';
    else if (id === 'flower') key += o.f + o.n + '_' + o.v + '_' + (o.second || 0);
    else if (ANIMATED[id]) key += ((o.t || 0) * ANIMATED[id] | 0) % 2;
    else if (id === 'chair') key += o.face || '';
    else if (id.indexOf('side_') === 0) key += '|' + (o.g0 | 0) + '|' + (o.g1 | 0);
    else if (id === 'window' || id === 'window_low') key += o.lit ? 'L' : '';
    if (cache[key]) return cache[key];
    let c = null;
    switch (id) {
      case 'meadow': c = meadowTile(o.col, o.v || 0); break;
      case 'flower': c = flowerTile(o.f, o.n, o.v || 0, o.second || 0); break;
      case 'ground': c = GROUND_ART[o.g](o.v || 0, o.f || 0); break;
      case 'bridge': c = bridgeTile(!!o.ns); break;
      case 'side_wall': case 'side_wallC': c = sideFace('wall', id === 'side_wallC', o.g0 | 0, o.g1 | 0); break;
      case 'side_door': case 'side_doorC': c = sideDoor(id === 'side_doorC', o.g0 | 0, o.g1 | 0); break;
      case 'grass': c = grassTile(((o.v || 0) % 3 + 3) % 3); break;
      case 'floor': c = floorTile(); break;
      case 'wall': c = brickWall(TILE + WALL_PX); break;
      case 'wall_low': c = brickWall(TILE + LOW_PX); break;
      case 'window': c = windowOn(brickWall(TILE + WALL_PX), !!o.lit, false); break;
      case 'window_low': c = windowOn(brickWall(TILE + LOW_PX), !!o.lit, true); break;
      case 'door': c = doorSprite(); break;
      case 'bed': c = bedSprite(); break;
      case 'chair': c = chairSprite(o.face); break;
      case 'table': c = tableSprite(); break;
      case 'stove': c = stoveSprite((o.t || 0) * 6 | 0); break;
      case 'bookshelf': c = bookshelfSprite(); break;
      case 'plant': c = plantSprite(); break;
      case 'rug': c = rugSprite(); break;
      case 'lamp': c = lampSprite(); break;
      case 'villager': c = villagerSprite(o.look || 0, o.frame || 0, o.cloth, o.shoes, o.hex, o.tier, o.detail, o.stain); break;
      case 'sleeper': c = sleeperSprite(o.look || 0); break;
      case 'builder': c = builderSprite(o.frame || 0); break;
      default: if (!MORE[id]) return null; c = MORE[id](ANIMATED[id] ? ((o.t || 0) * ANIMATED[id] | 0) % 2 : 0);
    }
    cache[key] = c; return c;
  }

  // draw one sprite on the tile whose top-left corner is (x, y) and whose side is s. o: {lit, t (seconds), p (build progress 0..1 of a wall), v (grass variant), frame (builder)}
  function draw(ctx, id, x, y, s, o) {
    o = o || {};
    const th = themed(id);
    ctx.imageSmoothingEnabled = false;
    const p = o.p == null ? 1 : Math.max(0, Math.min(1, o.p));
    if (o.side && !th && (id === 'wall' || id === 'wall_low' || id === 'window' || id === 'window_low' || id === 'door')) { // a left/right wall: its own pictures
      id = (id === 'door' ? 'side_door' : 'side_wall') + (o.cap ? 'C' : ''); // (a side wall has no window: a door in it is seen edge-on)
    }
    if (th) { // (a rising wall shows only its lower part)
      const w = th.tiles[0] * s, h = th.tiles[1] * s, ih = th.img.height, iw = th.img.width;
      const sh = p >= 1 ? ih : Math.max(1, Math.round(ih * p));
      ctx.drawImage(th.img, 0, ih - sh, iw, sh, x + s / 2 - w / 2, y + s - h * sh / ih, w, h * sh / ih); return;
    }
    const c = sprite(id, o);
    if (!c) return;
    const k = s / TILE;
    const sh = p >= 1 ? c.height : Math.max(1, Math.round(c.height * p)); // the wall rises: only the lower part is there
    ctx.drawImage(c, 0, c.height - sh, c.width, sh, x + (s - c.width * k) / 2, y + s - sh * k, c.width * k, sh * k);
  }

  const api = { shadow, meadowColour, tree, drawTree, IDS, TILE, WALL_PX, LOW_PX, setTheme, loadTheme, themed, setSpriteImage, draw, shade, theme, sprite };
  if (typeof module !== 'undefined') module.exports = api; else root.Art = api;
})(typeof window !== 'undefined' ? window : globalThis);
