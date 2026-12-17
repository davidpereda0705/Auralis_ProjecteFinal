'use strict';
/* =========================================================
   MOTOR — utilidades, opciones, render, sprites y partículas
   ========================================================= */
const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PI = Math.PI;
const easeOut = k => 1 - (1 - k) * (1 - k);
const easeInOut = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, smooth) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.minFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  t.generateMipmaps = false; return t;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function tween(ms, fn, ease = k => k) {
  return new Promise(r => { const t0 = performance.now(); (function st() { const k = Math.min(1, (performance.now() - t0) / ms); fn(ease(k)); k < 1 ? requestAnimationFrame(st) : r(); })(); });
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round((n >> 16 & 255) * k), 0, 255), g = clamp(Math.round((n >> 8 & 255) * k), 0, 255), b = clamp(Math.round((n & 255) * k), 0, 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

/* ---------- OPCIONES ---------- */
const OPT_KEY = 'auralis_opts_v1';
const OPT = Object.assign({ music: 6, sfx: 8, text: 1, pixel: 0, shadows: 1, particles: 1, hints: 1 }, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY)) || {}; } catch (e) { return {}; } })());
function saveOpts() { try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch (e) {} }
const TEXT_SPEEDS = [{ n: 'LENTA', ms: 38 }, { n: 'NORMAL', ms: 20 }, { n: 'RÁPIDA', ms: 8 }, { n: 'INSTANTÁNEA', ms: 0 }];
// El estilo por defecto pasa a ser NÍTIDO, también en navegadores que ya tenían opciones guardadas
if (!OPT.nitido) { OPT.pixel = 0; OPT.nitido = 1; }
const PIXEL_MODES = [{ n: 'NÍTIDO', px: 1 }, { n: 'SUAVE', px: 1.6 }, { n: 'RETRO', px: 2.6 }];

