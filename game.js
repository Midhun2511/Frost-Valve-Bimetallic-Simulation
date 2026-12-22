'use strict';
/* Frost Valve: Cryo Bimetallic (G1160)
   Lane heat = base + sum(strip.step * strip.bend). Bend range is -4..+4.
   A latch trips only on an exact match, locks its lane and refunds 1 move. */

// ---------- Level data ----------
const MAX_BEND = 4, WARN = 1.8;
// strip: [step, stiff?]   zone: [lane, strip, side(-1 cool / +1 heat), offset seconds]
const LEVELS = [
  { name: 'Frozen Initiation', tag: 'Easy', moves: 12, time: 0,
    lanes: [{ base: 35, target: 60, strips: [[10], [5]] }], zones: [], safe: 0, danger: 0 },
  { name: 'Dual Valve Chamber', tag: 'Normal', moves: 16, time: 100,
    lanes: [{ base: 30, target: 58, strips: [[10], [4]] }, { base: 80, target: 54, strips: [[7], [5]] }],
    zones: [], safe: 0, danger: 0 },
  { name: 'Frostbite Corridor', tag: 'Tricky', moves: 22, time: 120,
    lanes: [{ base: 40, target: 70, strips: [[9], [4]] }, { base: 75, target: 46, strips: [[8], [5]] },
            { base: 20, target: 44, strips: [[7], [3]] }],
    zones: [[0, 0, 1, 0], [1, 0, -1, 3], [2, 1, 1, 5]], safe: 4.5, danger: 2.5 },
  { name: 'Thermal Pressure Vault', tag: 'Hard', moves: 28, time: 150,
    lanes: [{ base: 35, target: 65, strips: [[11], [4]] }, { base: 90, target: 53, strips: [[9], [5, 1]] },
            { base: 25, target: 55, strips: [[8], [3]] }, { base: 60, target: 28, strips: [[13, 1], [6]] }],
    zones: [[0, 0, 1, 0], [1, 1, -1, 2], [2, 0, 1, 4], [3, 0, -1, 6]], safe: 4, danger: 3, pressure: 14 },
  { name: 'Cryogenic Core', tag: 'Expert', moves: 35, time: 180,
    lanes: [{ base: 30, target: 71, strips: [[12], [5]] }, { base: 85, target: 46, strips: [[9], [4, 1]] },
            { base: 15, target: 62, strips: [[11], [7]] }, { base: 95, target: 57, strips: [[8], [6, 1]] },
            { base: 40, target: 75, strips: [[13], [3]] }],
    zones: [[0, 0, 1, 0], [1, 0, -1, 1.5], [1, 1, -1, 4], [2, 0, 1, 3], [3, 0, -1, 5], [4, 0, 1, 2], [4, 1, 1, 6]],
    safe: 3.8, danger: 3, pressure: 18 }
];

// ---------- Story ----------
const CAST = {
  maya: ['Commander Maya', '👩‍✈️', '#ffb35a'],
  nova: ['NOVA (Vault AI)', '🤖', '#4de1ff'],
  arjun: ['Engineer Arjun (you)', '👨‍🔧', '#8dffb0']
};
const STORY = [
  { before: [['maya', 'Arjun, wake up. A power surge froze the seed vault. A million crop samples are inside.'],
             ['arjun', 'I can reach the valves. What opens the doors?'],
             ['nova', 'Each door has a circuit latch. It trips only at its EXACT target heat. Close is not enough.'],
             ['nova', 'Click a metal strip, then bend it: right adds heat, left removes heat. Every bend costs a move.'],
             ['maya', 'Start in the training room. Two strips, one latch.']],
    after: [['nova', 'Latch tripped. An exact match also gave you one move back.'],
            ['maya', 'Good. The next chamber is split in two, and the emergency clock is running.']] },
  { before: [['arjun', 'Two doors at once?'],
             ['nova', 'Two lanes. Each lane has its own strips and its own target. They do not affect each other.'],
             ['maya', 'You have 100 seconds. Read both targets before you touch anything.']],
    after: [['arjun', 'Both open. But listen... something is cracking ahead.'],
            ['nova', 'The corridor is splitting. Brittle frost is forming beside the strips.']] },
  { before: [['nova', 'Frost shards show where a strip can fracture. Green is safe. Yellow means danger soon. Red is danger.'],
             ['maya', 'Do not bend INTO a red shard. Wait for green. Bending away from it is always safe.'],
             ['arjun', 'So patience beats speed. Got it.']],
    after: [['maya', 'You made it through. The pressure vault is next.'],
            ['arjun', 'My hands are numb. Some of those valves felt stiff.']] },
  { before: [['nova', 'Stiff strips, marked ×2, cost two moves for each bend.'],
             ['nova', 'Watch the pressure meter. When it turns critical, frost comes back sooner. The warning time stays the same.'],
             ['maya', 'Four latches, Arjun. Plan each lane before you bend.']],
    after: [['nova', 'Pressure stable. Only the reactor core is left.'],
            ['maya', 'If the core warms up, every seed is lost. This is the one.']] },
  { before: [['arjun', 'Five lanes... and frost everywhere.'],
             ['nova', 'Every lane has an answer. Lock the easy ones first and take your refunds.'],
             ['maya', 'The world is counting on those seeds. Bring the core home.']],
    after: [['nova', 'All five circuits closed. Core temperature holding.'],
            ['maya', 'The vault is saved. Next spring, people will plant because of you.'],
            ['arjun', 'Then it was worth every frozen finger.']] }
];
const FAIL = {
  moves: 'The valves are out of moves. Count the gap first, then pick the strip that fits it.',
  time: 'The emergency clock ran out. Try again, you know the targets now.',
  frost: 'CRACK! The strip bent into red frost. Wait for green next time.'
};

