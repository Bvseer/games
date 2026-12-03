// «Siyoh» (ink): the rules of the puzzle. A ball, a cup to get it into, and lines drawn by hand with a limited amount of ink.
// Nothing here knows about drawing on the screen or about fingers: a run is a state and step(state). The same file is used
// by the page and by the tests that prove every level can be finished with all three stars within its ink.
// The world is 100 wide and 150 tall, y grows downward; lengths are in these units, time in seconds.
import { MORE } from './levels.js?v=0.3';
export const VERSION = '0.3';
export const W = 100, H = 150, R = 3, GOAL_R = 5.5, STAR_R = 3.2, G = 95, DT = 1/240, MAXV = 330;
// A level: ball — where the ball waits; goal — the cup; ink — how much line may be drawn; walls — fixed segments [x1, y1, x2, y2];
// pads — springy segments that throw the ball back harder than it came; spikes — boxes [x, y, w, h] that end the run;
// boost — boxes that push the ball along [ax, ay]; nodraw — boxes where ink does not hold; portals — pairs of rings
// [x1, y1, x2, y2]: in through one, out of the other, speed kept; stars — three to pick up on the way.
// (The stars of every level lie on the path of a solution that the tests replay: see test/siyoh.test.mjs.)
// (The first ten sheets are drawn by hand and teach the things one by one; the forty after them are made by a tool that
// designs each backwards from a solution — see tools/siyoh_levels.mjs — and are put in order of how hard they are.)
const FIRST = [
  { name: 'Горка', ball: [18, 22], goal: [84, 121], ink: 170, stars: [[27, 54], [47, 78], [67, 101]] },
  { name: 'Мостик', ball: [8, 42], goal: [88, 66], ink: 35, walls: [[0, 50, 38, 58], [62, 70, 100, 70], [100, 40, 100, 70]], stars: [[27, 53], [48, 60], [68, 67]] },
  { name: 'Через стену', ball: [14, 30], goal: [86, 80], ink: 70, walls: [[50, 62, 50, 150], [50, 62, 54, 62]], stars: [[29, 47], [51, 52], [72, 62]] },
  { name: 'Батут', ball: [14, 18], goal: [89, 80], ink: 65, pads: [[44, 132, 74, 132]], stars: [[33, 66], [56, 105], [74, 112]] },
  { name: 'Шипы', ball: [10, 40], goal: [90, 136.5], ink: 135, walls: [[0, 140, 100, 140], [100, 110, 100, 140]], spikes: [[26, 133, 44, 7]], stars: [[25, 74], [48, 97], [71, 122]] },
  { name: 'Сухая зона', ball: [10, 22], goal: [88, 108], ink: 125, nodraw: [[40, 0, 22, 150]], stars: [[14, 60], [37, 76], [65, 94]] },
  { name: 'Разгон', ball: [8, 108], goal: [95.5, 82.5], ink: 40, walls: [[0, 112, 56, 112], [80, 84, 100, 87], [100, 54, 100, 87], [0, 90, 0, 112]], boost: [[0, 98, 40, 14, 330, 0]], stars: [[49, 108], [67, 81], [87, 58]] },
  { name: 'Портал', ball: [12, 14], goal: [92, 54.5], ink: 170, walls: [[56, 60, 100, 60], [100, 36, 100, 60]], portals: [[84, 134, 66, 22]], stars: [[49, 84], [68, 25], [68, 25]] },
  { name: 'Зигзаг', ball: [12, 12], goal: [94, 136], ink: 65, walls: [[0, 36, 70, 44], [100, 30, 100, 76], [100, 76, 30, 84], [0, 134, 100, 140], [100, 118, 100, 140]], stars: [[86, 54], [35, 80], [27, 133]] },
  { name: 'Всё сразу', ball: [10, 14], goal: [93, 45], ink: 45, walls: [[78, 40, 100, 40]], pads: [[40, 136, 62, 136]], spikes: [[0, 143, 38, 7], [64, 143, 36, 7]], nodraw: [[30, 60, 44, 90]], stars: [[35, 75], [55, 128], [74, 83]] },
];
export const segLen = (s) => Math.hypot(s[2] - s[0], s[3] - s[1]);
export const strokeLen = (pts) => { let n = 0; for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return n; };
export const inBox = (b, x, y, pad) => x > b[0] - (pad || 0) && x < b[0] + b[2] + (pad || 0) && y > b[1] - (pad || 0) && y < b[1] + b[3] + (pad || 0);
// may ink be put here: not inside a "no ink" box
export const canInk = (L, x, y) => !(L.nodraw || []).some((b) => inBox(b, x, y)) && x >= 0 && x <= W && y >= 0 && y <= H;

