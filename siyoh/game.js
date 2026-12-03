// «Siyoh»: the page — the notebook sheet, the finger that draws, the ball that rolls. The rules are in sim.js.
import * as F from './sim.js?v=0.4';
const $ = (id) => document.getElementById(id), TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const cv = $('cv'), c = cv.getContext('2d'), haptic = (k) => { if (TG && TG.HapticFeedback) try { k === 'ok' ? TG.HapticFeedback.notificationOccurred('success') : TG.HapticFeedback.impactOccurred(k); } catch (e) {} };
if (TG) { try { TG.ready(); TG.expand(); TG.disableVerticalSwipes && TG.disableVerticalSwipes(); TG.setHeaderColor && TG.setHeaderColor('#1b1b1d'); TG.setBackgroundColor && TG.setBackgroundColor('#1b1b1d');
  const top = () => { document.documentElement.style.setProperty('--tg-top', ((TG.contentSafeAreaInset && TG.contentSafeAreaInset.top) || 0) + ((TG.safeAreaInset && TG.safeAreaInset.top) || 0) + 'px'); fit(); }; setTimeout(top, 0); TG.onEvent && TG.onEvent('contentSafeAreaChanged', top); TG.onEvent && TG.onEvent('safeAreaChanged', top); } catch (e) {} }
// what is kept between visits: the best stars of every level, and whether the sound is off
let SAVE = { stars: [], mute: false }; try { SAVE = Object.assign(SAVE, JSON.parse(localStorage.getItem('siyoh') || '{}')); } catch (e) {} const keep = () => { try { localStorage.setItem('siyoh', JSON.stringify(SAVE)); } catch (e) {} };
// A button answers when the finger lifts from it, not when the browser decides that it was a click: straight after a touch
// on the picture a phone may swallow the click. The click that follows a touch already answered is dropped.
{ let tapped = 0; document.addEventListener('pointerup', (e) => { const b = e.target.closest && e.target.closest('button'); if (!b || b.disabled || !b.onclick) return; const r = b.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return; tapped = performance.now(); b.onclick(e); }, true);
  document.addEventListener('click', (e) => { if (performance.now() - tapped < 600) { e.stopImmediatePropagation(); e.preventDefault(); } }, true); }
