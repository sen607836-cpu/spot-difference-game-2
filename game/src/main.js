// Echo Gallery — game logic and presentation.
//
// One canvas, three screens (gallery wall, playing, overlays). The two
// paintings are painted by art.js; this file owns state: which painting,
// what has been found, the countdown, score, hints, combos, persistence,
// input, and every piece of chrome around the frames (HUD, markers,
// crosshair, buttons, toasts, particles).
//
// URL modes used by the test driver and screenshot rig:
//   ?selftest=1          run the built-in checks, report into #test-output
//   ?shot=title|play|library|balloons
//                        stage a deterministic scene for screenshots

import { SCENES, PANEL_W, PANEL_H, TOTAL_DIFFS } from './art.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280;
const H = 800;
const PANEL_Y = 132;
const LEFT_X = 36;
const RIGHT_X = 656;
const STORE_KEY = 'echo-gallery-v1';

const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const selftestMode = params.has('selftest');

// ---- persistent progress ---------------------------------------------------

function freshProgress() {
  return { unlocked: 1, best: {}, stars: {}, muted: false };
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return freshProgress();
    const parsed = JSON.parse(raw);
    return { ...freshProgress(), ...parsed };
  } catch {
    return freshProgress();
  }
}

function saveProgress() {
  if (shotMode || selftestMode) return; // staged scenes never touch real progress
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(progress));
  } catch {
    // Private-mode storage failures just mean progress lasts the session.
  }
}

const progress = loadProgress();
setMuted(progress.muted);

// ---- run state --------------------------------------------------------------

const state = {
  screen: 'title', // title | playing | cleared | failed
  sceneIndex: 0,
  found: new Set(),
  score: 0,
  timeLeft: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  wrong: 0,
  combo: 0,
  comboTimer: 0,
  paused: false,
  hintIndex: -1,
  hintUntil: 0,
  toast: '',
  toastUntil: 0,
  lastTickSecond: -1,
  clearBonus: 0,
  clearStars: 0,
  newlyUnlocked: false,
};

let clock = 0; // seconds, drives animation; frozen in shot mode
let buttons = []; // rebuilt every frame: {x,y,w,h,label,action,disabled,accent}
let frameCards = []; // title-screen painting frames
const pointer = { x: -100, y: -100, inside: false };
const rings = []; // expanding found/hint pulses {side,x,y,age,color}
const crosses = []; // wrong-click marks {side,x,y,age}
const floaters = []; // rising score text {x,y,age,text,color}
const sparks = []; // found-burst particles {x,y,vx,vy,age,color}

function scene() {
  return SCENES[state.sceneIndex];
}

function remaining() {
  return scene().diffs.length - state.found.size;
}

function toast(text, seconds = 2.6) {
  state.toast = text;
  state.toastUntil = clock + seconds;
}

function startScene(index) {
  state.sceneIndex = index;
  state.screen = 'playing';
  state.found = new Set();
  state.score = 0;
  state.timeLeft = scene().time;
  state.hintsLeft = 3;
  state.hintsUsed = 0;
  state.wrong = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.paused = false;
  state.hintIndex = -1;
  state.lastTickSecond = -1;
  state.newlyUnlocked = false;
  rings.length = 0;
  crosses.length = 0;
  floaters.length = 0;
  sparks.length = 0;
  toast(`${scene().name} — ${scene().diffs.length} details have drifted in the Echo.`, 3.2);
}

function panelOrigin(side) {
  return { x: side === 0 ? LEFT_X : RIGHT_X, y: PANEL_Y };
}

// ---- gameplay ---------------------------------------------------------------

function burst(side, lx, ly, color) {
  const o = panelOrigin(side);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 40 + Math.random() * 90;
    sparks.push({
      x: o.x + lx, y: o.y + ly,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 30,
      age: 0, color,
    });
  }
}

function floater(side, lx, ly, text, color) {
  const o = panelOrigin(side);
  floaters.push({ x: o.x + lx, y: o.y + ly - 14, age: 0, text, color });
}