// ---------- State ----------
const $ = id => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const state = { mode: 'title', level: 0, moves: 0, refunds: 0, time: 0, clock: 0, lanes: [], zones: [],
  sel: null, hints: 0, hint: null, particles: [], unlocked: 0, muted: false };
try { state.unlocked = Math.min(4, +localStorage.getItem('fv_unlocked') || 0); } catch (e) {}

const snow = Array.from({ length: 90 }, () => ({ x: Math.random() * 1280, y: Math.random() * 620,
  r: Math.random() * 2 + .5, v: Math.random() * 18 + 8 }));

// ---------- Animation effects ----------
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fx = { rings: [], floats: [], motes: [], steam: [], cracks: [], confetti: [], flash: 0, flashColor: '255,255,255', banner: 0, intro: 1 };
const ring = (x, y, color, max = 70) => fx.rings.push({ x, y, color, max, t: 0 });
const float = (x, y, label, color) => {   // replace an older label in the same spot so they never stack
  fx.floats = fx.floats.filter(f => Math.abs(f.x - x) > 40 || Math.abs(f.y - y) > 40);
  fx.floats.push({ x, y, label, color, t: 0 });
};
function resetFx() {
  Object.assign(fx, { rings: [], floats: [], motes: [], steam: [], cracks: [], confetti: [], flash: 0, banner: 2.6, intro: 0 });
}
function crackAt(x, y) {
  for (let k = 0; k < 11; k++) {
    let a = k * .57 + Math.random() * .3, px = x, py = y; const pts = [[x, y]];
    for (let n = 0; n < 5; n++) { a += (Math.random() - .5); px += Math.cos(a) * 42; py += Math.sin(a) * 42; pts.push([px, py]); }
    fx.cracks.push(pts);
  }
  fx.flash = 1; fx.flashColor = '190,235,255';
}
function party(n) {
  if (calm) return;
  for (let k = 0; k < n; k++) fx.confetti.push({ x: Math.random() * 1280, y: -20 - Math.random() * 400,
    v: 90 + Math.random() * 130, a: Math.random() * 7, spin: 3 + Math.random() * 6,
    color: ['#4de1ff', '#8dffb0', '#ffd75a', '#ff9a5a', '#c79bff'][k % 5] });
}
function updateFx(dt) {
  if (state.mode === 'paused') return;
  fx.flash = Math.max(0, fx.flash - dt * 1.8); fx.banner = Math.max(0, fx.banner - dt); fx.intro = Math.min(1, fx.intro + dt * 1.3);
  fx.rings = fx.rings.filter(r => (r.t += dt * 1.8) < 1);
  fx.floats = fx.floats.filter(f => (f.t += dt) < 1.1);
  // embers rise from hot tips, snow falls from cold tips
  if (!calm) state.lanes.forEach((l, i) => l.strips.forEach((st, j) => {
    if (st.bend && Math.random() < dt * Math.abs(st.bend) * 3)
      fx.motes.push({ x: stripX(i, j) + st.shown * PX + (Math.random() - .5) * 18, y: TOP, hot: st.bend > 0, t: 0 });
  }));
  fx.motes = fx.motes.filter(m => { m.t += dt; m.y += (m.hot ? -55 : 45) * dt; m.x += Math.sin(m.t * 8) * .5; return m.t < 1.2; });
  if (!calm && Math.random() < dt * 5) fx.steam.push({ x: 89 + 220 * Math.floor(Math.random() * 6), y: 576, t: 0 });
  fx.steam = fx.steam.filter(v => { v.t += dt; v.y -= 32 * dt; return v.t < 2.4; });
  fx.confetti = fx.confetti.filter(c => { c.y += c.v * dt; c.a += c.spin * dt; c.x += Math.sin(c.a) * .8; return c.y < 640; });
}
function drawAmbience() {
  const t = state.clock;
  ['77,225,255', '141,255,176', '199,155,255'].forEach((rgb, k) => {       // aurora ribbons
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (let x = 0; x <= 1280; x += 40) ctx.lineTo(x, 90 + k * 55 + Math.sin(x / 190 + t * (.5 + k * .2) + k * 2) * 38);
    ctx.lineTo(1280, 0); ctx.fillStyle = `rgba(${rgb},.055)`; ctx.fill();
  });
  [[110, 140, 52, 1], [180, 192, 34, -1.5], [1170, 150, 60, -.8]].forEach(([x, y, r, v]) => {   // gears
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * v * .6); ctx.strokeStyle = '#4a9fd030'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(0, 0, r * .7, 0, 7); ctx.stroke();
    for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.strokeRect(r * .7, -4, r * .3, 8); }
    ctx.restore();
  });
  ctx.fillStyle = '#4de1ffaa';                                              // coolant in the pipes
  for (let k = 0; k < 14; k++) {
    ctx.fillRect((k * 97 + t * 90) % 1300 - 20, 17, 22, 3);
    ctx.fillRect(1290 - (k * 97 + t * 60) % 1300, 579, 22, 3);
  }
  fx.steam.forEach(v => { ctx.fillStyle = `rgba(200,235,255,${.13 * (1 - v.t / 2.4)})`;
    ctx.beginPath(); ctx.arc(v.x + Math.sin(v.t * 3) * 8, v.y, 7 + v.t * 14, 0, 7); ctx.fill(); });
}
function drawTitleScene() {
  [120, 215, 1065, 1160].forEach((x, k) => {
    const dx = Math.sin(state.clock * 1.4 + k * 1.3) * 38;
    [[-5, '#c9773f'], [5, '#b9c9d8']].forEach(([off, col]) => {
      ctx.beginPath(); ctx.moveTo(x + off, 590); ctx.quadraticCurveTo(x + off, 420, x + off + dx, 250);
      ctx.strokeStyle = col; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.stroke(); });
    ctx.save(); ctx.shadowColor = dx > 0 ? '#ff9a5a' : '#4de1ff'; ctx.shadowBlur = 25; ctx.fillStyle = ctx.shadowColor;
    ctx.beginPath(); ctx.arc(x + dx, 250, 13, 0, 7); ctx.fill(); ctx.restore();
  });
}
function drawFx() {
  fx.motes.forEach(m => { ctx.globalAlpha = 1 - m.t / 1.2; ctx.fillStyle = m.hot ? '#ffb35a' : '#bff3ff';
    ctx.beginPath(); ctx.arc(m.x, m.y, 3, 0, 7); ctx.fill(); });
  fx.rings.forEach(r => { ctx.globalAlpha = 1 - r.t; ctx.strokeStyle = r.color; ctx.lineWidth = 6 * (1 - r.t) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, 8 + r.max * r.t, 0, 7); ctx.stroke(); });
  fx.floats.forEach(f => { ctx.globalAlpha = Math.min(1, 2.2 - f.t * 2); text(f.label, f.x, f.y - f.t * 50, 26, f.color, 800); });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e6fbffcc'; ctx.lineWidth = 2;
  fx.cracks.forEach(pts => { ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.stroke(); });
  fx.confetti.forEach(c => { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = c.color;
    ctx.fillRect(-5, -3, 10, 6); ctx.restore(); });
  if (fx.flash > 0 && !calm) { ctx.fillStyle = `rgba(${fx.flashColor},${fx.flash * .45})`; ctx.fillRect(0, 0, 1280, 620); }
  if (fx.banner > 0 && state.mode === 'play') {                             // level name sweep
    const e = Math.min(1, (2.6 - fx.banner) * 3, fx.banner * 2);
    ctx.globalAlpha = e * .93; box(-10, 385, 1300, 100, 0, '#06142a', '#4de1ff');
    const x = 640 + (1 - e) * (fx.banner > 1.3 ? -500 : 500);
    text(`LEVEL ${state.level + 1}  ·  ${rootCfg().tag.toUpperCase()}`, x, 413, 18, '#ffd75a', 700);
    text(rootCfg().name, x, 453, 38, '#ffffff', 800); ctx.globalAlpha = 1;
  }
}
function drawWheel(l, i, x) {
  const y = 470, col = l.done ? '#5dff9a' : '#6fa8cc';
  ctx.save(); ctx.translate(x, y); ctx.rotate(l.spin); ctx.strokeStyle = col; ctx.lineWidth = 5;
  if (l.done) { ctx.shadowColor = col; ctx.shadowBlur = 18; }
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.stroke();
  for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(24, 0); ctx.stroke(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.restore();
  text(l.done ? 'UNSEALED' : 'VALVE', x, y + 42, 11, col, 800);
}

// ---------- Sound (Web Audio, no files needed) ----------
let ac = null, master = null, musicTimer = null;
function initAudio() {
  if (ac) { ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ac = new A(); master = ac.createGain(); master.gain.value = state.muted ? 0 : 1; master.connect(ac.destination);
  const notes = [110, 130.8, 98, 146.8]; let i = 0;
  const pad = () => { tone(notes[i % 4], 3.8, 'sine', .05); tone(notes[i++ % 4] * 1.5, 3.8, 'sine', .025); };
  pad(); musicTimer = setInterval(() => { if (state.mode !== 'paused') pad(); }, 3600);
}
function tone(f, d, type = 'sine', vol = .15, delay = 0, slide = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .03);
  g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05);
}
const sfx = {
  bend: dir => tone(dir > 0 ? 260 : 340, .18, 'triangle', .18, 0, dir > 0 ? 420 : 200),
  latch: () => [523, 659, 784].forEach((f, i) => tone(f, .35, 'sine', .18, i * .09)),
  warn: () => { tone(880, .1, 'square', .05); tone(880, .1, 'square', .05, .16); },
  crack: () => [900, 600, 300, 120].forEach((f, i) => tone(f, .14, 'sawtooth', .14, i * .05)),
  fail: () => tone(300, .9, 'sawtooth', .12, 0, 70),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .5, 'triangle', .18, i * .14)),
  no: () => tone(140, .15, 'square', .08)
};

