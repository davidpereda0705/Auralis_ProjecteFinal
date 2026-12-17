'use strict';
/* =========================================================
   INTERFAZ — entrada, diálogos, menús y pantallas
   ========================================================= */
let keyHandler = null;
const held = {}; let lastDir = null;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Space: 'a', KeyJ: 'a', KeyX: 'b', Backspace: 'b', Escape: 'b', KeyK: 'b', Enter: 'start', KeyM: 'start', ShiftLeft: 'run', ShiftRight: 'run', KeyN: 'map', Tab: 'map' };
let worldPress = null; // lo define main.js
function press(k, repeat) {
  ensureAudio();
  const first = !held[k]; held[k] = true; if (DIRS[k] && first) lastDir = k;
  if (keyHandler) { if (first || DIRS[k]) keyHandler(k); return; }
  if (!first || repeat) return;
  if (worldPress) worldPress(k);
}
function release(k) { held[k] = false; }
function clearHeld() { for (const k in held) held[k] = false; }
addEventListener('keydown', e => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); press(k, e.repeat && !DIRS[k]); });
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) release(k); });
addEventListener('blur', clearHeld);
addEventListener('pointerdown', () => ensureAudio(), { once: true });
function initTouch() {
  if (!matchMedia('(pointer:coarse)').matches) return;
  $('#touch').classList.remove('hidden');
  document.querySelectorAll('#touch b').forEach(b => {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => { e.preventDefault(); press(k); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, () => release(k)));
  });
}
function heldDir() { if (lastDir && held[lastDir]) return lastDir; return ['up', 'down', 'left', 'right'].find(d => held[d]); }

/* ---------- DIÁLOGO ---------- */
const SPEAKER_RE = /^([A-ZÁÉÍÓÚÑÜ0-9?¿.\- ]{2,24}):\s([\s\S]*)$/;
function setDialog(t) {
  $('#dialog').classList.remove('hidden'); $('#dname').classList.add('hidden');
  $('#dtext').textContent = t; $('#dnext').style.visibility = 'hidden';
}
function hideDialog() { $('#dialog').classList.add('hidden'); }
function say(text, o = {}) {
  return new Promise(res => {
    const t = $('#dtext'), nx = $('#dnext'), nm = $('#dname');
    const m = text.match(SPEAKER_RE);
    if (m) { nm.textContent = m[1]; nm.classList.remove('hidden'); text = m[2]; } else nm.classList.add('hidden');
    $('#dialog').classList.remove('hidden'); nx.style.visibility = 'hidden'; t.textContent = '';
    const speed = TEXT_SPEEDS[OPT.text].ms;
    let i = 0, done = false, fin = false, timer;
    const finish = () => { if (fin) return; fin = true; clearTimeout(timer); keyHandler = null; res(); };
    const complete = () => { done = true; t.textContent = text; if (o.nowait) return finish(); if (o.auto) timer = setTimeout(finish, o.auto); else nx.style.visibility = 'visible'; };
    const tick = () => { i += 2; t.textContent = text.slice(0, i); if (i % 6 === 0 && speed) sfx('move'); if (i < text.length) timer = setTimeout(tick, speed); else complete(); };
    keyHandler = k => { if (k !== 'a' && k !== 'b' && k !== 'start') return; if (!done) { clearTimeout(timer); complete(); } else { sfx('sel'); finish(); } };
    if (!speed) complete(); else tick();
  });
}
$('#dialog').addEventListener('pointerdown', () => keyHandler && keyHandler('a'));