// A click inside one painting, in panel-local coordinates.
// Returns 'found' | 'already' | 'wrong' | 'ignored'.
function panelClick(side, lx, ly) {
  if (state.screen !== 'playing' || state.paused) return 'ignored';
  const diffs = scene().diffs;
  let best = -1;
  let bestDist = Infinity;
  diffs.forEach((d, i) => {
    const dist = Math.hypot(lx - d.x, ly - d.y);
    if (dist <= d.r && dist < bestDist) {
      best = i;
      bestDist = dist;
    }
  });
  if (best === -1) {
    state.wrong++;
    state.combo = 0;
    state.score = Math.max(0, state.score - 40);
    state.timeLeft = Math.max(0, state.timeLeft - 4);
    crosses.push({ side, x: lx, y: ly, age: 0 });
    floater(side, lx, ly, '-40 · -4s', '#e88a7a');
    sfx.wrong();
    if (state.timeLeft <= 0) failScene();
    return 'wrong';
  }
  if (state.found.has(best)) {
    toast('Already ringed — that one is accounted for.', 1.6);
    return 'already';
  }
  state.found.add(best);
  state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
  state.comboTimer = 6;
  const gained = 150 + (state.combo - 1) * 25;
  state.score += gained;
  if (state.hintIndex === best) state.hintIndex = -1;
  for (const s of [0, 1]) {
    rings.push({ side: s, x: diffs[best].x, y: diffs[best].y, age: 0, color: '#5ee08a' });
    burst(s, diffs[best].x, diffs[best].y, '#8ff0ae');
  }
  floater(side, diffs[best].x, diffs[best].y,
    state.combo > 1 ? `+${gained} combo ×${state.combo}` : `+${gained}`, '#a8f0bc');
  toast(diffs[best].label + '.', 2.8);
  sfx.found(state.combo);
  if (remaining() === 0) clearScene();
  return 'found';
}

function useHint() {
  if (state.screen !== 'playing' || state.paused) return false;
  if (state.hintsLeft <= 0) {
    toast('No hints left — trust your eyes.', 2);
    return false;
  }
  const unfound = scene().diffs.map((d, i) => i).filter((i) => !state.found.has(i));
  if (unfound.length === 0) return false;
  state.hintsLeft--;
  state.hintsUsed++;
  state.score = Math.max(0, state.score - 75);
  state.hintIndex = unfound[Math.floor(Math.random() * unfound.length)];
  state.hintUntil = clock + 3;
  const d = scene().diffs[state.hintIndex];
  for (const s of [0, 1]) rings.push({ side: s, x: d.x, y: d.y, age: 0, color: '#f2c94c' });
  toast(`A hint, for 75 points: ${d.label.toLowerCase()}.`, 3);
  sfx.hint();
  return true;
}

function clearScene() {
  state.clearBonus = Math.round(state.timeLeft) * 5;
  state.score += state.clearBonus;
  const timeFrac = state.timeLeft / scene().time;
  state.clearStars = state.wrong <= 2 && timeFrac > 0.22 ? 3 : state.wrong <= 6 ? 2 : 1;
  state.screen = 'cleared';
  const id = scene().id;
  if (state.score > (progress.best[id] || 0)) progress.best[id] = state.score;
  if (state.clearStars > (progress.stars[id] || 0)) progress.stars[id] = state.clearStars;
  if (state.sceneIndex + 1 >= progress.unlocked && state.sceneIndex + 1 < SCENES.length) {
    progress.unlocked = state.sceneIndex + 2;
    state.newlyUnlocked = true;
  }
  saveProgress();
  sfx.cleared();
  if (state.newlyUnlocked) setTimeout(() => sfx.unlock(), 650);
}

function failScene() {
  state.screen = 'failed';
  sfx.failed();
}

function tick(dt) {
  clock += dt;
  for (const list of [rings, crosses, floaters]) {
    for (const item of list) item.age += dt;
  }
  for (const p of sparks) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
  }
  while (rings.length && rings[0].age > 0.9) rings.shift();
  while (crosses.length && crosses[0].age > 0.8) crosses.shift();
  while (floaters.length && floaters[0].age > 1.3) floaters.shift();
  while (sparks.length && sparks[0].age > 0.85) sparks.shift();

  if (state.screen !== 'playing' || state.paused || shotMode) return;
  state.timeLeft -= dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }
  const whole = Math.ceil(state.timeLeft);
  if (whole <= 10 && whole >= 1 && whole !== state.lastTickSecond) {
    state.lastTickSecond = whole;
    sfx.tick();
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    failScene();
  }
}

// ---- drawing helpers --------------------------------------------------------

function rr(x, y, w, h, r, fill) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}

