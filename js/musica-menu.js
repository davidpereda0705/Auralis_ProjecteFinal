/* =========================================================
   MÚSICA DEL MENÚ — "Aurora"
   Chiptune suave y celestial generado con Web Audio (sin archivos).
   - Arpegios brillantes con eco, colchón de acordes y melodía lenta.
   - Sigue sonando por donde iba al cambiar de página del menú.
   - Respeta el volumen de opciones.html (auralis_options.volume).
   ========================================================= */
(function () {
    'use strict';

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    // ---------- Partitura ----------
    const BPM = 72;
    const STEP = 60 / BPM / 2;          // cada paso = corchea
    const ACORDES = [                   // 1 acorde por compás (8 pasos)
        ['F2', 'A3', 'C4', 'E4'],       // Fmaj7
        ['C3', 'E3', 'G3', 'B3'],       // Cmaj7
        ['A2', 'C4', 'E4', 'G4'],       // Am7
        ['G2', 'B3', 'D4', 'A4'],       // G(add9)
        ['D3', 'F3', 'A3', 'C4'],       // Dm7
        ['A#2', 'D4', 'F4', 'A4'],      // Bbmaj7
        ['F2', 'A3', 'C4', 'G4'],       // Fadd9
        ['C3', 'G3', 'B3', 'E4']        // Cmaj7
    ];
    const MELODIA = [
        'E5 . . . G5 . C6 .',
        '. . . . B5 . G5 .',
        'A5 . . . . . C6 .',
        'E6 . . . D6 . . .',
        'D6 . . . . . C6 .',
        'A5 . . . . . F5 .',
        '. . A5 . C6 . F6 .',
        '. . E6 . . . - -'
    ].join(' ').split(/\s+/);
    const ARP = [0, 2, 1, 3, 2, 3, 1, 2];
    const TOTAL = MELODIA.length;       // 64 pasos

    const NOTA = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
    function midi(s) {
        const m = /^([A-G]#?)(\d)$/.exec(s);
        return m ? NOTA[m[1]] + 12 * (+m[2] + 1) : null;
    }
    const freq = n => 440 * Math.pow(2, (n - 69) / 12);

    // ---------- Volumen desde Opciones ----------
    function volumenOpciones() {
        try {
            const o = JSON.parse(localStorage.getItem('auralis_options')) || {};
            const v = typeof o.volume === 'number' ? o.volume : 50;
            return Math.max(0, Math.min(100, v)) / 100;
        } catch (e) { return 0.5; }
    }

    // ---------- Grafo de audio ----------
    let ctx, master, seco, ecoIn, timer = null, paso = 0, siguiente = 0;

    function crearAudio() {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);

        seco = ctx.createGain();
        seco.connect(master);

        // Eco (delay con realimentación filtrada) => sensación "celestial"
        ecoIn = ctx.createGain();
        const delay = ctx.createDelay(2);
        delay.delayTime.value = STEP * 1.5;
        const fb = ctx.createGain(); fb.gain.value = 0.42;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
        const wet = ctx.createGain(); wet.gain.value = 0.5;
        ecoIn.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay);
        lp.connect(wet); wet.connect(master);
    }

    function nota(f, t, dur, tipo, vol, ataque, eco) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = tipo;
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + ataque);
        g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + dur);
        o.connect(g);
        g.connect(seco);
        if (eco) g.connect(ecoIn);
        o.start(t);
        o.stop(t + ataque + dur + 0.05);
    }

    function programar() {
        while (siguiente < ctx.currentTime + 0.25) {
            const i = paso % TOTAL, s8 = i % 8, t = siguiente;
            const acorde = ACORDES[Math.floor(i / 8) % ACORDES.length].map(midi);

            // Colchón de acordes (inicio de compás)
            if (s8 === 0) {
                acorde.slice(1).forEach(n => nota(freq(n), t, STEP * 8, 'triangle', 0.012, 0.8, false));
                nota(freq(acorde[0]), t, STEP * 7, 'sine', 0.06, 0.05, false);     // bajo
            }
            if (s8 === 4) nota(freq(acorde[0] + 7), t, STEP * 3, 'sine', 0.035, 0.05, false);

            // Arpegio brillante (octava alta) con eco
            const an = acorde[1 + (ARP[s8] % 3)] + 12 + (ARP[s8] === 3 ? 12 : 0);
            nota(freq(an), t, STEP * 2.2, 'square', 0.006, 0.01, true);
            nota(freq(an), t, STEP * 2.2, 'sine', 0.018, 0.01, true);

            // Destellos ocasionales muy agudos
            if (Math.random() < 0.12) nota(freq(acorde[1 + Math.floor(Math.random() * 3)] + 24), t, 1.2, 'sine', 0.008, 0.01, true);

            // Melodía lenta
            const n = midi(MELODIA[i]);
            if (n !== null) {
                let h = 1;
                while (MELODIA[(i + h) % TOTAL] === '.' && h < 8) h++;
                nota(freq(n), t, STEP * h * 0.95, 'triangle', 0.045, 0.03, true);
            }

            siguiente += STEP;
            paso++;
        }
    }

    function arrancar() {
        if (timer) return;
        // Continuar en el mismo punto al cambiar de página del menú
        let t0 = 0;
        try { t0 = +sessionStorage.getItem('auralis_menu_musica_t0') || 0; } catch (e) {}
        const ahora = Date.now();
        if (!t0 || ahora - t0 > 1000 * 60 * 60) {
            t0 = ahora;
            try { sessionStorage.setItem('auralis_menu_musica_t0', String(t0)); } catch (e) {}
        }
        paso = Math.floor((ahora - t0) / 1000 / STEP) % TOTAL;
        paso -= paso % 8;               // empezar al inicio de un compás
        siguiente = ctx.currentTime + 0.1;
        timer = setInterval(programar, 50);

        const v = volumenOpciones() * 0.9;
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime);
        master.gain.linearRampToValueAtTime(v, ctx.currentTime + 2.5);
    }

    function intentar() {
        if (!ctx) crearAudio();
        if (ctx.state === 'suspended') ctx.resume().then(arrancar).catch(() => {});
        else arrancar();
    }

    // Los navegadores exigen una interacción antes de reproducir audio
    function primeraInteraccion() {
        intentar();
        if (ctx && ctx.state === 'running') {
            ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.removeEventListener(ev, primeraInteraccion, true));
        }
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, primeraInteraccion, true));

    // Si el navegador ya lo permite (p. ej. venimos de otra página), suena directamente
    try {
        crearAudio();
        if (ctx.state === 'running') arrancar();
    } catch (e) {}

    // Volumen en vivo desde la página de Opciones
    document.addEventListener('DOMContentLoaded', () => {
        const slider = document.getElementById('opt-volume');
        if (!slider) return;
        slider.addEventListener('input', () => {
            if (!ctx) return;
            const v = (+slider.value / 100) * 0.9;
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
        });
    });

    // Bajar suavemente al salir de la página
    window.addEventListener('pagehide', () => {
        if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    });
})();
