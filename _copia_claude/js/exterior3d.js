'use strict';
/* =========================================================
   EXTERIORES REALISTAS
   · Suelo: textura procedural de alta resolución con bordes orgánicos entre
     hierba, caminos (empedrado, tierra, losas o grava volcánica según la zona),
     arena (húmeda junto al agua), roca y lecho del agua (más oscuro cuanto más
     hondo). Relieve (bump), rugosidad y oclusión bajo árboles y edificios.
   · Agua: superficie con reflejos del cielo, oleaje animado, espuma en la
     orilla y destellos. El mar de Veloria usa el mismo material.
   · Árboles: frondosos, pinos, pinos nevados y árboles muertos con copas de
     volumen irregular, corteza y balanceo con el viento.
   · Matas de hierba, flores y guijarros en 3D.
   · Carteles de madera con el texto tallado, fuente de tres pisos con chorros,
     cortinas de agua y ondas, puentes y muelle tablón a tablón, y arbustos.
   La colisión sigue siendo la de la cuadrícula: la jugabilidad no cambia.
   ========================================================= */
const EX = { env: null, ground: {}, water: null, normal: null };
const EXPX = 32; // píxeles por casilla en la textura del suelo
const exH = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const exOn = m => !!m && !m.interior;
const exMix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const exSmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- reflejo del cielo exterior
function exEnv() {
  if (EX.env) return EX.env;
  const sc = new THREE.Scene(), c = mkCanvas(8, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4f94e0'); gr.addColorStop(.45, '#bfe0fa'); gr.addColorStop(.5, '#e8f2f8'); gr.addColorStop(.53, '#7a9a60'); gr.addColorStop(1, '#4a6a3a');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  for (let i = 0; i < 7; i++) { const cl = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); const a = i / 7 * PI * 2; cl.position.set(Math.cos(a) * 8, 3 + (i % 3), Math.sin(a) * 8); cl.scale.set(1.8, .6, 1); sc.add(cl); }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(.7, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4dc).multiplyScalar(8) }));
  sun.position.set(-7, 14, 6).normalize().multiplyScalar(9); sc.add(sun);
  const pm = new THREE.PMREMGenerator(renderer); EX.env = pm.fromScene(sc, .03).texture; pm.dispose(); t.dispose();
  return EX.env;
}
const exStd = o => riStd(Object.assign({ envMap: exEnv(), envMapIntensity: .45 }, o));

// ---------------------------------------------------------------- campo orgánico del terreno
// Cada tipo de suelo (agua, camino, arena, hierba alta, flores, roca...) se convierte en un campo
// suave (máscara difuminada + ruido propio). En cada punto gana el tipo con más peso: los bordes
// salen curvos y naturales, sin esquinas a 90 grados. El suelo continúa EXM casillas fuera del mapa.
const EXM = 7, EXR = 4;
function exCat(t) {
  if (t === 'W' || t === 'P' || t === 'S' || t === 'C' || t === 'G' || t === 'L') return t;
  if (t === 'f') return 'F';
  if (t === '.' || t === ',' || t === 'T' || t === 'r' || t === 'R') return 'g';
  return 'O'; // casillas especiales (corrientes de aire, barrera...): bordes nítidos
}
function exBlur(f, w, h, r) {
  const t = new Float32Array(f.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += f[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[o + x] = s / n; s += f[o + Math.min(w - 1, x + r + 1)] - f[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { f[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
}
function exChamfer(src, w, h) { // distancia (en celdas) a la celda fuente más cercana
  const d = new Float32Array(w * h), D = 1.4142;
  for (let i = 0; i < d.length; i++) d[i] = src[i] ? 0 : 1e6;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (x > 0) v = Math.min(v, d[i - 1] + 1); if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + D); if (x < w - 1) v = Math.min(v, d[i - w + 1] + D); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + D); if (x > 0) v = Math.min(v, d[i + w - 1] + D); } d[i] = v; }
  return d;
}
function exSetup(m) {
  const W = m.w, H = m.h, M = EXM, R = EXR, EW = W + 2 * M, EH = H + 2 * M, FW = EW * R, FH = EH * R;
  const raw = (x, y) => m.grid[y < 0 ? 0 : y >= H ? H - 1 : y][x < 0 ? 0 : x >= W ? W - 1 : x];
  const isWt = (x, y) => { const t = raw(x, y); if (t === 'W') return true; if (t !== 'B') return false; return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => raw(x + dx, y + dy) === 'W'); };
  // tipo de cada casilla del área ampliada
  const ET = new Array(EW * EH), ETree = new Float32Array(FW * FH);
  for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) { const tx = x - M, ty = y - M; ET[y * EW + x] = isWt(tx, ty) ? 'W' : raw(tx, ty) === 'B' ? 'P' : exCat(raw(tx, ty)); }
  const tk = (tx, ty) => ET[(Math.min(EH - 1, Math.max(0, ty + M))) * EW + Math.min(EW - 1, Math.max(0, tx + M))];
  // compatibilidad: datos por casilla dentro del mapa
  const kind = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = m.grid[y][x]; kind[y * W + x] = isWt(x, y) ? 'W' : t === 'B' ? 'P' : t; }
  const bfs = isSrc => { const d = new Float32Array(W * H).fill(99), q = []; for (let i = 0; i < W * H; i++) if (isSrc(kind[i])) { d[i] = 0; q.push(i); } for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } } } return d; };
  const dWater = bfs(k => k === 'W'), dLand = bfs(k => k !== 'W');
  const bil = (arr, fx, fy) => { fx = Math.max(0, Math.min(W - 1.001, fx)); fy = Math.max(0, Math.min(H - 1.001, fy)); const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, i = y0 * W + x0; return arr[i] * (1 - ax) * (1 - ay) + arr[i + 1] * ax * (1 - ay) + arr[i + W] * (1 - ax) * ay + arr[i + W + 1] * ax * ay; };
  // campos suaves por tipo + ruido propio
  const cats = [...new Set(ET)], F = {}, N = {};
  for (const c of cats) {
    const f = new Float32Array(FW * FH);
    for (let j = 0; j < FH; j++) { const row = ((j / R) | 0) * EW; for (let i = 0; i < FW; i++) if (ET[row + ((i / R) | 0)] === c) f[j * FW + i] = 1; }
    exBlur(f, FW, FH, 3); exBlur(f, FW, FH, 2);
    F[c] = f;
    const amp = c === 'O' ? 0 : c === 'W' ? .3 : c === 'P' ? .2 : .34, nz = riFbm(c.charCodeAt(0) * 31 + m.w, Math.max(2, EW / 2.6 | 0), Math.max(2, EH / 2.6 | 0), 3), n = new Float32Array(FW * FH);
    for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) n[j * FW + i] = (nz(i / FW, j / FH) - .5) * 2 * amp;
    N[c] = n;
  }
  // bosque (para oscurecer el suelo bajo los árboles y poner matorral en el linde)
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const tx = ((i / R) | 0) - M, ty = ((j / R) | 0) - M; if (raw(tx, ty) === 'T' || tx < 0 || ty < 0 || tx >= W || ty >= H) ETree[j * FW + i] = raw(tx, ty) === 'W' ? 0 : 1; }
  exBlur(ETree, FW, FH, 4); exBlur(ETree, FW, FH, 3);
  const fxy = (x, z) => [(x + M + .5) * R - .5, (z + M + .5) * R - .5];
  const bilF = (arr, x, z) => {
    let [fx, fy] = fxy(x, z); fx = fx < 0 ? 0 : fx > FW - 1.001 ? FW - 1.001 : fx; fy = fy < 0 ? 0 : fy > FH - 1.001 ? FH - 1.001 : fy;
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, i = y0 * FW + x0;
    return arr[i] * (1 - ax) * (1 - ay) + arr[i + 1] * ax * (1 - ay) + arr[i + FW] * (1 - ax) * ay + arr[i + FW + 1] * ax * ay;
  };
  const wA = riFbm(m.w * 13 + 5, Math.max(2, EW / 4.5 | 0), Math.max(2, EH / 4.5 | 0), 3), wB = riFbm(m.h * 17 + 9, Math.max(2, EW / 4.5 | 0), Math.max(2, EH / 4.5 | 0), 3), wC = riFbm(m.w + 77, Math.max(2, EW / 1.6 | 0), Math.max(2, EH / 1.6 | 0), 2);
  const warp = (x, z) => { const u = (x + M + .5) / EW, v = (z + M + .5) / EH; return [x + (wA(u, v) - .5) * 1.5 + (wC(u, v) - .5) * .5, z + (wB(u, v) - .5) * 1.5 + (wC(v, u) - .5) * .5]; };
  const score = (c, x0, z0) => { if (!F[c]) return -9; const [x, z] = c === 'O' ? [x0, z0] : warp(x0, z0); return bilF(F[c], x, z) + bilF(N[c], x, z) + (c === 'O' ? .6 * bilF(F[c], x, z) : 0); };
  const cls2 = (x, z) => {
    if (tk(Math.round(x), Math.round(z)) === 'O') return ['O', 1, 'O'];
    let b = null, bs = -9, s2 = null, ss = -9;
    for (const c of cats) { const s = score(c, x, z); if (s > bs) { s2 = b; ss = bs; b = c; bs = s; } else if (s > ss) { s2 = c; ss = s; } }
    return [b, bs - ss, s2];
  };
  const cls = (x, z) => cls2(x, z)[0];
  // profundidad del agua y distancia al agua, sobre la clasificación final
  const isWF = new Uint8Array(FW * FH), isLF = new Uint8Array(FW * FH);
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { const x = (i + .5) / R - M - .5, z = (j + .5) / R - M - .5, w = cls(x, z) === 'W'; isWF[j * FW + i] = w ? 1 : 0; isLF[j * FW + i] = w ? 0 : 1; }
  const dL = exChamfer(isLF, FW, FH), dW = exChamfer(isWF, FW, FH);
  for (let i = 0; i < dL.length; i++) { dL[i] = dL[i] / R; dW[i] = dW[i] / R; }
  const depth = (x, z) => Math.max(0, bilF(dL, x, z) - .5 / R);
  const wet = (x, z) => bilF(dW, x, z);
  return { W, H, M, R, EW, EH, kind, dWater, dLand, bil, cls, cls2, score, depth, wet, tk, raw, cats, field: (c, x, z) => { if (!F[c]) return 0; const [wx, wz] = warp(x, z); return bilF(F[c], wx, wz); }, forest: (x, z) => bilF(ETree, x, z) };
}
const EX_GRASSY = new Set(['g', 'G', 'F']);

