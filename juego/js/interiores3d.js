'use strict';
/* =========================================================
   INTERIORES REALISTAS
   Tu casa, Casa de Kael, Laboratorio, Santuario y Tienda se construyen con
   materiales PBR (MeshStandardMaterial + reflejos de entorno) y texturas
   procedurales: parqué, baldosas, mármol, yeso, tela, alfombras persas...
   Paredes con grosor, zócalo, friso y molduras; ventanas por las que entra
   el sol (haz de luz, mancha en el suelo y motas de polvo); lámparas reales;
   oclusión ambiental de contacto; y muebles detallados.
   La colisión y la interacción siguen siendo las de la cuadrícula del mapa.
   ========================================================= */

// ---------------------------------------------------------------- configuración por mapa
// windows: ventanas en la pared del fondo (x = centro, w = ancho)
// lamps:   k = 'pendant' (lámpara colgante), 'tube' (fluorescente), 'sconce' (aplique), 'fill' (luz sin lámpara visible)
// deco:    adornos en las paredes ('frame', 'clock', 'board', 'pilaster', 'rose', 'shelfw', 'sign')
const INT_REAL = {
  casa: {
    floor: ['wood', '#98683c'], wall: '#efe1c8', wains: '#f4ecdc', trim: '#6e4426', panel: 1,
    windows: [{ x: 6.6, w: 1.1 }],
    lamps: [{ k: 'floor', x: 2.02, z: .95, c: '#ffd9a0' }, { k: 'pendant', x: 6.5, z: 4, c: '#ffd9a0' }, { k: 'fill', x: 3, z: 5, c: '#ffe2b8', i: .55 }, { k: 'fill', x: 8.5, z: 6, c: '#ffe2b8', i: .4 }],
    deco: [{ t: 'frame', x: 1, y: 1.5, w: .66, h: .48, art: 'landscape' }, { t: 'clock', x: 4.05, y: 1.72 },
           { t: 'frame', x: 5, y: 1.72, w: .5, h: .38, art: 'flowers' },
           { t: 'frame', wall: 'L', z: 4.6, y: 1.45, w: .8, h: .56, art: 'map' }, { t: 'frame', wall: 'R', z: 4, y: 1.5, w: .56, h: .72, art: 'abstract' },
           { t: 'shelfw', wall: 'R', z: 6.2, y: 1.25 }],
    light: { sun: '#ffe0b0', sunI: .62, hemi: ['#fff1dc', '#5a4028', .42] },
  },
  casa2: {
    floor: ['wood', '#8a5a34'], wall: '#dfe8ec', wains: '#f1f5f6', trim: '#4e3e30', panel: 1,
    windows: [{ x: 4, w: 1.1 }],
    lamps: [{ k: 'floor', x: 8.05, z: .95, c: '#ffe0b0' }, { k: 'pendant', x: 4.5, z: 3, c: '#ffe0b0' }, { k: 'fill', x: 7.5, z: 5, c: '#ffe8c8', i: .5 }],
    deco: [{ t: 'frame', x: 9, y: 1.5, w: .6, h: .44, art: 'abstract' }, { t: 'clock', x: 7.6, y: 1.75 },
           { t: 'frame', wall: 'L', z: 4.5, y: 1.45, w: .7, h: .5, art: 'landscape' }, { t: 'shelfw', wall: 'R', z: 4.6, y: 1.3, trophy: 1 }],
    light: { sun: '#ffe6c0', sunI: .6, hemi: ['#f2f6ff', '#4a3a2c', .42] },
  },
  lab: {
    floor: ['tiles', '#c6ccd4', '#a9b2be', 2, '#8a929c'], wall: '#eef2f6', wains: '#dfe6ee', trim: '#3d6bb0', stripe: '#3d6bb0',
    windows: [{ x: 7, w: 2.4 }],
    lamps: [{ k: 'tube', x: 4.5, z: 4, c: '#eaf4ff' }, { k: 'tube', x: 9.5, z: 4, c: '#eaf4ff' }, { k: 'tube', x: 7, z: 7.5, c: '#eaf4ff' }],
    deco: [{ t: 'board', wall: 'R', z: 6.5, y: 1.35 }, { t: 'frame', wall: 'L', z: 7, y: 1.45, w: .7, h: .9, art: 'chart' }, { t: 'clock', x: 7, y: 2.12, s: .7 }],
    light: { sun: '#fff4e0', sunI: .5, hemi: ['#f4f8ff', '#6a7078', .38] },
  },
  santuario: {
    floor: ['marble', '#d2ccd6', '#8a7ca0'], wall: '#ece6f6', wains: '#f6f2fb', trim: '#c8a860', panel: 1,
    windows: [], rose: { x: 6, y: 1.72, r: .52 },
    lamps: [{ k: 'sconce', x: 3.4, c: '#ffcf8a' }, { k: 'sconce', x: 8.2, c: '#ffcf8a' }, { k: 'fill', x: 6, z: 6, c: '#e8dcff', i: .6 }, { k: 'fill', x: 2.5, z: 7, c: '#ffe6c8', i: .35 }],
    deco: [{ t: 'pilaster', x: 1.7 }, { t: 'pilaster', x: 10.6 }, { t: 'frame', wall: 'L', z: 4.2, y: 1.45, w: .6, h: .8, art: 'aura' }, { t: 'frame', wall: 'R', z: 6, y: 1.45, w: .6, h: .8, art: 'aura2' }],
    light: { sun: '#f4e6ff', sunI: .45, hemi: ['#f6f0ff', '#5a4a6a', .4] },
  },
  tienda: {
    floor: ['tiles', '#ddd0b6', '#9a5a3a', 2, '#8a7c6a'], wall: '#fbf3e4', wains: '#5f8f70', trim: '#3e3326', beadboard: 1,
    windows: [{ x: 2.5, w: 1.5 }],
    lamps: [{ k: 'pendant', x: 2.5, z: 3, c: '#ffd9a0' }, { k: 'pendant', x: 7.5, z: 4.4, c: '#ffd9a0' }, { k: 'fill', x: 5, z: 6, c: '#fff0d8', i: .4 }],
    deco: [{ t: 'sign', x: 4.3, y: 1.5 }, { t: 'clock', x: 5.1, y: 1.95, s: .8 }, { t: 'frame', wall: 'L', z: 5.4, y: 1.5, w: .6, h: .45, art: 'flowers' }],
    light: { sun: '#ffe6bc', sunI: .62, hemi: ['#fff6e6', '#6a4a30', .44] },
  },
};
const RI = { tex: {}, mat: {}, geo: {}, env: null, anim: [] };
const RI_WALL_H = 2.4;

// ---------------------------------------------------------------- utilidades de texturas
function riRGB(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function riHex(n) { return '#' + n.toString(16).padStart(6, '0'); }
function riCT(c, units) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (units) t.repeat.set(1 / units, 1 / units);
  t._keep = true; // no se libera al cambiar de mapa
  return t;
}
// ruido de valor continuo y repetible (tileable) en una rejilla de cx x cy celdas
function riNoise(seed, cx, cy) {
  const r = mulberry(seed), g = new Float32Array(cx * cy);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % cx) + cx) % cx, x1 = (x0 + 1) % cx, y0 = ((yi % cy) + cy) % cy, y1 = (y0 + 1) % cy;
    const a = g[y0 * cx + x0], b = g[y0 * cx + x1], c = g[y1 * cx + x0], d = g[y1 * cx + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}
// ruido fractal; u, v en [0, 1) se repiten sin costuras
function riFbm(seed, cx, cy, oct = 4) {
  const ns = []; for (let i = 0; i < oct; i++) ns.push(riNoise(seed + i * 101, cx << i, cy << i));
  return (u, v) => { let s = 0, a = .5, t = 0; for (let i = 0; i < oct; i++) { s += ns[i](u * (cx << i), v * (cy << i)) * a; t += a; a *= .5; } return s / t; };
}
// pinta tres lienzos a la vez: color, relieve (bump) y rugosidad
function riPix(S, T, fn) {
  const cc = mkCanvas(S, T), cb = mkCanvas(S, T), cr = mkCanvas(S, T);
  const xc = cc.getContext('2d'), xb = cb.getContext('2d'), xr = cr.getContext('2d');
  const ic = xc.createImageData(S, T), ib = xb.createImageData(S, T), ir = xr.createImageData(S, T);
  const o = [0, 0, 0, 0, 0], C = ic.data, Bd = ib.data, Rd = ir.data;
  for (let y = 0; y < T; y++) for (let x = 0; x < S; x++) {
    fn(x, y, o); const i = (y * S + x) * 4;
    C[i] = o[0]; C[i + 1] = o[1]; C[i + 2] = o[2]; C[i + 3] = 255;
    Bd[i] = Bd[i + 1] = Bd[i + 2] = o[3]; Bd[i + 3] = 255;
    Rd[i] = Rd[i + 1] = Rd[i + 2] = o[4]; Rd[i + 3] = 255;
  }
  xc.putImageData(ic, 0, 0); xb.putImageData(ib, 0, 0); xr.putImageData(ir, 0, 0);
  return { c: cc, b: cb, r: cr };
}
function riSet(key, cv, units) { return RI.tex[key] = { map: riCT(cv.c, units), bump: riCT(cv.b, units), rough: riCT(cv.r, units) }; }
const riCl = v => v < 0 ? 0 : v > 255 ? 255 : v;

