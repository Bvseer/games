// Makes the later sheets of «Siyoh». A sheet is designed backwards: things are put on it, lines are laid under the ball one
// after another where it flies, and the hole is put where the ball then gets to. So every sheet has a solution by
// construction; it is kept only if every line of it is needed, nothing happens without ink, and the solution still works
// when drawn a little off (a finger is not a ruler). Run: node tools/siyoh_levels.mjs — writes siyoh/levels.js and test/siyoh.refs.mjs.
import * as F from '../siyoh/sim.js';
import fs from 'fs';
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; }; };
const dSeg = (x, y, a, b, c, d) => { const dx = c - a, dy = d - b, l2 = dx*dx + dy*dy; let u = l2 ? ((x - a)*dx + (y - b)*dy)/l2 : 0; u = Math.max(0, Math.min(1, u)); return Math.hypot(x - a - dx*u, y - b - dy*u); };
const dStroke = (x, y, pts) => { let m = 1e9; for (let i = 1; i < pts.length; i++) m = Math.min(m, dSeg(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1])); return m; };
const r1 = (v) => Math.round(v*10)/10;
// a run with a record of it: where the ball was, when it last touched the newest line, what happened on the way
function run(L, strokes, secs) { const S = F.newRun(L, strokes), tr = [], ev = {}; let touch = -1; const last = strokes[strokes.length - 1], n = Math.round((secs || 14)/F.DT);
  for (let i = 0; i < n && !S.done; i++) { F.step(S); for (const e of S.ev) ev[e[0]] = (ev[e[0]] || 0) + 1; S.ev.length = 0; if (last && i % 2 === 0 && dStroke(S.x, S.y, last) < F.R + 0.7) touch = S.t; if (i % 6 === 0) tr.push([S.x, S.y, S.t]); } return { S, tr, touch, ev }; }