// ---- sound: a pen scratching, a ding for a star, a plop into the inkwell — all made here, no files
let AC = null; const audio = () => { if (SAVE.mute) return null; if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (AC.state === 'suspended') AC.resume(); return AC; };
const tone = (f, d, type, vol, slide) => { const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d); };
let scratchT = 0; const scratch = () => { const a = audio(), now = performance.now(); if (!a || now - scratchT < 55) return; scratchT = now; const n = a.sampleRate*0.05, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random()*2 - 1)*(1 - i/n); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 2600 + Math.random()*1400; g.gain.value = 0.05; s.connect(f).connect(g).connect(a.destination); s.start(); };
// ---- the sheet on the screen: the world of 100 by 150 fitted between the top line and the buttons
let DPR = 1, CW = 0, CH = 0, SC = 1, OX = 0, OY = 0;
function fit() { DPR = Math.min(2.5, devicePixelRatio || 1); CW = innerWidth; CH = innerHeight; cv.width = Math.round(CW*DPR); cv.height = Math.round(CH*DPR); const top = $('top').getBoundingClientRect().bottom + 6, bot = CH - $('bar').getBoundingClientRect().top + 34; SC = Math.min((CW - 12)/F.W, (CH - top - bot)/F.H); OX = (CW - F.W*SC)/2; OY = top + (CH - top - bot - F.H*SC)/2; }
addEventListener('resize', fit);
const toWorld = (e) => [(e.clientX - OX)/SC, (e.clientY - OY)/SC];
// ---- the game: a level, the lines drawn on it, and a run of the ball when it is let go
let LV = 0, L = F.LEVELS[0], strokes = [], S = null, mode = 'draw', cur = null, used = 0, FX = [], wobble = 0, lostT = 0, hintT = 0, trail = [];
const inkLeft = () => Math.max(0, L.ink - used - (cur ? F.strokeLen(cur) : 0));
const HINTS = ['Проведи линию от шара к лунке и нажми «Пуск»', 'Достаточно закрыть провал', 'Рисовать можно и пока шар катится', 'Медная пластина пружинит', 'На зубья шару нельзя', 'На стекле чернила не держатся', 'Полоса со стрелками разгоняет шар', 'В одно кольцо вошёл — из другого вышел'];
function setHint(t, secs) { $('hint').textContent = t || ''; hintT = secs ? performance.now() + secs*1000 : 0; }
function load(i) { LV = Math.max(0, Math.min(F.LEVELS.length - 1, i)); L = F.LEVELS[LV]; strokes = []; used = 0; cur = null; S = null; mode = 'draw'; FX = []; trail = []; $('title').textContent = L.name ? (LV + 1) + '. ' + L.name : 'Лист ' + (LV + 1); setHint(HINTS[LV] || ''); ui(); }
function ui() { const left = inkLeft(), q = left/L.ink; $('inkbar').firstChild.style.width = (q*100).toFixed(1) + '%'; $('inkbar').classList.toggle('low', q < 0.2); $('go').textContent = mode === 'run' ? '↺ Заново' : '▶ Пуск'; $('go').classList.toggle('stop', mode === 'run'); $('undo').disabled = !strokes.length; $('wipe').disabled = !strokes.length; }
function start() { S = F.newRun(L, strokes); mode = 'run'; trail = []; setHint(''); ui(); tone(520, 0.08, 'triangle', 0.1, 780); haptic('light'); }
// back to the start of the sheet. A try that did not work takes its lines with it: the sheet is clean for the next one.
function reset(clean) { S = null; mode = 'draw'; trail = []; if (clean) { strokes.length = 0; used = 0; cur = null; pid = null; } ui(); }
function win() { const n = S.got.filter(Boolean).length, best = Math.max(SAVE.stars[LV] || 0, n); SAVE.stars[LV] = best; keep(); mode = 'won'; haptic('ok'); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.14), i*90));
  $('wonh').textContent = n === 3 ? 'Безупречно' : 'Лист пройден'; $('wons').innerHTML = [0, 1, 2].map((k) => k < n ? '<b></b>' : '<i></i>').join(''); const last = LV === F.LEVELS.length - 1;
  $('wonp').textContent = (n < 3 ? 'Меток собрано: ' + n + ' из 3. ' : 'Все три метки. ') + 'Чернил осталось: ' + Math.round(inkLeft()/L.ink*100) + '%.' + (last ? ' Это был последний лист — новые скоро.' : ''); $('next').textContent = last ? 'К уровням' : 'Дальше'; setTimeout(() => $('won').classList.add('on'), 650); }
// ---- the finger: every touch on the sheet is ink, as long as there is some left and the paper holds it
let pid = null;
cv.addEventListener('pointerdown', (e) => { if (mode === 'won' || pid !== null) return; const p = toWorld(e); if (!F.canInk(L, p[0], p[1])) { if (p[0] >= 0 && p[0] <= F.W && p[1] >= 0 && p[1] <= F.H) { setHint('Здесь чернила не держатся', 1.6); haptic('rigid'); } return; } if (inkLeft() <= 0.5) { setHint('Чернила кончились — убери лишнюю линию (↶)', 2.2); haptic('rigid'); return; } pid = e.pointerId; try { cv.setPointerCapture(pid); } catch (x) {} audio(); cur = [p]; });
cv.addEventListener('pointermove', (e) => { if (e.pointerId !== pid || !cur) return; const p = toWorld(e), q = cur[cur.length - 1], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < 1.1) return; const left = inkLeft();
  // the line goes only as far as the ink does, and stops at the edge of a place where it does not hold
  const k = Math.min(1, left/d), np = [q[0] + (p[0] - q[0])*k, q[1] + (p[1] - q[1])*k]; if (!F.canInk(L, np[0], np[1])) return endStroke(); cur.push(np); scratch(); ui(); if (k < 1) { setHint('Чернила кончились', 1.6); haptic('rigid'); endStroke(); } });