/* ---------- MENÚS ---------- */
function clearMenus() { $('#menus').innerHTML = ''; keyHandler = null; }
function choose(opts, o = {}) {
  return new Promise(res => {
    const el = document.createElement('div'); el.className = 'menu box ' + (o.cls || '');
    const cols = o.cols || 1; el.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    if (o.title) { const h = document.createElement('div'); h.className = 'mtitle'; h.innerHTML = o.title; h.style.gridColumn = `1 / span ${cols}`; el.appendChild(h); }
    const n = opts.length; let idx = clamp(o.start || 0, 0, n - 1);
    const items = opts.map((op, i) => {
      const d = document.createElement('div'); const dis = typeof op === 'object' && op.disabled;
      d.className = 'opt' + (dis ? ' dis' : ''); d.innerHTML = typeof op === 'string' ? op : op.html;
      d.addEventListener('pointerdown', e => { e.stopPropagation(); idx = i; render(); pickIt(); });
      el.appendChild(d); return d;
    });
    const render = () => { items.forEach((d, i) => d.classList.toggle('sel', i === idx)); const s = items[idx]; if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' }); if (o.onMove) o.onMove(idx); };
    const done = v => { keyHandler = null; el.remove(); res(v); };
    const pickIt = () => { const op = opts[idx]; if (typeof op === 'object' && op.disabled) { sfx('bump'); return; } sfx('sel'); done(idx); };
    keyHandler = k => {
      const before = idx;
      if (cols === 1) { if (k === 'up') idx = (idx - 1 + n) % n; else if (k === 'down') idx = (idx + 1) % n; else if (o.onSide && (k === 'left' || k === 'right')) { o.onSide(idx, k === 'left' ? -1 : 1, items[idx]); return; } }
      else {
        if (k === 'up' && idx - cols >= 0) idx -= cols; else if (k === 'down' && idx + cols < n) idx += cols;
        else if (k === 'left' && idx % cols > 0) idx--; else if (k === 'right' && idx % cols < cols - 1 && idx + 1 < n) idx++;
      }
      if (k === 'a' || k === 'start') return pickIt();
      if (k === 'b' && o.cancel) { sfx('back'); return done(-1); }
      if (idx !== before) sfx('move');
      render();
    };
    $('#menus').appendChild(el); render();
    el._items = items;
  });
}
async function yesno() { return (await choose(['SÍ', 'NO'], { cls: 'm-yn', cancel: true })) === 0; }
function showMoney(v) { const m = $('#money'); m.innerHTML = `<span>MONEDAS</span> ${G.money} ◈`; m.classList.toggle('hidden', !v); }
async function fade(v, ms = 300, color = '#000') {
  const f = $('#fade'); f.style.background = color; f.style.transition = `opacity ${ms}ms`; f.style.opacity = v; await sleep(ms);
}
function toast(msg, ms = 1800) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
function areaBanner(name, sub) {
  const b = $('#area'); b.innerHTML = `<b>${name}</b>${sub ? `<small>${sub}</small>` : ''}`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}

/* ---------- PIEZAS HTML ---------- */
const typeBadge = t => `<span class="ty" style="background:${TYPES[t].c}">${t.toUpperCase()}</span>`;
const typeBadges = ts => ts.map(typeBadge).join(' ');
const hpCol = p => p > .5 ? '#4cd964' : p > .2 ? '#ffcc00' : '#ff3b30';
const STATUS_TXT = { brn: ['QUE', '#ec5a24'], par: ['PAR', '#e6b400'], slp: ['DOR', '#8a8aa8'] };
const statusBadge = m => m.status ? `<span class="st" style="background:${STATUS_TXT[m.status][1]}">${STATUS_TXT[m.status][0]}</span>` : (m.hp <= 0 ? '<span class="st" style="background:#a33">DEB</span>' : '');
function monRow(m) {
  const p = m.hp / m.maxhp, s = SPECIES[m.id];
  return `<div class="mrow"><img src="${monURL(m.id)}"><div class="mi"><div class="mn">${m.n} ${statusBadge(m)}<span class="lv">Nv${m.lv}</span></div><div>${typeBadges(s.t)}</div>
    <div class="mhp"><b>PS</b><div class="hpb"><i style="width:${p * 100}%;background:${hpCol(p)}"></i></div><span>${m.hp}/${m.maxhp}</span></div></div></div>`;
}

/* ---------- PANELES A PANTALLA COMPLETA ---------- */
function panel(html, cls = '') {
  const p = document.createElement('div'); p.className = 'panel ' + cls; p.innerHTML = html; $('#menus').appendChild(p); return p;
}
function waitBack(p, extra) {
  return new Promise(res => {
    keyHandler = k => { if (extra && extra(k)) return; if (k === 'b' || k === 'a' || k === 'start') { sfx('back'); keyHandler = null; p.remove(); res(); } };
    p.addEventListener('pointerdown', () => keyHandler && keyHandler('b'));
  });
}
function statBar(lbl, v, max) { return `<div class="sbar"><span>${lbl}</span><div><i style="width:${clamp(v / max, 0, 1) * 100}%"></i></div><b>${v}</b></div>`; }

async function summaryScreen(m) {
  const s = SPECIES[m.id];
  const next = (m.lv + 1) ** 3 - m.exp;
  const p = panel(`<div class="sum">
    <div class="sum-l" style="--c:${s.color}"><img src="${monURL(m.id)}"><div class="sum-n">${m.n}<small>Nv ${m.lv}</small></div><div>${typeBadges(s.t)} ${statusBadge(m)}</div></div>
    <div class="sum-r"><h3>ESTADÍSTICAS</h3>
      ${statBar('PS', m.hp, m.maxhp).replace(`<b>${m.hp}</b>`, `<b>${m.hp}/${m.maxhp}</b>`)}
      ${statBar('ATQ', m.atk, 160)}${statBar('DEF', m.def, 160)}${statBar('VEL', m.spd, 160)}
      <div class="xpline">EXP ${m.exp} · Siguiente nivel: ${m.lv >= 100 ? '—' : next}<div class="xpb"><i style="width:${xpFrac(m) * 100}%"></i></div></div>
      ${s.evo ? `<div class="hintline">✦ Despierta en nivel ${s.evo[1]} → ${SPECIES[s.evo[0]].n}</div>` : s.awake ? '<div class="hintline">✦ Forma Despertada</div>' : ''}
      <h3>HABILIDADES</h3>${m.moves.map(v => { const M = MOVES[v.id]; return `<div class="mv"><div>${typeBadge(M.t)} <b>${M.n}</b><span class="mvr">${M.p ? 'POT ' + M.p : 'APOYO'} · PP ${v.pp}/${M.pp}</span></div><small>${M.d}</small></div>`; }).join('')}
    </div></div><div class="phint">X / Z — volver</div>`, 'p-sum');
  await waitBack(p);
}

async function partyScreen(o = {}) {
  if (!G.party.length) { await say('Todavía no tienes ningún Auralis.'); hideDialog(); return; }
  let start = 0;
  while (true) {
    const i = await choose(G.party.map(monRow), { cls: 'm-list', cancel: true, title: 'EQUIPO', start }); if (i < 0) return;
    start = i; const m = G.party[i];
    const c = await choose(['FICHA', 'PONER PRIMERO', 'VOLVER'], { cls: 'm-yn', cancel: true });
    if (c === 0) await summaryScreen(m);
    else if (c === 1) { G.party.splice(i, 1); G.party.unshift(m); start = 0; if (typeof refreshFollower === 'function') refreshFollower(); }
  }
}

async function bagScreen(inBattle) {
  let start = 0;
  while (true) {
    const ids = ITEM_ORDER.filter(k => G.bag[k] > 0);
    if (!ids.length) { await say('La mochila está vacía.'); if (!inBattle) hideDialog(); return null; }
    const i = await choose(ids.map(k => `<div class="irow"><img src="${itemIcon(k)}"><div><b>${ITEMS[k].n}</b><small>${ITEMS[k].d}</small></div><span class="r">x${G.bag[k]}</span></div>`), { cls: 'm-list', cancel: true, title: 'MOCHILA', start });
    if (i < 0) return null; start = i;
    const k = ids[i], it = ITEMS[k];
    if (it.cat === 'ball') { if (!inBattle) { await say('Solo puedes lanzarla en un combate contra un Auralis salvaje.'); hideDialog(); continue; } return { type: 'ball', item: k }; }
    if (it.cat === 'boost' && !inBattle) { await say('Los Potenciadores solo funcionan en combate.'); hideDialog(); continue; }
    if (it.cat === 'boost') return { type: 'boost', item: k };
    const t = await choose(G.party.map(monRow), { cls: 'm-list', cancel: true, title: '¿EN QUIÉN?' }); if (t < 0) continue;
    const m = G.party[t];
    if (it.cat === 'revive') {
      if (m.hp > 0) { await say('Solo funciona con Auralis debilitados.'); if (!inBattle) hideDialog(); continue; }
      G.bag[k]--; m.hp = Math.floor(m.maxhp / 2); m.status = null; sfx('heal'); return { type: 'used', mon: m, from: 0, msg: `¡${m.n} se ha reanimado!` };
    }
    if (it.cat === 'cure') {
      if (!m.status || m.hp <= 0) { await say('No tendría ningún efecto.'); if (!inBattle) hideDialog(); continue; }
      G.bag[k]--; m.status = null; sfx('heal'); return { type: 'used', mon: m, from: m.hp, msg: `¡${m.n} se ha recuperado de su estado!` };
    }
    if (m.hp <= 0 || m.hp >= m.maxhp) { await say('No tendría ningún efecto.'); if (!inBattle) hideDialog(); continue; }
    G.bag[k]--; const from = m.hp; m.hp = Math.min(m.maxhp, m.hp + it.heal); sfx('heal');
    return { type: 'used', mon: m, from, msg: `${m.n} recupera ${m.hp - from} PS.` };
  }
}
const _ii = {};
function itemIcon(k) {
  if (_ii[k]) return _ii[k];
  if (k === 'auraball') return _ii[k] = auraballIcon();
  const c = mkCanvas(32, 32), x = c.getContext('2d');
  const col = { superball: '#b98cff', pocion: '#e8505b', superpocion: '#ff8a3d', antidoto: '#5fd08a', revivir: '#ffe066', potenciador: '#ff5a2a', baya: '#b03a8a' }[k] || '#888';
  if (k === 'superball') { const g = x.createRadialGradient(13, 12, 2, 16, 16, 13); g.addColorStop(0, '#fff'); g.addColorStop(.5, col); g.addColorStop(1, '#4a2a8a'); x.fillStyle = g; x.beginPath(); x.moveTo(16, 3); x.lineTo(28, 16); x.lineTo(16, 29); x.lineTo(4, 16); x.closePath(); x.fill(); x.strokeStyle = '#e8c050'; x.lineWidth = 2; x.stroke(); }
  else if (k === 'baya') { x.fillStyle = col; x.beginPath(); x.arc(16, 19, 10, 0, PI * 2); x.fill(); x.fillStyle = '#4fae4a'; x.fillRect(14, 4, 4, 7); x.beginPath(); x.ellipse(21, 7, 6, 3, -.4, 0, PI * 2); x.fill(); }
  else if (k === 'revivir') { x.fillStyle = col; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; x.beginPath(); x.arc(16 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 3, 0, PI * 2); x.fill(); } x.beginPath(); x.arc(16, 16, 5, 0, PI * 2); x.fill(); }
  else { x.fillStyle = '#dfe8f0'; x.fillRect(12, 3, 8, 6); x.fillStyle = '#8a6a3a'; x.fillRect(11, 2, 10, 3); x.fillStyle = col; x.beginPath(); x.moveTo(10, 9); x.lineTo(22, 9); x.lineTo(27, 27); x.quadraticCurveTo(16, 31, 5, 27); x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(9, 14, 3, 8); }
  return _ii[k] = c.toDataURL();
}

