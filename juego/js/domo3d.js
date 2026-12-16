'use strict';
/* =========================================================
   EL DOMO — interior realista
   Usa los materiales PBR y las utilidades de interiores3d.js.
   Suelo de mármol pulido, muros de sillería con pilastras y estandartes,
   seis zonas con suelo propio (losas, chapa, musgo, basalto con lava,
   mosaico y mármol), arena central con inscripciones, barrera de aura,
   columnas con cristales, gradas, trono del Maestro y recepción.
   La colisión sigue siendo la de la cuadrícula del mapa (maps.js).
   ========================================================= */

const DOMO_WALL_H = 3.2;
const DOMO_FLOOR = { Tierra: 'earth', 'Eléctrico': 'steel', Planta: 'moss', Fuego: 'lava', Agua: 'mosaic', Aire: 'sky' };
const domoCol = t => (TYPES[t] && TYPES[t].c) || '#b08cff';

function domoIs(m) { return !!m && m.id === 'domo' && typeof riStd === 'function'; }

// ---------------------------------------------------------------- texturas
// Como riPix, pero con un cuarto lienzo para la emisión (lava, runas)
function dmTex(key, S, units, fn) {
  if (RI.tex[key]) return RI.tex[key];
  const cv = [0, 1, 2, 3].map(() => mkCanvas(S, S)), cx = cv.map(c => c.getContext('2d')), id = cx.map(c => c.createImageData(S, S));
  const o = new Float32Array(8), [C, B, R, E] = id.map(d => d.data);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    o.fill(0); fn(x, y, o); const i = (y * S + x) * 4;
    C[i] = o[0]; C[i + 1] = o[1]; C[i + 2] = o[2];
    B[i] = B[i + 1] = B[i + 2] = o[3]; R[i] = R[i + 1] = R[i + 2] = o[4];
    E[i] = o[5]; E[i + 1] = o[6]; E[i + 2] = o[7];
    C[i + 3] = B[i + 3] = R[i + 3] = E[i + 3] = 255;
  }
  cx.forEach((c, k) => c.putImageData(id[k], 0, 0));
  return RI.tex[key] = { map: riCT(cv[0], units), bump: riCT(cv[1], units), rough: riCT(cv[2], units), emis: riCT(cv[3], units) };
}
// Celdas de Voronoi repetibles: devuelve [distancia al borde, valor aleatorio de la celda]
function dmCells(S, N, seed) {
  const r = mulberry(seed), P = [], cs = S / N, out = [0, 0];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) P.push([(i + .2 + r() * .6) * cs, (j + .2 + r() * .6) * cs, r()]);
  return (x, y) => {
    const ci = Math.floor(x / cs), cj = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9, k = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = ci + di, b = cj + dj, ii = ((a % N) + N) % N, jj = ((b % N) + N) % N, p = P[jj * N + ii];
      const dx = p[0] + (a - ii) * cs - x, dy = p[1] + (b - jj) * cs - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; k = p[2]; } else if (d < d2) d2 = d;
    }
    out[0] = (Math.sqrt(d2) - Math.sqrt(d1)) * .5; out[1] = k; return out;
  };
}
const dmSet = (o, c, v) => { o[0] = c[0] * v; o[1] = c[1] * v; o[2] = c[2] * v; };

// Losas irregulares de piedra arenisca (Tierra). Cubre 2 x 2 m.
function dmEarth() {
  const S = 512, cel = dmCells(S, 5, 11), f = riFbm(201, 8, 8, 4), A = riRGB('#b89466'), Gr = riRGB('#5a4630');
  return dmTex('dEarth', S, 2, (x, y, o) => {
    const [e, k] = cel(x, y), n = f(x / S, y / S);
    if (e < 3) { dmSet(o, Gr, .8 + .3 * n); o[3] = 20; o[4] = 250; return; }
    dmSet(o, A, (.8 + .28 * k) * (.88 + .22 * n) * (e < 9 ? .9 + e * .011 : 1));
    o[3] = e < 9 ? 60 + e * 18 : 200 + 40 * n; o[4] = 170 + 70 * n;
  });
}
// Basalto con grietas de lava que brillan (Fuego). Cubre 2 x 2 m.
function dmLava() {
  const S = 512, cel = dmCells(S, 6, 23), f = riFbm(211, 10, 10, 4), A = riRGB('#3e3533');
  return dmTex('dLava', S, 2, (x, y, o) => {
    const [e, k] = cel(x, y), n = f(x / S, y / S);
    if (e < 4.5) { const g = 1 - e / 4.5; o[0] = 90 + 160 * g; o[1] = 20 + 80 * g * g; o[2] = 8; o[3] = 10; o[4] = 240; o[5] = 255 * g; o[6] = 100 * g * g + 20 * g; o[7] = 10 * g; return; }
    dmSet(o, A, (.75 + .4 * k) * (.8 + .35 * n)); if (e < 9) { o[0] += (9 - e) * 6; o[1] += (9 - e) * 1.5; }
    o[3] = e < 10 ? 50 + e * 15 : 190 + 50 * n; o[4] = 120 + 90 * n;
  });
}
// Losas con musgo entre las juntas (Planta). Cubre 2 x 2 m.
function dmMoss() {
  const S = 512, cel = dmCells(S, 5, 37), f = riFbm(221, 12, 12, 4), A = riRGB('#8e9484'), M = riRGB('#4d7030'), M2 = riRGB('#7a9a3a');
  return dmTex('dMoss', S, 2, (x, y, o) => {
    const [e, k] = cel(x, y), n = f(x / S, y / S), moss = e < 6 + n * 10;
    if (moss) { const t = n > .55 ? M2 : M; dmSet(o, t, .7 + .5 * n); o[3] = 110 + 60 * n; o[4] = 245; return; }
    dmSet(o, A, (.8 + .25 * k) * (.88 + .22 * n)); if (n > .62) { o[1] += 18; o[0] -= 4; }
    o[3] = 180 + 50 * n; o[4] = 170 + 60 * n;
  });
}
// Chapa de acero lagrimada (Eléctrico). Cubre 1 x 1 m.
function dmSteel() {
  const S = 256, f = riFbm(231, 8, 8, 4), A = riRGB('#9aa1aa'), c = 16, q = Math.SQRT1_2;
  return dmTex('dSteel', S, 1, (x, y, o) => {
    const cx = Math.floor(x / c), cy = Math.floor(y / c), u = x / c - cx - .5, v = y / c - cy - .5, s = (cx + cy) % 2 ? 1 : -1;
    const a = (u + s * v) * q, b = (-s * u + v) * q, raised = Math.abs(a) / .36 + Math.abs(b) / .09 < 1, n = f(x / S, y / S);
    dmSet(o, A, (.82 + .2 * n) * (raised ? 1.1 : 1)); o[3] = raised ? 230 : 110; o[4] = (raised ? 80 : 150) + 70 * n;
  });
}
// Mosaico de teselas azules con olas (Agua). Cubre 1 x 1 m.
function dmMosaic() {
  const S = 256, t = 16, f = riFbm(241, 8, 8, 3), P = ['#2a5a98', '#2f6fb0', '#3a86c8', '#4aa0d8', '#2a6aa8'].map(riRGB), Wv = ['#7cc8ea', '#bfe6f6'].map(riRGB), Gr = riRGB('#dfe6ea');
  return dmTex('dMosaic', S, 1, (x, y, o) => {
    const tx = Math.floor(x / t), ty = Math.floor(y / t), lx = x - tx * t, ly = y - ty * t, e = Math.min(lx, ly, t - 1 - lx, t - 1 - ly), n = f(x / S, y / S);
    if (e < 1.2) { dmSet(o, Gr, .92 + .1 * n); o[3] = 40; o[4] = 220; return; }
    const h = Math.abs(Math.sin(tx * 12.9898 + ty * 78.233) * 43758.5453) % 1, wave = Math.sin(tx * .5 + Math.sin(ty * .35) * 2.5) * Math.sin(ty * .26) > .8;
    dmSet(o, wave ? Wv[h < .5 ? 0 : 1] : P[Math.floor(h * P.length)], .92 + .12 * n);
    o[3] = e < 3 ? 140 : 220; o[4] = 40 + 40 * n;
  });
}
// Sillería: bloques de 1 x 0,5 m con juntas y bisel. Cubre 2 x 2 m.
function dmAshlar() {
  const S = 512, bw = 256, bh = 128, f = riFbm(251, 6, 6, 4), A = riRGB('#cdc5d9'), J = riRGB('#8c8499');
  return dmTex('dAshlar', S, 2, (x, y, o) => {
    const ty = Math.floor(y / bh), xx = (x + (ty % 2 ? bw / 2 : 0)) % S, tx = Math.floor(xx / bw), lx = xx - tx * bw, ly = y - ty * bh;
    const e = Math.min(lx, ly, bw - 1 - lx, bh - 1 - ly), n = f(x / S, y / S);
    if (e < 2.5) { dmSet(o, J, .9 + .15 * n); o[3] = 20; o[4] = 240; return; }
    const h = Math.abs(Math.sin(tx * 7.13 + ty * 31.7) * 9751.3) % 1;
    dmSet(o, A, (.9 + .12 * h) * (.9 + .16 * n) * (e < 8 ? .92 + e * .01 : 1));
    o[3] = e < 8 ? 60 + e * 20 : 210 + 30 * n; o[4] = 200 + 40 * n;
  });
}

