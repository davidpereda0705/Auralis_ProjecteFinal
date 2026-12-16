'use strict';
/* =========================================================
   AURALIS: EL DESPERTAR — Datos del juego
   Tipos, habilidades, especies, objetos y personajes
   ========================================================= */

const TYPES = {
  Tierra:    { c: '#b0773a', icon: '⛰' },
  Lucha:     { c: '#c0453a', icon: '✊' },
  Eléctrico: { c: '#e6b400', icon: '⚡' },
  Planta:    { c: '#4fae4a', icon: '❦' },
  Fuego:     { c: '#ec5a24', icon: '🔥' },
  Agua:      { c: '#3d86e8', icon: '💧' },
  Aire:      { c: '#7fb8d8', icon: '🌀' },
};

// atacante -> defensor
const CHART = {
  Fuego:     { Planta: 2, Agua: .5, Tierra: .5, Fuego: .5 },
  Agua:      { Fuego: 2, Tierra: 2, Agua: .5, Planta: .5 },
  Planta:    { Agua: 2, Tierra: 2, Fuego: .5, Planta: .5, Aire: .5 },
  Eléctrico: { Agua: 2, Aire: 2, Tierra: .5, Eléctrico: .5, Planta: .5 },
  Tierra:    { Fuego: 2, Eléctrico: 2, Aire: .5, Planta: .5 },
  Aire:      { Planta: 2, Lucha: 2, Eléctrico: .5, Tierra: .5 },
};
function typeEff(atk, defTypes) {
  let m = 1;
  for (const d of defTypes) m *= (CHART[atk] && CHART[atk][d]) || 1;
  return m;
}

/* ---------- HABILIDADES (24, del documento de diseño) ----------
   p: potencia · a: precisión (0 = nunca falla) · pp · pri: prioridad
   fx: efectos especiales que interpreta el motor de combate          */