/* ---------- RENDER ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const TIMEU = { value: 0 };
const cameras = [];
// Resolución adaptativa: si el juego baja de ~45 FPS se reduce la resolución interna poco a poco (y se sube si sobra)
const RS = { scale: 1, min: .6, acc: 0, n: 0, cool: 0 };
function rsTick(ms) {
  if (RS.cool > 0) { RS.cool -= ms; RS.acc = RS.n = 0; return; }
  RS.acc += ms; RS.n++;
  if (RS.n < 45) return;
  const avg = RS.acc / RS.n; RS.acc = 0; RS.n = 0;
  let s = RS.scale;
  if (avg > 22 && s > RS.min) s = Math.max(RS.min, s - .1);
  else if (avg < 13 && s < 1) s = Math.min(1, s + .05);
  if (s !== RS.scale) { RS.scale = s; RS.cool = 1500; resize(); }
}
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  const px = PIXEL_MODES[OPT.pixel].px;
  renderer.setPixelRatio((px === 1 ? dpr : 1) * RS.scale);
  renderer.setSize(Math.ceil(w / (px === 1 ? 1 : px)), Math.ceil(h / (px === 1 ? 1 : px)), false);
  $('#c').style.imageRendering = px === 1 ? 'auto' : 'pixelated';
  cameras.forEach(c => { c.aspect = w / h; c.updateProjectionMatrix(); });
}
addEventListener('resize', resize);

const phong = (c, o = {}) => new THREE.MeshPhongMaterial(Object.assign({ color: c, flatShading: true, shininess: 0 }, o));
const lambert = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o));

// Material con balanceo por viento (hierba, árboles)
function swayMaterial(color, amp = .07) {
  const m = phong(color);
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = TIMEU;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 ip = vec2(0.0);
      #endif
      float sw = sin(uTime * 1.7 + ip.x * .7 + ip.y * .45) * ${amp.toFixed(3)} * max(0.0, position.y);
      transformed.x += sw; transformed.z += sw * .5;`);
  };
  return m;
}

/* ---------- PERSONAJES (pixel art original) ---------- */
function outline(c, col = [26, 24, 38]) {
  const x = c.getContext('2d'), w = c.width, h = c.height, d = x.getImageData(0, 0, w, h), a = d.data, o = new Uint8ClampedArray(a);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
    const p = (y * w + i) * 4; if (a[p + 3]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = i + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < w && Y < h && a[(Y * w + X) * 4 + 3] > 0; })) { o[p] = col[0]; o[p + 1] = col[1]; o[p + 2] = col[2]; o[p + 3] = 255; }
  }
  d.data.set(o); x.putImageData(d, 0, 0);
}
function drawPerson(key, dir, fr) {
  const L = LOOKS[key], c = mkCanvas(20, 29), x = c.getContext('2d'), side = dir === 'left' || dir === 'right', d = dir === 'right' ? 'left' : dir;
  const R = (col, a, b, w, h) => { if (!col) return; x.fillStyle = col; x.fillRect(a + 1, b + 2, w, h); };
  const l1 = fr === 1 ? 1 : 0, l2 = fr === 2 ? 1 : 0;
  if (L.pack && d === 'down') { R(shade(L.pack, .8), 4, 10, 10, 6); }
  // piernas
  if (!side) { R(L.pants, 5, 18, 3, 6 - l1); R(L.pants, 10, 18, 3, 6 - l2); R(L.shoes, 5, 24 - l1, 3, 2); R(L.shoes, 10, 24 - l2, 3, 2); }
  else if (fr === 0) { R(L.pants, 7, 18, 4, 6); R(L.shoes, 6, 24, 5, 2); }
  else { const a = fr === 1; R(L.pants, 5, 18, 3, a ? 6 : 5); R(L.pants, 10, 18, 3, a ? 5 : 6); R(L.shoes, 4, a ? 24 : 23, 4, 2); R(L.shoes, 10, a ? 23 : 24, 4, 2); }
  // torso
  R(L.shirt, 4, 10, 10, 8);
  if (L.coat) { R(L.shirt, 4, 17, 10, 4); if (!side) R(L.shirt2, 8, 10, 2, 7); }
  else if (!side) R(L.shirt2, 8, 10, 2, 2);
  if (!side) R(shade(L.shirt, .78), 13, 10, 1, L.coat ? 11 : 8);
  R(shade(L.pants, .7), 4, 17, 10, 1);
  // brazos
  if (!side) { R(L.shirt, 2, 11, 2, 5); R(L.shirt, 14, 11, 2, 5); R(L.skin, 2, 16, 2, 1); R(L.skin, 14, 16, 2, 1); }
  else { const s = fr === 1 ? -1 : fr === 2 ? 1 : 0; R(shade(L.shirt, .85), 8 + s, 11, 3, 5); R(L.skin, 8 + s, 16, 3, 1); }
  // mochila
  if (L.pack) {
    if (d === 'up') { R(L.pack, 5, 10, 8, 7); R(shade(L.pack, .75), 5, 13, 8, 1); R('#e9d38a', 8, 14, 2, 1); }
    else if (d === 'left') R(L.pack, 12, 10, 3, 7);
    else { R(shade(L.pack, .7), 5, 10, 1, 6); R(shade(L.pack, .7), 12, 10, 1, 6); }
  }
  // cabeza
  R(L.skin, 5, 2, 8, 8);
  if (d === 'down') {
    R(L.hair, 4, 1, 10, 3); R(L.hair, 4, 4, 1, 3); R(L.hair, 13, 4, 1, 3);
    R('#222', 7, 5, 1, 2); R('#222', 10, 5, 1, 2); R('#fff', 7, 5, 1, 1); R('#fff', 10, 5, 1, 1);
    R('#e8a090', 6, 8, 1, 1); R('#e8a090', 11, 8, 1, 1); R(shade(L.skin, .75), 8, 8, 2, 1);
    if (L.long) { R(L.hair, 3, 3, 1, 9); R(L.hair, 14, 3, 1, 9); }
    if (L.glasses) { R('#2a2a40', 6, 5, 3, 1); R('#2a2a40', 9, 5, 3, 1); }
    if (L.beard) R(L.hair, 6, 8, 6, 3);
  } else if (d === 'up') {
    R(L.hair, 4, 1, 10, 9); if (L.long) R(L.hair, 4, 9, 10, 4);
  } else {
    R(L.hair, 4, 1, 10, 3); R(L.hair, 9, 3, 5, 6); R('#222', 6, 5, 1, 2); R('#fff', 6, 5, 1, 1);
    if (L.long) R(L.hair, 10, 3, 4, 10);
    if (L.glasses) R('#2a2a40', 5, 5, 3, 1);
    if (L.beard) R(L.hair, 5, 8, 5, 3);
  }
  if (L.spiky) { R(L.hair, 4, 0, 2, 1); R(L.hair, 8, -1, 2, 2); R(L.hair, 12, 0, 2, 1); }
  if (L.hat) {
    R(L.hat, 4, 0, 10, 3);
    if (d === 'down') { R(L.hatB, 4, 3, 10, 1); R(L.hatB, 8, 1, 2, 1); }
    else if (d === 'left') R(L.hatB, 1, 3, 7, 1);
  }
  outline(c);
  if (dir === 'right') { const c2 = mkCanvas(20, 29), y = c2.getContext('2d'); y.translate(20, 0); y.scale(-1, 1); y.drawImage(c, 0, 0); return c2; }
  return c;
}
const _pt = {};
function personTex(k, d, f) { const key = k + d + f; return _pt[key] || (_pt[key] = tex(drawPerson(k, d, f))); }
const _pu = {};
function personURL(k) { if (_pu[k]) return _pu[k]; const s = drawPerson(k, 'down', 0), c = mkCanvas(80, 116), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, 80, 116); return _pu[k] = c.toDataURL(); }