// ---------- Helpers ----------
const heatOf = l => l.base + l.strips.reduce((s, st) => s + st.step * st.bend, 0);
const laneW = () => Math.min(300, 1240 / state.lanes.length);
const laneX = i => 640 + (i - (state.lanes.length - 1) / 2) * laneW();
const stripX = (i, j) => laneX(i) + (j ? 55 : -55);
const BOTTOM = 545, TOP = 285, PX = 11;
const rootCfg = () => LEVELS[state.level];

function pressure() {
  return state.lanes.reduce((s, l) => s + (l.done ? 0 : l.strips.reduce((a, st) => a + Math.abs(st.bend), 0)), 0);
}
const critical = () => rootCfg().pressure && pressure() >= rootCfg().pressure;

// Cheapest way to reach the target from the current bends (used for hints).
function solveLane(l) {
  let best = null;
  const [a, b] = l.strips;
  for (let x = -MAX_BEND; x <= MAX_BEND; x++) for (let y = -MAX_BEND; y <= MAX_BEND; y++) {
    if (l.base + a.step * x + b.step * y !== l.target) continue;
    const cost = Math.abs(x - a.bend) * a.cost + Math.abs(y - b.bend) * b.cost;
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return best;
}

function toast(msg, color = '#4de1ff') {
  const t = $('toast'); t.textContent = msg; t.style.color = color;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
}
function burst(x, y, color, n = 30) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = 40 + Math.random() * 200;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color });
  }
}