const MOVES = {
  // TIERRA — Brakos
  pisoton:     { n: 'Pisotón',          t: 'Tierra', p: 55,  a: 95,  pp: 20, fx: { stun: .3 },
                 d: 'Golpea el suelo con fuerza. Puede aturdir al enemigo.' },
  terremoto:   { n: 'Terremoto',        t: 'Tierra', p: 105, a: 100, pp: 10, fx: { recoil: .25 },
                 d: 'Sacude la zona con violencia. El usuario también sufre daño.' },
  coraza:      { n: 'Coraza',           t: 'Tierra', p: 0,   a: 0,   pp: 10, fx: { shield: 1 },
                 d: 'Una barrera de piedra bloquea el siguiente golpe.' },
  nucleo:      { n: 'Núcleo Terrestre', t: 'Tierra', p: 0,   a: 0,   pp: 10, fx: { nucleo: 1 },
                 d: 'Potencia las habilidades de Tierra y da resistencia a ese elemento.' },
  // ELÉCTRICO — Zappik
  sobrecarga:  { n: 'Sobrecarga',       t: 'Eléctrico', p: 115, a: 90, pp: 8, fx: { selfDef: -1 },
                 d: 'Descarga masiva de energía. Reduce la defensa propia.' },
  altatension: { n: 'Alta Tensión',     t: 'Eléctrico', p: 35, a: 100, pp: 15, fx: { status: 'par', chance: .7 },
                 d: 'Electrifica el campo: daño continuo y parálisis.' },
  chispa:      { n: 'Chispa',           t: 'Eléctrico', p: 50, a: 100, pp: 20, fx: { blind: .45 },
                 d: 'Destello cegador. El enemigo puede fallar sus ataques.' },
  flash:       { n: 'Flash',            t: 'Eléctrico', p: 40, a: 0, pp: 25, pri: 1, fx: { pierce: 1 },
                 d: 'Ataque relámpago: siempre golpea primero y nunca falla.' },
  // PLANTA — Leafu
  fotosintesis:{ n: 'Fotosíntesis',     t: 'Planta', p: 60, a: 100, pp: 15, fx: { drain: .5 },
                 d: 'Daña al enemigo y recupera parte del daño causado.' },
  esporas:     { n: 'Esporas',          t: 'Planta', p: 20, a: 90, pp: 15, fx: { status: 'slp', chance: .7 },
                 d: 'Esporas soporíferas: daño leve y pueden dormir al enemigo.' },
  petalo:      { n: 'Pétalo Vital',     t: 'Planta', p: 80, a: 95, pp: 15,
                 d: 'Lanza una tormenta de pétalos afilados.' },
  renacer:     { n: 'Renacer',          t: 'Planta', p: 0, a: 0, pp: 5, fx: { revive: .5 },
                 d: 'Si cae debilitado, revive con la mitad de sus PS (una vez).' },
  // FUEGO — Flamiki
  combustion:  { n: 'Combustión',       t: 'Fuego', p: 30, a: 100, pp: 15, fx: { status: 'brn', chance: 1 },
                 d: 'Prende fuego al enemigo: daño continuo durante 5 turnos.' },
  llamarada:   { n: 'Llamarada',        t: 'Fuego', p: 95, a: 85, pp: 10, fx: { status: 'brn', chance: .3 },
                 d: 'Potente ataque de fuego. Puede quemar.' },
  fenix:       { n: 'Fénix',            t: 'Fuego', p: 0, a: 0, pp: 3, fx: { revive: 1 },
                 d: 'Si cae debilitado, renace de sus cenizas con todos sus PS (una vez).' },
  ignifugo:    { n: 'Ignífugo',         t: 'Fuego', p: 0, a: 0, pp: 10, fx: { ignifugo: 1 },
                 d: 'Reduce el daño de Fuego y evita y cura las quemaduras.' },
  // AGUA — Bublo
  salpicadura: { n: 'Salpicadura',      t: 'Agua', p: 40, a: 100, pp: 30, pri: 1,
                 d: 'Ataque de agua rápido: suele golpear primero.' },
  burbuja:     { n: 'Burbuja',          t: 'Agua', p: 0, a: 0, pp: 10, fx: { shield: 1 },
                 d: 'Una burbuja protectora bloquea el siguiente ataque.' },
  hidratacion: { n: 'Hidratación',      t: 'Agua', p: 0, a: 0, pp: 10, fx: { cure: 1, heal: .4 },
                 d: 'Cura quemaduras, parálisis y sueño, y restaura PS.' },
  rafagaagua:  { n: 'Ráfaga Agua',      t: 'Agua', p: 90, a: 90, pp: 10, fx: { foeSpd: -1 },
                 d: 'Chorro a presión que empuja al enemigo y lo frena.' },
  // AIRE — Veylo
  vendaval:    { n: 'Vendaval',         t: 'Aire', p: 60, a: 100, pp: 20, fx: { flinch: .3 },
                 d: 'Ráfaga de viento que puede hacer retroceder al enemigo.' },
  tormenta:    { n: 'Tormenta',         t: 'Aire', p: 85, a: 80, pp: 10, fx: { stun: .3 },
                 d: 'Invoca una tormenta que daña y puede aturdir.' },
  rafaga:      { n: 'Ráfaga',           t: 'Aire', p: 55, a: 100, pp: 25, crit: .33,
                 d: 'Corte de viento veloz con alta probabilidad de crítico.' },
  vuelo:       { n: 'Vuelo',            t: 'Aire', p: 90, a: 95, pp: 10, fx: { fly: 1 },
                 d: 'Se eleva un turno (esquiva lo terrestre) y ataca desde el aire.' },
};

/* ---------- ESPECIES ----------
   b: [PS, ATQ, DEF, VEL]. Las formas Despertadas usan el mismo arte con aura. */