function endStroke() { if (cur && cur.length > 1) { used += F.strokeLen(cur); strokes.push(cur); } cur = null; pid = null; ui(); }
cv.addEventListener('pointerup', (e) => { if (e.pointerId === pid) endStroke(); }); cv.addEventListener('pointercancel', (e) => { if (e.pointerId === pid) endStroke(); });
$('go').onclick = () => { audio(); if (mode === 'run') reset(true); else if (mode === 'draw') start(); };
$('undo').onclick = () => { const s = strokes.pop(); if (s) { used -= F.strokeLen(s); haptic('light'); if (mode === 'run') reset(); ui(); } };
$('wipe').onclick = () => { strokes.length = 0; used = 0; haptic('light'); if (mode === 'run') reset(); ui(); };
$('again').onclick = () => { $('won').classList.remove('on'); reset(true); };
$('next').onclick = () => { $('won').classList.remove('on'); if (LV === F.LEVELS.length - 1) { reset(); levels(); } else load(LV + 1); };
$('snd').onclick = () => { SAVE.mute = !SAVE.mute; keep(); $('snd').textContent = SAVE.mute ? '🔇' : '🔊'; if (!SAVE.mute) tone(660, 0.1, 'triangle', 0.1); }; $('snd').textContent = SAVE.mute ? '🔇' : '🔊';
const open = (i) => i === 0 || (SAVE.stars[i - 1] !== undefined && SAVE.stars[i - 1] !== null);
function levels() { const g = $('grid'); g.textContent = ''; F.LEVELS.forEach((lv, i) => { const b = document.createElement('button'), n = SAVE.stars[i]; b.textContent = i + 1; const s = document.createElement('small'); s.textContent = n === undefined || n === null ? (open(i) ? '—' : 'закрыт') : '●'.repeat(n) + '○'.repeat(3 - n); b.appendChild(s); b.disabled = !open(i); b.onclick = () => { $('lvs').classList.remove('on'); load(i); }; g.appendChild(b); }); $('lvs').classList.add('on'); }
$('lv').onclick = levels; $('lvclose').onclick = () => $('lvs').classList.remove('on');
// ---- drawing the sheet
const X = (x) => OX + x*SC, Y = (y) => OY + y*SC, rnd = (i) => { const v = Math.sin(i*127.1 + 311.7)*43758.5453; return v - Math.floor(v); };
function line(pts, w, col) { if (pts.length < 2) return; c.strokeStyle = col; c.lineWidth = w*SC; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i++) c.lineTo(X(pts[i][0]), Y(pts[i][1])); c.stroke(); }
// The look: a sheet of heavy grey paper on a dark desk, black ink, a steel ball, brass. Things that stand on the sheet cast a shadow.
function shade(on) { c.shadowColor = on ? '#00000055' : 'transparent'; c.shadowBlur = on ? 1.6*SC : 0; c.shadowOffsetX = on ? 0.5*SC : 0; c.shadowOffsetY = on ? 0.9*SC : 0; }
function coin(x, y, r, got) { const px = X(x), py = Y(y), q = r*SC; if (got) { c.strokeStyle = '#8a744466'; c.lineWidth = 0.35*SC; c.beginPath(); c.arc(px, py, q*0.8, 0, 6.3); c.stroke(); return; }
  shade(true); const g = c.createLinearGradient(px - q, py - q, px + q, py + q); g.addColorStop(0, '#f1d58a'); g.addColorStop(0.5, '#b88a2e'); g.addColorStop(1, '#7c5a17'); c.fillStyle = g; c.beginPath(); c.arc(px, py, q, 0, 6.3); c.fill(); shade(false);
  c.strokeStyle = '#5e4410'; c.lineWidth = 0.3*SC; c.beginPath(); c.arc(px, py, q*0.62, 0, 6.3); c.stroke(); c.strokeStyle = '#fff3c4aa'; c.lineWidth = 0.3*SC; c.beginPath(); c.arc(px, py, q*0.86, 3.6, 5.2); c.stroke(); }
