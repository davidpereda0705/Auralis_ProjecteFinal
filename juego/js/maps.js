'use strict';
/* =========================================================
   MAPAS — Pueblo Veloria, entornos naturales, Domo e interiores
   ========================================================= */
const MAPS = {};
function defMap(id, meta, build) {
  const m = Object.assign({ id, npcs: [], objs: [], warps: {}, signs: [], paints: {}, triggers: [], buildings: [], encounters: null }, meta);
  m.grid = []; for (let y = 0; y < m.h; y++) m.grid.push(Array(m.w).fill(meta.fill || '.'));
  const api = {
    R(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j >= 0 && j < m.h && i >= 0 && i < m.w) m.grid[j][i] = c; },
    set(x, y, c) { if (m.grid[y]) m.grid[y][x] = c; },
    paint(x, y, w, h, col) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.paints[i + ',' + j] = col; },
    npc(o) { m.npcs.push(Object.assign({ dir: 'down' }, o)); },
    obj(o) { m.objs.push(o); },
    sign(x, y, text) { m.objs.push({ type: 'sign', x, y, text }); },
    warp(x, y, to, tx, ty, dir, extra) { m.warps[x + ',' + y] = Object.assign({ to, x: tx, y: ty, dir }, extra); },
    building(b) { m.buildings.push(b); },
    trigger(t) { m.triggers.push(t); },
  };
  build(api, m);
  MAPS[id] = m;
}

/* ---------------- PUEBLO VELORIA ---------------- */
defMap('veloria', { name: 'PUEBLO VELORIA', sub: 'Tranquilo y colorido', w: 30, h: 28, biome: 'grass', music: 'town', weather: 'petals',
  sky: ['#7ec8ff', '#d8f0ff'], fog: [18, 36], sun: 0xfff0d0 }, (a, m) => {
  a.R(0, 0, 30, 2, 'T'); a.R(0, 0, 2, 28, 'T'); a.R(28, 0, 2, 28, 'T');
  a.R(2, 22, 26, 2, 'S'); a.R(0, 24, 30, 4, 'W');
  a.R(0, 13, 2, 2, 'P'); a.R(28, 13, 2, 2, 'P');
  a.R(2, 13, 26, 2, 'P'); a.R(14, 8, 2, 14, 'P'); a.R(11, 9, 8, 4, 'P');
  a.R(5, 11, 1, 2, 'P'); a.R(24, 11, 1, 2, 'P');
  a.R(2, 20, 12, 1, 'P'); a.R(16, 21, 10, 1, 'P');
  a.R(14, 24, 2, 2, 'B');
  a.R(3, 3, 5, 2, 'f'); a.R(21, 3, 5, 2, 'f'); a.R(16, 17, 2, 2, 'f'); a.R(8, 22, 4, 1, 'f'); a.R(20, 22, 4, 1, 'f');
  [[9, 4], [9, 9], [20, 10], [3, 6], [26, 5], [13, 17], [18, 19], [2, 17], [27, 18], [27, 9], [10, 3]].forEach(([x, y]) => a.set(x, y, 'T'));
  a.building({ id: 'domo', style: 'domo', x: 11, y: 2, w: 8, h: 6, doors: [14, 15], to: 'domo', tx: 15, ty: 27 });
  a.building({ id: 'santuario', style: 'sanctuary', x: 3, y: 7, w: 5, h: 4, doors: [5], to: 'santuario', tx: 6, ty: 8, wall: 0xf4f0ff, roof: 0x7a5ad8, sign: 'SANTUARIO' });
  a.building({ id: 'tienda', style: 'shop', x: 22, y: 7, w: 5, h: 4, doors: [24], to: 'tienda', tx: 5, ty: 7, wall: 0xfff6e8, roof: 0x3d8fe0, sign: 'TIENDA' });
  a.building({ id: 'casa', style: 'house', x: 3, y: 16, w: 5, h: 4, doors: [5], to: 'casa', tx: 5, ty: 7, wall: 0xf3e3c3, roof: 0xd94f3d });
  a.building({ id: 'casa2', style: 'house', x: 9, y: 16, w: 4, h: 4, doors: [10], to: 'casa2', tx: 5, ty: 7, wall: 0xe8eef3, roof: 0x4f9a5a });
  a.building({ id: 'lab', style: 'lab', x: 19, y: 16, w: 7, h: 5, doors: [22], to: 'lab', tx: 7, ty: 9, wall: 0xeef2f5, roof: 0x3f74cf, sign: 'LABORATORIO' });
  a.obj({ type: 'fountain', x: 14, y: 10, w: 2, h: 2 });
  a.sign(12, 15, 'PUEBLO VELORIA\nUn pueblo tranquilo donde despierta la aventura.');
  a.sign(3, 12, '← BOSQUE SUSURRO\n   ↑ CUMBRE TORMENTA');
  a.sign(26, 12, 'LAGO ESPEJO →\n   ↓ CRÁTER ÍGNEO');
  a.sign(13, 8, 'EL DOMO\nArena de las seis pruebas elementales.');
  for (const y of [13, 14]) { a.warp(0, y, 'bosque', 23, y + 9, 'left'); a.warp(29, y, 'lago', 2, y - 2, 'right'); }
  a.npc({ id: 'v_old', x: 9, y: 11, look: 'old', dir: 'down', talk: ['ANCIANO: Hace años, los Auralis vivían en calma con nosotros.', 'ANCIANO: Ahora sus poderes se han desbordado... Dicen que solo quien domine los seis elementos podrá devolver el equilibrio.'] });
  a.npc({ id: 'v_girl', x: 19, y: 14, look: 'girl', dir: 'left', wander: 1, talk: ['CHICA: ¿Has visto la fuente de la plaza? Si bebes de ella, tus Auralis recuperan fuerzas.', 'CHICA: ¡Es agua que viene directamente de la Cumbre Tormenta!'] });
  a.npc({ id: 'v_fisher', x: 15, y: 25, look: 'fisher', dir: 'down', talk: ['PESCADOR: Desde este muelle se ve toda la isla de Veloria.', 'PESCADOR: Al este está el Lago Espejo. Más allá, el Cráter Ígneo... ¡no te quemes!'] });
  a.npc({ id: 'v_guard', x: 16, y: 8, look: 'ranger', dir: 'down', talk: () => G.flags.starter ? ['GUARDIA: El Domo está abierto. Seis Guardianes te esperan dentro, uno por elemento.'] : ['GUARDIA: El Domo es solo para viajeros con un Auralis. Ve primero al laboratorio de la Investigadora Nara.'] });
  a.npc({ id: 'v_kid', x: 7, y: 21, look: 'kid', dir: 'right', wander: 1, talk: ['NIÑO: ¡De mayor quiero ser Guardián del Domo!', 'NIÑO: Mi favorito es el de Aire. ¡Sus Auralis vuelan tan rápido que ni los ves!'] });
});

