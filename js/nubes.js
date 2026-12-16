/* ============================================================
   TRANSICIÓN DE NUBES (botón CONTINUAR)
   Menú: Nubes.cover() zambulle la vista en las nubes hasta quedar en blanco.
   Juego: Nubes.hold() empieza ya en blanco y Nubes.open() atraviesa las nubes.
   ============================================================ */
window.Nubes = (() => {
    const BLANCO = '#cfe6fb'; // azul muy claro, para que las nubes blancas destaquen
    let capa = null, fondo = null, nubes = [];

    function crear() {
        if (capa) return;
        capa = document.createElement('div');
        capa.style.cssText = 'position:fixed;inset:0;z-index:10000;overflow:hidden;pointer-events:none';
        fondo = document.createElement('div');
        fondo.style.cssText = `position:absolute;inset:0;background:${BLANCO};opacity:0`;
        capa.appendChild(fondo);
        // Nubes repartidas en espiral alrededor del centro; cada una está formada por varias bolas suaves
        for (let i = 0; i < 34; i++) {
            const a = i * 2.39996, r = 6 + (i % 9) * 6, tam = 34 + (i * 7) % 26;
            const n = document.createElement('div');
            n.style.cssText = `position:absolute;left:calc(50% + ${Math.cos(a) * r}vmax);top:calc(50% + ${Math.sin(a) * r * .65}vmax);width:${tam}vmax;height:${tam * .75}vmax;margin:${-tam * .375}vmax 0 0 ${-tam / 2}vmax;opacity:0;will-change:transform,opacity`;
            // [x %, y %, radio respecto al ancho]: cada bola cabe entera dentro de la caja
            n.style.background = [[30, 58, .29], [50, 48, .34], [70, 56, .29], [50, 66, .25]]
                .map(([x, y, k]) => `radial-gradient(circle ${tam * k}vmax at ${x}% ${y}%, #fff 0, #fff 52%, #e3f0fd 74%, rgba(176,210,244,.9) 92%, rgba(176,210,244,0) 100%)`).join(',');
            n.dx = Math.cos(a) * (30 + r); n.dy = Math.sin(a) * (20 + r * .6);
            capa.appendChild(n); nubes.push(n);
        }
        document.body.appendChild(capa);
    }

    const anima = (el, pasos, o) => el.animate(pasos, Object.assign({ fill: 'both' }, o)).finished;
    const lejos = 'translate(0,0) scale(.15)', encima = 'translate(0,0) scale(1.25)';

    // Las nubes vienen hacia la cámara hasta taparlo todo
    function cover(ms = 1500) {
        if (capa) return Promise.resolve();
        crear();
        return Promise.all([
            ...nubes.map((n, i) => anima(n, [{ transform: lejos, opacity: 0 }, { opacity: 1, offset: .45 }, { transform: encima, opacity: 1 }],
                { duration: ms * .7, delay: (i % 10) * ms * .03, easing: 'ease-in' })),
            anima(fondo, [{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], { duration: ms })
        ]);
    }

    // Pantalla ya tapada, para enlazar con la página anterior sin parpadeos
    function hold() {
        crear();
        fondo.style.opacity = 1;
        nubes.forEach(n => { n.style.transform = encima; n.style.opacity = 1; });
    }

    // Se atraviesan las nubes: crecen, se apartan y dejan ver el mundo
    async function open(ms = 2200) {
        if (!capa) return;
        await Promise.all([
            anima(fondo, [{ opacity: 1 }, { opacity: 0 }], { duration: ms * .45, easing: 'ease-out' }),
            ...nubes.map((n, i) => anima(n, [{ transform: encima, opacity: 1 }, { opacity: .9, offset: .35 },
                { transform: `translate(${n.dx}vmax,${n.dy}vmax) scale(3.2)`, opacity: 0 }],
                { duration: ms * .75, delay: (i % 10) * ms * .025, easing: 'cubic-bezier(.45,0,.75,.6)' }))
        ]);
        capa.remove(); capa = null; nubes = [];
    }

    return { cover, hold, open };
})();