// ---------- Screens ----------
function overlay(html) {
  const o = $('overlay'); o.innerHTML = html ? `<div class="card">${html}</div>` : '';
  o.classList.toggle('hidden', !html);
}
function showUI(on) { $('hud').classList.toggle('hidden', !on); $('controls').classList.toggle('hidden', !on); }

function title() {
  state.mode = 'title'; endDialogue(false); showUI(false);
  const btns = LEVELS.map((l, i) =>
    `<button data-level="${i}" ${i > state.unlocked ? 'disabled' : ''}>${i > state.unlocked ? '🔒' : '❄'} ${i + 1}. ${l.tag}</button>`).join('');
  overlay(`<h1>FROST VALVE</h1><p>Cryo Bimetallic · G1160<br>A story of one engineer, five vaults and a million frozen seeds.</p>
    <ul class="how"><li><b>Click</b> a metal strip to select it.</li>
    <li><b>D</b> bends right (more heat). <b>A</b> bends left (less heat).</li>
    <li>Make the lane heat <b>exactly</b> equal to its target.</li></ul>
    <div class="row"><button data-act="start">▶ Start Game</button></div>
    <div class="row levels">${btns}</div>`);
}

let dlg = null, typer = null;
function say(lines, then) {
  state.mode = 'dialogue'; overlay('');
  dlg = { lines, i: 0, then }; $('dialogue').classList.remove('hidden'); typeLine();
}
function typeLine() {
  const [who, text] = dlg.lines[dlg.i], [name, face, color] = CAST[who];
  $('speaker').textContent = name; $('speaker').style.color = color;
  $('face').textContent = face; $('face').style.borderColor = color;
  clearInterval(typer); let n = 0; $('line').textContent = '';
  dlg.typing = true;
  $('face').classList.add('talking');
  typer = setInterval(() => {
    $('line').textContent = text.slice(0, ++n);
    if (n >= text.length) { clearInterval(typer); dlg.typing = false; $('face').classList.remove('talking'); }
  }, 18);
}
function nextLine() {
  if (!dlg) return;
  if (dlg.typing) { clearInterval(typer); $('line').textContent = dlg.lines[dlg.i][1]; dlg.typing = false; $('face').classList.remove('talking'); return; }
  if (++dlg.i < dlg.lines.length) typeLine(); else endDialogue(true);
}
function endDialogue(run) {
  clearInterval(typer); $('dialogue').classList.add('hidden');
  const then = dlg && dlg.then; dlg = null;
  if (run && then) then();
}

function loadLevel(i) {
  const c = LEVELS[i];
  Object.assign(state, { level: i, moves: c.moves, refunds: 0, time: c.time, clock: 0, sel: null,
    hints: 0, hint: null, particles: [] });
  resetFx();
  state.lanes = c.lanes.map(l => ({ base: l.base, target: l.target, done: false, flash: 0, spin: 0, turn: 0, view: l.base,
    strips: l.strips.map(([step, stiff]) => ({ step, stiff: !!stiff, cost: stiff ? 2 : 1, bend: 0, shown: 0, pulse: 0 })) }));
  state.zones = c.zones.map(([lane, strip, side, offset]) => ({ lane, strip, side, t: offset, phase: 'safe', left: 0 }));
}
function startLevel(i, story = true) {
  loadLevel(i); endDialogue(false); showUI(true); updateHUD();
  const go = () => { state.mode = 'play'; overlay(''); fx.banner = 2.6; updateHUD(); };
  if (story) say(STORY[i].before, go); else go();
}