/* ---------------- BOSQUE SUSURRO ---------------- */
defMap('bosque', { name: 'BOSQUE SUSURRO', sub: 'Entorno natural', w: 26, h: 30, biome: 'forest', music: 'route', weather: 'leaves',
  sky: ['#9ad6a0', '#e2f6d8'], fog: [14, 30], sun: 0xf0ffd8,
  encounters: [['leafu', 3, 6, 40], ['veylo', 4, 6, 35], ['bublo', 4, 6, 25]] }, (a, m) => {
  a.R(0, 0, 26, 2, 'T'); a.R(0, 28, 26, 2, 'T'); a.R(0, 0, 2, 30, 'T'); a.R(24, 0, 2, 30, 'T');
  a.R(2, 2, 4, 11, 'T'); a.R(9, 9, 6, 4, 'T'); a.R(19, 3, 5, 9, 'T'); a.R(2, 16, 4, 1, 'T'); a.R(2, 17, 5, 6, 'T'); a.R(10, 21, 4, 2, 'T');
  a.R(2, 13, 3, 3, ','); a.set(5, 13, 'T'); a.set(5, 15, 'T'); a.set(5, 14, 'R');
  a.R(18, 15, 5, 5, 'G'); a.R(8, 16, 6, 4, 'G'); a.R(14, 2, 4, 4, 'G'); a.R(3, 24, 8, 3, 'G');
  a.R(19, 24, 4, 3, 'W');
  a.R(24, 22, 2, 2, 'P'); a.R(11, 0, 2, 2, 'P');
  a.R(16, 22, 8, 2, 'P'); a.R(16, 14, 2, 9, 'P'); a.R(6, 14, 11, 2, 'P'); a.R(6, 6, 2, 9, 'P'); a.R(6, 6, 7, 2, 'P'); a.R(11, 1, 2, 6, 'P');
  a.R(13, 24, 3, 2, 'f');
  a.obj({ type: 'crystal', x: 3, y: 14, item: 'superpocion', n: 1, lore: 'Un cristal de aura late con luz verde. Dentro hay algo atrapado...' });
  a.obj({ type: 'bush', x: 20, y: 13 }); a.obj({ type: 'bush', x: 9, y: 23 });
  a.obj({ type: 'item', x: 15, y: 3, item: 'auraball', n: 2 }); a.obj({ type: 'item', x: 22, y: 20, item: 'pocion', n: 1 });
  a.sign(22, 21, 'BOSQUE SUSURRO\nDicen que los árboles hablan cuando sopla el viento.');
  a.sign(13, 3, '↑ CUMBRE TORMENTA\nCuidado con los rayos.');
  for (const y of [22, 23]) a.warp(25, y, 'veloria', 2, y - 9, 'right');
  for (const x of [11, 12]) a.warp(x, 0, 'cumbre', x, 27, 'up');
  a.npc({ id: 'b_bug', x: 9, y: 8, look: 'bug', dir: 'up', sight: 3, trainer: { name: 'CAZABICHOS TEO', team: [['leafu', 5], ['veylo', 5]], money: 160, intro: '¡Eh! ¡Este bosque es mi territorio de caza!', lose: '¡Mis Auralis se han escapado volando!', after: 'El Bosque Susurro está lleno de Leafu. ¡Son difíciles de ver entre la hierba!' } });
  a.npc({ id: 'b_ranger', x: 15, y: 12, look: 'ranger', dir: 'down', sight: 3, trainer: { name: 'GUARDABOSQUES IRIA', team: [['bublo', 6], ['leafu', 7]], money: 220, intro: 'Protejo este bosque. ¡Demuéstrame que eres de fiar!', lose: 'Tienes buen corazón... y buenos Auralis.', after: 'La roca agrietada del oeste esconde algo. Un Auralis de Tierra podría romperla.' } });
  a.npc({ id: 'kael2', x: 11, y: 3, look: 'kael', dir: 'down', sight: 3, cond: () => !G.defeated.kael2, hideAfter: 1,
    trainer: { name: 'KAEL', team: 'kael2', money: 400, intro: '¡Te estaba esperando! He entrenado en este bosque. ¡Mira lo fuerte que soy ahora!', lose: 'Grr... ¡Otra vez! Está bien, me voy a la cumbre a entrenar más.', win: '¡Ja! ¡Vuelve cuando estés a mi altura!', music: 'trainer' } });
});