export const LEVELS = FIRST.concat(MORE);
// a run: the ball let go on a level, with the lines drawn so far (the list may grow while the ball is rolling)
export function newRun(L, strokes) { return { L, strokes, x: L.ball[0], y: L.ball[1], vx: 0, vy: 0, t: 0, rot: 0, got: [false, false, false], done: false, won: false, why: '', still: 0, tp: 0, ev: [] }; }
function hit(S, x1, y1, x2, y2, e, pad) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx*dx + dy*dy; let u = l2 > 0 ? ((S.x - x1)*dx + (S.y - y1)*dy)/l2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
  const px = x1 + dx*u, py = y1 + dy*u; let nx = S.x - px, ny = S.y - py; const d = Math.hypot(nx, ny); if (d >= R || d < 1e-6) return false;
  nx /= d; ny /= d; S.x = px + nx*R; S.y = py + ny*R; const vn = S.vx*nx + S.vy*ny; if (vn >= 0) return false;
  // a springy pad throws the ball off at no less than a set speed; anything else takes most of the bounce away
  const out = pad ? Math.max(-vn*1.05, 118) : -vn*e; S.vx += (out - vn)*nx; S.vy += (out - vn)*ny;
  if (pad) S.ev.push(['pad', S.x, S.y]); else if (-vn > 45) S.ev.push(['knock', S.x, S.y, -vn]); return true; }
export function step(S) {
  if (S.done) return; const L = S.L; S.t += DT; S.vy += G*DT;
  for (const b of L.boost || []) if (inBox(b, S.x, S.y, R)) { S.vx += b[4]*DT; S.vy += b[5]*DT; }
  const v = Math.hypot(S.vx, S.vy); if (v > MAXV) { S.vx *= MAXV/v; S.vy *= MAXV/v; }
  const ox = S.x; S.x += S.vx*DT; S.y += S.vy*DT; let touch = false;
  for (const w of L.walls || []) if (hit(S, w[0], w[1], w[2], w[3], 0.22, false)) touch = true;
  for (const w of L.pads || []) if (hit(S, w[0], w[1], w[2], w[3], 0, true)) touch = true;
  for (const pts of S.strokes) for (let i = 1; i < pts.length; i++) if (hit(S, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 0.16, false)) touch = true;
  // rolling takes a little speed away; the ball turns as far as it has travelled
  if (touch) { const k = 1 - 0.1*DT; S.vx *= k; S.vy *= k; } S.rot += (S.x - ox)/R;
  if (S.tp > 0) S.tp -= DT; else for (const p of L.portals || []) { const a = Math.hypot(S.x - p[0], S.y - p[1]) < 4.5, b = !a && Math.hypot(S.x - p[2], S.y - p[3]) < 4.5; if (a || b) { S.ev.push(['port', S.x, S.y]); S.x = a ? p[2] : p[0]; S.y = a ? p[3] : p[1]; S.tp = 0.6; S.ev.push(['port', S.x, S.y]); break; } }
  for (let i = 0; i < 3; i++) { const s = (L.stars || [])[i]; if (s && !S.got[i] && Math.hypot(S.x - s[0], S.y - s[1]) < R + STAR_R) { S.got[i] = true; S.ev.push(['star', s[0], s[1], i]); } }
  if (Math.hypot(S.x - L.goal[0], S.y - L.goal[1]) < GOAL_R) { S.done = true; S.won = true; S.ev.push(['win', L.goal[0], L.goal[1]]); return; }
  for (const b of L.spikes || []) if (inBox(b, S.x, S.y, R*0.6)) { S.done = true; S.why = 'spikes'; S.ev.push(['pop', S.x, S.y]); return; }
  if (S.y > H + 12 || S.x < -12 || S.x > W + 12 || S.y < -120) { S.done = true; S.why = 'out'; S.ev.push(['lost', S.x, S.y]); return; }
  // lying still for a while: the run is not over (a line may still be drawn under way), but the page may say so
  if (Math.hypot(S.vx, S.vy) < 2.5) S.still += DT; else S.still = 0;
}
// a whole run at once, for the tests and for showing a path: returns the state at the end
export function play(L, strokes, seconds, trace) { const S = newRun(L, strokes), n = Math.round((seconds || 25)/DT); for (let i = 0; i < n && !S.done; i++) { step(S); if (trace && i % 8 === 0) trace.push([S.x, S.y]); } return S; }