function make(seed, tier) { const r = rng(seed), ri = (a, b) => a + Math.floor(r()*(b - a + 1)), rf = (a, b) => a + r()*(b - a);
  const L = { ball: [ri(12, 88), ri(10, 28)], goal: [-99, -99], walls: [], pads: [], boost: [], portals: [] };
  for (let i = ri(0, Math.min(3, tier)); i > 0; i--) { const x = ri(4, 62), len = ri(18, 44), y = ri(48, 134); L.walls.push([x, y, Math.min(98, x + len), y + ri(-6, 6)]); }
  if (tier >= 2) for (let i = ri(0, tier >= 4 ? 2 : 1); i > 0; i--) { const x = ri(6, 72), y = ri(96, 140); L.pads.push([x, y, x + ri(16, 24), y + ri(-3, 3)]); }
  if (tier >= 2 && r() < 0.3) { const x = ri(4, 50), y = ri(60, 130), dir = r() < 0.5 ? 1 : -1; L.walls.push([x, y, x + 40, y]); L.boost.push([x + 4, y - 12, 32, 12, dir*300, 0]); }
  if (tier >= 3 && r() < 0.35) L.portals.push([ri(10, 90), ri(96, 138), ri(10, 90), ri(14, 50)]);
  const strokes = [], want = tier === 1 ? 1 : tier === 2 ? ri(1, 2) : tier === 3 ? 2 : tier === 4 ? ri(2, 3) : 3; let after = 0.2;
  for (let k = 0; k < want; k++) { let ok = false;
    for (let att = 0; att < 14 && !ok; att++) { const base = run(L, strokes, 9), cand = base.tr.filter((p) => p[2] > after && p[2] < base.S.t - 0.15 && p[0] > 8 && p[0] < 92 && p[1] > 16 && p[1] < 136); if (!cand.length) break;
      const p = cand[Math.floor(r()*cand.length)], dir = r() < (p[0] < 50 ? 0.75 : 0.25) ? 1 : -1, a = rf(0.3, 0.85), len = rf(16, 40), p0 = [p[0] - dir*4, p[1] + 5], p1 = [p0[0] + dir*len*Math.cos(a), p0[1] + len*Math.sin(a)], pts = [p0, p1];
      if (r() < 0.4) pts.push([p1[0] + dir*rf(6, 10), p1[1] - rf(2, 6)]);
      if (pts.some((q) => q[0] < 2 || q[0] > 98 || q[1] < 2 || q[1] > 147) || dStroke(L.ball[0], L.ball[1], pts) < 6) continue;
      const st = pts.map((q) => [r1(q[0]), r1(q[1])]), t = run(L, strokes.concat([st]), 9); if (t.touch < 0) continue; strokes.push(st); after = t.touch + 0.35; ok = true; }
    if (!ok) return null; }
  // the hole: somewhere the ball gets to after the last line, on the sheet and away from where it began
  const fin = run(L, strokes, 12), spots = fin.tr.filter((p) => p[2] > after + 0.25 && p[2] < fin.S.t - 0.1 && p[0] > 7 && p[0] < 93 && p[1] > 22 && p[1] < 141 && Math.hypot(p[0] - L.ball[0], p[1] - L.ball[1]) > 34 && strokes.every((s) => dStroke(p[0], p[1], s) > 8) && L.pads.every((w) => dSeg(p[0], p[1], ...w) > 9) && L.portals.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 12 && Math.hypot(p[0] - q[2], p[1] - q[3]) > 12));
  if (!spots.length) return null; const g = spots[Math.floor(r()*spots.length)]; L.goal = [Math.round(g[0]), Math.round(g[1])];
  const sol = run(L, strokes, 14); if (!sol.S.won || sol.S.t < 1.2) return null;
  // nothing may work without ink, and every line has to be needed
  if (F.play(L, [], 14).won) return null; for (let i = 0; i < strokes.length; i++) if (strokes.length > 1 && F.play(L, strokes.filter((s, j) => j !== i), 14).won) return null;
  // drawn a little off, it still works most of the time
  let firm = 0; for (let j = 0; j < 8; j++) { const q = rng(seed*31 + j), off = strokes.map((s) => { const ox = (q() - 0.5)*2.4, oy = (q() - 0.5)*2.4; return s.map((p) => [p[0] + ox + (q() - 0.5)*1.2, p[1] + oy + (q() - 0.5)*1.2]); }); if (F.play(L, off, 14).won) firm++; }
  if (firm < (tier >= 4 ? 4 : 5)) return null;
  // marks along the way
  const tr = sol.tr, acc = [0]; for (let i = 1; i < tr.length; i++) acc.push(acc[i - 1] + Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1])); const tot = acc[acc.length - 1]; if (tot < 70) return null;
  L.stars = [0.28, 0.54, 0.8].map((q) => { const p = tr[acc.findIndex((v) => v >= tot*q)]; return [Math.round(p[0]), Math.round(p[1])]; });
  if (L.stars.some((s, i) => s[0] < 4 || s[0] > 96 || s[1] < 4 || s[1] > 146 || Math.hypot(s[0] - L.goal[0], s[1] - L.goal[1]) < 9 || L.stars.some((o, j) => j < i && Math.hypot(s[0] - o[0], s[1] - o[1]) < 8))) return null;
  // glass, where the solution does not need ink — across the straight way from the ball to the hole if it can be
  L.nodraw = []; if (tier >= 2) { const dense = []; for (const s of strokes) for (let i = 1; i < s.length; i++) for (let u = 0; u <= 1; u += 0.1) dense.push([s[i - 1][0] + (s[i][0] - s[i - 1][0])*u, s[i - 1][1] + (s[i][1] - s[i - 1][1])*u]);
    const mx = (L.ball[0] + L.goal[0])/2, my = (L.ball[1] + L.goal[1])/2;
    for (let att = 0; att < 60 && L.nodraw.length < Math.min(2, tier - 1); att++) { const w = ri(16, 34), h = ri(20, 52), b = att < 30 ? [Math.round(mx - w/2 + rf(-12, 12)), Math.round(my - h/2 + rf(-14, 14)), w, h] : [ri(2, 98 - w), ri(8, 146 - h), w, h];
      if (b[0] < 0 || b[1] < 0 || b[0] + w > 100 || b[1] + h > 150) continue; if (dense.some((p) => F.inBox(b, p[0], p[1], 3.5)) || F.inBox(b, L.ball[0], L.ball[1], 5) || L.nodraw.some((o) => b[0] < o[0] + o[2] + 4 && o[0] < b[0] + w + 4 && b[1] < o[1] + o[3] + 4 && o[1] < b[1] + h + 4)) continue; L.nodraw.push(b); } }
  // teeth along the bottom, where the solution does not pass
  L.spikes = []; if (tier >= 2) { let x0 = 0; const free = (x) => !tr.some((p) => p[1] > 126 && Math.abs(p[0] - x) < 9) && !(L.goal[1] > 124 && Math.abs(L.goal[0] - x) < 11) && !L.walls.concat(L.pads).some((w) => Math.max(w[1], w[3]) > 138 && x > Math.min(w[0], w[2]) - 3 && x < Math.max(w[0], w[2]) + 3);
    for (let x = 0; x <= 100; x += 2) { if (x < 100 && free(x)) continue; if (x - x0 >= 16) L.spikes.push([x0, 144, x - x0 - (x < 100 ? 2 : 0), 6]); x0 = x + 2; } }
  const again = run(L, strokes, 14); if (!again.S.won || !again.S.got.every(Boolean)) return null;
  for (const k of ['walls', 'pads', 'boost', 'portals', 'nodraw', 'spikes']) if (!L[k].length) delete L[k];
  const len = strokes.reduce((a, s) => a + F.strokeLen(s), 0), feats = (again.ev.pad || 0) + (again.ev.port || 0)/2 + (L.boost ? 1 : 0);
  return { L, ref: strokes, len, firm, score: strokes.length*10 + Math.min(3, feats)*3 + (8 - firm)*2 + (L.nodraw ? L.nodraw.length*2 : 0) + Math.min(6, again.S.t) };
}
const NEED = 40, pool = []; let seed = 1000;
for (const [tier, count] of [[1, 4], [2, 10], [3, 10], [4, 8], [5, 8]]) { let got = 0; while (got < count && seed < 400000) { const m = make(seed++, tier); if (m) { m.tier = tier; pool.push(m); got++; } } }
pool.sort((a, b) => a.tier - b.tier || a.score - b.score); const pick = pool.slice(0, NEED);
// the further the sheet, the less ink to spare
pick.forEach((m, i) => { const k = 1.6 - 0.48*i/(NEED - 1); m.L.ink = Math.max(Math.ceil(m.len) + 2, Math.ceil(m.len*k)); });
const js = (v) => JSON.stringify(v).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': ');
const order = ['ball', 'goal', 'ink', 'walls', 'pads', 'spikes', 'boost', 'nodraw', 'portals', 'stars'], line = (L) => '  { ' + order.filter((k) => L[k] !== undefined).map((k) => k + ': ' + js(L[k])).join(', ') + ' },';
fs.writeFileSync(new URL('../siyoh/levels.js', import.meta.url), '// The later sheets of «Siyoh», made by tools/siyoh_levels.mjs (do not edit by hand: run the tool again).\nexport const MORE = [\n' + pick.map((m) => line(m.L)).join('\n') + '\n];\n');
fs.writeFileSync(new URL('../test/siyoh.refs.mjs', import.meta.url), '// A solution for each of the later sheets of «Siyoh», made together with them by tools/siyoh_levels.mjs.\nexport const MORE_REF = [\n' + pick.map((m) => '  ' + js(m.ref) + ',').join('\n') + '\n];\n');
console.log('made', pick.length, 'sheets from seeds up to', seed, '| lines per sheet', pick.map((m) => m.ref.length).join(''), '| firm', pick.map((m) => m.firm).join(''));
