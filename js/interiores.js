// ============================================================
// INTERIORES 3D — un interior por edificio
// ============================================================
// Cada habitación está centrada en (0,0). La puerta está en la pared sur
// (z = +d/2) y el jugador aparece justo delante de ella.
//
// Datos de cada interior:
//   w, d         tamaño de la habitación
//   suelo/pared  colores
//   muebles      cajas con colisión { x, z, w, d, h, color, y? }
//   deco         cajas sin colisión (alfombras, etc.)
//   npcs         { id, nombre, x, z, color, sombrero?, dialogo: [..] | () => [..] }
//   especial     'lab' → mesa con 3 Auraballs para elegir inicial
// ============================================================

// Variables globales (las usa juego.js)
let escenaInterior = null;
let camaraInterior = null;
let jugadorInterior = null;
let auralisInterior = [];
let enInterior = false;

let interiorActual = null;     // id del edificio en el que estamos
let colisionesInterior = [];   // cajas {minX,maxX,minZ,maxZ}
let npcsInterior = [];         // { datos, grupo }
let salidaExterior = null;     // { x, z } donde reaparece el jugador fuera

const AURALIS_DB = [
    { id: 'brakos',  nombre: 'Brakos',  color: 0xc08c3f }, // Tierra
    { id: 'zappik',  nombre: 'Zappik',  color: 0xf7d02c }, // Eléctrico
    { id: 'leafu',   nombre: 'Leafu',   color: 0x4dc04d }, // Planta
    { id: 'flamiki', nombre: 'Flamiki', color: 0xee8130 }, // Fuego
    { id: 'bublo',   nombre: 'Bublo',   color: 0x4a90e2 }, // Agua
    { id: 'veylo',   nombre: 'Veylo',   color: 0x9ec8e8 }  // Aire
];