let GRAIN = null;
function paper() {
  c.fillStyle = '#1b1b1d'; c.fillRect(0, 0, CW, CH); c.save(); c.shadowColor = '#000c'; c.shadowBlur = 26; c.shadowOffsetY = 8; c.fillStyle = '#e9e5dc'; c.fillRect(X(0), Y(0), F.W*SC, F.H*SC); c.restore();
  c.save(); c.beginPath(); c.rect(X(0), Y(0), F.W*SC, F.H*SC); c.clip();
  // the tooth of the paper, and a fine grid of dots to judge distances by
  if (!GRAIN) { const g = document.createElement('canvas'); g.width = g.height = 128; const q = g.getContext('2d'), d = q.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random()*14; } q.putImageData(d, 0, 0); GRAIN = c.createPattern(g, 'repeat'); }
  c.fillStyle = GRAIN; c.fillRect(X(0), Y(0), F.W*SC, F.H*SC); c.fillStyle = '#1b1b1d30'; for (let x = 10; x < F.W; x += 10) for (let y = 10; y < F.H; y += 10) c.fillRect(X(x) - 0.6, Y(y) - 0.6, 1.2, 1.2); }
function scene(t) {
  // glass laid on the sheet: ink does not hold on it
  for (const b of L.nodraw || []) { const g = c.createLinearGradient(X(b[0]), Y(b[1]), X(b[0] + b[2]), Y(b[1] + b[3])); g.addColorStop(0, '#9fb4c028'); g.addColorStop(0.5, '#ffffff38'); g.addColorStop(1, '#9fb4c030'); c.fillStyle = g; c.fillRect(X(b[0]), Y(b[1]), b[2]*SC, b[3]*SC); c.strokeStyle = '#5f717c66'; c.lineWidth = 1; c.strokeRect(X(b[0]) + 0.5, Y(b[1]) + 0.5, b[2]*SC - 1, b[3]*SC - 1);
    c.save(); c.beginPath(); c.rect(X(b[0]), Y(b[1]), b[2]*SC, b[3]*SC); c.clip(); c.strokeStyle = '#ffffff50'; c.lineWidth = 3*SC; c.beginPath(); c.moveTo(X(b[0] + b[2]*0.15), Y(b[1] + b[3])); c.lineTo(X(b[0] + b[2]*0.75), Y(b[1])); c.stroke(); c.lineWidth = 0.8*SC; c.beginPath(); c.moveTo(X(b[0] + b[2]*0.4), Y(b[1] + b[3])); c.lineTo(X(b[0] + b[2]), Y(b[1])); c.stroke(); c.restore(); }
  // a strip that drives the ball on: chevrons running along it
  for (const b of L.boost || []) { c.fillStyle = '#1b1b1d12'; c.fillRect(X(b[0]), Y(b[1]), b[2]*SC, b[3]*SC); c.strokeStyle = '#1b1b1d'; c.lineWidth = 0.7*SC; c.lineCap = 'round'; c.lineJoin = 'round'; const n = Math.floor(b[2]/8), ph = (t*16) % 8; for (let i = 0; i <= n; i++) { const x = b[0] + ((i*8 + ph) % b[2]), y = b[1] + b[3]/2; c.globalAlpha = 0.75*Math.max(0, Math.min(1, (x - b[0])/5, (b[0] + b[2] - x)/5)); c.beginPath(); c.moveTo(X(x - 1.8), Y(y - 2.8)); c.lineTo(X(x + 1.4), Y(y)); c.lineTo(X(x - 1.8), Y(y + 2.8)); c.stroke(); } c.globalAlpha = 1; }
  // steel teeth
  for (const b of L.spikes || []) { shade(true); const g = c.createLinearGradient(0, Y(b[1]), 0, Y(b[1] + b[3])); g.addColorStop(0, '#c23a2e'); g.addColorStop(1, '#5c0f0b'); c.fillStyle = g; c.beginPath(); const n = Math.round(b[2]/3.2), w = b[2]/n; c.moveTo(X(b[0]), Y(b[1] + b[3])); for (let i = 0; i < n; i++) { c.lineTo(X(b[0] + w*(i + 0.5)), Y(b[1])); c.lineTo(X(b[0] + w*(i + 1)), Y(b[1] + b[3])); } c.closePath(); c.fill(); shade(false); }
  // graphite bars: what stands on the sheet from the start
  shade(true); for (const w of L.walls || []) line([[w[0], w[1]], [w[2], w[3]]], 2.3, '#26262a'); shade(false); for (const w of L.walls || []) { const dx = w[2] - w[0], dy = w[3] - w[1], l = Math.hypot(dx, dy) || 1, nx = dy/l*0.55, ny = -dx/l*0.55; line([[w[0] + nx, w[1] + ny], [w[2] + nx, w[3] + ny]], 0.35, '#ffffff38'); }
  // a sprung plate of copper
  for (const w of L.pads || []) { shade(true); line([[w[0], w[1] + 1.6], [w[2], w[3] + 1.6]], 3.4, '#2a2a2e'); shade(false); line([[w[0], w[1]], [w[2], w[3]]], 2.4, '#b4572a'); line([[w[0] + 1, w[1] - 0.5], [w[2] - 1, w[3] - 0.5]], 0.45, '#f0b48c'); }
  // a pair of rings: in through one, out of the other
  for (const p of L.portals || []) for (const q of [[p[0], p[1]], [p[2], p[3]]]) { c.fillStyle = '#1b1b1d18'; c.beginPath(); c.arc(X(q[0]), Y(q[1]), 4.6*SC, 0, 6.3); c.fill(); c.strokeStyle = '#1b1b1d'; c.lineWidth = 0.7*SC; c.beginPath(); c.arc(X(q[0]), Y(q[1]), 4.6*SC, 0, 6.3); c.stroke(); c.strokeStyle = '#b88a2e'; c.lineWidth = 0.5*SC; c.setLineDash([1.6*SC, 1.6*SC]); c.lineDashOffset = -t*6*SC; c.beginPath(); c.arc(X(q[0]), Y(q[1]), 3.2*SC, 0, 6.3); c.stroke(); c.setLineDash([]); }
  // brass marks to pick up on the way
  (L.stars || []).forEach((s, i) => coin(s[0], s[1], 2.5, !!(S && S.got[i])));
  // the hole the ball has to drop into, with a brass rim
  { const g = L.goal, x = X(g[0]), y = Y(g[1]), r = F.GOAL_R*SC; const rim = c.createLinearGradient(x - r, y - r, x + r, y + r); rim.addColorStop(0, '#f1d58a'); rim.addColorStop(0.5, '#a67a24'); rim.addColorStop(1, '#6b4c12'); shade(true); c.fillStyle = rim; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); shade(false);
    const hole = c.createRadialGradient(x + r*0.15, y + r*0.2, r*0.1, x, y, r*0.8); hole.addColorStop(0, '#2a2a2e'); hole.addColorStop(1, '#050506'); c.fillStyle = hole; c.beginPath(); c.arc(x, y, r*0.78, 0, 6.3); c.fill();
    c.strokeStyle = '#1b1b1d55'; c.lineWidth = 0.3*SC; c.beginPath(); c.arc(x, y, (F.GOAL_R + 1.6 + Math.sin(t*2.4)*0.5)*SC, 0, 6.3); c.stroke(); }
  // ink: the lines drawn — black, with a soft edge where it soaked into the paper
  for (const s of strokes) { line(s, 2.3, '#0e0e1016'); line(s, 1.6, '#0e0e10'); } if (cur) { line(cur, 2.3, '#0e0e1016'); line(cur, 1.6, '#0e0e10'); }
  // the path of the last seconds, in faint dots
  c.fillStyle = '#1b1b1d26'; for (let i = 0; i < trail.length; i += 3) { c.beginPath(); c.arc(X(trail[i][0]), Y(trail[i][1]), 0.4*SC, 0, 6.3); c.fill(); }
  // the ball: polished steel
  if (!(S && S.done && !S.won) && !(mode === 'won')) { const bx = S ? S.x : L.ball[0], by = S ? S.y : L.ball[1], rot = S ? S.rot : 0, x = X(bx), y = Y(by), r = F.R*SC; shade(true); const g = c.createRadialGradient(x - r*0.4, y - r*0.45, r*0.05, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, '#c9ced6'); g.addColorStop(0.7, '#5d636d'); g.addColorStop(1, '#22252b'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); shade(false);
    // the room mirrored in it turns as it rolls
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 6.3); c.clip(); c.translate(x, y); c.rotate(rot); c.strokeStyle = '#ffffff40'; c.lineWidth = r*0.22; c.beginPath(); c.arc(0, 0, r*0.62, 0.2, 1.5); c.stroke(); c.strokeStyle = '#0000002e'; c.beginPath(); c.arc(0, 0, r*0.62, 3.3, 4.7); c.stroke(); c.restore();
    if (!S) { c.strokeStyle = '#1b1b1d55'; c.lineWidth = 0.3*SC; c.setLineDash([2, 4]); c.beginPath(); c.moveTo(x, y + r*1.4); c.lineTo(x, y + r*3.4); c.stroke(); c.setLineDash([]); } }
  // sparks and splashes
  for (const f of FX) { const k = f.t/f.d; c.globalAlpha = 1 - k; c.fillStyle = f.col; for (let i = 0; i < f.n; i++) { const a = rnd(f.seed + i)*6.3, sp = (0.4 + rnd(f.seed + i*7))*f.r*k; c.beginPath(); c.arc(X(f.x + Math.cos(a)*sp), Y(f.y + Math.sin(a)*sp + k*k*f.g), (1 - k)*f.s*SC, 0, 6.3); c.fill(); } } c.globalAlpha = 1;
  c.restore();
}
const fx = (x, y, col, n, r, s, g, d) => FX.push({ x, y, col, n, r, s, g: g || 0, d: d || 0.6, t: 0, seed: Math.random()*1000 });
let last = performance.now(), acc = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last)/1000); last = now; const t = now/1000;
  if (mode === 'run' && S) { acc += dt; let n = 0; while (acc >= F.DT && n++ < 30) { acc -= F.DT; F.step(S); if (S.done) break; } if (n >= 30) acc = 0; trail.push([S.x, S.y]); if (trail.length > 90) trail.shift();
    for (const e of S.ev) { if (e[0] === 'star') { fx(e[1], e[2], '#d9b25a', 8, 7, 0.6, 0, 0.45); tone(880 + e[3]*180, 0.18, 'triangle', 0.13); haptic('light'); } else if (e[0] === 'pad') { tone(180, 0.22, 'sine', 0.2, 520); haptic('medium'); } else if (e[0] === 'knock') tone(140, 0.05, 'square', Math.min(0.08, e[3]/2000)); else if (e[0] === 'port') { fx(e[1], e[2], '#1b1b1d', 8, 7, 0.5); tone(900, 0.16, 'sine', 0.1, 300); } else if (e[0] === 'win') { fx(e[1], e[2], '#d9b25a', 14, 12, 0.7, 0, 0.7); tone(160, 0.25, 'sine', 0.22, 70); } else if (e[0] === 'pop') { fx(e[1], e[2], '#8a8f98', 12, 11, 0.8, 8, 0.6); tone(300, 0.2, 'sawtooth', 0.12, 60); haptic('heavy'); } else if (e[0] === 'lost') tone(260, 0.3, 'sine', 0.1, 90); } S.ev.length = 0;
    if (S.done) { if (S.won) win(); else { mode = 'lost'; lostT = now + 750; setHint(S.why === 'spikes' ? 'Шар попал на зубья. Лист чист — попробуй иначе' : 'Шар ушёл с листа. Лист чист — попробуй иначе', 2.4); } }
    else if (S.still > 2.2 && !hintT) setHint('Шар остановился. Дорисуй линию — или «Заново» с чистого листа', 2.5); }
  if (mode === 'lost' && now > lostT) reset(true);
  if (hintT && now > hintT) { hintT = 0; $('hint').textContent = ''; }
  for (const f of FX) f.t += dt; FX = FX.filter((f) => f.t < f.d);
  c.setTransform(DPR, 0, 0, DPR, 0, 0); paper(); scene(t); }
{ let first = F.LEVELS.findIndex((lv, i) => SAVE.stars[i] === undefined || SAVE.stars[i] === null); fit(); load(first < 0 ? F.LEVELS.length - 1 : first); } requestAnimationFrame(frame);
// for the tests of the page
window.__sy = { F, load, start, get S() { return S; }, get mode() { return mode; }, get strokes() { return strokes; }, add(pts) { strokes.push(pts); used += F.strokeLen(pts); ui(); }, get used() { return used; } };
