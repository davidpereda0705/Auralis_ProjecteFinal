'use strict';
/* =========================================================
   EDIFICIOS REALISTAS (exteriores de Pueblo Veloria)
   Casas, tienda, laboratorio, santuario y Domo con materiales PBR,
   reflejos del cielo y texturas procedurales (ladrillo, teja de barro,
   pizarra, sillería, paneles, grava...). Detalle de ventanas con interior
   iluminado, puertas con cuarterones, tejados con caballete y canalones,
   chimenea con humo, toldos, placas solares, banderas al viento...
   Usa los ayudantes de interiores3d.js. La colisión sigue siendo la de
   la cuadrícula (b.x, b.y, b.w, b.h), así que la jugabilidad no cambia.
   ========================================================= */

const ED = { env: null };
const edHex = n => '#' + n.toString(16).padStart(6, '0');
const edHash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- reflejo del cielo
function edEnv() {
  if (ED.env) return ED.env;
  const sc = new THREE.Scene();
  const c = mkCanvas(8, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4f94e0'); gr.addColorStop(.45, '#bfe0fa'); gr.addColorStop(.5, '#e8f2f8'); gr.addColorStop(.53, '#7a9a60'); gr.addColorStop(1, '#4a6a3a');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const sun = new THREE.Mesh(new THREE.SphereGeometry(.7, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4dc).multiplyScalar(8) }));
  sun.position.set(-7, 14, 6).normalize().multiplyScalar(9); sc.add(sun);
  const pm = new THREE.PMREMGenerator(renderer); ED.env = pm.fromScene(sc, .03).texture; pm.dispose(); t.dispose();
  return ED.env;
}
function edStd(o) { return riStd(Object.assign({ envMap: edEnv(), envMapIntensity: .5 }, o)); }
const edM = (key, fn) => riMat('ED' + key, fn);
const edTexMat = (key, T, o = {}) => edM(key, () => edStd(Object.assign({ map: T.map, bumpMap: T.bump, bumpScale: .006, roughnessMap: T.rough, roughness: 1 }, o)));
const ePaint = (c, r = .55) => edM('pa' + c + r, () => edStd({ color: c, roughness: r }));
const eMetal = (c, r = .3) => edM('me' + c + r, () => edStd({ color: c, roughness: r, metalness: .85, envMapIntensity: 1 }));
const eGlass = () => edM('glass2', () => edStd({ color: 0x9ab4c8, roughness: .02, metalness: .55, transparent: true, opacity: .5, envMap: edCube().texture, envMapIntensity: 1.5, depthWrite: false }));
const eWood = (c, r = .7) => edM('wo' + c + r, () => { const T = riWoodGrain(c); return edStd({ map: T.map, bumpMap: T.bump, bumpScale: .003, roughnessMap: T.rough, roughness: r }); });

// ---------------------------------------------------------------- cristales realistas
// Reflejo del propio pueblo (cubemap capturado al cargar el mapa), destello del sol que cambia al
// mover la cámara (Fresnel) e interior con profundidad (interior mapping): se ve la habitación en 3D.
ED.cube = null; ED.cubeCam = null; ED.glass = [];
function edCube() {
  if (!ED.cube) { ED.cube = new THREE.WebGLCubeRenderTarget(256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); ED.cubeCam = new THREE.CubeCamera(.1, 80, ED.cube); }
  return ED.cube;
}
const ED_GLASS_V = `
varying vec3 vW, vT, vB, vN; varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz;
  vT = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)); vB = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0)); vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const ED_GLASS_F = `
uniform samplerCube tEnv; uniform sampler2D tRoom;
uniform vec3 uSunDir, uSunCol, uWarm, uWallC, uFloorC, uCurtC, uSkyA, uSkyB;
uniform float uAspect, uDepth, uCurtain, uHasEnv, uTint;
varying vec3 vW, vT, vB, vN; varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  vec3 V = normalize(cameraPosition - vW);
  vec3 d = vec3(dot(-V, vT), dot(-V, vB), dot(-V, vN)); d.z = min(d.z, -1e-3);
  vec3 p = vec3(vUv.x * uAspect, vUv.y, 0.0);
  float tx = d.x > 0.0 ? (uAspect - p.x) / max(d.x, 1e-4) : p.x / max(-d.x, 1e-4);
  float ty = d.y > 0.0 ? (1.0 - p.y) / max(d.y, 1e-4) : p.y / max(-d.y, 1e-4);
  float tz = uDepth / -d.z;
  float t = min(min(tx, ty), tz); vec3 h = p + d * t;
  float dep = clamp(-h.z / uDepth, 0.0, 1.0);
  vec3 room;
  if (t >= tz - 1e-4) room = texture2D(tRoom, vec2(h.x / uAspect, h.y)).rgb;
  else if (t >= ty - 1e-4) room = d.y > 0.0 ? uWallC * 1.1 : uFloorC * (.8 + .2 * step(.5, fract(h.x * 5.0 + h.z * .3)));
  else room = uWallC * (.75 + .15 * dep);
  room *= uWarm * (.55 + .45 * dep + .25 * (1.0 - abs(vUv.x - .5) * 2.0));
  if (uCurtain > .5) {
    float cx = vUv.x < .5 ? vUv.x : 1.0 - vUv.x;
    if (cx < .17) { float fold = .82 + .18 * sin(vUv.x * 140.0); room = mix(room, uCurtC * fold * uWarm, .94); }
  }
  // superficie del cristal: ligera ondulación (vidrio antiguo)
  vec3 N = normalize(vN + vT * sin(vUv.y * 37.0 + vUv.x * 11.0) * .006 + vB * sin(vUv.x * 29.0) * .006);
  float NdV = max(dot(N, V), 0.0);
  float F = .05 + .95 * pow(1.0 - NdV, 5.0); F = clamp(F * 1.4 + .14, 0.0, .96);
  vec3 R = reflect(-V, N);
  vec3 env = mix(uSkyB, uSkyA, clamp(R.y * 1.5, 0.0, 1.0));
  if (uHasEnv > .5) env = textureCube(tEnv, R).rgb;
  vec3 col = mix(room * (1.0 - uTint) + vec3(.55, .7, .8) * uTint * .4, env, F);
  float sd = max(dot(R, uSunDir), 0.0);
  col += uSunCol * (pow(sd, 700.0) * 9.0 + pow(sd, 60.0) * .35 + pow(sd, 8.0) * .06);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <fog_fragment>
}`;
function edGlassMat(kind, aspect) {
  const warm = kind === 'lab' ? [1, 1.02, 1.06] : kind === 'shop' ? [1.08, 1.02, .9] : [1.15, .98, .78];
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    tEnv: { value: null }, tRoom: { value: null }, uSunDir: { value: new THREE.Vector3(.4, .8, .3) }, uSunCol: { value: new THREE.Color(1, .95, .85) },
    uWarm: { value: new THREE.Vector3(...warm) }, uWallC: { value: new THREE.Color(kind === 'lab' ? '#cfdce6' : '#b89a78') }, uFloorC: { value: new THREE.Color(kind === 'lab' ? '#9aa8b4' : '#7a5232') },
    uCurtC: { value: new THREE.Color('#efe2c6') }, uSkyA: { value: new THREE.Color('#5a9ae0') }, uSkyB: { value: new THREE.Color('#dceefa') },
    uAspect: { value: aspect }, uDepth: { value: .9 }, uCurtain: { value: kind === 'house' ? 1 : 0 }, uHasEnv: { value: 0 }, uTint: { value: kind === 'lab' ? .25 : .08 },
  }]);
  u.tRoom.value = edRoomTex(kind); u.tEnv.value = edCube().texture;
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: ED_GLASS_V, fragmentShader: ED_GLASS_F, fog: true });
  ED.glass.push(m); return m;
}
// Una vez por mapa: captura del entorno (cubemap) y luz del sol para los cristales
function edSceneHooks() {
  if (WD.scene.userData.edHooks) return; WD.scene.userData.edHooks = true;
  ED.glass = ED.glass.filter(m => m.uniforms);
  let shot = 0;
  const sd = new THREE.Vector3();
  WD.dyn.push(() => {
    if (shot < 2 && ++shot === 2) {
      const cube = edCube(), m = WD.map, hid = [];
      WD.scene.traverse(o => { if (o.isMesh && o.visible && o.material && (o.material.envMap === cube.texture || (o.material.uniforms && o.material.uniforms.tEnv) || (typeof AG !== 'undefined' && AG.meshes.includes(o)))) { o.visible = false; hid.push(o); } });
      ED.cubeCam.position.set(m.w / 2, 1.3, m.h / 2 + 3); WD.scene.add(ED.cubeCam);
      ED.cubeCam.update(renderer, WD.scene); WD.scene.remove(ED.cubeCam);
      hid.forEach(o => o.visible = true);
      for (const g of ED.glass) g.uniforms.uHasEnv.value = 1;
    }
    if (!WD.sun) return;
    sd.copy(WD.sun.position).sub(WD.sun.target.position).normalize();
    const c = WD.sun.color, k = WD.sun.intensity * 1.2;
    for (const g of ED.glass) { g.uniforms.uSunDir.value.copy(sd); g.uniforms.uSunCol.value.setRGB(c.r * k, c.g * k, c.b * k); }
  });
}
function edBox(w, h, d) { const k = 'edb' + [w, h, d].map(v => v.toFixed(3)).join(','); return RI.geo[k] || (RI.geo[k] = riBoxUV(new THREE.BoxGeometry(w, h, d), w, h, d)); }
// barra (caja) entre dos puntos del grupo g
function edBar(g, a, b, w, h, mat, cast = true) {
  const d = b.clone().sub(a), L = d.length(), m = new THREE.Mesh(edBox(w, h, L), mat);
  m.position.copy(a).add(b).multiplyScalar(.5); g.add(m); g.updateWorldMatrix(true, false);
  m.lookAt(g.localToWorld(b.clone())); m.castShadow = cast; m.receiveShadow = true; return m;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- texturas
function edBrick(base, mortar = '#d6cec2') {
  const k = 'brk' + base + mortar; if (RI.tex[k]) return RI.tex[k];
  const S = 512, rows = 24, bh = S / rows, bw = S / 8, A = riRGB(base), M = riRGB(mortar), n = riFbm(201, 16, 16, 3);
  const cv = riPix(S, S, (x, y, o) => {
    const j = Math.floor(y / bh), off = j % 2 ? bw / 2 : 0, xx = (x + off) % S, i = Math.floor(xx / bw), lx = xx - i * bw, ly = y - j * bh;
    const e = Math.min(lx, bw - 1 - lx, ly, bh - 1 - ly), nz = n(x / S, y / S);
    if (e < 2.2) { const v = .82 + .22 * nz; o[0] = M[0] * v; o[1] = M[1] * v; o[2] = M[2] * v; o[3] = 40; o[4] = 245; return; }
    const hs = edHash(i, j), sp = edHash(x, y) > .965 ? .8 : 1;
    let v = (.8 + hs * .32) * (.88 + .22 * nz) * sp; if (e < 4) v *= .9;
    o[0] = riCl(A[0] * v * (1 + (hs - .5) * .12)); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v * (1 - (hs - .5) * .1));
    o[3] = riCl(e < 4 ? 150 : 205 + 40 * nz); o[4] = riCl(190 + 50 * nz);
  });
  return riSet(k, cv, 2);
}
function edClay(base) {
  const k = 'cly' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 512, rows = 10, th = S / rows, cols = 8, tw = S / cols, A = riRGB(base), n = riFbm(211, 8, 8, 4);
  const cv = riPix(S, S, (x, y, o) => {
    const j = Math.floor(y / th), off = j % 2 ? tw / 2 : 0, xx = (x + off) % S, i = Math.floor(xx / tw), lx = xx - i * tw, ly = y - j * th, t = ly / th;
    const barrel = Math.sin(PI * lx / tw), hs = edHash(i, j), nz = n(x / S, y / S);
    let v = (.86 + hs * .24) * (.5 + .5 * barrel) * (.9 + .18 * nz);
    if (t > .78) v *= 1 - (t - .78) * 2.6;          // sombra del borde de la teja de encima
    if (t < .06) v *= 1.12;                          // labio iluminado
    const moss = nz > .8 && edHash(x, y) > .85;
    o[0] = riCl(moss ? A[0] * v * .7 : A[0] * v); o[1] = riCl(moss ? A[1] * v * .8 + 12 : A[1] * v); o[2] = riCl(moss ? A[2] * v * .6 : A[2] * v);
    o[3] = riCl(barrel * 220 * (t > .78 ? .6 : 1)); o[4] = riCl(150 + 60 * nz);
  });
  return riSet(k, cv, 2);
}
function edSlate(base) {
  const k = 'sla' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 512, rows = 12, th = S / rows, A = riRGB(base), n = riFbm(221, 8, 8, 4), r = mulberry(13), cuts = [];
  for (let j = 0; j < rows; j++) { const c = [0]; let p = 0; while (p < S) { p += S * (.08 + r() * .06); c.push(Math.min(p, S)); } cuts.push(c); }
  const cv = riPix(S, S, (x, y, o) => {
    const j = Math.floor(y / th), ly = y - j * th, c = cuts[j]; let i = 0; while (i < c.length - 1 && x >= c[i + 1]) i++;
    const lx = x - c[i], wdt = c[i + 1] - c[i], e = Math.min(lx, wdt - 1 - lx), nz = n(x / S, y / S), hs = edHash(i, j);
    let v = (.78 + hs * .3) * (.9 + .2 * nz);
    if (e < 1.6) v *= .45; if (ly > th - 3) v *= .55; if (ly < 2) v *= 1.15;
    o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v * 1.04); o[3] = riCl(e < 1.6 || ly > th - 3 ? 40 : 200); o[4] = riCl(110 + 70 * nz);
  });
  return riSet(k, cv, 2);
}
function edAshlar(base) {
  const k = 'ash' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 512, A = riRGB(base), n = riFbm(231, 6, 6, 5), r = mulberry(17), rows = [], hs = [72, 52, 64, 48, 72, 56, 64, 84];
  let y0 = 0; for (const h of hs) { const c = [0]; let p = 0; while (p < S) { p += 70 + r() * 70; c.push(Math.min(p, S)); } rows.push({ y0, h, c }); y0 += h; }
  const cv = riPix(S, S, (x, y, o) => {
    let row = rows[0]; for (const rw of rows) if (y >= rw.y0) row = rw;
    const ly = y - row.y0, c = row.c; let i = 0; while (i < c.length - 1 && x >= c[i + 1]) i++;
    const lx = x - c[i], wd = c[i + 1] - c[i], e = Math.min(lx, wd - 1 - lx, ly, row.h - 1 - ly), nz = n(x / S, y / S), h2 = edHash(i, row.y0);
    if (e < 2.5) { o[0] = o[1] = o[2] = 200 * (.9 + .1 * nz); o[3] = 30; o[4] = 240; return; }
    let v = (.86 + h2 * .2) * (.8 + .32 * nz); if (e < 6) v *= .88 + e * .02;
    o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = riCl(e < 6 ? 120 + e * 15 : 180 + 70 * nz); o[4] = riCl(200 + 40 * nz);
  });
  return riSet(k, cv, 2);
}
function edCladding(base) {
  const k = 'cla' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 512, A = riRGB(base), n = riFbm(241, 8, 8, 3), pw = S / 2, ph = S / 4;
  const cv = riPix(S, S, (x, y, o) => {
    const i = Math.floor(x / pw), j = Math.floor(y / ph), lx = x - i * pw, ly = y - j * ph, e = Math.min(lx, pw - 1 - lx, ly, ph - 1 - ly), nz = n(x / S, y / S);
    let v = (.96 + edHash(i, j) * .05) * (.97 + .05 * nz);
    if (e < 2) v *= .62; else if (e < 4) v *= lx < 4 || ly < 4 ? 1.04 : .94;
    if ((lx - 14) ** 2 + (ly - 14) ** 2 < 5 || (lx - pw + 14) ** 2 + (ly - 14) ** 2 < 5) v *= .75; // remaches
    o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = e < 2 ? 30 : 200; o[4] = riCl(70 + 40 * nz);
  });
  return riSet(k, cv, 2);
}
function edGravel(base) {
  const k = 'grv' + base; if (RI.tex[k]) return RI.tex[k];
  const S = 256, A = riRGB(base), n = riFbm(251, 16, 16, 3);
  const cv = riPix(S, S, (x, y, o) => { const h = edHash(x, y), v = (.75 + .35 * n(x / S, y / S)) * (h > .8 ? 1.2 : h < .15 ? .7 : 1); o[0] = riCl(A[0] * v); o[1] = riCl(A[1] * v); o[2] = riCl(A[2] * v); o[3] = riCl(h * 255); o[4] = 245; });
  return riSet(k, cv, 1);
}
const mBrick = (b, m) => edTexMat('brk' + b + m, edBrick(b, m), { bumpScale: .008 });
const mClay = b => edTexMat('cly' + b, edClay(shade(b, .86)), { bumpScale: .012, envMapIntensity: .45 });
const mSlate = b => edTexMat('sla' + b, edSlate(b), { bumpScale: .008, envMapIntensity: .8 });
const mAshlar = b => edTexMat('ash' + b, edAshlar(b), { bumpScale: .01 });
const mClad = b => edTexMat('cla' + b, edCladding(b), { bumpScale: .004, envMapIntensity: .8 });
const mGravel = b => edTexMat('grv' + b, edGravel(shade(b, .62)), { bumpScale: .006, envMapIntensity: .12 });
const mPlasterE = b => edTexMat('pl' + b, riPlaster(b), { bumpScale: .005, envMapIntensity: .35 });

// interiores que se ven a través de los cristales
function edRoomTex(kind) {
  return riCanvasTex('room' + kind, 128, 128, (g, w, h) => {
    const warm = kind !== 'lab';
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, warm ? '#6a4a30' : '#cfe4f4'); gr.addColorStop(.6, warm ? '#c89060' : '#eef6ff'); gr.addColorStop(1, warm ? '#4a3020' : '#9ab0c4');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const lg = g.createRadialGradient(w * .6, h * .3, 2, w * .6, h * .3, 60); lg.addColorStop(0, warm ? 'rgba(255,230,170,.9)' : 'rgba(255,255,255,.9)'); lg.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
    if (kind === 'house') {
      g.fillStyle = 'rgba(60,40,30,.55)'; g.fillRect(10, 70, 40, 58); g.fillRect(80, 60, 30, 68);   // muebles a contraluz
      g.fillStyle = '#e8d8b8'; g.fillRect(0, 0, 22, h); g.fillRect(w - 22, 0, 22, h);                 // cortinas
      g.fillStyle = 'rgba(0,0,0,.15)'; for (let x = 3; x < 22; x += 5) { g.fillRect(x, 0, 1, h); g.fillRect(w - 22 + x, 0, 1, h); }
    } else if (kind === 'shop') {
      for (let s = 0; s < 3; s++) { g.fillStyle = '#7a5232'; g.fillRect(4, 30 + s * 32, w - 8, 4); for (let x = 8; x < w - 8; x += 9) { g.fillStyle = ['#e8505b', '#5fd08a', '#58e0d0', '#ffe066', '#8a5ad8'][(x + s) % 5]; g.fillRect(x, 14 + s * 32, 6, 16); } }
    } else if (kind === 'lab') {
      g.fillStyle = 'rgba(40,60,90,.5)'; g.fillRect(8, 50, 26, 78); g.fillRect(90, 56, 30, 72); g.fillStyle = '#5aff8c'; g.fillRect(12, 58, 18, 10); g.fillStyle = '#58e0d0'; g.fillRect(94, 62, 22, 12);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(20, 4, 90, 4);
    }
  });
}
function edTextTex(key, txt, o) {
  return riCanvasTex(key, o.w || 512, o.h || 96, (g, w, h) => {
    if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32); }
    g.font = o.font || `bold ${h * .5}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = 18; }
    if (o.shadow) { g.fillStyle = o.shadow; g.fillText(txt, w / 2 + 3, h / 2 + 4); }
    g.fillStyle = o.fg || '#fff'; g.fillText(txt, w / 2, h / 2 + 2);
  });
}