const INTERIORES = {
    laboratorio: {
        nombre: 'Laboratorio', w: 10, d: 10,
        suelo: 0xd3d3d3, pared: 0xe0e0e0,
        especial: 'lab',
        muebles: [
            { x: 0, z: -2, w: 3, d: 1, h: 1, color: 0x8b5a2b },          // mesa de los Auralis
            { x: -4.2, z: -3.5, w: 1, d: 3, h: 1.8, color: 0x6d4c41 },   // estantería izq.
            { x: 4.2, z: -3.5, w: 1, d: 3, h: 1.8, color: 0x6d4c41 },    // estantería dcha.
            { x: 3.6, z: 1, w: 1.4, d: 0.9, h: 0.9, color: 0x455a64 }    // ordenador
        ],
        deco: [
            { x: 0, z: 1.5, w: 4, d: 3, h: 0.02, color: 0x90a4ae }
        ],
        npcs: [
            {
                id: 'nara', nombre: 'Nara', x: -2.6, z: -2, color: 0xffffff,
                dialogo: () => localStorage.getItem('auralis_elegido_nombre')
                    ? [`Nara: ¡${localStorage.getItem('auralis_elegido_nombre')} y tú hacéis un gran equipo!`,
                       'Nara: Cuídalo mucho y explora la hierba alta con calma.']
                    : ['Nara: ¡Bienvenido al Laboratorio, Viajero!',
                       'Nara: Acércate a la mesa y pulsa E sobre la Auraball que más te guste.',
                       'Nara: Cuidado, solo puedes elegir una.']
            }
        ]
    },

    tienda: {
        nombre: 'Tienda', w: 8, d: 7,
        suelo: 0xc9b79c, pared: 0xeceff1,
        muebles: [
            { x: 0, z: -2.2, w: 4, d: 1, h: 1, color: 0x795548 },         // mostrador
            { x: -3.3, z: -2.4, w: 0.8, d: 2.4, h: 1.8, color: 0x5d4037 },// estantería izq.
            { x: 3.3, z: -2.4, w: 0.8, d: 2.4, h: 1.8, color: 0x5d4037 }, // estantería dcha.
            { x: -2.6, z: 0.4, w: 1.2, d: 1.2, h: 0.8, color: 0xd7a86e }, // cajas
            { x: 2.6, z: 0.4, w: 1.2, d: 1.2, h: 0.8, color: 0xd7a86e }
        ],
        deco: [
            { x: 0, z: 1.8, w: 2, d: 3, h: 0.02, color: 0x2980b9 }
        ],
        npcs: [
            {
                id: 'tendero', nombre: 'Tendero', x: 0, z: -3.0, color: 0x2980b9, sombrero: 0xffffff,
                dialogo: ['Tendero: ¡Bienvenido a la tienda de Veloria!',
                          'Tendero: Todavía estoy colocando el género...',
                          'Tendero: Vuelve pronto, ¡tendré Auraballs y pociones!']
            }
        ]
    },

    domo: {
        nombre: 'Domo', w: 12, d: 10,
        suelo: 0x9e9e9e, pared: 0xd5d8dc,
        muebles: [
            { x: -5.2, z: -3, w: 1, d: 1, h: 2.2, color: 0x7e57c2 },      // columnas
            { x: 5.2, z: -3, w: 1, d: 1, h: 2.2, color: 0x7e57c2 },
            { x: -5.2, z: 1, w: 1, d: 1, h: 2.2, color: 0x7e57c2 },
            { x: 5.2, z: 1, w: 1, d: 1, h: 2.2, color: 0x7e57c2 }
        ],
        deco: [
            { x: 0, z: -1, w: 7, d: 5, h: 0.02, color: 0x8e44ad },        // arena de combate
            { x: 0, z: -1, w: 6, d: 4, h: 0.03, color: 0xb39ddb }
        ],
        npcs: [
            {
                id: 'guardian', nombre: 'Guardián', x: 0, z: -4, color: 0x8e44ad, sombrero: 0x2c3e50,
                dialogo: ['Guardián: Este es el Domo, donde los Viajeros demuestran su valía.',
                          'Guardián: Aún no estás listo para la arena.',
                          'Guardián: Consigue un Auralis y vuelve más fuerte.']
            }
        ]
    },

    casa: {
        nombre: 'Tu Casa', w: 8, d: 7,
        suelo: 0xb08968, pared: 0xfdebd0,
        muebles: [
            { x: -3, z: -2.4, w: 1.6, d: 2.2, h: 0.7, color: 0x5c6bc0 },  // cama
            { x: 3.2, z: -2.8, w: 1.2, d: 0.9, h: 1.0, color: 0x6d4c41 }, // cómoda
            { x: 0.4, z: -2.9, w: 1.6, d: 0.5, h: 0.9, color: 0x263238 }, // tele
            { x: 2.2, z: 0.6, w: 2.2, d: 1.1, h: 0.8, color: 0x8d6e63 }   // mesa
        ],
        deco: [
            { x: 0, z: 1.2, w: 4, d: 3, h: 0.02, color: 0xe57373 }        // alfombra
        ],
        npcs: [
            {
                id: 'mama', nombre: 'Mamá', x: -1, z: 0.4, color: 0xec407a,
                dialogo: ['Mamá: ¡Hola, cariño! Ya tienes edad para empezar tu viaje.',
                          'Mamá: La Investigadora Nara te espera en el Laboratorio.',
                          'Mamá: Y no olvides llamar de vez en cuando.']
            }
        ]
    },

    centro: {
        nombre: 'Auracenter', w: 10, d: 8,
        suelo: 0xf8bbd0, pared: 0xffffff,
        muebles: [
            { x: 0, z: -2.8, w: 5, d: 1, h: 1, color: 0xffffff },         // mostrador
            { x: -4.3, z: 0, w: 0.9, d: 2, h: 0.6, color: 0xe57373 },     // sofás
            { x: 4.3, z: 0, w: 0.9, d: 2, h: 0.6, color: 0xe57373 },
            { x: 3.8, z: -3.2, w: 1, d: 1, h: 1.6, color: 0x90a4ae }      // máquina de curación
        ],
        deco: [
            { x: 0, z: 1.5, w: 3, d: 3, h: 0.02, color: 0xe74c3c }
        ],
        npcs: [
            {
                id: 'enfermera', nombre: 'Enfermera', x: 0, z: -3.6, color: 0xf48fb1, sombrero: 0xffffff,
                dialogo: ['Enfermera: ¡Bienvenido al Auracenter!',
                          'Enfermera: Aquí curamos a todos los Auralis heridos.',
                          'Enfermera: Por ahora tus Auralis están perfectos. ¡Vuelve cuando los necesites!']
            }
        ]
    }
};

// ------------------------------------------------------------
// Utilidades de construcción
// ------------------------------------------------------------
function _caja(escena, x, z, w, d, h, color, yBase) {
    const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color })
    );
    m.position.set(x, (yBase || 0) + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    escena.add(m);
    return m;
}