async function archiveScreen() {
  const seen = G.seen || {}, caught = G.caught || {};
  let idx = 0;
  const cell = id => { const c = caught[id], s = seen[id]; return `<div class="dx ${c ? 'got' : ''}">${s ? `<img src="${monURL(id)}">` : `<img src="${monSilURL(id)}">`}<small>${s ? SPECIES[id].n : '???'}</small>${c ? '<i>◆</i>' : ''}</div>`; };
  const p = panel(`<div class="dexw"><div class="dexg">${DEX_ORDER.map(cell).join('')}</div><div class="dexd"></div></div>
    <div class="phint">ARCHIVO AURALIS · Vistos ${Object.keys(seen).length}/12 · Capturados ${Object.keys(caught).length}/12 · X volver</div>`, 'p-dex');
  const cells = [...p.querySelectorAll('.dx')], det = p.querySelector('.dexd');
  const render = () => {
    cells.forEach((c, i) => c.classList.toggle('sel', i === idx));
    const id = DEX_ORDER[idx], s = SPECIES[id];
    if (!seen[id]) { det.innerHTML = `<h2>N.º ${String(idx + 1).padStart(3, '0')} · ???</h2><p>Aún no has visto a este Auralis. ¡Explora la isla para encontrarlo!</p>`; return; }
    det.innerHTML = `<h2>N.º ${String(idx + 1).padStart(3, '0')} · ${s.n}</h2><div>${typeBadges(s.t)}</div><img src="${monURL(id)}">
      ${caught[id] ? `<p>${s.desc}</p><div class="dxs">${statBar('PS', s.b[0], 130)}${statBar('ATQ', s.b[1], 130)}${statBar('DEF', s.b[2], 130)}${statBar('VEL', s.b[3], 130)}</div>
      <p class="dmv">Habilidades: ${s.learn.map(l => MOVES[l[1]].n).join(' · ')}</p>` : '<p>Visto, pero no capturado. Captúralo para conocer sus datos.</p>'}`;
  };
  cells.forEach((c, i) => c.addEventListener('pointerdown', e => { e.stopPropagation(); idx = i; render(); }));
  render();
  await waitBack(p, k => {
    const cols = 4;
    if (k === 'left' && idx > 0) idx--; else if (k === 'right' && idx < 11) idx++; else if (k === 'up' && idx >= cols) idx -= cols; else if (k === 'down' && idx + cols < 12) idx += cols; else return k === 'a';
    sfx('move'); render(); return true;
  });
}

