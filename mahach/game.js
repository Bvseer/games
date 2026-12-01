// «Махач» — the page: draws the fight, reads the controller, plays against a bot here in the page or against a person
// through the server. The rules are all in sim.js; this file never decides who hit whom.
import * as F from './sim.js?v=0.1';

const $ = (id) => document.getElementById(id);
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const Q = new URLSearchParams(location.search), TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a)*t;
const haptic = (kind) => { try { TG && TG.HapticFeedback && TG.HapticFeedback.impactOccurred(kind); } catch (e) {} };
if (TOUCH) document.body.classList.add('touch');
if (TG) { try { TG.ready(); TG.expand(); TG.disableVerticalSwipes && TG.disableVerticalSwipes(); TG.setHeaderColor && TG.setHeaderColor('#0b0d14'); TG.setBackgroundColor && TG.setBackgroundColor('#0b0d14');
  const top = () => document.documentElement.style.setProperty('--top', ((TG.contentSafeAreaInset && TG.contentSafeAreaInset.top) || 0) + ((TG.safeAreaInset && TG.safeAreaInset.top) || 0) + 'px'); top(); TG.onEvent && TG.onEvent('contentSafeAreaChanged', top); TG.onEvent && TG.onEvent('safeAreaChanged', top); } catch (e) {} }
if (/workers\.dev$|localhost|127\.0\.0\.1/.test(location.hostname)) $('toHub').style.display = 'block';
$('ver').textContent = 'v' + F.VERSION;
const NAME = (TG && TG.initDataUnsafe && TG.initDataUnsafe.user && TG.initDataUnsafe.user.first_name) || 'Ты';