const SPECIES = {
  brakos:   { n: 'Brakos',   t: ['Tierra', 'Lucha'], b: [70, 85, 95, 30], rate: 90,  xp: 66, evo: ['brakonar', 16], color: '#b0773a',
    learn: [[1, 'pisoton'], [1, 'coraza'], [9, 'nucleo'], [15, 'terremoto']],
    desc: 'Fuerte y resistente. Su cuerpo de roca viva aguanta golpes que partirían una montaña. Lleva una cinta que nadie recuerda haberle dado.' },
  zappik:   { n: 'Zappik',   t: ['Eléctrico'], b: [50, 82, 45, 102], rate: 110, xp: 64, evo: ['zapprion', 16], color: '#e6b400',
    learn: [[1, 'flash'], [1, 'chispa'], [9, 'altatension'], [15, 'sobrecarga']],
    desc: 'Rápido y ofensivo. Acumula electricidad en la espiral de su cola y la libera en descargas cegadoras.' },
  leafu:    { n: 'Leafu',    t: ['Planta'], b: [65, 62, 65, 60], rate: 120, xp: 63, evo: ['leafaria', 16], color: '#4fae4a',
    learn: [[1, 'fotosintesis'], [1, 'esporas'], [9, 'petalo'], [13, 'renacer']],
    desc: 'Equilibrado y regenerativo. La hoja de su frente se gira siempre hacia el sol, incluso cuando duerme.' },
  flamiki:  { n: 'Flamiki',  t: ['Fuego'], b: [55, 90, 50, 76], rate: 110, xp: 64, evo: ['flamikora', 16], color: '#ec5a24',
    learn: [[1, 'combustion'], [1, 'ignifugo'], [10, 'llamarada'], [15, 'fenix']],
    desc: 'Agresivo y orgulloso. Dicen que cuando cae, renace de sus propias cenizas con más fuerza que antes.' },
  bublo:    { n: 'Bublo',    t: ['Agua'], b: [76, 55, 82, 45], rate: 120, xp: 63, evo: ['bublorn', 16], color: '#3d86e8',
    learn: [[1, 'salpicadura'], [1, 'burbuja'], [9, 'hidratacion'], [13, 'rafagaagua']],
    desc: 'Defensivo y protector. Nadie sabe de dónde sacó las gafas de sol, pero se niega a quitárselas.' },
  veylo:    { n: 'Veylo',    t: ['Aire'], b: [55, 68, 50, 96], rate: 110, xp: 64, evo: ['veylaris', 16], color: '#7fb8d8',
    learn: [[1, 'rafaga'], [1, 'vendaval'], [10, 'vuelo'], [15, 'tormenta']],
    desc: 'Ágil y evasivo. Planea sobre corrientes invisibles y deja remolinos de viento a su paso.' },
  // Formas Despertadas
  brakonar: { n: 'Brakonar', t: ['Tierra', 'Lucha'], b: [90, 110, 120, 40], rate: 30, xp: 160, base: 'brakos', awake: 1, color: '#ff8a2a',
    learn: [[1, 'pisoton'], [1, 'coraza'], [9, 'nucleo'], [15, 'terremoto']],
    desc: 'Forma Despertada de Brakos. El núcleo de magma de su interior brilla entre las grietas de su piel de roca.' },
  zapprion: { n: 'Zapprion', t: ['Eléctrico'], b: [68, 108, 60, 128], rate: 30, xp: 160, base: 'zappik', awake: 1, color: '#ffe14a',
    learn: [[1, 'flash'], [1, 'chispa'], [9, 'altatension'], [15, 'sobrecarga']],
    desc: 'Forma Despertada de Zappik. Corre tan rápido que se oye el trueno después de verlo pasar.' },
  leafaria: { n: 'Leafaria', t: ['Planta'], b: [88, 82, 86, 80], rate: 30, xp: 160, base: 'leafu', awake: 1, color: '#7fe36a',
    learn: [[1, 'fotosintesis'], [1, 'esporas'], [9, 'petalo'], [13, 'renacer']],
    desc: 'Forma Despertada de Leafu. Allí donde pisa brotan flores, y su aura cura a los Auralis cercanos.' },
  flamikora:{ n: 'Flamikora',t: ['Fuego'], b: [72, 118, 66, 98], rate: 30, xp: 160, base: 'flamiki', awake: 1, color: '#ff3d1a',
    learn: [[1, 'combustion'], [1, 'ignifugo'], [10, 'llamarada'], [15, 'fenix']],
    desc: 'Forma Despertada de Flamiki. Su cola arde con llamas blancas capaces de fundir el acero.' },
  bublorn:  { n: 'Bublorn',  t: ['Agua'], b: [100, 74, 108, 58], rate: 30, xp: 160, base: 'bublo', awake: 1, color: '#2aa8ff',
    learn: [[1, 'salpicadura'], [1, 'burbuja'], [9, 'hidratacion'], [13, 'rafagaagua']],
    desc: 'Forma Despertada de Bublo. Sus burbujas son tan resistentes que pueden detener una avalancha.' },
  veylaris: { n: 'Veylaris', t: ['Aire'], b: [72, 90, 66, 124], rate: 30, xp: 160, base: 'veylo', awake: 1, color: '#bfe8ff',
    learn: [[1, 'rafaga'], [1, 'vendaval'], [10, 'vuelo'], [15, 'tormenta']],
    desc: 'Forma Despertada de Veylo. Bate las alas una sola vez y el cielo entero se convierte en tormenta.' },
};
const DEX_ORDER = ['brakos', 'brakonar', 'zappik', 'zapprion', 'leafu', 'leafaria', 'flamiki', 'flamikora', 'bublo', 'bublorn', 'veylo', 'veylaris'];
const AWAKE_TINT = { brakonar: '#ff6a00', zapprion: '#fff04a', leafaria: '#9dff6a', flamikora: '#ffffff', bublorn: '#3ad0ff', veylaris: '#d8f4ff' };