function lose(reason) {
  if (state.mode !== 'play') return;
  state.mode = 'lost'; sfx.fail();
  setTimeout(() => {
    if (state.mode !== 'lost') return;
    overlay(`<h2>❄ GAME OVER</h2><p>${FAIL[reason]}</p><div class="row">
      <button data-act="retry">↻ Retry level</button><button data-act="menu">☰ Main menu</button></div>`);
  }, 900);
}
function win() {
  state.mode = 'won'; sfx.win();
  const c = rootCfg(), i = state.level, last = i === LEVELS.length - 1;
  state.unlocked = Math.max(state.unlocked, Math.min(4, i + 1));
  try { localStorage.setItem('fv_unlocked', state.unlocked); } catch (e) {}
  for (let k = 0; k < state.lanes.length; k++) burst(laneX(k), 120, '#8dffb0', 45);
  party(last ? 420 : 170);
  const stars = 1 + (state.hints === 0) + (state.moves >= 4);
  setTimeout(() => {
    if (state.mode !== 'won') return;
    say(STORY[i].after, () => {
      state.mode = 'won';
      overlay(`<h2>${last ? '🏆 VAULT SAVED!' : '✅ LEVEL ' + (i + 1) + ' COMPLETE'}</h2>
        <div class="stars">${[0, 1, 2].map(k => `<span style="animation-delay:${.2 + k * .3}s">${k < stars ? '★' : '☆'}</span>`).join('')}</div>
        <p>${c.name}<br>Moves left: ${state.moves} · Refunded: ${state.refunds} · Hints used: ${state.hints}<br>
        <small>Stars: finish, use no hints, keep 4+ moves.</small></p><div class="row">
        ${last ? '' : `<button data-act="next">Continue to Level ${i + 2} ▶</button>`}
        <button data-act="retry">↻ Replay</button><button data-act="menu">☰ Main menu</button></div>`);
    });
  }, 1200);
}

// ---------- Actions ----------
function select(i, j) {
  if (state.mode !== 'play') return;
  if (state.lanes[i].done) return toast('This latch is already locked', '#8dffb0');
  state.sel = { i, j }; fx.banner = 0; ring(stripX(i, j) + state.lanes[i].strips[j].shown * PX, TOP, '#4de1ff', 45); tone(600, .07); updateHUD();
}

function bend(dir) {
  if (state.mode !== 'play') return;
  if (!state.sel) { sfx.no(); return toast('Click a strip first', '#ffe9a3'); }
  const { i, j } = state.sel, lane = state.lanes[i], s = lane.strips[j];
  if (lane.done) { sfx.no(); return; }
  const next = s.bend + dir;
  if (Math.abs(next) > MAX_BEND) { sfx.no(); return toast('Strip is fully bent that way', '#ffe9a3'); }
  if (s.cost > state.moves) { sfx.no(); return toast('Not enough moves for this stiff strip', '#ff8080'); }

  // Frost collision: only moving deeper into a red shard fractures the strip.
  const hit = state.zones.find(z => z.lane === i && z.strip === j && z.phase === 'danger' &&
    next * z.side >= 2 && dir === z.side);
  s.bend = next; s.pulse = 1; state.moves -= s.cost; state.hint = null; sfx.bend(dir);
  fx.banner = 0; lane.turn += dir * 1.2; lane.flash = Math.max(lane.flash, .35);
  ring(stripX(i, j) + next * PX, TOP, dir > 0 ? '#ff9a5a' : '#4de1ff');
  float(stripX(i, j) + next * PX, TOP - 30, `${dir > 0 ? '+' : '−'}${s.step}°`, dir > 0 ? '#ffb35a' : '#8fe9ff');
  if (hit) {
    sfx.crack(); crackAt(stripX(i, j) + next * PX, TOP + 20); burst(stripX(i, j) + next * PX, TOP + 20, '#cfefff', 90);
    $('stage').classList.remove('shake'); void $('stage').offsetWidth; $('stage').classList.add('shake');
    updateHUD(); return lose('frost');
  }
  if (heatOf(lane) === lane.target) {
    lane.done = true; lane.flash = 1; state.moves++; state.refunds++; state.sel = null;
    sfx.latch(); burst(laneX(i), 130, '#8dffb0'); toast('LATCH TRIPPED!  +1 move refunded', '#8dffb0');
    lane.turn += 12; fx.flash = .5; fx.flashColor = '93,255,154';
    ring(laneX(i), 122, '#5dff9a', 190); ring(laneX(i), 470, '#5dff9a', 110); float(laneX(i), 420, '+1 MOVE', '#ffd75a');
  } else if (state.moves === 2) { toast('⚠ Only 2 moves left!', '#ff8080'); sfx.warn(); }
  updateHUD();

  if (state.lanes.every(l => l.done)) return win();
  const canMove = state.lanes.some(l => !l.done && l.strips.some(st => st.cost <= state.moves));
  if (!canMove) lose('moves');
}

function hint() {
  if (state.mode !== 'play') return;
  const open = state.lanes.map((l, i) => ({ l, i, sol: solveLane(l) })).filter(o => !o.l.done)
    .sort((a, b) => a.sol.cost - b.sol.cost);
  if (!open.length) return;
  const { l, i, sol } = open[0];
  const j = sol.x !== l.strips[0].bend ? 0 : 1;
  const dir = Math.sign((j ? sol.y : sol.x) - l.strips[j].bend);
  state.sel = { i, j }; state.hint = { i, j, dir }; state.hints++; updateHUD();
  const red = state.zones.some(z => z.lane === i && z.strip === j && z.phase === 'danger' &&
    z.side === dir && (l.strips[j].bend + dir) * z.side >= 2);
  toast(red ? 'Hint: WAIT for the red frost to turn green' : `Hint: ${dir > 0 ? 'HEAT ▶ (D)' : '◀ COOL (A)'} the glowing strip`, '#ffe9a3');
}

function togglePause() {
  if (state.mode === 'play') {
    state.mode = 'paused';
    overlay(`<h2>⏸ Paused</h2><div class="row"><button data-act="resume">▶ Resume</button>
      <button data-act="retry">↻ Restart level</button><button data-act="menu">☰ Main menu</button></div>`);
  } else if (state.mode === 'paused') { state.mode = 'play'; overlay(''); }
}