/* ---------------- CUMBRE TORMENTA ---------------- */
defMap('cumbre', { name: 'CUMBRE TORMENTA', sub: 'Cielos tormentosos', w: 24, h: 30, biome: 'stone', music: 'wild', weather: 'rain', storm: 1,
  sky: ['#3a4256', '#6a7488'], fog: [12, 28], sun: 0xc8d4ff, sunI: .5,
  encounters: [['veylo', 12, 15, 30], ['zappik', 12, 15, 30], ['brakos', 13, 16, 25], ['flamiki', 13, 15, 15]] }, (a, m) => {
  a.R(0, 0, 24, 1, 'C'); a.R(0, 0, 2, 30, 'C'); a.R(22, 0, 2, 30, 'C'); a.R(0, 29, 24, 1, 'C');
  a.R(11, 29, 2, 1, 'P');
  a.R(2, 11, 20, 3, 'C');
  for (let y = 11; y <= 13; y++) { a.set(13, y, '^'); a.set(17, y, 'v'); }
  a.R(11, 24, 2, 5, 'P'); a.R(5, 23, 8, 2, 'P'); a.R(5, 15, 2, 9, 'P'); a.R(5, 15, 10, 2, 'P'); a.R(13, 14, 2, 3, 'P');
  a.R(13, 5, 2, 6, 'P'); a.R(10, 4, 6, 2, 'P');
  a.R(3, 5, 6, 4, 'G'); a.R(16, 5, 5, 4, 'G'); a.R(8, 18, 6, 4, 'G'); a.R(15, 19, 5, 5, 'G');
  [[3, 26], [9, 26], [19, 16], [3, 2], [20, 2], [8, 2]].forEach(([x, y]) => a.set(x, y, 'r'));
  [[2, 20], [20, 22], [3, 14], [21, 9], [2, 9]].forEach(([x, y]) => a.set(x, y, 'T'));
  a.R(18, 25, 4, 1, 'C'); a.set(18, 26, 'C'); a.set(18, 27, 'R'); a.set(18, 28, 'C');
  a.obj({ type: 'crystal', x: 20, y: 27, item: 'revivir', n: 2, lore: 'Un cristal cargado de electricidad estática zumba en la penumbra.' });
  a.obj({ type: 'altar', x: 11, y: 2, w: 2, h: 1 });
  a.obj({ type: 'item', x: 4, y: 7, item: 'superball', n: 2 }); a.obj({ type: 'item', x: 19, y: 21, item: 'potenciador', n: 1 });
  a.sign(13, 27, 'CUMBRE TORMENTA\nLas corrientes de aire te llevarán al otro lado.');
  a.sign(15, 10, 'Corriente de aire descendente →');
  for (const x of [11, 12]) a.warp(x, 29, 'bosque', x, 2, 'down');
  // Paso hacia las Ruinas del Despertar (se abre con 4 emblemas)
  a.R(16, 0, 2, 5, 'P');
  a.sign(15, 3, '↑ RUINAS DEL DESPERTAR\nSolo los Viajeros con 4 emblemas del Domo pueden cruzar el sello.');
  const ruinGate = { need: () => Object.keys(G.emblems).length >= 4,
    msg: () => [`Un sello de aura antiguo bloquea el paso. Brilla débilmente... (${Object.keys(G.emblems).length}/4 emblemas)`] };
  for (const x of [16, 17]) a.warp(x, 0, 'ruinas', x - 5, 24, 'up', ruinGate);
  a.npc({ id: 'c_hiker', x: 9, y: 17, look: 'hiker', dir: 'up', sight: 2, trainer: { name: 'MONTAÑERO BRUNO', team: [['brakos', 13], ['brakos', 14]], money: 420, intro: '¡Las montañas forjan Auralis de piedra!', lose: '¡Me has dejado más plano que una llanura!', after: 'Si llevas un Auralis de Tierra, prueba a romper las rocas agrietadas.' } });
  a.npc({ id: 'c_scholar', x: 18, y: 7, look: 'scholar', dir: 'left', sight: 3, trainer: { name: 'EXPLORADORA NOA', team: [['zappik', 14], ['veylo', 15]], money: 480, intro: 'Estudio las tormentas de la cumbre. ¡Tus Auralis serán mi experimento!', lose: 'Fascinante... Tu vínculo con ellos es más fuerte que cualquier rayo.', after: 'El altar de la cumbre reacciona al aura. Dicen que allí empezó el Despertar.' } });
});