/* ---------- OBJETOS ---------- */
const ITEMS = {
  auraball:   { n: 'Auraball',      price: 200,  cat: 'ball', mult: 1,   d: 'Esfera de cristal que captura y almacena Auralis.' },
  superball:  { n: 'Aura Prisma',   price: 600,  cat: 'ball', mult: 1.8, d: 'Auraball de cristal tallado. Captura con más facilidad.' },
  pocion:     { n: 'Poción',        price: 250,  cat: 'heal', heal: 30,  d: 'Restaura 30 PS a un Auralis.' },
  superpocion:{ n: 'Superpoción',   price: 650,  cat: 'heal', heal: 80,  d: 'Restaura 80 PS a un Auralis.' },
  antidoto:   { n: 'Antídoto',      price: 150,  cat: 'cure',            d: 'Cura quemaduras, parálisis y sueño.' },
  revivir:    { n: 'Polvo Vital',   price: 1200, cat: 'revive',          d: 'Reanima a un Auralis debilitado con la mitad de sus PS.' },
  potenciador:{ n: 'Potenciador',   price: 500,  cat: 'boost',           d: 'En combate: aumenta mucho el ataque de un Auralis.' },
  baya:       { n: 'Baya Aural',    price: 0,    cat: 'heal', heal: 20,  d: 'Fruto silvestre. Restaura 20 PS.' },
};
const ITEM_ORDER = ['auraball', 'superball', 'pocion', 'superpocion', 'baya', 'antidoto', 'revivir', 'potenciador'];

const EMBLEMS = [
  { id: 'Tierra',    n: 'Emblema Roca'      },
  { id: 'Agua',      n: 'Emblema Marea'     },
  { id: 'Planta',    n: 'Emblema Brote'     },
  { id: 'Eléctrico', n: 'Emblema Voltio'    },
  { id: 'Fuego',     n: 'Emblema Brasa'     },
  { id: 'Aire',      n: 'Emblema Céfiro'    },
];