// Símbolos de los elementos, dibujados en un lienzo (relleno con el fillStyle actual)
function dmSym(g, t, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.beginPath();
  if (t === 'Tierra') { g.moveTo(-90, 60); g.lineTo(-30, -50); g.lineTo(5, 5); g.lineTo(30, -25); g.lineTo(90, 60); g.closePath(); g.fill(); }
  else if (t === 'Eléctrico') { g.moveTo(15, -95); g.lineTo(-50, 10); g.lineTo(-5, 10); g.lineTo(-20, 95); g.lineTo(50, -15); g.lineTo(5, -15); g.closePath(); g.fill(); }
  else if (t === 'Planta') { g.moveTo(0, -90); g.bezierCurveTo(75, -55, 70, 40, 0, 80); g.bezierCurveTo(-70, 40, -75, -55, 0, -90); g.fill(); g.fillRect(-5, 70, 10, 25); }
  else if (t === 'Fuego') { g.moveTo(0, -95); g.bezierCurveTo(40, -40, 75, 0, 60, 45); g.bezierCurveTo(48, 85, -48, 85, -60, 45); g.bezierCurveTo(-72, 5, -30, -20, -15, -55); g.bezierCurveTo(-5, -30, 10, -30, 0, -95); g.fill(); }
  else if (t === 'Agua') { g.moveTo(0, -90); g.bezierCurveTo(20, -50, 65, 0, 65, 30); g.arc(0, 30, 65, 0, PI); g.bezierCurveTo(-65, 0, -20, -50, 0, -90); g.fill(); }
  else { g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = g.fillStyle; for (const [r, yy] of [[55, -30], [70, 10], [45, 50]]) { g.beginPath(); g.moveTo(-80, yy); g.lineTo(r - 30, yy); g.arc(r - 30, yy - 22, 22, PI / 2, -PI * .9, true); g.stroke(); } }
  g.restore();
}
// Ruido de color sobre un lienzo ya pintado (desgaste)
function dmGrain(g, w, h, seed, k = .16) {
  const id = g.getImageData(0, 0, w, h), d = id.data, f = riFbm(seed, 16, 16, 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue; const v = 1 - k / 2 + k * f(x / w, y / h); d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
  g.putImageData(id, 0, 0);
}
// Arena central: color y emisión (runas) en dos lienzos
function dmArenaTex() {
  if (RI.tex.dArena) return RI.tex.dArena;
  const S = 1024, c = S / 2, k = c / 4.6, mk = () => { const cv = mkCanvas(S, S); return [cv, cv.getContext('2d')]; };
  const [cc, g] = mk(), [ce, e] = mk();
  const circ = (x, r, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.arc(c, c, r * k, 0, PI * 2); x.stroke(); };
  // anillo exterior de piedra oscura (bajo la barrera)
  g.fillStyle = '#2c2840'; g.beginPath(); g.arc(c, c, 4.6 * k, 0, PI * 2); g.fill();
  for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c + Math.cos(a) * 3.6 * k, c + Math.sin(a) * 3.6 * k); g.lineTo(c + Math.cos(a) * 4.6 * k, c + Math.sin(a) * 4.6 * k); g.stroke(); }
  // disco interior de piedra clara en losas radiales
  g.fillStyle = '#aaa3bd'; g.beginPath(); g.arc(c, c, 3.55 * k, 0, PI * 2); g.fill();
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + PI / 12; g.strokeStyle = 'rgba(60,50,80,.35)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(c + Math.cos(a) * 1.25 * k, c + Math.sin(a) * 1.25 * k); g.lineTo(c + Math.cos(a) * 3.55 * k, c + Math.sin(a) * 3.55 * k); g.stroke(); }
  circ(g, 1.25, 'rgba(60,50,80,.35)', 2.5); circ(g, 2.35, 'rgba(60,50,80,.35)', 2.5);
  // incrustaciones de oro
  circ(g, 3.3, '#c8a050', 7); circ(g, 3.18, '#c8a050', 2); circ(g, 1.05, '#c8a050', 6);
  g.fillStyle = '#c8a050';
  for (const r of [0, PI]) { g.save(); g.translate(c, c); g.rotate(r); g.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 - PI / 2; g.lineTo(Math.cos(a) * .85 * k, Math.sin(a) * .85 * k); } g.closePath(); g.lineWidth = 6; g.strokeStyle = '#c8a050'; g.stroke(); g.restore(); }
  g.fillStyle = '#5a3a9a'; g.beginPath(); g.arc(c, c, .38 * k, 0, PI * 2); g.fill(); circ(g, .38, '#c8a050', 4);
  // medallones de los seis elementos
  const els = ['Tierra', 'Eléctrico', 'Planta', 'Fuego', 'Agua', 'Aire'];
  els.forEach((t, i) => {
    const a = i / 6 * PI * 2 - PI / 2, x = c + Math.cos(a) * 2.75 * k, y = c + Math.sin(a) * 2.75 * k;
    g.fillStyle = shade(domoCol(t), .75); g.beginPath(); g.arc(x, y, .36 * k, 0, PI * 2); g.fill();
    g.strokeStyle = '#c8a050'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#f4ead0'; dmSym(g, t, x, y, .22 * k);
  });
  dmGrain(g, S, S, 261, .2);
  // runas brillantes del anillo exterior y del centro
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const r = mulberry(17); e.strokeStyle = '#b08cff'; e.lineWidth = 4; e.lineCap = 'round';
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * PI * 2; e.save(); e.translate(c + Math.cos(a) * 4.08 * k, c + Math.sin(a) * 4.08 * k); e.rotate(a + PI / 2);
    e.beginPath(); for (let s = 0; s < 3; s++) { const x0 = (r() - .5) * 18, y0 = (r() - .5) * 18; e.moveTo(x0, y0); e.lineTo(x0 + (r() - .5) * 22, y0 + (r() - .5) * 22); } e.stroke(); e.restore();
  }
  circ(e, 3.85, '#7a5ad8', 3); circ(e, 4.32, '#7a5ad8', 3); circ(e, .38, '#9a7ae8', 5);
  e.filter = 'blur(2px)'; e.drawImage(ce, 0, 0); e.filter = 'none';
  const mapT = new THREE.CanvasTexture(cc), emT = new THREE.CanvasTexture(ce);
  mapT.anisotropy = emT.anisotropy = 8; mapT._keep = emT._keep = true;
  return RI.tex.dArena = { map: mapT, emis: emT };
}
// Estandarte con el símbolo del elemento (borde inferior en cola de golondrina)
function dmBannerTex(t) {
  return riCanvasTex('dBan' + t, 128, 320, (g, w, h) => {
    const col = domoCol(t), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shade(col, .55)); gr.addColorStop(1, shade(col, .8));
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 46); g.lineTo(0, h); g.closePath(); g.fill();
    g.strokeStyle = '#d8b060'; g.lineWidth = 6; g.beginPath(); g.moveTo(10, 0); g.lineTo(10, h - 14); g.lineTo(w / 2, h - 56); g.lineTo(w - 10, h - 14); g.lineTo(w - 10, 0); g.stroke();
    g.fillStyle = '#d8b060'; g.beginPath(); g.arc(w / 2, 120, 40, 0, PI * 2); g.fill();
    g.fillStyle = shade(col, .5); g.beginPath(); g.arc(w / 2, 120, 34, 0, PI * 2); g.fill();
    g.fillStyle = '#f6ecd0'; dmSym(g, t, w / 2, 120, 26);
    g.fillStyle = '#d8b060'; g.font = 'bold 15px serif'; g.textAlign = 'center'; g.fillText(t.toUpperCase(), w / 2, 196);
    dmGrain(g, w, h, 271, .22);
  });
}
// Disco con el símbolo del elemento, bajo cada Guardián
function dmSealTex(t) {
  return riCanvasTex('dSeal' + t, 256, 256, (g, w, h) => {
    const col = domoCol(t), c = w / 2;
    g.strokeStyle = '#c8a050'; g.lineWidth = 8; g.beginPath(); g.arc(c, c, 118, 0, PI * 2); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(c, c, 102, 0, PI * 2); g.stroke();
    g.fillStyle = col; g.globalAlpha = .55; g.beginPath(); g.arc(c, c, 98, 0, PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#f6ecd0'; dmSym(g, t, c, c, 62);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; g.fillStyle = '#c8a050'; g.beginPath(); g.arc(c + Math.cos(a) * 110, c + Math.sin(a) * 110, 4, 0, PI * 2); g.fill(); }
  });
}
// Espiral de viento incrustada en el suelo de la zona de Aire
function dmWindTex() {
  return riCanvasTex('dWind', 512, 512, (g, w, h) => {
    const c = w / 2; g.strokeStyle = 'rgba(110,150,200,.55)'; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { g.lineWidth = 10 - k * 2; g.beginPath(); for (let i = 0; i < 260; i++) { const a = i / 40 + k * PI * 2 / 3, r = 8 + i * .9; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.stroke(); }
  });
}
// Hexágonos de la barrera de aura
function dmHexTex() {
  return riCanvasTex('dHex', 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const R = 16, dx = R * Math.sqrt(3), dy = R * 1.5;
    for (let row = -1; row < h / dy + 1; row++) for (let col = -1; col < w / dx + 1; col++) {
      const x = col * dx + (row % 2 ? dx / 2 : 0), y = row * dy, a = .25 + .5 * Math.abs(Math.sin(row * 3.1 + col * 1.7));
      g.strokeStyle = `rgba(200,170,255,${a})`; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 6; i++) { const t = i / 6 * PI * 2 + PI / 6; g.lineTo(x + Math.cos(t) * (R - 2), y + Math.sin(t) * (R - 2)); } g.stroke();
    }
  });
}
// Ondas para la superficie del agua (se usa como relieve que se desplaza)
function dmRippleTex() {
  return riCanvasTex('dRipple', 128, 128, (g, w, h) => {
    const id = g.createImageData(w, h), d = id.data, f = riFbm(281, 4, 4, 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + 120 * Math.sin((f(x / w, y / h) * 6 + x / w * 2) * PI); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    g.putImageData(id, 0, 0);
  });
}

// ---------------------------------------------------------------- materiales propios
const dmMarble = () => riMat('dMarble', () => { const T = riMarble('#c4bed2', '#7a7494'); return riStd({ map: T.map, roughness: .42, envMapIntensity: .3 }); });
const dmGold = () => mMetal('#c8a050', .3);
const dmBronze = () => mMetal('#9a6a3a', .42);
const dmIron = () => mMetal('#3a3a40', .55);
function dmFloorMat(kind) {
  return riMat('dfl' + kind, () => {
    if (kind === 'sky') { const T = riMarble('#dfe8f4', '#8aa6c8'); return riStd({ map: T.map, roughnessMap: T.rough, roughness: 1, envMapIntensity: .3 }); }
    const T = { earth: dmEarth, lava: dmLava, moss: dmMoss, steel: dmSteel, mosaic: dmMosaic }[kind]();
    const o = { map: T.map, bumpMap: T.bump, bumpScale: .006, roughnessMap: T.rough, roughness: 1, envMapIntensity: .5 };
    if (kind === 'steel') Object.assign(o, { metalness: .85, envMapIntensity: 1.1, bumpScale: .004 });
    if (kind === 'mosaic') Object.assign(o, { envMapIntensity: .45 });
    if (kind === 'lava') Object.assign(o, { emissive: 0xffffff, emissiveMap: T.emis, emissiveIntensity: 1 });
    return riStd(o);
  });
}
function dmHalo(parent, col, s, x, y, z, op = .6) {
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  h.scale.set(s, s, 1); h.position.set(x, y, z); parent.add(h); return h;
}
// Llama: conos aditivos que se agitan
function dmFlame(parent, x, y, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  const mk = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const parts = [[.16, .5, 0xff5a10, .55], [.11, .4, 0xffa030, .7], [.06, .26, 0xfff0a0, .9]].map(([r, h, c, op]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 1, true), mk(c, op)); m.position.y = h / 2; g.add(m); return m; });
  const halo = dmHalo(g, 0xff9a40, 1.1, 0, .2, 0, .5), sd = Math.random() * 10;
  WD.dyn.push(t => parts.forEach((p, i) => { const f = 1 + Math.sin(t * (11 + i * 3) + sd) * .12 + Math.sin(t * 23 + i + sd) * .06; p.scale.set(1 - (f - 1), f, 1 - (f - 1)); p.rotation.y = t * (1 + i); halo.material.opacity = .4 + (f - 1) * 1.5; }));
  return g;
}
// Partículas que suben (brasas) o giran (viento) en una zona
function dmParticles(cx, cz, w, d, kind) {
  if (!OPT.particles) return;
  const n = kind === 'ember' ? 60 : 50, pos = new Float32Array(n * 3), sd = [];
  for (let i = 0; i < n; i++) sd.push([Math.random(), Math.random(), Math.random()]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: kind === 'ember' ? .05 : .04, color: kind === 'ember' ? 0xffa040 : 0xeaf6ff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; WD.scene.add(pts);
  WD.dyn.push(t => {
    for (let i = 0; i < n; i++) {
      const [a, b, c] = sd[i];
      if (kind === 'ember') { const k = (a + t * (.12 + c * .15)) % 1; pos[i * 3] = cx + (b - .5) * w + Math.sin(t * 2 + i) * .1; pos[i * 3 + 1] = k * 2.6; pos[i * 3 + 2] = cz + (c - .5) * d + Math.cos(t * 1.7 + i) * .1; }
      else { const ang = a * PI * 2 + t * (.6 + c * .5), r = .5 + b * Math.min(w, d) * .45; pos[i * 3] = cx + Math.cos(ang) * r; pos[i * 3 + 1] = .2 + c * 1.6 + Math.sin(t + i) * .15; pos[i * 3 + 2] = cz + Math.sin(ang) * r * .85; }
    }
    geo.attributes.position.needsUpdate = true;
  });
}

// ---------------------------------------------------------------- luces
function domoLights(m) {
  WD.hemi.color.set('#d6ceef'); WD.hemi.groundColor.set('#3a3048'); WD.hemi.intensity = .4;
  WD.sun.color.set('#fff2dc'); WD.sun.intensity = .42;
  WD.sunOff = [-4, 14, -5]; // luz cenital que entra por la cúpula
  Object.assign(WD.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); WD.sun.shadow.camera.updateProjectionMatrix();
  WD.sun.shadow.bias = -.0006; WD.sun.shadow.normalBias = .03;
}

// ---------------------------------------------------------------- sala
function buildDomoReal(m) {
  const S = WD.scene, W = m.w, H = m.h, WH = DOMO_WALL_H;
  RI.anim = [];
  // --- suelo de mármol
  const fl = new THREE.Mesh(riUV(new THREE.PlaneGeometry(W, H), W, H), dmMarble());
  fl.rotation.x = -PI / 2; fl.position.set(W / 2 - .5, 0, H / 2 - .5); fl.receiveShadow = true; S.add(fl);
  // --- muros de sillería; la cara superior oscura, como un corte de maqueta
  const wm = riMat('dWall', () => { const T = dmAshlar(); return riStd({ map: T.map, bumpMap: T.bump, bumpScale: .005, roughnessMap: T.rough, roughness: 1, envMapIntensity: .3 }); });
  const cut = mPaint('#221e2c', .9);
  const wall = (w, h, d, x, y, z) => { const mm = new THREE.Mesh(riBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d), [wm, wm, cut, wm, wm, wm]); mm.position.set(x, y, z); mm.receiveShadow = true; mm.castShadow = true; S.add(mm); return mm; };
  wall(W, WH, 1, (W - 1) / 2, WH / 2, 0);
  wall(1, WH, H - 1, 0, WH / 2, (H - 2) / 2);
  wall(1, WH, H - 1, W - 1, WH / 2, (H - 2) / 2);
  let run = null;
  for (let x = 0; x <= W; x++) {
    const door = x < W && m.grid[H - 1][x] === 'D';
    if (x < W && !door) { if (run === null) run = x; continue; }
    if (run !== null) { const n = x - run; wall(n, .35, 1, run + (n - 1) / 2, .175, H - 1); riPut(S, riRBox(n, .05, 1.04, .02), mGranite('#3a3448'), run + (n - 1) / 2, .375, H - 1, 0, false); run = null; }
    if (door) riDoorMat(S, x, H - 1);
  }
  // --- zócalo de granito, cornisa y pilastras en las tres paredes
  const gran = mGranite('#3a3448'), runs = [
    { x: (W - 1) / 2, z: .5, len: W - 2, ry: 0, pil: [1.5, 8.5, 11.5, 18.5, 21.5, 28.5].map(v => v - (W - 1) / 2) },
    { x: .5, z: H / 2 - .5, len: H - 2, ry: PI / 2, pil: [1.5, 7.5, 10.5, 16.5, 19.5, 25.5].map(v => H / 2 - .5 - v) },
    { x: W - 1.5, z: H / 2 - .5, len: H - 2, ry: -PI / 2, pil: [1.5, 7.5, 10.5, 16.5, 19.5, 25.5].map(v => v - (H / 2 - .5)) },
  ];
  for (const r of runs) {
    const g = new THREE.Group(); g.position.set(r.x, 0, r.z); g.rotation.y = r.ry; S.add(g);
    riPut(g, riRBox(r.len, .32, .06, .012), gran, 0, .16, .03, 0, false);
    riPut(g, riRBox(r.len, .04, .08, .01), dmGold(), 0, .33, .04, 0, false);
    riPut(g, riRBox(r.len, .14, .12, .03), dmMarble(), 0, WH - .07, .06, 0, false);
    riPut(g, riRBox(r.len, .05, .16, .015), dmMarble(), 0, WH - .17, .08, 0, false);
    for (const p of r.pil) {
      riPut(g, riRBox(.44, WH - .4, .12, .02), dmMarble(), p, (WH - .4) / 2 + .2, .06, 0, false);
      riPut(g, riRBox(.54, .22, .18, .03), gran, p, .11, .09, 0, false);
      riPut(g, riRBox(.56, .14, .2, .03), dmMarble(), p, WH - .3, .1, 0, false);
      riPut(g, riRBox(.5, .03, .19, .008), dmGold(), p, WH - .39, .1, 0, false);
    }
  }
  // --- estandartes y antorchas
  const banner = (t, wallSide, pos) => {
    const d = wallSide === 'B' ? { x: pos, y: 0 } : { wall: wallSide, z: pos, y: 0 }, g = riOnWall(S, d, m);
    riPut(g, riCyl(.016, .016, .9, 8), dmGold(), 0, 2.72, .12, 0, false).rotation.z = PI / 2;
    for (const s of [-1, 1]) riPut(g, riSph(.035, 10), dmGold(), s * .46, 2.72, .12, 0, false);
    const geo = new THREE.PlaneGeometry(.72, 1.8, 8, 12), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / .72 + .5) * PI * 3) * .015 + .02 * (.9 - p.getY(i)) / 1.8);
    geo.computeVertexNormals();
    const cl = riPut(g, geo, riMat('dBan' + t, () => riStd({ map: dmBannerTex(t), alphaTest: .5, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .2 })), 0, 1.8, .13, 0, true);
    const ph = Math.random() * 6; WD.dyn.push(tt => { cl.rotation.x = Math.sin(tt * .8 + ph) * .025; });
  };
  const torch = (wallSide, pos) => {
    const d = wallSide === 'B' ? { x: pos, y: 1.75 } : { wall: wallSide, z: pos, y: 1.75 }, g = riOnWall(S, d, m);
    riPut(g, riRBox(.1, .22, .03, .008), dmIron(), 0, 0, .015, 0, false);
    const arm = riPut(g, riCyl(.015, .015, .2, 6), dmIron(), 0, .02, .1, 0, false); arm.rotation.x = PI / 2;
    riPut(g, riLathe([[0, 0], [.03, 0], [.07, .1], [.075, .12], [0, .12]], 14), dmBronze(), 0, .02, .2, 0, false);
    dmFlame(g, 0, .13, .2, .45);
  };
  DOMO_ZONES.forEach(z => {
    const cz = z.y + 2.5, left = z.x < 15;
    banner(z.t, left ? 'L' : 'R', cz);
    torch(left ? 'L' : 'R', cz - 1.6); torch(left ? 'L' : 'R', cz + 1.6);
    if (z.y === 2) banner(z.t, 'B', z.x + 3);
  });
  [3.4, 6.6, 23.4, 26.6, 13, 17].forEach(x => torch('B', x));
  dmCrest(S, 15, 2.25);
  // --- zonas de los seis elementos
  for (const z of DOMO_ZONES) dmZone(S, m, z);
  // --- arena central, barrera y columnas
  dmArena(S, m);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (m.grid[y][x] === '#') dmColumn(S, x, y);
  // --- alfombra del pasillo de entrada (casillas '~')
  let mn = null, mx = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.grid[y][x] === '~') { mn = mn ? [Math.min(mn[0], x), Math.min(mn[1], y)] : [x, y]; mx = mx ? [Math.max(mx[0], x), Math.max(mx[1], y)] : [x, y]; }
  if (mn) {
    const rw = mx[0] - mn[0] + 1 - .3, rh = mx[1] - mn[1] + 1 + .3;
    const t = riCanvasTex('dRunner', 256, 1024, (g, w, h) => {
      g.fillStyle = '#6e1f3c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a1830'; for (let y = 30; y < h; y += 64) { g.beginPath(); g.moveTo(w / 2, y - 22); g.lineTo(w / 2 + 22, y); g.lineTo(w / 2, y + 22); g.lineTo(w / 2 - 22, y); g.fill(); }
      g.fillStyle = '#d8b060'; g.fillRect(14, 0, 10, h); g.fillRect(w - 24, 0, 10, h); g.fillRect(32, 0, 3, h); g.fillRect(w - 35, 0, 3, h);
      g.fillStyle = '#c8a050'; for (let y = 30; y < h; y += 64) { g.beginPath(); g.arc(w / 2, y, 6, 0, PI * 2); g.fill(); }
      dmGrain(g, w, h, 291, .22);
    });
    const rr = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), riStd({ map: t, roughness: .95, envMapIntensity: .15 }));
    rr.rotation.x = -PI / 2; rr.position.set((mn[0] + mx[0]) / 2, .012, (mn[1] + mx[1]) / 2 + .15); rr.receiveShadow = true; S.add(rr);
    riPut(S, riRBox(rw + .04, .01, rh, .003), mFabric('#4a1428'), (mn[0] + mx[0]) / 2, .005, (mn[1] + mx[1]) / 2 + .15, 0, false);
  }
  // --- haz de luz cenital sobre la arena, con motas de polvo
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 7, 40, 1, true), new THREE.MeshBasicMaterial({ map: riShaftTex(), color: 0xe8dcff, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.set(15, 3.5, 13); beam.renderOrder = 5; S.add(beam);
  dmParticles(15, 13, 6, 6, 'wind');
}

// Medallón del Domo en la pared del fondo: sus seis gemas se encienden con los emblemas ganados
function dmCrest(S, x, y) {
  const g = new THREE.Group(); g.position.set(x, y, .5); S.add(g);
  riPut(g, riCyl(.86, .86, .08, 64), dmMarble(), 0, 0, .04, 0, false).rotation.x = PI / 2;
  riPut(g, new THREE.TorusGeometry(.86, .05, 12, 64), dmGold(), 0, 0, .08, 0, false);
  riPut(g, new THREE.TorusGeometry(.6, .025, 10, 64), dmGold(), 0, 0, .085, 0, false);
  const core = riPut(g, new THREE.CircleGeometry(.36, 48), riStd({ map: riArtTex('aura'), roughness: .35, envMapIntensity: .8, emissive: 0x3a2070 }), 0, 0, .086, 0, false);
  const gems = DOMO_ZONES.map((z, i) => {
    const a = i / 6 * PI * 2 + PI / 2, gx = Math.cos(a) * .73, gy = Math.sin(a) * .73;
    riPut(g, riCyl(.12, .12, .03, 24), dmGold(), gx, gy, .095, 0, false).rotation.x = PI / 2;
    const mat = new THREE.MeshStandardMaterial({ color: domoCol(z.t), roughness: .15, metalness: .1, envMap: riEnv(), envMapIntensity: 1.2, emissive: domoCol(z.t), emissiveIntensity: 0 });
    const gm = riPut(g, riSph(.085, 16), mat, gx, gy, .12, 0, false); gm.scale.z = .55;
    return { mat, id: z.t };
  });
  const lt = new THREE.PointLight(0xc8a8ff, .5, 4, 2); lt.position.set(0, 0, .8); g.add(lt);
  WD.dyn.push(t => {
    gems.forEach((gm, i) => { const on = G.emblems && G.emblems[gm.id]; gm.mat.emissiveIntensity = on ? .9 + Math.sin(t * 2 + i) * .25 : 0; gm.mat.color.set(on ? domoCol(gm.id) : '#4a4458'); });
    core.material.emissiveIntensity = .6 + Math.sin(t * 1.3) * .3;
  });
}

function dmZone(S, m, z) {
  const kind = DOMO_FLOOR[z.t], col = domoCol(z.t), cx = z.x + 3, cz = z.y + 2.5, w = 7, d = 6;
  const fm = dmFloorMat(kind);
  const pl = new THREE.Mesh(riUV(new THREE.PlaneGeometry(w, d), w, d), fm);
  pl.rotation.x = -PI / 2; pl.position.set(cx, .003, cz); pl.receiveShadow = true; S.add(pl);
  if (kind === 'lava') WD.dyn.push(t => { fm.emissiveIntensity = .75 + Math.sin(t * 1.6) * .2 + Math.sin(t * 4.3) * .05; });
  // marco: franjas de peligro en la zona eléctrica, latón en las demás
  const edge = kind === 'steel'
    ? riMat('dHaz', () => { const t = riCanvasTex('dHazT', 128, 16, (x, ww, hh) => { for (let i = -16; i < ww + 16; i += 16) { x.fillStyle = '#f0c020'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 8, 0); x.lineTo(i + 16, hh); x.lineTo(i + 8, hh); x.fill(); x.fillStyle = '#1a1a1a'; x.beginPath(); x.moveTo(i + 8, 0); x.lineTo(i + 16, 0); x.lineTo(i + 24, hh); x.lineTo(i + 16, hh); x.fill(); } }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); return riStd({ map: t, roughness: .5 }); })
    : dmBronze();
  const bw = kind === 'steel' ? .16 : .07;
  [[w + bw, bw, cx, cz - d / 2], [w + bw, bw, cx, cz + d / 2], [bw, d, cx - w / 2, cz], [bw, d, cx + w / 2, cz]].forEach(([a, b, x, y]) => riPut(S, riRBox(a, .018, b, .004), edge, x, .009, y, 0, false));
  // sello del elemento bajo el Guardián
  const seal = new THREE.Mesh(new THREE.CircleGeometry(.62, 48), new THREE.MeshStandardMaterial({ map: dmSealTex(z.t), transparent: true, roughness: .4, metalness: .3, envMap: riEnv(), envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false }));
  seal.rotation.x = -PI / 2; seal.position.set(cx, .007, z.y + 3); S.add(seal);
  // luz de la zona, del color del elemento
  const li = new THREE.PointLight(col, kind === 'lava' ? .7 : .45, 7.5, 2); li.position.set(cx, 2.4, cz); S.add(li);
  if (kind === 'lava') WD.dyn.push(t => { li.intensity = .65 + Math.sin(t * 9) * .08 + Math.sin(t * 17) * .05; });
  if (kind === 'steel') WD.dyn.push(t => { li.intensity = Math.sin(t * 31) > .93 ? 1 : .42; });
  // detalles de cada zona
  if (kind === 'earth') dmRocks(S, m, z);
  if (kind === 'mosaic') dmPools(S, m, z);
  if (kind === 'lava') dmParticles(cx, cz, w - 1, d - 1, 'ember');
  if (kind === 'sky') {
    const dc = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: dmWindTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    dc.rotation.x = -PI / 2; dc.position.set(cx, .006, cz); S.add(dc);
    dmParticles(cx, cz, w, d, 'wind');
  }
  if (kind === 'moss') {
    const tufts = [], r = mulberry(z.x * 7 + z.y);
    for (let i = 0; i < 140; i++) { const side = r() < .5, along = r(); tufts.push(side ? { x: cx - w / 2 + .15 + along * (w - .3), z: r() < .5 ? cz - d / 2 + .12 + r() * .25 : cz + d / 2 - .12 - r() * .25 } : { x: r() < .5 ? cx - w / 2 + .12 + r() * .25 : cx + w / 2 - .12 - r() * .25, z: cz - d / 2 + .15 + along * (d - .3) }); }
    const gg = new THREE.ConeGeometry(.035, .22, 4); gg.translate(0, .11, 0);
    const im = new THREE.InstancedMesh(gg, swayMaterial(0xffffff, .08), tufts.length * 3), dd = new THREE.Object3D(), c3 = new THREE.Color();
    let k = 0; for (const t of tufts) for (let j = 0; j < 3; j++) { dd.position.set(t.x + (r() - .5) * .08, 0, t.z + (r() - .5) * .08); dd.rotation.set((r() - .5) * .5, r() * 6, (r() - .5) * .5); dd.scale.setScalar(.7 + r() * .7); dd.updateMatrix(); im.setMatrixAt(k, dd.matrix); im.setColorAt(k++, c3.setHSL(.26 + r() * .06, .5, .3 + r() * .12)); }
    im.receiveShadow = true; S.add(im);
  }
}
// Rocas de verdad en las casillas 'r' (zona de Tierra)
function dmRocks(S, m, z) {
  const mat = riMat('dRock', () => { const T = dmEarth(); return riStd({ map: T.map, bumpMap: T.bump, bumpScale: .01, roughness: .95, color: 0xb0a090 }); });
  for (let y = z.y; y < z.y + 6; y++) for (let x = z.x; x < z.x + 7; x++) {
    if (m.grid[y][x] !== 'r') continue;
    const geo = new THREE.IcosahedronGeometry(.44, 2), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .18 * Math.sin(v.x * 9 + x) * Math.sin(v.y * 7 + y) + .1 * Math.sin(v.z * 13 + v.x * 5); v.multiplyScalar(n); p.setXYZ(i, v.x, Math.max(-.1, v.y), v.z); }
    geo.computeVertexNormals();
    const rk = riPut(S, geo, mat, x, .22, y, x * 1.3 + y); rk.scale.set(1, .78, 1);
    const r = mulberry(x * 13 + y);
    for (let i = 0; i < 5; i++) { const a = r() * PI * 2, d = .42 + r() * .2; riPut(S, new THREE.DodecahedronGeometry(.05 + r() * .06, 0), mat, x + Math.cos(a) * d, .03, y + Math.sin(a) * d, r() * 6); }
  }
}
// Estanques en las casillas 'W' (zona de Agua)
function dmPools(S, m, z) {
  const rip = dmRippleTex(); rip.wrapS = rip.wrapT = THREE.RepeatWrapping;
  const water = riMat('dWater', () => riStd({ color: 0x14508a, roughness: .08, metalness: .1, transparent: true, opacity: .8, envMapIntensity: .9, bumpMap: rip, bumpScale: .004 }));
  for (let y = z.y; y < z.y + 6; y++) for (let x = z.x; x < z.x + 7; x++) {
    if (m.grid[y][x] !== 'W') continue;
    riPut(S, riRBox(.86, .02, .86, .005), riMat('dPoolBed', () => { const T = dmMosaic(); return riStd({ map: T.map, roughness: .5, color: 0x5a7a9a, envMapIntensity: .3 }); }), x, .005, y, 0, false);
    [[.98, .1, x, y - .44], [.98, .1, x, y + .44], [.1, .78, x - .44, y], [.1, .78, x + .44, y]].forEach(([a, b, px, pz]) => riPut(S, riRBox(a, .16, b, .02), dmMarble(), px, .08, pz));
    const wp = riPut(S, new THREE.PlaneGeometry(.8, .8), water, x, .11, y, 0, false); wp.rotation.x = -PI / 2;
  }
  WD.dyn.push(t => { rip.offset.set(t * .03, t * .02); });
}
function dmArena(S, m) {
  const T = dmArenaTex();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.6, 96), riStd({ map: T.map, roughness: .32, envMapIntensity: .6, emissive: 0xffffff, emissiveMap: T.emis, emissiveIntensity: .8 }));
  disc.rotation.x = -PI / 2; disc.rotation.z = PI; disc.position.set(15, .012, 13); disc.receiveShadow = true; S.add(disc);
  riPut(S, riLathe([[3.5, 0], [3.66, 0], [3.66, .045], [3.62, .06], [3.54, .06], [3.5, .045]], 96), dmMarble(), 15, 0, 13, 0, false);
  riPut(S, new THREE.TorusGeometry(4.62, .035, 8, 96), dmGold(), 15, .015, 13, 0, false).rotation.x = PI / 2;
  const al = new THREE.PointLight(0xd8c8ff, .5, 11, 2); al.position.set(15, 4, 13); S.add(al);
  // barrera de aura: un cilindro de hexágonos que gira despacio
  const open = Object.keys(G.emblems).length >= 6, grp = new THREE.Group();
  const hx = dmHexTex(); hx.wrapS = hx.wrapT = THREE.RepeatWrapping; hx.repeat.set(10, 1.2);
  const wallM = new THREE.MeshBasicMaterial({ map: hx, color: 0xb08cff, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const glowM = new THREE.MeshBasicMaterial({ map: riShaftTex(), color: 0x9070ff, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.05, 2.4, 72, 1, true), wallM); cyl.position.set(15, 1.2, 13); grp.add(cyl);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(4.05, 4.05, 2.4, 72, 1, true), glowM); glow.position.set(15, 1.2, 13); glow.rotation.x = PI; grp.add(glow);
  const base = new THREE.Mesh(new THREE.TorusGeometry(4.05, .05, 8, 96), mGlow(0xb08cff, 1.4)); base.rotation.x = PI / 2; base.position.set(15, .03, 13); grp.add(base);
  grp.renderOrder = 6; grp.visible = !open; S.add(grp); WD.barrier = grp;
  WD.dyn.push(t => { hx.offset.x = t * .02; hx.offset.y = -t * .05; wallM.opacity = .45 + Math.sin(t * 2) * .12; glowM.opacity = .28 + Math.sin(t * 2.6) * .08; });
}
// Columna de mármol estriada con un cristal de aura encima
function dmColumn(S, x, y) {
  const g = new THREE.Group(); g.position.set(x, 0, y); S.add(g);
  const mar = dmMarble(), H = 2.3;
  riPut(g, riRBox(.86, .16, .86, .02), mGranite('#3a3448'), 0, .08, 0);
  riPut(g, riLathe([[0, 0], [.4, 0], [.4, .06], [.34, .1], [.36, .14], [.3, .2], [0, .2]], 32), mar, 0, .16, 0);
  const sh = new THREE.CylinderGeometry(.28, .3, H - .7, 48, 1), p = sh.attributes.position;
  for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), a = Math.atan2(pz, px), r = Math.hypot(px, pz); if (r < .01) continue; const k = 1 - .05 * Math.max(0, Math.cos(a * 16)); p.setX(i, px * k); p.setZ(i, pz * k); }
  sh.computeVertexNormals();
  riPut(g, sh, mar, 0, .36 + (H - .7) / 2, 0);
  riPut(g, riLathe([[0, 0], [.3, 0], [.34, .05], [.42, .14], [.44, .2], [0, .2]], 32), mar, 0, H - .34, 0);
  riPut(g, riRBox(.9, .1, .9, .02), mar, 0, H - .09, 0);
  riPut(g, riRBox(.92, .025, .92, .008), dmGold(), 0, H - .15, 0, 0, false);
  // cuenco de bronce y cristal flotante
  riPut(g, riLathe([[0, 0], [.08, 0], [.1, .04], [.26, .12], [.28, .16], [0, .1]], 28), dmBronze(), 0, H - .04, 0);
  const cr = riPut(g, new THREE.OctahedronGeometry(.14, 0), riMat('dCrys', () => riStd({ color: 0xc8a8ff, emissive: 0x7a4ae0, emissiveIntensity: 1, roughness: .1, metalness: .2, envMapIntensity: 1.5, flatShading: true })), 0, H + .32, 0, 0, false);
  cr.scale.y = 1.6;
  const halo = dmHalo(g, 0xb08cff, 1, 0, H + .32, 0, .55), ph = x * .7 + y;
  WD.dyn.push(t => { cr.rotation.y = t * .8 + ph; cr.position.y = H + .32 + Math.sin(t * 1.5 + ph) * .05; halo.material.opacity = .45 + Math.sin(t * 2 + ph) * .1; });
}