/* ---------------- RUINAS DEL DESPERTAR (zona de nivel alto, antes del Maestro) ---------------- */
defMap('ruinas', { name: 'RUINAS DEL DESPERTAR', sub: 'Donde todo comenzó', w: 24, h: 26, biome: 'stone', music: 'wild', weather: 'aura',
  sky: ['#4a3a6a', '#d8b8e0'], fog: [14, 32], sun: 0xffe0c0, sunI: .7,
  encounters: [['brakos', 16, 19, 18], ['zappik', 16, 19, 18], ['veylo', 16, 19, 18], ['leafu', 16, 18, 14], ['bublo', 16, 18, 14], ['flamiki', 16, 18, 10],
    ['brakonar', 19, 20, 2], ['zapprion', 19, 20, 2], ['veylaris', 19, 20, 2], ['leafaria', 19, 20, 2], ['bublorn', 19, 20, 2], ['flamikora', 19, 20, 2]] }, (a, m) => {
  a.R(0, 0, 24, 1, 'C'); a.R(0, 25, 24, 1, 'C'); a.R(0, 0, 1, 26, 'C'); a.R(23, 0, 1, 26, 'C');
  a.R(11, 25, 2, 1, 'P');
  // caminos
  a.R(11, 17, 2, 8, 'P'); a.R(4, 16, 16, 2, 'P'); a.R(4, 8, 2, 8, 'P'); a.R(18, 8, 2, 8, 'P'); a.R(4, 7, 16, 2, 'P'); a.R(11, 2, 2, 5, 'P');
  // hierba alta
  a.R(6, 18, 5, 5, 'G'); a.R(14, 19, 6, 4, 'G'); a.R(7, 10, 10, 5, 'G'); a.R(2, 2, 7, 4, 'G'); a.R(15, 2, 7, 4, 'G');
  // columnas y piedras de las ruinas
  [[2, 9], [2, 13], [21, 9], [21, 13], [8, 24], [15, 24], [9, 1], [14, 1], [2, 18], [21, 18]].forEach(([x, y]) => a.set(x, y, 'C'));
  [[3, 21], [20, 23], [6, 9], [17, 15], [1, 6], [22, 6]].forEach(([x, y]) => a.set(x, y, 'r'));
  a.R(6, 23, 1, 1, 'f'); a.R(17, 18, 2, 1, 'f');
  // objetos
  a.obj({ type: 'fountain', x: 21, y: 21, w: 1, h: 1, small: 1 });
  a.obj({ type: 'crystal', x: 2, y: 11, item: 'superpocion', n: 3, lore: 'Un cristal violeta, idéntico al del Altar del Despertar. Late muy despacio.' });
  a.obj({ type: 'statue', x: 9, y: 3, mon: 'veylo', text: 'Una estatua erosionada. La inscripción dice: "El primer Auralis que despertó voló sobre la isla durante siete días".' });
  a.obj({ type: 'statue', x: 14, y: 3, mon: 'brakos', text: 'Una estatua cubierta de musgo: "La roca recuerda lo que el viento olvida".' });
  a.obj({ type: 'item', x: 21, y: 3, item: 'superball', n: 2 }); a.obj({ type: 'item', x: 5, y: 20, item: 'revivir', n: 1 });
  a.obj({ type: 'item', x: 16, y: 12, item: 'potenciador', n: 1 });
  a.sign(13, 23, 'RUINAS DEL DESPERTAR\nAquí despertaron los primeros Auralis hace cien años.');
  for (const x of [11, 12]) a.warp(x, 25, 'cumbre', x + 5, 1, 'down');
  // entrenadores de nivel alto
  a.npc({ id: 'r_arq', x: 5, y: 12, look: 'scholar', dir: 'right', sight: 3, trainer: { name: 'ARQUEÓLOGO DARIO', team: [['brakos', 18], ['brakonar', 20]], money: 900,
    intro: '¡Cuidado! ¡No pises los fósiles! ...Bueno, ya que estás aquí, ¡combatamos!', lose: 'Tu Auralis es más duro que estas piedras milenarias.', after: 'Las estatuas del fondo cuentan cómo empezó el Despertar. Léelas.' } });
  a.npc({ id: 'r_acro', x: 18, y: 12, look: 'girl', dir: 'left', sight: 3, trainer: { name: 'ACRÓBATA ELIA', team: [['veylo', 19], ['zapprion', 20]], money: 950,
    intro: '¡Salto de columna en columna! ¿Podrás seguirme el ritmo?', lose: '¡Me has hecho perder el equilibrio!', after: 'A veces aparecen Auralis ya Despertados entre la hierba. ¡Son muy difíciles de capturar!' } });
  a.npc({ id: 'r_vet', x: 12, y: 8, look: 'ranger', dir: 'down', sight: 2, trainer: { name: 'VETERANA ROSA', team: [['bublorn', 20], ['leafaria', 21], ['flamikora', 21]], money: 1300,
    intro: 'Llegué a enfrentarme al Maestro hace veinte años. Si no puedes conmigo, no podrás con él.', lose: 'Ese vínculo... sí, estás preparado para el Maestro.', after: 'El Maestro usa seis Auralis Despertados. Lleva Polvos Vitales y Superpociones.' } });
  // misión secundaria: la Guardiana de las Ruinas
  a.npc({ id: 'r_keeper', x: 12, y: 2, look: 'cefiro', dir: 'down', talk: () => {
    if (G.flags.ruinQuest) return ['GUARDIANA DE LAS RUINAS: El aura de tus Auralis brilla con fuerza. Que el Despertar te acompañe.'];
    const aw = G.party.find(p => SPECIES[p.id].awake);
    if (!aw) return ['GUARDIANA DE LAS RUINAS: Custodio este lugar desde hace décadas.', 'GUARDIANA DE LAS RUINAS: Tráeme un Auralis Despertado en tu equipo y te entregaré algo que guardaban los antiguos.'];
    G.flags.ruinQuest = 1; G.bag.revivir = (G.bag.revivir || 0) + 2; G.bag.superpocion = (G.bag.superpocion || 0) + 3; sfx('item'); save();
    return [`GUARDIANA DE LAS RUINAS: ¡Ese ${aw.n}...! Su aura es igual que la de las leyendas.`, 'GUARDIANA DE LAS RUINAS: Toma. Los antiguos lo guardaban para quien completara el Despertar.', '¡Recibes 2 Polvos Vitales y 3 Superpociones!'];
  } });
});

/* ---------------- LAGO ESPEJO ---------------- */
defMap('lago', { name: 'LAGO ESPEJO', sub: 'Aguas cristalinas', w: 28, h: 24, biome: 'grass', music: 'route', weather: 'sparkle',
  sky: ['#8ad0ff', '#e8f8ff'], fog: [18, 36], sun: 0xfff6e0,
  encounters: [['bublo', 6, 9, 40], ['zappik', 6, 9, 35], ['leafu', 7, 9, 25]] }, (a, m) => {
  a.R(0, 0, 28, 2, 'T'); a.R(0, 22, 28, 2, 'T'); a.R(0, 0, 2, 24, 'T'); a.R(26, 0, 2, 24, 'T');
  a.R(7, 3, 15, 12, 'S'); a.R(8, 4, 13, 10, 'W'); a.R(8, 8, 13, 1, 'B');
  a.R(0, 11, 2, 2, 'P'); a.R(2, 11, 2, 5, 'P'); a.R(2, 15, 22, 2, 'P'); a.R(22, 15, 2, 9, 'P'); a.R(4, 11, 3, 2, 'P');
  a.R(3, 3, 4, 7, 'G'); a.R(10, 18, 10, 3, 'G'); a.R(23, 3, 3, 8, 'G');
  a.R(2, 18, 6, 3, 'f'); a.R(24, 12, 2, 2, 'f');
  [[12, 21], [20, 18], [5, 21], [25, 18]].forEach(([x, y]) => a.set(x, y, 'T'));
  a.obj({ type: 'crystal', x: 25, y: 3, item: 'superball', n: 2, lore: 'Un cristal azul refleja el lago como un espejo.' });
  a.obj({ type: 'fountain', x: 4, y: 18, w: 1, h: 1, small: 1 });
  a.obj({ type: 'bush', x: 21, y: 19 });
  a.obj({ type: 'item', x: 14, y: 3, item: 'antidoto', n: 2 });
  a.sign(4, 10, 'LAGO ESPEJO\nSus aguas reflejan el alma de quien se asoma.');
  a.sign(21, 18, '↓ CRÁTER ÍGNEO\nTemperaturas extremas.');
  for (const y of [11, 12]) a.warp(0, y, 'veloria', 27, y + 2, 'left');
  for (const x of [22, 23]) a.warp(x, 23, 'crater', x - 11, 2, 'down');
  a.npc({ id: 'l_fisher', x: 12, y: 14, look: 'fisher', dir: 'down', sight: 2, trainer: { name: 'PESCADOR ÍKER', team: [['bublo', 8], ['bublo', 9]], money: 260, intro: '¡Has espantado a los peces! ¡Ahora tendrás que luchar!', lose: '¡Se me ha enredado el sedal!', after: 'Los Bublo adoran el sol. Por eso llevan esas gafas.' } });
  a.npc({ id: 'l_swim', x: 20, y: 8, look: 'swimmer', dir: 'left', sight: 4, trainer: { name: 'NADADORA ALBA', team: [['zappik', 8], ['bublo', 9]], money: 280, intro: '¡Nadie cruza mi puente sin un combate!', lose: '¡Me has dejado sin aliento!', after: 'Cuidado con los Zappik del lago: un solo chispazo y te quedas paralizado.' } });
  a.npc({ id: 'l_girl', x: 6, y: 16, look: 'girl', dir: 'right', talk: ['CHICA: ¿Sabías que el Agua apaga el Fuego y también erosiona la Tierra?', 'CHICA: Pero la Planta absorbe el Agua... y el Eléctrico la hace hervir.'] });
});