function text(str, x, y, size, color, align = 'center', weight = '', italic = false) {
  g.fillStyle = color;
  g.font = `${italic ? 'italic ' : ''}${weight} ${size}px Georgia, "Palatino Linotype", serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}

function wallBackground() {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1c2f2b');
  grad.addColorStop(0.55, '#14231f');
  grad.addColorStop(1, '#0d1815');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Picture-light wash from the top.
  for (const cx of [330, 950]) {
    const wash = g.createRadialGradient(cx, -60, 40, cx, -60, 620);
    wash.addColorStop(0, 'rgba(255,226,160,0.16)');
    wash.addColorStop(1, 'rgba(255,226,160,0)');
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);
  }
  // Wainscot line.
  g.fillStyle = 'rgba(212,175,55,0.20)';
  g.fillRect(0, 692, W, 2);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 694, W, 2);
}

function goldFrame(x, y, w, h) {
  const grad = g.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#a8823a');
  grad.addColorStop(0.25, '#e3c878');
  grad.addColorStop(0.55, '#96762e');
  grad.addColorStop(0.8, '#d9bc68');
  grad.addColorStop(1, '#86682a');
  rr(x - 9, y - 9, w + 18, h + 18, 6, grad);
  rr(x - 3, y - 3, w + 6, h + 6, 3, '#2a2013');
}

function brassPlate(cx, cy, labelText) {
  const w = labelText.length * 9.5 + 34;
  const grad = g.createLinearGradient(cx - w / 2, cy - 13, cx + w / 2, cy + 13);
  grad.addColorStop(0, '#b08d3e');
  grad.addColorStop(0.5, '#e8cf8a');
  grad.addColorStop(1, '#a37f34');
  rr(cx - w / 2, cy - 13, w, 26, 4, grad);
  text(labelText, cx, cy + 1, 14.5, '#3a2c10', 'center', 'bold');
}

function drawButton(x, y, w, h, labelText, action, opts = {}) {
  const hover = pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
  const disabled = Boolean(opts.disabled);
  rr(x, y, w, h, 9, disabled ? 'rgba(90,84,66,0.35)'
    : opts.accent ? (hover ? '#c9a544' : '#b08d3e')
    : hover ? 'rgba(233,223,200,0.22)' : 'rgba(233,223,200,0.10)');
  g.strokeStyle = disabled ? 'rgba(200,190,160,0.25)' : 'rgba(212,175,55,0.65)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(x, y, w, h, 9);
  g.stroke();
  text(labelText, x + w / 2, y + h / 2 + 1, opts.size || 17,
    disabled ? 'rgba(220,210,185,0.45)' : opts.accent ? '#241a08' : '#e9dfc8',
    'center', opts.accent ? 'bold' : '');
  buttons.push({ x, y, w, h, label: labelText, action, disabled });
}

function starRow(cx, cy, earned, size = 17) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size * 2 + 7);
    g.save();
    g.translate(x, cy);
    g.beginPath();
    for (let p = 0; p < 10; p++) {
      const a = -Math.PI / 2 + (p / 10) * Math.PI * 2;
      const r = p % 2 === 0 ? size : size * 0.45;
      if (p === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fillStyle = i < earned ? '#f2c94c' : 'rgba(233,223,200,0.18)';
    g.fill();
    if (i < earned) {
      g.strokeStyle = '#a87c1e';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.restore();
  }
}

// ---- title screen -----------------------------------------------------------

function drawTitle() {
  wallBackground();
  text('E C H O   G A L L E R Y', W / 2, 52, 46, '#e9dfc8', 'center', 'bold');
  text('Six paintings hang in pairs after closing time. In each Echo, a few details have quietly drifted — ring them all before the lights dim.',
    W / 2, 94, 17.5, '#b6ab8e', 'center', '', true);
  const totalStars = SCENES.reduce((sum, s) => sum + (progress.stars[s.id] || 0), 0);
  text(`Collection progress: ${totalStars} of ${SCENES.length * 3} stars · ${TOTAL_DIFFS} drifted details in all`,
    W / 2, 122, 16, '#d4af37');

  frameCards = [];
  SCENES.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 44 + col * 412;
    const y = 146 + row * 292;
    const w = 380;
    const h = 262;
    const unlocked = i < progress.unlocked;
    const hover = pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
    goldFrame(x + 8, y + 8, w - 16, 186);
    // Painting preview, cropped to the frame.
    g.save();
    g.beginPath();
    g.rect(x + 8, y + 8, w - 16, 186);
    g.clip();
    const scale = (w - 16) / PANEL_W;
    g.translate(x + 8, y + 8 - 62);
    g.scale(scale, scale);
    s.paint(g, 0, clock);
    g.restore();
    if (!unlocked) {
      g.fillStyle = 'rgba(8,12,11,0.72)';
      g.fillRect(x + 8, y + 8, w - 16, 186);
      // Padlock.
      g.strokeStyle = '#d4af37';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(x + w / 2, y + 92, 17, Math.PI, 0);
      g.stroke();
      rr(x + w / 2 - 24, y + 92, 48, 40, 7, '#b08d3e');
      g.beginPath();
      g.arc(x + w / 2, y + 108, 6, 0, Math.PI * 2);
      g.fillStyle = '#241a08';
      g.fill();
      g.fillRect(x + w / 2 - 2.5, y + 108, 5, 12);
    } else if (hover) {
      g.fillStyle = 'rgba(255,240,200,0.10)';
      g.fillRect(x + 8, y + 8, w - 16, 186);
    }
    text(`${i + 1}. ${s.name}`, x + 14, y + 216, 20, unlocked ? '#e9dfc8' : '#8d8471', 'left', 'bold');
    if (unlocked) {
      const best = progress.best[s.id];
      text(`${s.diffs.length} differences · ${s.time}s${best ? ` · best ${best}` : ''}`,
        x + 14, y + 242, 15.5, '#a99e83', 'left');
      starRow(x + w - 54, y + 228, progress.stars[s.id] || 0, 11);
    } else {
      text('Clear the previous painting to unlock', x + w / 2, y + 242, 15.5, '#776f5c', 'center', '', true);
    }
    frameCards.push({ x, y, w, h, index: i, unlocked });
  });

  text('Click a painting to step closer · H hint · P pause · M mute · progress is kept on this device',
    W / 2, 762, 16, '#8d8471', 'center', '', true);
  drawButton(1148, 726, 104, 42, isMuted() ? '♪ Off' : '♪ On', toggleMute);
}

// ---- playing screen ---------------------------------------------------------

function drawPanel(side) {
  const o = panelOrigin(side);
  goldFrame(o.x, o.y, PANEL_W, PANEL_H);
  g.save();
  g.beginPath();
  g.rect(o.x, o.y, PANEL_W, PANEL_H);
  g.clip();
  g.translate(o.x, o.y);
  scene().paint(g, side, clock);
  g.restore();
  // Inner shadow for depth.
  const shadow = g.createLinearGradient(o.x, o.y, o.x, o.y + 26);
  shadow.addColorStop(0, 'rgba(0,0,0,0.28)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = shadow;
  g.fillRect(o.x, o.y, PANEL_W, 26);
  brassPlate(o.x + PANEL_W / 2, o.y + PANEL_H + 22, side === 0 ? 'THE ORIGINAL' : 'THE ECHO');
}

function drawMarkers() {
  const diffs = scene().diffs;
  // Hint pulse on both panels.
  if (state.hintIndex >= 0 && clock < state.hintUntil && state.screen === 'playing') {
    const d = diffs[state.hintIndex];
    const pulse = 0.5 + 0.5 * Math.sin(clock * 7);
    for (const side of [0, 1]) {
      const o = panelOrigin(side);
      g.beginPath();
      g.arc(o.x + d.x, o.y + d.y, Math.min(54, d.r) + 8 + pulse * 10, 0, Math.PI * 2);
      g.strokeStyle = `rgba(242,201,76,${0.95 - pulse * 0.35})`;
      g.lineWidth = 4;
      g.setLineDash([10, 7]);
      g.stroke();
      g.setLineDash([]);
    }
  }
  // Found rings with a tick, mirrored on both paintings.
  for (const i of state.found) {
    const d = diffs[i];
    const r = Math.max(24, Math.min(52, d.r * 0.82));
    for (const side of [0, 1]) {
      const o = panelOrigin(side);
      const cx = o.x + d.x;
      const cy = o.y + d.y;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(10,40,20,0.55)';
      g.lineWidth = 7;
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.strokeStyle = '#5ee08a';
      g.lineWidth = 4;
      g.stroke();
      g.beginPath();
      g.moveTo(cx - r * 0.42, cy + 1);
      g.lineTo(cx - r * 0.1, cy + r * 0.38);
      g.lineTo(cx + r * 0.5, cy - r * 0.4);
      g.strokeStyle = '#d8ffe2';
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.stroke();
    }
  }
  // Expanding pulses.
  for (const ring of rings) {
    const o = panelOrigin(ring.side);
    const f = ring.age / 0.9;
    g.beginPath();
    g.arc(o.x + ring.x, o.y + ring.y, 18 + f * 56, 0, Math.PI * 2);
    g.strokeStyle = ring.color;
    g.globalAlpha = (1 - f) * 0.85;
    g.lineWidth = 3.5;
    g.stroke();
    g.globalAlpha = 1;
  }
  // Wrong-click crosses.
  for (const cross of crosses) {
    const o = panelOrigin(cross.side);
    const f = cross.age / 0.8;
    g.globalAlpha = 1 - f;
    g.strokeStyle = '#e85a4a';
    g.lineWidth = 5;
    g.lineCap = 'round';
    const r = 13;
    g.beginPath();
    g.moveTo(o.x + cross.x - r, o.y + cross.y - r);
    g.lineTo(o.x + cross.x + r, o.y + cross.y + r);
    g.moveTo(o.x + cross.x + r, o.y + cross.y - r);
    g.lineTo(o.x + cross.x - r, o.y + cross.y + r);
    g.stroke();
    g.globalAlpha = 1;
  }
}

function drawCrosshair() {
  if (state.screen !== 'playing' || state.paused || !pointer.inside) return;
  for (const side of [0, 1]) {
    const o = panelOrigin(side);
    const lx = pointer.x - (side === 0 ? LEFT_X : RIGHT_X);
    const ly = pointer.y - PANEL_Y;
    // Mirror: show the same local point on both panels when the pointer
    // is over either one.
    const overLeft = pointer.x >= LEFT_X && pointer.x <= LEFT_X + PANEL_W && pointer.y >= PANEL_Y && pointer.y <= PANEL_Y + PANEL_H;
    const overRight = pointer.x >= RIGHT_X && pointer.x <= RIGHT_X + PANEL_W && pointer.y >= PANEL_Y && pointer.y <= PANEL_Y + PANEL_H;
    if (!overLeft && !overRight) return;
    const mx = overLeft ? pointer.x - LEFT_X : pointer.x - RIGHT_X;
    const my = pointer.y - PANEL_Y;
    void lx; void ly;
    const cx = o.x + mx;
    const cy = o.y + my;
    const isOwn = (side === 0) === overLeft;
    g.strokeStyle = isOwn ? 'rgba(255,246,220,0.95)' : 'rgba(212,175,55,0.95)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, 15, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(cx - 23, cy); g.lineTo(cx - 8, cy);
    g.moveTo(cx + 8, cy); g.lineTo(cx + 23, cy);
    g.moveTo(cx, cy - 23); g.lineTo(cx, cy - 8);
    g.moveTo(cx, cy + 8); g.lineTo(cx, cy + 23);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 2.2, 0, Math.PI * 2);
    g.fillStyle = isOwn ? '#fff6dc' : '#d4af37';
    g.fill();
  }
}

function drawHud() {
  text('ECHO GALLERY', 36, 34, 19, '#d4af37', 'left', 'bold');
  text(`Painting ${state.sceneIndex + 1} of ${SCENES.length}`, 36, 60, 15.5, '#a99e83', 'left');
  text(scene().name, W / 2, 36, 33, '#e9dfc8', 'center', 'bold');
  text(scene().sub, W / 2, 66, 16, '#b6ab8e', 'center', '', true);

  // Remaining counter — the heart of the HUD.
  const left = remaining();
  rr(W / 2 - 142, 82, 284, 38, 19, 'rgba(10,18,16,0.72)');
  g.strokeStyle = 'rgba(212,175,55,0.7)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.roundRect(W / 2 - 142, 82, 284, 38, 19);
  g.stroke();
  text(left === 0 ? 'All found!' : `${left} to find`, W / 2 - 62, 102, 21, '#f2d492', 'center', 'bold');
  const total = scene().diffs.length;
  for (let i = 0; i < total; i++) {
    g.beginPath();
    g.arc(W / 2 + 8 + i * 16, 101, 5.5, 0, Math.PI * 2);
    g.fillStyle = i < state.found.size ? '#5ee08a' : 'rgba(233,223,200,0.28)';
    g.fill();
  }

  // Score, combo, timer.
  text(`Score ${state.score}`, W - 36, 34, 23, '#e9dfc8', 'right', 'bold');
  if (state.combo > 1 && state.comboTimer > 0) {
    text(`combo ×${state.combo}`, W - 36, 60, 16, '#8ff0ae', 'right', 'bold');
  } else {
    text(`best ${progress.best[scene().id] || 0}`, W - 36, 60, 15.5, '#a99e83', 'right');
  }
  const frac = Math.max(0, state.timeLeft / scene().time);
  const barX = 36;
  const barW = 250;
  rr(barX, 88, barW, 16, 8, 'rgba(10,18,16,0.72)');
  const urgent = state.timeLeft <= 15 && state.screen === 'playing';
  rr(barX + 2, 90, Math.max(0, (barW - 4) * frac), 12, 6,
    urgent ? (Math.sin(clock * 8) > 0 ? '#e85a4a' : '#c23a2e') : '#d4af37');
  const secs = Math.ceil(state.timeLeft);
  text(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`,
    barX + barW + 14, 97, 20, urgent ? '#ff9a8a' : '#e9dfc8', 'left', 'bold');
  text('before the lights dim', barX, 118, 13.5, '#8d8471', 'left', '', true);
}