// Parqué: tablas de 25 cm con veta, nudos, juntas y bisel. La textura cubre 4 x 4 m.
function riWoodFloor(tone) {
  const k = 'wf' + tone; if (RI.tex[k]) return RI.tex[k];
  const S = 1024, rows = 16, rh = S / rows, base = riRGB(tone), r = mulberry(77);
  const g1 = riFbm(5, 3, 48, 3), g2 = riFbm(9, 6, 6, 3);
  const segs = [];
  for (let j = 0; j < rows; j++) {
    const b0 = r() * S, bs = []; let p = 0;
    while (p < S) { bs.push({ s: p, t: .82 + r() * .32, h: (r() - .5) * .08, o: r() * 40, knot: r() < .25 ? [r(), r()] : null }); p += (1 + r() * 1.2) * S / 4; }
    for (let i = 0; i < bs.length; i++) bs[i].e = i + 1 < bs.length ? bs[i + 1].s : S;
    segs.push({ b0, bs });
  }
  const cv = riPix(S, S, (x, y, o) => {
    const j = Math.floor(y / rh), ly = y - j * rh, row = segs[j], px = (x - row.b0 + S) % S;
    let sg = row.bs[0]; for (const s of row.bs) if (px >= s.s) sg = s;
    const lx = px - sg.s, dy = Math.min(ly, rh - 1 - ly), dx = Math.min(lx, sg.e - 1 - lx), e = Math.min(dx, dy);
    if (e < 1.3) { o[0] = base[0] * .3; o[1] = base[1] * .27; o[2] = base[2] * .25; o[3] = 10; o[4] = 240; return; }
    const g = g1(x / S, y / S + sg.o / 48), n = g2(x / S, y / S);
    let fig = .5 + .5 * Math.sin((ly / rh * 4.2 + g * 6 + sg.o) * PI * 2);
    if (sg.knot) { const kx = (sg.s + sg.knot[0] * (sg.e - sg.s)), ky = rh * (.25 + sg.knot[1] * .5), d = Math.hypot((px - kx) / 2.2, ly - ky); if (d < 14) fig = .5 + .5 * Math.sin(d * .9); if (d < 4) fig = 0; }
    let v = sg.t * (.76 + .13 * fig + .2 * n);
    if (e < 5) v *= .82 + .036 * e;
    o[0] = riCl(base[0] * v * (1 + sg.h)); o[1] = riCl(base[1] * v); o[2] = riCl(base[2] * v * (1 - sg.h));
    o[3] = riCl((e < 5 ? 36 * e : 180) + 30 * g + 14 * fig); o[4] = riCl(95 + 70 * n + 30 * (1 - fig));
  });
  return riSet(k, cv, 4);
}
// Baldosas (con damero opcional o en espiga de metro). La textura cubre 2 x 2 m.
function riTiles(c1, c2, per, grout, brick) {
  const k = 'ti' + c1 + c2 + per + grout + (brick ? 'b' : ''); if (RI.tex[k]) return RI.tex[k];
  const S = 512, U = 2, tw = S / (U * per), th = brick ? tw / 2 : tw, A = riRGB(c1), B = c2 ? riRGB(c2) : A, Gc = riRGB(grout), n = riFbm(31, 8, 8, 4), gw = 2.2;
  const cv = riPix(S, S, (x, y, o) => {
    const ty = Math.floor(y / th), off = brick && ty % 2 ? tw / 2 : 0, xx = (x + off) % S, tx = Math.floor(xx / tw), lx = xx - tx * tw, ly = y - ty * th;
    const dx = Math.min(lx, tw - 1 - lx), dy = Math.min(ly, th - 1 - ly), e = Math.min(dx, dy), nz = n(x / S, y / S);
    if (e < gw) { const v = .9 + .15 * nz; o[0] = Gc[0] * v; o[1] = Gc[1] * v; o[2] = Gc[2] * v; o[3] = 30; o[4] = 235; return; }
    const C = (!brick && c2 && (tx + ty) % 2) ? B : A, hsh = (Math.sin(tx * 12.9898 + ty * 78.233) * 43758.5453) % 1, tint = .965 + Math.abs(hsh) * .07;
    let v = tint * (.97 + .06 * nz);
    if (e < gw + 4) v *= (lx < tw / 2 && ly < th / 2) ? 1.04 : .93;
    o[0] = riCl(C[0] * v); o[1] = riCl(C[1] * v); o[2] = riCl(C[2] * v);
    o[3] = riCl(e < gw + 4 ? 120 + (e - gw) * 30 : 235); o[4] = riCl(40 + 60 * nz);
  });
  return riSet(k, cv, U);
}
// Mármol pulido con vetas, en losas de 1 m. La textura cubre 2 x 2 m.
function riMarble(base, vein) {
  const k = 'mb' + base + vein; if (RI.tex[k]) return RI.tex[k];
  const S = 512, A = riRGB(base), V = riRGB(vein), f = riFbm(41, 4, 4, 5), f2 = riFbm(57, 6, 6, 4);
  const cv = riPix(S, S, (x, y, o) => {
    const u = x / S, v = y / S, a = f(u, v), b = f2(u, v);
    const t1 = Math.abs(Math.sin((u * 2 + v) * PI * 2 + a * 9)), t2 = Math.abs(Math.sin((u - v * 2) * PI * 2 + b * 12));
    const vn = Math.min(1, Math.pow(1 - t1, 12) * .85 + Math.pow(1 - t2, 30) * .55);
    const sh = .97 + .05 * b;
    let r = (A[0] + (V[0] - A[0]) * vn) * sh, g = (A[1] + (V[1] - A[1]) * vn) * sh, bl = (A[2] + (V[2] - A[2]) * vn) * sh;
    const seam = (x % 256) < 1.5 || (y % 256) < 1.5;
    if (seam) { r *= .82; g *= .82; bl *= .84; }
    o[0] = riCl(r); o[1] = riCl(g); o[2] = riCl(bl); o[3] = seam ? 60 : 200; o[4] = riCl(25 + vn * 40 + (seam ? 150 : 0));
  });
  return riSet(k, cv, 2);
}
// Yeso / pintura de pared, muy sutil. Cubre 2 x 2 m.
function riPlaster(base) {
  const k = 'pl' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 256, A = riRGB(base), f = riFbm(61, 4, 4, 5);
  const cv = riPix(S, S, (x, y, o) => { const n = f(x / S, y / S), v = .955 + .075 * n; o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = riCl(120 + 120 * n); o[4] = riCl(205 + 30 * n); });
  return riSet(k, cv, 2);
}
// Madera de mueble (veta a lo largo de X). Cubre 1 x 1 m.
function riWoodGrain(tone) {
  const k = 'wg' + tone; if (RI.tex[k]) return RI.tex[k];
  const S = 512, A = riRGB(tone), f = riFbm(71, 2, 24, 4), f2 = riFbm(73, 4, 4, 3);
  const cv = riPix(S, S, (x, y, o) => {
    const u = x / S, v = y / S, n = f(u, v), m = f2(u, v), l = .5 + .5 * Math.sin((v * 22 + n * 5) * PI * 2);
    const s = .8 + .12 * l + .14 * m;
    o[0] = riCl(A[0] * s); o[1] = riCl(A[1] * s); o[2] = riCl(A[2] * s); o[3] = riCl(140 + 60 * l); o[4] = riCl(100 + 60 * m);
  });
  return riSet(k, cv, 1);
}
// Tela tejida. Cubre 25 x 25 cm.
function riFabric(base) {
  const k = 'fb' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 256, A = riRGB(base), f = riFbm(83, 8, 8, 3);
  const cv = riPix(S, S, (x, y, o) => {
    const w = (((x >> 1) + (y >> 1)) & 1) ? .93 : 1.02, sl = .94 + .1 * f(x / S, y / S), v = w * sl;
    o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = w > 1 ? 200 : 90; o[4] = 235;
  });
  return riSet(k, cv, .25);
}
// Granito de encimera. Cubre 50 x 50 cm.
function riGranite(base) {
  const k = 'gr' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 256, A = riRGB(base), f = riFbm(91, 16, 16, 3), r = mulberry(5);
  const sp = new Float32Array(S * S); for (let i = 0; i < S * S; i++) sp[i] = r();
  const cv = riPix(S, S, (x, y, o) => {
    const n = f(x / S, y / S), s = sp[y * S + x], v = .85 + .3 * n + (s > .985 ? .6 : s < .02 ? -.35 : 0);
    o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = 200; o[4] = riCl(40 + 40 * n);
  });
  return riSet(k, cv, .5);
}

// ---------------------------------------------------------------- lienzos dibujados (cuadros, cielo, alfombras...)
function riCanvasTex(key, w, h, draw) {
  if (RI.tex[key]) return RI.tex[key];
  const c = mkCanvas(w, h), g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t._keep = true;
  return RI.tex[key] = t;
}
// Pinceladas al azar para que los cuadros parezcan óleos
function riBrush(g, w, h, seed, a = .08) {
  const r = mulberry(seed);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < .5 ? 255 : 0},${r() < .5 ? 255 : 0},${r() < .5 ? 255 : 0},${a * r()})`; g.save(); g.translate(r() * w, r() * h); g.rotate(r() * PI); g.fillRect(-6, -1, 12 + r() * 10, 2 + r() * 2); g.restore(); }
}
function riSkyTex() {
  return riCanvasTex('sky', 256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb0ec'); gr.addColorStop(.55, '#bfe0f8'); gr.addColorStop(1, '#eaf6ff');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * .78, h * .2, 2, w * .78, h * .2, 90); sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(.25, 'rgba(255,240,200,.55)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    const r = mulberry(3);
    for (let i = 0; i < 9; i++) { const cx = r() * w, cy = 30 + r() * 70; for (let k = 0; k < 7; k++) { const cg = g.createRadialGradient(cx + k * 9 - 30, cy + (r() - .5) * 8, 1, cx + k * 9 - 30, cy, 18); cg.addColorStop(0, 'rgba(255,255,255,.85)'); cg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = cg; g.fillRect(0, 0, w, h); } }
    g.fillStyle = '#86b886'; g.beginPath(); g.moveTo(0, h * .72); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * .7 - Math.sin(x * .03) * 14 - Math.sin(x * .011) * 10); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#5f9a5a'; g.beginPath(); g.moveTo(0, h * .82); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * .8 - Math.sin(x * .05 + 1) * 8); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 14; i++) { const x = r() * w, y = h * .8 + r() * 10, s = 8 + r() * 14; g.fillStyle = r() < .5 ? '#3f7a3c' : '#4a8a44'; g.beginPath(); g.arc(x, y - s, s, 0, PI * 2); g.fill(); g.fillStyle = '#5a4030'; g.fillRect(x - 1.5, y - s * .3, 3, s * .6); }
    g.fillStyle = '#f2e8d8'; for (let x = 0; x < w; x += 18) g.fillRect(x, h * .9, 4, 26); g.fillRect(0, h * .92, w, 3);
  });
}
function riArtTex(kind) {
  return riCanvasTex('art' + kind, 256, 256, (g, w, h) => {
    if (kind === 'landscape') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f6c88a'); gr.addColorStop(.5, '#f3e2c0'); gr.addColorStop(1, '#8ab0c8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff2c8'; g.beginPath(); g.arc(w * .3, h * .38, 22, 0, PI * 2); g.fill();
      g.fillStyle = '#7a86a8'; g.beginPath(); g.moveTo(0, h * .6); g.lineTo(w * .25, h * .3); g.lineTo(w * .45, h * .55); g.lineTo(w * .7, h * .25); g.lineTo(w, h * .58); g.lineTo(w, h * .65); g.lineTo(0, h * .65); g.fill();
      g.fillStyle = '#e8eef8'; g.beginPath(); g.moveTo(w * .7, h * .25); g.lineTo(w * .64, h * .33); g.lineTo(w * .76, h * .33); g.fill();
      g.fillStyle = '#4a7a5a'; g.fillRect(0, h * .63, w, h * .08); g.fillStyle = '#5a8ab0'; g.fillRect(0, h * .71, w, h);
      g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 10; i++) g.fillRect(20 + i * 22, h * .75 + (i % 3) * 12, 14, 2);
      riBrush(g, w, h, 11);
    } else if (kind === 'flowers') {
      g.fillStyle = '#3a3040'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h * .4, 10, w / 2, h * .4, 160); gr.addColorStop(0, 'rgba(120,90,70,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8b090'; g.beginPath(); g.moveTo(w * .4, h * .9); g.lineTo(w * .6, h * .9); g.lineTo(w * .58, h * .62); g.lineTo(w * .42, h * .62); g.fill();
      const r = mulberry(8); for (let i = 0; i < 14; i++) { const x = w * .5 + (r() - .5) * 130, y = h * .32 + (r() - .5) * 90; g.strokeStyle = '#4a6a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, h * .62); g.lineTo(x, y); g.stroke(); g.fillStyle = ['#e8505b', '#f6d04a', '#f4f0e8', '#e88ab0', '#d86a30'][i % 5]; for (let p = 0; p < 6; p++) { g.beginPath(); g.arc(x + Math.cos(p) * 7, y + Math.sin(p) * 7, 6, 0, PI * 2); g.fill(); } g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(x, y, 4, 0, PI * 2); g.fill(); }
      riBrush(g, w, h, 12);
    } else if (kind === 'map') {
      g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#8ab8d8'; g.fillRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#b8c890'; g.beginPath(); const r = mulberry(4); for (let i = 0; i <= 24; i++) { const a = i / 24 * PI * 2, rr = 80 + r() * 25; g.lineTo(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr * .8); } g.fill();
      g.fillStyle = '#7a9a6a'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(80 + r() * 100, 80 + r() * 100, 10 + r() * 10, 0, PI * 2); g.fill(); }
      g.fillStyle = '#9a8a7a'; g.beginPath(); g.moveTo(150, 70); g.lineTo(170, 110); g.lineTo(130, 110); g.fill();
      g.strokeStyle = '#a04030'; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.moveTo(90, 180); g.quadraticCurveTo(130, 130, 150, 95); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#a04030'; g.font = 'bold 14px serif'; g.fillText('VELORIA', 60, 200); g.fillText('X', 145, 92);
      g.strokeStyle = '#5a4a3a'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
    } else if (kind === 'abstract') {
      g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h);
      [['#d84a3a', 60, 70, 60], ['#2a5a9a', 170, 120, 75], ['#e8b030', 90, 190, 45], ['#2a2a2a', 180, 40, 20]].forEach(([c, x, y, rr]) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rr, 0, PI * 2); g.fill(); });
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(20, 230); g.bezierCurveTo(90, 120, 160, 250, 240, 140); g.stroke();
      riBrush(g, w, h, 13, .05);
    } else if (kind === 'chart') {
      g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a4a8a'; g.font = 'bold 18px sans-serif'; g.fillText('TABLA DE AFINIDADES', 22, 28);
      const cols = ['#c08c3f', '#f7d02c', '#4dc04d', '#ee8130', '#4a90e2', '#9ec8e8'];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 3 === 0 ? '#e86a6a' : (i * j) % 4 === 1 ? '#6ad08a' : '#e8e8ee'; g.fillRect(52 + j * 32, 52 + i * 30, 28, 26); }
      cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(34, 65 + i * 30, 11, 0, PI * 2); g.fill(); g.beginPath(); g.arc(66 + i * 32, 44, 9, 0, PI * 2); g.fill(); });
    } else if (kind === 'aura' || kind === 'aura2') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, kind === 'aura' ? '#3a2a6a' : '#2a3a6a'); gr.addColorStop(1, '#14102a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const cg = g.createRadialGradient(w / 2, h * .45, 4, w / 2, h * .45, 110); cg.addColorStop(0, 'rgba(220,200,255,1)'); cg.addColorStop(.3, 'rgba(160,120,255,.55)'); cg.addColorStop(1, 'rgba(80,40,160,0)'); g.fillStyle = cg; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(232,192,96,.9)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + (kind === 'aura2' ? .5 : 0); g.beginPath(); g.arc(w / 2 + Math.cos(a) * 70, h * .45 + Math.sin(a) * 70, 14, 0, PI * 2); g.stroke(); }
      g.beginPath(); g.arc(w / 2, h * .45, 70, 0, PI * 2); g.stroke();
      riBrush(g, w, h, 14, .04);
    }
  });
}
function riRugTex(col) {
  return riCanvasTex('rug' + col, 1024, 512, (g, w, h) => {
    const F = col, D = shade(col, .55), L = '#ead8b0', N = '#1e2a4a', Gd = '#c89a40';
    g.fillStyle = F; g.fillRect(0, 0, w, h);
    g.fillStyle = D; g.fillRect(0, 0, w, 46); g.fillRect(0, h - 46, w, 46); g.fillRect(0, 0, 46, h); g.fillRect(w - 46, 0, 46, h);
    g.fillStyle = L; for (let x = 0; x < w; x += 28) { [[x, 23], [x, h - 23]].forEach(([a, b]) => { g.beginPath(); g.moveTo(a, b - 10); g.lineTo(a + 10, b); g.lineTo(a, b + 10); g.lineTo(a - 10, b); g.fill(); }); }
    for (let y = 0; y < h; y += 28) { [[23, y], [w - 23, y]].forEach(([a, b]) => { g.beginPath(); g.moveTo(a, b - 10); g.lineTo(a + 10, b); g.lineTo(a, b + 10); g.lineTo(a - 10, b); g.fill(); }); }
    g.strokeStyle = Gd; g.lineWidth = 4; g.strokeRect(52, 52, w - 104, h - 104); g.strokeStyle = N; g.lineWidth = 2; g.strokeRect(60, 60, w - 120, h - 120);
    const cx = w / 2, cy = h / 2;
    [[230, 150, N], [190, 120, Gd], [150, 92, D], [100, 62, L], [50, 32, N]].forEach(([rx, ry, c]) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx - rx, cy); g.lineTo(cx, cy - ry); g.lineTo(cx + rx, cy); g.lineTo(cx, cy + ry); g.fill(); });
    [[60, 60], [w - 60, 60], [60, h - 60], [w - 60, h - 60]].forEach(([x, y]) => { g.fillStyle = N; g.beginPath(); g.arc(x, y, 70, 0, PI * 2); g.fill(); g.fillStyle = Gd; g.beginPath(); g.arc(x, y, 42, 0, PI * 2); g.fill(); g.fillStyle = D; g.beginPath(); g.arc(x, y, 20, 0, PI * 2); g.fill(); });
    g.fillStyle = L; for (let y = 110; y < h - 100; y += 44) for (let x = 120; x < w - 110; x += 56) { if (Math.abs(x - cx) / 240 + Math.abs(y - cy) / 160 < 1.05) continue; g.beginPath(); g.arc(x, y, 5, 0, PI * 2); g.fill(); g.fillRect(x - 1, y + 5, 2, 8); }
    // trama del tejido y desgaste
    const id = g.getImageData(0, 0, w, h), d = id.data, f = riFbm(101, 16, 8, 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, wv = ((x + (y >> 1)) & 3) === 0 ? .86 : 1, v = wv * (.88 + .2 * f(x / w, y / h)); d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
    g.putImageData(id, 0, 0);
  });
}
function riRunnerTex() {
  return riCanvasTex('runner', 256, 512, (g, w, h) => {
    g.fillStyle = '#5a3a9a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a2a84'; for (let y = 20; y < h; y += 40) for (let x = 40; x < w - 30; x += 44) { g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 10, y); g.lineTo(x, y + 10); g.lineTo(x - 10, y); g.fill(); }
    g.fillStyle = '#d8b060'; g.fillRect(10, 0, 8, h); g.fillRect(w - 18, 0, 8, h); g.fillRect(24, 0, 3, h); g.fillRect(w - 27, 0, 3, h);
    const id = g.getImageData(0, 0, w, h), d = id.data, f = riFbm(103, 8, 16, 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = .88 + .22 * f(x / w, y / h); d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
    g.putImageData(id, 0, 0);
  });
}
// Lienzo animado compartido (pantallas): se redibuja ~10 veces por segundo
function riAnimTex(key, w, h, draw) {
  let a = RI.anim.find(x => x.key === key);
  if (!a) { const c = mkCanvas(w, h); a = { key, c, g: c.getContext('2d'), t: new THREE.CanvasTexture(c), draw, last: -1 }; RI.anim.push(a); a.draw(a.g, w, h, 0); a.t.needsUpdate = true; }
  return a.t;
}
function riScreens(T) {
  for (const a of RI.anim) { if (T - a.last < .1) continue; a.last = T; a.draw(a.g, a.c.width, a.c.height, T); a.t.needsUpdate = true; }
}
function riDrawTV(g, w, h, T) {
  const hue = (T * 12) % 360, gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${hue},60%,45%)`); gr.addColorStop(1, `hsl(${(hue + 60) % 360},60%,25%)`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) { g.fillStyle = `hsla(${(hue + i * 50) % 360},80%,70%,.5)`; g.beginPath(); g.arc((i * 37 + T * 30) % (w + 40) - 20, h * .45 + Math.sin(T * 2 + i) * 14, 12 + i * 3, 0, PI * 2); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h - 18, w, 18); g.fillStyle = '#fff'; g.font = 'bold 10px sans-serif'; g.fillText('AURALIS TV · Auras descontroladas en toda la isla', w - ((T * 40) % (w + 260)), h - 6);
  g.fillStyle = '#e8505b'; g.fillRect(4, 4, 30, 12); g.fillStyle = '#fff'; g.font = 'bold 8px sans-serif'; g.fillText('DIRECTO', 6, 13);
}
function riDrawTerm(g, w, h, T) {
  g.fillStyle = '#0c1a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#58e0d0'; g.font = '8px monospace';
  const n = Math.floor(T * 3);
  for (let i = 0; i < 9; i++) { const k = n + i; g.globalAlpha = .5 + .5 * (i / 9); g.fillText(['> aura.scan()', 'nivel: ' + (60 + (k * 37) % 40) + '%', 'almacen: OK', 'leafu..... 12', 'bublo..... 07', 'flamiki... 09', '> sync()', 'datos recibidos', 'anomalia: Veloria'][k % 9], 4, 10 + i * 9); }
  g.globalAlpha = 1; if (Math.sin(T * 6) > 0) g.fillRect(4, h - 8, 5, 6);
  g.fillStyle = 'rgba(88,224,208,.15)'; g.fillRect(w * .62, 6, w * .34, h * .5); g.strokeStyle = '#58e0d0'; g.beginPath(); for (let x = 0; x < w * .34; x += 2) g.lineTo(w * .62 + x, 6 + h * .25 + Math.sin(x * .2 + T * 4) * h * .18); g.stroke();
}
function riDrawWave(g, w, h, T) {
  g.fillStyle = '#081a10'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,255,140,.18)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#5aff8c'; g.lineWidth = 2; g.beginPath();
  for (let x = 0; x < w; x++) g.lineTo(x, h / 2 + Math.sin(x * .09 + T * 5) * h * .22 * Math.sin(T * .7 + x * .01) + Math.sin(x * .4 + T * 11) * 3);
  g.stroke(); g.fillStyle = '#5aff8c'; g.font = '9px monospace'; g.fillText('AURA ' + (70 + Math.round(Math.sin(T) * 20)) + '%', 4, 11);
}

