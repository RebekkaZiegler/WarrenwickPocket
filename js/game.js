// WARRENWICK POCKET - proof of concept: draw a house with your finger, the builder builds it, rooms are found by what stands in them.
// All graphics are drawn here with canvas shapes (own work, no third-party assets).
(function () {
  const W = 16, H = 22, FLOORS = 3;
  const SAVE = 'warrenwick-pocket-v1';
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
    { id: 'erase', label: 'Erase', cell: null },
  ];
  const KIND_COLOR = { bedroom: '#8fb3d9', kitchen: '#e5b36a', 'reading corner': '#b79adf', 'dining room': '#d98f8f', room: '#cfd8a8' };

  let st = load() || Builder.newState(W, H, FLOORS);
  let floor = 0, tool = TOOLS[0], rooms = [];
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let cs = 20, ox = 0, oy = 0;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (s && s.w === W && s.h === H && s.floors.length === FLOORS) return s;
    } catch (e) { /* no save */ }
    return null;
  }
  function save() { try { localStorage.setItem(SAVE, JSON.stringify(st)); } catch (e) { /* full */ } }

  function layout() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cs = Math.floor(Math.min(r.width / W, r.height / H));
    ox = Math.floor((r.width - cs * W) / 2);
    oy = Math.floor((r.height - cs * H) / 2);
  }

  // ------------------------------------------------------------------ drawing the world
  function drawBlock(c, x, y, ghost) {
    const px = ox + x * cs, py = oy + y * cs;
    ctx.globalAlpha = ghost ? 0.4 : 1;
    if (c.t === 'wall') {
      ctx.fillStyle = '#6b5b4b'; ctx.fillRect(px, py, cs, cs);
      ctx.fillStyle = '#85735f'; ctx.fillRect(px + 2, py + 2, cs - 4, cs / 2 - 3);
      ctx.fillStyle = '#5a4b3d'; ctx.fillRect(px + 2, py + cs / 2 + 1, cs - 4, cs / 2 - 3);
    } else if (c.t === 'window') {
      ctx.fillStyle = '#6b5b4b'; ctx.fillRect(px, py, cs, cs);
      ctx.fillStyle = '#9fd8f0'; ctx.fillRect(px + 3, py + 3, cs - 6, cs - 6);
      ctx.fillStyle = '#6b5b4b'; ctx.fillRect(px + cs / 2 - 1, py + 3, 2, cs - 6);
    } else if (c.t === 'door') {
      ctx.fillStyle = '#6b5b4b'; ctx.fillRect(px, py, cs, cs);
      ctx.fillStyle = '#b07a3e'; ctx.fillRect(px + 3, py + 2, cs - 6, cs - 4);
      ctx.fillStyle = '#e8c872'; ctx.beginPath(); ctx.arc(px + cs - 7, py + cs / 2, 2, 0, 7); ctx.fill();
    } else {
      drawItem(c.kind, px, py);
    }
    ctx.globalAlpha = 1;
  }

  function drawItem(kind, px, py) {
    const m = cs * 0.12;
    if (kind === 'bed') {
      ctx.fillStyle = '#7a4f3a'; ctx.fillRect(px + m, py + m, cs - 2 * m, cs - 2 * m);
      ctx.fillStyle = '#d96b6b'; ctx.fillRect(px + m + 2, py + cs * 0.4, cs - 2 * m - 4, cs * 0.45 - 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(px + m + 2, py + m + 2, cs - 2 * m - 4, cs * 0.22);
    } else if (kind === 'chair') {
      ctx.fillStyle = '#a8743c'; ctx.fillRect(px + cs * 0.25, py + cs * 0.25, cs * 0.5, cs * 0.5);
      ctx.fillStyle = '#7d5429'; ctx.fillRect(px + cs * 0.25, py + cs * 0.2, cs * 0.5, cs * 0.12);
    } else if (kind === 'table') {
      ctx.fillStyle = '#b98550'; ctx.fillRect(px + m, py + m, cs - 2 * m, cs - 2 * m);
      ctx.fillStyle = '#8c6236'; ctx.fillRect(px + m + 2, py + m + 2, cs - 2 * m - 4, cs - 2 * m - 4);
    } else if (kind === 'stove') {
      ctx.fillStyle = '#4a4a50'; ctx.fillRect(px + m, py + m, cs - 2 * m, cs - 2 * m);
      ctx.fillStyle = '#ff8a3c'; ctx.beginPath(); ctx.arc(px + cs / 2, py + cs / 2, cs * 0.17, 0, 7); ctx.fill();
    } else if (kind === 'bookshelf') {
      ctx.fillStyle = '#6a4326'; ctx.fillRect(px + m, py + m, cs - 2 * m, cs - 2 * m);
      const cols = ['#c25b5b', '#5b8fc2', '#6ab06a', '#d9b44a'];
      for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(px + m + 2 + i * (cs - 2 * m - 4) / 4, py + m + 3, (cs - 2 * m - 4) / 4 - 1, cs - 2 * m - 6); }
    } else if (kind === 'plant') {
      ctx.fillStyle = '#a0522d'; ctx.fillRect(px + cs * 0.36, py + cs * 0.6, cs * 0.28, cs * 0.25);
      ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.arc(px + cs / 2, py + cs * 0.45, cs * 0.24, 0, 7); ctx.fill();
    } else if (kind === 'rug') {
      ctx.fillStyle = '#b04a8a'; ctx.fillRect(px + 2, py + 2, cs - 4, cs - 4);
      ctx.fillStyle = '#e6b3d4'; ctx.fillRect(px + 5, py + 5, cs - 10, cs - 10);
    }
  }

  function render() {
    const r = canvas.getBoundingClientRect();
    ctx.fillStyle = '#1d2a22'; ctx.fillRect(0, 0, r.width, r.height);
    ctx.fillStyle = '#7fb069'; ctx.fillRect(ox, oy, cs * W, cs * H); // grass = outside
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if ((x + y) % 2) { ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs); }
    }
    // the floor below, faint: one sees what one builds on
    if (floor > 0) {
      const below = st.floors[floor - 1];
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < below.cells.length; i++) if (below.cells[i]) drawBlock(below.cells[i], i % W, Math.floor(i / W), false);
      ctx.globalAlpha = 1;
    }
    const fl = st.floors[floor];
    // the rooms: tinted floors with a label
    for (const rm of rooms) {
      ctx.fillStyle = KIND_COLOR[rm.kind] || '#ddd';
      ctx.globalAlpha = 0.85;
      for (const [x, y] of rm.cells) ctx.fillRect(ox + x * cs, oy + y * cs, cs, cs);
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < fl.cells.length; i++) if (fl.cells[i]) drawBlock(fl.cells[i], i % W, Math.floor(i / W), false);
    // planned, not yet built: a ghost
    for (let i = 0; i < fl.plan.length; i++) {
      const p = fl.plan[i], c = fl.cells[i];
      if (p && !(c && c.t === p.t && c.kind === p.kind)) drawBlock(p, i % W, Math.floor(i / W), true);
      else if (!p && c) { ctx.strokeStyle = '#ff5050'; ctx.lineWidth = 2; const px = ox + (i % W) * cs, py = oy + Math.floor(i / W) * cs; ctx.strokeRect(px + 3, py + 3, cs - 6, cs - 6); }
    }
    // room labels and warnings
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const rm of rooms) {
      let sx = 0, sy = 0;
      for (const [x, y] of rm.cells) { sx += x; sy += y; }
      const cx = ox + (sx / rm.cells.length + 0.5) * cs, cy = oy + (sy / rm.cells.length + 0.5) * cs;
      ctx.font = 'bold ' + Math.max(10, cs * 0.5) + 'px sans-serif';
      ctx.fillStyle = rm.needsDoor ? '#b00020' : '#222';
      ctx.fillText(rm.needsDoor ? 'needs a door!' : rm.kind, cx, cy);
    }
    // the builder
    const b = st.builder;
    if (b.f === floor) {
      const bx = ox + (b.x + 0.5) * cs, by = oy + (b.y + 0.5) * cs;
      ctx.fillStyle = '#3b6fb6'; ctx.beginPath(); ctx.arc(bx, by, cs * 0.32, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(bx, by - cs * 0.12, cs * 0.17, 0, 7); ctx.fill();
      ctx.fillStyle = '#d9a13a'; ctx.fillRect(bx - cs * 0.22, by - cs * 0.36, cs * 0.44, cs * 0.12); // hard hat
    }
  }

  // ------------------------------------------------------------------ the panel: what the rooms are worth
  function refresh() {
    rooms = Rooms.findRooms(st.floors[floor]);
    const all = st.floors.map((f) => Rooms.findRooms(f));
    const lines = [];
    all.forEach((rs, i) => rs.forEach((rm) => lines.push('Floor ' + (i + 1) + ': ' + rm.kind + (rm.needsDoor ? ' (needs a door)' : '') + ' - doors ' + rm.doors + ', windows ' + rm.windows + ', decoration ' + rm.deco + ' = happiness ' + rm.happiness)));
    const pend = Builder.pending(st).length;
    document.getElementById('info').textContent = (pend ? 'Builder: ' + pend + ' blocks to go. ' : '') + (lines.length ? lines.join('\n') : 'Draw walls around a space: a closed space is a room.');
    document.querySelectorAll('.floorbtn').forEach((b, i) => b.classList.toggle('on', i === floor));
    save();
  }

  // ------------------------------------------------------------------ input: draw with finger or mouse
  let drawing = false;
  function cellFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    return [Math.floor((e.clientX - r.left - ox) / cs), Math.floor((e.clientY - r.top - oy) / cs)];
  }
  function paint(e) {
    const [x, y] = cellFromEvent(e);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    Builder.draw(st, floor, x, y, tool.cell);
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
    const fb = document.getElementById('floors');
    for (let i = 0; i < FLOORS; i++) {
      const b = document.createElement('button');
      b.textContent = 'Floor ' + (i + 1); b.className = 'floorbtn';
      b.onclick = () => { floor = i; refresh(); };
      fb.appendChild(b);
    }
    document.getElementById('reset').onclick = () => { if (confirm('Start a new house?')) { st = Builder.newState(W, H, FLOORS); floor = 0; refresh(); } };
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const was = Builder.pending(st).length;
    Builder.step(st, dt);
    if (Builder.pending(st).length !== was) refresh();
    render();
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
  buildUi(); layout(); refresh();
  requestAnimationFrame(frame);
  window.__game = { get st() { return st; }, setFloor(i) { floor = i; refresh(); }, setTool(id) { tool = TOOLS.find((t) => t.id === id); } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