// ---- how the fighters look --------------------------------------------------
// (all four are drawn here from lines and circles: no pictures are loaded)
const LOOK = [
  { skin: '#d9a066', main: '#c0392b', dark: '#7d2219', trim: '#ffcf3f', size: 1.1, thick: 1.22, head: 'beard' },
  { skin: '#f2c6a0', main: '#ff7a1a', dark: '#b24d08', trim: '#ffe14a', size: 0.94, thick: 0.9, head: 'tail' },
  { skin: '#f0d0b0', main: '#3b8ed6', dark: '#235b8f', trim: '#e8f4ff', size: 1.04, thick: 1.1, head: 'hat' },
  { skin: '#b9b9c9', main: '#3a3d55', dark: '#23253a', trim: '#9b6bff', size: 1, thick: 0.96, head: 'hood' },
];
// A pose: lean of the body, turn of the head, then shoulder and elbow of the front and of the back arm, then hip and
// knee of the front and of the back leg — all in degrees, for a fighter looking right. "Front" is the side nearer the other.
const POSE = {
  stand: [6, 0, 50, 100, 25, 115, 18, 22, -16, 14], walk1: [8, 0, 52, 100, 22, 112, 32, 22, -30, 32], walk2: [8, 0, 46, 102, 28, 116, -10, 30, 22, 14],
  crouch: [16, 0, 55, 105, 30, 118, 80, 125, 35, 120], jump: [4, 0, 40, 70, 30, 80, 60, 100, 20, 100],
  jab: [14, 0, 92, 2, 30, 120, 26, 20, -22, 10], kick: [-18, 0, 20, 60, -30, 50, 95, 5, -6, 12], upper: [-6, -8, 165, 25, 10, 80, 10, 5, -12, 5],
  sweep: [30, 0, 40, 60, -40, 30, 78, 4, 50, 140], airk: [-10, 0, 20, 50, -40, 40, 62, 0, -30, 110], throw: [18, 0, 80, 30, 70, 40, 24, 20, -20, 10],
  cast: [12, 0, 88, 4, 80, 14, 28, 24, -24, 8], blockS: [2, 0, 105, 140, 95, 150, 16, 20, -14, 14], blockC: [10, 0, 105, 140, 95, 150, 80, 125, 35, 120],
  hit: [-20, -15, -20, 30, -45, 40, 10, 10, -25, 25], fall: [-75, -10, -60, 20, -100, 20, 70, 40, 40, 60], lie: [-90, 0, -30, 10, -60, 10, 88, 6, 84, 14],
  up: [30, 0, 60, 30, 20, 60, 75, 120, 30, 115], win: [-2, -6, 172, 8, 20, 30, 8, 4, -10, 4], dizzy: [8, 22, 6, 12, -6, 12, 8, 10, -8, 12],
};
const ATKPOSE = [null, 'jab', 'kick', 'upper', 'sweep', 'airk', 'throw', 'cast'];
// which pose a fighter is going for right now
function poseOf(f, time) {
  const s = f.st;
  if (s === F.ATK) { const m = F.MOVES[f.mv]; return f.t <= m.su + m.ac + 1 || f.mv === F.AIRK ? POSE[ATKPOSE[f.mv]] : f.cr ? POSE.crouch : POSE.stand; }
  if (s === F.JUMP) return POSE.jump;
  if (s === F.HIT) return POSE.hit;
  if (s === F.BLK) return f.cr ? POSE.blockC : POSE.blockS;
  if (s === F.FALL) return POSE.fall;
  if (s === F.LIE || s === F.KO) return POSE.lie;
  if (s === F.UP) return POSE.up;
  if (s === F.WIN) return POSE.win;
  if (s === F.DIZZY) return POSE.dizzy;
  if (s === F.ICE) return POSE.stand;
  if (f.blk) return f.cr ? POSE.blockC : POSE.blockS;
  if (f.cr) return POSE.crouch;
  if (Math.abs(f.vx) > 0.2) return Math.sin(time*11) > 0 ? POSE.walk1 : POSE.walk2;
  return POSE.stand;
}
const RAD = Math.PI/180, T = { thigh: 0.46, shin: 0.46, body: 0.62, neck: 0.1, head: 0.17, arm: 0.3, fore: 0.3 };
// From a pose to points: everything is worked out from the hip, then the whole figure is set down so that its lowest point touches the floor.
function bones(p, sway) {
  const lean = (p[0] + sway)*RAD, dir = (a) => [Math.sin(a), -Math.cos(a)], hip = [0, 0], sh = [Math.sin(lean)*T.body, Math.cos(lean)*T.body];
  const ha = lean + p[1]*RAD, head = [sh[0] + Math.sin(ha)*(T.neck + T.head), sh[1] + Math.cos(ha)*(T.neck + T.head)];
  const limb = (from, a, bend, l1, l2, back) => { const d1 = dir(a*RAD), mid = [from[0] + d1[0]*l1, from[1] + d1[1]*l1], d2 = dir((back ? a - bend : a + bend)*RAD); return [mid, [mid[0] + d2[0]*l2, mid[1] + d2[1]*l2]]; };
  const aF = limb(sh, p[2], p[3], T.arm, T.fore, false), aB = limb(sh, p[4], p[5], T.arm, T.fore, false), lF = limb(hip, p[6], p[7], T.thigh, T.shin, true), lB = limb(hip, p[8], p[9], T.thigh, T.shin, true);
  const low = Math.min(lF[1][1] - 0.07, lB[1][1] - 0.07, hip[1] - 0.16, sh[1] - 0.16, head[1] - T.head, aF[1][1] - 0.06, aB[1][1] - 0.06);
  return { hip, sh, head, aF, aB, lF, lB, low };
}
// one fighter, drawn at screen point (sx, sy) of the floor under it, `u` pixels to a unit, looking along `face`
function drawFighter(g, look, cur, sx, sy, u, face, o) {
  const sway = o.dizzy ? Math.sin(o.time*4)*9 : 0, b = bones(cur, sway), k = u*look.size, X = (p) => sx + face*p[0]*k, Y = (p) => sy - (p[1] - b.low)*k - o.lift*u;
  const w = k*0.15*look.thick, ink = '#07080d';
  const seg = (a, c, wd, col) => { g.lineCap = 'round'; g.strokeStyle = ink; g.lineWidth = wd + 3; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(c), Y(c)); g.stroke(); g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(X(a), Y(a)); g.lineTo(X(c), Y(c)); g.stroke(); };
  const dot = (p, r, col) => { g.fillStyle = ink; g.beginPath(); g.arc(X(p), Y(p), r + 1.5, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(X(p), Y(p), r, 0, 7); g.fill(); };
  if (o.alpha < 1) g.globalAlpha = o.alpha;
  // the far arm and leg first, a shade darker, then the body, the head, the near leg and arm
  seg(b.sh, b.aB[0], w*0.9, look.dark); seg(b.aB[0], b.aB[1], w*0.85, look.skin); dot(b.aB[1], w*0.62, look.trim);
  seg(b.hip, b.lB[0], w*1.15, look.dark); seg(b.lB[0], b.lB[1], w, look.dark); seg(b.lB[1], [b.lB[1][0] + 0.13, b.lB[1][1] - 0.02], w*0.9, ink);
  seg(b.hip, b.sh, w*2.25, look.main); seg([b.hip[0], b.hip[1] + 0.05], [b.hip[0] + (b.sh[0] - b.hip[0])*0.12, b.hip[1] + 0.09], w*2.3, look.trim);
  // the head, with what tells the four apart
  const hr = T.head*k, hx = X(b.head), hy = Y(b.head);
  if (look.head === 'tail') { g.strokeStyle = '#6b2f12'; g.lineWidth = w*0.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx - face*hr*0.7, hy - hr*0.5); g.quadraticCurveTo(hx - face*hr*2.2, hy - hr*0.2 + Math.sin(o.time*5)*3, hx - face*hr*2, hy + hr*1.5); g.stroke(); }
  if (look.head === 'hood') { g.fillStyle = ink; g.beginPath(); g.arc(hx - face*2, hy, hr + 5, 0, 7); g.fill(); g.fillStyle = look.dark; g.beginPath(); g.arc(hx - face*2, hy, hr + 3, 0, 7); g.fill(); }
  dot(b.head, hr, look.skin);
  if (look.head === 'beard') { g.fillStyle = '#3a2a1e'; g.beginPath(); g.arc(hx + face*hr*0.15, hy + hr*0.25, hr*0.95, 0.1, Math.PI - 0.1); g.fill(); g.strokeStyle = look.main; g.lineWidth = 3; g.beginPath(); g.arc(hx, hy, hr, Math.PI*1.12, Math.PI*1.88); g.stroke(); }
  if (look.head === 'tail') { g.fillStyle = '#6b2f12'; g.beginPath(); g.arc(hx - face*hr*0.15, hy - hr*0.2, hr*1.02, Math.PI*0.95, Math.PI*2.05); g.fill(); }
  if (look.head === 'hat') { g.fillStyle = '#e9edf2'; g.beginPath(); g.arc(hx + face*hr*0.2, hy + hr*0.35, hr*0.85, 0.15, Math.PI - 0.15); g.fill(); g.fillStyle = '#7a4a2a'; g.beginPath(); g.arc(hx, hy - hr*0.15, hr*1.12, Math.PI, Math.PI*2); g.fill(); g.fillRect(hx - hr*1.25, hy - hr*0.3, hr*2.5, hr*0.42); g.fillRect(hx - face*hr*1.25 - (face > 0 ? 0 : hr*0.5), hy - hr*0.2, hr*0.5, hr*1.1); }
  if (look.head === 'hood') { g.fillStyle = look.trim; g.fillRect(hx + face*hr*0.15 - (face > 0 ? 0 : hr*0.7), hy - hr*0.22, hr*0.7, hr*0.2); }
  else { g.fillStyle = ink; g.beginPath(); g.arc(hx + face*hr*0.5, hy - hr*0.12, hr*0.13, 0, 7); g.fill(); }
  seg(b.hip, b.lF[0], w*1.2, look.main); seg(b.lF[0], b.lF[1], w*1.05, look.main); seg(b.lF[1], [b.lF[1][0] + 0.14, b.lF[1][1] - 0.02], w*0.95, ink);
  seg(b.sh, b.aF[0], w*0.95, look.main); seg(b.aF[0], b.aF[1], w*0.9, look.skin); dot(b.aF[1], w*0.68, look.trim);
  g.globalAlpha = 1;
  if (o.ice) { g.fillStyle = 'rgba(160,225,255,.42)'; g.strokeStyle = 'rgba(220,245,255,.9)'; g.lineWidth = 2; const h = 1.95*k, wd = 0.62*k; g.beginPath(); g.moveTo(sx - wd, sy); g.lineTo(sx - wd*0.8, sy - h*0.7); g.lineTo(sx - wd*0.2, sy - h); g.lineTo(sx + wd*0.5, sy - h*0.9); g.lineTo(sx + wd, sy - h*0.4); g.lineTo(sx + wd*0.9, sy); g.closePath(); g.fill(); g.stroke(); }
  return { head: [hx, hy], hand: [X(b.aF[1]), Y(b.aF[1])] };
}