// ---------------------------------------------------------------- materiales
function riEnv() {
  if (RI.env) return RI.env;
  const sc = new THREE.Scene(), B = c => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 10), [B(0x8a7a66), B(0x8a7a66), B(0xd8d4cc), B(0x5a4030), B(0x9a8a76), B(0x9a8a76)]);
  sc.add(room);
  const hot = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), hot(0xfff4e0, 5)); win.position.set(-1, .4, -4.9); sc.add(win);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.4, 12, 8), hot(0xffe0b0, 6)); lamp.position.set(1.5, 1.6, 1); sc.add(lamp);
  const pm = new THREE.PMREMGenerator(renderer);
  RI.env = pm.fromScene(sc, .04).texture; pm.dispose();
  return RI.env;
}
function riStd(o) { return new THREE.MeshStandardMaterial(Object.assign({ roughness: .7, metalness: 0, envMap: riEnv(), envMapIntensity: .55 }, o)); }
function riMat(key, make) { return RI.mat[key] || (RI.mat[key] = make()); }
const mWood = (tone, r = 1) => riMat('wood' + tone + r, () => { const T = riWoodGrain(tone); return riStd({ map: T.map, bumpMap: T.bump, bumpScale: .0025, roughnessMap: T.rough, roughness: r, envMapIntensity: .5 }); });
const mPaint = (c, r = .55) => riMat('paint' + c + r, () => riStd({ color: c, roughness: r }));
const mPlastic = (c, r = .35) => riMat('pla' + c + r, () => riStd({ color: c, roughness: r, envMapIntensity: .8 }));
const mMetal = (c, r = .3) => riMat('met' + c + r, () => riStd({ color: c, roughness: r, metalness: .85, envMapIntensity: 1 }));
const mFabric = (c) => riMat('fab' + c, () => { const T = riFabric(c); return riStd({ map: T.map, bumpMap: T.bump, bumpScale: .002, roughness: .95, envMapIntensity: .25 }); });
const mGlass = (c = 0xddeeff, op = .25) => riMat('gla' + c + op, () => riStd({ color: c, roughness: .04, metalness: .1, transparent: true, opacity: op, envMapIntensity: 1.6, depthWrite: false }));
const mGlow = (c, k = 1) => riMat('glo' + c + k, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }));
const mGranite = (c) => riMat('gra' + c, () => { const T = riGranite(c); return riStd({ map: T.map, roughnessMap: T.rough, roughness: 1, envMapIntensity: 1 }); });
const mMarbleM = (a, b) => riMat('mar' + a + b, () => { const T = riMarble(a, b); return riStd({ map: T.map, roughnessMap: T.rough, roughness: 1, envMapIntensity: 1 }); });
const mCeramic = (c) => riMat('cer' + c, () => riStd({ color: c, roughness: .18, envMapIntensity: 1 }));

// ---------------------------------------------------------------- geometrías
// Caja con aristas biseladas (ExtrudeGeometry); las UV salen en metros
function riRBox(w, h, d, b = .012) {
  const k = 'rb' + [w, h, d, b].map(v => v.toFixed(3)).join(','); if (RI.geo[k]) return RI.geo[k];
  b = Math.max(0, Math.min(b, w / 2 - .001, h / 2 - .001, d / 2 - .001));
  const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const dd = Math.max(.0005, d - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, { depth: dd, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -dd / 2);
  return RI.geo[k] = g;
}
// Multiplica las UV (para que las texturas vayan en metros)
function riUV(geo, su, sv) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; }
function riBoxUV(geo, w, h, d) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const j = f * 4 + i; uv.setXY(j, uv.getX(j) * dims[f][0], uv.getY(j) * dims[f][1]); }
  return geo;
}
function riLathe(pts, seg = 24) { return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); }
function riPut(parent, geo, mat, x, y, z, ry = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const riCyl = (r1, r2, h, s = 16) => new THREE.CylinderGeometry(r1, r2, h, s);
const riSph = (r, s = 16) => new THREE.SphereGeometry(r, s, Math.max(6, s * .6 | 0));

// ---------------------------------------------------------------- habitación
function riIs(m) { return !!INT_REAL[m.id]; }
function buildRealInterior(m) {
  const C = INT_REAL[m.id], S = WD.scene, W = m.w, H = m.h, WH = RI_WALL_H;
  RI.anim = [];
  // --- suelo
  const [kind, a, b, per, grout] = C.floor;
  const FT = kind === 'wood' ? riWoodFloor(a) : kind === 'tiles' ? riTiles(a, b, per, grout) : riMarble(a, b);
  const fg = riUV(new THREE.PlaneGeometry(W, H), W, H);
  const fmat = riStd({ map: FT.map, bumpMap: FT.bump, bumpScale: kind === 'wood' ? .006 : .004, roughnessMap: FT.rough, roughness: 1, envMapIntensity: kind === 'wood' ? .35 : .35 });
  const floor = new THREE.Mesh(fg, fmat); floor.rotation.x = -PI / 2; floor.position.set(W / 2 - .5, 0, H / 2 - .5); floor.receiveShadow = true; S.add(floor);
  // --- paredes con grosor; la cara superior se pinta oscura, como un corte de maqueta
  const PT = riPlaster(C.wall);
  const wmat = riStd({ map: PT.map, bumpMap: PT.bump, bumpScale: .003, roughnessMap: PT.rough, roughness: 1, envMapIntensity: .3 });
  const cut = mPaint('#2c2622', .9);
  const wall = (w, h, d, x, y, z) => { const g = riBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d); const mm = new THREE.Mesh(g, [wmat, wmat, cut, wmat, wmat, wmat]); mm.position.set(x, y, z); mm.receiveShadow = true; S.add(mm); return mm; };
  wall(W, WH, 1, (W - 1) / 2, WH / 2, 0);                         // fondo
  wall(1, WH, H - 1, 0, WH / 2, (H - 2) / 2);                     // izquierda
  wall(1, WH, H - 1, W - 1, WH / 2, (H - 2) / 2);                 // derecha
  // pared delantera baja, con hueco en la puerta
  let run = null;
  for (let x = 0; x <= W; x++) {
    const door = x < W && m.grid[H - 1][x] === 'D';
    if (x < W && !door) { if (run === null) run = x; continue; }
    if (run !== null) { const n = x - run; wall(n, .3, 1, run + (n - 1) / 2, .15, H - 1); run = null; }
    if (door) riDoorMat(S, x, H - 1);
  }
  // --- zócalo, friso, moldura del techo
  const trim = mWood(C.trim, .8), wains = C.beadboard ? mPaint(C.wains, .5) : mPaint(C.wains, .45);
  const runs = [
    { x: (W - 1) / 2, z: .5, len: W - 2, ry: 0 },                    // fondo (mira a +Z)
    { x: .5, z: H / 2 - .5, len: H - 2, ry: PI / 2 },                // izquierda (mira a +X)
    { x: W - 1.5, z: H / 2 - .5, len: H - 2, ry: -PI / 2 },          // derecha (mira a -X)
  ];
  for (const r of runs) {
    const g = new THREE.Group(); g.position.set(r.x, 0, r.z); g.rotation.y = r.ry; S.add(g);
    if (C.stripe) {
      riPut(g, riRBox(r.len, .1, .02, .004), mPaint(C.stripe, .4), 0, 1.0, .01, 0, false);
      riPut(g, riRBox(r.len, .03, .02, .004), mPaint('#8ab0e0', .4), 0, 1.09, .01, 0, false);
    } else {
      riPut(g, riRBox(r.len, .86, .02, .004), wains, 0, .45, .01, 0, false);
      if (C.panel) for (let p = -r.len / 2 + .35; p < r.len / 2 - .2; p += .62) riPut(g, riRBox(.46, .52, .012, .006), wains, p + .23, .5, .022, 0, false);
      if (C.beadboard) for (let p = -r.len / 2 + .05; p < r.len / 2; p += .09) riPut(g, riRBox(.008, .78, .006, .002), mPaint(shade(C.wains, .8), .5), p, .48, .022, 0, false);
      riPut(g, riRBox(r.len, .05, .05, .012), trim, 0, .9, .022, 0, false);           // moldura del friso
    }
    riPut(g, riRBox(r.len, .12, .03, .006), trim, 0, .06, .015, 0, false);            // rodapié
    riPut(g, riRBox(r.len, .07, .07, .015), mPaint(shade(C.wall, 1.03), .6), 0, WH - .035, .03, 0, false); // moldura alta
  }
  // --- ventanas
  for (const w of C.windows || []) riWindow(S, w.x, w.w, C);
  if (C.rose) riRose(S, C.rose);
  // --- lámparas
  for (const l of C.lamps || []) riLamp(S, l, C);
  // --- adornos
  for (const d of C.deco || []) riDeco(S, d, m, C);
  // --- alfombra del santuario sobre las casillas '~'
  let mn = null, mx = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.grid[y][x] === '~') { mn = mn || [x, y]; mn = [Math.min(mn[0], x), Math.min(mn[1], y)]; mx = mx ? [Math.max(mx[0], x), Math.max(mx[1], y)] : [x, y]; }
  if (mn) {
    const rw = mx[0] - mn[0] + 1 - .1, rh = mx[1] - mn[1] + 1 + .4;
    const rr = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), riStd({ map: riRunnerTex(), roughness: .95, envMapIntensity: .2 }));
    rr.rotation.x = -PI / 2; rr.position.set((mn[0] + mx[0]) / 2, .008, (mn[1] + mx[1]) / 2 + .2); rr.receiveShadow = true; S.add(rr);
  }
  // --- pantallas animadas
  WD.dyn.push(t => riScreens(t));
}
// Sombras de contacto (oclusión ambiental) junto a paredes y bajo los muebles. Se llama cuando ya están los objetos.
function finishRealInterior(m) {
  const W = m.w, H = m.h, k = 32, c = mkCanvas(W * k, H * k), g = c.getContext('2d');
  const box = (x0, y0, w, h) => g.fillRect(x0 * k, y0 * k, w * k, h * k);
  const walls = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.grid[y][x] === '#') walls.push([x - .5, y - .5]);
  const obs = WD.objs.filter(o => o.block !== false && o.type !== 'item' && o.type !== 'poster');
  const ofs = .5; // las casillas van de -0.5 a +0.5 alrededor de su centro; el lienzo empieza en -0.5
  g.translate(ofs * k, ofs * k);
  g.filter = 'blur(16px)'; g.fillStyle = 'rgba(0,0,0,.55)'; walls.forEach(([x, y]) => box(x, y, 1, 1));
  g.filter = 'blur(12px)'; g.fillStyle = 'rgba(0,0,0,.5)'; obs.forEach(o => box(o.x - .5 + .04, o.y - .5 + .04, (o.w || 1) - .08, (o.h || 1) - .08));
  g.filter = 'blur(4px)'; g.fillStyle = 'rgba(0,0,0,.35)'; obs.forEach(o => box(o.x - .5 + .1, o.y - .5 + .1, (o.w || 1) - .2, (o.h || 1) - .2));
  const t = new THREE.CanvasTexture(c);
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 }));
  ao.rotation.x = -PI / 2; ao.position.set(W / 2 - .5, .004, H / 2 - .5); ao.renderOrder = -1; WD.scene.add(ao);
}