// ---------------------------------------------------------------- piezas comunes
// Ventana en la fachada (mira a +Z). y = centro.
function edWindow(g, x, y, z, w, h, o = {}) {
  const fr = ePaint(o.frame || '#f4f2ec', .4);
  riPut(g, new THREE.PlaneGeometry(w, h), edGlassMat(o.room || 'house', w / h), x, y, z + .022, 0, false);
  riPut(g, riRBox(w + .1, .05, .07, .01), fr, x, y + h / 2 + .025, z + .035);
  riPut(g, riRBox(w + .1, .05, .07, .01), fr, x, y - h / 2 - .025, z + .035);
  riPut(g, riRBox(.05, h, .07, .01), fr, x - w / 2 - .025, y, z + .035);
  riPut(g, riRBox(.05, h, .07, .01), fr, x + w / 2 + .025, y, z + .035);
  riPut(g, riRBox(.03, h, .04, .006), fr, x, y, z + .035, 0, false);
  riPut(g, riRBox(w, .03, .04, .006), fr, x, y + h * .12, z + .035, 0, false);
  riPut(g, riRBox(w + .2, .05, .13, .012), o.sill || ePaint('#e8e2d6', .6), x, y - h / 2 - .07, z + .06);
  if (o.lintel) riPut(g, riRBox(w + .22, .09, .06, .012), o.lintel, x, y + h / 2 + .1, z + .03);
  if (o.shutter) for (const s of [-1, 1]) {
    const sx = x + s * (w / 2 + w / 4 + .07), sm = ePaint(o.shutter, .5);
    riPut(g, riRBox(w / 2, h + .06, .03, .008), sm, sx, y, z + .02);
    for (let k = 0; k < 7; k++) riPut(g, riRBox(w / 2 - .06, .025, .02, .006), ePaint(shade(o.shutter, .8), .5), sx, y - h / 2 + .08 + k * (h - .1) / 7, z + .04, 0, false);
  }
  if (o.flowers) {
    riPut(g, riRBox(w + .08, .12, .14, .015), eWood('#7a4a2c', .7), x, y - h / 2 - .17, z + .09);
    const r = mulberry(Math.round(x * 100 + y * 7)), n = 14, im = new THREE.InstancedMesh(riSph(1, 8), riMat('fl', () => riStd({ color: 0xffffff, roughness: .6 })), n * 2), d = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n * 2; i++) { const leaf = i >= n; d.position.set(x - w / 2 + .04 + r() * w, y - h / 2 - .09 + (leaf ? .0 : .03 + r() * .04), z + .06 + r() * .08); d.scale.setScalar(leaf ? .045 : .025 + r() * .01); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, c.set(leaf ? '#3f7a3a' : ['#ff5d7a', '#ffd23a', '#ffffff', '#b58cff', '#ff8a3a'][i % 5])); }
    im.castShadow = true; g.add(im);
  }
}
function edLantern(g, x, y, z, col = 0xffd890) {
  const k = eMetal('#2a2a2e', .45);
  riPut(g, riRBox(.05, .14, .03, .006), k, x, y + .05, z + .015);
  riPut(g, riRBox(.03, .03, .16, .006), k, x, y + .14, z + .09);
  riPut(g, riRBox(.14, .03, .14, .01), k, x, y + .13, z + .17);
  riPut(g, riRBox(.11, .16, .11, .006), eGlass(), x, y + .03, z + .17, 0, false);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) riPut(g, riRBox(.012, .16, .012, .003), k, x + a * .055, y + .03, z + .17 + b * .055, 0, false);
  riPut(g, new THREE.ConeGeometry(.09, .07, 4), k, x, y + .18, z + .17).rotation.y = PI / 4;
  riPut(g, riSph(.03, 10), mGlow(col, 1.8), x, y + .03, z + .17, 0, false);
  const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: col, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false }));
  h.scale.set(.6, .6, 1); h.position.set(x, y + .03, z + .17); g.add(h);
}
function edPlantPot(g, x, z, s = 1, potCol = '#b8643a') {
  riPut(g, riLathe([[0, 0], [.12 * s, 0], [.15 * s, .26 * s], [.17 * s, .28 * s], [.17 * s, .3 * s], [0, .3 * s]], 18), riMat('cer' + potCol, () => riStd({ color: potCol, roughness: .7 })), x, 0, z);
  const r = mulberry(Math.round(x * 31 + z * 7));
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; riPut(g, riSph(1, 10), riMat('leaf#3f7a3a', () => riStd({ color: '#3f7a3a', roughness: .5, side: THREE.DoubleSide })), x + Math.cos(a) * .08 * s, (.42 + r() * .12) * s, z + Math.sin(a) * .08 * s).scale.setScalar((.1 + r() * .04) * s); }
  riPut(g, riSph(.13 * s, 10), riMat('leaf#4a8a44', () => riStd({ color: '#4a8a44', roughness: .5 })), x, .55 * s, z);
}
function edSmoke(g, x, y, z) {
  if (!OPT.particles) return;
  const n = 10, ps = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xd8d8dc, transparent: true, opacity: 0, depthWrite: false })); g.add(s); ps.push(s); }
  WD.dyn.push(t => ps.forEach((s, i) => { const k = (t * .18 + i / n) % 1; s.position.set(x + Math.sin(t * .7 + i) * .12 + k * .5, y + k * 2.2, z - k * .2); s.scale.setScalar(.25 + k * .9); s.material.opacity = Math.sin(k * PI) * .55; }));
}
// Puerta de madera con cuarterones (mira a +Z)
function edDoor(g, x, z, o = {}) {
  const dw = o.w || .68, dh = o.h || 1.34, col = o.col || '#6a3e22', fr = ePaint(o.frame || '#f2eee6', .45);
  riPut(g, new THREE.PlaneGeometry(dw + .02, dh + .02), ePaint('#1a1410', .9), x, dh / 2, z + .003, 0, false);
  riPut(g, riRBox(dw, dh, .05, .008), edM('door' + col, () => { const T = riWoodGrain(col); return edStd({ map: T.map, bumpMap: T.bump, bumpScale: .003, roughness: .32, envMap: edCube().texture, envMapIntensity: .35 }); }), x, dh / 2, z + .02);
  for (const [px, py, pw, ph] of [[-1, 1, .22, .42], [1, 1, .22, .42], [-1, -1, .22, .4], [1, -1, .22, .4]]) riPut(g, riRBox(pw, ph, .03, .02), eWood(shade(col, 1.12), .5), x + px * dw * .24, dh / 2 + py * dh * .23, z + .045);
  riPut(g, riSph(.028, 12), eMetal('#d8b050', .2), x + dw * .36, dh * .48, z + .07);
  riPut(g, riRBox(.05, .09, .015, .004), eMetal('#d8b050', .2), x + dw * .36, dh * .48, z + .05);
  for (const s of [-1, 1]) riPut(g, riRBox(.08, dh + .08, .07, .012), fr, x + s * (dw / 2 + .04), dh / 2 + .04, z + .035);
  riPut(g, riRBox(dw + .24, .1, .08, .015), fr, x, dh + .09, z + .04);
  riPut(g, riRBox(dw + .44, .09, .34, .02), mAshlar('#b8b2a6'), x, .045, z + .17);
  riPut(g, riRBox(dw - .02, .015, .26, .006), mFabric('#7a3a2a'), x, .1, z + .19, 0, false);
  if (o.number) { riPut(g, riRBox(.14, .1, .015, .004), ePaint('#2a3a5a', .4), x - dw / 2 - .2, dh * .8, z + .01); riPut(g, new THREE.PlaneGeometry(.12, .08), new THREE.MeshBasicMaterial({ map: edTextTex('num' + o.number, String(o.number), { w: 64, h: 48, fg: '#f4e8c8', font: 'bold 34px Georgia' }), transparent: true }), x - dw / 2 - .2, dh * .8, z + .019, 0, false); }
  if (o.lantern !== false) edLantern(g, x + dw / 2 + .26, dh * .78, z);
}