// ---- the screen ----------------------------------------------------------------
const cv = $('c'), g = cv.getContext('2d'); let W = 0, H = 0, DPR = 1, VH = 0;
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W*DPR); cv.height = Math.round(H*DPR); VH = H > W ? Math.round(H*0.6) : H; }
addEventListener('resize', resize); resize();
const ARENAS = [{ sky: ['#141a3a', '#3a2350', '#7a3050'], moon: '#ffe9b0', far: '#141329', mid: '#1c1a33', floor: ['#3b2a2a', '#1d1414'], line: 'rgba(255,170,120,.22)' }, { sky: ['#06141f', '#0d3040', '#1c5a5a'], moon: '#d6fff2', far: '#071a22', mid: '#0b2630', floor: ['#1f3336', '#0d181a'], line: 'rgba(120,255,230,.2)' }, { sky: ['#2a0d10', '#6a1f1a', '#c2562a'], moon: '#ffd08a', far: '#22090c', mid: '#300f10', floor: ['#40221a', '#1c0d0a'], line: 'rgba(255,200,120,.22)' }];
let ARENA = ARENAS[0];
const CAM = { x: 0, w: 7 }, PART = [], SHAKE = { t: 0, a: 0 };
function background(u, gy) {
  const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, ARENA.sky[0]); sky.addColorStop(0.6, ARENA.sky[1]); sky.addColorStop(1, ARENA.sky[2]); g.fillStyle = sky; g.fillRect(0, 0, W, gy + 2);
  g.fillStyle = ARENA.moon; g.globalAlpha = 0.9; g.beginPath(); g.arc(W*0.72 - CAM.x*u*0.05, gy*0.3, Math.min(W, VH)*0.11, 0, 7); g.fill(); g.globalAlpha = 1;
  // two rows of rooftops, the nearer one moving faster as the fight moves
  for (let layer = 0; layer < 2; layer++) { const par = layer ? 0.35 : 0.15, base = gy - (layer ? 0 : VH*0.07), step = layer ? 86 : 64; g.fillStyle = layer ? ARENA.mid : ARENA.far;
    for (let n = -2; n < W/step + 3; n++) { const id = n + Math.floor(CAM.x*u*par/step), h = (30 + ((id*7919 + layer*131) % 97 + 97) % 97)*(layer ? 1.25 : 1)*VH/520, x = n*step - ((CAM.x*u*par) % step + step) % step; g.fillRect(x, base - h, step - 6, h + 4); if (layer && ((id % 3) + 3) % 3 === 0) { g.beginPath(); g.moveTo(x - 8, base - h); g.lineTo(x + (step - 6)/2, base - h - 20*VH/520); g.lineTo(x + step + 2, base - h); g.fill(); } } }
  const fl = g.createLinearGradient(0, gy, 0, VH); fl.addColorStop(0, ARENA.floor[0]); fl.addColorStop(1, ARENA.floor[1]); g.fillStyle = fl; g.fillRect(0, gy, W, VH - gy);
  g.strokeStyle = ARENA.line; g.lineWidth = 1; g.beginPath();
  for (let n = -8; n <= 8; n++) { const x = W/2 + (n*1.4 - CAM.x)*u; g.moveTo(x, gy); g.lineTo(W/2 + (x - W/2)*2.6, VH); }
  for (let k = 1; k < 4; k++) { const y = gy + (VH - gy)*(k*k/12); g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke();
  // the posts at the two ends of the arena
  for (const s of [-1, 1]) { const x = W/2 + (s*(F.HALF + 0.55) - CAM.x)*u; g.fillStyle = ARENA.far; g.fillRect(x - 9, gy - 2.6*u, 18, 2.6*u + 6); g.fillStyle = ARENA.moon; g.globalAlpha = 0.8; g.fillRect(x - 12, gy - 2.6*u - 6, 24, 8); g.globalAlpha = 1; }
}
function spark(x, y, col, n, speed) { for (let i = 0; i < n; i++) { const a = Math.random()*7, v = speed*(0.3 + Math.random()); PART.push({ x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - speed*0.3, life: 0.25 + Math.random()*0.3, t: 0, col, r: 2 + Math.random()*3 }); } if (PART.length > 400) PART.splice(0, PART.length - 400); }

