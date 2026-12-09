'use strict';
/* =========================================================
   MODELOS 3D DE LOS AURALIS
   Los .glb (exportados de los .fbx de Blender) vienen incrustados en
   js/modelos.js (window.MODELOS). Si un modelo no carga, el juego
   sigue usando el sprite 2D de siempre.
   ========================================================= */
const MODEL = {}; // id base -> grupo normalizado: altura 1, pies en y=0, mirando a +Z

function loadModels() {
  if (!window.MODELOS || !THREE.GLTFLoader) return Promise.resolve();
  const loader = new THREE.GLTFLoader();
  return Promise.all(Object.entries(MODELOS).map(([id, b64]) => new Promise(res => {
    const fail = e => { console.warn('No se pudo cargar el modelo 3D de', id, e); res(); };
    try {
      const bin = atob(b64), buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      loader.parse(buf.buffer, '', gltf => { MODEL[id] = normModel(gltf.scene); res(); }, fail);
    } catch (e) { fail(e); }
  })));
}

function normModel(sc) {
  const done = new Set(); // varios trozos comparten material: convertir cada uno solo una vez
  sc.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const mt = o.material; if (done.has(mt)) return; done.add(mt);
    mt.metalness = 0;
    // Blender exporta colores lineales y el juego renderiza sin conversión sRGB: se pasan a sRGB
    // para que se vean como en los renders de Blender
    mt.color.convertLinearToSRGB(); mt.emissive.convertLinearToSRGB();
  });
  sc.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sc), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  sc.position.set(-c.x, -box.min.y, -c.z);
  // Los modelos muy anchos (alas, colas) se reducen un poco para que no tapen la escena
  const fit = new THREE.Group(); fit.add(sc); fit.scale.setScalar(1 / Math.max(sz.y, Math.max(sz.x, sz.z) * .6));
  const g = new THREE.Group(); g.add(fit);
  return g;
}

const hasModel = id => !!MODEL[(SPECIES[id] && SPECIES[id].base) || id];

// Copia de un modelo con materiales propios (para poder teñirla/desvanecerla sin afectar a las demás)
function monModel(id) {
  const s = SPECIES[id], base = MODEL[s.base || id];
  if (!base) return null;
  const m = base.clone(true), mats = [], tint = s.awake ? new THREE.Color(AWAKE_TINT[id]) : null, copies = new Map();
  m.traverse(o => {
    if (!o.isMesh) return;
    if (copies.has(o.material)) { o.material = copies.get(o.material); return; }
    const mt = o.material.clone(); copies.set(o.material, mt); o.material = mt;
    if (tint) { mt.color.lerp(tint, .22); mt.emissive.lerp(tint, .15); } // Forma Despertada: tinte elemental
    mt.userData = { c0: mt.color.clone(), e0: mt.emissive.clone(), op0: mt.opacity, tr0: mt.transparent };
    mats.push(mt);
  });
  m.userData.mats = mats;
  return m;
}

// Aplica el color (multiplicador) y la opacidad de un sprite al modelo: así los destellos,
// siluetas negras y desvanecimientos del combate funcionan igual con el modelo 3D.
function tintModel(m, col, op) {
  const lum = Math.min(1, Math.max(col.r, col.g, col.b));
  for (const mt of m.userData.mats) {
    const u = mt.userData;
    mt.color.copy(u.c0).multiply(col);
    mt.emissive.copy(u.e0).multiplyScalar(lum);
    const o = u.op0 * op, tr = u.tr0 || o < 1;
    if (tr !== mt.transparent) { mt.transparent = tr; mt.needsUpdate = true; }
    mt.opacity = o; mt.depthWrite = o >= 1;
  }
}

function disposeModel(m) { if (m) m.userData.mats.forEach(mt => mt.dispose()); }

// Estatua dorada (para los objetos 'statue' del mapa)
function statueModel(id) {
  const m = monModel(id); if (!m) return null;
  m.userData.mats.forEach(mt => { mt.color.set(0xd8c080); mt.emissive.set(0x2a2010); mt.roughness = .45; mt.metalness = .35; });
  return m;
}

const angLerp = (a, b, k) => { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return a + d * k; };
