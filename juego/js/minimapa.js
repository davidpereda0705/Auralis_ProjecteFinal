'use strict';
/* =========================================================
   MINIMAPA
   · Esquina superior derecha: la zona alrededor del jugador, con el norte arriba.
     Muestra el terreno, los edificios y sus puertas, las salidas a otras zonas,
     a los personajes (rojo = entrenador sin derrotar), los objetos y al jugador
     con una flecha que indica hacia dónde mira.
   · Niebla de exploración: en las zonas exteriores solo se ve lo que ya has
     recorrido. Se guarda con la partida (G.mm).
   · Tecla N, TAB, la opción MAPA del menú o un clic/toque en el minimapa: abre
     el mapa grande, con dos pestañas (ZONA e ISLA) que se cambian con ←/→.
     En el mapa grande: Z oculta o muestra el minimapa, ↑/↓ cambian su zoom.
   ========================================================= */
const MM = {
  T: 8,                 // píxeles por casilla en el lienzo base
  REVEAL: 5,            // radio que se descubre alrededor del jugador
  ZOOMS: [7, 10, 14],   // casillas visibles desde el centro hasta el borde
  base: null, baseKey: '', fog: null, fogId: '', lastTile: '', el: null, cv: null, name: null, open: false,
};
if (OPT.minimap === undefined) OPT.minimap = 1;
if (OPT.mmZoom === undefined) OPT.mmZoom = 1;

// Posición de cada zona en el mapa de la isla (columnas/filas) e iconos de las puertas
const MM_ISLA = { ruinas: [0, 0], cumbre: [0, 1], bosque: [0, 2], veloria: [1, 2], lago: [2, 2], crater: [2, 3] };
const MM_ICON = { casa: '⌂', casa2: '⌂', santuario: '✚', tienda: '◈', lab: '⚗', domo: '◉' };
const MM_INT_COL = { '_': '#b8865a', '=': '#d6dbe3', '~': '#8a5ad8', D: '#7a3a3a', '#': '#3a3448', X: '#6a4ad8', W: '#2a6ab8' };

// ---------------------------------------------------------------- niebla de exploración
function mmFogFor(m) {
  if (MM.fogId === m.id && MM.fog && MM.fogG === G) return MM.fog;
  G.mm = G.mm || {};
  const n = m.w * m.h, s = G.mm[m.id];
  MM.fog = new Uint8Array(n);
  if (m.interior) MM.fog.fill(1);
  else if (typeof s === 'string' && s.length === n) for (let i = 0; i < n; i++) MM.fog[i] = s.charCodeAt(i) === 49 ? 1 : 0;
  MM.fogId = m.id; MM.fogG = G; MM.lastTile = ''; MM.fogDirty = true;
  if (!G.mm[m.id]) G.mm[m.id] = m.interior ? '1' : '0'.repeat(n); // también marca la zona como visitada
  return MM.fog;
}
function mmReveal(m) {
  const fog = mmFogFor(m), key = m.id + ':' + G.x + ',' + G.y;
  if (key === MM.lastTile) return false;
  MM.lastTile = key;
  if (m.interior) return false;
  let changed = false;
  const R = MM.REVEAL;
  for (let y = G.y - R; y <= G.y + R; y++) for (let x = G.x - R; x <= G.x + R; x++) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
    if ((x - G.x) ** 2 + (y - G.y) ** 2 > R * R + 1) continue;
    const i = y * m.w + x; if (!fog[i]) { fog[i] = 1; changed = true; }
  }
  if (changed) { let s = ''; for (let i = 0; i < fog.length; i++) s += fog[i] ? '1' : '0'; G.mm[m.id] = s; }
  return changed;
}