// ---------------------------------------------------------------- casa
function edHouse(b, g) {
  const W = b.w - .12, D = b.h - .12, H = 1.85, zf = D / 2, wall = edHex(b.wall), roof = edHex(b.roof), trim = '#5a3a24';
  // zócalo de piedra y muros de yeso
  riPut(g, edBox(W + .12, .34, D + .015), mAshlar('#a9a398'), 0, .17, 0);
  riPut(g, edBox(W, H - .34, D), mPlasterE(wall), 0, .34 + (H - .34) / 2, 0);
  riPut(g, riRBox(W + .05, .06, D + .015, .015), mAshlar('#c8c0b0'), 0, .36, 0);
  // sillares en las esquinas
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    const big = k % 2 === 0, yy = .5 + k * .27;
    riPut(g, riRBox(big ? .26 : .17, .25, .022, .008), mAshlar('#d8d0c0'), sx * (W / 2 - (big ? .13 : .085)), yy, zf + .011, 0, false);
    riPut(g, riRBox(.022, .25, big ? .17 : .26, .008), mAshlar('#d8d0c0'), sx * (W / 2 + .011), yy, zf - (big ? .085 : .13), 0, false);
  }
  // viga del alero
  riPut(g, riRBox(W + .08, .1, D + .08, .015), eWood(trim, .7), 0, H - .05, 0);
  // tejado a dos aguas con teja de barro
  const a = .6, half = D / 2 + .3, Hr = H + (D / 2) * Math.tan(a), len = half / Math.cos(a), eaveY = Hr - half * Math.tan(a);
  for (const s of [1, -1]) { const r = riPut(g, edBox(W + .5, .1, len), mClay(roof), 0, Hr - half / 2 * Math.tan(a) + .07, s * half / 2); r.rotation.x = a * s; }
  const ridge = riPut(g, riCyl(.075, .075, W + .55, 12), mClay(shade(roof, .85)), 0, Hr + .1, 0); ridge.rotation.z = PI / 2;
  for (const s of [1, -1]) riPut(g, riRBox(W + .52, .12, .04, .01), eWood(trim, .7), 0, eaveY + .02, s * (half + .02));
  for (const sx of [-1, 1]) for (const s of [1, -1]) edBar(g, V3(sx * (W / 2 + .26), eaveY + .05, s * (half + .02)), V3(sx * (W / 2 + .26), Hr + .12, 0), .05, .14, eWood(trim, .7));
  // hastiales
  const gs = new THREE.Shape(); gs.moveTo(-D / 2, 0); gs.lineTo(D / 2, 0); gs.lineTo(0, Hr - H); gs.closePath();
  const gg = new THREE.ShapeGeometry(gs);
  for (const sx of [-1, 1]) { const m = riPut(g, gg, mPlasterE(wall), sx * (W / 2 + .001), H, 0, PI / 2, false); m.material = edM('gab' + wall, () => { const mm = mPlasterE(wall).clone(); mm.side = THREE.DoubleSide; return mm; }); }
  // canalón y bajante
  const gut = riPut(g, riCyl(.045, .045, W + .5, 10), eMetal('#9aa0a6', .35), 0, eaveY - .03, half + .05); gut.rotation.z = PI / 2;
  riPut(g, riCyl(.028, .028, eaveY - .05, 8), eMetal('#9aa0a6', .35), -W / 2 + .08, (eaveY - .05) / 2, zf + .08);
  // chimenea de ladrillo con humo
  const chx = W / 2 - .75, chz = -D / 4, chTop = Hr + .55;
  riPut(g, edBox(.4, chTop - H, .4), mBrick('#9a4a34', '#cfc6b8'), chx, H + (chTop - H) / 2, chz);
  riPut(g, riRBox(.5, .07, .5, .015), mAshlar('#b8b0a4'), chx, chTop + .035, chz);
  riPut(g, riCyl(.07, .08, .16, 12), mClay('#8a4a30'), chx, chTop + .15, chz);
  edSmoke(g, chx, chTop + .25, chz);
  // fachada: puerta con tejadillo, ventanas con contraventanas y jardineras
  const door = b.doors[0] - (b.x + (b.w - 1) / 2);
  edDoor(g, door, zf, { col: b.roof === 0xd94f3d ? '#5a3a22' : '#2f4a3a', number: { casa: 1, casa2: 2 }[b.id] || 3 });
  const cw = 1.1;
  for (const s of [1, -1]) { const r = riPut(g, edBox(cw / 2 + .1, .05, .46), mClay(roof), door + s * cw / 4, 1.52, zf + .23); r.rotation.z = -s * .4; }
  for (const s of [-1, 1]) edBar(g, V3(door + s * .44, 1.24, zf + .01), V3(door + s * .44, 1.44, zf + .38), .04, .04, eWood(trim, .7));
  for (let i = b.x; i < b.x + b.w; i++) { if (Math.abs(i - b.doors[0]) < 1) continue; edWindow(g, i - (b.x + (b.w - 1) / 2), 1.1, zf, .52, .6, { shutter: Math.abs(i - b.doors[0]) >= 1.5 ? shade(roof, .85) : null, flowers: true, lintel: mAshlar('#d8d0c0') }); }
  edPlantPot(g, door - .55, zf + .2, .9); edPlantPot(g, door + .62, zf + .2, .75, '#d8d0c0');
  // ventana lateral (se ve en los bordes de la pantalla)
  for (const sx of [-1, 1]) { const sg = new THREE.Group(); sg.position.set(sx * W / 2, 0, 0); sg.rotation.y = sx * PI / 2; g.add(sg); edWindow(sg, 0, 1.1, 0, .5, .55, { shutter: shade(roof, .85) }); }
}

