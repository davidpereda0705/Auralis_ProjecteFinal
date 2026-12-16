'use strict';
/* =========================================================
   AGUA REALISTA
   · Shader propio: oleaje (ondas de Gerstner), dos capas de normales que se
     desplazan, reflejo plano en tiempo real del escenario (edificios, árboles,
     personajes y cielo), refracción del fondo con distorsión, absorción de la
     luz según la profundidad, cáusticas animadas, brillo del sol (Fresnel),
     espuma que rompe en la orilla y transparencia suave en el borde.
   · Ondas: lluvia sobre el agua, saltos de peces y charcos que salpican al pisarlos.
   · Charcos en los caminos, nenúfares con flores y juncos en lagos y bosque.
   Lo usa exterior3d.js (exGround y exFountain).
   ========================================================= */
const AG = { level: .03, meshes: [], mats: [], rt: null, cam: null, frame: -1, rip: [], ripI: 0, tex: {} };
const AG_RIPS = 8;

// ---------------------------------------------------------------- texturas que se repiten sin costuras
function agTileTex(key, S, waves, fn) {
  if (AG.tex[key]) return AG.tex[key];
  const r = mulberry(key.length * 977 + S), W = [];
  for (let i = 0; i < waves; i++) { let fx = 0, fy = 0; while (!fx && !fy) { fx = Math.round((r() - .5) * 2 * (2 + i * .7)); fy = Math.round((r() - .5) * 2 * (2 + i * .7)); } W.push([fx, fy, r() * PI * 2, 1 / Math.pow(Math.hypot(fx, fy), 1.15)]); }
  const c = mkCanvas(S, S), g = c.getContext('2d'), id = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let h = 0, dx = 0, dy = 0;
    for (const [fx, fy, ph, a] of W) { const k = PI * 2 * (fx * x + fy * y) / S + ph, s = Math.sin(k), co = Math.cos(k); h += a * s; dx += a * co * fx; dy += a * co * fy; }
    fn(id.data, (y * S + x) * 4, h, dx, dy);
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t._keep = true; t.anisotropy = 4;
  return AG.tex[key] = t;
}
// normales del agua (rgb) y ruido de espuma (a)
const agNormalTex = () => agTileTex('agNormal', 256, 40, (d, i, h, dx, dy) => {
  const nx = -dx * .055, ny = -dy * .055, l = Math.hypot(nx, ny, 1);
  d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
});
const agFoamTex = () => agTileTex('agFoam', 256, 56, (d, i, h) => {
  const v = Math.max(0, Math.min(1, .5 + h * .22)), f = Math.pow(1 - Math.abs(v - .5) * 2, 3);
  d[i] = d[i + 1] = d[i + 2] = f * 255; d[i + 3] = 255;
});

// ---------------------------------------------------------------- shader
const AG_VERT = `
uniform float uTime, uWave, uFixedDepth;
attribute float aDepth;
varying vec3 vWorld; varying float vDepth; varying vec4 vRefl; varying vec3 vWN;
uniform mat4 uTexMat;
#include <fog_pars_vertex>
vec3 gerstner(vec2 p, vec2 dir, float len, float amp, float spd, inout vec3 tan, inout vec3 bin) {
  float k = 6.2831853 / len, c = sqrt(9.8 / k) * spd, f = k * (dot(dir, p) - c * uTime), q = amp * k * .55;
  tan += vec3(-dir.x * dir.x * q * sin(f), dir.x * amp * k * cos(f), -dir.x * dir.y * q * sin(f));
  bin += vec3(-dir.x * dir.y * q * sin(f), dir.y * amp * k * cos(f), -dir.y * dir.y * q * sin(f));
  return vec3(dir.x * amp * .55 * cos(f), amp * sin(f), dir.y * amp * .55 * cos(f));
}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float d = uFixedDepth > 0.0 ? uFixedDepth : aDepth;
  float a = uWave * clamp(d * 1.4, 0.0, 1.0);
  vec3 tan = vec3(1.0, 0.0, 0.0), bin = vec3(0.0, 0.0, 1.0), off = vec3(0.0);
  off += gerstner(wp.xz, normalize(vec2(1.0, .35)), 3.1, .034 * a, .32, tan, bin);
  off += gerstner(wp.xz, normalize(vec2(-.45, 1.0)), 1.9, .022 * a, .36, tan, bin);
  off += gerstner(wp.xz, normalize(vec2(.8, -.6)), 1.15, .012 * a, .4, tan, bin);
  off += gerstner(wp.xz, normalize(vec2(-1.0, -.2)), .7, .006 * a, .45, tan, bin);
  off.y = clamp(off.y, -.022, .05); // nunca por debajo del fondo
  wp.xyz += off;
  vWN = normalize(cross(bin, tan));
  vWorld = wp.xyz; vDepth = d;
  vRefl = uTexMat * wp;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const AG_FRAG = `