function drawBottomBar() {
  // Toast / guidance line.
  const showToast = clock < state.toastUntil && state.toast;
  text(showToast ? state.toast : 'Click either painting where the Echo has drifted.',
    36, 716, 18, showToast ? '#f2d492' : '#a99e83', 'left', '', !showToast);
  // Found list.
  const foundLabels = [...state.found].sort((a, b) => a - b)
    .map((i) => scene().diffs[i].label);
  if (foundLabels.length) {
    text('✓ ' + foundLabels.join('  ·  ✓ '), 36, 748, 14.5, '#8fc79c', 'left');
  } else {
    text('Nothing ringed yet — compare the two frames detail by detail.', 36, 748, 14.5, '#776f5c', 'left', '', true);
  }
  text(`Wrong clicks ${state.wrong} (−40 pts, −4s each) · hints cost 75 pts`,
    36, 776, 14, '#776f5c', 'left');

  const by = 724;
  drawButton(760, by, 118, 48, `Hint ×${state.hintsLeft}`, useHint,
    { disabled: state.hintsLeft <= 0 || state.screen !== 'playing', accent: state.hintsLeft > 0 });
  drawButton(888, by, 104, 48, state.paused ? 'Resume' : 'Pause', togglePause);
  drawButton(1002, by, 118, 48, 'Restart', () => startScene(state.sceneIndex));
  drawButton(1130, by, 114, 48, 'Gallery', goTitle);
}