// ---- sound: a few bursts made on the spot ----------------------------------------
let AC = null; const audio = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
function thud(freq, dur, vol, noise) { const a = audio(); if (!a) return; const t = a.currentTime, gn = a.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur); gn.connect(a.destination);
  if (noise) { const b = a.createBuffer(1, Math.floor(a.sampleRate*dur), a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random()*2 - 1)*(1 - i/d.length); const s = a.createBufferSource(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; s.buffer = b; s.connect(f); f.connect(gn); s.start(t); }
  else { const o = a.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq*0.35), t + dur); o.connect(gn); o.start(t); o.stop(t + dur); } }

// ---- big words across the screen ----------------------------------------------
let bigT = 0; function big(html, ms) { const el = $('big'); el.innerHTML = html; el.classList.add('on'); clearTimeout(bigT); bigT = setTimeout(() => el.classList.remove('on'), ms || 1100); }

// ---- the controller ---------------------------------------------------------------
let HELD = 0, TAPPED = 0;
const press = (b) => { HELD |= b; TAPPED |= b; audio(); }, release = (b) => { HELD &= ~b; };
const sample = () => { const k = HELD | TAPPED; TAPPED = 0; return k; };
{ const pad = $('pad'), knob = $('knob'); let id = null;
  const read = (e) => { const r = pad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width/2), dy = e.clientY - (r.top + r.height/2), d = Math.hypot(dx, dy), lim = r.width*0.34, kx = d > lim ? dx/d*lim : dx, ky = d > lim ? dy/d*lim : dy;
    knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)'; HELD &= ~(F.L | F.R | F.U | F.D); const dead = r.width*0.11; let b = 0; if (dx < -dead) b |= F.L; if (dx > dead) b |= F.R; if (dy < -dead*1.5) b |= F.U; if (dy > dead*1.5) b |= F.D; press(b); };
  const end = (e) => { if (e.pointerId !== id) return; id = null; HELD &= ~(F.L | F.R | F.U | F.D); knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) {} read(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) read(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  for (const [el, bit] of [['bP', F.P], ['bK', F.K], ['bB', F.B], ['bX', F.X]]) { const b = $(el); const up = (e) => { release(bit); b.classList.remove('dn'); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(bit); b.classList.add('dn'); haptic('light'); }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); }
  const KEY = { KeyA: F.L, ArrowLeft: F.L, KeyD: F.R, ArrowRight: F.R, KeyW: F.U, ArrowUp: F.U, KeyS: F.D, ArrowDown: F.D, KeyJ: F.P, KeyF: F.P, KeyK: F.K, KeyG: F.K, KeyL: F.B, KeyH: F.B, KeyI: F.X, Space: F.X };
  addEventListener('keydown', (e) => { const b = KEY[e.code]; if (b) { if (!e.repeat) press(b); e.preventDefault(); } }); addEventListener('keyup', (e) => { const b = KEY[e.code]; if (b) release(b); });
  addEventListener('blur', () => { HELD = 0; }); }