// ---------------------------------------------------------------- tienda
function edShop(b, g) {
  const W = b.w - .12, D = b.h - .12, H = 2.05, zf = D / 2, roof = edHex(b.roof), door = b.doors[0] - (b.x + (b.w - 1) / 2);
  riPut(g, edBox(W + .1, .2, D + .1), mAshlar('#8a8680'), 0, .1, 0);
  riPut(g, edBox(W, H - .2, D), mBrick('#a8503a', '#d8cfc0'), 0, .2 + (H - .2) / 2, 0);
  // cornisa y peto
  riPut(g, riRBox(W + .14, .08, D + .14, .02), ePaint('#f2ead8', .5), 0, H + .04, 0);
  riPut(g, riRBox(W + .22, .06, D + .22, .02), ePaint('#f2ead8', .5), 0, H + .11, 0);
  for (let x = -W / 2 + .2; x < W / 2; x += .3) riPut(g, riRBox(.08, .06, .06, .01), ePaint('#e6dcc6', .5), x, H - .02, zf + .05, 0, false);
  for (const [w, d, x, z] of [[W + .1, .08, 0, D / 2], [W + .1, .08, 0, -D / 2], [.08, D, -W / 2, 0], [.08, D, W / 2, 0]]) riPut(g, edBox(w, .24, d), mBrick('#a8503a', '#d8cfc0'), x, H + .26, z);
  for (const [w, d, x, z] of [[W + .16, .14, 0, D / 2], [W + .16, .14, 0, -D / 2], [.14, D, -W / 2, 0], [.14, D, W / 2, 0]]) riPut(g, riRBox(w, .04, d, .01), ePaint('#f2ead8', .5), x, H + .4, z);
  riPut(g, edBox(W - .05, .02, D - .05), mGravel('#8a8682'), 0, H + .16, 0);
  // escaparate de madera pintada
  const fp = ePaint(roof, .45), fpD = ePaint(shade(roof, .7), .5), x0 = -W / 2 + .12, x1 = W / 2 - .12;
  riPut(g, riRBox(x1 - x0 + .1, 1.62, .06, .01), fpD, 0, .81 + .02, zf + .01);
  for (const px of [x0, x1, door - .45, door + .45]) riPut(g, riRBox(.12, 1.62, .1, .015), fp, px, .83, zf + .05);
  for (const [a, c] of [[x0 + .06, door - .51], [door + .51, x1 - .06]]) {
    const w = c - a, xm = (a + c) / 2;
    if (w < .2) continue;
    riPut(g, riRBox(w, .32, .08, .01), fp, xm, .2, zf + .045);
    riPut(g, riRBox(w - .1, .2, .02, .02), ePaint(shade(roof, 1.15), .4), xm, .2, zf + .09);
    riPut(g, new THREE.PlaneGeometry(w, 1.1), new THREE.MeshBasicMaterial({ map: edRoomTex('shop'), color: new THREE.Color(.9, .88, .84) }), xm, .93, zf + .02, 0, false);
    riPut(g, new THREE.PlaneGeometry(w, 1.1), eGlass(), xm, .93, zf + .06, 0, false);
    riPut(g, riRBox(w, .05, .1, .01), fp, xm, 1.5, zf + .05);
  }
  // puerta acristalada con cartel de ABIERTO
  riPut(g, new THREE.PlaneGeometry(.72, 1.36), new THREE.MeshBasicMaterial({ map: edRoomTex('shop'), color: new THREE.Color(.75, .72, .68) }), door, .7, zf + .02, 0, false);
  riPut(g, riRBox(.08, 1.4, .06, .01), fp, door - .34, .7, zf + .06); riPut(g, riRBox(.08, 1.4, .06, .01), fp, door + .34, .7, zf + .06);
  riPut(g, riRBox(.7, .08, .06, .01), fp, door, 1.38, zf + .06); riPut(g, riRBox(.7, .22, .06, .01), fp, door, .12, zf + .06);
  riPut(g, new THREE.PlaneGeometry(.62, 1.1), eGlass(), door, .78, zf + .07, 0, false);
  riPut(g, riRBox(.03, .3, .04, .01), eMetal('#d8b050', .2), door + .24, .75, zf + .1);
  riPut(g, new THREE.PlaneGeometry(.3, .12), new THREE.MeshBasicMaterial({ map: edTextTex('open', 'ABIERTO', { w: 128, h: 48, bg: '#c83a2a', fg: '#fff', font: 'bold 22px sans-serif' }) }), door, 1.08, zf + .075, 0, false);
  riPut(g, riRBox(1, .08, .34, .02), mAshlar('#b8b2a6'), door, .04, zf + .17);
  // rótulo
  riPut(g, riRBox(W - .3, .36, .07, .015), fpD, 0, 1.79, zf + .05);
  riPut(g, new THREE.PlaneGeometry(W - .4, .28), edStd({ map: edTextTex('shopsign', b.sign || 'TIENDA', { w: 512, h: 96, bg: roof, fg: '#f2d27a', border: '#f2d27a', shadow: 'rgba(0,0,0,.35)', font: 'bold 56px Georgia, serif' }), roughness: .35, metalness: .2 }), 0, 1.79, zf + .09, 0, false);
  // toldo a rayas con faldón festoneado
  const awT = riCanvasTex('awn' + roof, 256, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f8f4ea' : roof; c.fillRect(i * 32, 0, 32, h); } const id = c.getImageData(0, 0, w, h); for (let k = 0; k < id.data.length; k += 4) { const v = .9 + Math.random() * .12; id.data[k] *= v; id.data[k + 1] *= v; id.data[k + 2] *= v; } c.putImageData(id, 0, 0); });
  awT.wrapS = THREE.RepeatWrapping;
  const aw = new THREE.PlaneGeometry(W - .1, .62, 1, 6), ap = aw.attributes.position;
  for (let i = 0; i < ap.count; i++) { const v = (ap.getY(i) + .31) / .62; ap.setY(i, 0); ap.setZ(i, (1 - v) * .62); ap.setY(i, -(1 - v) * .26 - Math.sin((1 - v) * PI) * .03); }
  aw.computeVertexNormals(); const auv = aw.attributes.uv; for (let i = 0; i < auv.count; i++) auv.setX(i, auv.getX(i) * (W - .1) / 1.0);
  const awMat = edM('awn' + roof, () => edStd({ map: awT, roughness: .9, side: THREE.DoubleSide, envMapIntensity: .2 }));
  riPut(g, aw, awMat, 0, 1.6, zf + .02);
  const valT = riCanvasTex('val' + roof, 256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f8f4ea' : roof; c.fillRect(i * 32, 0, 32, 18); c.beginPath(); c.arc(i * 32 + 16, 18, 16, 0, PI); c.fill(); } });
  valT.wrapS = THREE.RepeatWrapping; valT.repeat.x = (W - .1) / 1.0;
  riPut(g, new THREE.PlaneGeometry(W - .1, .14), edM('val' + roof, () => edStd({ map: valT, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 })), 0, 1.27, zf + .64, 0, false);
  for (const s of [-1, 1]) edBar(g, V3(s * (W / 2 - .1), 1.62, zf + .02), V3(s * (W / 2 - .1), 1.34, zf + .62), .02, .02, eMetal('#2a2a2e', .4));
  // letrero colgante, farol, frutero y planta
  const hang = new THREE.Group(); hang.position.set(W / 2 - .05, 1.55, zf + .05); g.add(hang);
  riPut(hang, riRBox(.04, .04, .45, .01), eMetal('#2a2a2e', .4), 0, 0, .2);
  const sw = new THREE.Group(); sw.position.set(0, -.02, .35); hang.add(sw);
  riPut(sw, riRBox(.3, .3, .03, .01), eWood('#6a4228', .6), 0, -.18, 0);
  const pic = riCanvasTex('blade', 64, 64, (c, w, h) => { c.fillStyle = '#f2e6c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8505b'; c.beginPath(); c.moveTo(24, 16); c.lineTo(40, 16); c.lineTo(40, 24); c.lineTo(48, 40); c.quadraticCurveTo(48, 52, 32, 52); c.quadraticCurveTo(16, 52, 16, 40); c.lineTo(24, 24); c.fill(); c.fillStyle = '#7a5232'; c.fillRect(26, 10, 12, 6); });
  for (const s of [1, -1]) riPut(sw, new THREE.PlaneGeometry(.24, .24), edStd({ map: pic, roughness: .6 }), 0, -.18, s * .017, s < 0 ? PI : 0, false);
  WD.dyn.push(t => { sw.rotation.x = Math.sin(t * 1.3) * .08; });
  edLantern(g, -W / 2 + .05, 1.15, zf);
  const cx = x0 + .35;
  riPut(g, riRBox(.5, .3, .32, .01), eWood('#b8905a', .8), cx, .27, zf + .22);
  for (let i = 0; i < 10; i++) riPut(g, riSph(.055, 10), riMat('fr' + (i % 3), () => riStd({ color: ['#c8282a', '#d8a020', '#7ab83a'][i % 3], roughness: .35 })), cx - .17 + (i % 4) * .11, .46 + (i > 7 ? .05 : 0), zf + .14 + Math.floor(i / 4) * .09);
  for (const s of [-1, 1]) riPut(g, riCyl(.015, .015, .12, 6), eWood('#7a5a3a', .8), cx + s * .2, .06, zf + .22);
  edPlantPot(g, x1 - .1, zf + .2, .85, '#e8e2d6');
}

// ---------------------------------------------------------------- laboratorio
function edLab(b, g) {
  const W = b.w - .12, D = b.h - .12, H = 2.25, zf = D / 2, accent = edHex(b.roof), door = b.doors[0] - (b.x + (b.w - 1) / 2);
  riPut(g, edBox(W + .1, .16, D + .1), riMat('EDconc', () => { const T = riPlaster('#8c8e90'); return edStd({ map: T.map, bumpMap: T.bump, bumpScale: .006, roughness: .9 }); }), 0, .08, 0);
  riPut(g, edBox(W, H - .16, D), mClad('#eef1f4'), 0, .16 + (H - .16) / 2, 0);
  riPut(g, riRBox(W + .03, .18, D + .03, .01), ePaint(accent, .35), 0, H - .3, 0);
  for (const [w, d, x, z] of [[W + .06, .1, 0, D / 2], [W + .06, .1, 0, -D / 2], [.1, D, -W / 2, 0], [.1, D, W / 2, 0]]) riPut(g, riRBox(w, .1, d, .01), eMetal('#c8ccd2', .3), x, H + .05, z);
  riPut(g, edBox(W - .05, .02, D - .05), mGravel('#9a9c9e'), 0, H + .01, 0);
  // banda de ventanas corrida (muro cortina)
  const yb = .62, yt = 1.62, hh = yt - yb, gaps = [[-W / 2 + .2, door - .62], [door + .62, W / 2 - .2]], mul = eMetal('#3a3e44', .35);
  for (const [a, c] of gaps) {
    const w = c - a, xm = (a + c) / 2; if (w < .3) continue;
    riPut(g, new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ map: edRoomTex('lab'), color: new THREE.Color(.8, .86, .92) }), xm, (yb + yt) / 2, zf + .004, 0, false);
    riPut(g, new THREE.PlaneGeometry(w, hh), eGlass(), xm, (yb + yt) / 2, zf + .03, 0, false);
    for (let x = a; x <= c + .001; x += w / Math.max(1, Math.round(w / .5))) riPut(g, riRBox(.04, hh + .04, .06, .006), mul, x, (yb + yt) / 2, zf + .03);
    riPut(g, riRBox(w + .04, .05, .08, .006), mul, xm, yt, zf + .04); riPut(g, riRBox(w + .04, .06, .12, .006), mul, xm, yb, zf + .05);
    riPut(g, riRBox(w + .04, .03, .06, .006), mul, xm, yb + hh * .7, zf + .035, 0, false);
  }
  // entrada: puertas correderas de cristal y marquesina con focos
  riPut(g, new THREE.PlaneGeometry(1.12, 1.62), new THREE.MeshBasicMaterial({ map: edRoomTex('lab'), color: new THREE.Color(.85, .9, .95) }), door, .81, zf + .004, 0, false);
  for (const s of [-1, 1]) { riPut(g, new THREE.PlaneGeometry(.52, 1.56), eGlass(), door + s * .27, .8, zf + .04 + (s > 0 ? .01 : 0), 0, false); riPut(g, riRBox(.04, 1.58, .05, .006), mul, door + s * .53, .8, zf + .04); riPut(g, riRBox(.03, .4, .04, .006), eMetal('#d8dde2', .15), door + s * .06, .85, zf + .07); }
  riPut(g, riRBox(1.12, .06, .06, .006), mul, door, 1.62, zf + .04);
  riPut(g, riRBox(1.7, .08, .8, .02), ePaint('#f4f6f8', .3), door, 1.72, zf + .4);
  riPut(g, riRBox(1.72, .04, .82, .01), ePaint(accent, .35), door, 1.77, zf + .4);
  for (const s of [-1, 1]) riPut(g, new THREE.CircleGeometry(.05, 16), mGlow(0xfff6e0, 1.6), door + s * .45, 1.675, zf + .45, 0, false).rotation.x = PI / 2;
  riPut(g, riRBox(1.5, .06, .5, .015), riMat('EDconc', () => edStd({ color: 0x9a9c9e, roughness: .9 })), door, .03, zf + .25);
  // rótulo luminoso y emblema
  const sgW = Math.min(W - 1.2, 3.6);
  riPut(g, new THREE.PlaneGeometry(sgW, .34), new THREE.MeshBasicMaterial({ map: edTextTex('labsign', b.sign || 'LABORATORIO', { w: 1024, h: 96, fg: '#ffffff', glow: '#9ad0ff', font: "bold 62px 'Trebuchet MS', sans-serif" }), transparent: true, toneMapped: false }), -.3, H - .3, zf + .03, 0, false);
  const em = riCanvasTex('labemb', 128, 128, (c, w, h) => { c.strokeStyle = '#58e0d0'; c.lineWidth = 8; c.shadowColor = '#58e0d0'; c.shadowBlur = 12; c.beginPath(); c.arc(64, 64, 48, 0, PI * 2); c.stroke(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; c.beginPath(); c.arc(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 8, 0, PI * 2); c.stroke(); } });
  riPut(g, new THREE.PlaneGeometry(.42, .42), new THREE.MeshBasicMaterial({ map: em, transparent: true, toneMapped: false }), sgW / 2 + .05, H - .3, zf + .035, 0, false);
  // cubierta: placas solares, máquinas de aire, antena y parabólica
  const solar = riCanvasTex('solar', 128, 96, (c, w, h) => { c.fillStyle = '#c8ccd2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const gr = c.createLinearGradient(0, 0, 20, 22); gr.addColorStop(0, '#1e3a7a'); gr.addColorStop(1, '#0e1a3a'); c.fillStyle = gr; c.fillRect(3 + i * 21, 3 + j * 23, 19, 21); c.fillStyle = 'rgba(200,220,255,.25)'; c.fillRect(3 + i * 21, 13 + j * 23, 19, 1); } });
  const solM = edM('solar', () => edStd({ map: solar, roughness: .15, metalness: .4, envMapIntensity: 1.5 }));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const p = new THREE.Group(); p.position.set(-W / 2 + .9 + i * 1.15, H + .25, -D / 2 + .55 + j * .75); p.rotation.x = -.35; g.add(p);
    riPut(p, riRBox(1.04, .04, .66, .008), eMetal('#c8ccd2', .3), 0, 0, 0);
    riPut(p, new THREE.PlaneGeometry(1.0, .62), solM, 0, .021, 0, 0, false).rotation.x = -PI / 2;
    riPut(g, riCyl(.02, .02, .3, 6), eMetal('#8a8e94', .4), p.position.x, H + .12, p.position.z + .2);
  }
  for (let i = 0; i < 2; i++) {
    const ax = W / 2 - .55, az = -D / 2 + .5 + i * .7;
    riPut(g, riRBox(.6, .38, .5, .03), ePaint('#d8dce0', .45), ax, H + .2, az);
    for (let k = 0; k < 6; k++) riPut(g, riRBox(.58, .015, .01, .003), ePaint('#9aa0a6', .5), ax, H + .07 + k * .045, az + .255, 0, false);
    riPut(g, new THREE.TorusGeometry(.16, .015, 6, 24), eMetal('#5a5e64', .4), ax, H + .395, az, 0, false).rotation.x = PI / 2;
    const fan = new THREE.Group(); fan.position.set(ax, H + .395, az); g.add(fan);
    for (let k = 0; k < 4; k++) { const bl = riPut(fan, riRBox(.14, .006, .05, .002), eMetal('#3a3e44', .4), .07, 0, 0, 0, false); const p = new THREE.Group(); p.rotation.y = k * PI / 2; p.add(bl); fan.add(p); }
    WD.dyn.push(t => { fan.rotation.y = t * (6 + i); });
  }
  const mx = W / 2 - .6, mz = D / 2 - .6;
  riPut(g, riCyl(.03, .03, .9, 8), eMetal('#b8bcc2', .3), mx, H + .45, mz);
  const dish = new THREE.Group(); dish.position.set(mx, H + .9, mz); dish.rotation.set(-.7, .6, 0); g.add(dish);
  riPut(dish, riLathe([[0, 0], [.12, .01], [.24, .045], [.34, .1], [.35, .11]], 28), edM('dish', () => edStd({ color: 0xf0f2f4, roughness: .4, side: THREE.DoubleSide })), 0, 0, 0);
  edBar(dish, V3(0, .1, 0), V3(0, .4, 0), .015, .015, eMetal('#8a8e94', .35));
  riPut(dish, riCyl(.03, .03, .06, 8), ePaint('#3a3e44', .4), 0, .42, 0);
  riPut(g, riCyl(.012, .02, 1.6, 6), eMetal('#b8bcc2', .3), -W / 2 + .4, H + .8, -D / 2 + .35);
  for (let k = 0; k < 3; k++) { const r = riPut(g, riCyl(.006, .006, .4 - k * .1, 4), eMetal('#b8bcc2', .3), -W / 2 + .4, H + .9 + k * .35, -D / 2 + .35, 0, false); r.rotation.z = PI / 2; }
  const blink = riPut(g, riSph(.035, 10), mGlow(0xff3030, 1.8), -W / 2 + .4, H + 1.62, -D / 2 + .35, 0, false);
  WD.dyn.push(t => { blink.visible = (t % 1.4) < .25; });
  // jardineras de hormigón
  for (const s of [-1, 1]) {
    const px = door + s * 1.05;
    riPut(g, riRBox(.5, .32, .32, .02), riMat('EDconc', () => edStd({ color: 0x9a9c9e, roughness: .9 })), px, .16, zf + .2);
    riPut(g, riRBox(.46, .02, .28, .005), ePaint('#3a2a1e', .95), px, .32, zf + .2, 0, false);
    for (let k = 0; k < 5; k++) riPut(g, new THREE.ConeGeometry(.05, .35 + (k % 2) * .12, 5), riMat('leaf#4a8a44', () => riStd({ color: '#4a8a44', roughness: .5 })), px - .16 + k * .08, .5 + (k % 2) * .06, zf + .2);
  }
}

// ---------------------------------------------------------------- santuario
function edPyramid(w, d, h) {
  const pts = [[-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2]], apex = [0, h, 0], pos = [], uv = [];
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[2] - a[2]), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, sl = Math.hypot(h, Math.hypot(mx, mz));
    pos.push(...a, ...b, ...apex); uv.push(0, 0, L, 0, L / 2, sl);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function edSanctuary(b, g) {
  const W = b.w - .12, D = b.h - .12, H = 2.0, zf = D / 2, roof = edHex(b.roof), door = b.doors[0] - (b.x + (b.w - 1) / 2);
  const stone = mAshlar('#e8e2ee'), white = ePaint('#f8f6fc', .4), gold = eMetal('#d8b060', .25);
  riPut(g, edBox(W + .16, .16, D + .16), mAshlar('#b8b0c4'), 0, .08, 0);
  riPut(g, edBox(W + .06, .12, D + .06), mAshlar('#cfc8d8'), 0, .22, 0);
  riPut(g, edBox(W, H - .28, D), stone, 0, .28 + (H - .28) / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { riPut(g, riRBox(.24, H - .2, .24, .02), white, sx * W / 2, .2 + (H - .2) / 2, sz * D / 2); riPut(g, riRBox(.3, .08, .3, .02), gold, sx * W / 2, H - .04, sz * D / 2); }
  riPut(g, riRBox(W + .2, .14, D + .2, .02), white, 0, H + .07, 0);
  riPut(g, riRBox(W + .22, .03, D + .22, .008), gold, 0, H + .01, 0);
  // tejado piramidal de pizarra con aristas doradas y cristal en la cúspide
  const rw = W + .44, rd = D + .44, rh = 1.55, ry = H + .14;
  riPut(g, edPyramid(rw, rd, rh), mSlate(roof), 0, ry, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) edBar(g, V3(sx * rw / 2, ry + .03, sz * rd / 2), V3(0, ry + rh + .02, 0), .05, .05, gold);
  riPut(g, riLathe([[0, 0], [.12, 0], [.1, .1], [.05, .2], [.08, .26], [0, .28]], 16), gold, 0, ry + rh - .05, 0);
  const cr = riPut(g, new THREE.OctahedronGeometry(.3, 0), edM('crys', () => edStd({ color: 0xd8c8ff, emissive: 0x7a4ae8, roughness: .08, metalness: .2, envMapIntensity: 2 })), 0, ry + rh + .55, 0, 0, false);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xb090ff, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.set(1.4, 1.4, 1); g.add(halo);
  const l = new THREE.PointLight(0xb090ff, .8, 5); g.add(l);
  WD.dyn.push(t => { cr.rotation.y = t * 1.5; const y = ry + rh + .55 + Math.sin(t * 2) * .1; cr.position.y = y; halo.position.set(0, y, 0); l.position.set(0, y, .3); halo.material.opacity = .5 + Math.sin(t * 3) * .1; });
  // portada: escalones, columnas, frontón y puerta en arco
  for (let k = 0; k < 3; k++) riPut(g, riRBox(1.6 - k * .14, .07, .38 - k * .1, .01), mAshlar('#d8d2e0'), door, .035 + k * .07, zf + .19 - k * .03);
  const colG = riLathe([[0, 0], [.13, 0], [.13, .05], [.1, .08], [.09, .1], [.08, 1.45], [.1, 1.5], [.13, 1.55], [.13, 1.6], [0, 1.6]], 18);
  for (const s of [-1, 1]) riPut(g, colG, white, door + s * .64, .2, zf + .22);
  riPut(g, riRBox(1.6, .14, .4, .015), white, door, 1.87, zf + .17);
  riPut(g, riRBox(1.62, .03, .42, .006), gold, door, 1.8, zf + .17);
  const ped = new THREE.Shape(); ped.moveTo(-.84, 0); ped.lineTo(.84, 0); ped.lineTo(0, .42); ped.closePath();
  riPut(g, new THREE.ExtrudeGeometry(ped, { depth: .36, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }), white, door, 1.94, zf - .01);
  riPut(g, new THREE.CircleGeometry(.11, 24), edStd({ map: riArtTex('aura'), roughness: .4 }), door, 2.08, zf + .385, 0, false);
  riPut(g, new THREE.TorusGeometry(.115, .015, 6, 24), gold, door, 2.08, zf + .385, 0, false);
  const dw = .7, dh = 1.15, ar = new THREE.Shape(); ar.moveTo(-dw / 2, 0); ar.lineTo(dw / 2, 0); ar.lineTo(dw / 2, dh); ar.absarc(0, dh, dw / 2, 0, PI, false); ar.closePath();
  riPut(g, new THREE.ShapeGeometry(ar), ePaint('#1a1420', .9), door, .2, zf + .003, 0, false);
  riPut(g, new THREE.ExtrudeGeometry(ar, { depth: .04, bevelEnabled: false }), eWood('#4a2a5a', .5), door, .2, zf + .005).scale.set(.94, .97, 1);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) riPut(g, riSph(.018, 8), gold, door + s * .16, .45 + k * .3, zf + .05, 0, false);
  riPut(g, new THREE.TorusGeometry(dw / 2 + .05, .05, 8, 24, PI), stone, door, .2 + dh, zf + .03);
  for (const s of [-1, 1]) riPut(g, riRBox(.1, dh, .08, .01), stone, door + s * (dw / 2 + .05), .2 + dh / 2, zf + .03);
  // vidrieras en arco
  const stain = riCanvasTex('stain', 64, 128, (c, w, h) => { const cols = ['#b08aff', '#58e0d0', '#f6d04a', '#e8505b', '#4a90e2', '#7af07a']; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { c.fillStyle = cols[(i + j * 2) % 6]; c.fillRect(i * 16, j * 16, 16, 16); } c.strokeStyle = '#1a1020'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16, h); c.stroke(); } for (let j = 0; j <= 8; j++) { c.beginPath(); c.moveTo(0, j * 16); c.lineTo(w, j * 16); c.stroke(); } c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(32, 40, 10, 0, PI * 2); c.fill(); });
  const ww = .42, wh = .7, ws = new THREE.Shape(); ws.moveTo(-ww / 2, 0); ws.lineTo(ww / 2, 0); ws.lineTo(ww / 2, wh); ws.absarc(0, wh, ww / 2, 0, PI, false); ws.closePath();
  const wg = new THREE.ShapeGeometry(ws), wuv = wg.attributes.uv, wpp = wg.attributes.position; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, (wpp.getX(i) + ww / 2) / ww, wpp.getY(i) / (wh + ww / 2));
  for (let i = b.x; i < b.x + b.w; i++) {
    if (Math.abs(i - b.doors[0]) < 1.5) continue; const x = i - (b.x + (b.w - 1) / 2);
    riPut(g, wg, new THREE.MeshBasicMaterial({ map: stain, color: new THREE.Color(1.1, 1.05, 1.15), toneMapped: false }), x, .75, zf + .01, 0, false);
    riPut(g, new THREE.TorusGeometry(ww / 2 + .04, .04, 8, 20, PI), white, x, .75 + wh, zf + .03);
    for (const s of [-1, 1]) riPut(g, riRBox(.07, wh, .07, .01), white, x + s * (ww / 2 + .04), .75 + wh / 2, zf + .03);
    riPut(g, riRBox(ww + .2, .05, .12, .01), white, x, .72, zf + .05);
  }
  for (const s of [-1, 1]) edLantern(g, door + s * 1.0, 1.25, zf, 0xd0b0ff);
}

