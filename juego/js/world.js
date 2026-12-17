'use strict';
/* =========================================================
   MUNDO — construcción 3D de mapas, exploración e interacción
   ========================================================= */
const BIOMES = {
  grass:  { '.': '#7cc853', ',': '#6fbb4a', G: '#5ea83e', P: '#e3cd94', f: '#7cc853', S: '#ecd9a0', T: '#5f9e3f', W: '#2a5fa8', B: '#7cc853', r: '#7cc853', C: '#6a6a60', R: '#7cc853', speck: ['#6db845', '#92d866'], pathEdge: '#c4a96e' },
  forest: { '.': '#5fae48', ',': '#4f9a3c', G: '#4a9436', P: '#c9b07a', f: '#5fae48', S: '#d8c890', T: '#3f7e32', W: '#245a78', B: '#5fae48', r: '#5fae48', C: '#5a5a50', R: '#5fae48', speck: ['#4f9a3c', '#77c45c'], pathEdge: '#a8905e' },
  ash:    { '.': '#5a4a46', ',': '#4c3e3a', G: '#5e443a', P: '#8a705c', f: '#5a4a46', S: '#7a6a5a', T: '#4a3c38', L: '#c83a10', C: '#3a302e', r: '#5a4a46', R: '#5a4a46', B: '#5a4a46', speck: ['#4a3a36', '#6e5a52'], pathEdge: '#6a5444' },
  stone:  { '.': '#8c949c', ',': '#7c848c', G: '#6a8a78', P: '#b4ab92', f: '#8c949c', S: '#c8ccd0', T: '#7c848c', C: '#555b64', r: '#8c949c', R: '#8c949c', B: '#8c949c', W: '#3a5a7a', '^': '#1a1c24', v: '#1a1c24', speck: ['#7a828a', '#a0a8b0'], pathEdge: '#948a72' },
};
const WALKABLE = new Set(['.', ',', 'P', 'G', 'f', 'S', 'B', '_', '=', '~', 'D', '^', 'v', '<', '>']);
const WINDDIR = { '^': 'up', v: 'down', '<': 'left', '>': 'right' };

const WD = { map: null, scene: null, cam: null, sun: null, hemi: null, weather: null, npcs: [], objs: [], dyn: [], rocks: {}, items: {}, barrier: null, lava: [], waterTex: null, lavaTex: null, flash: 0, camT: new THREE.Vector3() };
const P = { ch: null, move: null, step: 1, wx: 0, wz: 0, forced: null, follower: null, trail: [] };
let busy = false, mode = 'boot';

function tileAt(x, y) { const m = WD.map; if (!m || x < 0 || y < 0 || x >= m.w || y >= m.h) return null; return m.grid[y][x]; }
function flagKey(kind, x, y) { return `${kind}:${WD.map.id}:${x},${y}`; }
function objAt(x, y) { return WD.objs.find(o => x >= o.x && x < o.x + (o.w || 1) && y >= o.y && y < o.y + (o.h || 1) && !o.gone); }
function npcAt(x, y) { return WD.npcs.find(n => n.visible && n.x === x && n.y === y); }
function bldAt(x, y) { return WD.map.buildings.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h); }
function doorAt(x, y) { return WD.map.buildings.find(b => b.y + b.h - 1 === y && b.doors.includes(x)); }
function isBlocked(x, y, who) {
  const t = tileAt(x, y); if (t === null) return true;
  if (t === 'R') { if (!G.flags[flagKey('rock', x, y)]) return true; }
  else if (t === 'X') { if (Object.keys(G.emblems).length < 6) return true; }
  else if (!WALKABLE.has(t)) return true;
  if (bldAt(x, y)) return true;
  const o = objAt(x, y); if (o && o.block !== false) return true;
  if (WD.npcs.some(n => n !== who && n.visible && n.x === x && n.y === y)) return true;
  if (who && G.x === x && G.y === y) return true;
  return false;
}