function overlayPanel(w, h) {
  g.fillStyle = 'rgba(6,10,9,0.66)';
  g.fillRect(0, 0, W, H);
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  rr(x, y, w, h, 16, '#1a2a26');
  g.strokeStyle = 'rgba(212,175,55,0.8)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(x, y, w, h, 16);
  g.stroke();
  return { x, y, w, h };
}

function drawOverlays() {
  if (state.paused && state.screen === 'playing') {
    const p = overlayPanel(440, 300);
    text('Paused', W / 2, p.y + 66, 40, '#e9dfc8', 'center', 'bold');
    text('The paintings wait. They are good at that.', W / 2, p.y + 108, 17, '#b6ab8e', 'center', '', true);
    drawButton(W / 2 - 110, p.y + 146, 220, 52, 'Resume', togglePause, { accent: true });
    drawButton(W / 2 - 110, p.y + 212, 220, 52, 'Back to the gallery', goTitle);
    return;
  }
  if (state.screen === 'cleared') {
    const p = overlayPanel(560, 430);
    const last = state.sceneIndex === SCENES.length - 1;
    text(last ? 'The collection is complete!' : 'Painting cleared', W / 2, p.y + 58, 38, '#e9dfc8', 'center', 'bold');
    starRow(W / 2, p.y + 112, state.clearStars, 24);
    text(`${scene().name} — every drifted detail ringed.`, W / 2, p.y + 152, 17.5, '#b6ab8e', 'center', '', true);
    const lines = [
      ['Differences found', `${scene().diffs.length} of ${scene().diffs.length}`],
      ['Time bonus', `+${state.clearBonus}`],
      ['Wrong clicks', String(state.wrong)],
      ['Hints used', String(state.hintsUsed)],
      ['Final score', String(state.score)],
    ];
    lines.forEach(([k, v], i) => {
      const y = p.y + 192 + i * 30;
      text(k, p.x + 90, y, 17, '#a99e83', 'left');
      text(v, p.x + p.w - 90, y, 17, i === lines.length - 1 ? '#f2d492' : '#e9dfc8', 'right', i === lines.length - 1 ? 'bold' : '');
    });
    if (state.newlyUnlocked) {
      text(`Unlocked: ${SCENES[state.sceneIndex + 1].name}`, W / 2, p.y + 352, 17, '#8ff0ae', 'center', 'bold');
    }
    if (!last) {
      drawButton(W / 2 - 238, p.y + 368, 228, 50, 'Next painting →',
        () => startScene(state.sceneIndex + 1), { accent: true });
    } else {
      drawButton(W / 2 - 238, p.y + 368, 228, 50, 'Play again',
        () => startScene(0), { accent: true });
    }
    drawButton(W / 2 + 10, p.y + 368, 228, 50, 'Gallery', goTitle);
    return;
  }
  if (state.screen === 'failed') {
    const p = overlayPanel(540, 380);
    text('The lights dim…', W / 2, p.y + 62, 38, '#e9dfc8', 'center', 'bold');
    text(`${remaining()} detail${remaining() === 1 ? '' : 's'} still hide in ${scene().name}.`,
      W / 2, p.y + 112, 18, '#b6ab8e', 'center', '', true);
    const missed = scene().diffs.filter((d, i) => !state.found.has(i)).map((d) => d.label);
    missed.slice(0, 5).forEach((labelText, i) => {
      text(`· ${labelText}`, W / 2, p.y + 152 + i * 27, 16.5, '#8fc79c');
    });
    if (missed.length > 5) text(`…and ${missed.length - 5} more`, W / 2, p.y + 152 + 5 * 27, 16, '#8d8471');
    drawButton(W / 2 - 228, p.y + 312, 218, 50, 'Try again',
      () => startScene(state.sceneIndex), { accent: true });
    drawButton(W / 2 + 10, p.y + 312, 218, 50, 'Gallery', goTitle);
  }
}

