document.addEventListener('DOMContentLoaded', () => {
    
    // ============================================================
    // AUDIO GLOBAL (Web Audio API)
    // ============================================================
    function getAudioCtx() {
        if (!window._audioCtx) {
            try {
                window._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) { return null; }
        }
        return window._audioCtx;
    }
    
    function playBeep(freq = 440, duration = 0.05, type = 'square', volume = 0.05) {
        const ctx = getAudioCtx();
        if (!ctx) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(volume, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch (e) {}
    }
    
    function playNavigateSound() { playBeep(440, 0.04, 'square', 0.05); }
    function playSelectSound()   { 
        playBeep(880, 0.08, 'square', 0.05); 
        setTimeout(() => playBeep(1320, 0.1, 'square', 0.05), 60); 
    }
    function playFlipSound() {
        const ctx = getAudioCtx();
        if (!ctx) return;
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(600, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.3);
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.3);
        } catch (e) {}
    }
    function playClickSound() { playBeep(660, 0.08, 'square', 0.05); }

    // ============================================================
    // PARCHE: exponer audio globalmente para juego.js / jugador.js
    // ============================================================
    window.playBeep          = playBeep;
    window.playSelectSound   = playSelectSound;
    window.playNavigateSound = playNavigateSound;
    window.playClickSound    = playClickSound;

    // ============================================================
    // LÓGICA DE LA PANTALLA DE TÍTULO (index.html)
    // ============================================================
    const menuItems = document.querySelectorAll('.menu-item');
    const flashOverlay = document.querySelector('.flash-overlay');
    
    if (menuItems.length > 0) {
        // --- COMPROBAR PARTIDA GUARDADA ---
        const btnContinuar = document.getElementById('menu-continuar');
        // Misma clave que usa el juego (juego/js/main.js -> SAVE_KEY)
        const SAVE_KEY = 'auralis_save_v1';
        const partidaGuardada = localStorage.getItem(SAVE_KEY);

        if (btnContinuar && !partidaGuardada) {
            // Si no hay partida, lo deshabilitamos visualmente
            btnContinuar.style.opacity = '0.4';
            btnContinuar.style.pointerEvents = 'none'; // No se puede hacer clic
            btnContinuar.querySelector('.label').textContent = 'Continuar (Sin Partida)';
        }
        // ---------------------------------

        let selectedIndex = 0;
        
        function updateSelection() {
            menuItems.forEach((item, i) => {
                item.classList.toggle('selected', i === selectedIndex);
            });
        }
        
        function triggerFlash() {
            if (!flashOverlay) return;
            flashOverlay.classList.add('active');
            setTimeout(() => flashOverlay.classList.remove('active'), 30);
        }
        
        // CONTINUAR: zoom sobre el mapa atravesando las nubes y salto a la partida
        let viajando = false;
        function viajarAPartida() {
            viajando = true;
            document.body.classList.add('viajando');
            window.Nubes.cover(1600).then(() => { window.location.href = 'juego/index.html?continuar=1'; });
        }
        // Si se vuelve atrás desde el juego, el menú no debe quedarse en blanco
        window.addEventListener('pageshow', e => { if (e.persisted) window.location.reload(); });

        function activateItem(item) {
            if (viajando) return;
            // Si es el botón de continuar y no hay partida, no hace nada
            if (item.dataset.action === 'continuar' && !localStorage.getItem(SAVE_KEY)) {
                return;
            }

            playSelectSound();
            if (item.dataset.action === 'continuar') { viajarAPartida(); return; }
            triggerFlash();
            item.classList.add('pressed');
            
            const target = item.dataset.target;
            const action = item.dataset.action;
            
            setTimeout(() => {
                item.classList.remove('pressed');
                
                // Si es "Nueva Partida", pedimos confirmación si hay datos
                if (action === 'nueva-partida') {
                    if (localStorage.getItem(SAVE_KEY)) {
                        const confirmar = confirm("¿Seguro que quieres empezar una nueva partida? Perderás tu partida actual.");
                        if (!confirmar) return; // Si dice que no, no hace nada
                    }
                    localStorage.removeItem(SAVE_KEY);
                    window.location.href = 'historia-intro.html';
                }
                // Si es un enlace normal (Auralis, Historia, etc)
                else if (target && target !== '#') {
                    window.location.href = target;
                } 
                else {
                    console.log('Opción no implementada aún:', item.querySelector('.label').textContent);
                }
            }, 200);
        }
        
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                selectedIndex = (selectedIndex + 1) % menuItems.length;
                updateSelection();
                playNavigateSound();
            } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                selectedIndex = (selectedIndex - 1 + menuItems.length) % menuItems.length;
                updateSelection();
                playNavigateSound();
            } else if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activateItem(menuItems[selectedIndex]);
            }
        });
        
        menuItems.forEach((item, i) => {
            item.addEventListener('mouseenter', () => {
                if (selectedIndex !== i) {
                    selectedIndex = i;
                    updateSelection();
                    playNavigateSound();
                }
            });
            item.addEventListener('click', () => activateItem(item));
        });
        
        updateSelection();
    }
    
    // ============================================================
    // LÓGICA DE LA PÁGINA AURALIS (auralis.html)
    // ============================================================
    const card = document.getElementById('pokemon-card');
    
    if (card) {
        
        const AURALIS_DATA = {
            brakos: {
                name: 'Brakos',
                type: 'Tierra / Lucha',
                typeKey: 'tierra',
                icon: '🪨',
                role: 'Físico',
                power: '★★★★☆',
                description: 'Fuerte y resistente. Especialista en golpes físicos.',
                habilidades: [
                    { name: 'Pisotón', desc: 'Daña y puede aturdir' },
                    { name: 'Terremoto', desc: 'Daño en área' },
                    { name: 'Coraza', desc: 'Barrera protectora' },
                    { name: 'Núcleo Terrestre', desc: 'Potencia Tierra' }
                ]
            },
            zappik: {
                name: 'Zappik',
                type: 'Eléctrico',
                typeKey: 'electrico',
                icon: '⚡',
                role: 'Ofensivo',
                power: '★★★★★',
                description: 'Rápido y ofensivo. Experto en descargas eléctricas.',
                habilidades: [
                    { name: 'Sobrecarga', desc: 'Daño grave, baja defensa' },
                    { name: 'Alta Tensión', desc: 'Paraliza al enemigo' },
                    { name: 'Chispa', desc: 'Puede cegar al rival' },
                    { name: 'Flash', desc: 'Rápido y eficaz' }
                ]
            },
            leafu: {
                name: 'Leafu',
                type: 'Planta',
                typeKey: 'planta',
                icon: '🌿',
                role: 'Equilibrado',
                power: '★★★☆☆',
                description: 'Equilibrado y regenerativo. Se apoya en las esporas.',
                habilidades: [
                    { name: 'Fotosíntesis', desc: 'Daña y regenera HP' },
                    { name: 'Esporas', desc: 'Duerme al enemigo' },
                    { name: 'Pétalo Vital', desc: 'Ataque con pétalos' },
                    { name: 'Renacer', desc: 'Revive con parte del HP' }
                ]
            },
            flamiki: {
                name: 'Flamiki',
                type: 'Fuego',
                typeKey: 'fuego',
                icon: '🔥',
                role: 'Agresivo',
                power: '★★★★★',
                description: 'Agresivo e implacable. Renace de sus cenizas.',
                habilidades: [
                    { name: 'Combustión', desc: 'Quema 5 turnos' },
                    { name: 'Llamarada', desc: 'Potente, puede quemar' },
                    { name: 'Fénix', desc: 'Revive con HP completo' },
                    { name: 'Ignífugo', desc: 'Resiste Fuego, no quema' }
                ]
            },
            bublo: {
                name: 'Bublo',
                type: 'Agua',
                typeKey: 'agua',
                icon: '💧',
                role: 'Defensivo',
                power: '★★★☆☆',
                description: 'Defensivo y tranquilo. Cura y protege a los suyos.',
                habilidades: [
                    { name: 'Salpicadura', desc: 'Ataque básico rápido' },
                    { name: 'Burbuja', desc: 'Protege del siguiente ataque' },
                    { name: 'Hidratación', desc: 'Cura estados y HP' },
                    { name: 'Ráfaga Agua', desc: 'Potente chorro a presión' }
                ]
            },
            veylo: {
                name: 'Veylo',
                type: 'Aire',
                typeKey: 'aire',
                icon: '🌪️',
                role: 'Evasivo',
                power: '★★★★☆',
                description: 'Ágil y evasivo. Domina las corrientes de aire.',
                habilidades: [
                    { name: 'Vendaval', desc: 'Daña y hace retroceder' },
                    { name: 'Tormenta', desc: 'Daña y aturde' },
                    { name: 'Ráfaga', desc: 'Alta probabilidad de crítico' },
                    { name: 'Vuelo', desc: 'Evita ataques terrestres' }
                ]
            }
        };
        
        const pokemonItems = document.querySelectorAll('.pokemon-item');
        const frontName = document.getElementById('front-name');
        const frontSprite = document.getElementById('front-sprite');
        const frontPlaceholder = document.getElementById('front-placeholder');
        const frontType = document.getElementById('front-type');
        const frontImageBox = frontSprite.parentNode;
        const backSprite = document.getElementById('back-sprite');
        const backName = document.getElementById('back-name');
        const backType = document.getElementById('back-type');
        const backStatType = document.getElementById('back-stat-type');
        const backStatRole = document.getElementById('back-stat-role');
        const backStatPower = document.getElementById('back-stat-power');
        const backDescription = document.getElementById('back-description');
        const backHabilitiesList = document.getElementById('back-habilities-list');
        const backHeader = backSprite.parentNode;
        
        function loadAuralis(key) {
            const data = AURALIS_DATA[key];
            if (!data) return;
            
            card.classList.remove('flipped');
            card.setAttribute('data-type', data.typeKey);
            
            frontName.textContent = data.name;
            frontType.textContent = data.type;
            frontPlaceholder.textContent = data.icon;
            frontSprite.src = `assets/img/${key}.png`;
            frontSprite.alt = data.name;
            frontImageBox.classList.remove('no-sprite');
            
            backSprite.src = `assets/img/${key}.png`;
            backSprite.alt = data.name;
            backHeader.classList.remove('no-sprite');
            backName.textContent = data.name;
            backType.textContent = data.type;
            backStatType.textContent = data.type;
            backStatRole.textContent = data.role;
            backStatPower.textContent = data.power;
            backDescription.textContent = data.description;
            
            backHabilitiesList.innerHTML = '';
            data.habilidades.forEach(h => {
                const li = document.createElement('li');
                li.innerHTML = `<strong>${h.name}</strong> ${h.desc}`;
                backHabilitiesList.appendChild(li);
            });
        }
        
        pokemonItems.forEach(item => {
            item.addEventListener('click', () => {
                pokemonItems.forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
                playClickSound();
                loadAuralis(item.dataset.pokemon);
            });
        });
        
        card.addEventListener('click', () => {
            card.classList.toggle('flipped');
            playFlipSound();
        });
        
        const initial = document.querySelector('.pokemon-item.selected');
        if (initial) loadAuralis(initial.dataset.pokemon);
    }

    // ============================================================
    // LÓGICA DE LA PÁGINA INSTRUCCIONES (instrucciones.html)
    // ============================================================
    const keys = document.querySelectorAll('.key[data-key]');

    if (keys.length > 0) {
        const KEY_MAP = {
            ' ': ' ',
            'Space': ' ',
            'Enter': 'enter',
            'ArrowUp': 'arrowup',
            'ArrowDown': 'arrowdown',
            'ArrowLeft': 'arrowleft',
            'ArrowRight': 'arrowright'
        };

        function normalizeKey(key) {
            if (KEY_MAP[key]) return KEY_MAP[key];
            return key.toLowerCase();
        }

        function activateKey(normalizedKey) {
            keys.forEach(k => {
                if (k.dataset.key === normalizedKey) {
                    k.classList.add('active');
                }
            });
        }

        function deactivateKey(normalizedKey) {
            keys.forEach(k => {
                if (k.dataset.key === normalizedKey) {
                    k.classList.remove('active');
                }
            });
        }

        document.addEventListener('keydown', (e) => {
            const norm = normalizeKey(e.key);
            activateKey(norm);
        });

        document.addEventListener('keyup', (e) => {
            const norm = normalizeKey(e.key);
            deactivateKey(norm);
        });

        keys.forEach(k => {
            k.addEventListener('click', () => {
                k.classList.add('active');
                setTimeout(() => k.classList.remove('active'), 200);
            });
        });
    }

    // ============================================================
    // DESBLOQUEAR AUDIO AL PRIMER CLICK
    // ============================================================
    document.addEventListener('click', () => getAudioCtx(), { once: true });
    document.addEventListener('keydown', () => getAudioCtx(), { once: true });
    
    // ============================================================
    // LÓGICA DE LA PÁGINA DE OPCIONES (opciones.html)
    // ============================================================
    const optionsBox = document.querySelector('.options-box');
    
    if (optionsBox) {
        const defaultOptions = {
            volume: 50,
            textSpeed: 'normal',
            visuals: 'on',
            sounds: 'on'
        };
        
        let currentOptions = JSON.parse(localStorage.getItem('auralis_options')) || defaultOptions;
        
        function saveOptions() {
            localStorage.setItem('auralis_options', JSON.stringify(currentOptions));
        }
        
        const volumeSlider = document.getElementById('opt-volume');
        const volumeValue = document.getElementById('volume-value');
        
        if (volumeSlider) {
            volumeSlider.value = currentOptions.volume;
            volumeValue.textContent = currentOptions.volume;
            
            volumeSlider.addEventListener('input', (e) => {
                const val = e.target.value;
                volumeValue.textContent = val;
                currentOptions.volume = parseInt(val);
                saveOptions();
            });
        }
        
        const speedBtns = document.querySelectorAll('#opt-text-speed .seg-btn');
        
        if (speedBtns.length > 0) {
            speedBtns.forEach(btn => {
                btn.classList.toggle('active', btn.dataset.value === currentOptions.textSpeed);
                
                btn.addEventListener('click', () => {
                    speedBtns.forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentOptions.textSpeed = btn.dataset.value;
                    saveOptions();
                    playClickSound();
                });
            });
        }
        
        function setupToggle(elementId, optionKey) {
            const toggle = document.getElementById(elementId);
            if (!toggle) return;
            
            toggle.dataset.state = currentOptions[optionKey];
            
            toggle.addEventListener('click', () => {
                const currentState = toggle.dataset.state;
                const newState = currentState === 'on' ? 'off' : 'on';
                toggle.dataset.state = newState;
                currentOptions[optionKey] = newState;
                saveOptions();
                playClickSound();
            });
        }
        
        setupToggle('opt-visuals', 'visuals');
        setupToggle('opt-sounds', 'sounds');
    }
});