// ---- what is on the screen: two moments of a fight and how far we are between them -----
// MODE: 'menu' | 'solo' | 'net'.  VIEW.a is the tick before, VIEW.b the tick now; me — which of the two fighters is mine.
let MODE = 'menu', MY = +(store.get('mh_char') || 0) % F.CHARS.length;
const VIEW = { a: null, b: null, k: 0, me: 0, names: ['', ''] }, DRAWN = [{ p: POSE.stand.slice(), hp: 1 }, { p: POSE.stand.slice(), hp: 1 }], SEEN = new Set();
let lastPh = -1, lastRound = 0, combo = { t: 0, n: 0, who: 0 };
// what happened in a tick is shown and heard once, even if that tick is worked out again later
function events(S) {
  for (const e of S.ev) { const key = S.tick*64 + e[0]*4 + e[3]; if (SEEN.has(key)) continue; SEEN.add(key); if (SEEN.size > 600) SEEN.clear();
    const u = W/CAM.w, x = W/2 + (e[1] - CAM.x)*u, y = VH*0.84 - e[2]*u, mine = e[3] === VIEW.me;
    if (e[0] === 1 || e[0] === 3) { spark(x, y, e[0] === 3 ? '#ffcf3f' : '#ffffff', e[0] === 3 ? 26 : 12, e[0] === 3 ? 520 : 340); thud(e[0] === 3 ? 240 : 420, 0.16, 0.35, true); thud(e[0] === 3 ? 90 : 140, 0.12, 0.25); SHAKE.t = e[0] === 3 ? 0.28 : 0.12; SHAKE.a = e[0] === 3 ? 10 : 4; haptic(mine ? 'light' : 'heavy'); if (e[4] >= 2) combo = { t: 1.4, n: e[4], who: e[3] }; }
    else if (e[0] === 2) { spark(x, y, '#7fd0ff', 8, 260); thud(900, 0.07, 0.2, true); }
    else if (e[0] === 4) { spark(x, y, '#bfeaff', 22, 300); thud(1600, 0.3, 0.18); }
    else if (e[0] === 5) { thud(160, 0.2, 0.3, true); SHAKE.t = 0.15; SHAKE.a = 5; }
    else if (e[0] === 6) thud(520, 0.25, 0.14);
    else if (e[0] === 7) { spark(x, y, '#9b6bff', 18, 260); thud(700, 0.2, 0.12); }
    else if (e[0] === 8) { spark(x, y, LOOK[S.f[1 - e[3]].c].main, 70, 620); spark(x, y, '#ffffff', 40, 480); thud(70, 0.6, 0.5); thud(300, 0.5, 0.4, true); SHAKE.t = 0.5; SHAKE.a = 16; haptic('heavy'); big(mine ? 'ДОБИЛ!' : 'ДОБИТ…', 1600); }
    else if (e[0] === 9) { if (S.ph !== F.PH_KO || S.f.some((f) => f.gone)) continue; big(e[3] < 0 ? 'НИЧЬЯ' : mine ? 'РАУНД ТВОЙ' : 'РАУНД ПРОИГРАН', 1500); }
    else if (e[0] === 10) { big('БОЙ!', 700); thud(660, 0.3, 0.2); }
    else if (e[0] === 11) { big(mine ? 'ДОБЕЙ!' : 'ДЕРЖИСЬ…', 1500); thud(110, 0.7, 0.35); } }
}
function draw(dt, time) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = '#0b0d14'; g.fillRect(0, 0, W, H);
  const S = VIEW.b, A = VIEW.a || S; if (!S) return;
  const k = VIEW.k, xs = [0, 1].map((i) => { const a = A.f[i].x, b = S.f[i].x; return Math.abs(b - a) > 1 ? b : lerp(a, b, k); }), ys = [0, 1].map((i) => lerp(A.f[i].y, S.f[i].y, k));
  // the camera stands between the two and steps back as they part
  const mid = (xs[0] + xs[1])/2, want = clamp(Math.abs(xs[1] - xs[0]) + 3, 5.4, 9.4); CAM.w += (want - CAM.w)*Math.min(1, dt*5); CAM.x += (clamp(mid, -F.HALF - 0.9 + CAM.w/2, F.HALF + 0.9 - CAM.w/2) - CAM.x)*Math.min(1, dt*8);
  const u = W/CAM.w, gy = Math.round(VH*0.84); g.save(); g.beginPath(); g.rect(0, 0, W, VH); g.clip();
  if (SHAKE.t > 0) { SHAKE.t -= dt; g.translate((Math.random() - 0.5)*SHAKE.a, (Math.random() - 0.5)*SHAKE.a); }
  background(u, gy);
  // what was thrown
  for (const p of S.pr) { const q = A.pr.find((v) => v.id === p.id), x = W/2 + ((q ? lerp(q.x, p.x, k) : p.x) - CAM.x)*u;
    if (p.k === 1) { g.strokeStyle = '#ffcf3f'; g.lineWidth = 5; g.lineCap = 'round'; for (let n = 0; n < 3; n++) { g.globalAlpha = 1 - n*0.3; g.beginPath(); g.arc(x - p.d*n*14, gy, 26 - n*5, Math.PI, Math.PI*2); g.stroke(); } g.globalAlpha = 1; }
    else { const y = gy - (p.k === 2 ? 1.3 : 0.95)*u, col = p.k === 2 ? '#ff8a2a' : '#eaf6ff', r = p.k === 2 ? 15 : 13; const gr = g.createRadialGradient(x, y, 2, x, y, r*2.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r*2.2, 0, 7); g.fill(); if (Math.random() < 0.6) PART.push({ x, y, vx: -p.d*60, vy: (Math.random() - 0.5)*60, life: 0.3, t: 0, col, r: 3 }); } }
  // the two fighters: the one who is hitting is drawn on top
  const order = S.f[0].st === F.ATK ? [1, 0] : [0, 1];
  for (const i of order) { const f = S.f[i], d = DRAWN[i], look = LOOK[f.c], sx = W/2 + (xs[i] - CAM.x)*u; if (f.gone) continue;
    const want = poseOf(f, time), rate = Math.min(1, dt*(f.st === F.ATK || f.st === F.HIT || f.st === F.BLK ? 38 : 16)); if (f.st !== F.ICE) for (let n = 0; n < 10; n++) d.p[n] += (want[n] - d.p[n])*rate;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(sx, gy + 3, 0.48*u*look.size*(1 - Math.min(0.5, ys[i]*0.25)), 7, 0, 0, 7); g.fill();
    const blink = f.inv > 0 && f.st !== F.LIE && Math.floor(time*20) % 2 === 0;
    drawFighter(g, look, d.p, sx, gy, u, f.f, { time, lift: ys[i], dizzy: f.st === F.DIZZY, ice: f.st === F.ICE, alpha: blink ? 0.55 : 1 }); }
  for (let n = PART.length - 1; n >= 0; n--) { const p = PART[n]; p.t += dt; if (p.t >= p.life) { PART.splice(n, 1); continue; } p.vy += 900*dt; p.x += p.vx*dt; p.y += p.vy*dt; g.globalAlpha = 1 - p.t/p.life; g.fillStyle = p.col; g.fillRect(p.x - p.r/2, p.y - p.r/2, p.r, p.r); } g.globalAlpha = 1;
  if (combo.t > 0) { combo.t -= dt; const i = combo.who, x = clamp(W/2 + (xs[i] - CAM.x)*u, 70, W - 70); g.font = '900 20px system-ui'; g.textAlign = 'center'; g.fillStyle = '#07080d'; g.fillText(combo.n + ' подряд!', x + 1, gy - 2.45*u + 1); g.fillStyle = '#ffcf3f'; g.fillText(combo.n + ' подряд!', x, gy - 2.45*u); }
  g.restore();
  // health, names, the clock, rounds won
  const top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0) + 8 + ($('toHub').style.display === 'block' ? 22 : 0), bw = W/2 - 40, bh = 16;
  for (let i = 0; i < 2; i++) { const f = S.f[i], d = DRAWN[i], full = F.CHARS[f.c].hp, r = clamp(f.hp/full, 0, 1), x0 = i ? W/2 + 28 : 12; d.hp = d.hp > r ? Math.max(r, d.hp - dt*0.35) : r;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0 - 2, top - 2, bw + 4, bh + 4); g.fillStyle = '#5a1512'; g.fillRect(x0, top, bw, bh);
    const fill = (rr, col) => { g.fillStyle = col; if (i) g.fillRect(x0, top, bw*rr, bh); else g.fillRect(x0 + bw*(1 - rr), top, bw*rr, bh); }; fill(d.hp, '#ffe7b0'); fill(r, r > 0.5 ? '#3ddc6a' : r > 0.25 ? '#ffcf3f' : '#ff4d3d');
    g.font = '800 13px system-ui'; g.textAlign = i ? 'right' : 'left'; g.fillStyle = '#07080d'; const nm = VIEW.names[i] + (i === VIEW.me && MODE === 'net' && VIEW.names[i] !== 'Ты' ? ' (ты)' : ''), nx = i ? x0 + bw : x0; g.fillText(nm, nx + 1, top + bh + 17); g.fillStyle = i === VIEW.me ? '#ffcf3f' : '#f2f4fa'; g.fillText(nm, nx, top + bh + 16);
    for (let n = 0; n < F.WINS; n++) { g.beginPath(); g.arc(i ? x0 + 8 + n*16 : x0 + bw - 8 - n*16, top + bh + 12, 5, 0, 7); g.fillStyle = n < f.wins ? '#ffcf3f' : 'rgba(255,255,255,.18)'; g.fill(); } }
  g.font = '900 24px system-ui'; g.textAlign = 'center'; g.fillStyle = '#07080d'; const sec = String(Math.max(0, Math.ceil(S.time/F.TPS))); g.fillText(sec, W/2 + 1, top + 18); g.fillStyle = S.time < 10*F.TPS ? '#ff4d3d' : '#f2f4fa'; g.fillText(sec, W/2, top + 17);
  // the special's pause, on its button
  const me = S.f[VIEW.me]; $('bX').lastElementChild.style.height = Math.round(clamp(me.cd/(F.CHARS[me.c].cd*F.TPS), 0, 1)*100) + '%';
  if (S.ph !== lastPh || S.round !== lastRound) { if (S.ph === F.PH_INTRO) { if (MODE !== 'menu') big('РАУНД ' + S.round, 1200); DRAWN[0].hp = DRAWN[1].hp = 1; } lastPh = S.ph; lastRound = S.round; }
}