uniform float uTime, uReflOn, uHasGround, uRain, uOpacity, uFixedDepth, uFoam, uMirror;
uniform sampler2D tRefl, tNormal, tFoam, tGround;
uniform vec2 uGroundSize, uGroundOff;
uniform vec3 uSunDir, uSunCol, uAmb, uSkyTop, uSkyHor, uDeep, uMid, uBed;
uniform vec4 uRip[${AG_RIPS}];
varying vec3 vWorld; varying float vDepth; varying vec4 vRefl; varying vec3 vWN;
#include <fog_pars_fragment>
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// cáusticas (rayas de luz enfocadas por el oleaje sobre el fondo)
float caustic(vec2 p, float t) {
  vec2 i = p; float c = 1.0, inten = .005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
// gotas de lluvia: anillos que se expanden en una rejilla aleatoria
vec2 rainRipples(vec2 p, float t) {
  vec2 acc = vec2(0.0);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (3.0 + float(k) * 1.7) + float(k) * 7.3, id = floor(q), f = fract(q) - .5;
    float rnd = h21(id), ph = fract(t * (.8 + rnd * .5) + rnd * 9.0);
    vec2 c = f - (vec2(h21(id + 3.1), h21(id + 5.7)) - .5) * .5;
    float d = length(c), r = ph * .45, w = exp(-pow((d - r) * 30.0, 2.0)) * (1.0 - ph);
    acc += normalize(c + 1e-4) * w * sin((d - r) * 60.0);
  }
  return acc;
}
void main() {
  float depth = uFixedDepth > 0.0 ? uFixedDepth : vDepth;
  vec2 wp = vWorld.xz;
  // normal: oleaje + dos capas de detalle + ondas
  vec3 n1 = texture2D(tNormal, wp * .21 + vec2(uTime * .021, uTime * .013)).xyz * 2.0 - 1.0;
  vec3 n2 = texture2D(tNormal, wp * .47 + vec2(-uTime * .017, uTime * .027)).xyz * 2.0 - 1.0;
  vec3 n3 = texture2D(tNormal, wp * 1.3 + vec2(uTime * .041, -uTime * .033)).xyz * 2.0 - 1.0;
  vec2 det = (n1.xy * .55 + n2.xy * .4 + n3.xy * .22) * (.35 + .65 * clamp(depth * 1.6, 0.0, 1.0));
  vec2 rip = vec2(0.0);
  for (int i = 0; i < ${AG_RIPS}; i++) {
    vec4 R = uRip[i]; float age = uTime - R.z; if (R.w <= 0.0 || age < 0.0 || age > 3.0) continue;
    vec2 dv = wp - R.xy; float d = length(dv), front = age * .55;
    float w = exp(-pow((d - front) * 7.0, 2.0)) * exp(-age * 1.1) * R.w;
    rip += normalize(dv + 1e-4) * sin((d - front) * 38.0) * w * .9;
  }
  if (uRain > 0.0) rip += rainRipples(wp, uTime) * uRain * .7;
  vec3 N = normalize(vec3(vWN.x, vWN.y, vWN.z) + vec3(det.x + rip.x, 0.0, det.y + rip.y));
  vec3 V = normalize(cameraPosition - vWorld);
  float NdV = max(dot(N, V), 0.0);
  float fres = .02 + .98 * pow(1.0 - NdV, 5.0);
  fres = clamp(fres * 1.5 + .06, 0.0, 1.0);
  fres = mix(fres, max(fres, .78), uMirror);
  // reflejo
  vec3 R = reflect(-V, N);
  vec3 sky = mix(uSkyHor, uSkyTop, pow(clamp(R.y, 0.0, 1.0), .6));
  vec3 refl = sky;
  if (uReflOn > .5) {
    vec4 rc = vRefl; rc.xy += N.xz * .09 * rc.w;
    vec3 sc = texture2DProj(tRefl, rc).rgb;
    refl = sc;
  }
  // refracción: el fondo, distorsionado y absorbido por la profundidad
  vec2 gOff = N.xz * .05 * clamp(depth, 0.0, 1.0);
  vec3 bed = uBed;
  if (uHasGround > .5) bed = texture2D(tGround, vec2((wp.x + uGroundOff.x) / uGroundSize.x, 1.0 - (wp.y + uGroundOff.y) / uGroundSize.y) + gOff / uGroundSize * 6.0).rgb;
  float sunUp = clamp(uSunDir.y, 0.0, 1.0);
  float ca = caustic(wp * 2.1 + N.xz * .5, uTime * .55) * .75 + caustic(wp * 3.4 + 3.0, uTime * .4) * .35;
  bed *= (uAmb + uSunCol * sunUp * .55) * 1.15;
  bed += uSunCol * ca * sunUp * .55 * exp(-depth * 1.1);
  float dd = depth * 1.25;
  vec3 trans = exp(-vec3(.9, .32, .2) * dd * 1.6);
  vec3 scatter = mix(uMid, uDeep, clamp(dd * .45, 0.0, 1.0)) * (uAmb + uSunCol * .5);
  vec3 refr = bed * trans + scatter * (1.0 - trans);
  // luz que atraviesa las crestas (subsurface)
  float sss = pow(max(dot(V, -uSunDir + N * .6), 0.0), 4.0) * clamp(vWorld.y - .03 + .02, 0.0, 1.0) * 6.0;
  refr += uMid * sss * .4;
  refr *= mix(1.0, .4, uMirror);
  vec3 col = mix(refr, refl, fres);
  // sol: reflejo fuerte y destellos
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 900.0) * 9.0 + pow(max(dot(N, H), 0.0), 120.0) * .6;
  col += uSunCol * spec * sunUp;
  // espuma: borde de la orilla y olas que rompen hacia ella
  vec2 fuv = wp * .9 + vec2(uTime * .03, 0.0);
  float fn = texture2D(tFoam, fuv).r, fn2 = texture2D(tFoam, wp * 2.3 - uTime * .05).r;
  float shore = 1.0 - smoothstep(0.0, .32, depth);
  float band = smoothstep(.55, 1.0, sin(depth * 9.0 - uTime * 1.7 + fn * 2.0) * .5 + .5) * (1.0 - smoothstep(.15, .75, depth));
  float foam = clamp(shore * (.45 + fn * .8) + band * fn2 * 1.3, 0.0, 1.0);
  foam *= (smoothstep(.0, .025, depth) * .9 + .1) * uFoam;
  col = mix(col, vec3(.97, .99, 1.0) * (uAmb + uSunCol * .75), foam * .85);
  // borde: se funde con la arena
  float alpha = smoothstep(0.0, .06, depth) * mix(.72, uOpacity, clamp(depth * 1.2, 0.0, 1.0));
  alpha = max(alpha, foam * .8 * smoothstep(0.0, .02, depth));
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <fog_fragment>
}`;

function agMaterial(o = {}) {
  const map = WD.map, sky = map && map.sky ? map.sky : ['#7ec8ff', '#d8f0ff'];
  const pal = Object.assign({ deep: '#0b3550', mid: '#1f7a8c', bed: '#8a8070' }, o.pal || {});
  const rips = []; for (let i = 0; i < AG_RIPS; i++) rips.push(new THREE.Vector4(0, 0, -99, 0));
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uWave: { value: o.wave == null ? 1 : o.wave }, uFixedDepth: { value: o.fixedDepth || 0 }, uReflOn: { value: o.refl ? 1 : 0 },
    uHasGround: { value: o.ground ? 1 : 0 }, uRain: { value: o.rain || 0 }, uFoam: { value: o.foam == null ? 1 : o.foam }, uMirror: { value: o.mirror || 0 }, uOpacity: { value: o.opacity || .96 },
    tRefl: { value: null }, tNormal: { value: null }, tFoam: { value: null }, tGround: { value: null }, uGroundSize: { value: new THREE.Vector2(1, 1) }, uGroundOff: { value: new THREE.Vector2(.5, .5) },
    uTexMat: { value: new THREE.Matrix4() }, uSunDir: { value: new THREE.Vector3(.4, .8, .3).normalize() }, uSunCol: { value: new THREE.Color(1, .95, .85) }, uAmb: { value: new THREE.Color(.55, .6, .65) },
    uSkyTop: { value: new THREE.Color(sky[0]) }, uSkyHor: { value: new THREE.Color(sky[1]) }, uDeep: { value: new THREE.Color(pal.deep) }, uMid: { value: new THREE.Color(pal.mid) }, uBed: { value: new THREE.Color(pal.bed) },
    uRip: { value: rips },
  }]);
  u.uTime = TIMEU; // reloj compartido del juego
  u.tNormal.value = agNormalTex(); u.tFoam.value = agFoamTex(); u.uRip.value = AG.rip;
  if (o.ground) { const X = EX.ground[map.id] && EX.ground[map.id].X; u.tGround.value = o.ground; if (X) { u.uGroundSize.value.set(X.EW, X.EH); u.uGroundOff.value.set(X.M + .5, X.M + .5); } else u.uGroundSize.value.set(map.w, map.h); }
  u.uTexMat = AG.texMatU; u.tRefl = AG.reflU;
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: AG_VERT, fragmentShader: AG_FRAG, transparent: true, depthWrite: false, fog: true, side: o.side || THREE.FrontSide });
  AG.mats.push(m);
  return m;
}

// ---------------------------------------------------------------- reflejo plano en tiempo real
AG.texMatU = { value: new THREE.Matrix4() };
AG.reflU = { value: null };
function agReflect(renderer, scene, camera) {
  if (AG.busy || !AG.rt || camera !== WD.cam || renderer.info.render.frame === AG.frame) return;
  AG.frame = renderer.info.render.frame;
  const sz = renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, sz.x * .5 | 0), h = Math.max(64, sz.y * .5 | 0);
  if (AG.rt.width !== w || AG.rt.height !== h) AG.rt.setSize(w, h);
  const N = new THREE.Vector3(0, 1, 0), P0 = new THREE.Vector3(camera.position.x, AG.level, camera.position.z);
  const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  if (camPos.y <= AG.level) return;
  const vc = AG.cam;
  const view = new THREE.Vector3().subVectors(P0, camPos).reflect(N).negate().add(P0);
  const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
  const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(camPos);
  const target = new THREE.Vector3().subVectors(P0, look).reflect(N).negate().add(P0);
  vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(N); vc.lookAt(target);
  vc.far = camera.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
  AG.texMatU.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  // plano de recorte oblicuo: no se refleja lo que hay bajo el agua
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(N, P0); plane.applyMatrix4(vc.matrixWorldInverse);
  const cp = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), pm = vc.projectionMatrix, q = new THREE.Vector4();
  q.x = (Math.sign(cp.x) + pm.elements[8]) / pm.elements[0]; q.y = (Math.sign(cp.y) + pm.elements[9]) / pm.elements[5]; q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14];
  cp.multiplyScalar(2 / cp.dot(q));
  pm.elements[2] = cp.x; pm.elements[6] = cp.y; pm.elements[10] = cp.z + 1; pm.elements[14] = cp.w;
  AG.busy = true;
  const vis = AG.meshes.map(m => m.visible); AG.meshes.forEach(m => m.visible = false);
  const prevRT = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(AG.rt); renderer.state.buffers.depth.setMask(true); if (renderer.autoClear === false) renderer.clear();
  renderer.render(scene, vc);
  renderer.setRenderTarget(prevRT); renderer.shadowMap.autoUpdate = prevShadow;
  AG.meshes.forEach((m, i) => m.visible = vis[i]);
  AG.busy = false;
}
function agAddMesh(mesh, primary) {
  AG.meshes.push(mesh); mesh.renderOrder = 2; mesh.frustumCulled = false;
  if (primary) mesh.onBeforeRender = (r, s, c) => agReflect(r, s, c);
  WD.scene.add(mesh); return mesh;
}

// ---------------------------------------------------------------- malla del agua (sigue la orilla curva del terreno)
// Rejilla de 1/8 de casilla sobre todo el área ampliada; cada vértice lleva su profundidad
// (0 justo en la orilla). Más allá del margen, el mar sigue con celdas grandes hasta el horizonte.
function agWaterGeo(m, X) {
  const sub = 8, M = X.M, x0 = -M - .5, z0 = -M - .5, NX = X.EW * sub, NZ = X.EH * sub;
  const wet = new Uint8Array((NX + 1) * (NZ + 1)), dep = new Float32Array((NX + 1) * (NZ + 1));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = x0 + i / sub, z = z0 + j / sub, k = j * (NX + 1) + i;
    if (X.cls(x, z) === 'W') { wet[k] = 1; dep[k] = Math.max(.012, X.depth(x, z)); }
  }
  const pos = [], dp = [], idx = [], vid = new Int32Array((NX + 1) * (NZ + 1)).fill(-1);
  const V = k => { if (vid[k] >= 0) return vid[k]; const i = k % (NX + 1), j = (k / (NX + 1)) | 0; vid[k] = pos.length / 3; pos.push(x0 + i / sub, 0, z0 + j / sub); dp.push(wet[k] ? dep[k] : 0); return vid[k]; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    if (!(wet[a] || wet[b] || wet[c] || wet[d])) continue;
    const A = V(a), Bv = V(b), Cv = V(c), D = V(d); idx.push(A, Cv, Bv, Bv, Cv, D);
  }
  // mar abierto fuera del área ampliada
  const ext = 60, xa = x0 - ext, xb = x0 + X.EW + ext, za = z0 - ext, zb = z0 + X.EH + ext, cell = 1;
  const seaAt = (x, z) => X.tk(Math.round(x), Math.round(z)) === 'W';
  const sv = new Map(), SV = (x, z, d) => { const key = x + ',' + z; if (sv.has(key)) return sv.get(key); const id = pos.length / 3; pos.push(x, 0, z); dp.push(d); sv.set(key, id); return id; };
  for (let z = za; z < zb; z += cell) for (let x = xa; x < xb; x += cell) {
    if (x >= x0 && x + cell <= x0 + X.EW && z >= z0 && z + cell <= z0 + X.EH) continue;
    if (!seaAt(x + cell / 2, z + cell / 2)) continue;
    const dd = (px, pz) => { const inside = px >= x0 && px <= x0 + X.EW && pz >= z0 && pz <= z0 + X.EH; return inside ? Math.max(.3, X.depth(px, pz)) : 2.5; };
    const A = SV(x, z, dd(x, z)), Bv = SV(x + cell, z, dd(x + cell, z)), Cv = SV(x, z + cell, dd(x, z + cell)), D = SV(x + cell, z + cell, dd(x + cell, z + cell));
    idx.push(A, Cv, Bv, Bv, Cv, D);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dp, 1)); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- ondas (peces, pisadas)
function agRipple(x, z, amp = 1) { const v = AG.rip[AG.ripI++ % AG_RIPS]; v.set(x, z, TIMEU.value, amp); }

// ---------------------------------------------------------------- charcos
// Formas orgánicas (varias manchas unidas), barro oscuro y brillante alrededor, reflejo de espejo.
function agPuddles(m, T) {
  const X = T.X, r = mulberry(m.w * 31 + m.h * 7), list = [];
  const n = { veloria: 5, bosque: 8, lago: 5, cumbre: 10, ruinas: 6 }[m.id] || 0;
  const cand = [];
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.grid[y][x] === 'P' && !m.warps[x + ',' + y] && !m.objs.some(o => Math.abs(o.x - x) < 2 && Math.abs(o.y - y) < 2) && X.cls(x, y) === 'P') cand.push([x, y]);
  for (let i = 0; i < n && cand.length; i++) {
    const k = (r() * cand.length) | 0, [x, y] = cand.splice(k, 1)[0];
    for (let j = cand.length - 1; j >= 0; j--) if (Math.abs(cand[j][0] - x) + Math.abs(cand[j][1] - y) < 3) cand.splice(j, 1);
    list.push([x + (r() - .5) * .3, y + (r() - .5) * .3, .42 + r() * .3, r() * 9, .7 + r() * .5]);
  }
  if (!list.length) return [];
  const shape = (seed, a, el) => 1 + .2 * Math.sin(a * 2 + seed) + .14 * Math.sin(a * 3 + seed * 1.7) + .08 * Math.sin(a * 5 + seed * 2.3) + .05 * Math.sin(a * 9 + seed);
  // barro mojado: más oscuro y más liso (brilla) alrededor de cada charco; se pinta una vez
  if (!T.wet) {
    T.wet = true; const cv = T.map.image, g = cv.getContext('2d'), px = cv.width / X.EW, gr = T.rough.image.getContext('2d');
    for (const [x, z, rad, seed, el] of list) {
      const cx = (x + X.M + .5) * px, cz = (z + X.M + .5) * px, path = k => { const p = new Path2D(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, rr = rad * shape(seed, a) * k * px; const xx = cx + Math.cos(a) * rr * el, zz = cz + Math.sin(a) * rr / el; i ? p.lineTo(xx, zz) : p.moveTo(xx, zz); } return p; };
      g.save(); g.globalCompositeOperation = 'multiply'; g.filter = 'blur(' + (px * .1 | 0) + 'px)'; g.fillStyle = 'rgb(196,186,170)'; g.fill(path(1.5)); g.fillStyle = 'rgb(172,160,142)'; g.fill(path(1.08)); g.restore();
      gr.save(); gr.filter = 'blur(' + (px * .08 | 0) + 'px)'; gr.fillStyle = 'rgb(70,70,70)'; gr.fill(path(1.35)); gr.restore();
    }
    T.map.needsUpdate = true; T.rough.needsUpdate = true;
  }
  const pos = [], dep = [], idx = [];
  for (const [px, pz, rad, seed, el] of list) {
    const seg = 40, c = pos.length / 3; pos.push(px, 0, pz); dep.push(.16);
    for (let i = 0; i < seg; i++) {
      const a = i / seg * PI * 2, rr = rad * shape(seed, a), cs = Math.cos(a) * el, sn = Math.sin(a) / el;
      pos.push(px + cs * rr * .55, 0, pz + sn * rr * .55); dep.push(.11);
      pos.push(px + cs * rr * .85, 0, pz + sn * rr * .85); dep.push(.05);
      pos.push(px + cs * rr, 0, pz + sn * rr); dep.push(0);
    }
    for (let i = 0; i < seg; i++) {
      const a = c + 1 + i * 3, b = c + 1 + ((i + 1) % seg) * 3;
      idx.push(c, b, a, a, b, a + 1, b, b + 1, a + 1, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeBoundingSphere();
  const mat = agMaterial({ refl: true, ground: T.map, wave: 0, foam: 0, mirror: 1, rain: m.weather === 'rain' ? 1 : .15, opacity: .95, pal: { deep: '#1e2226', mid: '#3a3e3a' } });
  const mesh = new THREE.Mesh(g, mat); mesh.position.y = .014; agAddMesh(mesh, false);
  // gotas que caen de vez en cuando y pisadas que salpican
  let last = 0;
  WD.dyn.push(t => {
    if (Math.random() < .015) { const [px, pz, rad] = list[(Math.random() * list.length) | 0]; agRipple(px + (Math.random() - .5) * rad, pz + (Math.random() - .5) * rad, .5); }
    if (t - last < .28 || !P.move) return;
    for (const [px, pz, rad] of list) if (Math.hypot(P.wx - px, P.wz - pz) < rad * 1.1) { agRipple(P.wx, P.wz, 1.5); last = t; break; }
  });
  return list;
}

// ---------------------------------------------------------------- vida en el agua: nenúfares, juncos y peces
function agLife(m, X) {
  if (m.biome !== 'grass' && m.biome !== 'forest') return;
  const r = mulberry(m.w * 53 + 11), pads = [], reeds = [], deepPts = [];
  const sea = m.id === 'veloria';
  const bridge = (x, z) => (m.grid[Math.round(z)] || [])[Math.round(x)] === 'B';
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (X.dWater[y * m.w + x] > 1) continue;
    for (let k = 0; k < 10; k++) {
      const px = x + r() - .5, pz = y + r() - .5; if (bridge(px, pz) || X.cls(px, pz) !== 'W') continue;
      const d = X.depth(px, pz);
      if (d > 1.4 && k < 2) deepPts.push([px, pz]);
      if (sea) continue;
      if (d > .9 && d < 2.6 && r() < .05) { const n = 2 + (r() * 4 | 0), cx = px, cz = pz; for (let q = 0; q < n; q++) { const qx = cx + (r() - .5) * .7, qz = cz + (r() - .5) * .7; if (X.cls(qx, qz) === 'W' && X.depth(qx, qz) > .5) pads.push([qx, qz, .08 + r() * .09, r() * 6, r() < .25]); } }
      if (d < .38 && r() < .4 * (1 - d / .38) * (m.biome === 'forest' ? 1.3 : 1)) reeds.push([px, pz, .38 + r() * .45, r() * 6]);
    }
  }
  const dmy = new THREE.Object3D(), c = new THREE.Color();
  // nenúfares
  if (pads.length) {
    const pg = new THREE.CircleGeometry(1, 20, .25, PI * 2 - .5); pg.rotateX(-PI / 2);
    const pm = exStd({ color: 0x3f8a3a, roughness: .45, envMapIntensity: .6, side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(pg, pm, pads.length); im.receiveShadow = true;
    const fl = pads.filter(p => p[4]), fg = new THREE.ConeGeometry(.045, .05, 7, 1, true); fg.translate(0, .025, 0);
    const fm = new THREE.InstancedMesh(fg, exStd({ color: 0xffb0d0, roughness: .5, side: THREE.DoubleSide }), Math.max(1, fl.length));
    const fc = new THREE.InstancedMesh(riSph(.018, 8), exStd({ color: 0xffd040, roughness: .5 }), Math.max(1, fl.length));
    const place = t => {
      let fi = 0;
      pads.forEach(([x, z, s, ry, f], i) => {
        const bob = Math.sin(t * 1.3 + x * 2.1 + z * 1.7) * .006, tilt = Math.sin(t * 1.1 + x) * .04;
        dmy.position.set(x, AG.level + .006 + bob, z); dmy.rotation.set(tilt, ry + Math.sin(t * .2 + z) * .15, 0); dmy.scale.setScalar(s); dmy.updateMatrix(); im.setMatrixAt(i, dmy.matrix);
        if (f) { dmy.scale.setScalar(1); dmy.position.y += .004; dmy.updateMatrix(); fm.setMatrixAt(fi, dmy.matrix); dmy.position.y += .03; dmy.updateMatrix(); fc.setMatrixAt(fi, dmy.matrix); fi++; }
      });
      im.instanceMatrix.needsUpdate = fm.instanceMatrix.needsUpdate = fc.instanceMatrix.needsUpdate = true;
    };
    pads.forEach((p, i) => im.setColorAt(i, c.setHSL(.3 + exH(i, 1) * .06, .45, .32 + exH(i, 2) * .1)));
    place(0); fm.count = fc.count = fl.length;
    WD.scene.add(im, fm, fc); WD.dyn.push(place);
  }
  // juncos con espadañas
  if (reeds.length) {
    const blade = new THREE.ConeGeometry(.012, 1, 4); blade.translate(0, .5, 0);
    const im = new THREE.InstancedMesh(blade, exSwayStd({ color: 0x4f7a34, roughness: .7 }, .06, .1), reeds.length);
    const tops = reeds.filter((_, i) => i % 3 === 0), cat = new THREE.CylinderGeometry(.018, .018, .09, 6);
    const tm = new THREE.InstancedMesh(cat, exStd({ color: 0x6a4228, roughness: .9 }), tops.length);
    reeds.forEach(([x, z, h, ry], i) => { dmy.position.set(x, -.05, z); dmy.rotation.set((exH(i, 1) - .5) * .25, ry, (exH(i, 2) - .5) * .25); dmy.scale.set(1, h, 1); dmy.updateMatrix(); im.setMatrixAt(i, dmy.matrix); im.setColorAt(i, c.setHSL(.24 + exH(i, 3) * .06, .45, .28 + exH(i, 4) * .12)); });
    tops.forEach(([x, z, h, ry], i) => { const k = i * 3; dmy.position.set(x + Math.sin((exH(k, 1) - .5) * .25) * 0, h - .08, z); dmy.rotation.set(0, 0, 0); dmy.scale.setScalar(1); dmy.updateMatrix(); tm.setMatrixAt(i, dmy.matrix); });
    im.castShadow = true; WD.scene.add(im, tm);
  }
  // peces que saltan
  if (deepPts.length && OPT.particles) {
    const fish = new THREE.Group(), body = riPut(fish, riSph(.06, 12), exStd({ color: sea ? 0xb8c4cc : 0xe8803a, metalness: .4, roughness: .3, envMapIntensity: 1.2 }), 0, 0, 0, 0, false);
    body.scale.set(.55, .6, 1.6); riPut(fish, new THREE.ConeGeometry(.045, .07, 4), body.material, 0, 0, -.11, 0, false).rotation.x = -PI / 2;
    fish.visible = false; WD.scene.add(fish);
    const dp = new Float32Array(30 * 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const drops = new THREE.Points(dg, new THREE.PointsMaterial({ size: .05, map: riHaloTex(), color: 0xf0f8ff, transparent: true, depthWrite: false, opacity: 0 })); drops.frustumCulled = false; WD.scene.add(drops);
    let next = 2 + r() * 3, jump = null; const dv = [];
    WD.dyn.push(t => {
      if (!jump && t > next) {
        const [x, z] = deepPts[(Math.random() * deepPts.length) | 0], a = Math.random() * PI * 2, len = .5 + Math.random() * .4;
        jump = { t0: t, x0: x + (Math.random() - .5) * .6, z0: z + (Math.random() - .5) * .6, dx: Math.cos(a) * len, dz: Math.sin(a) * len, dur: .75 + Math.random() * .3, hit: false };
        agRipple(jump.x0, jump.z0, 1.2); fish.visible = true;
        for (let i = 0; i < 30; i++) dv[i] = [Math.cos(i * 2.4) * (.3 + Math.random() * .4), 1 + Math.random() * 1.2, Math.sin(i * 2.4) * (.3 + Math.random() * .4)];
      }
      if (jump) {
        const k = (t - jump.t0) / jump.dur;
        if (k >= 1) { if (!jump.hit) agRipple(jump.x0 + jump.dx, jump.z0 + jump.dz, 1.5); jump.hit = true; fish.visible = false; }
        else { const x = jump.x0 + jump.dx * k, z = jump.z0 + jump.dz * k, y = AG.level + Math.sin(k * PI) * .55; fish.position.set(x, y, z); fish.rotation.set(-Math.cos(k * PI) * 1.1, Math.atan2(jump.dx, jump.dz), Math.sin(t * 30) * .2); }
        const st = t - jump.t0;
        for (let i = 0; i < 30; i++) { const s2 = i < 15 ? st : st - jump.dur, ox = i < 15 ? jump.x0 : jump.x0 + jump.dx, oz = i < 15 ? jump.z0 : jump.z0 + jump.dz; const tt = Math.max(0, s2); dp[i * 3] = ox + dv[i][0] * tt * .6; dp[i * 3 + 1] = s2 < 0 ? -9 : Math.max(-.2, AG.level + dv[i][1] * tt - 4.9 * tt * tt); dp[i * 3 + 2] = oz + dv[i][2] * tt * .6; }
        dg.attributes.position.needsUpdate = true; drops.material.opacity = st < jump.dur + .6 ? .9 : 0;
        if (st > jump.dur + .7) { jump = null; next = t + 3 + Math.random() * 5; }
      }
    });
  }
}

// ---------------------------------------------------------------- montaje en un mapa exterior
function agBuild(m, T) {
  AG.meshes = []; AG.mats = []; AG.rip.length = 0; for (let i = 0; i < AG_RIPS; i++) AG.rip.push(new THREE.Vector4(0, 0, -99, 0)); AG.ripI = 0;
  if (!AG.rt) { AG.rt = new THREE.WebGLRenderTarget(512, 512, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat }); AG.rt.texture.generateMipmaps = false; AG.cam = new THREE.PerspectiveCamera(); }
  AG.reflU.value = AG.rt.texture;
  const S = WD.scene, X = T.X;
  const rain = m.weather === 'rain' ? 1 : 0;
  const pal = m.id === 'lago' ? { deep: '#0a4a5a', mid: '#2a9aa0' } : m.biome === 'forest' ? { deep: '#0e3a2e', mid: '#2a7a5a' } : m.biome === 'stone' ? { deep: '#10283c', mid: '#3a6a88' } : { deep: '#08344e', mid: '#1c8aa0' };
  const hasSea = m.grid[m.h - 1].every(t => t === 'W') || m.grid[0].every(t => t === 'W');
  const wg = agWaterGeo(m, X);
  if (wg) { const mesh = new THREE.Mesh(wg, agMaterial({ refl: true, ground: T.map, rain, pal, wave: hasSea ? 1.3 : 1 })); mesh.position.y = AG.level; agAddMesh(mesh, true); }
  const pud = agPuddles(m, T);
  if (!wg && AG.meshes.length) AG.meshes[0].onBeforeRender = (r, s, c) => agReflect(r, s, c);
  agLife(m, X);
  // luz del sol y del cielo para el shader, cada fotograma
  const sd = new THREE.Vector3();
  WD.dyn.push(() => {
    if (!WD.sun) return;
    sd.copy(WD.sun.position).sub(WD.sun.target.position).normalize();
    const sc = WD.sun.color, si = WD.sun.intensity, hi = WD.hemi ? WD.hemi.intensity : .6;
    for (const mt of AG.mats) { const u = mt.uniforms; u.uSunDir.value.copy(sd); u.uSunCol.value.setRGB(sc.r * si * 1.1, sc.g * si * 1.1, sc.b * si * 1.1); u.uAmb.value.setRGB(.55 * hi / .6, .6 * hi / .6, .68 * hi / .6); }
  });
  // la lluvia también salpica en lagos y mar: algunas gotas grandes
  if (rain) WD.dyn.push(t => { if (Math.random() < .06 && AG.meshes.length) { const p = X.kind.indexOf('W'); if (p >= 0) { const i = (Math.random() * X.kind.length) | 0; if (X.kind[i] === 'W') agRipple(i % m.w + Math.random() - .5, (i / m.w | 0) + Math.random() - .5, .6); } } });
}
// Agua de la fuente (sin reflejo plano: está a otra altura)
function agPoolMat() {
  return agMaterial({ fixedDepth: .32, wave: .25, opacity: .9, side: THREE.DoubleSide, pal: { deep: '#0e4a6a', mid: '#3aaac8', bed: '#d8d0c0' } });
}