/* ---------------- CRÁTER ÍGNEO ---------------- */
defMap('crater', { name: 'CRÁTER ÍGNEO', sub: 'Volcán activo', w: 26, h: 28, biome: 'ash', music: 'wild', weather: 'embers',
  sky: ['#3a1a14', '#a8442a'], fog: [12, 30], sun: 0xffb080, sunI: .7,
  encounters: [['flamiki', 9, 12, 45], ['brakos', 9, 12, 40], ['zappik', 10, 12, 15]] }, (a, m) => {
  a.R(0, 0, 26, 1, 'C'); a.R(0, 27, 26, 1, 'C'); a.R(0, 0, 1, 28, 'C'); a.R(25, 0, 1, 28, 'C');
  a.R(11, 0, 2, 1, 'P');
  a.R(9, 11, 7, 5, 'L'); a.R(14, 20, 2, 7, 'L'); a.R(20, 1, 2, 7, 'L');
  a.R(6, 3, 4, 4, 'G'); a.R(15, 3, 4, 5, 'G'); a.R(6, 21, 7, 4, 'G'); a.R(19, 21, 5, 4, 'G');
  a.R(11, 1, 2, 8, 'P'); a.R(4, 8, 9, 2, 'P'); a.R(4, 8, 2, 12, 'P'); a.R(4, 18, 16, 2, 'P'); a.R(18, 10, 2, 10, 'P'); a.R(13, 9, 7, 1, 'P');
  a.set(16, 12, 'C'); a.set(17, 12, 'C'); a.set(16, 16, 'C'); a.set(17, 16, 'C'); a.set(17, 13, 'C'); a.set(17, 14, 'C'); a.set(17, 15, 'R');
  [[3, 4], [22, 12], [8, 14], [23, 9], [2, 24], [10, 26], [23, 26]].forEach(([x, y]) => a.set(x, y, 'r'));
  [[2, 2], [23, 15], [7, 16], [2, 12], [22, 4]].forEach(([x, y]) => a.set(x, y, 'T'));
  a.obj({ type: 'crystal', x: 16, y: 13, item: 'potenciador', n: 2, lore: 'Un cristal al rojo vivo. ¡Está ardiendo, pero no quema!' });
  a.obj({ type: 'item', x: 9, y: 4, item: 'superpocion', n: 1 }); a.obj({ type: 'item', x: 22, y: 23, item: 'revivir', n: 1 });
  a.sign(13, 2, 'CRÁTER ÍGNEO\nEl corazón ardiente de la isla.');
  for (const x of [11, 12]) a.warp(x, 0, 'lago', x + 11, 21, 'up');
  a.npc({ id: 'k_hiker', x: 8, y: 10, look: 'hiker', dir: 'up', sight: 2, trainer: { name: 'MINERO GORKA', team: [['brakos', 10], ['flamiki', 11]], money: 330, intro: '¡Busco cristales de aura entre la ceniza! ¡Fuera de mi mina!', lose: '¡Uf! Hace demasiado calor para esto...', after: 'Detrás de la roca agrietada junto a la lava hay un cristal rarísimo.' } });
  a.npc({ id: 'k_girl', x: 13, y: 17, look: 'asha', dir: 'down', sight: 2, trainer: { name: 'DOMADORA LUNA', team: [['flamiki', 11], ['flamiki', 12]], money: 360, intro: '¡Mis Flamiki nacieron en esta lava! ¿Aguantarás el calor?', lose: 'Has apagado mi fuego... por ahora.', after: 'El Ignífugo de Flamiki reduce el daño de Fuego. ¡Muy útil aquí!' } });
});