// Luces de la habitación: sol por la ventana, cielo/suelo y lámparas
function riLights(m) {
  const C = INT_REAL[m.id], L = C.light;
  WD.hemi.color.set(L.hemi[0]); WD.hemi.groundColor.set(L.hemi[1]); WD.hemi.intensity = L.hemi[2];
  WD.sun.color.set(L.sun); WD.sun.intensity = L.sunI;
  WD.sunOff = [-3.5, 9, -6]; // el sol entra desde el fondo (por las ventanas) y proyecta las sombras hacia la cámara
  Object.assign(WD.sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); WD.sun.shadow.camera.updateProjectionMatrix();
  WD.sun.shadow.bias = -.0006; WD.sun.shadow.normalBias = .03;
}

// ---------------------------------------------------------------- piezas de la habitación
function riDoorMat(S, x, z) {
  riPut(S, riRBox(.86, .02, .5, .008), mFabric('#6a4030'), x, .01, z - .28, 0, false);
  riPut(S, riRBox(.7, .021, .36, .006), mFabric('#8a5a3a'), x, .012, z - .28, 0, false);
  riPut(S, riRBox(1, .02, .12, .006), mWood('#6a4a30', .7), x, .01, z + .02, 0, false);
}
function riWindow(S, x, w, C) {
  const g = new THREE.Group(); g.position.set(x, 0, .5); S.add(g);
  const yb = .95, yt = 1.95, hh = yt - yb, yc = (yb + yt) / 2, fr = mPaint('#f4f2ee', .35);
  // cristal con el paisaje y reflejo
  riPut(g, new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: riSkyTex(), color: new THREE.Color(1.12, 1.1, 1.05), toneMapped: false }), 0, yc, .01, 0, false);
  riPut(g, new THREE.PlaneGeometry(w, hh), mGlass(0xffffff, .12), 0, yc, .03, 0, false);
  // marco, parteluces y alféizar
  riPut(g, riRBox(w + .14, .07, .08, .012), fr, 0, yt + .035, .04);
  riPut(g, riRBox(.07, hh + .14, .08, .012), fr, -w / 2 - .035, yc, .04);
  riPut(g, riRBox(.07, hh + .14, .08, .012), fr, w / 2 + .035, yc, .04);
  riPut(g, riRBox(w + .26, .05, .2, .012), fr, 0, yb - .03, .09);
  riPut(g, riRBox(.035, hh, .04, .006), fr, 0, yc, .035);
  riPut(g, riRBox(w, .035, .04, .006), fr, 0, yc + hh * .12, .035);
  // cortinas con pliegues y barra
  const cur = riMat('curt' + C.wall, () => { const T = riFabric(shade(C.trim === '#3d6bb0' ? '#dfe8f4' : '#f0e2c8', 1)); return riStd({ map: T.map, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .2 }); });
  for (const s of [-1, 1]) {
    const cw = .34, ch = 1.62, geo = new THREE.PlaneGeometry(cw, ch, 24, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i); p.setZ(i, Math.sin((px / cw + .5) * PI * 7) * .03 + .03); }
    geo.computeVertexNormals(); riUV(geo, cw, ch);
    riPut(g, geo, cur, s * (w / 2 + .2), 1.36, .1, 0, true);
  }
  riPut(g, riCyl(.014, .014, w + .9, 8), mMetal('#8a7a60', .35), 0, 2.2, .12, 0, false).rotation.z = PI / 2;
  for (const s of [-1, 1]) riPut(g, riSph(.03, 10), mMetal('#8a7a60', .35), s * (w / 2 + .45), 2.2, .12, 0, false);
  // haz de luz que entra, mancha en el suelo y motas de polvo
  riShaft(S, x, w, yb, yt);
}
function riShaftTex() {
  return riCanvasTex('shaft', 64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,244,214,.9)'); gr.addColorStop(1, 'rgba(255,244,214,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = mulberry(2); for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(255,255,255,${.1 + r() * .15})`; g.fillRect(r() * w, 0, 2 + r() * 4, h); } });
}
function riPatchTex() {
  return riCanvasTex('patch', 128, 128, (g, w, h) => { g.filter = 'blur(5px)'; g.fillStyle = 'rgba(255,240,205,.95)'; g.fillRect(12, 12, w - 24, h - 24); g.filter = 'none'; g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(2px)'; g.fillStyle = 'rgba(0,0,0,1)'; g.fillRect(w / 2 - 3, 8, 6, h - 16); g.fillRect(8, h * .4, w - 16, 5); });
}
function riShaft(S, x, w, yb, yt) {
  const d = new THREE.Vector3(3.5, -9, 6).normalize(), hit = y => ({ dx: -d.x / d.y * y, dz: -d.z / d.y * y });
  const top = hit(yt), bot = hit(yb), z0 = .55;
  const mat = new THREE.MeshBasicMaterial({ map: riShaftTex(), transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const quad = (y0, dx, dz) => {
    const geo = new THREE.BufferGeometry();
    const v = new Float32Array([x - w / 2, y0, z0, x + w / 2, y0, z0, x - w / 2 + dx, 0, z0 + dz, x + w / 2 + dx, 0, z0 + dz]);
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]), 2)); geo.setIndex([0, 2, 1, 1, 2, 3]);
    const mm = new THREE.Mesh(geo, mat); mm.renderOrder = 5; S.add(mm);
  };
  quad(yt, top.dx, top.dz); quad(yb, bot.dx, bot.dz);
  // mancha de sol en el suelo
  const pw = w, pd = top.dz - bot.dz, pm = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), new THREE.MeshBasicMaterial({ map: riPatchTex(), transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  pm.rotation.x = -PI / 2; pm.position.set(x + (top.dx + bot.dx) / 2, .006, z0 + (top.dz + bot.dz) / 2); pm.renderOrder = 4; S.add(pm);
  // motas de polvo flotando en el haz
  if (!OPT.particles) return;
  const n = 46, pos = new Float32Array(n * 3), ph = [];
  for (let i = 0; i < n; i++) { ph.push(Math.random()); pos[i * 3] = 0; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .025, color: 0xfff0d0, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false; S.add(pts);
  const seeds = ph.map(() => [Math.random(), Math.random(), Math.random()]);
  WD.dyn.push(t => {
    for (let i = 0; i < n; i++) {
      const [a, b, c] = seeds[i], k = (a + t * .02 * (.5 + c)) % 1, y = yb + (yt - yb) * b - k * 1.2;
      const yy = Math.max(.1, y), s = (yt - yy) / (yt - .0001);
      pos[i * 3] = x + (c - .5) * w + (-d.x / d.y) * (yt - yy) * .0 + Math.sin(t * .3 + i) * .05 + top.dx * (1 - yy / yt);
      pos[i * 3 + 1] = yy; pos[i * 3 + 2] = z0 + top.dz * (1 - yy / yt) * .9 + Math.cos(t * .25 + i) * .05 + s * 0;
    }
    geo.attributes.position.needsUpdate = true;
  });
}
// Rosetón de vidriera (santuario)
function riRose(S, r) {
  const g = new THREE.Group(); g.position.set(r.x, r.y, .5); S.add(g);
  const t = riCanvasTex('rose', 256, 256, (x, w, h) => {
    const c = w / 2; x.fillStyle = '#1a1030'; x.fillRect(0, 0, w, h);
    const cols = ['#b08aff', '#58e0d0', '#f6d04a', '#e8505b', '#4a90e2', '#7af07a'];
    for (let i = 0; i < 12; i++) { x.fillStyle = cols[i % 6]; x.beginPath(); x.moveTo(c, c); x.arc(c, c, 118, i / 12 * PI * 2, (i + 1) / 12 * PI * 2); x.fill(); }
    x.fillStyle = '#f4ecff'; x.beginPath(); x.arc(c, c, 40, 0, PI * 2); x.fill(); x.fillStyle = '#c8a8ff'; x.beginPath(); x.arc(c, c, 26, 0, PI * 2); x.fill();
    x.strokeStyle = '#2a2030'; x.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; x.beginPath(); x.moveTo(c + Math.cos(a) * 40, c + Math.sin(a) * 40); x.lineTo(c + Math.cos(a) * 120, c + Math.sin(a) * 120); x.stroke(); }
    x.beginPath(); x.arc(c, c, 40, 0, PI * 2); x.stroke(); x.beginPath(); x.arc(c, c, 80, 0, PI * 2); x.stroke(); x.beginPath(); x.arc(c, c, 120, 0, PI * 2); x.stroke();
  });
  riPut(g, new THREE.CircleGeometry(r.r, 48), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.2, 1.3), toneMapped: false }), 0, 0, .01, 0, false);
  const ring = riPut(g, new THREE.TorusGeometry(r.r + .02, .045, 10, 48), mMetal('#c8a860', .3), 0, 0, .03, 0, false);
  const l = new THREE.PointLight(0xc8a8ff, .9, 6, 2); l.position.set(0, -.2, .8); g.add(l);
  riShaft(S, r.x, r.r * 1.4, r.y - r.r * .8, r.y + r.r * .8);
  WD.dyn.push(t2 => { l.intensity = .8 + Math.sin(t2 * 1.3) * .12; });
}
function riLamp(S, l, C) {
  const c = new THREE.Color(l.c);
  if (l.k === 'fill') { const p = new THREE.PointLight(c, l.i || .5, 7, 2); p.position.set(l.x, 2.2, l.z); S.add(p); return; }
  // Sin techo, una lámpara colgante o un fluorescente taparían a los personajes: solo se pone su luz
  if (l.k === 'pendant' || l.k === 'tube') { const p = new THREE.PointLight(c, l.k === 'tube' ? .85 : .95, 8, 2); p.position.set(l.x, 2.1, l.z); S.add(p); return; }
  if (l.k === 'floor') {
    const g = new THREE.Group(); g.position.set(l.x, 0, l.z); S.add(g); const brass = mMetal('#b89a60', .3);
    riPut(g, riCyl(.13, .15, .03, 24), brass, 0, .015, 0);
    riPut(g, riCyl(.012, .012, 1.45, 8), brass, 0, .74, 0);
    riPut(g, riLathe([[.12, 0], [.2, -.28], [.205, -.29]], 28), riMat('shadeF', () => riStd({ color: 0xf4e8d0, roughness: .8, side: THREE.DoubleSide, emissive: 0x6a5030 })), 0, 1.7, 0, 0, false);
    riPut(g, riSph(.04, 12), mGlow(0xfff0d0, 1.6), 0, 1.52, 0, 0, false);
    const p = new THREE.PointLight(c, .75, 5, 2); p.position.y = 1.45; g.add(p);
    return;
  }
  if (l.k === 'pendant_old') {
    const g = new THREE.Group(); g.position.set(l.x, 0, l.z); S.add(g);
    riPut(g, riCyl(.006, .006, .9, 6), mPaint('#222', .5), 0, 2.45, 0, 0, false);
    const shade = riLathe([[.03, 0], [.05, -.02], [.12, -.1], [.2, -.2], [.205, -.205]], 28);
    riPut(g, shade, riMat('shadeL', () => riStd({ color: 0x2e4a3a, roughness: .45, metalness: .4, side: THREE.DoubleSide })), 0, 2.0, 0, 0, false);
    riPut(g, riSph(.045, 12), mGlow(0xfff0d0, 1.6), 0, 1.85, 0, 0, false);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: c, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(.7, .7, 1); halo.position.y = 1.83; g.add(halo);
    const p = new THREE.PointLight(c, 1.05, 7.5, 2); p.position.y = 1.78; g.add(p);
    return;
  }
  if (l.k === 'tube') {
    const g = new THREE.Group(); g.position.set(l.x, 2.25, l.z); S.add(g);
    for (const s of [-1, 1]) riPut(g, riCyl(.004, .004, .45, 4), mMetal('#888', .4), s * .7, .25, 0, 0, false);
    riPut(g, riRBox(1.6, .05, .18, .01), mPaint('#e8ecf0', .4), 0, 0, 0, 0, false);
    riPut(g, riRBox(1.5, .012, .12, .004), mGlow(0xeaf4ff, 1.4), 0, -.03, 0, 0, false);
    const p = new THREE.PointLight(c, .95, 8, 2); p.position.y = -.15; g.add(p);
    return;
  }
  if (l.k === 'sconce') {
    const g = new THREE.Group(); g.position.set(l.x, 1.5, .5); S.add(g);
    riPut(g, riRBox(.1, .16, .03, .008), mMetal('#c8a860', .3), 0, 0, .015, 0, false);
    riPut(g, riCyl(.012, .012, .14, 6), mMetal('#c8a860', .3), 0, .02, .08, 0, false).rotation.x = PI / 2;
    riPut(g, riCyl(.05, .035, .025, 14), mMetal('#c8a860', .3), 0, .04, .15, 0, false);
    riPut(g, riCyl(.022, .022, .12, 12), mPaint('#f6efe0', .6), 0, .11, .15, 0, false);
    const fl = riPut(g, new THREE.ConeGeometry(.014, .05, 8), mGlow(0xffc070, 1.5), 0, .2, .15, 0, false);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: c, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(.45, .45, 1); halo.position.set(0, .2, .15); g.add(halo);
    const p = new THREE.PointLight(c, .55, 4, 2); p.position.set(0, .25, .3); g.add(p);
    WD.dyn.push(t => { const f = 1 + Math.sin(t * 13 + l.x) * .06 + Math.sin(t * 23) * .04; fl.scale.set(1, f, 1); p.intensity = .5 * f; halo.material.opacity = .55 * f; });
  }
}
function riHaloTex() {
  return riCanvasTex('halo', 64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.2, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
// Coloca un grupo pegado a una pared: 'B' fondo, 'L' izquierda, 'R' derecha
function riOnWall(S, d, m) {
  const g = new THREE.Group();
  if (d.wall === 'L') { g.position.set(.5, d.y || 0, d.z); g.rotation.y = PI / 2; }
  else if (d.wall === 'R') { g.position.set(m.w - 1.5, d.y || 0, d.z); g.rotation.y = -PI / 2; }
  else g.position.set(d.x, d.y || 0, .5);
  S.add(g); return g;
}
function riDeco(S, d, m, C) {
  const g = riOnWall(S, d, m);
  if (d.t === 'frame') {
    const fw = d.w, fh = d.h, fm = d.art === 'aura' || d.art === 'aura2' ? mMetal('#c8a860', .3) : mWood('#4a3020', .6);
    riPut(g, riRBox(fw + .08, fh + .08, .035, .01), fm, 0, 0, .02, 0, false);
    riPut(g, riRBox(fw - .02, fh - .02, .01, .002), mPaint('#f4efe4', .8), 0, 0, .038, 0, false);
    riPut(g, new THREE.PlaneGeometry(fw - .08, fh - .08), riStd({ map: riArtTex(d.art), roughness: .6, envMapIntensity: .3 }), 0, 0, .044, 0, false);
    riPut(g, new THREE.PlaneGeometry(fw - .08, fh - .08), mGlass(0xffffff, .07), 0, 0, .047, 0, false);
  } else if (d.t === 'clock') {
    const s = d.s || 1;
    riPut(g, riCyl(.17 * s, .17 * s, .04, 32), mWood('#4a3020', .5), 0, 0, .02, 0, false).rotation.x = PI / 2;
    const face = riCanvasTex('clock', 128, 128, (x, w, h) => { x.fillStyle = '#f8f4ea'; x.beginPath(); x.arc(64, 64, 62, 0, PI * 2); x.fill(); x.fillStyle = '#2a2a2a'; x.font = 'bold 15px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * PI * 2 - PI / 2; x.fillText(String(i), 64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); } for (let i = 0; i < 60; i++) { const a = i / 60 * PI * 2; x.fillRect(64 + Math.cos(a) * 58 - 1, 64 + Math.sin(a) * 58 - 1, i % 5 ? 1.5 : 3, i % 5 ? 1.5 : 3); } });
    riPut(g, new THREE.CircleGeometry(.15 * s, 32), riStd({ map: face, roughness: .5 }), 0, 0, .042, 0, false);
    riPut(g, new THREE.CircleGeometry(.15 * s, 32), mGlass(0xffffff, .1), 0, 0, .05, 0, false);
    const hand = (len, wd, z) => { const p = new THREE.Group(); p.position.z = z; g.add(p); riPut(p, riRBox(wd, len, .004, .001), mPaint('#1a1a1a', .4), 0, len / 2 - .015, 0, 0, false); return p; };
    const hh = hand(.08 * s, .012 * s, .045), mh = hand(.12 * s, .008 * s, .047), sh = hand(.13 * s, .003 * s, .049);
    sh.children[0].material = mPaint('#c83a2a', .4);
    WD.dyn.push(() => { const n = new Date(), sec = n.getSeconds() + n.getMilliseconds() / 1000, mi = n.getMinutes() + sec / 60, ho = (n.getHours() % 12) + mi / 60; sh.rotation.z = -sec / 60 * PI * 2; mh.rotation.z = -mi / 60 * PI * 2; hh.rotation.z = -ho / 12 * PI * 2; });
  } else if (d.t === 'board') {
    const bt = riCanvasTex('wboard', 512, 256, (x, w, h) => { x.fillStyle = '#fbfcfd'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2a4a8a'; x.fillStyle = '#2a4a8a'; x.lineWidth = 3; x.font = '26px "Comic Sans MS", cursive'; x.fillText('Aura = m · c²  ?', 30, 50); x.fillText('Despertar: Nv 16', 30, 95); x.strokeStyle = '#c83a3a'; x.beginPath(); x.moveTo(30, 200); for (let i = 0; i < 40; i++) x.lineTo(30 + i * 10, 200 - Math.pow(i / 40, 2) * 120 + Math.sin(i) * 4); x.stroke(); x.fillStyle = '#c83a3a'; x.fillText('↑ ¡anomalía!', 300, 90); x.strokeStyle = '#2a8a4a'; x.beginPath(); x.arc(400, 190, 40, 0, PI * 2); x.stroke(); });
    riPut(g, riRBox(1.5, .9, .03, .01), mMetal('#b8bec6', .3), 0, 0, .015, 0, false);
    riPut(g, new THREE.PlaneGeometry(1.42, .82), riStd({ map: bt, roughness: .15, envMapIntensity: .8 }), 0, 0, .032, 0, false);
    riPut(g, riRBox(1.3, .03, .06, .008), mMetal('#b8bec6', .3), 0, -.47, .04, 0, false);
    [[0xc83a3a, -.3], [0x2a4a8a, -.2], [0x2a8a4a, -.1]].forEach(([c, x]) => riPut(g, riCyl(.008, .008, .1, 8), mPlastic(c), x, -.44, .05, 0, false).rotation.z = PI / 2);
  } else if (d.t === 'pilaster') {
    const pm = mPaint('#f8f4ff', .4), gold = mMetal('#c8a860', .3);
    riPut(g, riRBox(.32, RI_WALL_H - .3, .1, .01), pm, 0, RI_WALL_H / 2 - .05, .05, 0, false);
    for (let i = -1; i <= 1; i++) riPut(g, riRBox(.035, RI_WALL_H - .6, .02, .006), mPaint('#e8e0f4', .4), i * .08, RI_WALL_H / 2 - .05, .1, 0, false);
    riPut(g, riRBox(.42, .14, .16, .02), pm, 0, .07, .08, 0, false); riPut(g, riRBox(.4, .04, .15, .01), gold, 0, .16, .08, 0, false);
    riPut(g, riRBox(.44, .16, .17, .02), pm, 0, RI_WALL_H - .2, .085, 0, false); riPut(g, riRBox(.42, .035, .16, .008), gold, 0, RI_WALL_H - .3, .085, 0, false);
  } else if (d.t === 'shelfw') {
    riPut(g, riRBox(.8, .035, .22, .008), mWood('#6a4a30', .6), 0, 0, .11, 0, true);
    for (const s of [-1, 1]) riPut(g, riRBox(.025, .12, .16, .004), mMetal('#333', .5), s * .3, -.07, .08, 0, false);
    if (d.trophy) {
      riPut(g, riCyl(.035, .045, .05, 12), mWood('#3a2a1a', .5), -.2, .045, .1); riPut(g, riLathe([[0, 0], [.015, 0], [.015, .04], [.05, .09], [.055, .14], [0, .14]], 16), mMetal('#e8c060', .2), -.2, .07, .1);
      riPut(g, riCyl(.03, .04, .04, 12), mWood('#3a2a1a', .5), .05, .04, .1); riPut(g, riSph(.04, 12), mMetal('#c8ccd4', .2), .05, .1, .1);
      riPut(g, riRBox(.12, .16, .015, .004), mWood('#4a3020', .5), .26, .1, .05).rotation.x = -.15;
    } else {
      riPut(g, riLathe([[0, 0], [.04, 0], [.05, .03], [.035, .12], [.02, .15], [0, .15]], 16), mCeramic('#4a7a9a'), -.25, .018, .1);
      [['#7a2a2a', .04], ['#2a4a7a', .03], ['#c8a050', .035]].forEach(([c, wv], i) => riPut(g, riRBox(wv, .2 - i * .02, .15, .004), mPaint(c, .6), -.05 + i * .045, .118 - i * .01, .11));
      riPut(g, riCyl(.05, .04, .08, 14), mCeramic('#e8e0d0'), .25, .058, .1); riPut(g, riSph(.07, 10), riMat('leafm', () => riStd({ color: 0x4a8a44, roughness: .6 })), .25, .14, .1).scale.set(1, .7, 1);
    }
  } else if (d.t === 'sign') {
    const st = riCanvasTex('chalk', 256, 192, (x, w, h) => { x.fillStyle = '#23302a'; x.fillRect(0, 0, w, h); const f = '"Comic Sans MS", cursive'; x.fillStyle = '#f4f0e0'; x.font = 'bold 26px ' + f; x.textAlign = 'center'; x.fillText('OFERTAS', w / 2, 36); x.font = '18px ' + f; x.textAlign = 'left'; x.fillText('Poción ........ 300', 18, 78); x.fillText('Auraball ...... 200', 18, 108); x.fillText('Baya Aural .... 100', 18, 138); x.fillStyle = '#f6d04a'; x.fillText('¡Aura Prisma!', 18, 172); });
    riPut(g, riRBox(.86, .66, .035, .01), mWood('#6a4a30', .6), 0, 0, .02, 0, false);
    riPut(g, new THREE.PlaneGeometry(.76, .56), riStd({ map: st, roughness: .9, envMapIntensity: .1 }), 0, 0, .04, 0, false);
  }
}

// ---------------------------------------------------------------- muebles
// Devuelve true si el objeto se ha construido aquí (si no, world.js usa el de siempre)
function furnishReal(o, g) {
  const f = RI_FURN[o.type]; if (!f) return false;
  f(o, g, o.w || 1, o.h || 1, WD.map.id); return true;
}
const RI_BOOKS = ['#7a2a2a', '#2a4a7a', '#2f5a3a', '#c8a050', '#5a3a6a', '#a85a2a', '#e8e0d0', '#3a3a3a', '#8a6a4a', '#6a8aa8', '#9a3a4a', '#3a6a6a'];
function riBooks(g, list) {
  if (!list.length) return;
  const im = new THREE.InstancedMesh(riRBox(1, 1, 1, .06), riMat('books', () => riStd({ color: 0xffffff, roughness: .6, envMapIntensity: .4 })), list.length), d = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((b, i) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, 0, b.rz || 0); d.scale.set(b.w, b.h, b.d); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.set(b.c)); });
  im.castShadow = true; im.receiveShadow = true; g.add(im);
}
const RI_FURN = {
  bed(o, g, w, h) {
    const L = h - .1, Wd = .96, wd = mWood('#7a4a2c', .7), col = riHex(o.col || 0x4a7aa8);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riRBox(.07, .14, .07, .01), wd, x * (Wd / 2 - .04), .07, z * (L / 2 - .04));
    riPut(g, riRBox(Wd, .18, L, .02), wd, 0, .21, 0);
    riPut(g, riRBox(Wd + .06, 1.0, .07, .025), wd, 0, .5, -L / 2 + .03);
    riPut(g, riRBox(Wd - .16, .5, .02, .012), mWood('#8a5a3a', .6), 0, .66, -L / 2 + .075);
    riPut(g, riRBox(Wd + .06, .52, .06, .02), wd, 0, .26, L / 2 - .03);
    riPut(g, riRBox(Wd - .08, .2, L - .16, .06), mFabric('#f4f1ea'), 0, .4, .02);
    const dz = L * .64;
    riPut(g, riRBox(Wd - .02, .1, dz, .045), mFabric(col), 0, .53, L / 2 - .08 - dz / 2);
    for (const s of [-1, 1]) riPut(g, riRBox(.035, .22, dz, .015), mFabric(col), s * (Wd / 2 - .005), .43, L / 2 - .08 - dz / 2);
    riPut(g, riRBox(Wd - .02, .03, .16, .014), mFabric('#f8f6f0'), 0, .585, L / 2 - .08 - dz);
    riPut(g, riRBox(Wd + .02, .025, .3, .01), mFabric(shade(col, .65)), 0, .595, L / 2 - .3);
    for (const s of [-1, 1]) riPut(g, riSph(1, 18), mFabric('#fbfaf6'), s * .22, .56, -L / 2 + .26).scale.set(.2, .07, .13);
    riPut(g, riSph(1, 14), mFabric(shade(col, 1.15)), .05, .6, -L / 2 + .42).scale.set(.13, .1, .05);
  },
  shelf(o, g, w, h, map) {
    if (o.goods) return RI_FURN.goods(o, g, w, h, map);
    const W = .9, Ht = 1.82, D = .36, z0 = -.5 + D / 2 + .02, wd = mWood('#6a4228', .65), r = mulberry(o.x * 31 + o.y * 7 + 3);
    for (const s of [-1, 1]) riPut(g, riRBox(.03, Ht, D, .006), wd, s * (W / 2 - .015), Ht / 2, z0);
    riPut(g, riRBox(W + .03, .035, D + .02, .008), wd, 0, Ht - .017, z0 + .005);
    riPut(g, riRBox(W, .08, D, .006), wd, 0, .04, z0);
    riPut(g, riRBox(W - .04, Ht - .1, .012, .002), mWood('#5a3820', .7), 0, Ht / 2, z0 - D / 2 + .008);
    const levels = [.08, .44, .8, 1.16, 1.5, Ht - .035];
    for (let i = 1; i < levels.length - 1; i++) riPut(g, riRBox(W - .06, .025, D - .02, .005), wd, 0, levels[i], z0);
    const books = [];
    for (let i = 0; i < levels.length - 1; i++) {
      const y0 = levels[i] + (i === 0 ? .0 : .0125), cap = levels[i + 1] - y0 - .04; let x = -W / 2 + .045;
      const deco = r() < .3 ? -W / 2 + .1 + r() * (W - .3) : null;
      while (x < W / 2 - .06) {
        if (deco !== null && Math.abs(x - deco) < .08) {
          if (r() < .5) riPut(g, riLathe([[0, 0], [.035, 0], [.045, .04], [.03, .12], [.018, .15], [0, .15]], 16), mCeramic(['#4a7a9a', '#c8644a', '#e8e0d0'][i % 3]), x + .05, y0, z0 + .02);
          else riPut(g, riSph(.05, 14), mPaint('#4a8ab0', .4), x + .05, y0 + .05, z0 + .02);
          x += .13; continue;
        }
        const bw = .022 + r() * .035, bh = Math.min(cap, .17 + r() * .14), bd = .18 + r() * .08, lean = r() < .07 && x < W / 2 - .15;
        if (r() < .06) { // libros tumbados
          for (let k = 0; k < 3; k++) books.push({ x: x + .09, y: y0 + .018 + k * .036, z: z0 + .02, w: .2, h: .034, d: .22 - k * .02, c: RI_BOOKS[(r() * RI_BOOKS.length) | 0] });
          x += .2; continue;
        }
        books.push({ x: x + bw / 2 + (lean ? .04 : 0), y: y0 + bh / 2 - (lean ? .01 : 0), z: z0 + .03 - (bd - .2) / 2, w: bw, h: bh, d: bd, rz: lean ? -.32 : 0, c: shade(RI_BOOKS[(r() * RI_BOOKS.length) | 0], .85 + r() * .3) });
        x += bw + .002 + (lean ? .08 : 0);
      }
    }
    riBooks(g, books);
    riPut(g, riCyl(.05, .04, .1, 14), mCeramic('#e8e0d0'), .25, Ht + .05, z0);
    riPut(g, riSph(.09, 10), riMat('leafm', () => riStd({ color: 0x4a8a44, roughness: .6 })), .25, Ht + .16, z0).scale.set(1, .8, 1);
  },
  goods(o, g, w, h, map) {
    const W = .92, Ht = 1.78, D = .44, z0 = -.5 + D / 2 + .02, wh = mPaint('#f2f2ee', .4), r = mulberry(o.x * 13 + o.y * 5);
    for (const s of [-1, 1]) riPut(g, riRBox(.035, Ht, D, .006), mMetal('#d8dade', .35), s * (W / 2 - .018), Ht / 2, z0);
    riPut(g, riRBox(W - .04, Ht - .12, .02, .004), riMat('peg', () => { const c = riCanvasTex('peg', 64, 64, (x, ww, hh) => { x.fillStyle = '#ecebe6'; x.fillRect(0, 0, ww, hh); x.fillStyle = '#b8b6ae'; for (let i = 4; i < ww; i += 16) for (let j = 4; j < hh; j += 16) { x.beginPath(); x.arc(i, j, 2, 0, PI * 2); x.fill(); } }); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(8, 8); return riStd({ map: c, roughness: .5 }); }), 0, Ht / 2 + .04, z0 - D / 2 + .012);
    riPut(g, riRBox(W, .12, D, .006), mPaint('#3a3a3a', .5), 0, .06, z0);
    const levels = [.12, .52, .92, 1.32], kinds = ['potion', 'box', 'ball', 'can'];
    const tagM = mPaint('#f6d04a', .5);
    levels.forEach((y, i) => {
      riPut(g, riRBox(W - .06, .025, D - .02, .005), wh, 0, y, z0 + .01);
      riPut(g, riRBox(W - .06, .045, .012, .003), tagM, 0, y - .01, z0 + D / 2 + .005, 0, false);
      const k = kinds[(i + o.x) % 4], top = y + .0125;
      for (let x = -W / 2 + .1; x < W / 2 - .06; x += k === 'box' ? .14 : .1) {
        for (let row = 0; row < 2; row++) {
          const zz = z0 + .1 - row * .14, c = ['#e8505b', '#5fd08a', '#58e0d0', '#ffe066', '#8a5ad8', '#ff8a3a'][(((Math.floor(x * 10) + i + row) % 6) + 6) % 6];
          if (k === 'potion') { riPut(g, riLathe([[0, 0], [.03, 0], [.033, .01], [.033, .09], [.02, .12], [.012, .13], [.012, .16], [0, .16]], 14), riMat('pot' + c, () => riStd({ color: c, roughness: .08, metalness: .1, transparent: true, opacity: .85, envMapIntensity: 1.4, emissive: new THREE.Color(c).multiplyScalar(.25) })), x, top, zz); riPut(g, riCyl(.014, .014, .02, 8), mWood('#8a5a3a', .6), x, top + .17, zz); }
          else if (k === 'box') { const bh = .2 + r() * .06; riPut(g, riRBox(.11, bh, .07, .006), mPaint(c, .55), x, top + bh / 2, zz); riPut(g, riRBox(.08, .05, .002, .001), mPaint('#ffffff', .5), x, top + bh * .6, zz + .036, 0, false); }
          else if (k === 'can') { for (let s2 = 0; s2 < 2; s2++) { riPut(g, riCyl(.032, .032, .1, 14), mMetal(c, .3), x, top + .05 + s2 * .101, zz); } }
          else if (k === 'ball' && row === 0) { const b = makeAuraball(.42); b.position.set(x, top + .09, zz); g.add(b); }
        }
      }
    });
    const hdr = riCanvasTex('hdr' + (o.x % 4), 256, 48, (x, ww, hh) => { x.fillStyle = ['#e8505b', '#3d8fe0', '#5fae4a', '#e8a030'][o.x % 4]; x.fillRect(0, 0, ww, hh); x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(['POCIONES', 'OBJETOS', 'AURABALLS', 'BAYAS'][o.x % 4], ww / 2, hh / 2 + 1); });
    riPut(g, riRBox(W, .17, .03, .008), riStd({ map: hdr, roughness: .5 }), 0, Ht + .09, z0 + .1);
  },
  tv(o, g) {
    const wd = mWood('#5a3a26', .6), z0 = -.26;
    riPut(g, riRBox(.98, .42, .42, .015), wd, 0, .27, z0);
    for (const s of [-1, 1]) { riPut(g, riRBox(.44, .3, .02, .008), mWood('#6a4630', .55), s * .235, .28, z0 + .21); riPut(g, riRBox(.12, .015, .02, .006), mMetal('#c8b080', .3), s * .235, .38, z0 + .23); }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riCyl(.018, .012, .06, 8), mMetal('#2a2a2a', .4), x * .44, .03, z0 + z * .17);
    riPut(g, riRBox(.22, .02, .14, .006), mMetal('#2a2a2a', .3), 0, .49, z0);
    riPut(g, riRBox(.05, .14, .04, .006), mMetal('#2a2a2a', .3), 0, .56, z0 - .02);
    riPut(g, riRBox(.9, .54, .04, .01), mPlastic('#111214', .25), 0, .9, z0 - .03);
    riPut(g, new THREE.PlaneGeometry(.85, .49), new THREE.MeshBasicMaterial({ map: riAnimTex('tv', 160, 96, riDrawTV), toneMapped: false }), 0, .9, z0 - .008, 0, false);
    riPut(g, riRBox(.5, .05, .07, .01), mPlastic('#1a1a1a', .4), 0, .51, z0 + .13);
    riPut(g, riRBox(.14, .02, .05, .006), mPlastic('#222', .3), .34, .5, z0 + .12).rotation.y = .3;
    const glow = new THREE.PointLight(0x6ab0ff, .35, 2.5, 2); glow.position.set(0, .9, z0 + .4); g.add(glow);
    WD.dyn.push(t => { glow.color.setHSL(((t * 12) % 360) / 360, .6, .6); });
  },
  kitchen(o, g, w) {
    const W = w - .04, z0 = -.5 + .31, body = mPaint('#e8e4da', .45), front = mPaint('#f2efe8', .35), hd = mMetal('#b8b8b8', .25);
    riPut(g, riRBox(W, .1, .54, .004), mPaint('#3a3430', .7), 0, .05, z0 - .02);
    riPut(g, riRBox(W, .78, .6, .008), body, 0, .49, z0);
    const fz = z0 + .305, cw = W / 3;
    // horno a la izquierda, cajones en el centro, fregadero a la derecha
    riPut(g, riRBox(cw - .02, .7, .02, .008), mMetal('#c8ccd0', .3), -cw, .48, fz);
    riPut(g, riRBox(cw - .14, .36, .01, .004), riMat('ovenG', () => riStd({ color: 0x101214, roughness: .08, envMapIntensity: 1.5 })), -cw, .44, fz + .012);
    riPut(g, riCyl(.01, .01, cw - .12, 8), hd, -cw, .7, fz + .04).rotation.z = PI / 2;
    for (let i = 0; i < 3; i++) { riPut(g, riRBox(cw - .02, .22, .02, .008), front, 0, .76 - i * .235, fz); riPut(g, riRBox(.14, .015, .02, .006), hd, 0, .8 - i * .235, fz + .02); }
    for (const s of [-1, 1]) { riPut(g, riRBox(cw / 2 - .015, .7, .02, .008), front, cw + s * cw / 4, .48, fz); riPut(g, riRBox(.015, .12, .02, .006), hd, cw + s * .03, .66, fz + .02); }
    riPut(g, riRBox(W + .04, .04, .64, .008), mGranite('#3a3634'), 0, .9, z0 + .01);
    // placa de cocina con cazuela y hervidor
    riPut(g, riRBox(.56, .008, .48, .004), riMat('hob', () => riStd({ color: 0x0c0c0e, roughness: .1, envMapIntensity: 1.4 })), -cw, .924, z0);
    for (const [x, z] of [[-.13, -.11], [.13, -.11], [-.13, .11], [.13, .11]]) riPut(g, new THREE.TorusGeometry(.065, .004, 6, 24), mGlow(0x3a1410), -cw + x, .93, z0 + z, 0, false).rotation.x = PI / 2;
    riPut(g, riLathe([[0, 0], [.11, 0], [.115, .01], [.115, .13], [.12, .135], [.12, .14], [.0, .14]], 28), mCeramic('#c84a3a'), -cw + .13, .93, z0 + .11);
    riPut(g, riLathe([[0, 0], [.122, 0], [.115, .02], [.03, .04], [.03, .05], [0, .055]], 28), mCeramic('#b84030'), -cw + .13, 1.07, z0 + .11);
    for (const s of [-1, 1]) riPut(g, riRBox(.05, .015, .03, .005), mPlastic('#222'), -cw + .13 + s * .14, 1.04, z0 + .11);
    riPut(g, riLathe([[0, 0], [.07, 0], [.075, .02], [.07, .12], [.04, .16], [.015, .17], [0, .17]], 20), mMetal('#d8dade', .15), -cw - .13, .93, z0 - .1);
    // fregadero y grifo
    riPut(g, riRBox(.46, .012, .38, .006), mMetal('#c8ccd0', .2), cw, .925, z0);
    riPut(g, riRBox(.38, .012, .3, .004), mMetal('#8a8e92', .25), cw, .927, z0);
    riPut(g, riCyl(.014, .016, .2, 10), mMetal('#dcdfe2', .12), cw, 1.02, z0 - .2);
    const sp = riPut(g, new THREE.TorusGeometry(.07, .013, 8, 16, PI), mMetal('#dcdfe2', .12), cw, 1.12, z0 - .13); sp.rotation.y = PI / 2;
    riPut(g, riRBox(.2, .012, .28, .004), mWood('#c89a60', .6), cw - .55, .927, z0 + .05).rotation.y = .1;
    riPut(g, riSph(.035, 12), mCeramic('#d83a2a'), cw - .58, .96, z0 + .02); riPut(g, riSph(.03, 12), mCeramic('#f0a020'), cw - .5, .955, z0 + .1);
    // azulejos de metro, armarios altos y campana
    const ST = riTiles('#f6f4ee', null, 6, '#d8d4cc', true);
    const bs = riUV(new THREE.PlaneGeometry(W, .6), W, .6);
    riPut(g, bs, riStd({ map: ST.map, bumpMap: ST.bump, bumpScale: .004, roughnessMap: ST.rough, roughness: 1, envMapIntensity: 1 }), 0, 1.22, -.495, 0, false);
    riPut(g, riRBox(cw * 2 - .02, .68, .34, .01), body, cw / 2, 1.92, -.5 + .17);
    for (const s of [-1, 1]) { riPut(g, riRBox(cw - .03, .64, .02, .008), front, cw / 2 + s * cw / 2, 1.92, -.5 + .345); riPut(g, riRBox(.015, .12, .02, .006), hd, cw / 2 + s * .04, 1.7, -.5 + .36); }
    riPut(g, riRBox(cw - .04, .1, .4, .01), mMetal('#c8ccd0', .25), -cw, 1.62, -.5 + .2);
    riPut(g, riRBox(.3, .5, .22, .01), mMetal('#c8ccd0', .25), -cw, 1.92, -.5 + .12);
    riPut(g, riRBox(cw - .08, .006, .3, .003), mGlow(0xfff0d0, .9), -cw, 1.565, -.5 + .22, 0, false);
  },
  table(o, g, w) {
    const L = w - .1, D = .84, wd = mWood('#9a6a40', .55);
    riPut(g, riRBox(L, .05, D, .015), wd, 0, .745, 0);
    riPut(g, riRBox(L - .14, .08, D - .14, .01), mWood('#8a5a34', .6), 0, .68, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riLathe([[0, 0], [.022, 0], [.026, .05], [.02, .3], [.028, .5], [.03, .62], [.034, .66], [.034, .72], [0, .72]], 12), wd, x * (L / 2 - .08), 0, z * (D / 2 - .08));
    // sillas en los extremos
    for (const s of [-1, 1]) {
      const c = new THREE.Group(); c.position.set(s * (L / 2 + .02), 0, 0); c.rotation.y = s > 0 ? -PI / 2 : PI / 2; g.add(c);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(c, riCyl(.016, .014, .44, 8), wd, x * .17, .22, z * .17);
      riPut(c, riRBox(.42, .035, .42, .01), wd, 0, .455, 0); riPut(c, riRBox(.38, .04, .38, .018), mFabric('#b8a080'), 0, .49, 0);
      for (const x of [-1, 1]) riPut(c, riRBox(.03, .5, .03, .008), wd, x * .18, .72, -.19);
      for (let i = 0; i < 3; i++) riPut(c, riRBox(.36, .04, .02, .006), wd, 0, .62 + i * .12, -.19);
    }
    // mantel de camino, frutero, platos, vaso y jarrón con flores
    riPut(g, riRBox(L * .8, .004, .3, .001), mFabric('#e8dcc8'), 0, .772, 0, 0, false);
    riPut(g, riLathe([[0, 0], [.06, 0], [.12, .04], [.14, .07], [.13, .075], [.11, .045], [0, .035]], 28), mCeramic('#f4f0e8'), -.25, .775, 0);
    [['#d83a2a', -.29, .02], ['#f0a020', -.21, -.03], ['#7ac040', -.24, .05], ['#e8d040', -.2, .04]].forEach(([c, x, z]) => riPut(g, riSph(.035, 14), mCeramic(c), x, .845, z));
    for (const s of [-1, 1]) { riPut(g, riCyl(.1, .07, .015, 28), mCeramic('#fbfaf6'), s * .55 + (s < 0 ? .25 : 0) * 0, .78, s * .16); }
    riPut(g, riLathe([[0, 0], [.03, 0], [.035, .11], [.032, .11], [0, .005]], 18), mGlass(0xeaf4ff, .35), .3, .775, -.18);
    riPut(g, riLathe([[0, 0], [.04, 0], [.05, .06], [.03, .14], [.035, .18], [0, .18]], 18), mCeramic('#3a6a8a'), .25, .775, .12);
    const r = mulberry(o.x * 7 + 1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, x = .25 + Math.cos(a) * .05, z = .12 + Math.sin(a) * .05; const st = riPut(g, riCyl(.003, .003, .2, 4), mPaint('#3a6a2a', .6), x, 1.02, z, 0, false); st.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3); riPut(g, riSph(.028, 10), mPaint(['#e8505b', '#f6d04a', '#ffffff', '#e88ab0'][i % 4], .6), .25 + Math.cos(a) * .085, 1.11 + r() * .03, .12 + Math.sin(a) * .085); }
    riPut(g, riRBox(.26, .01, .2, .002), mPaint('#f0ece0', .8), -.62, .775, -.12).rotation.y = .3;
  },
  plant(o, g) {
    const r = mulberry(o.x * 17 + o.y * 3), tall = (o.x + o.y) % 2 === 0;
    riPut(g, riLathe([[0, 0], [.14, 0], [.17, .3], [.2, .32], [.2, .36], [.17, .36], [.16, .34], [0, .34]], 24), mCeramic(tall ? '#c8704a' : '#e8e4dc'), 0, 0, 0);
    riPut(g, riCyl(.16, .16, .02, 20), mPaint('#3a2a1e', .95), 0, .33, 0, 0, false);
    const leafG = riSph(1, 10), pivot = new THREE.Group(); pivot.position.y = .34; g.add(pivot);
    const greens = ['#3f7a3a', '#4a8a44', '#2f6a34', '#5a9a4a'];
    const n = tall ? 22 : 16;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + r() * .3, t = i / n, len = tall ? .16 + r() * .06 : .12 + r() * .05, hgt = tall ? .15 + t * .75 : .05 + t * .3, out = tall ? .05 + (1 - t) * .12 : .08 + t * .1;
      const lf = new THREE.Group(); lf.position.set(Math.cos(a) * out, hgt, Math.sin(a) * out); lf.rotation.y = -a; pivot.add(lf);
      const m = riPut(lf, leafG, riMat('leaf' + greens[i % 4], () => riStd({ color: greens[i % 4], roughness: .45, side: THREE.DoubleSide, envMapIntensity: .7 })), len * .6, 0, 0);
      m.scale.set(len, .008, len * .42); m.rotation.z = tall ? .5 - t * .6 : .35;
    }
    if (tall) riPut(pivot, riCyl(.012, .016, .8, 6), mWood('#5a4030', .7), 0, .4, 0);
    WD.dyn.push(t => { pivot.rotation.z = Math.sin(t * .9 + o.x) * .015; pivot.rotation.x = Math.sin(t * .7 + o.y) * .012; });
  },
  rug(o, g, w, h) {
    o.block = false;
    const rw = w - .1, rh = h - .1;
    const rg = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), riStd({ map: riRugTex(riHex(o.col || 0xb84a5a)), roughness: .97, envMapIntensity: .15 }));
    rg.rotation.x = -PI / 2; rg.position.y = .014; rg.receiveShadow = true; g.add(rg);
    riPut(g, riRBox(rw, .012, rh, .004), mFabric(shade(riHex(o.col || 0xb84a5a), .5)), 0, .006, 0, 0, false);
    const fr = [], n = Math.floor(rh / .025);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) fr.push([s * (rw / 2 + .03), -rh / 2 + (i + .5) * rh / n]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.06, .004, .008), mFabric('#f0e6d0'), fr.length), d = new THREE.Object3D();
    fr.forEach(([x, z], i) => { d.position.set(x, .006, z); d.rotation.y = (Math.sin(i * 7.1) * .15); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.receiveShadow = true; g.add(im);
  },
  pc(o, g) {
    const z0 = -.18, wh = mPaint('#e8e8e8', .4), dk = mPlastic('#1c1d20', .3);
    riPut(g, riRBox(.96, .035, .56, .008), mWood('#c8a070', .5), 0, .745, z0);
    for (const s of [-1, 1]) riPut(g, riRBox(.04, .73, .5, .006), mMetal('#3a3c40', .4), s * .45, .365, z0);
    riPut(g, riRBox(.3, .5, .48, .008), wh, .28, .48, z0);
    for (let i = 0; i < 3; i++) { riPut(g, riRBox(.28, .14, .015, .005), mPaint('#f4f4f4', .35), .28, .64 - i * .16, z0 + .245); riPut(g, riRBox(.08, .012, .015, .004), mMetal('#999', .3), .28, .67 - i * .16, z0 + .255); }
    riPut(g, riRBox(.18, .42, .42, .01), dk, -.3, .22, z0 + .02);
    riPut(g, riRBox(.005, .3, .006, .002), mGlow(0x58e0d0, 1.2), -.21, .26, z0 + .23, 0, false);
    riPut(g, riRBox(.14, .012, .1, .004), mMetal('#2a2a2a', .3), 0, .77, z0 - .1);
    riPut(g, riRBox(.04, .2, .03, .006), mMetal('#2a2a2a', .3), 0, .87, z0 - .13);
    riPut(g, riRBox(.6, .37, .025, .008), dk, 0, 1.08, z0 - .12);
    riPut(g, new THREE.PlaneGeometry(.56, .33), new THREE.MeshBasicMaterial({ map: riAnimTex('term', 160, 96, riDrawTerm), toneMapped: false }), 0, 1.08, z0 - .106, 0, false);
    riPut(g, riRBox(.4, .016, .13, .004), mPlastic('#2a2b2e', .5), -.02, .77, z0 + .1);
    riPut(g, riSph(1, 12), mPlastic('#2a2b2e', .4), .26, .772, z0 + .12).scale.set(.028, .016, .045);
    riPut(g, riCyl(.035, .03, .09, 14), mCeramic('#c83a3a'), -.36, .81, z0 + .05);
    // silla de oficina
    const c = new THREE.Group(); c.position.set(0, 0, .3); c.rotation.y = .15; g.add(c);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; const leg = riPut(c, riRBox(.26, .03, .04, .01), mMetal('#2a2a2a', .4), Math.cos(a) * .13, .06, Math.sin(a) * .13); leg.rotation.y = -a; riPut(c, riSph(.025, 8), mPlastic('#111'), Math.cos(a) * .26, .025, Math.sin(a) * .26); }
    riPut(c, riCyl(.025, .025, .34, 10), mMetal('#8a8a8a', .2), 0, .25, 0);
    riPut(c, riRBox(.46, .07, .44, .03), mFabric('#2a3a5a'), 0, .44, 0);
    riPut(c, riRBox(.44, .5, .06, .03), mFabric('#2a3a5a'), 0, .76, .22).rotation.x = -.12;
    for (const s of [-1, 1]) riPut(c, riRBox(.04, .03, .26, .01), mPlastic('#222'), s * .25, .62, .02);
  },
  counter(o, g, w, h, map) {
    const W = w, shop = map === 'tienda', top = shop ? mWood('#8a5a34', .45) : mMarbleM('#f4f0ee', '#b8b0c8');
    const body = shop ? mWood('#a8744a', .6) : mPaint('#f2eefa', .35), trim = shop ? mWood('#5a3a22', .6) : mMetal('#c8a860', .3);
    riPut(g, riRBox(W - .04, .1, .6, .006), mPaint('#2c2622', .8), 0, .05, .02);
    riPut(g, riRBox(W - .02, .86, .64, .01), body, 0, .52, 0);
    const n = Math.max(1, Math.round(W / .55));
    for (let i = 0; i < n; i++) { const x = -W / 2 + (i + .5) * W / n; riPut(g, riRBox(W / n - .12, .58, .02, .01), shop ? mWood('#b8845a', .55) : mPaint('#e6def4', .35), x, .52, .325); riPut(g, riRBox(W / n - .2, .5, .012, .006), body, x, .52, .337); }
    riPut(g, riRBox(W + .06, .05, .74, .012), top, 0, .975, 0);
    riPut(g, riRBox(W + .07, .02, .02, .004), trim, 0, .94, .37);
    if (shop) {
      // caja registradora, datáfono, tarro de caramelos y campanilla
      riPut(g, riRBox(.36, .14, .3, .02), mPlastic('#2a2c30', .4), .4, 1.07, -.05);
      riPut(g, riRBox(.36, .03, .3, .01), mPlastic('#3a3c40', .4), .4, 1.155, -.05);
      const sc = riPut(g, riRBox(.22, .14, .02, .006), mPlastic('#1a1a1a', .3), .4, 1.25, -.16); sc.rotation.x = -.35;
      const ss = riPut(g, new THREE.PlaneGeometry(.19, .11), mGlow(0x58e0a0, .9), .4, 1.25, -.148, 0, false); ss.rotation.x = -.35;
      for (let i = 0; i < 9; i++) riPut(g, riRBox(.035, .012, .03, .004), mPlastic('#ddd', .4), .33 + (i % 3) * .045, 1.175, -.05 + Math.floor(i / 3) * .045, 0, false);
      riPut(g, riLathe([[0, 0], [.07, 0], [.075, .18], [.06, .2], [0, .2]], 20), mGlass(0xffffff, .3), -.5, 1.0, .05);
      for (let i = 0; i < 14; i++) riPut(g, riSph(.022, 8), mCeramic(['#e8505b', '#5fd08a', '#ffe066', '#58e0d0', '#8a5ad8'][i % 5]), -.5 + Math.cos(i) * .035, 1.03 + (i / 14) * .12, .05 + Math.sin(i * 2) * .035, 0, false);
      riPut(g, riCyl(.05, .05, .02, 14), mWood('#3a2a1a', .5), -.1, 1.01, .12); riPut(g, riSph(.04, 14), mMetal('#e8c060', .2), -.1, 1.04, .12).scale.y = .8;
      riPut(g, riRBox(.08, .12, .02, .006), mPlastic('#2a2a2a', .4), .05, 1.06, -.15).rotation.x = -.3;
    } else {
      riPut(g, riLathe([[0, 0], [.05, 0], [.07, .1], [.05, .2], [.06, .24], [0, .24]], 20), mCeramic('#f4ecff'), -W / 2 + .5, 1.0, -.05);
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; riPut(g, riSph(.035, 10), mPaint(['#c8a8ff', '#ffffff', '#e88ab0'][i % 3], .6), -W / 2 + .5 + Math.cos(a) * .07, 1.3 + Math.sin(i) * .03, -.05 + Math.sin(a) * .07, 0, false); }
      riPut(g, riCyl(.05, .05, .02, 14), mWood('#3a2a1a', .5), W / 2 - .6, 1.01, .1); riPut(g, riSph(.04, 14), mMetal('#e8c060', .2), W / 2 - .6, 1.04, .1).scale.y = .8;
      const em = riPut(g, new THREE.CircleGeometry(.14, 32), riStd({ map: riArtTex('aura'), roughness: .4, envMapIntensity: .6 }), 0, .55, .35, 0, false);
      riPut(g, new THREE.TorusGeometry(.15, .012, 8, 32), mMetal('#c8a860', .3), 0, .55, .352, 0, false);
      riPut(g, riRBox(.34, .24, .02, .008), mPaint('#ffffff', .5), .7, 1.12, -.1).rotation.x = -.2;
    }
  },
  machine(o, g) {
    const z0 = -.22, body = mMetal('#c8ced6', .38), dk = mPlastic('#2a2e34', .35);
    riPut(g, riRBox(.9, 1.75, .55, .02), body, 0, .875, z0);
    riPut(g, riRBox(.74, .46, .03, .01), dk, 0, 1.25, z0 + .28);
    riPut(g, new THREE.PlaneGeometry(.66, .38), new THREE.MeshBasicMaterial({ map: riAnimTex('wave', 160, 96, riDrawWave), toneMapped: false }), 0, 1.25, z0 + .297, 0, false);
    const leds = [];
    for (let i = 0; i < 12; i++) leds.push(riPut(g, riSph(.014, 8), mGlow([0xff4040, 0x40ff80, 0xffc040, 0x40c0ff][i % 4], 1.2), -.3 + (i % 6) * .06, .92 - Math.floor(i / 6) * .05, z0 + .28, 0, false));
    for (let i = 0; i < 3; i++) { riPut(g, riCyl(.035, .035, .03, 16), dk, .14 + i * .09, .9, z0 + .29, 0, false).rotation.x = PI / 2; riPut(g, riRBox(.006, .03, .005, .002), mPaint('#fff', .5), .14 + i * .09, .915, z0 + .31, 0, false); }
    for (let i = 0; i < 7; i++) riPut(g, riRBox(.6, .012, .01, .003), mPlastic('#1a1c20', .5), 0, .35 + i * .04, z0 + .28, 0, false);
    riPut(g, riRBox(.74, .05, .01, .004), riMat('warn', () => { const t = riCanvasTex('warn', 64, 8, (x, w, h) => { for (let i = -8; i < w; i += 8) { x.fillStyle = '#f0c020'; x.fillRect(i, 0, 4, h); x.fillStyle = '#1a1a1a'; x.fillRect(i + 4, 0, 4, h); } }); return riStd({ map: t, roughness: .5 }); }), 0, .12, z0 + .28, 0, false);
    riPut(g, riRBox(.03, .3, .03, .01), mMetal('#8a8e92', .25), .38, 1.0, z0 + .3);
    // cables hacia la pared
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.25, 1.75, z0), new THREE.Vector3(-.25, 1.95, z0 - .1), new THREE.Vector3(-.2, 2.05, -.48)]);
    riPut(g, new THREE.TubeGeometry(curve, 12, .018, 6), mPlastic('#1a1a1a', .5), 0, 0, 0, 0, false);
    const lt = riPut(g, riSph(.03, 10), mGlow(0xff3030, 1.5), .3, .62, z0 + .29, 0, false);
    WD.dyn.push(t => { lt.visible = Math.sin(t * 4 + o.x) > 0; leds.forEach((l, i) => l.visible = Math.sin(t * (2 + i % 5) + i * 1.7 + o.x) > -.3); });
  },
  pedestal(o, g) {
    riPut(g, riLathe([[0, 0], [.34, 0], [.34, .06], [.3, .08], [.24, .12], [.22, .62], [.28, .66], [.3, .7], [0, .7]], 32), mCeramic('#f4f6fa'), 0, 0, 0);
    const ring = riPut(g, new THREE.TorusGeometry(.23, .012, 8, 40), mGlow(0x58e0d0, 1.3), 0, .4, 0, 0, false); ring.rotation.x = PI / 2;
    riPut(g, riCyl(.26, .26, .02, 32), mMetal('#b8bec6', .2), 0, .71, 0);
    const dome = riPut(g, riSph(.24, 24), mGlass(0xe8f8ff, .16), 0, .92, 0, 0, false); dome.scale.y = 1.05;
    const holo = riPut(g, new THREE.TorusGeometry(.18, .006, 6, 40), mGlow(0x58e0d0, 1.6), 0, .74, 0, 0, false); holo.rotation.x = PI / 2;
    const ball = makeAuraball(.95); ball.position.y = .92; g.add(ball); o.ball = ball;
    if (G.starter) ball.visible = false;
    const l = new THREE.PointLight(0x58e0d0, .35, 1.8, 2); l.position.y = .95; g.add(l);
    WD.dyn.push(t => { ball.rotation.y = t + o.x; holo.scale.setScalar(1 + Math.sin(t * 2 + o.x) * .1); holo.position.y = .74 + (Math.sin(t * 1.5 + o.x) * .5 + .5) * .3; l.intensity = ball.visible ? .35 : 0; }); // intensidad, no visible: no recompila shaders
  },
  healer(o, g) {
    const z0 = -.15, wh = mCeramic('#f6f2fc'), lav = mPaint('#c8b0f0', .35), gold = mMetal('#c8a860', .28);
    riPut(g, riRBox(.94, .9, .62, .03), wh, 0, .45, z0);
    riPut(g, riRBox(.8, .6, .02, .01), lav, 0, .48, z0 + .31);
    riPut(g, riRBox(.96, .03, .64, .008), gold, 0, .91, z0);
    for (let i = 0; i < 6; i++) { const x = -.27 + (i % 3) * .27, z = z0 - .1 + Math.floor(i / 3) * .2; riPut(g, riCyl(.06, .05, .03, 16), mPlastic('#d8d0e8', .3), x, .935, z); }
    riPut(g, riCyl(.2, .24, .1, 28), wh, 0, .98, z0);
    const tube = riPut(g, riCyl(.17, .17, .5, 28, 1, true), mGlass(0xe8d8ff, .22), 0, 1.28, z0, 0, false);
    riPut(g, riCyl(.2, .2, .05, 28), gold, 0, 1.55, z0);
    const c = riPut(g, new THREE.OctahedronGeometry(.11, 0), riMat('heal', () => riStd({ color: 0xc8a8ff, emissive: 0x6a3ad8, roughness: .1, metalness: .2, envMapIntensity: 1.5 })), 0, 1.28, z0, 0, false);
    o.healCrystal = c;
    const rings = [0, 1, 2].map(i => { const r = riPut(g, new THREE.TorusGeometry(.13 + i * .03, .006, 6, 32), mGlow(0xc8a8ff, 1.4), 0, 1.1 + i * .15, z0, 0, false); r.rotation.x = PI / 2; return r; });
    const l = new THREE.PointLight(0xb090ff, .8, 3.5, 2); l.position.set(0, 1.3, z0 + .3); g.add(l);
    WD.dyn.push(t => { c.rotation.y = t * 2; c.position.y = 1.28 + Math.sin(t * 2) * .04; rings.forEach((r, i) => { r.position.y = 1.08 + ((t * .3 + i / 3) % 1) * .4; }); l.intensity = .7 + Math.sin(t * 3) * .12; });
  },
  sofa(o, g, w, h, map) {
    const W = w - .06, col = map === 'santuario' ? '#7a5ad8' : '#6a4ac8', fab = mFabric(col), dk = mFabric(shade(col, .8));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riCyl(.025, .018, .08, 8), mWood('#3a2a1a', .5), x * (W / 2 - .06), .04, z * .3);
    riPut(g, riRBox(W, .22, .78, .04), dk, 0, .19, 0);
    for (const s of [-1, 1]) riPut(g, riRBox(W / 2 - .17, .14, .6, .06), fab, s * (W / 4 - .04), .37, .06);
    for (const s of [-1, 1]) { const b = riPut(g, riRBox(W / 2 - .17, .44, .2, .08), fab, s * (W / 4 - .04), .6, -.27); b.rotation.x = -.12; }
    riPut(g, riRBox(W, .5, .14, .04), dk, 0, .5, -.34);
    for (const s of [-1, 1]) riPut(g, riRBox(.16, .5, .78, .07), fab, s * (W / 2 - .08), .38, 0);
    riPut(g, riSph(1, 14), mFabric('#f0d890'), -W / 2 + .3, .58, -.12).scale.set(.15, .13, .06);
    riPut(g, riSph(1, 14), mFabric('#e8e0f8'), W / 2 - .32, .58, -.12).scale.set(.15, .13, .06);
    riPut(g, riRBox(.4, .03, .5, .015), mFabric('#d8c8a8'), W / 2 - .35, .46, .1).rotation.z = .05;
  },
  crate(o, g) {
    const wd = mWood('#b8905a', .8), dk = mWood('#8a6a3a', .8), s = .78;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riRBox(.06, .62, .06, .008), dk, x * (s / 2 - .03), .31, z * (s / 2 - .03));
    for (let i = 0; i < 4; i++) for (const r of [0, PI / 2, PI, -PI / 2]) { const p = new THREE.Group(); p.rotation.y = r; g.add(p); riPut(p, riRBox(s - .1, .12, .02, .006), wd, 0, .1 + i * .145, s / 2 - .02); }
    riPut(g, riRBox(s - .06, .02, s - .06, .004), dk, 0, .03, 0);
    for (let i = 0; i < 11; i++) riPut(g, riSph(.06, 12), mCeramic(i % 3 ? '#c8282a' : '#d8a020'), -.22 + (i % 4) * .15, .56 + (i > 7 ? .06 : 0), -.2 + Math.floor(i / 4) * .17);
    const sack = riPut(g, riSph(1, 14), mFabric('#c8b088'), .52, .2, .25); sack.scale.set(.16, .22, .15);
    riPut(g, riCyl(.05, .07, .06, 10), mFabric('#b8a078'), .52, .42, .25);
  },
  poster(o, g) {
    o.block = true;
    riPut(g, riRBox(.86, 1.02, .03, .01), mWood('#2a2020', .5), 0, 1.25, .515, 0, false);
    const t = riCanvasTex('posterM', 128, 160, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2a60'); gr.addColorStop(1, '#14102a'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.drawImage(drawPerson('master', 'down', 0), 34, 22, 60, 87); x.fillStyle = '#e8c060'; x.fillRect(0, h - 34, w, 34); x.fillStyle = '#2a2440'; x.font = 'bold 14px sans-serif'; x.textAlign = 'center'; x.fillText('EL MAESTRO', w / 2, h - 18); x.font = '9px sans-serif'; x.fillText('DEL DOMO', w / 2, h - 6); x.strokeStyle = '#d83a2a'; x.lineWidth = 3; x.font = 'bold 13px "Comic Sans MS", cursive'; x.fillStyle = '#ff5040'; x.save(); x.translate(w / 2, 20); x.rotate(-.12); x.fillText('¡Te ganaré!', 0, 0); x.restore(); });
    riPut(g, new THREE.PlaneGeometry(.78, .94), riStd({ map: t, roughness: .5, envMapIntensity: .4 }), 0, 1.25, .532, 0, false);
    riPut(g, new THREE.PlaneGeometry(.78, .94), mGlass(0xffffff, .08), 0, 1.25, .535, 0, false);
  },
};