/* ---------- PERSONAJES (aspecto pixel art) ---------- */
const LOOKS = {
  player:  { skin: '#f6d0a8', hair: '#3a2a20', hat: '#2f8f6f', hatB: '#e9e2c8', shirt: '#3d6b4f', shirt2: '#e9e2c8', pants: '#5b4630', shoes: '#2a2a2a', pack: '#a0603a' },
  mom:     { skin: '#f3c9a0', hair: '#8a4a2a', shirt: '#e88aa0', shirt2: '#fff', pants: '#6a4a7a', shoes: '#333', long: 1 },
  nara:    { skin: '#f6d0a8', hair: '#2b2b48', shirt: '#ffffff', shirt2: '#6fd0c8', pants: '#3a4a6a', shoes: '#333', coat: 1, glasses: 1 },
  kael:    { skin: '#efc39b', hair: '#d4492f', shirt: '#2a2a38', shirt2: '#d4492f', pants: '#454555', shoes: '#111', spiky: 1 },
  nurse:   { skin: '#f6d0a8', hair: '#e07aa0', shirt: '#ffffff', shirt2: '#5fc8a8', pants: '#ffffff', shoes: '#ddd', long: 1 },
  clerk:   { skin: '#e2b088', hair: '#333', hat: '#3d8fe0', hatB: '#3d8fe0', shirt: '#3d8fe0', shirt2: '#fff', pants: '#333', shoes: '#222' },
  kid:     { skin: '#f1c49a', hair: '#7a4a22', shirt: '#f5b300', shirt2: '#f5b300', pants: '#3a6e3a', shoes: '#444' },
  old:     { skin: '#e9c19b', hair: '#dddddd', shirt: '#6c6c7c', shirt2: '#9c9cac', pants: '#45454f', shoes: '#222' },
  girl:    { skin: '#f6d0a8', hair: '#e05a8a', shirt: '#fff3a0', shirt2: '#e05a8a', pants: '#e05a8a', shoes: '#222', long: 1 },
  hiker:   { skin: '#c98d62', hair: '#4a3020', hat: '#8a6a3a', hatB: '#6a4a2a', shirt: '#7a5a3a', shirt2: '#a8804a', pants: '#4a3a2a', shoes: '#222', pack: '#6a5030' },
  fisher:  { skin: '#e2b088', hair: '#555', hat: '#e8d44a', hatB: '#c8b43a', shirt: '#3a6ea8', shirt2: '#fff', pants: '#2a3a5a', shoes: '#222' },
  swimmer: { skin: '#f3c9a0', hair: '#f0c040', shirt: '#30b0e0', shirt2: '#30b0e0', pants: '#30b0e0', shoes: '#f3c9a0', long: 1 },
  bug:     { skin: '#f6d0a8', hair: '#2a2a2a', hat: '#3b9a3b', hatB: '#2b7a2b', shirt: '#9ccc3c', shirt2: '#fff', pants: '#6b4a2a', shoes: '#444' },
  ranger:  { skin: '#e8b48a', hair: '#5a3a1a', hat: '#4a6a3a', hatB: '#3a5a2a', shirt: '#6a8a4a', shirt2: '#c8b070', pants: '#4a3a2a', shoes: '#222' },
  scholar: { skin: '#f6d0a8', hair: '#aaa', shirt: '#6a4a8a', shirt2: '#d8c070', pants: '#3a2a4a', shoes: '#222', coat: 1, glasses: 1 },
  sage:    { skin: '#efc8a2', hair: '#e6e6ea', shirt: '#6a4a8a', shirt2: '#d8c070', pants: '#3a2a4a', shoes: '#222', coat: 1, beard: 1 },
  // Guardianes del Domo y Maestro
  petra:   { skin: '#c98d62', hair: '#6a4a2a', shirt: '#8a6a4a', shirt2: '#d0a060', pants: '#4a3a2a', shoes: '#222', long: 1 },
  maren:   { skin: '#e2b088', hair: '#1a5a9a', shirt: '#2a7ad8', shirt2: '#bfe4ff', pants: '#1a3a6a', shoes: '#222' },
  silva:   { skin: '#f3c9a0', hair: '#3a8a3a', shirt: '#5ab04a', shirt2: '#e8f8c0', pants: '#3a5a2a', shoes: '#222', long: 1 },
  volta:   { skin: '#efc39b', hair: '#f0d020', shirt: '#2a2a48', shirt2: '#f0d020', pants: '#2a2a38', shoes: '#111', spiky: 1, glasses: 1 },
  asha:    { skin: '#c98d62', hair: '#c02a1a', shirt: '#2a1a1a', shirt2: '#ff6a2a', pants: '#3a1a1a', shoes: '#111', long: 1 },
  cefiro:  { skin: '#f6d0a8', hair: '#e8f4ff', shirt: '#9ad0f0', shirt2: '#ffffff', pants: '#6a9ac0', shoes: '#ddd', coat: 1 },
  master:  { skin: '#d8a880', hair: '#e8e8e8', shirt: '#2a2440', shirt2: '#e8c060', pants: '#1a1830', shoes: '#111', coat: 1, beard: 1 },
};