/* ---------------- EL DOMO ---------------- */
const DOMO_ZONES = [
  { t: 'Tierra',    x: 2,  y: 2,  floor: '#8a6a44', g: 'petra' },
  { t: 'Eléctrico', x: 22, y: 2,  floor: '#6a6030', g: 'volta' },
  { t: 'Planta',    x: 2,  y: 11, floor: '#4a7a3a', g: 'silva' },
  { t: 'Fuego',     x: 22, y: 11, floor: '#7a3424', g: 'asha' },
  { t: 'Agua',      x: 2,  y: 20, floor: '#2a5a8a', g: 'maren' },
  { t: 'Aire',      x: 22, y: 20, floor: '#6a8aa8', g: 'cefiro' },
];
defMap('domo', { name: 'EL DOMO', sub: 'Arena de las seis pruebas', w: 31, h: 29, interior: 1, fill: '=', music: 'domo', weather: 'aura',
  wall: 0x3a3456, wallTop: '#2a2440', floorCol: '#cfcbe0', sky: ['#0c0a18', '#1c1830'], fog: [20, 40] }, (a, m) => {
  a.R(0, 0, 31, 1, '#'); a.R(0, 28, 31, 1, '#'); a.R(0, 0, 1, 29, '#'); a.R(30, 0, 1, 29, '#');
  a.R(14, 28, 3, 1, 'D');
  a.R(14, 19, 3, 8, '~'); a.paint(14, 19, 3, 8, '#7a2a4a');
  for (const z of DOMO_ZONES) { a.paint(z.x, z.y, 7, 6, z.floor); a.R(z.x, z.y, 7, 6, '_'); }
  for (let y = 8; y <= 18; y++) for (let x = 10; x <= 20; x++) {
    const d = Math.hypot(x - 15, y - 13);
    if (d <= 3.5) { a.set(x, y, '_'); a.paint(x, y, 1, 1, '#4a3a7a'); }
    else if (d <= 4.6) a.set(x, y, 'X');
  }
  [[9, 8], [21, 8], [9, 18], [21, 18], [9, 2], [21, 2], [9, 26], [21, 26]].forEach(([x, y]) => a.set(x, y, '#'));
  for (const x of [14, 15, 16]) a.warp(x, 28, 'veloria', x <= 14 ? 14 : 15, 8, 'down');
  // decoración temática
  [[2, 2], [8, 2], [2, 7], [8, 7]].forEach(([x, y]) => a.set(x, y, 'r'));
  a.obj({ type: 'tesla', x: 22, y: 2 }); a.obj({ type: 'tesla', x: 28, y: 2 }); a.obj({ type: 'tesla', x: 22, y: 7 }); a.obj({ type: 'tesla', x: 28, y: 7 });
  a.obj({ type: 'plant', x: 2, y: 11 }); a.obj({ type: 'plant', x: 8, y: 11 }); a.obj({ type: 'plant', x: 2, y: 16 }); a.obj({ type: 'plant', x: 8, y: 16 });
  a.obj({ type: 'brazier', x: 22, y: 11 }); a.obj({ type: 'brazier', x: 28, y: 11 }); a.obj({ type: 'brazier', x: 22, y: 16 }); a.obj({ type: 'brazier', x: 28, y: 16 });
  a.set(2, 20, 'W'); a.set(8, 20, 'W'); a.set(2, 25, 'W'); a.set(8, 25, 'W');
  a.obj({ type: 'fan', x: 22, y: 20 }); a.obj({ type: 'fan', x: 28, y: 20 }); a.obj({ type: 'fan', x: 22, y: 25 }); a.obj({ type: 'fan', x: 28, y: 25 });
  const statues = ['brakos', 'zappik', 'leafu', 'flamiki', 'bublo', 'veylo'];
  DOMO_ZONES.forEach((z, i) => a.obj({ type: 'statue', x: z.x + 3, y: z.y + 1, mon: statues[i], text: `Una estatua dedicada a ${SPECIES[statues[i]].n}, símbolo del elemento ${z.t.toUpperCase()}.` }));
  DOMO_ZONES.forEach(z => a.npc({ id: 'g_' + z.g, x: z.x + 3, y: z.y + 3, look: z.g, dir: 'down', guardian: z.t }));
  a.npc({ id: 'master', x: 15, y: 11, look: 'master', dir: 'down', master: 1 });
  // mobiliario: trono, gradas, bancos, recepción y macetas de la entrada
  a.obj({ type: 'throne', x: 15, y: 10, text: 'El trono del Maestro del Domo. La piedra está tibia, como si guardara su aura.' });
  a.obj({ type: 'stands', x: 11, y: 1, w: 9, h: 3, text: 'Las gradas del Domo. En los grandes combates no cabe ni un alfiler.' });
  a.obj({ type: 'bench', x: 10, y: 21, w: 3, text: 'Un banco para descansar entre combate y combate.' });
  a.obj({ type: 'bench', x: 18, y: 21, w: 3, text: 'Un banco para descansar entre combate y combate.' });
  a.obj({ type: 'counter', x: 13, y: 24, h: 3, proxy: 'd_recep' });
  a.obj({ type: 'plant', x: 12, y: 27 }); a.obj({ type: 'plant', x: 18, y: 27 });
  a.npc({ id: 'd_recep', x: 12, y: 25, look: 'clerk', dir: 'right', talk: () => [
    'RECEPCIONISTA: ¡Bienvenido al Domo! Seis Guardianes custodian sus zonas, uno por cada elemento.',
    `RECEPCIONISTA: Has conseguido ${Object.keys(G.emblems).length} de 6 emblemas. ${Object.keys(G.emblems).length >= 6 ? '¡La barrera del centro se ha disuelto! El Maestro te espera.' : 'Cuando tengas los seis, la barrera de aura del centro se abrirá.'}`,
    'RECEPCIONISTA: Consejo: empieza por la Guardiana de Tierra. El Guardián de Aire es el más duro.',
    'RECEPCIONISTA: Con 4 emblemas se abre el sello de las Ruinas del Despertar, en lo alto de la Cumbre Tormenta. Allí entrenan los que quieren retar al Maestro.'] });
  a.npc({ id: 'kael3', x: 15, y: 19, look: 'kael', dir: 'down', sight: 0, cond: () => Object.keys(G.emblems).length >= 6 && !G.defeated.kael3, hideAfter: 1,
    trainer: { name: 'KAEL', team: 'kael3', money: 900, intro: '¡Por fin! Yo también tengo los seis emblemas... ¡pero solo uno de los dos se enfrentará al Maestro!', lose: '...Lo reconozco. Eres mejor que yo. Ve. Despierta Auralis.', win: '¡El Maestro es mío!', music: 'trainer' } });
});