// ---------------------------------------------------------------- suelo
function exVor(x, y, cs, seed) {
  const cx = Math.floor(x / cs), cy = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9, id = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const ix = cx + dx, iy = cy + dy, px = (ix + .15 + exH(ix * 1.7 + seed, iy) * .7) * cs, py = (iy + .15 + exH(ix + seed, iy * 1.3) * .7) * cs, d = (px - x) * (px - x) + (py - y) * (py - y);
    if (d < d1) { d2 = d1; d1 = d; id = ix * 7919 + iy * 31; } else if (d < d2) d2 = d;
  }
  return [Math.sqrt(d1), Math.sqrt(d2), id];
}
function exGroundTex(m) {
  if (EX.ground[m.id]) return EX.ground[m.id];
  const X = exSetup(m), PX = EXPX, M = X.M, CW = X.EW * PX, CH = X.EH * PX, B = BIOMES[m.biome] || BIOMES.grass;
  const style = { grass: 'grass', forest: 'grass', stone: 'rock', ash: 'ash' }[m.biome] || 'grass';
  const pathStyle = m.biome === 'stone' ? 'flag' : m.biome === 'ash' ? 'gravel' : m.id === 'veloria' ? 'cobble' : 'dirt';
  const orig = paintGround(m), od = orig.getContext('2d').getImageData(0, 0, orig.width, orig.height).data, ow = orig.width, oh = orig.height;
  const C = k => riRGB(B[k] || B['.']);
  const cGrass = C('.'), cGrass2 = C(','), cTall = C('G'), cPath = C('P'), cEdge = riRGB(B.pathEdge), cSand = C('S'), cCliff = C('C');
  const cDry = riRGB(m.biome === 'forest' ? '#8aa040' : '#b8c066'), cShallow = riRGB('#c8b48a'), cDeep = riRGB(m.biome === 'stone' ? '#4a4c4a' : '#4a5038'), cForest = riRGB(m.biome === 'forest' ? '#3f7a34' : '#4f8a3a');
  const nBig = riFbm(m.id.length * 7 + 3, Math.max(2, X.EW / 3 | 0), Math.max(2, X.EH / 3 | 0), 4), nMid = riFbm(41, X.EW, X.EH, 3), nFine = riFbm(43, X.EW * 3, X.EH * 3, 2);
  const colorFor = (k, px, py, tx, ty, u, v, big, mid, o) => {
    let col, bump = 128, rough = 230;
    const paint = m.paints[Math.round(tx) + ',' + Math.round(ty)];
    if (k === 'W') {
      const d = X.depth(tx, ty), kk = exSmooth(.03, 2.2, d + (mid - .5) * .4), [d1, d2] = exVor(px, py, 9, 21);
      col = exMix(cShallow, cDeep, kk).map(c => c * (d2 - d1 < 1.5 ? .82 : 1) * (.92 + .16 * nFine(u, v)));
      bump = 90 + 120 * nFine(u, v); rough = 120;
    } else if (k === 'P') {
      if (pathStyle === 'cobble' || pathStyle === 'flag') {
        const cs = pathStyle === 'cobble' ? 10 : 17, [d1, d2, id] = exVor(px, py, cs, 5), e = d2 - d1, hs = exH(id, 3);
        if (e < (pathStyle === 'cobble' ? 1.8 : 1.4)) { col = exMix(cEdge, [90, 80, 60], .35).map(c => c * (.85 + .2 * mid)); bump = 40; rough = 250; }
        else { const base = pathStyle === 'cobble' ? exMix(cPath, [168, 160, 150], .45) : exMix(cPath, [150, 150, 150], .3); const dome = 1 - Math.min(1, d1 / cs) * .3; col = base.map(c => c * (.8 + hs * .3) * dome * (.94 + .1 * nFine(u, v))); bump = 140 + (1 - d1 / cs) * 110; rough = 170 + hs * 50; }
      } else if (pathStyle === 'gravel') {
        const h = exH(px, py); col = cPath.map(c => c * (.75 + .3 * mid + (h > .8 ? .2 : h < .2 ? -.15 : 0))); bump = h * 255; rough = 240;
        if (h > .997) col = [255, 120, 40];
      } else {
        const [d1, , id] = exVor(px, py, 7, 9), peb = d1 < 1.6 && exH(id, 1) > .9;
        col = cPath.map(c => c * (.82 + .22 * mid + .08 * (nFine(u, v) - .5)));
        if (peb) { col = exMix(col, [176, 168, 156].map(c => c * (.85 + exH(id, 2) * .3)), 1 - d1 / 1.6 * .5); bump = 200 + 50 * (1 - d1 / 1.6); }
        if (m.biome === 'forest') { const [l1, , lid] = exVor(px, py, 9, 31); if (l1 < 1.7 && exH(lid, 5) > .8) col = exMix(col, [120 + exH(lid, 1) * 60, 70 + exH(lid, 2) * 30, 28], .7); }
        rough = 245;
      }
    } else if (k === 'S') {
      const wt = X.wet(tx, ty), w2 = 1 - exSmooth(.05, .75, wt + (mid - .5) * .25), rip = .97 + .035 * Math.sin(px * .22 + mid * 22);
      col = cSand.map(c => c * rip * (.95 + .08 * exH(px, py)) * (1 - w2 * .32)); bump = 120 + 60 * Math.sin(px * .22 + mid * 22); rough = 230 - w2 * 170;
      if (exH(px * 7, py) > .996) col = [240, 236, 226];
    } else if (k === 'C') {
      const [d1, d2] = exVor(px, py, 26, 7); col = cCliff.map(c => c * (.7 + .45 * nFine(u, v)) * (d2 - d1 < 1.4 ? .6 : 1)); bump = 255 * nFine(u, v); rough = 220;
    } else if (EX_GRASSY.has(k) && style !== 'grass') {
      const base = paint ? riRGB(paint) : C(k === 'G' ? 'G' : '.');
      if (style === 'rock') { const [d1, d2] = exVor(px, py, 30, 3); col = base.map(c => c * (.82 + .3 * nFine(u, v) + .1 * big) * (d2 - d1 < 1.2 ? .72 : 1)); bump = 80 + 170 * nFine(u, v); rough = 215; }
      else { const h = exH(px, py); col = base.map(c => c * (.8 + .3 * big + .1 * (h - .5))); const [d1, d2] = exVor(px, py, 40, 11); if (d2 - d1 < 1.3) col = exMix(col, [200, 70, 20], .35); if (h > .996) col = [255, 140, 50]; bump = 100 + 120 * h; rough = 235; }
      const g2 = X.field('G', tx, ty); if (g2 > .02) col = exMix(col, cTall, Math.min(.75, g2 * 1.1));
    } else if (EX_GRASSY.has(k)) {
      const base = paint ? riRGB(paint) : cGrass;
      const h = exH(px, Math.floor(py / 3) + (px % 7) * 13);
      const dry = exSmooth(.6, .82, big) * .4;
      col = exMix(exMix(base, cGrass2, exSmooth(.35, .65, mid)), cDry, dry).map(c => c * (.86 + .26 * mid) * (.9 + .17 * h));
      const fo = X.forest(tx, ty); if (fo > .02) col = exMix(col, cForest, fo * .55).map(c => c * (1 - fo * .2));
      const g2 = X.field('G', tx, ty); if (g2 > .02) col = exMix(col, cTall, Math.min(.8, g2 * 1.2)).map(c => c * (1 - g2 * .12));
      const sp = exH(px * 3, py * 5); if (sp > .988) col = col.map(c => c * .72); else if (sp < .012) col = col.map(c => Math.min(255, c * 1.22));
      bump = 110 + 120 * h; rough = 240;
    } else { // lava, corrientes de aire...: textura original
      const ix = Math.max(0, Math.min(ow - 1, ((tx + .5) * 16) | 0)), iy = Math.max(0, Math.min(oh - 1, ((ty + .5) * 16) | 0)), i = (iy * ow + ix) * 4;
      col = [od[i], od[i + 1], od[i + 2]]; bump = 128; rough = 200;
    }
    o[0] = col[0]; o[1] = col[1]; o[2] = col[2]; o[3] = bump; o[4] = rough;
  };
  const A = [0, 0, 0, 0, 0], Bc = [0, 0, 0, 0, 0];
  const cv = riPix(CW, CH, (px, py, o) => {
    const tx = px / PX - M - .5, ty = py / PX - M - .5, u = px / CW, v = py / CH, [k, gap, k2] = X.cls2(tx, ty);
    const big = nBig(u, v), mid = nMid(u, v);
    colorFor(k, px, py, tx, ty, u, v, big, mid, A);
    // transición suave entre tipos (sin cortes): mezcla con el segundo tipo junto al borde
    const blendW = k === 'W' || k2 === 'W' ? .05 : k === 'P' || k2 === 'P' ? .07 : .14;
    if (k2 && gap < blendW && k2 !== 'O' && k !== 'O') {
      colorFor(k2, px, py, tx, ty, u, v, big, mid, Bc);
      const t = .5 + .5 * gap / blendW, j = (exH(px, py) - .5) * .25, tt = Math.max(0, Math.min(1, t + j));
      for (let i = 0; i < 5; i++) A[i] = Bc[i] + (A[i] - Bc[i]) * tt;
      if ((k === 'P' || k2 === 'P') && pathStyle !== 'cobble' && pathStyle !== 'flag') A[3] = Math.max(A[3], 150);
    }
    o[0] = riCl(A[0]); o[1] = riCl(A[1]); o[2] = riCl(A[2]); o[3] = riCl(A[3]); o[4] = riCl(A[4]);
  });
  // flores pintadas (siguiendo el campo de flores) y sombras de contacto
  const g = cv.c.getContext('2d'), r = mulberry(m.w * 77), P2 = t => (t + M + .5) * PX;
  for (let y = -M; y < m.h + M; y++) for (let x = -M; x < m.w + M; x++) for (let i = 0; i < 9; i++) {
    const fx = x + r() - .5, fz = y + r() - .5, ff = X.field('F', fx, fz);
    if (ff < .3 || r() > ff || X.cls(fx, fz) === 'P' || X.cls(fx, fz) === 'W') continue;
    const sx = P2(fx), sy = P2(fz), c = ['#ff5d7a', '#ffffff', '#ffd23a', '#b58cff', '#ff8a3a'][(i + x + 9) % 5];
    g.fillStyle = 'rgba(40,70,30,.5)'; g.fillRect(sx - 1, sy + 1, 3, 3);
    g.fillStyle = c; for (let p = 0; p < 5; p++) { const a = p / 5 * PI * 2; g.beginPath(); g.arc(sx + Math.cos(a) * 1.6, sy + Math.sin(a) * 1.6, 1.3, 0, PI * 2); g.fill(); }
    g.fillStyle = '#e8a000'; g.fillRect(sx - .5, sy - .5, 1.5, 1.5);
  }
  g.save(); g.globalCompositeOperation = 'multiply';
  g.filter = 'blur(7px)'; g.fillStyle = 'rgba(70,70,70,1)';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.grid[y][x] === 'T') { g.beginPath(); g.arc(P2(x) + 3, P2(y) + 3, PX * .46, 0, PI * 2); g.fill(); }
  g.filter = 'blur(10px)'; g.fillStyle = 'rgba(95,95,95,1)';
  for (const b of m.buildings) { g.beginPath(); g.ellipse(P2(b.x + (b.w - 1) / 2) + 4, P2(b.y + (b.h - 1) / 2) + 6, b.w * PX * .55, b.h * PX * .55, 0, 0, PI * 2); g.fill(); }
  g.restore();
  const res = { map: riCT(cv.c), bump: riCT(cv.b), rough: riCT(cv.r), X };
  for (const t of [res.map, res.bump, res.rough]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); }
  return EX.ground[m.id] = res;
}