// ---------------------------------------------------------------- Domo
function edDome(b, g) {
  const RX = 3.8, SZ = .776, door0 = b.doors.map(d => d - (b.x + (b.w - 1) / 2)), zf = b.h / 2;
  const gold = eMetal('#d8b060', .25), stone = mAshlar('#e4dccc');
  // anillo de piedra con arcos
  const ring = new THREE.CylinderGeometry(RX, RX + .1, 1.25, 72, 1, true); riUV(ring, PI * 2 * RX, 1.25);
  riPut(g, ring, stone, 0, .625, 0).scale.z = SZ;
  riPut(g, new THREE.CylinderGeometry(RX + .25, RX + .3, .16, 72), mAshlar('#b8b0a0'), 0, .08, 0).scale.z = SZ;
  for (const [y, r] of [[1.25, .07], [.18, .05]]) { const t = riPut(g, new THREE.TorusGeometry(RX + .03, r, 8, 72), y > 1 ? gold : mAshlar('#c8c0b0'), 0, y, 0, 0, false); t.rotation.x = PI / 2; t.scale.y = SZ; }
  const archS = new THREE.Shape(); archS.moveTo(-.22, 0); archS.lineTo(.22, 0); archS.lineTo(.22, .45); archS.absarc(0, .45, .22, 0, PI, false); archS.closePath();
  const archG = new THREE.ShapeGeometry(archS), dark = ePaint('#2a2238', .8);
  const emblems = ['#ee8130', '#4a90e2', '#7ac74c', '#f7d02c', '#9ec8e8', '#b08cff'];
  for (let i = 0; i < 28; i++) {
    const th = i / 28 * PI * 2, x = Math.cos(th) * RX, z = Math.sin(th) * RX * SZ;
    if (z > 1.6 && Math.abs(x) < 1.8) continue; // portada
    const nx = Math.cos(th) / RX, nz = Math.sin(th) / (RX * SZ), ry = Math.atan2(nx, nz);
    const a = new THREE.Group(); a.position.set(x * 1.002, 0, z * 1.002); a.rotation.y = ry; g.add(a);
    riPut(a, archG, dark, 0, .3, .01, 0, false);
    riPut(a, riRBox(.08, .08, .04, .01), gold, 0, .99, .02, 0, false);
    riPut(a, riRBox(.12, 1.05, .08, .01), mAshlar('#f0e8d8'), .38, .62, .02);
    if (i % 4 === 0 && z > 0) { const ei = (i / 4) % 6; riPut(a, new THREE.CircleGeometry(.11, 20), mGlow(emblems[ei], 1.1), 0, .55, .025, 0, false); riPut(a, new THREE.TorusGeometry(.12, .015, 6, 20), gold, 0, .55, .03, 0, false); }
  }
  // grada y arena vistas a través de la cúpula
  const fl = riCanvasTex('domofloor', 512, 512, (c, w, h) => {
    c.fillStyle = '#6a6270'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? '#8a8290' : '#a8a0b0'; c.beginPath(); c.arc(256, 256, 250 - k * 16, 0, PI * 2); c.fill(); }
    for (let k = 0; k < 7; k++) for (let i = 0; i < 60; i++) { if (edHash(k, i) < .5) continue; c.fillStyle = ['#e8505b', '#4a90e2', '#f6d04a', '#5fd08a', '#ffffff'][i % 5]; const a = i / 60 * PI * 2, rr = 242 - k * 16; c.beginPath(); c.arc(256 + Math.cos(a) * rr, 256 + Math.sin(a) * rr, 3, 0, PI * 2); c.fill(); }
    c.fillStyle = '#d8c08a'; c.beginPath(); c.arc(256, 256, 135, 0, PI * 2); c.fill();
    c.fillStyle = '#5a4a8a'; c.beginPath(); c.arc(256, 256, 95, 0, PI * 2); c.fill();
    c.strokeStyle = '#e8c060'; c.lineWidth = 5; c.beginPath(); c.arc(256, 256, 95, 0, PI * 2); c.stroke(); c.beginPath(); c.arc(256, 256, 30, 0, PI * 2); c.stroke(); c.beginPath(); c.moveTo(161, 256); c.lineTo(351, 256); c.stroke();
  });
  const floor = riPut(g, new THREE.CircleGeometry(RX - .05, 64), new THREE.MeshBasicMaterial({ map: fl, color: new THREE.Color(.85, .85, .9) }), 0, 1.24, 0, 0, false); floor.rotation.x = -PI / 2; floor.scale.y = SZ;
  // cúpula geodésica: cristal + estructura de tubos
  const R = 3.6, SY = .85;
  const glass = riPut(g, new THREE.IcosahedronGeometry(R, 2), edM('domeglass', () => edStd({ color: 0xcfeaff, roughness: .03, metalness: .5, transparent: true, opacity: .2, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false })), 0, 1.25, 0, 0, false);
  glass.scale.set(1, SY, SZ);
  const eg = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R, 2)), ep = eg.attributes.position, bars = [], nodes = {};
  for (let i = 0; i < ep.count; i += 2) {
    const a = V3(ep.getX(i), ep.getY(i) * SY + 1.25, ep.getZ(i) * SZ), c = V3(ep.getX(i + 1), ep.getY(i + 1) * SY + 1.25, ep.getZ(i + 1) * SZ);
    if (a.y < 1.2 && c.y < 1.2) continue; bars.push([a, c]);
    for (const p of [a, c]) if (p.y >= 1.2) nodes[p.toArray().map(v => v.toFixed(2)).join()] = p;
  }
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, 1, 6), eMetal('#f0f2f6', .25), bars.length), d = new THREE.Object3D(), up = V3(0, 1, 0);
  bars.forEach(([a, c], i) => { const v = c.clone().sub(a); d.position.copy(a).add(c).multiplyScalar(.5); d.quaternion.setFromUnitVectors(up, v.clone().normalize()); d.scale.set(1, v.length(), 1); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
  im.castShadow = true; g.add(im);
  const nl = Object.values(nodes), ni = new THREE.InstancedMesh(riSph(.05, 8), gold, nl.length);
  nl.forEach((p, i) => { d.position.copy(p); d.quaternion.identity(); d.scale.setScalar(1); d.updateMatrix(); ni.setMatrixAt(i, d.matrix); }); g.add(ni);
  riPut(g, riLathe([[0, 0], [.2, 0], [.15, .15], [.05, .4], [0, .45]], 16), gold, 0, 1.25 + R * SY - .02, 0);
  // núcleo de aura
  const core = riPut(g, new THREE.OctahedronGeometry(.55, 0), edM('core', () => edStd({ color: 0xd0b8ff, emissive: 0x8a5ae8, roughness: .05, metalness: .2, envMapIntensity: 2 })), 0, 2.6, 0, 0, false);
  const ch = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xb08cff, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false })); ch.scale.set(2.4, 2.4, 1); g.add(ch);
  const cl = new THREE.PointLight(0xb08cff, 1.2, 8); g.add(cl);
  const orb = [0, 1, 2].map(i => { const t = riPut(g, new THREE.TorusGeometry(.8 + i * .2, .012, 6, 48), mGlow(0xc8a8ff, 1.3), 0, 2.6, 0, 0, false); return t; });
  WD.dyn.push(t => { core.rotation.y = t; const y = 2.6 + Math.sin(t * 2) * .15; core.position.y = y; ch.position.y = y; cl.position.set(0, y, 0); orb.forEach((o, i) => { o.position.y = y; o.rotation.set(PI / 2 + Math.sin(t * .7 + i) * .6, t * (.5 + i * .3), 0); }); });
  // portada monumental
  const pz = zf - .55;
  riPut(g, edBox(3.0, 1.9, 1.1), stone, 0, .95, pz);
  riPut(g, riRBox(3.2, .16, 1.24, .03), mAshlar('#f0e8d8'), 0, 1.98, pz);
  riPut(g, riRBox(3.24, .04, 1.26, .01), gold, 0, 1.88, pz);
  for (const s of [-1, 1]) { riPut(g, riRBox(.34, 2.05, .34, .03), mAshlar('#f0e8d8'), s * 1.42, 1.02, pz + .42); riPut(g, riRBox(.42, .1, .42, .02), gold, s * 1.42, 2.06, pz + .42); }
  const portW = door0.length * .95 + .1, pa = new THREE.Shape(); pa.moveTo(-portW / 2, 0); pa.lineTo(portW / 2, 0); pa.lineTo(portW / 2, 1.05); pa.absarc(0, 1.05, portW / 2, 0, PI, false); pa.closePath();
  riPut(g, new THREE.ShapeGeometry(pa), ePaint('#1a1428', .9), (door0[0] + door0[door0.length - 1]) / 2, 0, pz + .556, 0, false);
  riPut(g, new THREE.TorusGeometry(portW / 2 + .06, .07, 8, 28, PI), gold, (door0[0] + door0[door0.length - 1]) / 2, 1.05, pz + .58);
  for (const dx of door0) { riPut(g, new THREE.PlaneGeometry(.82, 1.1), eGlass(), dx, .56, pz + .57, 0, false); riPut(g, riRBox(.04, 1.12, .05, .006), gold, dx + .42, .56, pz + .58); riPut(g, riRBox(.04, 1.12, .05, .006), gold, dx - .42, .56, pz + .58); }
  riPut(g, new THREE.PlaneGeometry(2.2, .42), edStd({ map: edTextTex('domosign', 'EL DOMO', { w: 512, h: 96, bg: '#2a2440', fg: '#e8c060', border: '#e8c060', font: 'bold 60px Georgia, serif' }), roughness: .4, metalness: .3 }), 0, 1.68, pz + .56, 0, false);
  for (let k = 0; k < 3; k++) riPut(g, riRBox(3.0 - k * .2, .06, .3, .01), mAshlar('#d8d0c0'), 0, .03 + k * .06, zf - .02 - k * .08);
  // mástiles con banderas al viento
  const flagT = riCanvasTex('flag', 128, 80, (c, w, h) => { c.fillStyle = '#7a5ad8'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8c060'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6); c.strokeStyle = '#e8c060'; c.lineWidth = 4; c.beginPath(); c.arc(64, 40, 18, 0, PI * 2); c.stroke(); c.fillStyle = '#f4ecff'; c.beginPath(); c.moveTo(64, 26); c.lineTo(74, 40); c.lineTo(64, 54); c.lineTo(54, 40); c.fill(); });
  for (const s of [-1, 1]) {
    const fx = s * 3.3, fz = zf - .9;
    riPut(g, riCyl(.035, .05, 3.3, 8), eMetal('#e8eaee', .25), fx, 1.65, fz);
    riPut(g, riSph(.07, 10), gold, fx, 3.33, fz);
    riPut(g, riCyl(.18, .22, .12, 12), mAshlar('#c8c0b0'), fx, .06, fz);
    const fg = new THREE.PlaneGeometry(.9, .56, 14, 4), fp = fg.attributes.position, base = Float32Array.from(fp.array);
    fg.translate(.45, 0, 0);
    const flag = riPut(g, fg, edM('flag', () => edStd({ map: flagT, roughness: .85, side: THREE.DoubleSide })), fx + .04, 2.95, fz, 0, true);
    WD.dyn.push(t => { for (let i = 0; i < fp.count; i++) { const x = base[i * 3] + .45, k = x / .9; fp.setZ(i, Math.sin(x * 6 - t * 5 + s) * .09 * k); fp.setY(i, base[i * 3 + 1] - k * k * .05 + Math.sin(x * 4 - t * 3) * .02 * k); fp.setX(i, x); } fp.needsUpdate = true; fg.computeVertexNormals(); });
  }
  // braseros a los lados de la portada
  for (const s of [-1, 1]) {
    const bx = s * 1.95, bz = zf - .2;
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; edBar(g, V3(bx + Math.cos(a) * .2, 0, bz + Math.sin(a) * .2), V3(bx + Math.cos(a) * .08, .7, bz + Math.sin(a) * .08), .03, .03, eMetal('#3a3036', .45)); }
    riPut(g, riLathe([[0, 0], [.08, 0], [.2, .08], [.24, .18], [.22, .19], [0, .14]], 18), eMetal('#3a3036', .4), bx, .7, bz);
    const fl1 = riPut(g, new THREE.ConeGeometry(.15, .45, 8), mGlow(0xff8a2a, 1.6), bx, 1.08, bz, 0, false), fl2 = riPut(g, new THREE.ConeGeometry(.08, .3, 8), mGlow(0xffe08a, 2), bx, 1.02, bz, 0, false);
    const fh = new THREE.Sprite(new THREE.SpriteMaterial({ map: riHaloTex(), color: 0xff9a40, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); fh.scale.set(1.1, 1.1, 1); fh.position.set(bx, 1.05, bz); g.add(fh);
    WD.dyn.push(t => { const f = 1 + Math.sin(t * 14 + s) * .12 + Math.sin(t * 23) * .06; fl1.scale.set(1, f, 1); fl2.scale.set(1, 2 - f, 1); fl1.rotation.y = t * 2; fh.material.opacity = .45 * f; });
  }
}

// ---------------------------------------------------------------- entrada
// Devuelve true si el edificio se ha construido aquí
function buildBuildingReal(b) {
  edSceneHooks();
  const f = { house: edHouse, shop: edShop, lab: edLab, sanctuary: edSanctuary, domo: edDome }[b.style];
  if (!f) return false;
  const g = new THREE.Group(); g.position.set(b.x + (b.w - 1) / 2, 0, b.y + (b.h - 1) / 2); WD.scene.add(g);
  f(b, g);
  return true;
}