function _crearPersonaje(color, sombrero) {
    const g = new THREE.Group();
    const cuerpo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.5, 8),
        new THREE.MeshLambertMaterial({ color })
    );
    cuerpo.position.y = 0.53;
    g.add(cuerpo);
    const cabeza = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshLambertMaterial({ color: 0xf5cba7 })
    );
    cabeza.position.y = 1.12;
    g.add(cabeza);
    if (sombrero !== undefined) {
        const s = new THREE.Mesh(
            new THREE.ConeGeometry(0.3, 0.28, 8),
            new THREE.MeshLambertMaterial({ color: sombrero })
        );
        s.position.y = 1.46;
        g.add(s);
    }
    return g;
}

function _liberarEscena(escena) {
    if (!escena) return;
    escena.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
    });
}

// ------------------------------------------------------------
// Entrar / salir
// ------------------------------------------------------------
// salida = { x, z }: posición exterior donde reaparece el jugador al salir.
function entrarInterior(id, salida) {
    const cfg = INTERIORES[id];
    if (!cfg) return false;

    _liberarEscena(escenaInterior);

    interiorActual = id;
    salidaExterior = salida;
    colisionesInterior = [];
    npcsInterior = [];
    auralisInterior = [];

    const w = cfg.w, d = cfg.d;
    escenaInterior = new THREE.Scene();
    escenaInterior.background = new THREE.Color(0x1a1a1a);

    // Cámara inclinada, escalada al tamaño de la habitación
    const k = Math.max(w, d) / 10;
    camaraInterior = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
    camaraInterior.position.set(0, 9 * k, 8.5 * k);
    camaraInterior.lookAt(0, 0, 0.5);

    // Luces
    escenaInterior.add(new THREE.AmbientLight(0xffffff, 0.65));
    const luz = new THREE.PointLight(0xffffff, 0.9);
    luz.position.set(0, 5, 0);
    escenaInterior.add(luz);

    // Suelo
    const suelo = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshLambertMaterial({ color: cfg.suelo })
    );
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    escenaInterior.add(suelo);

    // Paredes (caja sin techo; la pared cercana a la cámara no se dibuja)
    const paredes = new THREE.Mesh(
        new THREE.BoxGeometry(w, 3, d),
        new THREE.MeshLambertMaterial({ color: cfg.pared, side: THREE.BackSide })
    );
    paredes.position.y = 1.5;
    escenaInterior.add(paredes);

    // Decoración sin colisión (alfombras, arena...)
    (cfg.deco || []).forEach(o => _caja(escenaInterior, o.x, o.z, o.w, o.d, o.h, o.color, 0.005));

    // Muebles con colisión
    (cfg.muebles || []).forEach(o => {
        _caja(escenaInterior, o.x, o.z, o.w, o.d, o.h, o.color);
        colisionesInterior.push({
            minX: o.x - o.w / 2, maxX: o.x + o.w / 2,
            minZ: o.z - o.d / 2, maxZ: o.z + o.d / 2
        });
    });

    // NPCs
    (cfg.npcs || []).forEach(n => {
        const grupo = _crearPersonaje(n.color, n.sombrero);
        grupo.position.set(n.x, 0, n.z);
        escenaInterior.add(grupo);
        npcsInterior.push({ datos: n, grupo });
        colisionesInterior.push({
            minX: n.x - 0.4, maxX: n.x + 0.4,
            minZ: n.z - 0.4, maxZ: n.z + 0.4
        });
    });

    // Auraballs para elegir inicial (solo laboratorio y solo si aún no hay elegido)
    if (cfg.especial === 'lab' && !localStorage.getItem('auralis_elegido_nombre')) {
        const seleccionados = [...AURALIS_DB].sort(() => Math.random() - 0.5).slice(0, 3);
        seleccionados.forEach((auralis, i) => {
            const ball = new THREE.Mesh(
                new THREE.SphereGeometry(0.3, 16, 16),
                new THREE.MeshLambertMaterial({ color: auralis.color })
            );
            ball.position.set(-0.8 + i * 0.8, 1.3, -2);
            ball.userData = { id: auralis.id, nombre: auralis.nombre };
            escenaInterior.add(ball);
            auralisInterior.push(ball);
        });
    }

    // Puerta de salida (pared sur) + felpudo
    const puerta = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2, 0.2),
        new THREE.MeshLambertMaterial({ color: 0x5d4037 })
    );
    puerta.position.set(0, 1, d / 2 - 0.1);
    escenaInterior.add(puerta);
    _caja(escenaInterior, 0, d / 2 - 0.6, 1.6, 0.9, 0.02, 0x3e2723, 0.005);

    // Jugador
    jugadorInterior = _crearPersonaje(0xe63946);
    jugadorInterior.position.set(0, 0, d / 2 - 1.4);
    jugadorInterior.rotation.y = Math.PI; // mira hacia dentro
    escenaInterior.add(jugadorInterior);

    enInterior = true;
    return true;
}