// ---- screens -------------------------------------------------------------------
function show(id) { for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === id); $('ctl').classList.toggle('on', !id); $('big').classList.remove('on'); }
function picker(el, onPick) { el.innerHTML = ''; F.CHARS.forEach((c, i) => { const b = document.createElement('button'), cn = document.createElement('canvas'); cn.width = 160; cn.height = 172; b.appendChild(cn); b.appendChild(document.createTextNode(c.name)); b.onclick = () => onPick(i);
    const x = cn.getContext('2d'); drawFighter(x, LOOK[i], POSE.stand, 74, 164, 72, 1, { time: 0, lift: 0, alpha: 1 }); el.appendChild(b); }); }
function marks() { for (const el of [$('pick'), $('pick2')]) [...el.children].forEach((b, i) => b.classList.toggle('on', i === MY)); $('about').textContent = F.CHARS[MY].about; }
const choose = (i) => { MY = i; store.set('mh_char', String(i)); marks(); if (NET.ws && NET.st === 'lobby') netSend({ t: 'pick', c: MY }); };
picker($('pick'), choose); picker($('pick2'), choose); marks();
$('goHelp').onclick = () => show('help'); $('helpBack').onclick = () => show('menu');

// ---- a fight against a bot, here in the page: a tower of five, each sharper than the last ----
const SOLO = { S: null, mind: null, acc: 0, stage: 0, done: false };
function soloStart() { const stage = clamp(+(store.get('mh_stage') || 0), 0, 4), opp = stage === 4 ? MY : (MY + 1 + stage) % F.CHARS.length;
  SOLO.S = F.newFight(MY, opp); SOLO.mind = F.botMind(stage + 1, (Math.random()*1e9) | 0); SOLO.acc = 0; SOLO.stage = stage; SOLO.done = false;
  ARENA = ARENAS[stage % ARENAS.length]; VIEW.a = VIEW.b = SOLO.S; VIEW.me = 0; VIEW.names = [NAME, F.CHARS[opp].name + (stage === 4 ? ' (двойник)' : '')]; HELD = TAPPED = 0; SEEN.clear(); lastPh = -1; MODE = 'solo'; show(null); audio(); }