// ---------------------------------------------------------------- lienzo base de la zona
function mmTileCol(m, t, x, y) {
  const pc = m.paints[x + ',' + y];
  if (m.interior) return pc || MM_INT_COL[t] || (m.fill === '_' ? '#b8865a' : '#d6dbe3');
  const B = BIOMES[m.biome] || BIOMES.grass;
  if (t === 'R' && G.flags[`rock:${m.id}:${x},${y}`]) return B['.'];
  return pc || B[t] || B['.'];
}
function mmBuildBase(m) {
  const T = MM.T, c = mkCanvas(m.w * T, m.h * T), g = c.getContext('2d'), B = BIOMES[m.biome] || BIOMES.grass;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const t = m.grid[y][x], px = x * T, py = y * T;
    g.fillStyle = mmTileCol(m, t, x, y); g.fillRect(px, py, T, T);
    if (m.interior) {
      if (t === '#') { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(px, py, T, 1); }
      if (t === 'X' && Object.keys(G.emblems).length >= 6) { g.fillStyle = '#d6dbe3'; g.fillRect(px, py, T, T); }
      continue;
    }
    if (t === 'T') { // copas de árbol
      g.fillStyle = shade(B.T, .72); g.beginPath(); g.arc(px + T / 2, py + T / 2 + 1, T * .48, 0, PI * 2); g.fill();
      g.fillStyle = shade(B.T, 1.15); g.beginPath(); g.arc(px + T / 2 - 1, py + T / 2 - 1, T * .36, 0, PI * 2); g.fill();
    } else if (t === 'G') { g.fillStyle = shade(B.G, .78); for (let k = 0; k < 3; k++) g.fillRect(px + 1 + k * 3, py + 2 + (k % 2) * 3, 1, 3); }
    else if (t === 'W') { g.fillStyle = 'rgba(255,255,255,.18)'; if ((x + y) % 3 === 0) g.fillRect(px + 2, py + 3, 4, 1); }
    else if (t === 'C') { g.fillStyle = shade(B.C, .7); g.fillRect(px, py + T - 2, T, 2); }
    else if (t === 'R' && !G.flags[`rock:${m.id}:${x},${y}`]) { g.fillStyle = '#5a5048'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * .38, 0, PI * 2); g.fill(); }
    else if (t === 'f') { g.fillStyle = ['#ff5d7a', '#ffd23a', '#ffffff'][(x + y) % 3]; g.fillRect(px + 3, py + 3, 2, 2); }
    else if (t === 'B') { g.fillStyle = '#9a6a3a'; g.fillRect(px, py, T, T); g.fillStyle = '#6a4424'; for (let k = 1; k < T; k += 3) g.fillRect(px, py + k, T, 1); }
    else if (t === 'L') { g.fillStyle = '#ffb030'; if ((x * 3 + y) % 4 === 0) g.fillRect(px + 2, py + 4, 3, 1); }
  }
  // muebles y objetos fijos
  for (const o of m.objs) {
    if (o.type === 'item' || o.type === 'crystal' || o.type === 'bush') continue; // estos se pintan vivos (pueden desaparecer)
    const px = o.x * T, py = o.y * T, w = (o.w || 1) * T, h = (o.h || 1) * T;
    if (o.type === 'rug') { g.fillStyle = 'rgba(184,74,90,.55)'; if (o.col) g.fillStyle = '#' + o.col.toString(16).padStart(6, '0') + 'aa'; g.fillRect(px + 1, py + 1, w - 2, h - 2); continue; }
    if (o.type === 'sign') { g.fillStyle = '#7a5232'; g.fillRect(px + 3, py + 4, 2, 4); g.fillStyle = '#e8c890'; g.fillRect(px + 1, py + 1, 6, 4); continue; }
    if (o.type === 'fountain') { g.fillStyle = '#d8d0c8'; g.beginPath(); g.arc(px + w / 2, py + h / 2, w * .48, 0, PI * 2); g.fill(); g.fillStyle = '#58b0f0'; g.beginPath(); g.arc(px + w / 2, py + h / 2, w * .34, 0, PI * 2); g.fill(); continue; }
    if (o.type === 'healer') { g.fillStyle = '#f4eefc'; g.fillRect(px + 1, py + 1, w - 2, h - 2); g.fillStyle = '#e8505b'; g.fillRect(px + 3, py + 2, 2, 4); g.fillRect(px + 2, py + 3, 4, 2); continue; }
    if (o.type === 'pedestal') { g.fillStyle = '#f4f6fa'; g.beginPath(); g.arc(px + w / 2, py + h / 2, 3, 0, PI * 2); g.fill(); g.fillStyle = '#58e0d0'; g.fillRect(px + 3, py + 3, 2, 2); continue; }
    if (o.type === 'poster' || o.type === 'tesla' || o.type === 'fan' || o.type === 'brazier') { g.fillStyle = o.type === 'brazier' ? '#ff7a20' : 'rgba(0,0,0,.35)'; g.fillRect(px + 2, py + 2, w - 4, h - 4); continue; }
    if (o.type === 'plant') { g.fillStyle = '#4a8a44'; g.beginPath(); g.arc(px + w / 2, py + h / 2, 3, 0, PI * 2); g.fill(); continue; }
    g.fillStyle = m.interior ? '#7a6a5a' : 'rgba(0,0,0,.28)'; g.fillRect(px + 1, py + 1, w - 2, h - 2);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(px + 1, py + 1, w - 2, 1);
  }
  // edificios (tejado y puerta)
  for (const b of m.buildings) {
    const px = b.x * T, py = b.y * T, w = b.w * T, h = b.h * T, roof = '#' + (b.roof || 0x7a5ad8).toString(16).padStart(6, '0');
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(px + 2, py + 2, w, h);
    g.fillStyle = b.style === 'domo' ? '#8a7ad8' : roof; g.fillRect(px, py, w, h);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(px, py, w, 2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(px, py + h - 2, w, 2);
    if (b.style === 'domo') { g.fillStyle = '#c8b8ff'; g.beginPath(); g.arc(px + w / 2, py + h / 2, Math.min(w, h) * .36, 0, PI * 2); g.fill(); }
    for (const dx of b.doors) { g.fillStyle = '#3a2418'; g.fillRect(dx * T + 1, py + h - T + 2, T - 2, T - 2); g.fillStyle = '#e8c060'; g.fillRect(dx * T + 1, py + h - 2, T - 2, 2); }
  }
  return c;
}
function mmBaseKey(m) {
  let rocks = 0; for (const k in G.flags) if (k.startsWith('rock:' + m.id + ':')) rocks++;
  return m.id + '|' + rocks + '|' + (Object.keys(G.emblems).length >= 6 ? 1 : 0);
}
function mmBase(m) {
  const k = mmBaseKey(m);
  if (k !== MM.baseKey || !MM.base) { MM.base = mmBuildBase(m); MM.baseKey = k; MM.fogCv = null; }
  return MM.base;
}
// capa de niebla (se rehace cuando se descubre terreno)
function mmFogCanvas(m) {
  const fog = mmFogFor(m), T = MM.T;
  if (MM.fogCv && !MM.fogDirty && MM.fogCvId === m.id) return MM.fogCv;
  const c = MM.fogCv && MM.fogCvId === m.id ? MM.fogCv : mkCanvas(m.w * T, m.h * T), g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#16131f';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!fog[y * m.w + x]) g.fillRect(x * T, y * T, T, T);
  // borde suave entre lo explorado y lo desconocido
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(80,70,120,.25)';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (!fog[y * m.w + x] && ((x + y) & 1)) g.fillRect(x * T + 3, y * T + 3, 2, 2);
  g.globalCompositeOperation = 'source-over';
  MM.fogCv = c; MM.fogCvId = m.id; MM.fogDirty = false;
  return c;
}
const mmSeen = (m, x, y) => { const f = mmFogFor(m); return x >= 0 && y >= 0 && x < m.w && y < m.h && f[y * m.w + x] === 1; };

