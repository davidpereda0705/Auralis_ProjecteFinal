'use strict';
/* =========================================================
   PERSONAJES 3D DE LOS INTERIORES
   - Abuelo, Nara, Ayudante, Enfermera, Sabio, Dependiente y Niño: modelos
     hechos en Blender (assets/models/crear-personajes-interiores.py,
     Blender/personajes_interiores.blend), incrustados en js/modelos.js.
   - Mamá: modelo de bloques generado aquí a partir de su aspecto (LOOKS).
   El jugador y los Auralis ya tienen modelo 3D propio y no se tocan.
   ========================================================= */

// Mapas interiores en los que los NPC se muestran en 3D
const INTERIOR_3D = new Set(['casa', 'casa2', 'lab', 'santuario', 'tienda']);
// Tamaño relativo de cada aspecto (el sprite del entrenador mide 1.38)
const NPC3D_SCALE = { kid: .78, old: .96 };

// Cara en pixel art (8x8), como la del sprite mirando hacia abajo
function npcFaceTex(L) {
  const c = mkCanvas(8, 8), x = c.getContext('2d');
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  R(L.skin, 0, 0, 8, 8);
  if (L.beard) R(L.hair, 1, 5, 6, 3);
  R('#222', 2, 3, 1, 2); R('#222', 5, 3, 1, 2); R('#fff', 2, 3, 1, 1); R('#fff', 5, 3, 1, 1);
  if (!L.beard) { R('#e8a090', 1, 6, 1, 1); R('#e8a090', 6, 6, 1, 1); R(shade(L.skin, .75), 3, 6, 2, 1); }
  else R(shade(L.skin, .6), 3, 6, 2, 1);
  if (L.glasses) { R('#2a2a40', 1, 3, 3, 1); R('#2a2a40', 4, 3, 3, 1); R('#2a2a40', 1, 4, 1, 1); R('#2a2a40', 6, 4, 1, 1); }
  return tex(c);
}

// Crea el modelo 3D de un aspecto. Mira hacia +Z (igual que el jugador) y tiene los pies en y = 0.
function npcModel(look) {
  const L = LOOKS[look]; if (!L) return null;
  const mats = {}, M = col => mats[col] || (mats[col] = new THREE.MeshLambertMaterial({ color: col }));
  const B = (w, h, d, col, x, y, z, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(col));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const rig = {};

  // piernas (pivotan en la cadera)
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * .085, .47, 0); body.add(leg);
    B(.14, .41, .15, L.pants, 0, -.205, 0, leg);
    B(.15, .07, .21, L.shoes, 0, -.435, .03, leg);
    rig[s < 0 ? 'legL' : 'legR'] = leg;
  }
  // torso (grupo propio para respirar e inclinarse)
  const torso = new THREE.Group(); torso.position.y = .46; body.add(torso); rig.torso = torso;
  B(.38, .38, .23, L.shirt, 0, .19, 0, torso);
  B(.39, .04, .24, shade(L.pants, .7), 0, .015, 0, torso); // cinturón
  if (L.coat) {
    // bata / abrigo: faldón hasta media pierna y franja delantera del color secundario
    B(.4, .22, .25, L.shirt, 0, -.09, 0, torso);
    B(.07, .52, .02, L.shirt2, 0, .1, .125, torso);
  } else B(.12, .07, .02, L.shirt2, 0, .34, .121, torso); // cuello
  if (L.pack) { B(.3, .3, .12, L.pack, 0, .2, -.17, torso); B(.3, .03, .13, shade(L.pack, .75), 0, .2, -.17, torso); }
  // brazos (pivotan en el hombro)
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * .245, .36, 0); torso.add(arm);
    B(.11, .3, .13, L.shirt, 0, -.13, 0, arm);
    B(.1, .08, .11, L.skin, 0, -.32, 0, arm);
    rig[s < 0 ? 'armL' : 'armR'] = arm;
  }
  // cabeza (pivota en el cuello)
  const head = new THREE.Group(); head.position.y = .38; torso.add(head); rig.head = head;
  const hs = .44, hy = .23;
  B(hs, hs, hs, L.skin, 0, hy, 0, head);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(hs * .98, hs * .98), new THREE.MeshLambertMaterial({ map: npcFaceTex(L) }));
  face.position.set(0, hy, hs / 2 + .003); head.add(face);
  // pelo: casquete, nuca, patillas y flequillo
  B(hs + .04, .11, hs + .04, L.hair, 0, hy + hs / 2 - .02, 0, head);
  B(hs + .04, hs * .75, .06, L.hair, 0, hy + .06, -hs / 2 - .01, head);
  for (const s of [-1, 1]) B(.04, .17, hs + .02, L.hair, s * (hs / 2 + .01), hy + .1, -.01, head);
  B(hs + .02, .05, .03, L.hair, 0, hy + hs / 2 - .085, hs / 2 + .01, head);
  if (L.long) {
    B(hs + .06, .5, .07, L.hair, 0, hy - .1, -hs / 2 - .03, head);
    for (const s of [-1, 1]) B(.05, .4, .14, L.hair, s * (hs / 2 + .025), hy - .02, .1, head);
  }
  if (L.spiky) for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 4), M(L.hair));
    c.position.set(-.16 + i * .08, hy + hs / 2 + .08, -.04 + (i % 2) * .06); c.rotation.z = (i - 2) * .18; c.castShadow = true; head.add(c);
  }
  if (L.hat) {
    B(hs + .06, .12, hs + .06, L.hat, 0, hy + hs / 2 + .04, 0, head);
    B(hs + .02, .03, .16, L.hatB || L.hat, 0, hy + hs / 2 - .02, hs / 2 + .08, head);
  }
  if (L.beard) B(.3, .12, .06, L.hair, 0, hy - .2, hs / 2, head);
  if (L.glasses) for (const s of [-1, 1]) B(.03, .03, .2, '#2a2a40', s * (hs / 2 + .01), hy + .03, .12, head);

  const k = NPC3D_SCALE[look] || 1;
  root.scale.setScalar(k);
  root.userData = { rig, body, ph: 0, seed: Math.random() * 10, walk: 0, yaw: 0, lx: null, lz: null, k };
  root.rotation.order = 'YXZ';
  return root;
}