function guideText() {
  if (state.hint) return `💡 Press ${state.hint.dir > 0 ? 'D (Heat)' : 'A (Cool)'} on the glowing strip.`;
  if (state.level === 0 && !state.lanes[0].done) {
    const h = heatOf(state.lanes[0]);
    if (!state.sel) return 'Step 1: Click the glowing strip to select it.';
    if (h === 35) return 'Step 2: Press D to heat it. This strip changes heat by ' + state.lanes[0].strips[state.sel.j].step + '°.';
    return `Step 3: Heat is ${h}°, target is 60°. It must match exactly (gap ${60 - h > 0 ? '+' : ''}${60 - h}°). Try both strips.`;
  }
  const need = state.lanes.filter(l => !l.done).reduce((a, l) => a + solveLane(l).cost - 1, 0);
  if (need >= state.moves) return '⚠ Not enough moves left to open every latch. Press R to restart.';
  if (state.moves <= 2) return '⚠ Very few moves left. Check the gap before you bend!';
  if (!state.sel) return 'Click a strip. Each lane must show exactly its target heat.';
  const s = state.lanes[state.sel.i].strips[state.sel.j], h = heatOf(state.lanes[state.sel.i]);
  return `Selected lane ${state.sel.i + 1}: A → ${h - s.step}°   |   D → ${h + s.step}°   (costs ${s.cost} move${s.cost > 1 ? 's' : ''})`;
}

function bump(el, value) {
  if (el.textContent === String(value)) return;
  el.textContent = value;
  if (el.animate && !calm) el.animate([{ transform: 'scale(1.6)', color: '#ffd75a' }, { transform: 'scale(1)' }], 400);
}
function updateHUD() {
  if (!state.lanes.length) return;
  const c = rootCfg();
  $('hLevel').textContent = `${state.level + 1}. ${c.name}`;
  $('dots').textContent = LEVELS.map((_, i) => i <= state.level ? '●' : '○').join('');
  bump($('hMoves'), state.moves); $('hMoves').className = state.moves <= 2 ? 'low' : '';
  bump($('hRefund'), '+' + state.refunds);
  $('hLatch').textContent = `${state.lanes.filter(l => l.done).length}/${state.lanes.length}`;
  $('hTime').textContent = c.time ? Math.ceil(state.time) + 's' : '∞';
  $('hTime').className = c.time && state.time <= 20 ? 'low' : '';
  $('guide').textContent = guideText();
}

// ---------- Update ----------
function update(dt) {
  state.clock += dt;
  snow.forEach(p => { p.y += p.v * dt; p.x += Math.sin(p.y / 40) * .2; if (p.y > 620) { p.y = -5; p.x = Math.random() * 1280; } });
  state.particles = state.particles.filter(p => (p.life -= dt) > 0);
  state.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; });
  updateFx(dt);
  state.lanes.forEach(l => { l.spin += (l.turn - l.spin) * Math.min(1, dt * 4); l.view += (heatOf(l) - l.view) * Math.min(1, dt * 10);
    l.flash = Math.max(0, l.flash - dt);
    l.strips.forEach(s => { s.shown += (s.bend - s.shown) * Math.min(1, dt * 12); s.pulse = Math.max(0, s.pulse - dt * 2); }); });
  if (state.mode !== 'play') return;

  const c = rootCfg();
  state.zones.forEach(z => {
    // High pressure shortens only the SAFE time; the warning is never shorter.
    const safe = c.safe * (critical() ? .7 : 1), total = safe + WARN + c.danger;
    z.t = (z.t + dt) % total;
    const phase = z.t < safe ? 'safe' : z.t < safe + WARN ? 'warn' : 'danger';
    z.left = (phase === 'safe' ? safe : phase === 'warn' ? safe + WARN : total) - z.t;
    if (phase !== z.phase && phase === 'warn' && state.sel && z.lane === state.sel.i) sfx.warn();
    z.phase = phase;
  });
  if (c.time) {
    const before = Math.ceil(state.time);
    state.time = Math.max(0, state.time - dt);
    const now = Math.ceil(state.time);
    if (now !== before) {
      if (now === 20) { toast('⚠ 20 seconds left!', '#ff8080'); }
      if (now <= 10 && now > 0) sfx.warn();
      updateHUD();
    }
    if (state.time <= 0) lose('time');
  }
}