function drawParticles() {
  for (const p of sparks) {
    g.globalAlpha = Math.max(0, 1 - p.age / 0.85);
    g.beginPath();
    g.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    g.fillStyle = p.color;
    g.fill();
  }
  g.globalAlpha = 1;
  for (const f of floaters) {
    const rise = f.age * 42;
    g.globalAlpha = Math.max(0, 1 - f.age / 1.3);
    text(f.text, f.x, f.y - rise, 19, f.color, 'center', 'bold');
  }
  g.globalAlpha = 1;
}

function draw() {
  buttons = [];
  if (state.screen === 'title') {
    drawTitle();
    return;
  }
  wallBackground();
  drawHud();
  drawPanel(0);
  drawPanel(1);
  drawMarkers();
  drawCrosshair();
  drawBottomBar();
  drawParticles();
  drawOverlays();
}

// ---- actions & input --------------------------------------------------------

function toggleMute() {
  progress.muted = setMuted(!isMuted());
  saveProgress();
  toast(progress.muted ? 'Sound off.' : 'Sound on.', 1.4);
}

function togglePause() {
  if (state.screen !== 'playing') return;
  state.paused = !state.paused;
  sfx.click();
}

function goTitle() {
  state.screen = 'title';
  state.paused = false;
  sfx.click();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.inside = true;
});
canvas.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.x = -100;
  pointer.y = -100;
});

canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPoint(event);
  pointer.x = p.x;
  pointer.y = p.y;
  // Buttons first (topmost layer wins: overlays draw last).
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (!b.disabled && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.label !== 'Hint' && !b.label.startsWith('Hint')) sfx.click();
      b.action();
      return;
    }
  }
  if (state.screen === 'title') {
    for (const card of frameCards) {
      if (p.x >= card.x && p.x <= card.x + card.w && p.y >= card.y && p.y <= card.y + card.h) {
        if (card.unlocked) {
          sfx.click();
          startScene(card.index);
        } else {
          sfx.wrong();
        }
        return;
      }
    }
    return;
  }
  if (state.screen !== 'playing' || state.paused) return;
  for (const side of [0, 1]) {
    const o = panelOrigin(side);
    const lx = p.x - o.x;
    const ly = p.y - o.y;
    if (lx >= 0 && lx <= PANEL_W && ly >= 0 && ly <= PANEL_H) {
      panelClick(side, lx, ly);
      return;
    }
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') toggleMute();
  else if (key === 'h') useHint();
  else if (key === 'p') togglePause();
  else if (key === 'r' && state.screen !== 'title') startScene(state.sceneIndex);
  else if (key === 'escape') goTitle();
  else if (state.screen === 'title' && key >= '1' && key <= '6') {
    const index = Number(key) - 1;
    if (index < progress.unlocked) startScene(index);
  } else if (key === 'enter') {
    if (state.screen === 'title') startScene(Math.min(progress.unlocked - 1, SCENES.length - 1));
    else if (state.screen === 'cleared' && state.sceneIndex + 1 < SCENES.length) startScene(state.sceneIndex + 1);
    else if (state.screen === 'failed') startScene(state.sceneIndex);
  }
});

// ---- staged scenes for screenshots ------------------------------------------

function stageShot(name) {
  clock = 2.4;
  if (name === 'title') {
    progress.unlocked = 4;
    progress.stars = { observatory: 3, clockshop: 2, express: 3 };
    progress.best = { observatory: 1240, clockshop: 980, express: 1315 };
    state.screen = 'title';
    pointer.x = 44 + 412 + 190;
    pointer.y = 146 + 130;
    pointer.inside = true;
    return;
  }
  const plans = {
    play: { scene: 0, found: [0, 2, 3], score: 475, timeLeft: 104, hintsLeft: 3 },
    library: { scene: 3, found: [0, 4], score: 300, timeLeft: 96, hintsLeft: 2, hint: 3 },
    balloons: { scene: 4, found: [0, 4, 6], score: 500, timeLeft: 88, hintsLeft: 3 },
  };
  const plan = plans[name] || plans.play;
  progress.unlocked = SCENES.length;
  startScene(plan.scene);
  state.found = new Set(plan.found);
  state.score = plan.score;
  state.timeLeft = plan.timeLeft;
  state.hintsLeft = plan.hintsLeft;
  state.combo = 2;
  state.comboTimer = 5;
  if (plan.hint !== undefined) {
    state.hintIndex = plan.hint;
    state.hintUntil = clock + 30;
    state.hintsUsed = 1;
  }
  const lastFound = scene().diffs[plan.found[plan.found.length - 1]];
  toast(lastFound.label + '.', 30);
  pointer.x = LEFT_X + 412;
  pointer.y = PANEL_Y + 238;
  pointer.inside = true;
}

// ---- self-test ----------------------------------------------------------------