function soloFrame(dt) { const S = SOLO.S; SOLO.acc += Math.min(0.1, dt)*1000;
  while (SOLO.acc >= F.TICK_MS) { SOLO.acc -= F.TICK_MS; VIEW.a = F.clone(S); F.step(S, sample(), F.bot(S, 1, SOLO.mind)); events(S); }
  VIEW.b = S; VIEW.k = SOLO.acc/F.TICK_MS;
  if (S.ph === F.PH_END && !SOLO.done) { SOLO.done = true; const won = S.won === 0; if (won) store.set('mh_stage', String(SOLO.stage >= 4 ? 0 : SOLO.stage + 1));
    setTimeout(() => result(won, won ? (SOLO.stage >= 4 ? 'Башня пройдена! Все пятеро побеждены.' : 'Этаж ' + (SOLO.stage + 1) + ' из 5 пройден.') : 'Этаж ' + (SOLO.stage + 1) + ' из 5. Попробуй ещё раз.', won ? (SOLO.stage >= 4 ? 'Сначала' : 'Дальше') : 'Ещё раз', soloStart), 900); } }
function result(won, sub, go, act) { $('resT').textContent = won ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'; $('resS').textContent = sub; $('resGo').textContent = go; $('resGo').onclick = act; show('res'); thud(won ? 520 : 140, 0.5, 0.25); }
$('goSolo').onclick = soloStart; $('resMenu').onclick = () => { netBye(); MODE = 'menu'; show('menu'); };

// ---- a fight against a person ------------------------------------------------------
// The server decides everything and tells both the whole state every other tick. So that the buttons answer at once,
// the page does not wait for it: from the last state the server sent, it steps the fight forward to "now" itself, with
// what this player has pressed since and with the other one still doing what they did last, and draws that. When
// the next state comes it starts again from there, so a wrong guess about the other lasts a tick or two.
const API = Q.get('api') || location.origin, NET = { ws: null, room: '', seat: 0, st: '', pl: [null, null], base: null, kk: [0, 0], t0: null, rtt: 120, inp: new Map(), sampled: -1, sentK: -1, sentAt: 0, key: '', queue: false, qT: 0, hadFight: false, pingT: 0 };
const initStr = () => TG ? TG.initData : 'guest:' + (store.get('mh_guest') || (() => { const v = Math.random().toString(36).slice(2, 10); store.set('mh_guest', v); return v; })()) + ':' + NAME;
const netSend = (o) => { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); };
function netBye() { if (NET.ws) { try { netSend({ t: 'bye' }); NET.ws.onclose = null; NET.ws.close(); } catch (e) {} } NET.ws = null; NET.base = null; NET.queue = false; NET.st = ''; }
function netJoin(room, queue) {
  netBye(); NET.room = room; NET.queue = !!queue; NET.hadFight = false; NET.pl = [null, null]; $('roomSub').textContent = queue ? 'ищем соперника…' : 'код ' + room; roomDraw(); show('room');
  const ws = new WebSocket(API.replace(/^http/, 'ws') + '/fws?room=' + room + '&init=' + encodeURIComponent(initStr())); NET.ws = ws;
  ws.onopen = () => { netSend({ t: 'pick', c: MY }); if (queue) netSend({ t: 'ready', v: true }); };
  ws.onmessage = (e) => { if (NET.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'room') { const was = NET.st; NET.seat = m.seat; NET.st = m.st; NET.pl = m.pl; VIEW.me = m.seat; VIEW.names = m.pl.map((p) => p ? p.name : '');
      if (m.st === 'fight' && was !== 'fight') { NET.base = null; NET.t0 = null; NET.inp.clear(); NET.sampled = -1; NET.sentK = -1; NET.hadFight = true; HELD = TAPPED = 0; SEEN.clear(); lastPh = -1; ARENA = ARENAS[(room.charCodeAt(1) + room.charCodeAt(2)) % ARENAS.length]; MODE = 'net'; show(null); audio(); }
      else if (m.st === 'lobby') { if (was === 'fight') { const S = VIEW.b, won = !!S && S.won === NET.seat; MODE = 'menu'; result(won, 'Комната остаётся: можно сразу реванш.', 'В комнату', () => { roomDraw(); show('room'); }); } roomDraw(); } }
    else if (m.t === 's') { const S = F.unpack(m.s), now = performance.now(), est = now - S.tick*F.TICK_MS - NET.rtt/2; NET.base = S; NET.kk = m.k; NET.key = '';
      // when tick zero was, by this phone's clock: a message that came sooner than expected is believed at once, a late one hardly at all
      if (NET.t0 == null || Math.abs(est - NET.t0) > 400) NET.t0 = est; else NET.t0 += (est - NET.t0)*(est < NET.t0 ? 0.3 : 0.02); }
    else if (m.t === 'q') NET.rtt = NET.rtt*0.7 + (performance.now() - m.c)*0.3;
    else if (m.t === 'no') { toastOut(m.why); } };
  ws.onclose = () => { if (NET.ws !== ws) return; NET.ws = null; if (MODE === 'net' || $('room').classList.contains('on')) toastOut('Связь с комнатой потеряна'); };
}
function toastOut(why) { netBye(); MODE = 'menu'; show('menu'); big('<small>' + why + '</small>', 2200); }
function roomDraw() { for (let i = 0; i < 2; i++) { const p = NET.pl[i], el = $('seat' + i); el.className = 'seat' + (i === NET.seat && p ? ' me' : ''); el.innerHTML = p ? '<b>' + p.name.replace(/[<>&]/g, '') + '</b><i>' + F.CHARS[p.c].name + '</i><u>' + (p.ready ? 'готов' : '') + '</u>' : '<i>ждём соперника…</i>'; }
  const me = NET.pl[NET.seat]; $('ready').textContent = me && me.ready ? 'Не готов' : 'Готов'; $('ready').style.display = NET.queue && !NET.hadFight ? 'none' : ''; $('invite').style.display = NET.queue ? 'none' : ''; }