async function cardScreen() {
  const h = Math.floor((G.time || 0) / 3600), mi = Math.floor((G.time || 0) % 3600 / 60);
  const p = panel(`<div class="card-t"><div class="ct-l"><img src="${personURL('player')}"></div><div class="ct-r">
      <h2>TARJETA DE VIAJERO</h2><div class="ct-row"><span>NOMBRE</span><b>${G.name}</b></div><div class="ct-row"><span>MONEDAS</span><b>${G.money} ◈</b></div>
      <div class="ct-row"><span>ARCHIVO</span><b>${Object.keys(G.caught || {}).length} / 12</b></div><div class="ct-row"><span>TIEMPO</span><b>${h}:${String(mi).padStart(2, '0')}</b></div>
      <h3>EMBLEMAS DEL DOMO</h3><div class="emb">${EMBLEMS.map(e => `<div class="em ${G.emblems && G.emblems[e.id] ? 'on' : ''}" style="--c:${TYPES[e.id].c}" title="${e.n}"><span>${TYPES[e.id].icon}</span><small>${e.n.replace('Emblema ', '')}</small></div>`).join('')}</div>
    </div></div><div class="phint">X volver</div>`, 'p-card');
  await waitBack(p);
}

async function optionsScreen() {
  const rows = [
    { k: 'music', n: 'MÚSICA', v: () => '▮'.repeat(OPT.music) + '▯'.repeat(10 - OPT.music), ch: d => { OPT.music = clamp(OPT.music + d, 0, 10); applyVolumes(); } },
    { k: 'sfx', n: 'EFECTOS', v: () => '▮'.repeat(OPT.sfx) + '▯'.repeat(10 - OPT.sfx), ch: d => { OPT.sfx = clamp(OPT.sfx + d, 0, 10); applyVolumes(); sfx('sel'); } },
    { k: 'text', n: 'VELOCIDAD TEXTO', v: () => TEXT_SPEEDS[OPT.text].n, ch: d => { OPT.text = (OPT.text + d + 4) % 4; } },
    { k: 'pixel', n: 'ESTILO VISUAL', v: () => PIXEL_MODES[OPT.pixel].n, ch: d => { OPT.pixel = (OPT.pixel + d + 3) % 3; resize(); } },
    { k: 'shadows', n: 'SOMBRAS', v: () => OPT.shadows ? 'SÍ' : 'NO', ch: () => { OPT.shadows = OPT.shadows ? 0 : 1; renderer.shadowMap.enabled = !!OPT.shadows; if (typeof rebuildWorldShadows === 'function') rebuildWorldShadows(); } },
    { k: 'particles', n: 'PARTÍCULAS', v: () => OPT.particles ? 'SÍ' : 'NO', ch: () => { OPT.particles = OPT.particles ? 0 : 1; } },
    { k: 'hints', n: 'AYUDA CONTROLES', v: () => OPT.hints ? 'SÍ' : 'NO', ch: () => { OPT.hints = OPT.hints ? 0 : 1; if (typeof updateHint === 'function') updateHint(); } },
  ];
  const html = r => `<span>${r.n}</span><span class="r">◀ ${r.v()} ▶</span>`;
  let start = 0;
  while (true) {
    const i = await choose([...rows.map(r => ({ html: html(r) })), 'VOLVER'], {
      cls: 'm-opts', cancel: true, title: 'OPCIONES', start,
      onSide: (idx, d, el) => { const r = rows[idx]; if (!r) return; r.ch(d); sfx('move'); el.innerHTML = html(r); saveOpts(); },
    });
    if (i < 0 || i === rows.length) { saveOpts(); return; }
    start = i; rows[i].ch(1); saveOpts();
  }
}

