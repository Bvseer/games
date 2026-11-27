// A robot plays the ocean: it must be able to climb the whole ladder, not too fast and not too slowly.
import * as G from '../sim.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
// packing round trip
{ G.seed(3); const O = new G.Ocean(), p = O.join('a', 'A'); for (let i = 0; i < 200; i++) O.step(); const s = G.unpack(O.look(p)); ok(Math.abs(s.me.x - p.x) < 1e-3 && s.me.hp === p.hp && s.ents.length > 5, 'pack/unpack ' + s.ents.length); ok(s.ents.every((e) => e.sp < G.SPECIES.length && e.len > 0), 'ents sane'); console.log('in sight after 10 s:', s.ents.length, 'in the sea:', O.N.length); }
// the seabed in the picture is the seabed in the rules
{ const js = G.FLOOR_GLSL.replace(/float floorG\(float x\)\{/, '').replace(/\}\s*$/, '').replace(/float /g, 'let ').replace(/smoothstep/g, 'ss').replace(/\bsin\b/g, 'Math.sin').replace(/\bclamp\b/g, 'cl');
  const f = new Function('x', 'ss', 'cl', js), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t); }, cl = (v, a, b) => Math.min(b, Math.max(a, v)); let worst = 0; for (let x = 0; x <= G.WW; x += 3.7) worst = Math.max(worst, Math.abs(f(x, ss, cl) - G.floorAt(x))); ok(worst < 1e-6, 'the two seabeds differ by ' + worst); }
// nobody ends up inside the rock, and a cliff does not throw a fish upwards
{ let bad = 0, jump = 0; for (let k = 0; k < 400; k++) { const x0 = 60 + (k*5.83) % (G.WW - 120), p = { x: x0, y: G.floorAt(x0) - 1, a: k % 2 ? 0 : Math.PI, v: 0, len: 0.2 + (k % 7)*1.5, dash: 1, stun: 0, rest: 0 }; for (let t = 0; t < 200; t++) { const y0 = p.y; G.swim(p, { ax: k % 2 ? 1 : -1, ay: 0.35, dash: t % 40 < 20 }, G.TICK); if (p.y > G.floorAt(p.x) - p.len*0.2 - 0.1) bad++; jump = Math.max(jump, y0 - p.y); } }
  ok(bad === 0, 'inside the seabed ' + bad + ' times'); ok(jump < 1.5, 'thrown upwards by ' + jump.toFixed(2) + ' m in a tick'); console.log('biggest lift in one tick:', jump.toFixed(2), 'm'); }
// the robot: go for the nearest thing it can swallow, run from what hunts it
function robot(O, p, skill) { let best = null, bd = 1e9, fx = 0, fy = 0, fear = 0; for (const n of p.near) { if (n.gone) continue; const d = Math.hypot(n.x - p.x, n.y - p.y) || 0.01, S = G.SPECIES[n.sp];
    if (G.canEat(p.len, n.sp, n.len, n.puff > 0)) { const w = d/(n.len**1.2); if (w < bd && d < G.viewH(p.len)*0.9) { bd = w; best = n; } }
    else if ((S.kind === 'pred' && n.len*G.EAT >= p.len) || S.kind === 'jelly' || (S.kind === 'puffer' && n.puff > 0)) { const hunting = n.mode === 2 && n.tg === p, r = S.kind === 'pred' ? (hunting ? 4 + n.len*2 : 1.2 + n.len*1.1) + p.len : n.len*0.8 + p.len; if (d < r*skill) { fx += (p.x - n.x)/d*(r/d); fy += (p.y - n.y)/d*(r/d); fear = Math.max(fear, hunting ? 1 : 0.4); } } }
  let ax = 0, ay = 0; if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y) || 1; ax = (best.x - p.x)/d; ay = (best.y - p.y)/d; } else { ax = Math.cos(O.tick*0.01); ay = Math.sin(O.tick*0.023)*0.5; }
  const east = G.WW*Math.min(0.75, 0.1 + p.stage*0.035); if (p.stage >= 6 && p.x < east) { if (best && best.x < p.x) { ax = 1; ay = 0; } else { ax += 0.9; const m = Math.hypot(ax, ay); ax /= m; ay /= m; } }   // big prey lives further out to sea
  if (p.len < 3 && p.y > G.floorAt(p.x) - 2.5 - p.len) ay = Math.min(ay, -0.6);   // small ones keep off the seabed: urchins, worms and anemones live there
  if (fear) { const m = Math.hypot(fx, fy) || 1; ax = ax*0.4 + fx/m*1.2; ay = ay*0.4 + fy/m*1.2; } O.order(p, O.tick, ax, ay, fear > 0.5 || (best && Math.hypot(best.x - p.x, best.y - p.y) < p.len*3 && p.dash > 0.6)); }
for (const skill of [1, 0.55]) { G.seed(7); const O = new G.Ocean(), p = O.join('a', 'A'); p.asp = 0.5; const at = [0], first = [0]; let deaths = 0, hurts = 0, maxN = 0, ms = 0; const t0 = Date.now();
  for (let t = 0; t < 20*60*30 && p.stage < G.STAGES.length - 1; t++) { robot(O, p, skill); O.step(); maxN = Math.max(maxN, O.N.length); for (const e of p.ev) { if (e[0] === 3) { at[e[1]] = t/20; if (first[e[1]] == null) first[e[1]] = t/20; } if (e[0] === 2) hurts++; } p.ev.length = 0;
    if (!p.alive && p.dead > 2) { deaths++; O.rise(p, Math.max(0, p.stage - 1)); } }
  ms = Date.now() - t0; console.log('skill', skill, 'top after', (O.tick/20/60).toFixed(1), 'min · hurts', hurts, 'deaths', deaths, '· most creatures', maxN, '· cpu', (ms/O.tick).toFixed(3), 'ms/tick');
  console.log('   rungs first reached at, s:', first.map((v) => Math.round(v)).join(' '));
  if (skill === 0.55) { ok(p.stage >= 7, 'the bold robot climbed at least seven rungs in half an hour: ' + p.stage); ok((first[4] || 1e9) > 25, 'not too fast: rung 4 at ' + first[4]); ok(maxN < 600, 'a lone player keeps the sea small: ' + maxN); } }
// many players: the sea stays within bounds and a tick stays cheap
{ const O = new G.Ocean(), ps = []; for (let i = 0; i < 16; i++) { const p = O.join('p' + i, 'P' + i); p.asp = i % 2 ? 0.5 : 1.8; ps.push(p); } const t0 = Date.now(); let bytes = 0;
  for (let t = 0; t < 20*90; t++) { for (const p of ps) { robot(O, p, 1); if (!p.alive && p.dead > 2) O.rise(p, Math.max(0, p.stage - 1)); } O.step(); if (t % 2 === 0) for (const p of ps) bytes += O.look(p).byteLength; }
  const ms = (Date.now() - t0)/O.tick; console.log('16 players: creatures', O.N.length, '· cpu', ms.toFixed(3), 'ms/tick ·', Math.round(bytes/16/90/1024*10)/10, 'kB/s each · stages', ps.map((p) => p.stage).join('')); ok(ms < 4, 'a tick is cheap'); ok(O.N.length <= G.MAXN, 'bounded'); }
console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