// ---------- Drawing ----------
function box(x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function text(t, x, y, size, color = '#e6f6ff', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI",system-ui,sans-serif`; ctx.textAlign = 'center';
  ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(t, x, y);
}

function drawVault() {
  const t = state.clock;
  const g = ctx.createLinearGradient(0, 0, 0, 620);
  g.addColorStop(0, ['#0b2140', '#0b2a40', '#10204a', '#1b1c46', '#231a42'][state.level]); g.addColorStop(1, '#050d1a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 620);
  // wall plates
  for (let x = 0; x < 1280; x += 160) for (let y = 0; y < 560; y += 140) {
    box(x + 3, y + 3, 154, 134, 6, null, '#ffffff0d');
    ctx.fillStyle = '#ffffff18';
    [[12, 12], [148, 12], [12, 128], [148, 128]].forEach(([a, b]) => ctx.fillRect(x + a, y + b, 3, 3));
  }
  // pipes
  [[18, '#2a4f6e'], [580, '#1d3b55']].forEach(([y, col]) => {
    ctx.fillStyle = col; ctx.fillRect(0, y - 9, 1280, 18);
    ctx.fillStyle = '#ffffff22'; ctx.fillRect(0, y - 6, 1280, 3);
    for (let x = 80; x < 1280; x += 220) box(x, y - 14, 18, 28, 3, '#4a7696');
  });
  drawAmbience();
  // cooling fans
  [[60, 470], [1220, 470]].forEach(([x, y]) => {
    if (state.lanes.length > 4) return;
    box(x - 48, y - 48, 96, 96, 14, '#12283f', '#3a6e94');
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2); ctx.fillStyle = '#4de1ff66';
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.ellipse(18, 0, 18, 8, .4, 0, 7); ctx.fill(); }
    ctx.restore();
  });
  // floor grating and frost glow
  ctx.fillStyle = '#16293d'; ctx.fillRect(0, 590, 1280, 30);
  for (let x = 0; x < 1280; x += 26) { ctx.fillStyle = '#ffffff14'; ctx.fillRect(x, 592, 12, 28); }
  const glow = ctx.createRadialGradient(640, 620, 30, 640, 620, 700);
  glow.addColorStop(0, '#4de1ff22'); glow.addColorStop(1, '#4de1ff00');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 1280, 620);
  if (critical() || (state.level === 4 && state.mode === 'play')) {
    ctx.fillStyle = `rgba(255,60,90,${(critical() ? .12 : .03) * (1 + Math.sin(t * 5))})`; ctx.fillRect(0, 0, 1280, 620);
  }
}

function drawLane(l, i) {
  const x = laneX(i), w = laneW() - 12, h = heatOf(l), exact = l.done;
  box(x - w / 2, 34, w, 540, 16, '#06142699', exact ? '#5dff9a' : state.sel?.i === i ? '#4de1ff' : '#2b5c85', state.sel?.i === i ? 3 : 1.5);
  // latch panel: red until the heat matches exactly
  box(x - 100, 48, 200, 148, 12, exact ? '#0f3d2a' : '#2a1726', exact ? '#5dff9a' : '#ff6b7d', 2 + l.flash * 6);
  text(`LATCH ${i + 1}  ·  TARGET ${l.target}°`, x, 68, 14, '#ffe9a3');
  text(Math.round(l.view) + '°', x, 111, 52 + l.flash * 14, exact ? '#5dff9a' : '#ffffff', 800);
  const gap = l.target - h;
  text(exact ? '🔓 OPEN' : gap > 0 ? `▲ need +${gap}°` : `▼ need ${gap}°`, x, 150, 17, exact ? '#5dff9a' : '#ff9aa8', 700);
  // heat gauge (0-130) with target tick
  box(x - 85, 172, 170, 10, 5, '#00000080');
  const pos = v => x - 85 + Math.max(0, Math.min(1, v / 130)) * 170;
  box(x - 85, 172, Math.max(6, pos(l.view) - x + 85), 10, 5, exact ? '#5dff9a' : '#ff9a5a');
  ctx.fillStyle = '#ffe9a3'; ctx.fillRect(pos(l.target) - 2, 168, 4, 18);
  // circuit path from strips to latch
  l.strips.forEach((s, j) => {
    ctx.beginPath(); ctx.moveTo(stripX(i, j) + s.shown * PX, TOP);
    ctx.lineTo(stripX(i, j) + s.shown * PX, 232); ctx.lineTo(x, 232); ctx.lineTo(x, 196);
    ctx.strokeStyle = exact ? '#5dff9a' : '#27587d'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -state.clock * (exact ? 50 : 12); ctx.stroke(); ctx.setLineDash([]);
  });
  if (rootCfg().pressure) {
    const p = l.strips.reduce((a, s) => a + Math.abs(s.bend), 0) / 8;
    const jit = state.level === 4 && !exact ? Math.sin(state.clock * 6 + i) * .02 : 0;
    const v = exact ? 0 : Math.max(0, Math.min(1, p + jit));
    text(exact ? 'PRESSURE STABLE' : 'PRESSURE', x, 212, 11, exact ? '#5dff9a' : '#a8c8dd');
    box(x - 60, 220, 120, 7, 3, '#00000090');
    if (v > 0) box(x - 60, 220, 120 * v, 7, 3, v > .7 ? '#ff5577' : '#c79bff');
  }
  if (exact) for (let k = 0; k < 3; k++) {          // energy orbs climbing into the latch
    const p = (state.clock * .8 + k / 3) % 1;
    ctx.fillStyle = '#d8ffe8'; ctx.beginPath(); ctx.arc(x, 232 - p * 36, 4, 0, 7); ctx.fill();
  }
  drawWheel(l, i, x);
  l.strips.forEach((s, j) => drawStrip(l, i, s, j));
}