/* ---------------- INTERIORES ---------------- */
function room(a, w, h, door, floor = '_') {
  a.R(0, 0, w, h, floor); a.R(0, 0, w, 1, '#'); a.R(0, h - 1, w, 1, '#'); a.R(0, 0, 1, h, '#'); a.R(w - 1, 0, 1, h, '#');
  a.set(door, h - 1, 'D');
}
defMap('casa', { name: 'TU CASA', w: 11, h: 9, interior: 1, fill: '_', music: 'home', wall: 0xf0dcc0, wallTop: '#c8a880', sky: ['#000', '#000'] }, (a, m) => {
  room(a, 11, 9, 5);
  a.obj({ type: 'bed', x: 1, y: 1, h: 2, col: 0x3d6b4f, text: 'Tu cama. Todavía está calentita.' });
  a.obj({ type: 'shelf', x: 3, y: 1, text: 'Libros de aventuras: "Las Crónicas del Domo", "Guía del Viajero Novato"...' });
  a.obj({ type: 'tv', x: 5, y: 1, text: 'En la tele hablan de Auralis con poderes descontrolados por toda la isla...' });
  a.obj({ type: 'kitchen', x: 8, y: 1, w: 2, text: 'Huele a tortilla recién hecha.' });
  a.obj({ type: 'table', x: 6, y: 4, w: 2 });
  a.obj({ type: 'plant', x: 9, y: 6 }); a.obj({ type: 'plant', x: 1, y: 6 });
  a.obj({ type: 'rug', x: 4, y: 5, w: 3, h: 2, col: 0xc85a4a });
  a.obj({ type: 'pc', x: 3, y: 4, text: 'Tu ordenador. Tienes un correo: "¡Bienvenido a la Liga de Viajeros!"' });
  a.npc({ id: 'mom', x: 7, y: 3, look: 'mom', dir: 'down', talk: 'mom' });
  for (const x of [5]) a.warp(x, 8, 'veloria', 5, 20, 'down');
});
defMap('casa2', { name: 'CASA DE KAEL', w: 11, h: 9, interior: 1, fill: '_', music: 'home', wall: 0xe0ecf0, wallTop: '#a8c0c8', sky: ['#000', '#000'] }, (a, m) => {
  room(a, 11, 9, 5);
  a.obj({ type: 'bed', x: 9, y: 1, h: 2, col: 0xd4492f, text: 'La cama de Kael. Está deshecha, como siempre.' });
  a.obj({ type: 'shelf', x: 1, y: 1, text: 'Trofeos de juegos de Auralis. Kael siempre quiso ser el mejor.' });
  a.obj({ type: 'shelf', x: 2, y: 1 });
  a.obj({ type: 'table', x: 4, y: 3, w: 2 });
  a.obj({ type: 'poster', x: 6, y: 0, text: 'Un póster del Maestro del Domo. Alguien ha escrito encima: "¡Te ganaré!"' });
  a.obj({ type: 'plant', x: 1, y: 6 });
  a.obj({ type: 'rug', x: 4, y: 5, w: 3, h: 2, col: 0x4a7a9a });
  a.npc({ id: 'grandpa', x: 7, y: 5, look: 'old', dir: 'left', talk: () => G.flags.starter
    ? ['ABUELO: Mi nieto Kael salió corriendo detrás de ti. Es testarudo, pero tiene buen corazón.', 'ABUELO: Cuando yo era joven, el Maestro del Domo ya era el Maestro. ¡Nadie sabe cuántos años tiene!']
    : ['ABUELO: ¡Hola, vecino! Kael ya se ha ido al laboratorio de Nara. ¡No quiere que le quites el mejor Auralis!'] });
  a.warp(5, 8, 'veloria', 10, 20, 'down');
});
defMap('lab', { name: 'LABORATORIO AURALIS', w: 15, h: 11, interior: 1, fill: '=', music: 'home', wall: 0xe8f0f8, wallTop: '#9ab0c8', sky: ['#000', '#000'] }, (a, m) => {
  room(a, 15, 11, 7, '=');
  for (const x of [2, 3, 4, 10, 11, 12]) a.obj({ type: 'machine', x, y: 1, text: 'Una máquina mide el nivel de aura de la isla. Las agujas están al máximo.' });
  a.obj({ type: 'shelf', x: 1, y: 3, text: 'Informes: "Anomalías elementales en Veloria — Investigadora Nara".' });
  a.obj({ type: 'shelf', x: 1, y: 4 }); a.obj({ type: 'shelf', x: 13, y: 4, text: 'Libros sobre los seis elementos y sus afinidades.' });
  a.obj({ type: 'pc', x: 13, y: 2, text: 'pc' });
  a.obj({ type: 'pedestal', x: 6, y: 5, mon: 'leafu' }); a.obj({ type: 'pedestal', x: 7, y: 5, mon: 'flamiki' }); a.obj({ type: 'pedestal', x: 8, y: 5, mon: 'bublo' });
  a.obj({ type: 'plant', x: 1, y: 9 }); a.obj({ type: 'plant', x: 13, y: 9 });
  a.npc({ id: 'nara', x: 7, y: 3, look: 'nara', dir: 'down', talk: 'nara' });
  a.npc({ id: 'assist', x: 11, y: 7, look: 'scholar', dir: 'left', talk: () => ['AYUDANTE: Puedes usar el ordenador del fondo para guardar Auralis en el almacén de aura.', 'AYUDANTE: ¡Y si capturas a los seis, la Investigadora Nara te dará algo especial!'] });
  a.warp(7, 10, 'veloria', 22, 21, 'down');
});
defMap('santuario', { name: 'SANTUARIO DE AURA', w: 13, h: 10, interior: 1, fill: '=', music: 'home', wall: 0xf0ecff, wallTop: '#b0a0d8', sky: ['#000', '#000'] }, (a, m) => {
  room(a, 13, 10, 6, '=');
  a.R(5, 4, 3, 5, '~'); a.paint(5, 4, 3, 5, '#7a5ad8');
  a.obj({ type: 'counter', x: 3, y: 3, w: 7, proxy: 'nurse' });
  a.obj({ type: 'healer', x: 9, y: 1 });
  a.obj({ type: 'pc', x: 11, y: 3, text: 'pc' });
  a.obj({ type: 'sofa', x: 1, y: 6, w: 2 }); a.obj({ type: 'plant', x: 1, y: 8 }); a.obj({ type: 'plant', x: 11, y: 8 });
  a.npc({ id: 'nurse', x: 6, y: 2, look: 'nurse', dir: 'down', talk: 'heal' });
  a.npc({ id: 's_old', x: 10, y: 6, look: 'sage', dir: 'left', talk: () => ['SABIO: Este santuario se construyó sobre una corriente de aura pura.', 'SABIO: A nivel 16, los Auralis Despiertan. Su aura se vuelve visible... y su fuerza, enorme.'] });
  a.warp(6, 9, 'veloria', 5, 11, 'down');
});
defMap('tienda', { name: 'TIENDA DE VELORIA', w: 11, h: 9, interior: 1, fill: '=', music: 'home', wall: 0xfff6e8, wallTop: '#d8c0a0', sky: ['#000', '#000'] }, (a, m) => {
  room(a, 11, 9, 5, '=');
  a.obj({ type: 'counter', x: 1, y: 3, w: 4, proxy: 'clerk' });
  for (const x of [6, 7, 8, 9]) a.obj({ type: 'shelf', x, y: 1, goods: 1 });
  a.obj({ type: 'shelf', x: 9, y: 4, goods: 1 }); a.obj({ type: 'shelf', x: 9, y: 5, goods: 1 });
  a.obj({ type: 'crate', x: 1, y: 7 }); a.obj({ type: 'plant', x: 9, y: 7 });
  a.npc({ id: 'clerk', x: 3, y: 2, look: 'clerk', dir: 'down', talk: 'shop' });
  a.npc({ id: 't_kid', x: 7, y: 5, look: 'kid', dir: 'up', talk: () => ['NIÑO: ¡Las Aura Prisma capturan mucho mejor que las Auraball normales!', 'NIÑO: Pero son carísimas...'] });
  a.warp(5, 8, 'veloria', 24, 11, 'down');
});