function runSelfTest() {
  const lines = [];
  let passed = 0;
  let failed = 0;
  const check = (name, ok, detail = '') => {
    if (ok) passed++;
    else failed++;
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  };

  check('six paintings', SCENES.length === 6);
  check('45 differences in total', TOTAL_DIFFS === 45, `counted ${TOTAL_DIFFS}`);
  SCENES.forEach((s) => {
    const inBounds = s.diffs.every((d) =>
      d.x - d.r * 0.4 >= 0 && d.x + d.r * 0.4 <= PANEL_W &&
      d.y - d.r * 0.4 >= 0 && d.y + d.r * 0.4 <= PANEL_H && d.r >= 24);
    check(`${s.id}: ${s.diffs.length} diffs in bounds`, inBounds && s.diffs.length >= 6);
    const labels = new Set(s.diffs.map((d) => d.label));
    check(`${s.id}: labels unique`, labels.size === s.diffs.length);
  });

  // The two sides must actually differ, and only in a small area:
  // paint both offscreen and compare pixels.
  const off = document.createElement('canvas');
  off.width = PANEL_W;
  off.height = PANEL_H;
  const og = off.getContext('2d', { willReadFrequently: true });
  SCENES.forEach((s) => {
    og.clearRect(0, 0, PANEL_W, PANEL_H);
    s.paint(og, 0, 1.25);
    const a = og.getImageData(0, 0, PANEL_W, PANEL_H).data;
    og.clearRect(0, 0, PANEL_W, PANEL_H);
    s.paint(og, 1, 1.25);
    const b = og.getImageData(0, 0, PANEL_W, PANEL_H).data;
    let differing = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) differing++;
    }
    const frac = differing / (PANEL_W * PANEL_H);
    check(`${s.id}: sides differ visibly but subtly`, frac > 0.0015 && frac < 0.16,
      `${(frac * 100).toFixed(2)}% of pixels differ`);
    // Every declared difference must cover at least some changed pixels.
    s.diffs.forEach((d, di) => {
      let hits = 0;
      const x0 = Math.max(0, Math.floor(d.x - d.r));
      const x1 = Math.min(PANEL_W - 1, Math.ceil(d.x + d.r));
      const y0 = Math.max(0, Math.floor(d.y - d.r));
      const y1 = Math.min(PANEL_H - 1, Math.ceil(d.y + d.r));
      for (let y = y0; y <= y1; y += 2) {
        for (let x = x0; x <= x1; x += 2) {
          if (Math.hypot(x - d.x, y - d.y) > d.r) continue;
          const i = (y * PANEL_W + x) * 4;
          if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) hits++;
        }
      }
      check(`${s.id} diff ${di + 1} (${d.label}) is visible`, hits >= 12, `${hits} sampled changed pixels`);
    });
  });

  // Gameplay flow.
  progress.unlocked = 1;
  startScene(0);
  check('scene starts playing', state.screen === 'playing' && remaining() === 6);
  const d0 = scene().diffs[0];
  check('clicking a difference finds it', panelClick(0, d0.x, d0.y) === 'found' && state.found.size === 1);
  check('score awarded', state.score === 150, `score ${state.score}`);
  check('re-clicking is not double-counted', panelClick(1, d0.x, d0.y) === 'already' && state.found.size === 1);
  // Find a point far from every difference for a wrong click.
  let empty = null;
  outer: for (let y = 20; y < PANEL_H; y += 14) {
    for (let x = 20; x < PANEL_W; x += 14) {
      if (scene().diffs.every((d) => Math.hypot(x - d.x, y - d.y) > d.r + 12)) {
        empty = { x, y };
        break outer;
      }
    }
  }
  const timeBefore = state.timeLeft;
  check('wrong click penalised', panelClick(0, empty.x, empty.y) === 'wrong'
    && state.wrong === 1 && state.timeLeft === timeBefore - 4 && state.score === 110);
  check('hint reveals an unfound difference', useHint() && state.hintIndex >= 0 && !state.found.has(state.hintIndex) && state.hintsLeft === 2);
  scene().diffs.forEach((d, i) => {
    if (!state.found.has(i)) panelClick(i % 2, d.x, d.y);
  });
  check('finding all clears the painting', state.screen === 'cleared' && remaining() === 0);
  check('stars and unlock recorded', state.clearStars >= 1 && progress.unlocked === 2
    && progress.best[scene().id] === state.score);
  check('time bonus applied', state.clearBonus > 0);

  startScene(1);
  state.paused = true;
  const frozen = state.timeLeft;
  tick(1);
  check('pause freezes the countdown', state.timeLeft === frozen);
  state.paused = false;
  state.timeLeft = 0.05;
  tick(0.2);
  check('countdown expiry fails the painting', state.screen === 'failed');
  startScene(5);
  check('hardest painting has 9 diffs and 120s', scene().diffs.length === 9 && state.timeLeft === 120);
  check('difficulty rises across the gallery',
    SCENES[0].diffs.length < SCENES[5].diffs.length && SCENES[0].time > SCENES[5].time);

  lines.push(`SELFTEST ${passed}/${passed + failed} PASS`);
  const out = document.getElementById('test-output');
  if (out) out.textContent = lines.join('\n');
  document.title = `selftest ${passed}/${passed + failed}`;
  return { passed, failed };
}

// ---- boot ---------------------------------------------------------------------

if (selftestMode) {
  runSelfTest();
  startScene(0);
} else if (shotMode) {
  stageShot(shotMode);
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!shotMode) tick(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for the headless test driver.
window.__echoGallery = { state, SCENES, startScene, panelClick, useHint };