/* ---------- AURALIS (arte del equipo + aura de Despertar) ---------- */
const IMG = {};
function loadImages() {
  return Promise.all(Object.entries(SPRITES).map(([k, src]) => new Promise(r => { const i = new Image(); i.onload = () => { IMG[k] = i; r(); }; i.onerror = r; i.src = src; })));
}
const _mc = {}, _mt = {}, _mu = {}, _ms = {};
function monCanvas(id) {
  if (_mc[id]) return _mc[id];
  const s = SPECIES[id], img = IMG[s.base || id], S = 256, c = mkCanvas(S, S), x = c.getContext('2d');
  if (!img) return c;
  const k = Math.min(S * .9 / img.width, S * .9 / img.height) * (s.awake ? 1 : .88);
  const w = img.width * k, h = img.height * k, x0 = (S - w) / 2, y0 = S - h - 4;
  x.imageSmoothingEnabled = true;
  if (s.awake) {
    const tint = AWAKE_TINT[id];
    // aura exterior
    x.save(); x.shadowColor = tint; x.shadowBlur = 26;
    for (let i = 0; i < 3; i++) x.drawImage(img, x0, y0, w, h);
    x.restore();
    // tinte elemental sobre el arte
    const t = mkCanvas(S, S), tx = t.getContext('2d');
    tx.drawImage(img, x0, y0, w, h); tx.globalCompositeOperation = 'source-atop'; tx.fillStyle = tint; tx.globalAlpha = .2; tx.fillRect(0, 0, S, S);
    x.drawImage(t, 0, 0);
    // cristales de aura en arco
    x.save(); x.shadowColor = tint; x.shadowBlur = 10;
    for (let i = 0; i < 5; i++) {
      const a = PI + (i + .5) / 5 * PI, cx = S / 2 + Math.cos(a) * w * .55, cy = y0 + h * .35 + Math.sin(a) * h * .6, r = 7 + (i === 2 ? 4 : 0);
      x.fillStyle = i % 2 ? '#ffffff' : tint; x.beginPath(); x.moveTo(cx, cy - r * 1.6); x.lineTo(cx + r * .6, cy); x.lineTo(cx, cy + r * 1.6); x.lineTo(cx - r * .6, cy); x.closePath(); x.fill();
    }
    x.restore();
  } else x.drawImage(img, x0, y0, w, h);
  return _mc[id] = c;
}
function monTex(id, flip) {
  const key = id + (flip ? 'b' : 'f');
  if (_mt[key]) return _mt[key];
  const t = tex(monCanvas(id), true);
  if (flip) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
  return _mt[key] = t;
}
function monURL(id) { return _mu[id] || (_mu[id] = monCanvas(id).toDataURL()); }
function monSilURL(id) {
  if (_ms[id]) return _ms[id];
  const c = mkCanvas(256, 256), x = c.getContext('2d'); x.drawImage(monCanvas(id), 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#2a3048'; x.fillRect(0, 0, 256, 256);
  return _ms[id] = c.toDataURL();
}

/* ---------- AURABALL (diseño propio: esfera de cristal con anillo dorado) ---------- */
function makeAuraball(scale = 1) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.2 * scale, 1), new THREE.MeshPhongMaterial({ color: 0x58e0d0, emissive: 0x1a6a70, shininess: 80, flatShading: true, transparent: true, opacity: .92 }));
  const inner = new THREE.Mesh(new THREE.SphereGeometry(.09 * scale, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.23 * scale, .03 * scale, 6, 24), phong(0xe8c050, { shininess: 60 }));
  ring.rotation.x = PI / 2;
  const ring2 = ring.clone(); ring2.rotation.set(0, 0, PI / 2);
  g.add(core, inner, ring, ring2); return g;
}
function auraballIcon() {
  const c = mkCanvas(32, 32), x = c.getContext('2d');
  const gr = x.createRadialGradient(13, 12, 2, 16, 16, 13); gr.addColorStop(0, '#e8fffb'); gr.addColorStop(.5, '#58e0d0'); gr.addColorStop(1, '#1a6a70');
  x.fillStyle = gr; x.beginPath(); x.arc(16, 16, 12, 0, PI * 2); x.fill();
  x.strokeStyle = '#e8c050'; x.lineWidth = 3; x.beginPath(); x.ellipse(16, 16, 13, 4, 0, 0, PI * 2); x.stroke();
  x.beginPath(); x.ellipse(16, 16, 4, 13, 0, 0, PI * 2); x.stroke();
  return c.toDataURL();
}