// ---------------------------------------------------------------- agua
function exWaterNormal() {
  if (EX.normal) return EX.normal;
  const S = 256, f = riFbm(301, 6, 6, 4), h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = f(x / S, y / S) + .35 * Math.sin((x / S) * PI * 2 * 3 + f(y / S, x / S) * 4);
  const c = mkCanvas(S, S), g = c.getContext('2d'), id = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + (x + 1) % S] - h[y * S + (x - 1 + S) % S], dy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
    const nx = -dx * 6, ny = -dy * 6, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * S + x) * 4;
    id.data[i] = (nx / l * .5 + .5) * 255; id.data[i + 1] = (ny / l * .5 + .5) * 255; id.data[i + 2] = (nz / l * .5 + .5) * 255; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t._keep = true;
  return EX.normal = t;
}
function exWaterMat() {
  if (EX.water) return EX.water;
  EX.water = new THREE.MeshStandardMaterial({ color: 0x1f5a8e, transparent: true, opacity: .8, roughness: .06, metalness: .25, normalMap: exWaterNormal(), normalScale: new THREE.Vector2(.55, .55), envMap: exEnv(), envMapIntensity: 1.05, depthWrite: false });
  return EX.water;
}
function exAnimWater() {
  const n = exWaterNormal();
  WD.dyn.push(t => { n.offset.set(t * .018, t * .011); });
}
// Superficie del agua: celdas de 1/8 de casilla según la clasificación orgánica (UV en coordenadas del mundo)
function exWaterMesh(m, X, skipFromZ) {
  const sub = 8, pos = [], uv = [], idx = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let any = false; for (let dy = -1; dy <= 1 && !any; dy++) for (let dx = -1; dx <= 1; dx++) { const k = X.kind[Math.min(m.h - 1, Math.max(0, y + dy)) * m.w + Math.min(m.w - 1, Math.max(0, x + dx))]; if (k === 'W') { any = true; break; } }
    if (!any) continue;
    for (let j = 0; j < sub; j++) for (let i = 0; i < sub; i++) {
      const x0 = x - .5 + i / sub, z0 = y - .5 + j / sub, cx = x0 + .5 / sub, cz = z0 + .5 / sub;
      if (skipFromZ !== undefined && cz > skipFromZ) continue;
      if (X.cls(cx, cz) !== 'W') continue;
      const b = pos.length / 3, s = 1 / sub;
      pos.push(x0, 0, z0, x0 + s, 0, z0, x0, 0, z0 + s, x0 + s, 0, z0 + s);
      uv.push(x0 / 4, -z0 / 4, (x0 + s) / 4, -z0 / 4, x0 / 4, -(z0 + s) / 4, (x0 + s) / 4, -(z0 + s) / 4);
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, exWaterMat()); mesh.position.y = .03; mesh.receiveShadow = true; mesh.renderOrder = 2; WD.scene.add(mesh);
  return mesh;
}
function exSparkles(m, X) {
  if (!OPT.particles) return;
  const pts = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (X.kind[y * m.w + x] === 'W' && Math.random() < .5) pts.push(x + Math.random() - .5, .05, y + Math.random() - .5);
  if (!pts.length) return;
  const sets = [0, 1].map(k => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.filter((_, i) => ((i / 3) | 0) % 2 === k), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size: .07, map: riHaloTex(), color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); WD.scene.add(p); return p; });
  WD.dyn.push(t => sets.forEach((p, k) => { p.material.opacity = Math.max(0, Math.sin(t * 2.2 + k * PI)) * .9; }));
}