// Personajes modelados en Blender (assets/models/crear-personajes-interiores.py): id del NPC -> [modelo, altura]
const NPC_BLENDER = {
  // Nara y Mamá usan los modelos con esqueleto de crear-personajes.py (world.js: attachNpcModel)
  grandpa: ['npc_abuelo', 1.33], assist: ['npc_ayudante', 1.38], nurse: ['npc_enfermera', 1.42],
  s_old: ['npc_sabio', 1.45], clerk: ['npc_dependiente', 1.42], t_kid: ['npc_nino', 1.08],
};
// Copia del modelo de Blender con materiales propios y sus piezas articuladas localizadas por nombre
function npcBlenderModel(id) {
  const def = NPC_BLENDER[id], base = def && MODEL[def[0]]; if (!base) return null;
  const inner = base.clone(true), copies = new Map(), rig = {};
  inner.traverse(o => {
    if (o.isMesh) {
      if (!copies.has(o.material)) copies.set(o.material, o.material.clone());
      o.material = copies.get(o.material); o.castShadow = true; o.receiveShadow = true;
    }
    const k = /^(legL|legR|armL|armR|torso|head)\.?\d*$/.exec(o.name);
    if (k && !rig[k[1]]) rig[k[1]] = o;
  });
  if (!rig.torso || !rig.head) return null;
  inner.scale.setScalar(def[1]); // el modelo base mide 1
  const root = new THREE.Group(); root.add(inner); root.rotation.order = 'YXZ';
  root.userData = { rig, body: inner, ph: 0, seed: Math.random() * 10, walk: 0, yaw: 0, lx: null, lz: null };
  return root;
}

// Pone el modelo 3D de interior en el personaje del NPC y oculta su sprite.
// (Distinto nombre que attachNpcModel de world.js, que pone los modelos con esqueleto.)
function attachInteriorModel(n) {
  const m = npcBlenderModel(n.id) || npcModel(n.look); if (!m) return;
  if (n.ch.model) n.ch.g.remove(n.ch.model); // sustituye al modelo con esqueleto, si lo tenía
  n.ch.g.add(m); n.ch.model = m; n.ch.interior3d = true; n.ch.m.material.visible = false;
  m.userData.yaw = m.rotation.y = Math.atan2(...DIRS[n.ch.dir]);
  m.userData.lx = n.wx; m.userData.lz = n.wz;
}

// Animación procedural: giro hacia donde mira, andar, respiración y gestos en reposo
function animNpc3d(n, dt, T) {
  const m = n.ch.model, u = m.userData, r = u.rig;
  const spd = Math.hypot(n.wx - u.lx, n.wz - u.lz) / Math.max(dt, 1e-3); u.lx = n.wx; u.lz = n.wz;
  u.walk += ((spd > .3 ? 1 : 0) - u.walk) * Math.min(1, dt * 10);
  u.ph += dt * 13 * u.walk;
  const w = u.walk, s = Math.sin(u.ph), t = T + u.seed;
  // girar hacia la dirección del NPC
  u.yaw = Math.atan2(...DIRS[n.ch.dir]);
  m.rotation.y = angLerp(m.rotation.y, u.yaw, Math.min(1, dt * 12));
  // piernas y brazos
  r.legL.rotation.x = s * .6 * w; r.legR.rotation.x = -s * .6 * w;
  const idleArm = Math.sin(t * 1.6) * .04 * (1 - w);
  r.armL.rotation.x = -s * .5 * w + idleArm; r.armR.rotation.x = s * .5 * w - idleArm;
  r.armL.rotation.z = -.06 - Math.abs(Math.sin(t * 1.1)) * .02; r.armR.rotation.z = .06 + Math.abs(Math.sin(t * 1.1)) * .02;
  // torso: respiración e inclinación al andar
  const br = Math.sin(t * 2.2);
  r.torso.scale.set(1 + br * .012, 1 + br * .02, 1 + br * .012);
  r.torso.rotation.x = .08 * w;
  // cabeza: mira un poco a los lados en reposo; si el jugador está cerca, lo mira
  let hy = Math.sin(t * .6) * .25 * (1 - w), hx = Math.sin(t * .9) * .04 * (1 - w);
  const dx = P.wx - n.wx, dz = P.wz - n.wz;
  if (w < .2 && dx * dx + dz * dz < 6.5) {
    let a = Math.atan2(dx, dz) - m.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) < 1.6) { hy = clamp(a, -.7, .7); hx = .08; }
  }
  r.head.rotation.y += (hy - r.head.rotation.y) * Math.min(1, dt * 6);
  r.head.rotation.x += (hx - r.head.rotation.x) * Math.min(1, dt * 6);
  // pequeño rebote al andar
  u.body.position.y = Math.abs(Math.cos(u.ph)) * .03 * w;
}