function salirInterior() {
    enInterior = false;
    interiorActual = null;
    _liberarEscena(escenaInterior);
    escenaInterior = null;
    jugadorInterior = null;
    auralisInterior = [];
    npcsInterior = [];
    colisionesInterior = [];
    return salidaExterior;
}

// ------------------------------------------------------------
// Movimiento y colisiones dentro
// ------------------------------------------------------------
const _RADIO_INTERIOR = 0.3;

function _chocaInterior(x, z) {
    const cfg = INTERIORES[interiorActual];
    const lx = cfg.w / 2 - _RADIO_INTERIOR, lz = cfg.d / 2 - _RADIO_INTERIOR;
    if (x < -lx || x > lx || z < -lz || z > lz) return true;
    for (const c of colisionesInterior) {
        if (x + _RADIO_INTERIOR > c.minX && x - _RADIO_INTERIOR < c.maxX &&
            z + _RADIO_INTERIOR > c.minZ && z - _RADIO_INTERIOR < c.maxZ) return true;
    }
    return false;
}

function moverJugadorInterior(dx, dz, dt) {
    if (!enInterior || !jugadorInterior) return;
    if (dx === 0 && dz === 0) return;

    const len = Math.sqrt(dx * dx + dz * dz);
    dx /= len; dz /= len;

    const vel = 4.5;
    const p = jugadorInterior.position;
    const nx = p.x + dx * vel * dt;
    const nz = p.z + dz * vel * dt;

    // Ejes por separado para poder deslizarse por los muebles
    if (!_chocaInterior(nx, p.z)) p.x = nx;
    if (!_chocaInterior(p.x, nz)) p.z = nz;

    jugadorInterior.rotation.y = Math.atan2(dx, dz);
}

// ------------------------------------------------------------
// Interacción dentro
// ------------------------------------------------------------
function estaEnPuertaSalida() {
    if (!jugadorInterior || !interiorActual) return false;
    const d = INTERIORES[interiorActual].d;
    const dx = jugadorInterior.position.x;
    const dz = jugadorInterior.position.z - (d / 2 - 0.5);
    return Math.sqrt(dx * dx + dz * dz) < 1.2;
}

function obtenerAuraballCercana() {
    if (!jugadorInterior || auralisInterior.length === 0) return -1;
    let masCercana = -1;
    let distanciaMinima = 1.2;
    auralisInterior.forEach((ball, index) => {
        const dx = jugadorInterior.position.x - ball.position.x;
        const dz = jugadorInterior.position.z - ball.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < distanciaMinima) { distanciaMinima = dist; masCercana = index; }
    });
    return masCercana;
}

// Devuelve el NPC más cercano (dentro de 1.7) o null
function obtenerNpcInteriorCercano() {
    if (!jugadorInterior) return null;
    let mejor = null, mejorDist = 1.7;
    npcsInterior.forEach(n => {
        const dx = jugadorInterior.position.x - n.grupo.position.x;
        const dz = jugadorInterior.position.z - n.grupo.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < mejorDist) { mejorDist = dist; mejor = n; }
    });
    return mejor;
}

// Líneas de diálogo de un NPC (acepta array o función)
function lineasDeNpc(npc) {
    const d = npc.datos.dialogo;
    return typeof d === 'function' ? d() : d;
}

// Animación por frame (giro de Auraballs, NPC mirando al jugador)
function actualizarInterior(dt) {
    if (!enInterior) return;
    const cercana = obtenerAuraballCercana();
    auralisInterior.forEach((b, i) => {
        b.rotation.y += dt * 2;
        b.scale.setScalar(i === cercana ? 1.3 : 1);
    });
    const cerca = obtenerNpcInteriorCercano();
    if (cerca) {
        cerca.grupo.rotation.y = Math.atan2(
            jugadorInterior.position.x - cerca.grupo.position.x,
            jugadorInterior.position.z - cerca.grupo.position.z
        );
    }
}