function drawStrip(l, i, s, j) {
  const x = stripX(i, j), dx = s.shown * PX, selected = state.sel && state.sel.i === i && state.sel.j === j;
  const tutor = state.level === 0 && !state.sel && j === 0 && !l.done && state.mode === 'play';
  const glow = selected || tutor;
  const curve = (off, color, width) => {
    ctx.beginPath(); ctx.moveTo(x + off, BOTTOM); ctx.quadraticCurveTo(x + off, (TOP + BOTTOM) / 2, x + off + dx, TOP);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
  };
  if (glow) {
    ctx.save(); ctx.shadowColor = state.hint && selected ? '#ffd75a' : '#4de1ff';
    ctx.shadowBlur = 22 + Math.sin(state.clock * 6) * 8; curve(0, ctx.shadowColor, 30); ctx.restore();
  }
  curve(-5, l.done ? '#7fd9a6' : '#c9773f', 11);   // copper layer
  curve(5, l.done ? '#b7f5cf' : '#b9c9d8', 11);    // steel layer
  ctx.setLineDash([26, 300]); ctx.lineDashOffset = -(state.clock * 130 + j * 120 + i * 60) % 326;
  curve(5, '#ffffffaa', 3); ctx.setLineDash([]);    // travelling shine
  if (s.pulse) curve(0, `rgba(255,255,255,${s.pulse})`, 4);
  box(x - 24, BOTTOM - 6, 48, 22, 6, '#35566f', '#7fb4d6');
  ctx.beginPath(); ctx.arc(x + dx, TOP, 11, 0, 7); ctx.fillStyle = s.bend > 0 ? '#ff9a5a' : s.bend < 0 ? '#4de1ff' : '#dbe9f4'; ctx.fill();
  text(`±${s.step}°`, x, BOTTOM + 4, 14, '#fff', 700);
  if (s.stiff) { box(x - 22, BOTTOM - 36, 44, 20, 5, '#5a2a6e', '#c79bff'); text('STIFF ×2', x, BOTTOM - 26, 9); }
}

function drawZone(z) {
  if (state.lanes[z.lane].done) return;
  const x = stripX(z.lane, z.strip) + z.side * 40, y = TOP + 30;
  const color = { safe: '#5dff9a', warn: '#ffd75a', danger: '#ff4d6a' }[z.phase];
  const size = z.phase === 'danger' ? 17 : z.phase === 'warn' ? 13 + Math.sin(state.clock * 16) * 4 : 11;
  ctx.save(); ctx.translate(x, y); ctx.shadowColor = color; ctx.shadowBlur = z.phase === 'safe' ? 5 : 18;
  ctx.fillStyle = color + (z.phase === 'safe' ? '66' : 'cc'); ctx.beginPath();
  for (let k = 0; k < 12; k++) { const r = k % 2 ? size * .45 : size, a = k * Math.PI / 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.fill(); ctx.restore();
  text(z.phase === 'danger' ? 'STOP' : z.phase === 'warn' ? 'SOON' : 'OK', x, y + 26, 11, color, 800);
  text(Math.ceil(z.left) + 's', x, y + 39, 11, color);
}

function draw() {
  drawVault();
  if (state.mode === 'title') drawTitleScene();
  else {
    state.lanes.forEach((l, i) => {                  // lanes drop in one by one
      const p = Math.max(0, Math.min(1, fx.intro * 1.8 - i * .15)), ease = 1 - (1 - p) ** 3;
      ctx.save(); ctx.globalAlpha = ease; ctx.translate(0, (1 - ease) * -90); drawLane(l, i); ctx.restore();
    });
    state.zones.forEach(drawZone);
  }
  snow.forEach(p => { ctx.fillStyle = '#d8f4ff99'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
  state.particles.forEach(p => { ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 5, 5); });
  ctx.globalAlpha = 1;
  drawFx();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  update(dt); draw(); requestAnimationFrame(loop);
}

// ---------- Input ----------
cv.addEventListener('pointerdown', e => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) * 1280 / r.width, y = (e.clientY - r.top) * 620 / r.height;
  state.lanes.forEach((l, i) => l.strips.forEach((s, j) => {
    const t = Math.max(0, Math.min(1, (BOTTOM - y) / (BOTTOM - TOP)));
    if (y > TOP - 25 && y < BOTTOM + 25 && Math.abs(x - (stripX(i, j) + s.shown * PX * t * t)) < 40) select(i, j);
  }));
});
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (dlg) {
    if (k === 'enter' || k === ' ') { e.preventDefault(); nextLine(); }
    if (k === 'escape') endDialogue(true);
    return;
  }
  if (e.repeat) return;
  if (k === 'a' || k === 'arrowleft') bend(-1);
  else if (k === 'd' || k === 'arrowright') bend(1);
  else if (k === 'h') hint();
  else if (k === 'p' || k === 'escape') togglePause();
  else if (k === 'r' && state.mode !== 'title') startLevel(state.level, false);
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  initAudio(); b.blur();
  const { act, level } = b.dataset;
  if (level !== undefined) return startLevel(+level);
  if (act === 'start') startLevel(0);
  if (act === 'retry') startLevel(state.level, false);
  if (act === 'next') startLevel(state.level + 1);
  if (act === 'menu') title();
  if (act === 'resume') togglePause();
});
$('bNext').onclick = nextLine;
$('bSkip').onclick = () => endDialogue(true);
$('bLeft').onclick = () => bend(-1);
$('bRight').onclick = () => bend(1);
$('bHint').onclick = hint;
$('bPause').onclick = togglePause;
$('bRestart').onclick = () => startLevel(state.level, false);
$('bMenu').onclick = title;
$('bMute').onclick = () => {
  state.muted = !state.muted; $('bMute').textContent = state.muted ? '🔇' : '🔊';
  if (master) master.gain.value = state.muted ? 0 : 1;
};
document.addEventListener('visibilitychange', () => { if (document.hidden && state.mode === 'play') togglePause(); });

title();
requestAnimationFrame(loop);