$('ready').onclick = () => { const me = NET.pl[NET.seat]; netSend({ t: 'ready', v: !(me && me.ready) }); };
$('leave').onclick = () => { netBye(); MODE = 'menu'; show('menu'); };
const newRoom = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
$('goFriend').onclick = () => netJoin(newRoom(), false);
let HUB = ''; fetch(API + '/health').then((r) => r.json()).then((j) => { HUB = j.bot || ''; }).catch(() => {});
$('invite').onclick = () => { const link = HUB ? 'https://t.me/' + HUB + '?startapp=mahach-' + NET.room : location.origin + '/mahach/?sp=' + NET.room, text = 'Выходи на махач!';
  if (TG && TG.openTelegramLink && HUB) { try { TG.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text)); return; } catch (e) {} }
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => big('<small>Ссылка скопирована — отправь другу</small>', 1800), () => prompt('Ссылка для друга', link)); else prompt('Ссылка для друга', link); };
// a stranger: the server pairs up whoever asks; the one who waits keeps saying "still here"
async function queueAsk(mine) { try { const r = await (await fetch(API + '/fq?init=' + encodeURIComponent(initStr()) + (mine ? '&room=' + mine : ''), { method: 'POST' })).json(); return r && r.ok ? r : null; } catch (e) { return null; } }
$('goRandom').onclick = async () => { $('goRandom').disabled = true; const r = await queueAsk(''); $('goRandom').disabled = false; if (!r) { big('<small>Не получилось связаться с сервером</small>', 1800); return; } netJoin(r.room, true); NET.qT = performance.now(); };
async function queueKeep() { if (!NET.queue || !NET.ws || NET.st !== 'lobby' || NET.hadFight || (NET.pl[0] && NET.pl[1])) return; const room = NET.room, r = await queueAsk(room); if (r && r.room !== room && NET.queue && NET.room === room) netJoin(r.room, true); }
setInterval(queueKeep, 4000);
function netFrame() {
  const now = performance.now(); if (now - NET.pingT > 2000) { NET.pingT = now; netSend({ t: 'p', c: now }); }
  const base = NET.base; if (!base || NET.t0 == null) return;
  // the tick the server will be working out when what is pressed now reaches it
  const pf = (now - NET.t0 + NET.rtt/2)/F.TICK_MS + 1.5, P = Math.min(Math.floor(pf), base.tick + 20);
  if (NET.sampled < base.tick) NET.sampled = base.tick;
  for (let n = NET.sampled + 1; n <= P; n++) { const k = n === NET.sampled + 1 ? sample() : HELD; NET.inp.set(n, k); if (k !== NET.sentK || now - NET.sentAt > 300) { netSend({ t: 'in', n, k }); NET.sentK = k; NET.sentAt = now; } }
  if (P > NET.sampled) NET.sampled = P;
  const key = base.tick + ':' + P;
  if (key !== NET.key) { NET.key = key; const S = F.clone(base); let prev = S, last = NET.kk[NET.seat];
    for (let n = base.tick + 1; n <= P; n++) { if (NET.inp.has(n)) last = NET.inp.get(n); const mine = last, other = NET.kk[1 - NET.seat]; prev = F.clone(S); F.step(S, NET.seat ? other : mine, NET.seat ? mine : other); events(S); }
    VIEW.a = prev; VIEW.b = S; for (const n of NET.inp.keys()) if (n < base.tick - 3) NET.inp.delete(n); }
  VIEW.k = clamp(pf - P, 0, 1);
}

// a link straight into a room: ?sp=<code> (the menu page of the bot passes it on)
{ const sp = (Q.get('sp') || (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || '').replace(/^mahach-/, ''); if (/^[a-z0-9]{4,12}$/.test(sp)) netJoin(sp, false); }

// ---- the menu's backdrop: two bots sparring ---------------------------------------
const DEMO = { S: null, m: [null, null], acc: 0 };
function demoFrame(dt) { if (!DEMO.S || DEMO.S.ph === F.PH_END) { DEMO.S = F.newFight((Math.random()*4) | 0, (Math.random()*4) | 0); DEMO.m = [F.botMind(3, (Math.random()*1e9) | 0), F.botMind(3, (Math.random()*1e9) | 0)]; }
  const S = DEMO.S; DEMO.acc += Math.min(0.1, dt)*1000; while (DEMO.acc >= F.TICK_MS) { DEMO.acc -= F.TICK_MS; VIEW.a = F.clone(S); F.step(S, F.bot(S, 0, DEMO.m[0]), F.bot(S, 1, DEMO.m[1])); S.ev.length = 0; }
  VIEW.b = S; VIEW.k = DEMO.acc/F.TICK_MS; VIEW.me = 0; VIEW.names = S.f.map((f) => F.CHARS[f.c].name); }

let lastT = performance.now();
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - lastT)/1000); lastT = now;
  if (MODE === 'solo') soloFrame(dt); else if (MODE === 'net') netFrame(); else demoFrame(dt);
  draw(dt, now/1000); }
requestAnimationFrame(loop);
window.__mh = { F, VIEW, NET, SOLO, soloStart, press, release, get MODE() { return MODE; } };