/* ---------- construcción de la escena ---------- */
function skyTexture(c1, c2) {
  const c = mkCanvas(4, 256), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, 4, 256); return tex(c, true);
}
function textPlane(txt, bg, fg, w, h, font = 18) {
  const c = mkCanvas(128, 40), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 40); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 36);
  g.fillStyle = fg; g.font = `bold ${font}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 21);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c, true) }));
}
function add(obj, x, y, z, cast = true) { obj.position.set(x, y, z); obj.castShadow = cast; obj.receiveShadow = true; WD.scene.add(obj); return obj; }
function box(w, h, d, col, o) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), phong(col, o)); }

function paintGround(m) {
  const B = BIOMES[m.biome] || BIOMES.grass, c = mkCanvas(m.w * 16, m.h * 16), g = c.getContext('2d'), r = mulberry(m.w * 131 + m.h);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const t = m.grid[y][x], px = x * 16, py = y * 16, pc = m.paints[x + ',' + y];
    if (m.interior) {
      const base = pc || ({ '_': '#b8865a', '=': m.floorCol || '#dfe3ea', '~': '#b84a5a', D: '#7a3a3a', '#': m.wallTop || '#5a4a6a', X: '#3a2a6a', W: '#2a6ab8', r: pc || '#9a8a7a' }[t]) || '#222';
      g.fillStyle = base; g.fillRect(px, py, 16, 16);
      if (t === '_') { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(px, py + 7, 16, 1); g.fillRect(px, py + 15, 16, 1); g.fillRect(px + ((y % 2) ? 5 : 11), py, 1, 7); g.fillRect(px + ((y % 2) ? 11 : 3), py + 8, 1, 7); }
      if (t === '=') { g.fillStyle = (x + y) % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.08)'; g.fillRect(px, py, 16, 16); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(px, py, 16, 1); g.fillRect(px, py, 1, 16); }
      if (t === '~') { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(px + 1, py, 1, 16); g.fillRect(px + 14, py, 1, 16); }
      if (t === 'D') { g.fillStyle = '#e8c070'; g.fillRect(px + 2, py + 3, 12, 2); g.fillRect(px + 2, py + 11, 12, 2); }
      if (t === 'X') { g.fillStyle = '#7a5ad8'; g.fillRect(px + 2, py + 2, 12, 12); }
      continue;
    }
    g.fillStyle = pc || B[t] || B['.']; g.fillRect(px, py, 16, 16);
    if (t === 'P') {
      for (let i = 0; i < 6; i++) { g.fillStyle = r() < .5 ? shade(B.P, .9) : shade(B.P, 1.08); g.fillRect(px + (r() * 15 | 0), py + (r() * 15 | 0), 2, 1); }
      for (const [dx, dy] of Object.values(DIRS)) { const n = m.grid[y + dy] && m.grid[y + dy][x + dx]; if (n && n !== 'P' && n !== 'B') { g.fillStyle = B.pathEdge; if (dx) g.fillRect(dx > 0 ? px + 15 : px, py, 1, 16); else g.fillRect(px, dy > 0 ? py + 15 : py, 16, 1); } }
    } else if (t === 'S') { for (let i = 0; i < 5; i++) { g.fillStyle = shade(B.S, r() < .5 ? .92 : 1.05); g.fillRect(px + (r() * 15 | 0), py + (r() * 15 | 0), 1, 1); } }
    else if (t === '^' || t === 'v' || t === '<' || t === '>') {
      g.fillStyle = '#10121a'; g.fillRect(px, py, 16, 16); g.fillStyle = 'rgba(160,220,255,.6)';
      const d = WINDDIR[t]; for (let k = 0; k < 2; k++) { const o = k * 7 + 2; if (d === 'up') { g.fillRect(px + 7, py + o, 2, 4); g.fillRect(px + 5, py + o + 1, 6, 1); } else { g.fillRect(px + 7, py + o, 2, 4); g.fillRect(px + 5, py + o + 2, 6, 1); } }
    } else if (t !== 'W' && t !== 'L' && t !== 'C') {
      for (let i = 0; i < 7; i++) { g.fillStyle = B.speck[r() < .5 ? 0 : 1]; g.fillRect(px + (r() * 15 | 0), py + (r() * 14 | 0), 1, 2); }
    }
    if (t === 'f') for (let i = 0; i < 3; i++) { const fx = px + 3 + (r() * 10 | 0), fy = py + 3 + (r() * 10 | 0); g.fillStyle = ['#ff5d7a', '#ffffff', '#ffd23a', '#b58cff'][(i + x) % 4]; g.fillRect(fx - 1, fy, 3, 1); g.fillRect(fx, fy - 1, 1, 3); g.fillStyle = '#e8a000'; g.fillRect(fx, fy, 1, 1); }
    // orillas de arena junto al agua
    if (t !== 'W' && t !== 'L') for (const [dx, dy] of Object.values(DIRS)) { const n = m.grid[y + dy] && m.grid[y + dy][x + dx]; if (n === 'W' || n === 'L') { g.fillStyle = n === 'W' ? 'rgba(255,255,255,.35)' : 'rgba(255,140,40,.5)'; if (dx) g.fillRect(dx > 0 ? px + 14 : px, py, 2, 16); else g.fillRect(px, dy > 0 ? py + 14 : py, 16, 2); } }
  }
  return c;
}

function buildInstanced(list, geo, mat, colorFn) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((it, i) => { d.position.set(it.x, it.y || 0, it.z); d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); d.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (colorFn) { col.set(colorFn(it, i)); m.setColorAt(i, col); } });
  m.castShadow = true; m.receiveShadow = true; WD.scene.add(m); return m;
}

function buildTrees(m) {
  const r = mulberry(m.w * 7 + m.h * 3), pos = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.grid[y][x] === 'T') pos.push([x, y]);
  if (!m.interior) for (let y = -7; y < m.h + 7; y++) for (let x = -9; x < m.w + 9; x++) if ((x < 0 || y < 0 || x >= m.w || y >= m.h) && r() < .75) pos.push([x, y]);
  const trunk = [], c1 = [], c2 = [], c3 = [], snow = [], dead = [];
  pos.forEach(([x, y]) => {
    const s = .85 + r() * .4, base = { x: x + (r() - .5) * .25, z: y + (r() - .5) * .25, ry: r() * 6, s, sy: s * (.9 + r() * .3) };
    const shadeV = .85 + r() * .3;
    if (m.biome === 'ash') { dead.push({ ...base, v: shadeV }); return; }
    trunk.push({ ...base, v: shadeV });
    if (m.biome === 'stone' || (m.biome === 'forest' && r() < .65) || (m.biome === 'grass' && r() < .35)) { c1.push({ ...base, v: shadeV, k: 'pine' }); c2.push({ ...base, v: shadeV }); if (m.biome === 'stone') snow.push(base); }
    else c3.push({ ...base, v: shadeV });
  });
  const leafA = m.biome === 'forest' ? 0x2f7a32 : 0x3f8f3a, leafB = m.biome === 'forest' ? 0x3f9440 : 0x4fa544;
  const tg = new THREE.CylinderGeometry(.1, .16, .55, 5); tg.translate(0, .27, 0);
  buildInstanced(trunk, tg, phong(0xffffff), it => new THREE.Color(0x7a5232).multiplyScalar(it.v));
  const p1 = new THREE.ConeGeometry(.55, .9, 7); p1.translate(0, .85, 0);
  const p2 = new THREE.ConeGeometry(.4, .7, 7); p2.translate(0, 1.3, 0);
  buildInstanced(c1, p1, swayMaterial(0xffffff, .04), it => new THREE.Color(m.biome === 'stone' ? 0x3a6a5a : leafA).multiplyScalar(it.v));
  buildInstanced(c2, p2, swayMaterial(0xffffff, .05), it => new THREE.Color(m.biome === 'stone' ? 0x4a7a6a : leafB).multiplyScalar(it.v));
  const sn = new THREE.ConeGeometry(.22, .3, 7); sn.translate(0, 1.55, 0);
  buildInstanced(snow, sn, phong(0xf4f8ff));
  const rnd1 = new THREE.IcosahedronGeometry(.62, 0); rnd1.translate(0, 1.05, 0);
  buildInstanced(c3, rnd1, swayMaterial(0xffffff, .05), it => new THREE.Color(it.v > 1 ? 0x58b04a : 0x48a040).multiplyScalar(it.v));
  // árboles muertos (cráter)
  const dt = new THREE.CylinderGeometry(.06, .13, 1.2, 5); dt.translate(0, .6, 0);
  buildInstanced(dead, dt, phong(0xffffff), () => '#2a2220');
  const br = new THREE.CylinderGeometry(.03, .06, .6, 4); br.translate(0, .3, 0);
  buildInstanced(dead.map(d => ({ ...d, y: .7, rz: .8 })), br, phong(0xffffff), () => '#2a2220');
  buildInstanced(dead.map(d => ({ ...d, y: .5, rz: -.9, ry: d.ry + 1 })), br, phong(0xffffff), () => '#2a2220');
}

function buildTerrainBits(m) {
  const r = mulberry(99 + m.w), grass = [], bould = [], cliffs = [], water = [], lava = [], bridge = [], walls = [], wind = [];
  const domoR = typeof domoIs === 'function' && domoIs(m); // el Domo realista pone sus propios muros, rocas y estanques (domo3d.js)
  const ex = typeof exOn === 'function' && exOn(m); // exterior3d.js: hierba, agua y puentes propios
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let t = m.grid[y][x];
    if (ex && (t === 'G' || t === 'W' || t === 'B')) continue;
    if (domoR && (t === 'r' || t === 'W' || t === '#')) t = '';
    if (t === 'G') for (let i = 0; i < 9; i++) grass.push({ x: x + (r() - .5) * .9, z: y + (r() - .5) * .9, rx: (r() - .5) * .4, ry: r() * 6, rz: (r() - .5) * .4, s: .75 + r() * .55, h: r() });
    if (t === 'r') bould.push({ x: x + (r() - .5) * .1, z: y, y: .3, ry: r() * 6, s: .8 + r() * .3 });
    if (t === 'C') cliffs.push({ x, z: y, y: .7, s: 1, sy: 1 + r() * .35, ry: 0 });
    if (t === 'W') water.push([x, y]); if (t === 'L') lava.push([x, y]);
    if (t === 'B') bridge.push([x, y]);
    if (t === '#') walls.push([x, y]);
    if (WINDDIR[t]) wind.push([x, y, t]);
  }
  const gcol = { grass: [.27, .55, .32], forest: [.29, .6, .26], ash: [.04, .55, .3], stone: [.42, .25, .38] }[m.biome] || [.27, .55, .32];
  const gg = new THREE.ConeGeometry(.09, .5, 4); gg.translate(0, .25, 0);
  const gm = buildInstanced(grass, gg, swayMaterial(0xffffff, .14), it => new THREE.Color().setHSL(gcol[0] + it.h * .05, gcol[1], gcol[2] + it.h * .12));
  if (gm) gm.castShadow = false; // miles de briznas en el mapa de sombras costaban mucho y apenas se veían
  buildInstanced(bould, new THREE.DodecahedronGeometry(.42, 0), phong(0xffffff), () => m.biome === 'ash' ? '#3e3432' : '#8a8a86');
  const cg = new THREE.BoxGeometry(1, 1.4, 1);
  buildInstanced(cliffs, cg, phong(0xffffff), (it, i) => new THREE.Color(BIOMES[m.biome] ? BIOMES[m.biome].C : '#666').multiplyScalar(.9 + (i % 3) * .07));
  // agua
  if (water.length) {
    if (!WD.waterTex) { const c = mkCanvas(32, 32), g = c.getContext('2d'); g.fillStyle = '#3d8be0'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#7fc0ff'; for (let i = 0; i < 7; i++) g.fillRect((i * 11) % 28, (i * 7) % 30, 5, 1); WD.waterTex = tex(c); WD.waterTex.wrapS = WD.waterTex.wrapT = THREE.RepeatWrapping; }
    const geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshPhongMaterial({ map: WD.waterTex, transparent: true, opacity: .86, shininess: 90, specular: 0x88aacc });
    const im = new THREE.InstancedMesh(geo, mat, water.length), d = new THREE.Object3D();
    water.forEach(([x, y], i) => { d.position.set(x, -.06, y); d.rotation.set(-PI / 2, 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.receiveShadow = true; WD.scene.add(im);
  }
  if (lava.length) {
    if (!WD.lavaTex) { const c = mkCanvas(32, 32), g = c.getContext('2d'); g.fillStyle = '#e04a10'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#ffb030'; for (let i = 0; i < 9; i++) g.fillRect((i * 13) % 28, (i * 5) % 30, 4 + i % 3, 2); g.fillStyle = '#7a1a08'; for (let i = 0; i < 5; i++) g.fillRect((i * 17) % 26, (i * 11) % 30, 6, 2); WD.lavaTex = tex(c); WD.lavaTex.wrapS = WD.lavaTex.wrapT = THREE.RepeatWrapping; }
    const geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ map: WD.lavaTex });
    const im = new THREE.InstancedMesh(geo, mat, lava.length), d = new THREE.Object3D();
    lava.forEach(([x, y], i) => { d.position.set(x, -.04, y); d.rotation.set(-PI / 2, 0, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    WD.scene.add(im);
    for (let i = 0; i < lava.length; i += 8) { const [x, y] = lava[i]; const l = new THREE.PointLight(0xff6a20, 1.1, 5); l.position.set(x, .8, y); WD.scene.add(l); WD.lava.push(l); }
  }
  bridge.forEach(([x, y]) => {
    for (let k = 0; k < 4; k++) add(box(.98, .07, .22, 0x9a6a3a), x, .02, y - .375 + k * .25, false);
    const onWater = m.grid[y][x - 1] === 'W' || m.grid[y][x + 1] === 'W';
    if (!onWater || m.grid[y - 1] && m.grid[y - 1][x] === 'W') { add(box(.08, .3, 1, 0x7a4a2a), x - .48, .15, y); add(box(.08, .3, 1, 0x7a4a2a), x + .48, .15, y); }
    else { add(box(1, .3, .08, 0x7a4a2a), x, .15, y - .48); add(box(1, .3, .08, 0x7a4a2a), x, .15, y + .48); }
  });
  // paredes interiores (la fila inferior es baja para ver el interior)
  if (walls.length && !(typeof riIs === 'function' && riIs(m))) {
    const hi = [], lo = [];
    walls.forEach(([x, y]) => (y === m.h - 1 ? lo : hi).push({ x, z: y, y: y === m.h - 1 ? .15 : 1, sy: 1 }));
    buildInstanced(hi, new THREE.BoxGeometry(1, 2, 1), phong(m.wall || 0xddd));
    buildInstanced(lo, new THREE.BoxGeometry(1, .3, 1), phong(m.wall || 0xddd));
    // zócalo
    const sk = walls.filter(([x, y]) => y === 0 && m.grid[1] && m.grid[1][x] !== '#').map(([x, y]) => ({ x, z: y + .51, y: .15 }));
    buildInstanced(sk, new THREE.BoxGeometry(1, .3, .03), phong(shade('#' + (m.wall || 0xdddddd).toString(16).padStart(6, '0'), .7)));
  }
  // corrientes de aire
  wind.forEach(([x, y, t]) => {
    const g = new THREE.Group(); for (let k = 0; k < 3; k++) { const tr = new THREE.Mesh(new THREE.TorusGeometry(.32 - k * .06, .025, 6, 18), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: .6 })); tr.rotation.x = PI / 2; tr.position.y = .2 + k * .35; g.add(tr); }
    g.position.set(x, 0, y); WD.scene.add(g); WD.dyn.push(t2 => { g.rotation.y = t2 * 4; g.children.forEach((c, k) => c.position.y = ((t2 * .8 + k * .35) % 1.1) + .1); });
  });
}

function buildBuilding(b) {
  if (typeof buildBuildingReal === 'function' && buildBuildingReal(b)) return; // edificios3d.js
  const cx = b.x + (b.w - 1) / 2, cz = b.y + (b.h - 1) / 2, front = b.y + b.h - .5;
  const S = WD.scene;
  if (b.style === 'domo') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, .7, 24), phong(0xd8d0c0)); base.scale.z = .78; add(base, cx, .35, cz);
    const glass = new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 1), new THREE.MeshPhongMaterial({ color: 0xbfe8ff, transparent: true, opacity: .28, shininess: 100, specular: 0xffffff, flatShading: true, side: THREE.DoubleSide, depthWrite: false }));
    glass.scale.set(1, .85, .78); glass.position.set(cx, .7, cz); S.add(glass);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(3.6, 1)), new THREE.LineBasicMaterial({ color: 0xf0f6ff, transparent: true, opacity: .8 }));
    edges.scale.copy(glass.scale); edges.position.copy(glass.position); S.add(edges);
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(3.95, 3.95, 3.2, 24), new THREE.MeshBasicMaterial({ color: 0, visible: false })); cover.position.set(cx, -1.6, cz);
    // núcleo de aura dentro
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(.6, 0), new THREE.MeshBasicMaterial({ color: 0xb08cff })); core.position.set(cx, 2.2, cz); S.add(core);
    const cl = new THREE.PointLight(0xb08cff, 1.2, 8); cl.position.set(cx, 2, cz); S.add(cl);
    WD.dyn.push(t => { core.rotation.y = t; core.position.y = 2.2 + Math.sin(t * 2) * .15; });
    // entrada
    add(box(2.6, 1.6, 1, 0xe8e0d0), cx, .8, front - .5);
    add(box(2.9, .25, 1.15, 0x7a5ad8), cx, 1.7, front - .45);
    b.doors.forEach(dx => add(box(.85, 1.15, .06, 0x3a3060), dx, .58, front + .01, false));
    const s = textPlane('EL DOMO', '#2a2440', '#e8c060', 1.8, .45, 20); s.position.set(cx, 1.35, front + .03); S.add(s);
    [[-3.4, 0], [3.4, 0]].forEach(([dx]) => { add(box(.12, 3, .12, 0xcccccc), cx + dx, 1.5, front - 1); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.7, .45), new THREE.MeshLambertMaterial({ color: 0x7a5ad8, side: THREE.DoubleSide })); fl.position.set(cx + dx + .36, 2.7, front - 1); S.add(fl); WD.dyn.push(t => fl.rotation.y = Math.sin(t * 3 + dx) * .3); });
    return;
  }
  const wallH = b.style === 'lab' ? 1.9 : b.style === 'house' ? 1.45 : 1.7;
  add(box(b.w - .08, wallH, b.h - .08, b.wall), cx, wallH / 2, cz);
  add(box(b.w + .04, .14, b.h + .04, shade('#' + b.wall.toString(16).padStart(6, '0'), .72)), cx, .07, cz);
  if (b.style === 'house') {
    const a = .58, half = b.h / 2, len = half / Math.cos(a) + .32;
    [1, -1].forEach(s => { const r = box(b.w + .35, .14, len, b.roof); r.rotation.x = a * s; add(r, cx, wallH + half / 2 * Math.tan(a), cz + s * half / 2); });
    const ridgeH = wallH + half * Math.tan(a);
    const gable = new THREE.Shape(); gable.moveTo(-half, 0); gable.lineTo(half, 0); gable.lineTo(0, half * Math.tan(a)); gable.closePath();
    const gg = new THREE.ShapeGeometry(gable); [b.x - .45, b.x + b.w - .55].forEach(gx => { const gm = new THREE.Mesh(gg, phong(b.wall, { side: THREE.DoubleSide })); gm.rotation.y = PI / 2; gm.position.set(gx + (gx < cx ? .02 : -.02), wallH, cz); S.add(gm); });
    add(box(.35, .8, .35, 0x8a5a4a), b.x + b.w - 1.2, ridgeH - .1, cz - .4);
    b.doors.forEach(dx => { add(box(.62, .02, .45, 0x8a3a3a), dx, .01, front + .25, false); add(box(.1, .25, .3, 0xe0a0b0), dx - .55, .5, front + .05); });
  } else if (b.style === 'shop') {
    add(box(b.w + .2, .2, b.h + .2, b.roof), cx, wallH + .1, cz);
    for (let i = 0; i < b.w * 2; i++) { const st = box(.5, .06, .7, i % 2 ? 0xffffff : b.roof); st.rotation.x = .45; add(st, b.x - .25 + i * .5, wallH - .1, front + .25, false); }
  } else if (b.style === 'lab') {
    add(box(b.w + .2, .2, b.h + .2, b.roof), cx, wallH + .1, cz);
    for (let i = 0; i < 3; i++) { const p = box(1, .05, .7, 0x223a6a, { shininess: 80, specular: 0x88aaff }); p.rotation.x = -.35; add(p, b.x + 1 + i * 1.3, wallH + .4, cz - .5); }
    add(box(.06, 1.2, .06, 0x888888), b.x + b.w - 1, wallH + .7, cz + .5); const dish = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 6, 0, PI * 2, 0, PI / 2), phong(0xdddddd, { side: THREE.DoubleSide })); dish.rotation.x = PI * .7; add(dish, b.x + b.w - 1, wallH + 1.3, cz + .5);
  } else if (b.style === 'sanctuary') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.h) * .78, 1.4, 4), phong(b.roof)); roof.rotation.y = PI / 4; roof.scale.z = b.h / b.w; add(roof, cx, wallH + .7, cz);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshBasicMaterial({ color: 0xc8b0ff })); cr.position.set(cx, wallH + 1.9, cz); S.add(cr);
    const l = new THREE.PointLight(0xb090ff, .8, 5); l.position.set(cx, wallH + 1.8, cz); S.add(l);
    WD.dyn.push(t => { cr.rotation.y = t * 1.5; cr.position.y = wallH + 1.9 + Math.sin(t * 2) * .1; });
  }
  // puertas y ventanas
  b.doors.forEach(dx => { add(box(.72, 1.05, .06, 0x6b4226), dx, .53, front + .01, false); add(box(.86, .1, .1, shade('#' + b.wall.toString(16).padStart(6, '0'), .6)), dx, 1.1, front + .02, false); add(box(.06, .06, .04, 0xe8c050), dx + .22, .5, front + .05, false); });
  for (let i = b.x; i < b.x + b.w; i++) { if (b.doors.some(d => Math.abs(i - d) < 1)) continue; add(box(.46, .42, .05, 0x9fd4ff, { shininess: 90, specular: 0xffffff, emissive: 0x1a2a3a }), i, wallH * .58, front + .02, false); add(box(.54, .06, .08, 0xffffff), i, wallH * .58 - .24, front + .04, false); }
  if (b.sign) { const s = textPlane(b.sign, b.style === 'sanctuary' ? '#7a5ad8' : b.style === 'shop' ? '#3d8fe0' : '#3f74cf', '#fff', Math.min(b.w - .4, 2.6), .4, 16); s.position.set(cx, wallH - .2, front + .05); S.add(s); }
}

function buildObject(o) {
  const S = WD.scene, x = o.x + ((o.w || 1) - 1) / 2, z = o.y + ((o.h || 1) - 1) / 2, g = new THREE.Group();
  g.position.set(x, 0, z); S.add(g); o.mesh = g;
  const A = (mesh, px, py, pz, cast = true) => { mesh.position.set(px, py, pz); mesh.castShadow = cast; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  const w = o.w || 1, h = o.h || 1;
  // interiores realistas (interiores3d.js)
  if (typeof riIs === 'function' && riIs(WD.map) && furnishReal(o, g)) { if (o.type !== 'rug' && o.type !== 'item' && o.block === undefined) o.block = true; return; }
  if (typeof domoIs === 'function' && domoIs(WD.map) && furnishDomo(o, g)) { if (o.block === undefined) o.block = true; return; }
  if (typeof exObj === 'function' && exObj(o, g)) return; // exterior3d.js
  switch (o.type) {
    case 'sign': A(box(.08, .55, .08, 0x7a5232), 0, .27, 0); A(box(.75, .46, .08, 0xc89a5a), 0, .64, 0); A(box(.6, .3, .02, 0xe8c890), 0, .64, .05, false); break;
    case 'fountain': {
      const s = o.small ? .45 : 1;
      A(new THREE.Mesh(new THREE.CylinderGeometry(.95 * s, 1.05 * s, .4, 16), phong(0xd8d0c8)), 0, .2, 0);
      const wt = A(new THREE.Mesh(new THREE.CylinderGeometry(.82 * s, .82 * s, .05, 16), new THREE.MeshPhongMaterial({ color: 0x5ab0ff, transparent: true, opacity: .8, shininess: 100 })), 0, .38, 0, false);
      A(new THREE.Mesh(new THREE.CylinderGeometry(.12 * s, .18 * s, .9 * s + .2, 8), phong(0xd8d0c8)), 0, .55, 0);
      A(new THREE.Mesh(new THREE.SphereGeometry(.24 * s, 10, 6), phong(0xd8d0c8)), 0, .95 * s + .25, 0);
      const jets = []; for (let i = 0; i < 6; i++) { const j = A(new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xbfe8ff })), 0, 1, 0, false); jets.push(j); }
      WD.dyn.push(t => { wt.material.color.setHSL(.57, .8, .62 + Math.sin(t * 2) * .05); jets.forEach((j, i) => { const k = ((t * .9 + i / 6) % 1), a = i / 6 * PI * 2; j.position.set(Math.cos(a) * k * .6 * s, (.95 * s + .3) + Math.sin(k * PI) * .5 * s - k * .5 * s, Math.sin(a) * k * .6 * s); }); });
      break;
    }
    case 'crystal': {
      const taken = G.flags[flagKey('cr', o.x, o.y)];
      A(new THREE.Mesh(new THREE.DodecahedronGeometry(.3, 0), phong(0x6a6a72)), 0, .15, 0);
      const c = A(new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshPhongMaterial({ color: taken ? 0x667788 : 0x7af0ff, emissive: taken ? 0x111111 : 0x2a8aa0, shininess: 100, transparent: true, opacity: .9, flatShading: true })), 0, .75, 0);
      c.scale.y = 1.6; o.crystal = c;
      if (!taken) { const l = new THREE.PointLight(0x7af0ff, .7, 3); l.position.y = .8; g.add(l); o.light = l; }
      WD.dyn.push(t => { c.rotation.y = t; c.position.y = .75 + Math.sin(t * 2 + o.x) * .06; });
      break;
    }
    case 'bush': {
      A(new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 0), phong(0x3f8f3a)), 0, .38, 0);
      const ber = new THREE.Group(); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 4), phong(0xb03a8a)); const a = i / 6 * PI * 2; b.position.set(Math.cos(a) * .36, .35 + (i % 2) * .2, Math.sin(a) * .36); ber.add(b); }
      g.add(ber); o.berries = ber; ber.visible = bushReady(o);
      break;
    }
    case 'item': {
      if (G.flags[flagKey('it', o.x, o.y)]) { o.gone = true; g.visible = false; break; }
      o.block = false;
      const b = makeAuraball(.9); b.position.y = .25; g.add(b);
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(.08, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); sp.position.y = .7; g.add(sp);
      WD.dyn.push(t => { b.rotation.y = t * 1.5; sp.visible = Math.sin(t * 5 + o.x) > .3; sp.rotation.z = t * 3; });
      break;
    }
    case 'altar': {
      A(box(2.2, .3, 1.2, 0x9aa0aa), 0, .15, 0); A(box(1.7, .3, .9, 0xb0b6c0), 0, .45, 0);
      for (const dx of [-.9, .9]) A(new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, 1.6, 6), phong(0xb0b6c0)), dx, .8, -.3);
      const c = A(new THREE.Mesh(new THREE.OctahedronGeometry(.35, 0), new THREE.MeshBasicMaterial({ color: 0xb08cff })), 0, 1.4, 0);
      const l = new THREE.PointLight(0xb08cff, 1.3, 6); l.position.y = 1.4; g.add(l);
      WD.dyn.push(t => { c.rotation.y = t * 1.3; c.position.y = 1.4 + Math.sin(t * 1.7) * .12; });
      break;
    }
    case 'statue': {
      A(box(.8, .4, .8, 0xb0a890), 0, .2, 0); A(box(.65, .2, .65, 0xc8c0a8), 0, .5, 0);
      const st = statueModel(o.mon);
      if (st) { st.scale.setScalar(1); st.position.y = .6; g.add(st); break; }
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: monTex(o.mon), transparent: true, alphaTest: .3, color: 0xe8d090 }));
      pl.position.set(0, 1.15, 0); pl.rotation.x = -.35; g.add(pl);
      break;
    }
    case 'bed': {
      A(box(.9, .35, h - .05, 0x8a5a3a), 0, .18, 0); A(box(.82, .14, h - .2, 0xffffff), 0, .42, 0);
      A(box(.84, .1, (h - .2) * .62, o.col || 0x4a7aa8), 0, .46, (h - .2) * .19); A(box(.55, .12, .3, 0xffffff), 0, .52, -(h - .2) / 2 + .2);
      A(box(.9, .6, .08, 0x8a5a3a), 0, .3, -h / 2 + .04);
      break;
    }
    case 'table': A(box(w - .1, .08, .8, 0xa8784a), 0, .55, 0); for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A(box(.07, .52, .07, 0x7a5232), dx * (w / 2 - .12), .26, dz * .32); A(box(.25, .14, .2, 0xffffff), -.2, .66, 0); break;
    case 'shelf': {
      A(box(.92, 1.7, .45, 0x7a5232), 0, .85, -.2);
      for (let r2 = 0; r2 < 3; r2++) for (let i = 0; i < 4; i++) A(box(.16, .32, .3, o.goods ? [0xe8505b, 0x5fd08a, 0x58e0d0, 0xffe066][(i + r2) % 4] : [0x3d6bd8, 0xd84a3d, 0x4fae4a, 0xe6b400, 0x8a5ad8][(i * 3 + r2) % 5]), -.3 + i * .2, .35 + r2 * .5, -.1, false);
      break;
    }
    case 'tv': A(box(.9, .5, .4, 0x5a3a2a), 0, .25, -.2); { const s = A(box(.8, .55, .08, 0x222222), 0, .8, -.25); const sc = A(new THREE.Mesh(new THREE.PlaneGeometry(.68, .44), new THREE.MeshBasicMaterial({ color: 0x5ab0ff })), 0, .8, -.2, false); WD.dyn.push(t => sc.material.color.setHSL((t * .05) % 1, .6, .55)); } break;
    case 'kitchen': A(box(w - .05, .85, .6, 0xe8e8e8), 0, .42, -.15); A(box(w - .05, .05, .62, 0x5a5a5a), 0, .87, -.15); A(new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .03, 12), phong(0x222222)), -.3, .9, -.15); A(new THREE.Mesh(new THREE.CylinderGeometry(.12, .1, .14, 10), phong(0xc84a3a)), .3, .97, -.15); break;
    case 'plant': A(new THREE.Mesh(new THREE.CylinderGeometry(.2, .15, .35, 8), phong(0xb0603a)), 0, .17, 0); A(new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 0), swayMaterial(0x4fae4a, .1)), 0, .62, 0); break;
    case 'rug': { o.block = false; const r2 = new THREE.Mesh(new THREE.PlaneGeometry(w - .1, h - .1), lambert(o.col || 0xb84a5a)); r2.rotation.x = -PI / 2; r2.position.y = .012; r2.receiveShadow = true; g.add(r2); break; }
    case 'pc': A(box(.9, .65, .55, 0x8a8aa0), 0, .32, -.1); A(box(.55, .4, .06, 0x2a2a3a), 0, .9, -.2); { const sc = A(new THREE.Mesh(new THREE.PlaneGeometry(.46, .3), new THREE.MeshBasicMaterial({ color: 0x58e0d0 })), 0, .9, -.16, false); WD.dyn.push(t => sc.material.color.setHSL(.47, .7, .5 + Math.sin(t * 3) * .1)); } break;
    case 'counter': A(box(w, .95, .7, 0xc8a070), 0, .47, 0); A(box(w + .05, .07, .78, 0xf0e0c8), 0, .98, 0); break;
    case 'machine': { A(box(.92, 1.6, .55, 0xc8d0dc), 0, .8, -.2); const sc = A(new THREE.Mesh(new THREE.PlaneGeometry(.6, .35), new THREE.MeshBasicMaterial({ color: 0x3a8a5a })), 0, 1.15, .08, false); const lt = A(new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff4040 })), .3, .6, .08, false); WD.dyn.push(t => { sc.material.color.setHSL(.35, .6, .35 + Math.abs(Math.sin(t * 2 + o.x)) * .2); lt.visible = Math.sin(t * 4 + o.x) > 0; }); break; }
    case 'pedestal': {
      A(new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, .7, 10), phong(0xe8e8f0)), 0, .35, 0);
      const ball = makeAuraball(.95); ball.position.y = .92; g.add(ball); o.ball = ball;
      WD.dyn.push(t => { ball.rotation.y = t + o.x; });
      if (G.starter) ball.visible = false;
      break;
    }
    case 'healer': { A(box(.9, 1.2, .6, 0xe8e0f8), 0, .6, -.15); const c = A(new THREE.Mesh(new THREE.OctahedronGeometry(.25, 0), new THREE.MeshBasicMaterial({ color: 0xc8a8ff })), 0, 1.5, -.15); WD.dyn.push(t => { c.rotation.y = t * 2; }); o.healCrystal = c; break; }
    case 'sofa': A(box(w - .1, .4, .7, 0x7a5ad8), 0, .2, 0); A(box(w - .1, .5, .18, 0x6a4ac8), 0, .5, -.28); break;
    case 'crate': A(box(.8, .7, .8, 0xb08850), 0, .35, 0); break;
    case 'poster': { o.block = true; const pl = new THREE.Mesh(new THREE.PlaneGeometry(.8, .9), new THREE.MeshBasicMaterial({ map: tex((() => { const c = mkCanvas(40, 45), x2 = c.getContext('2d'); x2.fillStyle = '#2a2440'; x2.fillRect(0, 0, 40, 45); x2.drawImage(drawPerson('master', 'down', 0), 10, 6, 20, 29); x2.fillStyle = '#e8c060'; x2.fillRect(0, 38, 40, 7); return c; })()) })); pl.position.set(0, 1.2, .52); g.add(pl); break; }
    case 'tesla': { A(new THREE.Mesh(new THREE.CylinderGeometry(.12, .25, 1.4, 8), phong(0x8a8aa0)), 0, .7, 0); const t2 = A(new THREE.Mesh(new THREE.TorusGeometry(.28, .08, 6, 16), phong(0xc0c0d0)), 0, 1.45, 0); t2.rotation.x = PI / 2; const l = new THREE.PointLight(0xffe040, .8, 4); l.position.y = 1.6; g.add(l); WD.dyn.push(t => l.intensity = Math.random() < .1 ? 2 : .5); break; }
    case 'brazier': { A(new THREE.Mesh(new THREE.CylinderGeometry(.3, .18, .8, 8), phong(0x3a3030)), 0, .4, 0); const f = A(new THREE.Mesh(new THREE.ConeGeometry(.22, .55, 6), new THREE.MeshBasicMaterial({ color: 0xff7a20 })), 0, 1.05, 0, false); const l = new THREE.PointLight(0xff6a20, 1, 4); l.position.y = 1.2; g.add(l); WD.dyn.push(t => { f.scale.y = 1 + Math.sin(t * 12 + o.x) * .2; l.intensity = .9 + Math.sin(t * 9 + o.y) * .25; }); break; }
    case 'fan': { A(new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 1.1, 6), phong(0xaabbcc)), 0, .55, 0); const bl = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = box(.6, .04, .14, 0xe8f4ff); b.position.x = .3; const p = new THREE.Group(); p.rotation.y = i / 3 * PI * 2; p.add(b); bl.add(p); } bl.position.y = 1.15; g.add(bl); WD.dyn.push(t => bl.rotation.y = t * 8); break; }
  }
  if (o.type !== 'rug' && o.type !== 'item' && o.block === undefined) o.block = true;
}
function bushReady(o) { const k = flagKey('bush', o.x, o.y); return !G.flags[k] || (G.time - G.flags[k]) > 240; }

/* ---------- personajes ---------- */
const SHADOW_GEO = new THREE.CircleGeometry(.3, 16), SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false });
function makeChar(look) {
  const geo = new THREE.PlaneGeometry(.95, 1.38); geo.translate(0, .69, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ alphaTest: .5, side: THREE.DoubleSide })); m.rotation.x = -.5;
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT); sh.rotation.x = -PI / 2; sh.position.y = .015;
  const g = new THREE.Group(); g.add(m, sh); WD.scene.add(g);
  const ch = { g, m, look, dir: 'down', frame: 0, key: '' }; setTex(ch);
  if (look !== 'player') attachNpcModel(ch);
  return ch;
}
/* ---------- personaje principal en 3D (Blender/explorador_pro.fbx) ---------- */
// Se usa una única instancia (lleva esqueleto) y se anima moviendo los huesos por código.
const PLAYER_HEIGHT = 1.38; // misma altura que el sprite del entrenador
const PLAYER_BONES = ['hips', 'spine', 'chest', 'head', 'upperarmL', 'forearmL', 'upperarmR', 'forearmR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
function playerModel() {
  const m = MODEL.explorador; if (!m) return null;
  if (!m.userData.rig) makeRig(m);
  return m;
}
// Posición de reposo de cada hueso (orientación local y respecto al modelo), antes de girarlo o moverlo.
// El modelo no debe estar girado ni dentro de la escena al llamarla.
function makeRig(m) {
  m.updateMatrixWorld(true);
  const rig = {}, key = s => s.replace(/[^a-z]/gi, '').toLowerCase();
  m.traverse(o => {
    if (o.isSkinnedMesh) o.frustumCulled = false;
    if (!o.isBone) return;
    const n = PLAYER_BONES.find(b => key(b) === key(o.name));
    if (n && !rig[n]) rig[n] = { b: o, q0: o.quaternion.clone(), Wi: o.getWorldQuaternion(new THREE.Quaternion()).invert(), W: o.getWorldQuaternion(new THREE.Quaternion()) };
  });
  m.userData.rig = rig; m.rotation.order = 'YXZ';
  return m;
}
/* ---------- personajes importantes en 3D (assets/models/npc_<look>.glb, creados con crear-personajes.py) ---------- */
const NPC_SCALE = { nara: .97, master: 1.02, kid: .78, girl: .94, old: .94, sage: .97 }; // altura respecto al explorador
// Copia de un modelo con esqueleto: cada copia lleva sus propios huesos y materiales
function cloneRigged(src) {
  const c = src.clone(true), bones = {}, mats = new Map();
  c.traverse(o => { if (o.isBone) bones[o.name] = o; });
  c.traverse(o => {
    if (!o.isMesh) return;
    o.userData.sharedGeo = true; // la geometría es la del modelo original: no liberarla al cambiar de mapa
    if (o.material.map) o.material.map._keep = true;
    if (!mats.has(o.material)) mats.set(o.material, o.material.clone());
    o.material = mats.get(o.material);
    if (o.isSkinnedMesh) {
      const sk = o.skeleton;
      o.bind(new THREE.Skeleton(sk.bones.map(b => bones[b.name]), sk.boneInverses.map(b => b.clone())), o.bindMatrix);
      o.frustumCulled = false;
    }
  });
  c.userData.mats = [...mats.values()];
  return c;
}
function attachNpcModel(ch) {
  const base = MODEL['npc_' + ch.look]; if (!base) return; // sin modelo 3D se queda el sprite
  const m = makeRig(cloneRigged(base));
  m.scale.setScalar(PLAYER_HEIGHT * (NPC_SCALE[ch.look] || 1));
  ch.g.add(m); ch.model = m; ch.m.material.visible = false;
  ch.walk = 0; ch.ph = 0; ch.t0 = Math.random() * 10; ch.snap = true;
}
// Opacidad de un personaje (sprite o modelo 3D), para que aparezca o desaparezca poco a poco
function setCharOpacity(ch, op) {
  ch.m.material.opacity = op;
  if (!ch.model) return;
  for (const mt of ch.model.userData.mats || []) {
    const tr = op < 1;
    if (tr !== mt.transparent) { mt.transparent = tr; mt.needsUpdate = true; }
    mt.opacity = op; mt.depthWrite = !tr;
  }
}
// Anima un NPC con modelo 3D: anda cuando se mueve entre casillas y respira cuando está quieto
function animNpc(n, dt, T) {
  const ch = n.ch;
  const spd = ch.px === undefined ? 0 : Math.hypot(n.wx - ch.px, n.wz - ch.pz) / Math.max(dt, 1e-3);
  ch.px = n.wx; ch.pz = n.wz;
  animWalker(ch, dt, T + ch.t0, spd > .3 ? spd : 0, 0);
}
// Gira un hueso 'ang' radianes alrededor de un eje expresado en el espacio del modelo (X = lateral, Y = vertical)
const _pq = new THREE.Quaternion(), _pa = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0) };
function poseBone(rig, n, axis, ang) {
  const r = rig[n]; if (!r) return;
  _pq.setFromAxisAngle(_pa[axis], ang);
  r.b.quaternion.copy(r.q0).multiply(r.Wi).multiply(_pq).multiply(r.W);
}
function attachPlayerModel(ch) {
  const m = playerModel(); if (!m) return;
  if (m.parent) m.parent.remove(m);
  m.scale.setScalar(PLAYER_HEIGHT); m.position.set(0, 0, 0);
  ch.g.add(m); ch.model = m; ch.m.material.visible = false; // sin modelo 3D se queda el sprite
  ch.yaw = Math.atan2(...DIRS[ch.dir]); m.rotation.y = ch.yaw; ch.walk = 0; ch.ph = 0;
}
// Ciclo de andar/correr procedural: piernas, brazos y torso; respiración en reposo
function animPlayer(dt, T) {
  const ch = P.ch; if (!ch || !ch.model) return;
  animWalker(ch, dt, T, P.move ? 1 / P.move.dur : 0, held.run ? 1 : 0);
}
// spd = casillas por segundo (0 = quieto)
function animWalker(ch, dt, T, spd, run) {
  const m = ch.model, rig = m.userData.rig;
  const [dx, dz] = DIRS[ch.dir]; ch.yaw = Math.atan2(dx, dz);
  if (ch.snap) { m.rotation.y = ch.yaw; ch.snap = false; }
  m.rotation.y = angLerp(m.rotation.y, ch.yaw, Math.min(1, dt * 16));
  ch.walk += ((spd ? 1 : 0) - ch.walk) * Math.min(1, dt * 10);
  ch.ph += dt * PI * spd; // un paso (una casilla) = medio ciclo
  const w = ch.walk, s = Math.sin(ch.ph), c = Math.cos(ch.ph);
  const leg = (.5 + run * .2) * w, arm = (.42 + run * .25) * w, br = Math.sin(T * 2.2);
  // piernas (ángulo positivo = hacia atrás); la rodilla se dobla al adelantar la pierna
  poseBone(rig, 'thighL', 'x', s * leg); poseBone(rig, 'thighR', 'x', -s * leg);
  poseBone(rig, 'shinL', 'x', Math.max(0, -c) * (.8 + run * .3) * w); poseBone(rig, 'shinR', 'x', Math.max(0, c) * (.8 + run * .3) * w);
  poseBone(rig, 'footL', 'x', -Math.max(0, -c) * .3 * w); poseBone(rig, 'footR', 'x', -Math.max(0, c) * .3 * w);
  // brazos opuestos a las piernas, codos algo doblados
  poseBone(rig, 'upperarmL', 'x', -s * arm + br * .03 * (1 - w)); poseBone(rig, 'upperarmR', 'x', s * arm - br * .03 * (1 - w));
  poseBone(rig, 'forearmL', 'x', -(.15 + .35 * w + run * .4) - Math.max(0, -s) * .3 * w);
  poseBone(rig, 'forearmR', 'x', -(.15 + .35 * w + run * .4) - Math.max(0, s) * .3 * w);
  // torso: giro de cadera, inclinación al correr y respiración
  poseBone(rig, 'spine', 'y', s * .1 * w);
  poseBone(rig, 'chest', 'x', br * .025 * (1 - w) + (.06 + run * .12) * w); // positivo = hacia delante
  poseBone(rig, 'head', 'y', Math.sin(T * .7) * .12 * (1 - w));
  m.position.y = Math.abs(c) * .035 * w * m.scale.y;
}
function setTex(ch) { const k = ch.look + ch.dir + ch.frame; if (k === ch.key) return; ch.key = k; ch.m.material.map = personTex(ch.look, ch.dir, ch.frame); ch.m.material.needsUpdate = true; }
function makeFollower() {
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: .35, side: THREE.DoubleSide })); m.rotation.x = -.45;
  const sh = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT); sh.rotation.x = -PI / 2; sh.position.y = .015; sh.scale.setScalar(.8);
  const g = new THREE.Group(); g.add(m, sh); WD.scene.add(g);
  return { g, m, sh, wx: 0, wz: 0, x: 0, y: 0, from: null, id: null, flip: false, model: null, yaw: 0, size: FOLLOWER_SIZE, walk: 0, ph: 0 };
}
// Tamaño del acompañante respecto al entrenador (el entrenador mide 1.38)
const FOLLOWER_SIZE = .62;
// Hacia dónde mira el modelo 3D del acompañante (en la dirección en la que camina)
function followerFace(dx, dz) { const f = P.follower; if (f && (dx || dz)) f.yaw = Math.atan2(dx, dz); }
function refreshFollower() {
  const f = P.follower; if (!f) return;
  const lead = G.party.find(m => m.hp > 0) || G.party[0];
  f.g.visible = !!lead && WD.map && !WD.map.noFollower;
  if (!lead) return;
  if (f.id !== lead.id) {
    if (f.model) { f.g.remove(f.model); disposeModel(f.model); }
    f.model = monModel(lead.id); if (f.model) { f.model.rotation.order = 'YXZ'; f.model.rotation.y = f.yaw; f.g.add(f.model); }
    f.m.material.visible = !f.model; // sin modelo 3D, se usa el sprite
  }
  if (f.id !== lead.id || f.flipNow !== f.flip) { f.id = lead.id; f.flipNow = f.flip; f.m.material.map = monTex(lead.id, f.flip); f.m.material.needsUpdate = true; }
  const s = SPECIES[lead.id], big = s.awake ? 1.25 : 1, k = { brakos: 1.05, veylo: .95, zappik: 1.1 }[s.base || lead.id] || 1;
  f.size = FOLLOWER_SIZE * big * k; // la escala real se aplica cada frame en animFollower()
  f.m.scale.setScalar(f.size * 1.1);
  if (f.model) f.model.scale.setScalar(f.size);
}
// Animación procedural del acompañante: salta, se inclina y se balancea al andar; respira y mira al entrenador en reposo
function animFollower(f, dt, T) {
  // Persigue su casilla con un pequeño retraso, para que se note que va detrás del entrenador
  let tx = f.x, tz = f.y;
  if (P.move && f.from) { const k = Math.min(1, P.move.t); tx = f.from[0] + (f.x - f.from[0]) * k; tz = f.from[1] + (f.y - f.from[1]) * k; }
  const ox = f.wx, oz = f.wz, lag = Math.min(1, dt * 13);
  f.wx += (tx - f.wx) * lag; f.wz += (tz - f.wz) * lag;
  if (Math.abs(tx - f.wx) + Math.abs(tz - f.wz) > 2) { f.wx = tx; f.wz = tz; } // teletransporte (cambio de mapa)
  const spd = Math.hypot(f.wx - ox, f.wz - oz) / Math.max(dt, 1e-3);
  f.walk += ((spd > .4 ? 1 : 0) - f.walk) * Math.min(1, dt * 9);
  f.ph += dt * (held.run ? 24 : 17) * f.walk;
  const w = f.walk, step = Math.abs(Math.sin(f.ph));
  const hop = step * (held.run ? .16 : .11) * w;
  const breathe = Math.sin(T * 2.6) * .035 * (1 - w);
  const sy = 1 + breathe + w * (step * .1 - .05), sxz = 1 - (sy - 1) * .5; // estirar en el aire, aplastar al caer
  // En reposo se gira poco a poco hacia el entrenador
  if (w < .15) { const dx = P.wx - f.wx, dz = P.wz - f.wz; if (dx * dx + dz * dz > .1) f.yaw = Math.atan2(dx, dz); }
  f.g.position.set(f.wx, 0, f.wz);
  f.sh.scale.setScalar(.8 * (f.size / FOLLOWER_SIZE) * (1 - hop * 1.6));
  if (f.model) {
    const m = f.model;
    m.position.y = hop;
    m.rotation.y = angLerp(m.rotation.y, f.yaw, Math.min(1, dt * 10));
    m.rotation.x = .16 * w + Math.sin(T * 1.7) * .03 * (1 - w);   // se inclina hacia delante al andar
    m.rotation.z = Math.sin(f.ph) * .13 * w + Math.sin(T * 1.3) * .04 * (1 - w); // contoneo lateral
    m.scale.set(f.size * sxz, f.size * sy, f.size * sxz);
  } else {
    const s = f.size * 1.1;
    f.m.position.y = hop; f.m.rotation.z = Math.sin(f.ph) * .1 * w;
    f.m.scale.set(s * sxz, s * sy, s);
  }
}
function emoteMesh(ch) {
  const c = mkCanvas(16, 16), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(2, 1, 12, 12); g.fillRect(6, 13, 3, 2); g.fillStyle = ch === '!' ? '#e23' : '#38c'; g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.fillText(ch, 8, 11); outline(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(.55, .55), new THREE.MeshBasicMaterial({ map: tex(c), alphaTest: .5, depthTest: false })); m.renderOrder = 10; m.visible = false; return m;
}

/* ---------- carga de mapa ---------- */
function disposeScene(sc) {
  if (!sc) return;
  if (sc.background && sc.background.isTexture) sc.background.dispose();
  // texturas compartidas que se reutilizan entre mapas (no se liberan)
  const keep = new Set([...Object.values(_pt), ...Object.values(_mt), ...Object.values(_dt), WD.waterTex, WD.lavaTex]);
  sc.traverse(o => { if (o.geometry && o.geometry !== SHADOW_GEO && !o.userData.sharedGeo) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && !m.map._keep && !keep.has(m.map)) m.map.dispose(); m.dispose(); }); } });
}
function buildWorld(id) {
  // el modelo 3D del jugador se reutiliza entre mapas: se saca antes de liberar la escena
  if (P.ch && P.ch.model && P.ch.model.parent) P.ch.model.parent.remove(P.ch.model);
  const m = MAPS[id]; disposeScene(WD.scene);
  WD.map = m; WD.npcs = []; WD.objs = []; WD.dyn = []; WD.lava = []; WD.rocks = {}; WD.sunOff = null;
  const S = WD.scene = new THREE.Scene();
  S.background = skyTexture(m.sky[0], m.sky[1]);
  const fogCol = new THREE.Color(m.sky[1]); S.fog = new THREE.Fog(fogCol, m.fog ? m.fog[0] : 18, m.fog ? m.fog[1] : 36);
  if (m.interior) S.fog = new THREE.Fog(0x000000, 14, 30);
  WD.hemi = new THREE.HemisphereLight(0xffffff, m.biome === 'ash' ? 0x5a2010 : 0x6a8a50, m.interior ? .75 : .6); S.add(WD.hemi);
  WD.sun = new THREE.DirectionalLight(m.sun || 0xfff0d0, m.sunI || (m.interior ? .45 : .8));
  WD.sun.castShadow = !!OPT.shadows; WD.sun.shadow.mapSize.set(1024, 1024);
  Object.assign(WD.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 }); WD.sun.shadow.bias = -.0015; WD.sun.shadow.normalBias = .02;
  S.add(WD.sun, WD.sun.target);
  const real = typeof riIs === 'function' && riIs(m), domoR = typeof domoIs === 'function' && domoIs(m);
  if (m.interior && !real && !domoR) { const l = new THREE.PointLight(0xfff0d8, .6, 18); l.position.set(m.w / 2, 3.5, m.h / 2); S.add(l); }
  if (real) { riLights(m); buildRealInterior(m); }
  else if (domoR) { domoLights(m); buildDomoReal(m); } // El Domo realista (domo3d.js)
  // suelo
  else if (typeof exOn === 'function' && exOn(m)) exGround(m); // exterior3d.js
  else { const gm = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshLambertMaterial({ map: tex(paintGround(m)) }));
  gm.rotation.x = -PI / 2; gm.position.set(m.w / 2 - .5, 0, m.h / 2 - .5); gm.receiveShadow = true; S.add(gm); }
  const exReal = typeof exOn === 'function' && exOn(m);
  if (!m.interior && !exReal) { const o = new THREE.Mesh(new THREE.PlaneGeometry(m.w + 70, m.h + 70), new THREE.MeshLambertMaterial({ color: (BIOMES[m.biome] || BIOMES.grass).T })); o.rotation.x = -PI / 2; o.position.set(m.w / 2 - .5, -.03, m.h / 2 - .5); o.receiveShadow = true; S.add(o); }
  // mar alrededor de Veloria
  if (id === 'veloria' && !exReal) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), new THREE.MeshPhongMaterial({ color: 0x2a6ab8, shininess: 80, transparent: true, opacity: .9 })); sea.rotation.x = -PI / 2; sea.position.set(m.w / 2, -.07, m.h + 13); S.add(sea); }
  if (exReal) { exTrees(m); exBridges(m); } else buildTrees(m);
  buildTerrainBits(m);
  m.buildings.forEach(buildBuilding);
  m.objs.forEach(o0 => { const o = Object.assign({}, o0); WD.objs.push(o); buildObject(o); });
  if (real || domoR) finishRealInterior(m);
  // rocas agrietadas y barrera
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const t = m.grid[y][x];
    if (t === 'R' && !G.flags[flagKey('rock', x, y)]) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(.46, 0), phong(m.biome === 'ash' ? 0x5a4a44 : 0x9a8f80)); r.position.set(x, .4, y); r.castShadow = true; S.add(r);
      const crack = new THREE.Mesh(new THREE.BoxGeometry(.04, .5, .5), new THREE.MeshBasicMaterial({ color: 0x222222 })); crack.position.set(x + .05, .45, y + .2); crack.rotation.y = .5; S.add(crack);
      WD.rocks[x + ',' + y] = [r, crack];
    }
  }
  if (id === 'domo' && !domoR) {
    const open = Object.keys(G.emblems).length >= 6, grp = new THREE.Group();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.grid[y][x] === 'X') { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, 1), new THREE.MeshBasicMaterial({ color: 0xa080ff, transparent: true, opacity: .25, depthWrite: false })); b.position.set(x, 1.1, y); grp.add(b); }
    grp.visible = !open; S.add(grp); WD.barrier = grp;
    WD.dyn.push(t => grp.children.forEach((b, i) => b.material.opacity = .18 + Math.sin(t * 2 + i * .3) * .08));
    const arena = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, .12, 32), phong(0x5a4a8a)); arena.position.set(15, .06, 13); arena.receiveShadow = true; S.add(arena);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, .05, 6, 48), new THREE.MeshBasicMaterial({ color: 0xe8c060 })); ring.rotation.x = PI / 2; ring.position.set(15, .14, 13); S.add(ring);
    // cúpula de cristal sobre el Domo (vista desde dentro)
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(18, 1)), new THREE.LineBasicMaterial({ color: 0x8a7ad8, transparent: true, opacity: .35 }));
    edges.position.set(15, -4, 14); edges.scale.set(1, .6, 1); S.add(edges);
  }
  // NPCs
  m.npcs.forEach(n0 => {
    const n = Object.assign({}, n0); n.dir0 = n.dir; n.wx = n.x; n.wz = n.y; n.timer = 2 + Math.random() * 3; n.home = [n.x, n.y];
    n.visible = !n.cond || n.cond(); if (n.hideAfter && n.trainer && G.defeated[n.id]) n.visible = false;
    n.ch = makeChar(n.look); n.ch.dir = n.dir; setTex(n.ch); n.ch.g.visible = n.visible; n.ch.g.position.set(n.x, 0, n.y);
    WD.npcs.push(n);
  });
  WD.emote = emoteMesh('!'); WD.emoteQ = emoteMesh('?'); S.add(WD.emote, WD.emoteQ);
  // jugador y compañero
  P.ch = makeChar('player'); attachPlayerModel(P.ch); P.follower = makeFollower();
  // clima
  WD.weather = (OPT.particles && m.weather) ? makeWeather(m.weather, S) : null;
  const w2 = id === 'bosque' ? 'fireflies' : m.weather2; // en el bosque, luciérnagas en lugar del segundo clima (antes se creaban los dos)
  WD.weather2 = (w2 && OPT.particles) ? makeWeather(w2, S) : null;
  WD.cam.fov = m.interior ? 40 : 36; WD.cam.updateProjectionMatrix();
}
// Llegada desde las nubes: la cámara empieza muy alta y baja hasta su sitio (WD.intro = { d } en segundos)
function introCamera(off) {
  const I = WD.intro, fog = WD.scene.fog;
  if (I.near === undefined) { I.near = fog.near; I.far = fog.far; }
  if (I.t0 === undefined) I.t0 = performance.now(); // en tiempo real: dura lo mismo aunque vaya a tirones
  I.t = Math.min(I.d, (performance.now() - I.t0) / 1000);
  const k = Math.pow(1 - I.t / I.d, 3); // baja rápido y frena al llegar
  WD.cam.position.set(WD.camT.x + off[0], off[1] * (1 + 4 * k), WD.camT.z + off[2] * (1 + 1.6 * k));
  fog.near = I.near + 45 * k; fog.far = I.far + 60 * k; // que la niebla no tape el mapa desde arriba
  if (I.t >= I.d) WD.intro = null;
}
// Precompila los shaders de toda la escena: evita los tirones la primera vez que algo entra en pantalla
function warmShaders() {
  try { WD.camT.set(G.x, 0, G.y); renderer.compile(WD.scene, WD.cam); } catch (e) { console.warn('warmShaders', e); }
}
function rebuildWorldShadows() { if (WD.sun) WD.sun.castShadow = !!OPT.shadows; }

function placePlayer() {
  P.wx = G.x; P.wz = G.y; P.move = null; P.forced = null; P.ch.dir = G.dir; P.ch.frame = 0; setTex(P.ch);
  const [dx, dy] = DIRS[G.dir]; const f = P.follower; f.x = G.x - dx; f.y = G.y - dy;
  if (isBlocked(f.x, f.y) && !(f.x === G.x && f.y === G.y)) { f.x = G.x; f.y = G.y; }
  f.wx = f.x; f.wz = f.y; f.from = null; followerFace(dx, dy); refreshFollower();
  if (f.model) f.model.rotation.y = f.yaw;
  WD.camT.set(G.x, 0, G.y);
}
async function loadMap(id, x, y, dir, o = {}) {
  const prev = WD.map && WD.map.id;
  if (!o.noFade) await fade(1, 250);
  buildWorld(id); G.map = id; G.x = x; G.y = y; G.dir = dir || G.dir; placePlayer();
  warmShaders(); // compila todos los materiales ahora (con la pantalla en negro) y no al aparecer en cámara
  if (mode !== 'title') playMusic(MAPS[id].music);
  if (!o.noFade) await fade(0, 250);
  if (prev !== id && !o.silent && mode === 'world') areaBanner(MAPS[id].name, MAPS[id].sub);
  if (MAPS[id].onEnter) await MAPS[id].onEnter();
}

/* ---------- movimiento ---------- */
function tryMove(dir) {
  G.dir = dir; P.ch.dir = dir; setTex(P.ch);
  const [dx, dy] = DIRS[dir], nx = G.x + dx, ny = G.y + dy;
  const b = doorAt(nx, ny); if (b && dir === 'up') { runEvent(() => enterBuilding(b)); return; }
  const w = WD.map.warps[nx + ',' + ny];
  if (w && !isBlocked(nx, ny)) {
    if (!G.flags.starter && WD.map.id === 'veloria') { runEvent(async () => { await say('MAMÁ: ¡Espera, cariño! No salgas del pueblo sin un Auralis. La Investigadora Nara te espera en el laboratorio.'); }); return; }
    if (w.need && !w.need()) { runEvent(async () => { for (const l of [].concat(typeof w.msg === 'function' ? w.msg() : w.msg)) await say(l); }); return; }
    startStep(nx, ny); P.move.warp = w; return;
  }
  if (isBlocked(nx, ny)) { if (!P.bumpT || performance.now() - P.bumpT > 300) { sfx('bump'); P.bumpT = performance.now(); } return; }
  startStep(nx, ny);
}
function startStep(nx, ny, speed) {
  P.move = { fx: G.x, fy: G.y, t: 0, dur: speed || (held.run ? .13 : .21) };
  const f = P.follower; f.from = [f.x, f.y]; f.x = G.x; f.y = G.y;
  if (nx !== G.x) { f.flip = nx > G.x; }
  followerFace(f.x - f.from[0], f.y - f.from[1]);
  G.x = nx; G.y = ny;
}
function onStep() {
  const w = P.move && P.move.warp;
  P.move = null; P.step = P.step === 1 ? 2 : 1;
  if (w) { runEvent(async () => { sfx('door'); await loadMap(w.to, w.x, w.y, w.dir); }); return; }
  const t = tileAt(G.x, G.y);
  if (WINDDIR[t]) { const d = WINDDIR[t]; const [dx, dy] = DIRS[d]; if (!isBlocked(G.x + dx, G.y + dy) || WINDDIR[tileAt(G.x + dx, G.y + dy)]) { if (!P.windSfx) { sfx('wind'); P.windSfx = 1; } G.dir = d; P.ch.dir = d; startStep(G.x + dx, G.y + dy, .09); return; } }
  P.windSfx = 0;
  const it = objAt(G.x, G.y); if (it && it.type === 'item' && !it.gone) { runEvent(() => pickItem(it)); return; }
  for (const n of WD.npcs) if (n.visible && n.trainer && !G.defeated[n.id] && n.sight && sees(n)) { runEvent(() => trainerEvent(n, true)); return; }
  for (const tr of WD.map.triggers) if (tr.test()) { runEvent(tr.fn); return; }
  if (t === 'G' && WD.map.encounters && G.party.some(m => m.hp > 0) && Math.random() < .1) runEvent(wildEvent);
}
function sees(n) { const [dx, dy] = DIRS[n.dir]; for (let i = 1; i <= n.sight; i++) { const x = n.x + dx * i, y = n.y + dy * i; if (x === G.x && y === G.y) return true; if (isBlocked(x, y, n)) return false; } return false; }
async function walkNpc(n, tx, ty) {
  const fx = n.x, fy = n.y; n.x = tx; n.y = ty; n.ch.frame = n.ch.frame === 1 ? 2 : 1;
  await tween(220, k => { n.wx = fx + (tx - fx) * k; n.wz = fy + (ty - fy) * k; if (k > .5) n.ch.frame = 0; setTex(n.ch); });
}
async function showEmote(n, ch = '!') {
  const e = ch === '!' ? WD.emote : WD.emoteQ; e.visible = true; e.position.set(n.wx, 1.85, n.wz);
  if (ch === '!') sfx('enc'); await tween(200, k => e.scale.setScalar(.3 + k * .7), easeOut); await sleep(450); e.visible = false;
}
function facePlayer(n) { const dx = G.x - n.x, dy = G.y - n.y; n.ch.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); n.dir = n.ch.dir; setTex(n.ch); }

async function runEvent(fn) {
  if (busy) return; busy = true;
  try { await fn(); } catch (e) { console.error(e); }
  hideDialog(); clearMenus(); showMoney(false); busy = false; clearHeld();
}

async function interact() {
  const [dx, dy] = DIRS[G.dir], tx = G.x + dx, ty = G.y + dy;
  let n = npcAt(tx, ty);
  const o = objAt(tx, ty);
  if (!n && o && o.proxy) n = WD.npcs.find(k => k.id === o.proxy && k.visible);
  if (n) {
    facePlayer(n);
    if (n.guardian) await guardianEvent(n);
    else if (n.master) await masterEvent(n);
    else if (n.trainer) { if (G.defeated[n.id]) await say(`${n.trainer.name}: ${n.trainer.after || '¡Buen combate!'}`); else await trainerEvent(n, false); }
    else if (typeof n.talk === 'string') await TALK[n.talk](n);
    else { const lines = typeof n.talk === 'function' ? n.talk() : n.talk; for (const l of lines) await say(l); }
    if (!n.trainer && !n.guardian && !n.master) { n.dir = n.dir0; n.ch.dir = n.dir; setTex(n.ch); }
    return;
  }
  if (o) { await interactObj(o); return; }
  const t = tileAt(tx, ty);
  if (t === 'R' && !G.flags[flagKey('rock', tx, ty)]) { await breakRock(tx, ty); return; }
  if (t === 'X' && Object.keys(G.emblems).length < 6) { await say(`Una barrera de aura bloquea el paso. Brilla con la luz de seis elementos... (${Object.keys(G.emblems).length}/6 emblemas)`); return; }
  if (t === 'W') { await say('El agua es cristalina. Se ven peces nadando en el fondo.'); return; }
  if (t === 'L') { await say('¡La lava burbujea a mil grados! Mejor no acercarse más.'); return; }
  const b = doorAt(tx, ty); if (b) await enterBuilding(b);
}

async function interactObj(o) {
  switch (o.type) {
    case 'sign': await say(o.text); break;
    case 'fountain': {
      await say('Una fuente de aura pura. El agua brilla con un tono violeta.');
      if (!G.party.length) { await say('Bebes un poco. ¡Qué fresquita!'); break; }
      sfx('heal'); await fade(.4, 300, '#bfe8ff'); healAll(); await fade(0, 300);
      await say('¡Tus Auralis beben y recuperan todas sus fuerzas!'); break;
    }
    case 'crystal': {
      const k = flagKey('cr', o.x, o.y);
      if (G.flags[k]) { await say('El cristal ha perdido su brillo.'); break; }
      await say(o.lore); await say('¿Tocar el cristal?', { nowait: true });
      if (!await yesno()) break;
      G.flags[k] = 1; sfx('item'); o.crystal.material.color.setHex(0x667788); o.crystal.material.emissive.setHex(0x111111); if (o.light) o.light.intensity = 0; // apagar sin quitarla: cambiar el nº de luces recompila todos los shaders
      G.bag[o.item] = (G.bag[o.item] || 0) + o.n;
      await say(`¡El cristal se rompe y libera ${o.n > 1 ? o.n + ' x ' : ''}${ITEMS[o.item].n}!`); break;
    }
    case 'bush': {
      if (!bushReady(o)) { await say('Un arbusto de bayas. Todavía no han vuelto a crecer.'); break; }
      G.flags[flagKey('bush', o.x, o.y)] = G.time; o.berries.visible = false; G.bag.baya = (G.bag.baya || 0) + 2; sfx('item');
      await say('¡Has recogido 2 Bayas Aurales del arbusto!'); break;
    }
    case 'altar': await TALK.altar(); break;
    case 'statue': await say(o.text); break;
    case 'pedestal': await TALK.pedestal(o); break;
    case 'pc': if (o.text === 'pc') await pcScreen(); else await say(o.text); break;
    case 'healer': await say('Una máquina de cristal que canaliza el aura del santuario.'); break;
    case 'tesla': await say('Una bobina zumba con electricidad. ¡Se te ponen los pelos de punta!'); break;
    case 'brazier': await say('Un brasero de fuego eterno. Nunca se ha apagado.'); break;
    case 'fan': await say('Un enorme ventilador crea corrientes de aire constantes.'); break;
    default: if (o.text) await say(o.text);
  }
}
async function pickItem(o) {
  const k = flagKey('it', o.x, o.y); G.flags[k] = 1; o.gone = true; o.mesh.visible = false;
  G.bag[o.item] = (G.bag[o.item] || 0) + o.n; sfx('item');
  await say(`¡Has encontrado ${o.n > 1 ? o.n + ' x ' : ''}${ITEMS[o.item].n}!`);
}
async function breakRock(x, y) {
  await say('Una roca agrietada. Parece frágil.');
  const m = G.party.find(p => p.hp > 0 && SPECIES[p.id].t.includes('Tierra'));
  if (!m) { await say('Un Auralis de tipo TIERRA podría romperla.'); return; }
  await say(`¿Quieres que ${m.n} rompa la roca?`, { nowait: true });
  if (!await yesno()) return;
  await say(`¡${m.n} usa Pisotón!`, { auto: 500 }); sfx('rock');
  const [r, c] = WD.rocks[x + ',' + y];
  await tween(400, k => { r.scale.setScalar(1 - k); r.position.y = .4 + k * .3; r.rotation.y = k * 3; c.visible = false; });
  WD.scene.remove(r); G.flags[flagKey('rock', x, y)] = 1;
  shake(.25, 300);
}
async function enterBuilding(b) {
  if (b.id === 'domo' && !G.flags.starter) { await say('GUARDIA: El Domo es solo para viajeros que tengan un Auralis. ¡Ve al laboratorio!'); return; }
  sfx('door'); G.dir = 'up';
  await loadMap(b.to, b.tx, b.ty, 'up');
}

/* ---------- actualización ---------- */
let shakeAmt = 0, shakeEnd = 0;
function shake(a, ms) { shakeAmt = a; shakeEnd = performance.now() + ms; }
function updateWorld(dt, T) {
  const m = WD.map; if (!m) return;
  if (P.move) {
    const mv = P.move; mv.t += dt / mv.dur; const k = Math.min(1, mv.t);
    P.wx = mv.fx + (G.x - mv.fx) * k; P.wz = mv.fy + (G.y - mv.fy) * k;
    P.ch.frame = k < .55 ? P.step : 0; setTex(P.ch);
    if (k >= 1) onStep();
  }
  if (!P.move && mode === 'world' && !busy && !keyHandler) { const d = heldDir(); if (d) tryMove(d); }
  P.ch.g.position.set(P.wx, 0, P.wz); animPlayer(dt, T);
  const f = P.follower;
  if (f.flipNow !== f.flip) refreshFollower();
  animFollower(f, dt, T);
  for (const n of WD.npcs) {
    if (!n.visible) continue;
    if (!n.trainer && !n.guardian && !n.master && !busy && mode === 'world') {
      n.timer -= dt;
      if (n.timer < 0) {
        n.timer = 2 + Math.random() * 4;
        const d = ['up', 'down', 'left', 'right'][rnd(0, 3)];
        n.ch.dir = d; n.dir = d; setTex(n.ch);
        if (n.wander) { const [dx, dy] = DIRS[d], tx = n.x + dx, ty = n.y + dy; if (Math.abs(tx - n.home[0]) + Math.abs(ty - n.home[1]) <= 2 && !isBlocked(tx, ty, n) && !WD.map.warps[tx + ',' + ty]) walkNpc(n, tx, ty); }
      }
    }
    n.ch.g.position.set(n.wx, 0, n.wz);
    if (n.ch.model) animNpc(n, dt, T);
  }
  WD.dyn.forEach(fn => fn(T));
  if (WD.waterTex) WD.waterTex.offset.set((T * .05) % 1, (T * .02) % 1);
  if (WD.lavaTex) WD.lavaTex.offset.set((T * .03) % 1, (T * .05) % 1);
  WD.lava.forEach((l, i) => l.intensity = 1 + Math.sin(T * 3 + i) * .25);
  // cámara
  const off = m.interior ? [0, 7.2, 6.2] : [0, 8.4, 7.8];
  if (mode === 'title') { const a = T * .1; WD.camT.set(14.5 + Math.sin(a) * 4, 0, 13); WD.cam.position.set(WD.camT.x + Math.sin(a) * 10, 7.5, WD.camT.z + Math.cos(a) * 10); }
  else {
    const kk = 1 - Math.pow(.0006, dt);
    let tx = P.wx, tz = P.wz;
    if (m.interior) { tx = clamp(tx, Math.min(m.w / 2 - .5, 4), Math.max(m.w / 2 - .5, m.w - 5)); tz = clamp(tz, Math.min(m.h / 2 - .5, 3), Math.max(m.h / 2 - .5, m.h - 4)); }
    WD.camT.x += (tx - WD.camT.x) * kk; WD.camT.z += (tz - WD.camT.z) * kk;
    WD.cam.position.set(WD.camT.x + off[0], off[1], WD.camT.z + off[2]);
  }
  if (WD.intro) introCamera(off);
  if (performance.now() < shakeEnd) { WD.cam.position.x += (Math.random() - .5) * shakeAmt; WD.cam.position.y += (Math.random() - .5) * shakeAmt; }
  WD.cam.lookAt(WD.camT.x, .5, WD.camT.z - .3);
  const so = WD.sunOff || [-7, 14, 6]; WD.sun.position.set(WD.camT.x + so[0], so[1], WD.camT.z + so[2]); WD.sun.target.position.copy(WD.camT);
  if (WD.weather) WD.weather.update(dt, WD.camT.x, WD.camT.z, T);
  if (WD.weather2) WD.weather2.update(dt, WD.camT.x, WD.camT.z, T);
  // tormenta
  if (m.storm && mode !== 'title') {
    WD.flash = Math.max(0, WD.flash - dt * 3);
    if (Math.random() < dt * .12) { WD.flash = 1; setTimeout(() => sfx('thunder'), 300 + Math.random() * 600); }
    WD.hemi.intensity = .55 + WD.flash * 1.4; setFlash(WD.flash * .5);
  } else setFlash(0);
}
// Opacidad del destello de tormenta: solo se toca el DOM cuando cambia
let _flashEl = null, _flashOp = -1;
function setFlash(op) {
  if (op === _flashOp) return; _flashOp = op;
  (_flashEl || (_flashEl = $('#flash'))).style.opacity = op;
}
