// WARRENWICK POCKET - proof of concept: draw a one-storey house with your finger, the builder builds it (walls visibly rise, furniture is simply placed),
// closed spaces are rooms named by their furniture, windows and lamps matter at night. Stardew-like view: everything seen from the front / slightly above.
// All pictures come from Art (js/art.js): default = drawn with shapes, exchangeable by a theme (?theme=name loads themes/name/theme.json).
(function () {
  const W = 12, H = 14;
  const SAVE = 'warrenwick-pocket-v3';
  const TOOLS = [
    { id: 'wall', label: 'Wall', cell: { t: 'wall' } },
    { id: 'window', label: 'Window', cell: { t: 'window' } },
    { id: 'door', label: 'Door', cell: { t: 'door' } },
    { id: 'bed', label: 'Bed', cell: { t: 'item', kind: 'bed' } },
    { id: 'chair', label: 'Chair', cell: { t: 'item', kind: 'chair' } },
    { id: 'table', label: 'Table', cell: { t: 'item', kind: 'table' } },
    { id: 'stove', label: 'Stove', cell: { t: 'item', kind: 'stove' } },
    { id: 'bookshelf', label: 'Books', cell: { t: 'item', kind: 'bookshelf' } },
    { id: 'plant', label: 'Plant', cell: { t: 'item', kind: 'plant' } },
    { id: 'rug', label: 'Rug', cell: { t: 'item', kind: 'rug' } },
    { id: 'lamp', label: 'Lamp', cell: { t: 'item', kind: 'lamp' } },
    { id: 'erase', label: 'Erase', cell: null },
  ];
  const TIMES = ['day', 'dusk', 'night'];
  const WALL_H = 14 / 16; // wall height in tiles (the art: 14 pixels above the tile)

  let st = load() || Builder.newState(W, H, 1);
  let tool = TOOLS[0], rooms = [], mode = 'day';
  const pops = {};                  // cell index -> time the furniture was placed (a little pop)
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let cs = 20, ox = 0, oy = 0, cw = 0, ch = 0, clock = 0;

  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (s && s.w === W && s.h === H && s.floors.length === 1) { s.events = []; s.work = null; return s; } } catch (e) { /* no save */ }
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

  function drawBlockAt(c, x, y, o) {
    const px = ox + x * cs, py = oy + y * cs;
    if (c.t === 'wall') Art.draw(ctx, wallId(x, y), px, py, cs, o);
    else if (c.t === 'window') Art.draw(ctx, low(x, y) ? 'window_low' : 'window', px, py, cs, o);
    else if (c.t === 'door') Art.draw(ctx, 'door', px, py, cs, o);
    else Art.draw(ctx, c.kind, px, py, cs, o);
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
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) Art.draw(ctx, inRoom.has(y * W + x) ? 'floor' : 'grass', ox + x * cs, oy + y * cs, cs, { v: (x * 7 + y * 13) % 11 === 0 ? 2 : (x + y * 3) % 2 });
    const w = st.work, b = st.builder;
    const lit = new Set(rooms.filter((r) => r.lit).flatMap((r) => r.cells.map(([x, y]) => y * W + x)));
    // everything in rows from the back to the front (so that the front hides the back)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x, c = fl().cells[i];
        const working = w && w.i === i;
        if (c && !(working && w.erase)) {
          const o = { t: clock, lit: mode === 'night' && lit.has((y + 1) * W + x) };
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
        } else if (!p && c) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cs + 2, oy + y * cs - (isWallish(c) ? cs * WALL_H * 0.5 : 0), cs - 4, cs - 2); }
      }
      if (Math.floor(b.y + 0.5) === y || (y === H - 1 && b.y >= H - 0.5)) drawBuilder();
    }
    lighting();
    labels();
  }

  function drawBuilder() {
    const b = st.builder, working = !!st.work;
    const bob = working ? 0 : Math.abs(Math.sin(clock * 10)) * cs * 0.05 * (Builder.pending(st).length ? 1 : 0);
    const frame = working ? (Math.floor(clock * 5) % 2 ? 2 : 1) : 0;
    Art.draw(ctx, 'builder', Math.round(ox + b.x * cs), Math.round(oy + b.y * cs - bob), cs, { t: clock, frame });
  }

  function labels() {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const rm of rooms) {
      let sx = 0, sy = 0; for (const [x, y] of rm.cells) { sx += x; sy += y; }
      const cx = ox + (sx / rm.cells.length + 0.5) * cs, cy = oy + (sy / rm.cells.length + 0.5) * cs - cs * 0.5;
      const text = rm.needsDoor ? 'needs a door!' : rm.kind;
      ctx.font = 'bold ' + Math.max(10, cs * 0.45) + 'px sans-serif';
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = rm.needsDoor ? 'rgba(176,0,32,0.85)' : 'rgba(30,30,30,0.6)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6, 6) : ctx.rect(cx - tw / 2, cy - cs * 0.3, tw, cs * 0.6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(text, cx, cy);
    }
  }

  // ------------------------------------------------------------------ light: day beams through windows, night = dark with lamps, fire and moonlight
  const cellCentre = (x, y) => [ox + (x + 0.5) * cs, oy + (y + 0.5) * cs];
  function beams(fn) {
    // a window in a wall with the inside of a room south of it throws a beam onto the floor
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) {
      const c = cellAt(x, y);
      if (c && c.t === 'window' && inRoom.has((y + 1) * W + x)) fn(x, y);
    }
  }
  function beamPath(x, y, k) {
    const bx = ox + x * cs, by = oy + (y + 1) * cs, len = cs * 3.6;
    ctx.beginPath(); ctx.moveTo(bx + cs * 0.15, by); ctx.lineTo(bx + cs * 0.85, by); ctx.lineTo(bx + cs * 0.85 + cs * k, by + len); ctx.lineTo(bx + cs * 0.15 + cs * k, by + len); ctx.closePath();
  }
  function clipRooms() { ctx.beginPath(); for (const r of rooms) for (const [x, y] of r.cells) ctx.rect(ox + x * cs, oy + y * cs, cs, cs); ctx.clip(); }

  const off = document.createElement('canvas');
  function lighting() {
    if (mode === 'day') {
      ctx.save(); clipRooms();
      beams((x, y) => { const g = ctx.createLinearGradient(0, oy + (y + 1) * cs, 0, oy + (y + 4.6) * cs); g.addColorStop(0, 'rgba(255,244,170,0.55)'); g.addColorStop(1, 'rgba(255,244,170,0)'); beamPath(x, y, 0.8); ctx.fillStyle = g; ctx.fill(); });
      ctx.restore();
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (off.width !== canvas.width || off.height !== canvas.height) { off.width = canvas.width; off.height = canvas.height; }
    const o = off.getContext('2d'); o.setTransform(dpr, 0, 0, dpr, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, cw, ch);
    o.fillStyle = mode === 'dusk' ? 'rgba(70,40,90,0.40)' : 'rgba(8,12,48,0.66)'; o.fillRect(0, 0, cw, ch);
    o.globalCompositeOperation = 'destination-out';
    const lights = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = cellAt(x, y); if (c && c.t === 'item' && (c.kind === 'lamp' || c.kind === 'stove')) { const [cx, cy] = cellCentre(x, y); lights.push({ x: cx, y: cy - cs * (c.kind === 'lamp' ? 0.2 : 0), r: cs * (c.kind === 'lamp' ? 4.2 : 2.6), kind: c.kind }); } }
    for (const L of lights) { const g = o.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.beginPath(); o.arc(L.x, L.y, L.r, 0, 7); o.fill(); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore();
    ctx.globalCompositeOperation = 'screen';
    for (const L of lights) { const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 0.8); const col = L.kind === 'stove' ? '255,140,50' : '255,200,100'; g.addColorStop(0, 'rgba(' + col + ',0.5)'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, L.r * 0.8, 0, 7); ctx.fill(); }
    ctx.save(); clipRooms();
    beams((x, y) => { const g = ctx.createLinearGradient(0, oy + (y + 1) * cs, 0, oy + (y + 4.6) * cs); const col = mode === 'dusk' ? '255,170,90' : '150,175,255'; g.addColorStop(0, 'rgba(' + col + ',0.5)'); g.addColorStop(1, 'rgba(' + col + ',0)'); beamPath(x, y, 0.7); ctx.fillStyle = g; ctx.fill(); });
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  // ------------------------------------------------------------------ the panel: what the rooms are worth
  function refresh() {
    rooms = Rooms.findRooms(fl());
    const lines = rooms.map((rm) => rm.kind + (rm.needsDoor ? ' (needs a door)' : '') + ': doors ' + rm.doors + ', windows ' + rm.windows + ', decoration ' + rm.deco + (rm.lit ? ', lit at night' : ', dark at night') + ' = happiness ' + rm.happiness);
    const pend = Builder.pending(st).length;
    document.getElementById('info').textContent = (pend ? 'Builder: ' + pend + ' blocks to go. ' : '') + (lines.length ? lines.join('\n') : 'Draw walls around a space: a closed space is a room.');
    save();
  }

  // ------------------------------------------------------------------ input: draw with finger or mouse
  let drawing = false;
  function cellFromEvent(e) { const r = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - r.left - ox) / cs), Math.floor((e.clientY - r.top - oy) / cs)]; }
  function paint(e) {
    const [x, y] = cellFromEvent(e);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    Builder.draw(st, 0, x, y, tool.cell);
    refresh();
  }
  canvas.addEventListener('pointerdown', (e) => { drawing = true; canvas.setPointerCapture(e.pointerId); paint(e); });
  canvas.addEventListener('pointermove', (e) => { if (drawing) paint(e); });
  canvas.addEventListener('pointerup', () => { drawing = false; });
  canvas.addEventListener('pointercancel', () => { drawing = false; });

  function buildUi() {
    const tb = document.getElementById('tools');
    TOOLS.forEach((t) => {
      const b = document.createElement('button');
      b.textContent = t.label; b.className = 'toolbtn' + (t === tool ? ' on' : '');
      b.onclick = () => { tool = t; document.querySelectorAll('.toolbtn').forEach((x) => x.classList.toggle('on', x === b)); };
      tb.appendChild(b);
    });
    const tm = document.getElementById('times');
    TIMES.forEach((t) => {
      const b = document.createElement('button');
      b.textContent = t === 'day' ? 'Day' : t === 'dusk' ? 'Dusk' : 'Night'; b.className = 'timebtn' + (t === mode ? ' on' : '');
      b.onclick = () => { mode = t; document.querySelectorAll('.timebtn').forEach((x) => x.classList.toggle('on', x === b)); };
      tm.appendChild(b);
    });
    const LOOKS = ['', 'kenney_rpg'], LOOK_NAMES = ['Look: own', 'Look: Kenney'];
    let lookI = Math.max(0, LOOKS.indexOf(new URLSearchParams(location.search).get('theme') || ''));
    const lb = document.getElementById('look'); lb.textContent = LOOK_NAMES[lookI];
    lb.onclick = () => { lookI = (lookI + 1) % LOOKS.length; lb.textContent = LOOK_NAMES[lookI]; if (LOOKS[lookI]) Art.loadTheme('themes/' + LOOKS[lookI] + '/theme.json').catch(() => {}); else Art.setTheme(null); };
    document.getElementById('reset').onclick = () => { if (confirm('Start a new house?')) { st = Builder.newState(W, H, 1); refresh(); } };
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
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
  window.__game = { geometry() { return { cs, ox, oy }; }, get st() { return st; }, setMode(m) { mode = m; }, setTool(id) { tool = TOOLS.find((t) => t.id === id); }, refresh, get clock() { return clock; }, advance(sec) { const n = Math.ceil(sec / 0.05); for (let i = 0; i < n; i++) { Builder.step(st, 0.05); clock += 0.05; for (const e of st.events) if (e.cell && e.cell.t === 'item') pops[e.i] = clock; st.events.length = 0; } refresh(); render(); } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