/* ---------- Equipos de entrenadores especiales ---------- */
const COUNTER = { leafu: 'flamiki', flamiki: 'bublo', bublo: 'leafu' };
function teamFor(key) {
  const st = G.starter || 'leafu', rv = COUNTER[st];
  const awake = id => SPECIES[id].evo[0];
  if (key === 'kael1') return [[rv, 5]];
  if (key === 'kael2') return [['veylo', 7], [rv, 9]]; // 1.ª ruta: salvajes de Nv 3-6, no debe ser un muro
  if (key === 'kael3') return [['zappik', 18], ['brakos', 18], [awake(rv), 20]];
  return key;
}
const GUARDIANS = {
  Tierra:    { look: 'petra',  name: 'GUARDIANA PETRA',  team: [['veylo', 8], ['brakos', 10]], money: 800,
    intro: ['GUARDIANA PETRA: La Tierra es paciencia y firmeza. Nada se mueve si la roca no quiere.', 'GUARDIANA PETRA: ¡Veamos si tus Auralis tienen raíces profundas!'], lose: 'Firme como una montaña... Te has ganado el Emblema Roca.', win: 'La roca no se rinde. Vuelve cuando seas más fuerte.' },
  Agua:      { look: 'maren',  name: 'GUARDIÁN MAREN',   team: [['leafu', 10], ['bublo', 12]], money: 950,
    intro: ['GUARDIÁN MAREN: El Agua se adapta a cualquier forma... y aun así puede partir la piedra.', 'GUARDIÁN MAREN: ¡Que la marea decida!'], lose: 'Fluyes como un río. Toma el Emblema Marea.', win: 'La marea te ha arrastrado. Inténtalo de nuevo.' },
  Planta:    { look: 'silva',  name: 'GUARDIANA SILVA',  team: [['bublo', 11], ['leafu', 13]], money: 1050,
    intro: ['GUARDIANA SILVA: Las plantas crecen despacio, pero siempre vuelven a brotar.', 'GUARDIANA SILVA: ¡Mis Auralis se regeneran más rápido de lo que los dañas!'], lose: 'Has florecido en combate. Te entrego el Emblema Brote.', win: 'Las raíces resisten. Crece un poco más.' },
  Eléctrico: { look: 'volta',  name: 'GUARDIÁN VOLTA',   team: [['veylo', 12], ['zappik', 13], ['zappik', 15]], money: 1200,
    intro: ['GUARDIÁN VOLTA: ¡Velocidad! ¡Potencia! ¡Electricidad!', 'GUARDIÁN VOLTA: ¡Mis Zappik golpean antes de que pestañees!'], lose: '¡Cortocircuito total! El Emblema Voltio es tuyo.', win: '¡Demasiado lento! ¡Recárgate y vuelve!' },
  Fuego:     { look: 'asha',   name: 'GUARDIANA ASHA',   team: [['brakos', 14], ['flamiki', 15], ['flamikora', 17]], money: 1400,
    intro: ['GUARDIANA ASHA: El Fuego no perdona. Quema, destruye... y renace.', 'GUARDIANA ASHA: ¡Mira cómo mi Flamikora renace de sus cenizas!'], lose: 'Has apagado mis llamas... El Emblema Brasa es tuyo.', win: 'Reducido a cenizas. Vuelve cuando no temas al calor.' },
  Aire:      { look: 'cefiro', name: 'GUARDIÁN CÉFIRO',  team: [['zappik', 16], ['veylo', 17], ['veylaris', 19]], money: 1600,
    intro: ['GUARDIÁN CÉFIRO: El Aire no se ve, pero lo mueve todo.', 'GUARDIÁN CÉFIRO: Soy el último Guardián. ¡Si me vences, solo quedará el Maestro!'], lose: 'El viento ha cambiado de dirección... Toma el Emblema Céfiro.', win: 'Te has dejado llevar por el viento. Inténtalo otra vez.' },
};
const MASTER_TEAM = [['brakonar', 21], ['bublorn', 21], ['leafaria', 22], ['zapprion', 22], ['flamikora', 23], ['veylaris', 24]];