// ---------------------------------------------------------------- suelo y agua de un mapa (lo llama buildWorld)
function exGround(m) {
  const T = exGroundTex(m), S = WD.scene, X = T.X;
  const mat = exStd({ map: T.map, bumpMap: T.bump, bumpScale: .018, roughnessMap: T.rough, roughness: 1, envMapIntensity: .25 });
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(X.EW, X.EH), mat); gm.rotation.x = -PI / 2; gm.position.set(m.w / 2 - .5, 0, m.h / 2 - .5); gm.receiveShadow = true; S.add(gm);
  // suelo lejano (más allá del margen)
  const ot = exOuterTex(m), o = new THREE.Mesh(new THREE.PlaneGeometry(m.w + 90, m.h + 90), exStd({ map: ot.map, bumpMap: ot.bump, bumpScale: .015, roughness: .95, envMapIntensity: .2 }));
  o.rotation.x = -PI / 2; o.position.set(m.w / 2 - .5, -.03, m.h / 2 - .5); o.receiveShadow = true; S.add(o);
  if (typeof agBuild === 'function') agBuild(m, T); // agua3d.js
  else { exWaterMesh(m, X); exAnimWater(); }
  exDetail(m, X);
}
function exOuterTex(m) {
  const key = 'out' + m.biome; if (RI.tex[key]) return RI.tex[key];
  const B = BIOMES[m.biome] || BIOMES.grass, base = riRGB(m.biome === 'ash' || m.biome === 'stone' ? B['.'] : B.T), S = 256, n = riFbm(77, 4, 4, 4);
  const cv = riPix(S, S, (x, y, o) => { const h = exH(x, Math.floor(y / 3) + (x % 7) * 13), v = (.82 + .3 * n(x / S, y / S)) * (.9 + .15 * h); o[0] = riCl(base[0] * v); o[1] = riCl(base[1] * v); o[2] = riCl(base[2] * v); o[3] = riCl(h * 255); o[4] = 240; });
  const r = riSet(key, cv, 4); r.map.repeat.set((m.w + 90) / 4, (m.h + 90) / 4); r.bump.repeat.copy(r.map.repeat);
  return r;
}