// ---------------------------------------------------------------- salidas de la zona
function mmExits(m) {
  if (m._mmExits) return m._mmExits;
  const groups = {};
  for (const k in m.warps) {
    const [x, y] = k.split(',').map(Number), w = m.warps[k], id = w.to + '|' + (x === 0 ? 'L' : x === m.w - 1 ? 'R' : y === 0 ? 'U' : 'D');
    (groups[id] = groups[id] || { to: w.to, pts: [], gate: !!w.cond || !!w.test || Object.keys(w).length > 4 }).pts.push([x, y]);
  }
  const out = Object.values(groups).map(g => {
    const x = g.pts.reduce((a, p) => a + p[0], 0) / g.pts.length, y = g.pts.reduce((a, p) => a + p[1], 0) / g.pts.length;
    const dir = x <= 0 ? 'left' : x >= m.w - 1 ? 'right' : y <= 0 ? 'up' : 'down';
    return { to: g.to, x, y, dir, door: false };
  });
  for (const b of m.buildings) if (b.to) out.push({ to: b.to, x: b.doors.reduce((a, d) => a + d, 0) / b.doors.length, y: b.y + b.h - 1, dir: 'up', door: true, icon: MM_ICON[b.to] || '▣' });
  return m._mmExits = out;
}
const mmName = id => (MAPS[id] && MAPS[id].name) || id.toUpperCase();
const mmVisited = id => !!(G.mm && G.mm[id]) || (WD.map && WD.map.id === id);