// ---------------------------------------------------------------- objetos del Domo
// Devuelve true si el objeto se ha construido aquí (si no, world.js usa el de siempre)
function furnishDomo(o, g) {
  const f = DOMO_FURN[o.type]; if (!f) return false;
  f(o, g, o.w || 1, o.h || 1); return true;
}
// Hélice de cobre para la bobina
class DmHelix extends THREE.Curve {
  constructor(r, h, turns) { super(); this.r = r; this.h = h; this.n = turns; }
  getPoint(t, tg = new THREE.Vector3()) { const a = t * this.n * PI * 2; return tg.set(Math.cos(a) * this.r, t * this.h, Math.sin(a) * this.r); }
}
const DOMO_FURN = {
  statue(o, g) {
    const mar = dmMarble();
    riPut(g, riRBox(.86, .1, .86, .02), mGranite('#3a3448'), 0, .05, 0);
    riPut(g, riRBox(.72, .42, .72, .03), mar, 0, .31, 0);
    riPut(g, riRBox(.8, .08, .8, .02), mar, 0, .56, 0);
    riPut(g, riRBox(.74, .02, .74, .006), dmGold(), 0, .1, 0, 0, false);
    const pt = riCanvasTex('dPlaque' + o.mon, 256, 64, (x, w, h) => { x.fillStyle = '#c8a050'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7a5a20'; x.lineWidth = 4; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = '#3a2a10'; x.font = 'bold 30px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(SPECIES[o.mon].n.toUpperCase(), w / 2, h / 2 + 2); });
    riPut(g, new THREE.PlaneGeometry(.5, .125), riStd({ map: pt, metalness: .7, roughness: .3, envMapIntensity: 1 }), 0, .32, .362, 0, false);
    const st = statueModel(o.mon);
    if (st) { st.position.y = .6; g.add(st); return; }
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: monTex(o.mon), transparent: true, alphaTest: .3, color: 0xe8d090 }));
    pl.position.set(0, 1.15, 0); pl.rotation.x = -.35; g.add(pl);
  },
  tesla(o, g) {
    const cop = riMat('dCopper', () => riStd({ color: 0xc87a40, metalness: .9, roughness: .3, envMapIntensity: 1.2 })), chrome = mMetal('#d8dce4', .15);
    riPut(g, riRBox(.5, .12, .5, .02), dmIron(), 0, .06, 0);
    for (const [bx, bz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riCyl(.025, .025, .02, 8), chrome, bx * .2, .13, bz * .2, 0, false);
    const ins = []; for (let i = 0; i <= 10; i++) ins.push([i % 2 ? .1 : .14, i * .04]);
    riPut(g, riLathe([[0, 0], ...ins, [0, .4]], 24), mCeramic('#e8e2d6'), 0, .12, 0);
    riPut(g, riCyl(.08, .08, .72, 20), mPlastic('#2a2420', .5), 0, .88, 0);
    riPut(g, new THREE.TubeGeometry(new DmHelix(.09, .66, 22), 400, .008, 5), cop, 0, .55, 0);
    const top = riPut(g, new THREE.TorusGeometry(.2, .075, 16, 40), chrome, 0, 1.36, 0); top.rotation.x = PI / 2;
    riPut(g, riSph(.07, 16), chrome, 0, 1.4, 0);
    const halo = dmHalo(g, 0x9ad8ff, 1.2, 0, 1.38, 0, .4);
    // rayos: líneas quebradas que cambian cada pocos fotogramas
    const arcs = [0, 1, 2].map(() => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)); const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending })); l.frustumCulled = false; g.add(l); return l; });
    let last = 0;
    WD.dyn.push(t => {
      if (t - last < .07) return; last = t;
      arcs.forEach(l => {
        l.visible = Math.random() < .55; if (!l.visible) return;
        const p = l.geometry.attributes.position, a = Math.random() * PI * 2, a0 = a + (Math.random() - .5), r1 = .45 + Math.random() * .4, y1 = .9 + Math.random() * .8;
        for (let i = 0; i < 10; i++) { const k = i / 9, ang = a0 + (a - a0) * k, r = .27 + (r1 - .27) * k, yy = 1.38 + (y1 - 1.38) * k, j = i && i < 9 ? .06 : 0; p.setXYZ(i, Math.cos(ang) * r + (Math.random() - .5) * j, yy + (Math.random() - .5) * j, Math.sin(ang) * r + (Math.random() - .5) * j); }
        p.needsUpdate = true;
      });
      halo.material.opacity = .3 + Math.random() * .3;
    });
  },
  brazier(o, g) {
    const br = dmBronze();
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2, leg = riPut(g, riCyl(.025, .03, .72, 8), br, Math.cos(a) * .2, .34, Math.sin(a) * .2); leg.rotation.set(Math.sin(a) * .25, 0, -Math.cos(a) * .25); riPut(g, riSph(.04, 8), br, Math.cos(a) * .29, .03, Math.sin(a) * .29); }
    riPut(g, new THREE.TorusGeometry(.17, .02, 8, 28), br, 0, .48, 0).rotation.x = PI / 2;
    riPut(g, riLathe([[0, 0], [.12, 0], [.2, .05], [.3, .18], [.34, .26], [.36, .28], [.33, .28], [.3, .22], [0, .14]], 32), br, 0, .62, 0);
    riPut(g, new THREE.TorusGeometry(.35, .02, 8, 36), dmGold(), 0, .9, 0, 0, false).rotation.x = PI / 2;
    const coal = riMat('dCoal', () => riStd({ color: 0x1a1210, emissive: 0xff4a10, emissiveIntensity: .7, roughness: .9 }));
    const r = mulberry(o.x * 5 + o.y); for (let i = 0; i < 12; i++) { const a = r() * PI * 2, d = r() * .22; riPut(g, new THREE.DodecahedronGeometry(.05 + r() * .03, 0), coal, Math.cos(a) * d, .8 + r() * .04, Math.sin(a) * d, r() * 6, false); }
    dmFlame(g, 0, .82, 0, 1.15);
    const l = new THREE.PointLight(0xff8a30, .45, 3.5, 2); l.position.y = 1.2; g.add(l);
    WD.dyn.push(t => { l.intensity = .4 + Math.sin(t * 13 + o.x) * .06 + Math.sin(t * 29 + o.y) * .04; });
  },
  fan(o, g) {
    // mira hacia el centro de su zona
    const z = DOMO_ZONES.find(q => o.x >= q.x && o.x < q.x + 7 && o.y >= q.y && o.y < q.y + 6), body = new THREE.Group(); g.add(body);
    if (z) body.rotation.y = Math.atan2(z.x + 3 - o.x, z.y + 2.5 - o.y);
    const paint = mPaint('#e8eef4', .35), steel = mMetal('#a8b0b8', .3);
    riPut(body, riCyl(.3, .34, .06, 32), mPaint('#3a4048', .5), 0, .03, 0);
    riPut(body, riCyl(.035, .035, 1.0, 12), steel, 0, .55, 0);
    const head = new THREE.Group(); head.position.y = 1.15; body.add(head);
    riPut(head, riCyl(.1, .12, .22, 20), paint, 0, 0, -.1).rotation.x = PI / 2;
    riPut(head, riSph(.06, 14), steel, 0, 0, .07);
    const blades = new THREE.Group(); blades.position.z = .06; head.add(blades);
    for (let i = 0; i < 4; i++) { const b = riPut(blades, riSph(1, 14), riMat('dBlade', () => riStd({ color: 0xcfe4f4, roughness: .3, metalness: .3, side: THREE.DoubleSide })), 0, 0, 0, 0, false); const a = i / 4 * PI * 2; b.scale.set(.2, .07, .012); b.position.set(Math.cos(a) * .19, Math.sin(a) * .19, 0); b.rotation.set(0, .5, a); }
    for (const zz of [-.03, .14]) riPut(head, new THREE.TorusGeometry(.4, .008, 6, 48), steel, 0, 0, zz, 0, false);
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, s = riPut(head, riCyl(.004, .004, .4, 4), steel, Math.cos(a) * .2, Math.sin(a) * .2, .145, 0, false); s.rotation.z = a + PI / 2; }
    WD.dyn.push(t => { blades.rotation.z = t * 14; head.rotation.y = Math.sin(t * .5 + o.x) * .35; });
  },
  plant(o, g) {
    const s = new THREE.Group(); g.add(s); s.scale.setScalar(DOMO_ZONES.some(q => q.t === 'Planta' && o.x >= q.x && o.x < q.x + 7 && o.y >= q.y && o.y < q.y + 6) ? 1.45 : 1.2);
    RI_FURN.plant(o, s);
  },
  counter(o, g, w, h) {
    const s = new THREE.Group(); s.rotation.y = h > w ? PI / 2 : 0; g.add(s);
    RI_FURN.counter(o, s, Math.max(w, h), 1, 'domo');
  },
  throne(o, g) {
    const mar = dmMarble(), dk = mMarbleM('#4a3a6a', '#2a2040'), gold = dmGold(), cush = mFabric('#5a3a9a');
    riPut(g, riRBox(1.2, .1, 1.1, .02), mar, 0, .05, -.05);
    riPut(g, riRBox(1.0, .1, .9, .02), mar, 0, .15, -.1);
    riPut(g, riRBox(.8, .36, .62, .03), dk, 0, .38, -.12);
    riPut(g, riRBox(.72, .08, .56, .04), cush, 0, .6, -.1);
    for (const sx of [-1, 1]) { riPut(g, riRBox(.12, .3, .62, .03), dk, sx * .42, .7, -.12); riPut(g, riRBox(.15, .04, .66, .015), gold, sx * .42, .86, -.12); riPut(g, riSph(.06, 14), gold, sx * .42, .9, .18); }
    riPut(g, riRBox(.84, 1.7, .14, .04), dk, 0, 1.0, -.42);
    riPut(g, riRBox(.66, 1.0, .04, .03), cush, 0, 1.05, -.34);
    riPut(g, riRBox(.9, .05, .18, .015), gold, 0, 1.86, -.42);
    for (const sx of [-1, 1]) riPut(g, riRBox(.05, 1.7, .16, .012), gold, sx * .44, 1.0, -.42, 0, false);
    riPut(g, riCyl(.26, .26, .06, 40), gold, 0, 2.05, -.42).rotation.x = PI / 2;
    riPut(g, new THREE.CircleGeometry(.21, 40), riStd({ map: riArtTex('aura'), roughness: .35, emissive: 0x3a2070, envMapIntensity: .8 }), 0, 2.05, -.385, 0, false);
    const cr = riPut(g, new THREE.OctahedronGeometry(.07, 0), riMat('dCrys', () => riStd({ color: 0xc8a8ff, emissive: 0x7a4ae0, emissiveIntensity: 1, roughness: .1, metalness: .2, envMapIntensity: 1.5, flatShading: true })), 0, 2.38, -.42, 0, false);
    cr.scale.y = 1.6; WD.dyn.push(t => { cr.rotation.y = t; });
  },
  stands(o, g, w, h) {
    const wm = riMat('dWall', () => { const T = dmAshlar(); return riStd({ map: T.map, bumpMap: T.bump, bumpScale: .005, roughnessMap: T.rough, roughness: 1, envMapIntensity: .3 }); });
    const wood = mWood('#8a5a34', .6), r = mulberry(o.x * 3 + o.y), cols = DOMO_ZONES.map(z => domoCol(z.t));
    const W = w - .1, rows = Math.max(1, Math.round(h));
    for (let i = 0; i < rows; i++) {
      const zf = h / 2 - i - .5, top = .38 + i * .4;
      riPut(g, riBoxUV(new THREE.BoxGeometry(W, top, 1), W, top, 1), wm, 0, top / 2, zf);
      riPut(g, riRBox(W, .05, 1.02, .015), dmMarble(), 0, top + .025, zf, 0, false);
      for (const sx of [-1, 1]) riPut(g, riRBox(W / 2 - .55, .06, .34, .02), wood, sx * (W / 4 + .225), top + .08, zf + .18);
      for (let x = -W / 2 + .5; x < W / 2 - .3; x += .62) if (Math.abs(x) > .6 && r() < .45) riPut(g, riRBox(.36, .07, .3, .035), mFabric(cols[(r() * 6) | 0]), x + (r() - .5) * .1, top + .145, zf + .18, (r() - .5) * .3);
    }
    // escalera central
    for (let i = 0; i < rows * 2; i++) riPut(g, riRBox(.7, .2 * (i + 1), .5, .01), dmMarble(), 0, .1 * (i + 1), h / 2 - .25 - i * .5);
  },
  bench(o, g, w) {
    const W = w - .2, wood = mWood('#7a4a2c', .55), iron = dmIron();
    for (const sx of [-1, 1]) { riPut(g, riRBox(.05, .42, .42, .01), iron, sx * (W / 2 - .08), .21, 0); riPut(g, riRBox(.05, .5, .05, .01), iron, sx * (W / 2 - .08), .68, .2); }
    for (let i = 0; i < 4; i++) riPut(g, riRBox(W, .035, .09, .008), wood, 0, .44, -.15 + i * .1);
    for (let i = 0; i < 3; i++) riPut(g, riRBox(W, .08, .03, .01), wood, 0, .62 + i * .12, .21);
  },
};
