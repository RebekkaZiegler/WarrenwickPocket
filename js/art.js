// ART: every picture of the game goes through here, so the graphics can be exchanged later (own or bought).
// Default: drawn with shapes in code (own work, license free). A THEME replaces single sprites with images:
//   themes/<name>/theme.json  =  { "name": "...", "sprites": { "bed": {"src": "bed.png", "tiles": [1, 1]}, "wall": {"src": "wall.png", "tiles": [1, 2]} } }
// The image is drawn as wide as `tiles[0]` tiles, `tiles[1]` tiles high, standing on the bottom edge of its tile. Sprites that the theme does not know stay in the default look,
// so a theme can be built up piece by piece. Sprite ids: floor wall wall_low window door bed chair table stove bookshelf plant rug lamp builder grass.
(function (root) {
  const theme = { name: 'default', sprites: {} };
  const IDS = ['floor', 'wall', 'wall_low', 'window', 'door', 'bed', 'chair', 'table', 'stove', 'bookshelf', 'plant', 'rug', 'lamp', 'builder', 'grass'];
  const C = { floor: '#f2d08a', floor2: '#e6bd70', wall: '#c9a574', wall2: '#b58f5c', frame: '#7b5b46', wood: '#d19254', glass: '#8fdcff', bed: '#ee5566', sheet: '#ffffff', leaf: '#3fc05a', dirt: '#b98a58', grass: '#7ccf5a', grass2: '#6fc04e', skin: '#ffd2a8', hat: '#ffc933', coat: '#e8504a' };

  function shade(hex, k) { const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1); }

  // ------------------------------------------------------------------ themes
  function setTheme(t) { theme.name = (t && t.name) || 'default'; theme.sprites = (t && t.sprites) || {}; }
  // a sprite of the theme that has a picture, or null (-> default look)
  function themed(id) { const s = theme.sprites[id]; return s && s.img ? s : null; }
  function loadTheme(url) { // browser only: reads theme.json and its pictures
    return fetch(url).then((r) => r.json()).then((j) => {
      const base = url.replace(/[^/]*$/, '');
      const sprites = {};
      return Promise.all(Object.keys(j.sprites || {}).map((id) => new Promise((res) => {
        const img = new Image();
        img.onload = () => { sprites[id] = { img, tiles: j.sprites[id].tiles || [1, 1] }; res(); };
        img.onerror = () => res(); // a missing picture: that sprite stays in the default look
        img.src = base + j.sprites[id].src;
      }))).then(() => { setTheme({ name: j.name, sprites }); return theme.name; });
    });
  }
  function setSpriteImage(id, img, tiles) { theme.sprites[id] = { img, tiles: tiles || [1, 1] }; } // (for tests and for tools)

  // ------------------------------------------------------------------ drawing
  // draw one sprite on the tile whose top-left corner is (x, y) and whose side is s. o: {h (wall height in px), lit, t (seconds), p (build progress 0..1)}
  function draw(ctx, id, x, y, s, o) {
    o = o || {};
    const th = themed(id);
    if (th) {
      const w = th.tiles[0] * s, h = th.tiles[1] * s;
      ctx.drawImage(th.img, x + s / 2 - w / 2, y + s - h, w, h);
      return;
    }
    const fn = DEFAULT[id];
    if (fn) fn(ctx, x, y, s, o);
  }

  const L = (ctx, w) => { ctx.lineWidth = w; ctx.strokeStyle = 'rgba(40,28,20,0.85)'; ctx.stroke(); };
  const rect = (ctx, x, y, w, h, col, r, lw) => { ctx.beginPath(); if (r && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fillStyle = col; ctx.fill(); if (lw !== 0) L(ctx, lw || 1.2); };
  const circ = (ctx, x, y, r, col, lw) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill(); if (lw !== 0) L(ctx, lw || 1.2); };
  const ell = (ctx, x, y, rx, ry, col, lw) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = col; ctx.fill(); if (lw) L(ctx, lw); };

  const DEFAULT = {
    grass(ctx, x, y, s) { ctx.fillStyle = C.grass; ctx.fillRect(x, y, s, s); ctx.fillStyle = C.grass2; ctx.fillRect(x + s * 0.2, y + s * 0.3, s * 0.25, s * 0.12); ctx.fillRect(x + s * 0.6, y + s * 0.7, s * 0.25, s * 0.12); },
    floor(ctx, x, y, s) { ctx.fillStyle = C.floor; ctx.fillRect(x, y, s, s); ctx.fillStyle = C.floor2; ctx.fillRect(x, y + s * 0.74, s, Math.max(1, s * 0.08)); ctx.fillRect(x, y + s * 0.24, s, Math.max(1, s * 0.06)); },
    // a wall block: front face of height o.h standing on the tile; o.p < 1 = it is still rising (the builder is working on it)
    wall(ctx, x, y, s, o) {
      const full = o.h != null ? o.h : s * 0.9, p = o.p == null ? 1 : o.p;
      const hh = s + full;                       // face from the top of the wall down to the bottom of the tile
      const h = hh * p;                          // the part built so far
      ctx.save(); ctx.beginPath(); ctx.rect(x - 2, y + s - h - 2, s + 4, h + 4); ctx.clip();
      rect(ctx, x, y - full, s, hh, C.wall, 0, 1.2);
      ctx.fillStyle = shade(C.wall, 0.25); ctx.fillRect(x + 1, y - full + 1, s - 2, s * 0.28);            // the top of the wall
      ctx.fillStyle = C.wall2; for (let yy = y - full + s * 0.5; yy < y + s - 2; yy += s * 0.5) ctx.fillRect(x + 1, yy, s - 2, 1); // brick rows
      ctx.restore();
    },
    wall_low(ctx, x, y, s, o) { DEFAULT.wall(ctx, x, y, s, { h: s * 0.25, p: o.p }); },
    window(ctx, x, y, s, o) {
      DEFAULT.wall(ctx, x, y, s, o);
      const full = o.h != null ? o.h : s * 0.9, p = o.p == null ? 1 : o.p; if (p < 0.99) return;
      const wx = x + s * 0.18, wy = y - full + s * 0.4, ww = s * 0.64, wh = full + s * 0.2;
      rect(ctx, wx, wy, ww, wh, C.frame, 1, 1); rect(ctx, wx + 1.5, wy + 1.5, ww - 3, wh - 3, o.lit ? '#ffe08a' : C.glass, 0, 0);
      ctx.fillStyle = C.frame; ctx.fillRect(wx + ww / 2 - 0.6, wy + 1.5, 1.2, wh - 3); ctx.fillRect(wx + 1.5, wy + wh / 2 - 0.6, ww - 3, 1.2);
    },
    door(ctx, x, y, s, o) {
      DEFAULT.wall(ctx, x, y, s, { h: s * 0.25, p: o.p });
      if (o.p != null && o.p < 0.99) return;
      rect(ctx, x + s * 0.12, y - s * 0.28, s * 0.76, s * 1.28, C.wood, 2, 1.2); circ(ctx, x + s * 0.74, y + s * 0.38, Math.max(1, s * 0.06), '#f6d56a', 0.8);
    },
    bed(ctx, x, y, s) { rect(ctx, x + s * 0.06, y - s * 0.32, s * 0.88, s * 0.34, shade(C.wood, -0.1), 2); rect(ctx, x + s * 0.06, y + s * 0.02, s * 0.88, s * 0.9, C.bed, 3); rect(ctx, x + s * 0.14, y + s * 0.08, s * 0.72, s * 0.24, C.sheet, 2, 1); rect(ctx, x + s * 0.06, y + s * 0.45, s * 0.88, s * 0.47, shade(C.bed, -0.12), 3); },
    chair(ctx, x, y, s) { rect(ctx, x + s * 0.22, y + s * 0.5, s * 0.56, s * 0.42, C.wood, 2); rect(ctx, x + s * 0.22, y + s * 0.1, s * 0.56, s * 0.42, shade(C.wood, -0.15), 2); },
    table(ctx, x, y, s) { rect(ctx, x + s * 0.06, y + s * 0.38, s * 0.88, s * 0.24, C.wood, 2); rect(ctx, x + s * 0.12, y + s * 0.6, s * 0.14, s * 0.34, shade(C.wood, -0.2), 1); rect(ctx, x + s * 0.74, y + s * 0.6, s * 0.14, s * 0.34, shade(C.wood, -0.2), 1); },
    stove(ctx, x, y, s, o) { rect(ctx, x + s * 0.08, y - s * 0.2, s * 0.84, s * 1.1, '#555a64', 2); rect(ctx, x + s * 0.22, y + s * 0.28, s * 0.56, s * 0.38, '#2b2b30', 1, 1); circ(ctx, x + s * 0.5, y + s * 0.5, s * (0.11 + 0.02 * Math.sin((o.t || 0) * 9)), '#ff9a3c', 0.6); },
    bookshelf(ctx, x, y, s) { rect(ctx, x + s * 0.04, y - s * 0.7, s * 0.92, s * 1.62, '#6b4527', 2); for (let r = 0; r < 3; r++) ['#d85a5a', '#5a8fd8', '#62b86c', '#e0b840', '#a45de0'].forEach((k, i) => { ctx.fillStyle = k; ctx.fillRect(x + s * 0.12 + i * s * 0.15, y - s * 0.6 + r * s * 0.5, s * 0.12, s * 0.4); }); },
    plant(ctx, x, y, s) { rect(ctx, x + s * 0.3, y + s * 0.55, s * 0.4, s * 0.38, C.dirt, 1.5); for (let i = 0; i < 5; i++) { ctx.save(); ctx.translate(x + s * 0.5, y + s * 0.58); ctx.rotate(-1.0 + i * 0.5); ctx.beginPath(); ctx.ellipse(0, -s * 0.22, s * 0.1, s * 0.22, 0, 0, 7); ctx.fillStyle = C.leaf; ctx.fill(); L(ctx, 0.9); ctx.restore(); } },
    rug(ctx, x, y, s) { ell(ctx, x + s / 2, y + s / 2, s * 0.46, s * 0.3, '#c24a8a', 1.2); ell(ctx, x + s / 2, y + s / 2, s * 0.28, s * 0.17, '#f0b6d8', 0); },
    lamp(ctx, x, y, s) { rect(ctx, x + s * 0.46, y + s * 0.2, s * 0.08, s * 0.72, '#7b5b46', 0.5, 1); rect(ctx, x + s * 0.28, y - s * 0.25, s * 0.44, s * 0.5, '#ffd45e', 2); },
    // the builder (hard hat); o.swing = 0..1 hammer arm while he works
    builder(ctx, x, y, s, o) {
      ell(ctx, x + s / 2, y + s * 0.96, s * 0.38, s * 0.12, 'rgba(0,40,0,0.22)', 0);
      rect(ctx, x + s * 0.28, y + s * 0.62, s * 0.18, s * 0.34, '#4a3a38', 1.5); rect(ctx, x + s * 0.54, y + s * 0.62, s * 0.18, s * 0.34, '#4a3a38', 1.5);
      rect(ctx, x + s * 0.2, y + s * 0.18, s * 0.6, s * 0.52, C.coat, 3);
      const sw = Math.sin((o.t || 0) * 14) * (o.working ? 1 : 0.15);
      ctx.save(); ctx.translate(x + s * 0.8, y + s * 0.3); ctx.rotate(-0.6 + sw * 0.9); rect(ctx, 0, -s * 0.05, s * 0.34, s * 0.1, '#8a5a32', 1, 0.8); rect(ctx, s * 0.26, -s * 0.14, s * 0.14, s * 0.28, '#9aa0aa', 1, 0.8); ctx.restore(); // hammer
      circ(ctx, x + s / 2, y - s * 0.1, s * 0.34, C.skin, 1.2);
      ell(ctx, x + s / 2, y - s * 0.3, s * 0.42, s * 0.14, C.hat, 1.2); ctx.beginPath(); ctx.arc(x + s / 2, y - s * 0.3, s * 0.3, Math.PI, 0); ctx.fillStyle = C.hat; ctx.fill(); L(ctx, 1.2);
      circ(ctx, x + s * 0.4, y - s * 0.1, s * 0.04, '#2a2a2a', 0); circ(ctx, x + s * 0.6, y - s * 0.1, s * 0.04, '#2a2a2a', 0);
    },
  };

  const api = { IDS, setTheme, loadTheme, themed, setSpriteImage, draw, shade, theme };
  if (typeof module !== 'undefined') module.exports = api; else root.Art = api;
})(typeof window !== 'undefined' ? window : globalThis);