// ---------------------------------------------------------------- dibujo de una vista (minimapa o mapa grande)
// cx, cy: casilla del centro; R: casillas desde el centro al borde; S: tamaño en píxeles del lienzo (cuadrado o W x H)
function mmDraw(g, m, view, opts) {
  const { cx, cy, sc, W, H } = view, T = MM.T, k = sc / T;
  const toPx = (x, y) => [W / 2 + (x - cx) * sc, H / 2 + (y - cy) * sc];
  g.save();
  g.fillStyle = '#16131f'; g.fillRect(0, 0, W, H);
  g.imageSmoothingEnabled = false;
  const [ox, oy] = toPx(-.5, -.5);
  g.drawImage(mmBase(m), ox, oy, m.w * sc, m.h * sc);
  if (!m.interior) g.drawImage(mmFogCanvas(m), ox, oy, m.w * sc, m.h * sc);
  g.imageSmoothingEnabled = true;
  const r = Math.max(2.2, sc * .32), T0 = performance.now() / 1000;
  // objetos que se pueden recoger
  for (const o of WD.objs) {
    if (o.gone || !(o.type === 'item' || o.type === 'crystal' || o.type === 'bush')) continue;
    if (o.type === 'crystal' && G.flags[flagKey('cr', o.x, o.y)]) continue;
    if (!mmSeen(m, o.x, o.y)) continue;
    const [px, py] = toPx(o.x, o.y);
    if (o.type === 'bush') { g.fillStyle = typeof bushReady === 'function' && bushReady(o) ? '#d8506a' : '#3f7a3a'; g.beginPath(); g.arc(px, py, r * .9, 0, PI * 2); g.fill(); continue; }
    const pulse = 1 + Math.sin(T0 * 4 + o.x) * .18;
    g.fillStyle = o.type === 'crystal' ? '#7af0c0' : '#ffe066'; g.strokeStyle = '#2a2018'; g.lineWidth = 1;
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 - PI / 2, rr = (i % 2 ? r * .45 : r * 1.05) * pulse; g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); } g.closePath(); g.fill(); g.stroke();
  }
  // salidas y puertas
  for (const e of mmExits(m)) {
    const ex = Math.round(e.x), ey = Math.round(e.y);
    if (!mmSeen(m, ex, ey) && !mmSeen(m, ex + (e.dir === 'left' ? 1 : e.dir === 'right' ? -1 : 0), ey + (e.dir === 'up' ? 1 : e.dir === 'down' ? -1 : 0))) continue;
    const [px, py] = toPx(e.x, e.y);
    if (e.door) {
      const s = Math.max(9, sc * 1.05);
      g.fillStyle = 'rgba(30,27,46,.85)'; g.beginPath(); g.arc(px, py + sc * .1, s * .62, 0, PI * 2); g.fill();
      g.strokeStyle = '#e8c060'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(s * .8)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.icon, px, py + sc * .12);
    } else {
      const a = { left: PI, right: 0, up: -PI / 2, down: PI / 2 }[e.dir], s = Math.max(6, sc * .9), bob = Math.sin(T0 * 3) * sc * .12;
      g.save(); g.translate(px + Math.cos(a) * bob, py + Math.sin(a) * bob); g.rotate(a);
      g.fillStyle = '#5fe08a'; g.strokeStyle = '#123a20'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(s * .7, 0); g.lineTo(-s * .4, -s * .55); g.lineTo(-s * .15, 0); g.lineTo(-s * .4, s * .55); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    if (opts.labels) {
      const [lx, ly] = toPx(e.x, e.y), name = mmVisited(e.to) ? mmName(e.to) : '???';
      let tx = lx, ty = ly, al = 'center';
      if (!e.door) { if (e.dir === 'left') { tx += sc * 1.4; al = 'left'; } else if (e.dir === 'right') { tx -= sc * 1.4; al = 'right'; } else if (e.dir === 'up') ty += sc * 1.6; else ty -= sc * 1.6; }
      else ty += sc * 1.25;
      g.font = `bold ${Math.max(10, Math.round(sc * .62))}px 'Pixelify Sans', sans-serif`; g.textAlign = al; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(20,16,32,.9)'; g.strokeText(name, tx, ty); g.fillStyle = e.door ? '#ffe9a8' : '#b8ffd0'; g.fillText(name, tx, ty);
    }
  }
  // personajes
  for (const n of WD.npcs) {
    if (!n.visible || !n.ch) continue;
    const nx = n.ch.g.position.x, ny = n.ch.g.position.z;
    if (!mmSeen(m, Math.round(nx), Math.round(ny))) continue;
    const [px, py] = toPx(nx, ny), foe = n.trainer && !G.defeated[n.id];
    g.fillStyle = foe ? '#ff4a4a' : '#f4f0ff'; g.strokeStyle = '#1e1b2e'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(px, py, r, 0, PI * 2); g.fill(); g.stroke();
    if (foe) { g.fillStyle = '#fff'; g.font = `bold ${Math.round(r * 1.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', px, py + .5); }
    if (opts.labels && n.look && sc >= 14) {
      const nm = (n.name || '').toUpperCase(); if (nm) { g.font = `${Math.round(sc * .5)}px 'Pixelify Sans', sans-serif`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(nm, px, py - r - 6); }
    }
  }
  // jugador: flecha en la dirección en la que mira, con halo
  const [px, py] = toPx(P.wx, P.wz), a = { up: -PI / 2, down: PI / 2, left: PI, right: 0 }[G.dir] || 0, s = Math.max(9, sc * 1.05);
  const halo = g.createRadialGradient(px, py, 0, px, py, s * 2.4); halo.addColorStop(0, 'rgba(232,192,96,.55)'); halo.addColorStop(1, 'rgba(232,192,96,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(px, py, s * 2.4 * (1 + Math.sin(T0 * 3) * .08), 0, PI * 2); g.fill();
  g.save(); g.translate(px, py); g.rotate(a);
  g.fillStyle = '#ffd24a'; g.strokeStyle = '#1e1b2e'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * .7, -s * .75); g.lineTo(-s * .3, 0); g.lineTo(-s * .7, s * .75); g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.restore();
}

// ---------------------------------------------------------------- minimapa de la esquina
function mmInit() {
  const el = document.createElement('div'); el.id = 'minimap';
  el.innerHTML = '<canvas width="200" height="200"></canvas><div class="mm-n">N</div><div class="mm-name"></div><div class="mm-key">N · MAPA</div>';
  $('#ui').appendChild(el);
  MM.el = el; MM.cv = el.querySelector('canvas'); MM.name = el.querySelector('.mm-name');
  el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (mmCanOpen()) runEvent(openBigMap); });
  requestAnimationFrame(mmTick);
}
function mmCanOpen() { return mode === 'world' && !busy && !keyHandler && !P.move && !!WD.map; }
function mmTick(now) {
  requestAnimationFrame(mmTick);
  // el minimapa no necesita 60 FPS: se redibuja como mucho 20 veces por segundo
  if (now - (MM.lastT || 0) < 50) return; MM.lastT = now;
  const m = WD.map, show = OPT.minimap && mode === 'world' && m && P.ch && !MM.open && $('#title').classList.contains('hidden');
  MM.el.classList.toggle('hidden', !show);
  if (!m || mode !== 'world') return;
  if (mmReveal(m)) MM.fogDirty = true;
  if (!show) return;
  // tamaño real en pantalla (nítido en pantallas de alta densidad)
  const css = MM.cv.clientWidth || 200, dpr = Math.min(2, devicePixelRatio || 1), S = Math.round(css * dpr);
  if (MM.cv.width !== S) { MM.cv.width = MM.cv.height = S; }
  const g = MM.cv.getContext('2d');
  let R = MM.ZOOMS[OPT.mmZoom] || 10, cx = P.wx, cy = P.wz;
  if (m.interior && Math.max(m.w, m.h) <= 16) { R = Math.max(m.w, m.h) / 2 + .3; cx = (m.w - 1) / 2; cy = (m.h - 1) / 2; }
  else { // no enseñar el vacío de fuera del mapa más de lo necesario
    const half = R; cx = clamp(cx, Math.min(half - .5, (m.w - 1) / 2), Math.max(m.w - .5 - half, (m.w - 1) / 2)); cy = clamp(cy, Math.min(half - .5, (m.h - 1) / 2), Math.max(m.h - .5 - half, (m.h - 1) / 2));
  }
  mmDraw(g, m, { cx, cy, sc: S / (R * 2), W: S, H: S }, { labels: false });
  const nm = m.name; if (MM.name.textContent !== nm) MM.name.textContent = nm;
}

// ---------------------------------------------------------------- mapa grande
async function openBigMap() {
  if (!WD.map) return;
  sfx('sel'); MM.open = true;
  const m = WD.map;
  const p = panel(`<div class="bigmap"><div class="bm-tabs"><b data-t="0">ZONA</b><b data-t="1">ISLA</b></div>
    <div class="bm-body"><canvas class="bm-cv"></canvas><div class="bm-side"></div></div>
    <div class="bm-foot">←/→ pestaña · <b>Z</b> minimapa: <span class="bm-mm"></span> · <b>↑/↓</b> zoom: <span class="bm-zoom"></span> · <b>X</b> cerrar</div></div>`, 'p-map');
  const cv = p.querySelector('.bm-cv'), side = p.querySelector('.bm-side'), tabs = [...p.querySelectorAll('.bm-tabs b')];
  let tab = 0, raf = 0, closed = false;
  const foot = () => { p.querySelector('.bm-mm').textContent = OPT.minimap ? 'SÍ' : 'NO'; p.querySelector('.bm-zoom').textContent = ['CERCA', 'NORMAL', 'LEJOS'][OPT.mmZoom]; };
  const sideZona = () => {
    const ex = mmExits(m), seen = m.interior ? 100 : Math.round(mmFogFor(m).reduce((a, v) => a + v, 0) / (m.w * m.h) * 100);
    const items = WD.objs.filter(o => !o.gone && (o.type === 'item' || o.type === 'crystal') && !(o.type === 'crystal' && G.flags[flagKey('cr', o.x, o.y)]));
    const foes = WD.npcs.filter(n => n.visible && n.trainer && !G.defeated[n.id]);
    side.innerHTML = `<h3>${m.name}</h3>${m.sub ? `<div class="bm-sub">${m.sub}</div>` : ''}
      <div class="bm-stat"><span>Explorado</span><b>${seen}%</b></div>
      <div class="bm-stat"><span>Entrenadores</span><b>${foes.length ? foes.length + ' por vencer' : '✔ ninguno'}</b></div>
      <div class="bm-stat"><span>Objetos a la vista</span><b>${items.filter(o => mmSeen(m, o.x, o.y)).length}</b></div>
      <div class="bm-stat"><span>Posición</span><b>${G.x}, ${G.y}</b></div>
      <h4>SALIDAS</h4><ul>${ex.map(e => `<li><i class="${e.door ? 'd' : 'e'}">${e.door ? e.icon : { left: '←', right: '→', up: '↑', down: '↓' }[e.dir]}</i>${mmVisited(e.to) ? mmName(e.to) : '???'}</li>`).join('') || '<li>—</li>'}</ul>
      <h4>LEYENDA</h4><ul class="bm-leg"><li><i class="lp">▲</i>Tú</li><li><i class="ln">●</i>Persona</li><li><i class="lt">!</i>Entrenador</li><li><i class="li">✦</i>Objeto</li><li><i class="le">➤</i>Salida</li><li><i class="ld">⌂</i>Puerta</li></ul>`;
  };
  const sideIsla = () => {
    const visited = Object.keys(MM_ISLA).filter(mmVisited).length;
    side.innerHTML = `<h3>ISLA DE VELORIA</h3><div class="bm-sub">Zonas descubiertas: ${visited} / ${Object.keys(MM_ISLA).length}</div>
      <div class="bm-stat"><span>Emblemas</span><b>${Object.keys(G.emblems).length} / 6</b></div>
      <div class="bm-stat"><span>Estás en</span><b>${m.name}</b></div>
      <h4>LUGARES DE VELORIA</h4><ul>${MAPS.veloria.buildings.map(b => `<li><i class="d">${MM_ICON[b.to] || '▣'}</i>${mmVisited(b.to) ? mmName(b.to) : '???'}</li>`).join('')}</ul>`;
  };
  const drawZona = () => {
    const W = cv.width, H = cv.height, sc = Math.min(W / (m.w + 2), H / (m.h + 2));
    mmDraw(cv.getContext('2d'), m, { cx: (m.w - 1) / 2, cy: (m.h - 1) / 2, sc, W, H }, { labels: true });
  };
  const drawIsla = () => {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, T0 = performance.now() / 1000;
    g.fillStyle = '#2a5fa8'; g.fillRect(0, 0, W, H);
    // olas
    g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2;
    for (let y = 20; y < H; y += 26) { g.beginPath(); for (let x = 0; x <= W; x += 10) g.lineTo(x, y + Math.sin(x * .04 + T0 + y) * 3); g.stroke(); }
    const cols = 3, rows = 4, cw = W / cols, ch = H / rows, pos = id => { const q = MM_ISLA[id]; return [cw * (q[0] + .5), ch * (q[1] + .5)]; };
    // silueta de la isla
    g.fillStyle = '#d8c890'; g.beginPath(); g.roundRect ? g.roundRect(cw * .12, ch * .1, W - cw * .24, H - ch * .2, 40) : g.rect(cw * .12, ch * .1, W - cw * .24, H - ch * .2); g.fill();
    g.fillStyle = '#7cc853'; g.beginPath(); g.roundRect ? g.roundRect(cw * .16, ch * .14, W - cw * .32, H - ch * .28, 34) : g.rect(cw * .16, ch * .14, W - cw * .32, H - ch * .28); g.fill();
    // caminos entre zonas (de las salidas de cada mapa)
    const here = m.interior ? (Object.values(m.warps)[0] || {}).to : m.id;
    const drawn = {};
    for (const id in MM_ISLA) for (const k in MAPS[id].warps) {
      const to = MAPS[id].warps[k].to; if (!MM_ISLA[to]) continue; const key = [id, to].sort().join('-'); if (drawn[key]) continue; drawn[key] = 1;
      const [ax, ay] = pos(id), [bx, by] = pos(to), known = mmVisited(id) && mmVisited(to);
      g.strokeStyle = known ? '#e3cd94' : 'rgba(227,205,148,.35)'; g.lineWidth = 10; g.setLineDash(known ? [] : [8, 8]);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]);
    }
    // zonas
    const BCOL = { grass: '#5ea83e', forest: '#3f7e32', stone: '#8c949c', ash: '#6a4a3a' };
    for (const id in MM_ISLA) {
      const [x, y] = pos(id), v = mmVisited(id), M = MAPS[id], bw = Math.min(cw * .78, 190), bh = Math.min(ch * .56, 74), cur = id === here;
      g.fillStyle = v ? (BCOL[M.biome] || '#5ea83e') : '#3a3448'; g.strokeStyle = cur ? '#e8c060' : '#1e1b2e'; g.lineWidth = cur ? 4 + Math.sin(T0 * 4) * 1.5 : 3;
      g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2, y - bh / 2, bw, bh, 12) : g.rect(x - bw / 2, y - bh / 2, bw, bh); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(Math.min(15, bw / 11))}px 'Pixelify Sans', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(v ? M.name : '???', x, y - (v && M.sub ? 8 : 0));
      if (v && M.sub) { g.font = `${Math.round(Math.min(12, bw / 14))}px 'Pixelify Sans', sans-serif`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(M.sub, x, y + 11); }
      if (cur) { // marcador del jugador
        const py = y - bh / 2 - 14 + Math.sin(T0 * 4) * 3;
        g.fillStyle = '#e8c060'; g.strokeStyle = '#1e1b2e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, py + 10); g.lineTo(x - 9, py - 6); g.lineTo(x + 9, py - 6); g.closePath(); g.fill(); g.stroke();
        if (m.interior) { g.font = `bold 11px 'Pixelify Sans', sans-serif`; g.fillStyle = '#ffe9a8'; g.fillText('(' + m.name + ')', x, y + bh / 2 + 12); }
      }
    }
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = "bold 14px 'Pixelify Sans', sans-serif"; g.textAlign = 'right'; g.fillText('N ↑', W - 14, 20);
  };
  const resize = () => { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(10, Math.round(r.width * dpr)); cv.height = Math.max(10, Math.round(r.height * dpr)); };
  const setTab = t => { tab = t; tabs.forEach((b, i) => b.classList.toggle('on', i === tab)); (tab ? sideIsla : sideZona)(); };
  const frame = () => { if (closed) return; raf = requestAnimationFrame(frame); (tab ? drawIsla : drawZona)(); };
  tabs.forEach((b, i) => b.addEventListener('pointerdown', e => { e.stopPropagation(); sfx('move'); setTab(i); }));
  foot(); setTab(0); resize(); frame();
  addEventListener('resize', resize);
  await new Promise(res => {
    const close = () => { closed = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); keyHandler = null; p.remove(); MM.open = false; res(); };
    p.addEventListener('pointerdown', e => { if (e.target === p) { sfx('back'); close(); } });
    keyHandler = k => {
      if (k === 'left' || k === 'right') { sfx('move'); setTab(tab ? 0 : 1); }
      else if (k === 'up' || k === 'down') { OPT.mmZoom = clamp(OPT.mmZoom + (k === 'up' ? -1 : 1), 0, MM.ZOOMS.length - 1); saveOpts(); sfx('move'); foot(); }
      else if (k === 'a') { OPT.minimap = OPT.minimap ? 0 : 1; saveOpts(); sfx('sel'); foot(); }
      else if (k === 'b' || k === 'start' || k === 'map') { sfx('back'); close(); }
    };
  });
}

// ---------------------------------------------------------------- estilos
(function mmStyles() {
  const s = document.createElement('style');
  s.textContent = `
#minimap { position: absolute; right: 14px; top: 34px; width: clamp(130px, 17vw, 210px); z-index: 8; pointer-events: auto !important; cursor: pointer; }
#minimap canvas { display: block; width: 100%; aspect-ratio: 1; border-radius: 16px; border: 3px solid var(--line); box-shadow: inset 0 0 0 2px #e2dbf6, 0 6px 0 rgba(0,0,0,.3), 0 10px 22px rgba(0,0,0,.35); background: #16131f; }
#minimap .mm-n { position: absolute; top: -9px; left: 50%; transform: translateX(-50%); width: 22px; height: 22px; border-radius: 50%; background: var(--line); color: var(--gold); font: 9px var(--f-px); display: grid; place-items: center; border: 2px solid var(--gold); }
#minimap .mm-name { margin-top: 6px; padding: 4px 8px; background: rgba(30,27,46,.85); color: #fff; font: clamp(7px, .75vw, 9px) var(--f-px); letter-spacing: 1px; text-align: center; border-radius: 8px; border: 2px solid var(--line); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#minimap .mm-key { position: absolute; right: 6px; top: 6px; font: 7px var(--f-px); color: #fff; background: rgba(30,27,46,.7); padding: 3px 5px; border-radius: 6px; opacity: 0; transition: opacity .2s; }
#minimap:hover .mm-key { opacity: 1; }
.p-map > div:first-child { width: min(1100px, 96vw) !important; max-height: 92vh !important; padding: 16px 18px !important; display: flex; flex-direction: column; gap: 10px; }
.bm-tabs { display: flex; gap: 8px; }
.bm-tabs b { font: 11px var(--f-px); padding: 9px 16px; border-radius: 10px; border: 3px solid var(--line); background: #e9e3f6; cursor: pointer; }
.bm-tabs b.on { background: var(--accent); color: #fff; }
.bm-body { display: flex; gap: 14px; min-height: 0; }
.bm-cv { flex: 1; min-width: 0; height: min(68vh, 620px); border-radius: 12px; border: 3px solid var(--line); background: #16131f; }
.bm-side { width: 250px; flex-shrink: 0; overflow: auto; max-height: min(68vh, 620px); font-size: 15px; }
.bm-side h3 { font: 12px var(--f-px); line-height: 1.5; color: var(--accent); }
.bm-side h4 { font: 9px var(--f-px); margin: 14px 0 6px; color: #5a5470; }
.bm-sub { color: #6a6480; margin: 4px 0 8px; }
.bm-stat { display: flex; justify-content: space-between; border-bottom: 1px dashed #d8d0ea; padding: 4px 0; }
.bm-side ul { list-style: none; } .bm-side li { padding: 3px 0; display: flex; align-items: center; gap: 8px; }
.bm-side li i { font-style: normal; width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; font-weight: 700; background: #1e1b2e; color: #fff; flex-shrink: 0; }
.bm-side i.e, .bm-side i.le { color: #5fe08a; } .bm-side i.d, .bm-side i.ld { color: #e8c060; } .bm-side i.lp { color: #e8c060; }
.bm-side i.ln { color: #f4f0ff; } .bm-side i.lt { background: #ff4a4a; } .bm-side i.li { color: #ffe066; }
.bm-foot { font-size: 14px; color: #5a5470; text-align: center; } .bm-foot b { color: var(--accent); }
@media (max-width: 720px) { .bm-body { flex-direction: column; } .bm-side { width: auto; max-height: 24vh; } .bm-cv { height: 50vh; } }`;
  document.head.appendChild(s);
})();
mmInit();