// ---------------------------------------------------------------- detalle 3D: matas, hierba alta, flores, guijarros, helechos y matorral
function exSwayStd(o, amp, minY = 0) {
  const mm = exStd(o);
  mm.onBeforeCompile = sh => {
    sh.uniforms.uTime = TIMEU;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 ip = vec2(0.0);
      #endif
      float gust = .6 + .4 * sin(uTime * .35 + ip.x * .08 - ip.y * .05);
      float sw = (sin(uTime * 1.6 + ip.x * .7 + ip.y * .45) + .4 * sin(uTime * 3.1 + ip.x * 1.3)) * gust * ${amp.toFixed(3)} * max(0.0, position.y - ${minY.toFixed(2)});
      transformed.x += sw; transformed.z += sw * .5;`);
  };
  mm.customProgramCacheKey = () => 'exsway' + amp + '_' + minY;
  return mm;
}
function exTuftGeo() {
  if (EX.tuft) return EX.tuft;
  const pos = [], col = [], r = mulberry(5);
  for (let i = 0; i < 9; i++) {
    const a = r() * PI * 2, lean = .05 + r() * .09, h = .1 + r() * .12, w = .014 + r() * .01, bx = Math.cos(a) * .035, bz = Math.sin(a) * .035, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + Math.cos(a) * lean, h, bz + Math.sin(a) * lean);
    col.push(.35, .45, .25, .35, .45, .25, 1.05, 1.1, .8);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return EX.tuft = g;
}
// hierba alta: briznas largas, curvadas, de dos segmentos
function exTallGeo() {
  if (EX.tall) return EX.tall;
  const pos = [], col = [], r = mulberry(17);
  for (let i = 0; i < 14; i++) {
    const a = r() * PI * 2, h = .22 + r() * .22, lean = .06 + r() * .12, w = .016 + r() * .01, bx = Math.cos(a) * .05 * r(), bz = Math.sin(a) * .05 * r(), px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    const mx = bx + Math.cos(a) * lean * .35, mz = bz + Math.sin(a) * lean * .35, my = h * .55, tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, mx + px * .6, my, mz + pz * .6, bx - px, 0, bz - pz, mx + px * .6, my, mz + pz * .6, mx - px * .6, my, mz - pz * .6, mx - px * .6, my, mz - pz * .6, mx + px * .6, my, mz + pz * .6, tx, h, tz);
    const dk = [.3, .4, .22], md = [.7, .8, .5], tp = [1.1, 1.1, .75];
    col.push(...dk, ...dk, ...md, ...dk, ...md, ...md, ...md, ...md, ...tp);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return EX.tall = g;
}
// helecho: frondas arqueadas
function exFernGeo() {
  if (EX.fern) return EX.fern;
  const pos = [], col = [];
  for (let f = 0; f < 7; f++) {
    const a = f / 7 * PI * 2, L = .32 + (f % 3) * .05, seg = 6;
    for (let s = 0; s < seg; s++) {
      const t0 = s / seg, t1 = (s + 1) / seg, w0 = .05 * Math.sin(t0 * PI) + .006, w1 = .05 * Math.sin(t1 * PI) + .006;
      const P = t => [Math.cos(a) * L * t, Math.sin(t * PI * .8) * .16 + .01, Math.sin(a) * L * t], A0 = P(t0), A1 = P(t1), nx = -Math.sin(a), nz = Math.cos(a);
      pos.push(A0[0] - nx * w0, A0[1], A0[2] - nz * w0, A0[0] + nx * w0, A0[1], A0[2] + nz * w0, A1[0] + nx * w1, A1[1], A1[2] + nz * w1, A0[0] - nx * w0, A0[1], A0[2] - nz * w0, A1[0] + nx * w1, A1[1], A1[2] + nz * w1, A1[0] - nx * w1, A1[1], A1[2] - nz * w1);
      const k0 = .55 + t0 * .5, k1 = .55 + t1 * .5; col.push(k0, k0, k0, k0, k0, k0, k1, k1, k1, k0, k0, k0, k1, k1, k1, k1, k1, k1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return EX.fern = g;
}
function exDetail(m, X) {
  const r = mulberry(m.w * 5 + m.h), M = X.M, tufts = [], tall = [], flowers = [], pebbles = [], ferns = [], shrubs = [], stones = [];
  const inMap = (x, y) => x >= -.5 && y >= -.5 && x < m.w - .5 && y < m.h - .5;
  const blocked = (x, y) => { const tx = Math.round(x), ty = Math.round(y); return m.buildings.some(b => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) || m.objs.some(o => tx >= o.x && tx < o.x + (o.w || 1) && ty >= o.y && ty < o.y + (o.h || 1)); };
  const B = BIOMES[m.biome] || BIOMES.grass, gcol = new THREE.Color(m.biome === 'ash' ? '#6a5a4a' : m.biome === 'stone' ? '#7a9a7a' : B['.']), tcol = new THREE.Color(m.biome === 'ash' ? '#6a4a3a' : m.biome === 'stone' ? '#5a8a6a' : B.G);
  const clump = riFbm(m.w * 3 + 7, Math.max(2, X.EW / 2 | 0), Math.max(2, X.EH / 2 | 0), 3), lush = m.biome === 'grass' || m.biome === 'forest';
  for (let y = -M; y < m.h + M; y++) for (let x = -M; x < m.w + M; x++) {
    const u = (x + M) / X.EW, v = (y + M) / X.EH, cl = clump(u, v);
    const samples = m.biome === 'ash' ? 2 : 6;
    for (let i = 0; i < samples; i++) {
      const px = x + r() - .5, pz = y + r() - .5;
      if (inMap(px, pz) && blocked(px, pz)) continue;
      const c = X.cls(px, pz);
      if (c === 'W' || c === 'O' || c === 'C' || c === 'L') continue;
      const fG = X.field('G', px, pz), fo = X.forest(px, pz);
      // hierba alta: densidad según el campo, se aclara poco a poco en el borde
      if (fG > .12 && c !== 'P' && c !== 'S' && r() < exSmooth(.12, .7, fG) * 1.3) {
        const k = exSmooth(.12, .8, fG);
        tall.push([px, pz, r() * 6, (.55 + .75 * k) * (.8 + r() * .45), .78 + r() * .3]);
        if (r() < .5) tall.push([px + (r() - .5) * .3, pz + (r() - .5) * .3, r() * 6, (.45 + .6 * k) * (.8 + r() * .4), .8 + r() * .25]);
        continue;
      }
      if (c === 'P') {
        // guijarros solo en el borde del camino
        if (r() < .35) { let edge = false; for (const [ox, oz] of [[.18, 0], [-.18, 0], [0, .18], [0, -.18]]) if (X.cls(px + ox, pz + oz) !== 'P') { edge = true; break; } if (edge) pebbles.push([px, pz, .02 + r() * .035, r() * 6]); }
        continue;
      }
      if (c === 'S') { if (r() < .04) stones.push([px, pz, .03 + r() * .05, r() * 6]); continue; }
      if (m.biome === 'ash') { if (r() < .25) tufts.push([px, pz, r() * 6, .6 + r() * .5, .7 + r() * .3]); continue; }
      // césped corto en matas (densidad variable, nunca en cuadrícula)
      const dens = m.biome === 'stone' ? .18 : .32 + .55 * exSmooth(.3, .75, cl);
      if (r() < dens) tufts.push([px, pz, r() * 6, .7 + r() * .8, .82 + r() * .35]);
      const fF = X.field('F', px, pz);
      if (fF > .25 && r() < fF * .9) flowers.push([px, pz, ['#ff5d7a', '#ffffff', '#ffd23a', '#b58cff', '#ff8a3a'][(r() * 5) | 0], .08 + r() * .12]);
      else if (lush && r() < .012) flowers.push([px, pz, ['#ffffff', '#ffd23a', '#b58cff'][(r() * 3) | 0], .06 + r() * .06]);
      // helechos y matorral en el linde del bosque y bajo los árboles
      if (lush && fo > .25 && r() < (fo - .2) * .35) ferns.push([px, pz, r() * 6, .7 + r() * .6, .75 + r() * .3]);
      if (fo > .4 && r() < .03 && (!inMap(px, pz) || X.raw(Math.round(px), Math.round(pz)) === 'T')) shrubs.push([px, pz, r() * 6, .55 + r() * .5]);
      if (r() < .006) stones.push([px, pz, .04 + r() * .06, r() * 6]);
    }
  }
  const d = new THREE.Object3D(), c = new THREE.Color();
  const inst = (geo, mat, list, setup, cast = false) => {
    if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { setup(it, i); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c); });
    im.receiveShadow = true; im.castShadow = cast; WD.scene.add(im); return im;
  };
  inst(exTuftGeo(), exSwayStd({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, envMapIntensity: .2 }, .25), tufts, ([x, z, ry, s, v]) => { d.position.set(x, 0, z); d.rotation.set(0, ry, 0); d.scale.setScalar(s); c.copy(gcol).multiplyScalar(v * 1.15); });
  inst(exTallGeo(), exSwayStd({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .2 }, .2), tall, ([x, z, ry, s, v], i) => { d.position.set(x, 0, z); d.rotation.set((exH(i, 1) - .5) * .2, ry, (exH(i, 2) - .5) * .2); d.scale.set(s, s * (.85 + exH(i, 3) * .4), s); c.copy(tcol).multiplyScalar(v * 1.1).offsetHSL((exH(i, 4) - .5) * .03, 0, 0); }, true);
  inst(exFernGeo(), exSwayStd({ vertexColors: true, roughness: .7, side: THREE.DoubleSide, envMapIntensity: .2 }, .12), ferns, ([x, z, ry, s, v]) => { d.position.set(x, 0, z); d.rotation.set(0, ry, 0); d.scale.setScalar(s); c.set(m.biome === 'forest' ? '#2f6a2a' : '#3f7a30').multiplyScalar(v); });
  if (flowers.length) {
    const head = new THREE.SphereGeometry(1, 8, 5); head.scale(1, .45, 1);
    inst(head, exStd({ roughness: .6 }), flowers, ([x, z, col, h]) => { d.position.set(x, h, z); d.rotation.set(0, 0, 0); d.scale.setScalar(.03); c.set(col); });
    inst(new THREE.CylinderGeometry(.004, .004, 1, 4).translate(0, .5, 0), exStd({ color: 0x3f7a3a, roughness: .7 }), flowers, ([x, z, , h]) => { d.position.set(x, 0, z); d.rotation.set(0, 0, 0); d.scale.set(1, h, 1); c.set(0xffffff); });
  }
  inst(new THREE.DodecahedronGeometry(1, 0), exStd({ roughness: .8 }), pebbles.concat(stones), ([x, z, s, ry], i) => { d.position.set(x, s * .3, z); d.rotation.set(ry, ry * 2, 0); d.scale.set(s, s * .6, s * 1.2); const g = .55 + exH(i, 3) * .3; c.setRGB(g, g * .97, g * .92); }, true);
  if (shrubs.length) {
    const leaf = m.biome === 'forest' ? '#2f6e34' : m.biome === 'stone' ? '#3e6a5a' : '#3f8a3c';
    const geo = (EX.shrub = EX.shrub || {})[leaf] || (EX.shrub[leaf] = (() => { const parts = [], rr = mulberry(9); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, dd = i ? .16 : 0; parts.push(exBlob(Math.cos(a) * dd, .18 + rr() * .1, Math.sin(a) * dd, i ? .16 : .22, i * 7 + 3, leaf, 0, .5)); } const g2 = exMerge(parts); g2._keep = true; return g2; })());
    inst(geo, exSwayStd({ vertexColors: true, roughness: .75, envMapIntensity: .3 }, .04, .1), shrubs, ([x, z, ry, s], i) => { d.position.set(x, 0, z); d.rotation.set(0, ry, 0); d.scale.set(s, s * (.8 + exH(i, 1) * .4), s); c.setRGB(.9 + exH(i, 2) * .2, .9 + exH(i, 2) * .2, .9); }, true);
  }
}

// ---------------------------------------------------------------- árboles
// Une geometrías no indexadas con color por vértice
function exMerge(parts) {
  let n = 0; parts.forEach(p => n += p.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere(); return g;
}
// geometría indexada -> deformada -> normales suaves -> no indexada con color
function exPart(geo, deform, colorFn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  if (deform) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); deform(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const g = geo.index ? geo.toNonIndexed() : geo, q = g.attributes.position, nn = g.attributes.normal, cols = new Float32Array(q.count * 3), c = new THREE.Color();
  for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); colorFn(v, c, nn.getY(i), i); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
const exBark = (c, v) => (p, out) => { const k = .75 + .35 * exH(Math.round(p.y * 40), Math.round(Math.atan2(p.z, p.x) * 6)); out.set(c).multiplyScalar(k * v); };
function exTrunk(h, r0, r1, bend, seed, col) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 8, 6); g.translate(0, h / 2, 0);
  return exPart(g, p => { const t = p.y / h; if (t < .12) { const f = 1 + (1 - t / .12) * .7; p.x *= f; p.z *= f; } p.x += Math.sin(t * 2.4 + seed) * bend * t; p.z += Math.cos(t * 1.9 + seed) * bend * .6 * t; }, exBark(col, 1));
}
function exBranch(from, to, r0, r1, col) {
  const d = to.clone().sub(from), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, 6, 1); g.translate(0, L / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); g.translate(from.x, from.y, from.z);
  return exPart(g, null, exBark(col, .95));
}
function exBlob(cx, cy, cz, r, seed, leaf, ao0, ao1) {
  const g = new THREE.SphereGeometry(r, 10, 8), c0 = new THREE.Color(leaf);
  return exPart(g, p => { const n = exH(Math.round(p.x * 9 + seed), Math.round(p.y * 9) + Math.round(p.z * 9) * 17); const k = 1 + (n - .5) * .32; p.multiplyScalar(k); p.y *= .85; p.x += cx; p.y += cy; p.z += cz; },
    (p, out, ny, i) => { const ao = exSmooth(ao0, ao1, p.y), spec = exH(i, seed); out.copy(c0).multiplyScalar((.45 + .7 * ao) * (.82 + .32 * spec)); if (ny > .4 && spec > .7) out.offsetHSL(.02, .05, .06); });
}
function exBroadleaf(seed, leaf) {
  const r = mulberry(seed), parts = [], bark = new THREE.Color('#5a4030');
  parts.push(exTrunk(1.15, .13, .07, .06, seed, bark));
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + r(); parts.push(exBranch(new THREE.Vector3(0, .7 + r() * .2, 0), new THREE.Vector3(Math.cos(a) * .38, 1.18 + r() * .15, Math.sin(a) * .38), .045, .025, bark)); }
  parts.push(exBlob(0, 1.38, 0, .5, seed, leaf, .85, 1.9));
  const n = 5 + (r() * 2 | 0);
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r() * .5, d = .32 + r() * .1; parts.push(exBlob(Math.cos(a) * d, 1.15 + r() * .35, Math.sin(a) * d, .3 + r() * .1, seed + i * 7, leaf, .85, 1.9)); }
  parts.push(exBlob((r() - .5) * .15, 1.74, (r() - .5) * .15, .33, seed + 99, leaf, .85, 1.9));
  return exMerge(parts);
}
function exPine(seed, leaf, snowy) {
  const r = mulberry(seed), parts = [], bark = new THREE.Color('#4a3428'), c0 = new THREE.Color(leaf), snow = new THREE.Color('#f2f6fc');
  parts.push(exTrunk(1.9, .1, .04, .03, seed, bark));
  const layers = 5;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1), rad = .64 - t * .42 + r() * .05, h = .55 - t * .12, y = .42 + t * 1.18;
    const g = new THREE.ConeGeometry(rad, h, 12, 3); g.translate(0, y + h / 2, 0);
    parts.push(exPart(g, p => { const ly = p.y - y; if (ly < h * .34) { const a = Math.atan2(p.z, p.x), j = exH(Math.round(a * 4) + seed, i); p.y -= (.04 + j * .08) * (1 - ly / (h * .34)); p.x *= 1 + j * .12; p.z *= 1 + j * .12; } },
      (p, out, ny, k) => { const rr = Math.hypot(p.x, p.z) / rad, ao = .5 + .55 * Math.min(1, rr + (p.y - y) / h); out.copy(c0).multiplyScalar(ao * (.85 + .3 * exH(k, seed))); if (snowy && ny > .35 && exH(k, i) > .25) out.copy(snow).multiplyScalar(.85 + .15 * ny); }));
  }
  const top = new THREE.ConeGeometry(.08, .28, 6); top.translate(0, 2.1, 0);
  parts.push(exPart(top, null, (p, out) => out.copy(snowy ? snow : c0)));
  return exMerge(parts);
}
function exDead(seed) {
  const r = mulberry(seed), parts = [], bark = new THREE.Color('#2e2624');
  parts.push(exTrunk(1.3, .13, .05, .12, seed, bark));
  for (let i = 0; i < 5; i++) {
    const a = r() * PI * 2, y0 = .55 + r() * .6, from = new THREE.Vector3(0, y0, 0), to = new THREE.Vector3(Math.cos(a) * (.35 + r() * .25), y0 + .25 + r() * .35, Math.sin(a) * (.35 + r() * .25));
    parts.push(exBranch(from, to, .04, .012, bark));
    const to2 = to.clone().add(new THREE.Vector3(Math.cos(a + 1) * .18, .16, Math.sin(a + 1) * .18)); parts.push(exBranch(to, to2, .012, .005, bark));
  }
  return exMerge(parts);
}
function exTrees(m) {
  const r = mulberry(m.w * 7 + m.h * 3), pos = [];
  const X = EX.ground[m.id] && EX.ground[m.id].X, ok = (x, z) => !X || EX_GRASSY.has(X.cls(x, z));
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.grid[y][x] === 'T') pos.push([x + (r() - .5) * .5, y + (r() - .5) * .5, 1]);
  for (let y = -9; y < m.h + 9; y++) for (let x = -11; x < m.w + 11; x++) if ((x < 0 || y < 0 || x >= m.w || y >= m.h) && r() < .8) { const px = x + (r() - .5) * .8, pz = y + (r() - .5) * .8; if (ok(px, pz) && ok(px + .3, pz) && ok(px, pz + .3)) pos.push([px, pz, 0]); }
  const B = m.biome, leafG = B === 'forest' ? '#3f8a3c' : '#4f9e42', leafG2 = B === 'forest' ? '#2f6e34' : '#5aa846', pineC = B === 'stone' ? '#3e6a5a' : B === 'forest' ? '#2e6236' : '#3a7a44';
  const kinds = B === 'ash' ? ['d0', 'd1'] : B === 'stone' ? ['s0', 's1'] : B === 'forest' ? ['p0', 'p1', 'p0', 'b1'] : ['b0', 'b1', 'b2', 'p0'];
  const geos = { b0: () => exBroadleaf(11, leafG), b1: () => exBroadleaf(23, leafG2), b2: () => exBroadleaf(37, leafG), p0: () => exPine(5, pineC, false), p1: () => exPine(9, pineC, false), s0: () => exPine(5, pineC, true), s1: () => exPine(9, pineC, true), d0: () => exDead(3), d1: () => exDead(8) };
  const lists = {};
  for (const [x, y] of pos) { const k = kinds[(r() * kinds.length) | 0]; (lists[k] = lists[k] || []).push({ x, z: y, ry: r() * PI * 2, s: .75 + r() * .5, v: .84 + r() * .28 }); }
  EX.treeGeo = EX.treeGeo || {};
  const d = new THREE.Object3D(), c = new THREE.Color();
  for (const k in lists) {
    const key = k + B, geo = EX.treeGeo[key] || (EX.treeGeo[key] = geos[k]());
    const mat = exSwayStd({ vertexColors: true, roughness: k[0] === 'd' ? .9 : .78, envMapIntensity: .3 }, k[0] === 'p' || k[0] === 's' ? .025 : .035, .7);
    const im = new THREE.InstancedMesh(geo, mat, lists[k].length);
    lists[k].forEach((it, i) => { d.position.set(it.x, 0, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.s, it.s * (.92 + exH(i, 5) * .2), it.s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.setRGB(it.v, it.v, it.v * (.95 + exH(i, 2) * .1))); });
    im.castShadow = true; im.receiveShadow = true; WD.scene.add(im);
    geo._keep = true;
  }
}

// ---------------------------------------------------------------- puentes y muelle
function exBridges(m) {
  const seen = new Set(), comps = [];
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (m.grid[y][x] !== 'B' || seen.has(x + ',' + y)) continue;
    const q = [[x, y]], c = []; seen.add(x + ',' + y);
    while (q.length) { const [a, b] = q.pop(); c.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (a + dx) + ',' + (b + dy); if (!seen.has(k) && (m.grid[b + dy] || [])[a + dx] === 'B') { seen.add(k); q.push([a + dx, b + dy]); } } }
    comps.push(c);
  }
  const land = (x, y) => { const t = (m.grid[y] || [])[x]; return t !== undefined && t !== 'W' && t !== 'B'; };
  const wood = riMat('EXdeck', () => { const T = riWoodGrain('#8a6440'); return exStd({ map: T.map, bumpMap: T.bump, bumpScale: .004, roughnessMap: T.rough, roughness: .9 }); });
  const dark = riMat('EXpile', () => { const T = riWoodGrain('#4a3624'); return exStd({ map: T.map, roughness: .95 }); });
  for (const c of comps) {
    const xs = c.map(p => p[0]), ys = c.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let landA = false, landB = false, vertical;
    const vA = xs.some((x, i) => ys[i] === y0 && land(x, y0 - 1)), vB = xs.some((x, i) => ys[i] === y1 && land(x, y1 + 1));
    const hA = ys.some((y, i) => xs[i] === x0 && land(x0 - 1, y)), hB = ys.some((y, i) => xs[i] === x1 && land(x1 + 1, y));
    vertical = (vA || vB) && !(hA && hB); landA = vertical ? vA : hA; landB = vertical ? vB : hB;
    const dock = landA !== landB;
    // ejes: "a" = a lo largo del recorrido, "c" = a lo ancho
    const a0 = (vertical ? y0 : x0) - .5 - (landA ? .15 : 0), a1 = (vertical ? y1 : x1) + .5 + (landB ? .15 : 0), c0 = (vertical ? x0 : y0) - .5 + .02, c1 = (vertical ? x1 : y1) + .5 - .02;
    const L = a1 - a0, Wc = c1 - c0, cm = (c0 + c1) / 2;
    const P = (a, cc, y) => vertical ? [cc, y, a] : [a, y, cc];
    const g = new THREE.Group(); WD.scene.add(g);
    // tablones
    const n = Math.floor(L / .2), im = new THREE.InstancedMesh(riRBox(1, 1, 1, .02), wood, n), d = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + .5) * L / n, [px, py, pz] = P(a, cm + (exH(i, 1) - .5) * .03, .075 + (exH(i, 2) - .5) * .01);
      d.position.set(px, py, pz); d.rotation.set(0, vertical ? (exH(i, 3) - .5) * .03 : PI / 2 + (exH(i, 3) - .5) * .03, (exH(i, 4) - .5) * .02);
      d.scale.set(Wc + (exH(i, 5) - .5) * .06, .045, L / n - .025); d.updateMatrix(); im.setMatrixAt(i, d.matrix); const v = .78 + exH(i, 6) * .34; im.setColorAt(i, col.setRGB(v, v * .97, v * .92));
    }
    im.castShadow = true; im.receiveShadow = true; g.add(im);
    // largueros y pilotes
    for (const cc of [c0 + .08, cm, c1 - .08]) { const [px, py, pz] = P((a0 + a1) / 2, cc, .02); const s = riPut(g, riRBox(vertical ? .1 : L, .08, vertical ? L : .1, .015), dark, px, py, pz); }
    const steps = Math.max(1, Math.round(L)), posts = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + .1 + (L - .2) * i / steps;
      for (const cc of [c0 + .02, c1 - .02]) {
        const tall = dock ? .52 : .62, [px, , pz] = P(a, cc, 0);
        riPut(g, riCyl(.055, .065, tall + .7, 9), dark, px, tall / 2 - .35, pz);
        riPut(g, riCyl(.06, .06, .02, 9), riMat('EXmetal', () => exStd({ color: 0x3a3a3e, metalness: .8, roughness: .4 })), px, tall - .01, pz, 0, false);
        posts.push([a, cc, tall]);
      }
    }
    // barandillas: de madera en los puentes, de cuerda en el muelle
    for (const cc of [c0 + .02, c1 - .02]) {
      const side = posts.filter(p => p[1] === cc);
      if (!dock) {
        for (const yy of [.6, .34]) { const [px, py, pz] = P((a0 + a1) / 2, cc, yy); riPut(g, riRBox(vertical ? .06 : L - .1, .05, vertical ? L - .1 : .06, .015), wood, px, py, pz); }
      } else {
        const rope = riMat('EXrope', () => exStd({ color: 0xc8a878, roughness: .95 }));
        for (let i = 0; i < side.length - 1; i++) {
          const [aA, , hA] = side[i], [aB] = side[i + 1];
          if (landA && i === 0 && a0 < (vertical ? y0 : x0) - .5) continue;
          const pA = new THREE.Vector3(...P(aA, cc, hA - .06)), pB = new THREE.Vector3(...P(aB, cc, hA - .06)), mid = pA.clone().add(pB).multiplyScalar(.5); mid.y -= .1;
          riPut(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pA, mid, pB]), 12, .014, 5), rope, 0, 0, 0, 0, false);
        }
      }
    }
    if (dock) {
      // extremo del muelle: noráis, farol, cuerda enrollada y barril
      const aEnd = landA ? a1 - .25 : a0 + .25, iron = riMat('EXiron', () => exStd({ color: 0x2a2a2e, metalness: .7, roughness: .45 }));
      for (const cc of [c0 + .3, c1 - .3]) { const [px, , pz] = P(aEnd, cc, 0); riPut(g, riLathe([[0, 0], [.07, 0], [.06, .05], [.045, .1], [.07, .14], [.07, .16], [0, .16]], 14), iron, px, .1, pz); }
      const [lx, , lz] = P(aEnd, c1 - .02, 0);
      riPut(g, riCyl(.03, .04, 1.25, 8), iron, lx, .72, lz);
      riPut(g, riRBox(.14, .18, .14, .01), riMat('EXlampg', () => exStd({ color: 0xfff0c8, emissive: 0xffc060, emissiveIntensity: .9, roughness: .2, transparent: true, opacity: .9 })), lx, 1.42, lz, 0, false);
      riPut(g, new THREE.ConeGeometry(.12, .1, 4), iron, lx, 1.56, lz).rotation.y = PI / 4;
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xffd080, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.set(.8, .8, 1); h.position.set(lx, 1.42, lz); g.add(h);
      const [rx, , rz] = P(aEnd - (landA ? .45 : -.45), cm - .25, 0);
      for (let k = 0; k < 4; k++) riPut(g, new THREE.TorusGeometry(.13 - k * .02, .018, 6, 20), riMat('EXrope', () => exStd({ color: 0xc8a878, roughness: .95 })), rx, .11 + k * .025, rz, 0, true).rotation.x = PI / 2;
      const [bx, , bz] = P(aEnd - (landA ? .55 : -.55), c0 + .28, 0);
      riPut(g, riLathe([[0, 0], [.13, 0], [.16, .1], [.17, .2], [.16, .3], [.13, .4], [0, .4]], 16), wood, bx, .1, bz);
      for (const yy of [.15, .35]) riPut(g, new THREE.TorusGeometry(.163, .008, 4, 20), iron, bx, yy, bz, 0, false).rotation.x = PI / 2;
    }
  }
}

// ---------------------------------------------------------------- objetos: carteles, fuente y arbustos
function exSignTex(text) {
  const line = (text || '').split('\n')[0].trim();
  return riCanvasTex('sign' + line, 512, 256, (g, w, h) => {
    const planks = 3;
    for (let i = 0; i < planks; i++) {
      const y0 = i * h / planks, gr = g.createLinearGradient(0, y0, 0, y0 + h / planks); gr.addColorStop(0, '#b88a56'); gr.addColorStop(.5, '#a87a48'); gr.addColorStop(1, '#8a6038');
      g.fillStyle = gr; g.fillRect(0, y0, w, h / planks);
      g.strokeStyle = 'rgba(70,40,20,.25)'; g.lineWidth = 1.5;
      for (let k = 0; k < 9; k++) { g.beginPath(); const yy = y0 + 6 + k * (h / planks - 10) / 9; g.moveTo(0, yy); for (let x = 0; x <= w; x += 16) g.lineTo(x, yy + Math.sin(x * .02 + k + i * 3) * 3); g.stroke(); }
      g.fillStyle = 'rgba(40,20,10,.55)'; g.fillRect(0, y0 + h / planks - 3, w, 3);
      for (const x of [22, w - 22]) { g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x, y0 + h / planks / 2, 5, 0, PI * 2); g.fill(); g.fillStyle = '#8a8a8a'; g.beginPath(); g.arc(x - 1.5, y0 + h / planks / 2 - 1.5, 2, 0, PI * 2); g.fill(); }
    }
    let fs = 64; g.font = `bold ${fs}px Georgia, serif`; while (g.measureText(line).width > w - 70 && fs > 24) { fs -= 2; g.font = `bold ${fs}px Georgia, serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,230,190,.45)'; g.fillText(line, w / 2 + 2, h / 2 + 3);
    g.fillStyle = '#3a2210'; g.fillText(line, w / 2, h / 2);
  });
}
function exSign(o, g) {
  const wood = riMat('EXsignw', () => { const T = riWoodGrain('#6a4a2c'); return exStd({ map: T.map, bumpMap: T.bump, bumpScale: .003, roughness: .85 }); });
  for (const s of [-1, 1]) { riPut(g, riRBox(.08, 1.02, .08, .015), wood, s * .38, .51, 0); riPut(g, new THREE.ConeGeometry(.06, .07, 4), wood, s * .38, 1.055, 0).rotation.y = PI / 4; }
  riPut(g, riRBox(.92, .48, .05, .012), wood, 0, .72, .02);
  riPut(g, new THREE.PlaneGeometry(.86, .43), exStd({ map: exSignTex(o.text), roughness: .8, envMapIntensity: .2 }), 0, .72, .046, 0, false);
  riPut(g, riRBox(1.0, .045, .14, .012), wood, 0, .985, .02);
  const tuft = exTuftGeo(), tm = exSwayStd({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, color: 0x6ab84a }, .25);
  for (const [x, z, s] of [[-.4, .06, 1.3], [-.33, -.05, 1], [.4, .05, 1.2], [.32, -.06, 1.1], [0, .1, .9]]) { const t = new THREE.Mesh(tuft, tm); t.position.set(x, 0, z); t.scale.setScalar(s); t.rotation.y = x * 9; g.add(t); }
  riPut(g, new THREE.DodecahedronGeometry(.06, 0), exStd({ color: 0x9a948a, roughness: .9 }), .2, .03, .1);
}
function exStreakTex() {
  return riCanvasTex('streak', 64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 26; i++) { const x = Math.random() * w, a = .15 + Math.random() * .45; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(Math.random(), `rgba(220,240,255,${a * .5})`); gr.addColorStop(1, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.fillRect(x, 0, 1 + Math.random() * 2.5, h); } });
}
function exFountain(o, g) {
  const s = o.small ? .45 : 1, stone = mGranite('#d4ccc0'), gold = riMat('EXgold', () => exStd({ color: 0xd8b060, metalness: .85, roughness: .25 }));
  const L = (pts, seg = 32) => { const gg = riLathe(pts.map(([x, y]) => [x * s, y * s]), seg); return gg; };
  // pilón octogonal
  const basin = riPut(g, L([[0, 0], [1.0, 0], [1.0, .05], [.97, .08], [.98, .34], [1.04, .37], [1.07, .42], [1.02, .46], [.9, .46], [.87, .42], [.85, .12], [0, .12]], 8), stone, 0, 0, 0); basin.rotation.y = PI / 8;
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; riPut(g, riRBox(.07 * s, .3 * s, .05 * s, .01), stone, Math.cos(a) * .985 * s, .2 * s, Math.sin(a) * .985 * s, -a + PI / 2); }
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(.025 * s, .025 * s, .006, 10), gold, 12), d = new THREE.Object3D();
  for (let i = 0; i < 12; i++) { const a = exH(i, 1) * PI * 2, r = (.35 + exH(i, 2) * .45) * s; d.position.set(Math.cos(a) * r, .125 * s, Math.sin(a) * r); d.rotation.set((exH(i, 3) - .5) * .4, 0, (exH(i, 4) - .5) * .4); d.updateMatrix(); coins.setMatrixAt(i, d.matrix); } g.add(coins);
  const WM = typeof agPoolMat === 'function' ? agPoolMat() : null; // agua3d.js
  const wD = WM || EX.waterD || (EX.waterD = Object.assign(exWaterMat().clone(), { side: THREE.DoubleSide }));
  const w1 = riPut(g, L([[0, 0], [.87, 0]], 8), wD, 0, .36 * s, 0, 0, false); w1.rotation.y = PI / 8; w1.receiveShadow = true;
  // pila central de dos tazas
  riPut(g, L([[0, 0], [.26, 0], [.26, .06], [.2, .1], [.15, .14], [.13, .5], [.17, .56], [.12, .62], [0, .62]], 24), stone, 0, .12 * s, 0);
  riPut(g, L([[0, 0], [.08, 0], [.3, .08], [.46, .16], [.49, .21], [.45, .22], [.3, .15], [0, .13]], 32), stone, 0, .72 * s, 0);
  const w2 = riPut(g, new THREE.CircleGeometry(.43 * s, 24), WM || exWaterMat(), 0, .925 * s, 0, 0, false); w2.rotation.x = -PI / 2;
  riPut(g, L([[0, 0], [.09, 0], [.065, .3], [.1, .34], [0, .34]], 16), stone, 0, .86 * s, 0);
  riPut(g, L([[0, 0], [.05, 0], [.17, .05], [.26, .1], [.28, .13], [.25, .14], [.16, .09], [0, .08]], 24), stone, 0, 1.18 * s, 0);
  const w3 = riPut(g, new THREE.CircleGeometry(.24 * s, 20), WM || exWaterMat(), 0, 1.3 * s, 0, 0, false); w3.rotation.x = -PI / 2;
  // cristal de aura en lo alto
  const cr = riPut(g, new THREE.OctahedronGeometry(.1 * s, 0), riMat('EXcrys', () => exStd({ color: 0xc8b8ff, emissive: 0x6a4ad8, roughness: .05, metalness: .2, envMapIntensity: 2 })), 0, 1.5 * s, 0, 0, false);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xb8a0ff, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(.6 * s, .6 * s, 1); halo.position.y = 1.5 * s; g.add(halo);
  // cortinas de agua que caen de las tazas
  const st = exStreakTex(); st.wrapS = st.wrapT = THREE.RepeatWrapping;
  const curtain = (rt, rb, yt, yb) => { const m = riPut(g, new THREE.CylinderGeometry(rt * s, rb * s, (yt - yb) * s, 32, 1, true), new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, color: 0xdff2ff }), 0, (yt + yb) / 2 * s, 0, 0, false); m.renderOrder = 4; return m; };
  curtain(.485, .55, .93, .36); curtain(.275, .31, 1.31, .93);
  // chorros de gotas y ondas en el pilón
  const N = 96, pp = new Float32Array(N * 3), gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const drops = new THREE.Points(gp, new THREE.PointsMaterial({ size: .045 * Math.max(.6, s), map: riHaloTex(), color: 0xe8f6ff, transparent: true, opacity: .95, depthWrite: false })); drops.frustumCulled = false; g.add(drops);
  const rings = []; for (let i = 0; i < 5; i++) { const r = riPut(g, new THREE.RingGeometry(.9, 1, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), 0, .37 * s, 0, 0, false); r.rotation.x = -PI / 2; rings.push(r); }
  WD.dyn.push(t => {
    for (let i = 0; i < N; i++) {
      const k = (t * .8 + i / N * 3) % 1, a = (i % 12) / 12 * PI * 2 + Math.floor(i / 12) * .2, rr = k * .42 * s, y = 1.48 * s + Math.sin(k * PI * .85) * .28 * s - k * k * .45 * s;
      pp[i * 3] = Math.cos(a) * rr; pp[i * 3 + 1] = y; pp[i * 3 + 2] = Math.sin(a) * rr;
    }
    gp.attributes.position.needsUpdate = true;
    st.offset.y = -t * 1.4;
    rings.forEach((r, i) => { const k = (t * .5 + i / rings.length) % 1, a = i * 2.4; r.position.set(Math.cos(a) * .55 * s, .37 * s, Math.sin(a) * .55 * s); r.scale.setScalar((.03 + k * .2) * s); r.material.opacity = (1 - k) * .55; });
    cr.rotation.y = t; cr.position.y = 1.5 * s + Math.sin(t * 2) * .04 * s; halo.material.opacity = .4 + Math.sin(t * 3) * .1;
  });
}
function exBush(o, g) {
  const leaf = (BIOMES[WD.map.biome] || BIOMES.grass).T;
  EX.bushGeo = EX.bushGeo || {};
  const geo = EX.bushGeo[leaf] || (EX.bushGeo[leaf] = (() => { const parts = [], r = mulberry(3); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + r(), dd = i ? .2 + r() * .06 : 0; parts.push(exBlob(Math.cos(a) * dd, .22 + r() * .14 + (i ? 0 : .12), Math.sin(a) * dd, i ? .18 + r() * .06 : .27, i * 13, leaf, 0, .6)); } const m2 = exMerge(parts); m2._keep = true; return m2; })());
  const b = new THREE.Mesh(geo, exSwayStd({ vertexColors: true, roughness: .75, envMapIntensity: .3 }, .05, .15)); b.castShadow = true; b.receiveShadow = true; b.rotation.y = o.x * 1.3; g.add(b);
  const ber = new THREE.Group(), bm = riMat('EXberry', () => exStd({ color: 0xb02a7a, roughness: .18, envMapIntensity: 1.2 }));
  for (let i = 0; i < 16; i++) { const a = i * 2.39996, y = .28 + exH(i, 1) * .3, rr = .36 - (y - .28) * .5; const s = riPut(ber, riSph(.034, 10), bm, Math.cos(a) * rr, y, Math.sin(a) * rr, 0, false); s.scale.setScalar(.8 + exH(i, 2) * .5); }
  g.add(ber); o.berries = ber; ber.visible = bushReady(o);
}
// Devuelve true si el objeto se ha construido aquí
function exObj(o, g) {
  if (!exOn(WD.map)) return false;
  if (o.type === 'sign') { exSign(o, g); return true; }
  if (o.type === 'fountain') { exFountain(o, g); return true; }
  if (o.type === 'bush') { exBush(o, g); return true; }
  return false;
}