/* ---------- PARTÍCULAS AMBIENTALES ---------- */
function dotTexture(kind) {
  const c = mkCanvas(32, 32), x = c.getContext('2d');
  if (kind === 'leaf') { x.fillStyle = '#6fbf4a'; x.beginPath(); x.ellipse(16, 16, 12, 6, .6, 0, PI * 2); x.fill(); x.strokeStyle = '#3f8a2a'; x.lineWidth = 2; x.beginPath(); x.moveTo(7, 22); x.lineTo(25, 10); x.stroke(); }
  else if (kind === 'petal') { x.fillStyle = '#ffb0c8'; x.beginPath(); x.ellipse(16, 16, 10, 6, .4, 0, PI * 2); x.fill(); }
  else if (kind === 'rain') { x.strokeStyle = 'rgba(200,220,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(16, 0); x.lineTo(14, 32); x.stroke(); }
  else { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  return tex(c, true);
}
const WEATHER = {
  leaves:   { n: 70,  tex: 'leaf',  color: 0xffffff, size: .35, vel: [.3, -.6, .15], sway: 1, add: false },
  petals:   { n: 50,  tex: 'petal', color: 0xffffff, size: .25, vel: [.4, -.4, .1], sway: 1, add: false },
  embers:   { n: 120, tex: 'dot',   color: 0xff7a2a, size: .22, vel: [.1, 1.1, 0], sway: .5, add: true },
  rain:     { n: 400, tex: 'rain',  color: 0xffffff, size: .5, vel: [-.8, -14, 0], sway: 0, add: false },
  sparkle:  { n: 60,  tex: 'dot',   color: 0xbfefff, size: .18, vel: [0, .15, 0], sway: .6, add: true, blink: 1 },
  fireflies:{ n: 40,  tex: 'dot',   color: 0xd8ff7a, size: .2, vel: [0, .05, 0], sway: 1.2, add: true, blink: 1 },
  aura:     { n: 80,  tex: 'dot',   color: 0xa58cff, size: .2, vel: [0, .4, 0], sway: .8, add: true, blink: 1 },
  dust:     { n: 40,  tex: 'dot',   color: 0xfff2c0, size: .1, vel: [.05, .05, 0], sway: .5, add: true },
};
const _dt = {};
function makeWeather(kind, scene) {
  const W = WEATHER[kind]; if (!W) return null;
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(W.n * 3), ph = [];
  for (let i = 0; i < W.n; i++) { pos[i * 3] = (Math.random() - .5) * 30; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - .5) * 26; ph.push(Math.random() * 10); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: W.size, map: _dt[W.tex] || (_dt[W.tex] = dotTexture(W.tex)), color: W.color, transparent: true, depthWrite: false, opacity: .9, blending: W.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  return {
    pts, update(dt, cx, cz, t) {
      const p = geo.attributes.position.array;
      for (let i = 0; i < W.n; i++) {
        let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
        x += (W.vel[0] + Math.sin(t * 1.3 + ph[i]) * W.sway * .5) * dt; y += W.vel[1] * dt; z += (W.vel[2] + Math.cos(t + ph[i]) * W.sway * .3) * dt;
        if (y < 0) y += 8; if (y > 8) y -= 8;
        if (x < cx - 15) x += 30; if (x > cx + 15) x -= 30; if (z < cz - 13) z += 26; if (z > cz + 13) z -= 26;
        p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
      if (W.blink) mat.opacity = .6 + Math.sin(t * 3) * .3;
    },
  };
}