async function instructionsScreen() {
  const p = panel(`<div class="doc"><h2>CÓMO SE JUEGA</h2>
    <p>El mundo de <b>Auralis</b> ha perdido el equilibrio elemental. Como <b>Viajero Novato</b>, recorre la isla de Veloria, captura y entrena Auralis y supera las seis pruebas del <b>Domo</b> para enfrentarte al <b>Maestro del Domo</b>.</p>
    <h3>CONTROLES</h3><div class="keys">
      <div><kbd>↑↓←→</kbd> / <kbd>WASD</kbd><span>Moverse / navegar</span></div><div><kbd>Z</kbd> / <kbd>ESPACIO</kbd><span>Hablar, aceptar, examinar</span></div>
      <div><kbd>X</kbd> / <kbd>ESC</kbd><span>Volver / cancelar</span></div><div><kbd>ENTER</kbd><span>Menú de pausa</span></div><div><kbd>SHIFT</kbd><span>Correr</span></div></div>
    <h3>ELEMENTOS</h3><div class="chart">
      <div>${typeBadge('Fuego')} gana a ${typeBadge('Planta')}</div><div>${typeBadge('Agua')} gana a ${typeBadge('Fuego')} ${typeBadge('Tierra')}</div>
      <div>${typeBadge('Planta')} gana a ${typeBadge('Agua')} ${typeBadge('Tierra')}</div><div>${typeBadge('Eléctrico')} gana a ${typeBadge('Agua')} ${typeBadge('Aire')}</div>
      <div>${typeBadge('Tierra')} gana a ${typeBadge('Fuego')} ${typeBadge('Eléctrico')}</div><div>${typeBadge('Aire')} gana a ${typeBadge('Planta')} ${typeBadge('Lucha')}</div></div>
    <h3>CONSEJOS</h3><p>· Debilita a un Auralis salvaje antes de lanzar una <b>Auraball</b>.<br>· Las <b>fuentes</b> curan a tu equipo; los <b>cristales</b> esconden objetos; las <b>rocas agrietadas</b> se rompen si llevas un Auralis de Tierra; las <b>corrientes de aire</b> te transportan.<br>· A nivel 16 los Auralis <b>Despiertan</b> y se vuelven mucho más fuertes.<br>· Estados: QUEmado (daño por turno), PARalizado (puede no actuar), DORmido (no actúa), ATUrdido (pierde su turno).</p>
    </div><div class="phint">X volver</div>`, 'p-doc');
  await waitBack(p, k => { const d = p.querySelector('.doc'); if (k === 'down') { d.scrollTop += 60; return true; } if (k === 'up') { d.scrollTop -= 60; return true; } return false; });
}

async function creditsScreen() {
  const p = panel(`<div class="doc credits"><h1>AURALIS</h1><h4>EL DESPERTAR</h4>
    <h3>EQUIPO</h3><p>Jordi Baulenas<br>Unai Francés<br>David Pereda</p>
    <h3>PROYECTO</h3><p>CFGS DAW · Mòdul 0616<br>Centre d'Estudis Roca</p>
    <h3>TECNOLOGÍA</h3><p>Three.js · HTML5 · CSS3 · JavaScript<br>Música y efectos chiptune procedurales</p>
    <p class="thanks">¡Gracias por jugar!</p></div><div class="phint">X volver</div>`, 'p-doc');
  await waitBack(p);
}
