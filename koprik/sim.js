// «Ko'prik» (bridge): the rules of the puzzle. A gap, a train that has to cross it, and a bridge put together from a few
// kinds of members within a budget. Nothing here knows about the screen: a bridge is a list of members between points of
// a grid, a test of it is a state and advance(state, seconds). The same file runs in the page and in the tests that prove
// every crossing can be bridged within its budget.
// Lengths are in cells of the grid, y grows upward, time in seconds. The left bank ends at (0, 0), the right one at (gap, rise).
export const VERSION = '0.1';
export const G = 6, H = 1/960, WHEEL = 0.25, SPEED = 1.5;
// What a bridge is made of. cost and mass — per cell of length; ea — stiffness; str — the force it breaks at;
// max — the longest piece; road — the train rides on it; rope — holds only when pulled.
export const MATS = {
  r: { name: 'Настил', cost: 220, mass: 4, ea: 60000, str: 520, max: 2.3, road: true },
  w: { name: 'Дерево', cost: 130, mass: 2, ea: 45000, str: 520, max: 2.3 },
  s: { name: 'Сталь', cost: 340, mass: 3.5, ea: 130000, str: 1250, max: 2.9 },
  c: { name: 'Трос', cost: 110, mass: 0.4, ea: 50000, str: 800, max: 5.2, rope: true },
};
// A crossing: gap — how wide; rise — how much higher the far bank is; cars — the length of the train; anchors — rock and piers
// that hold fast besides the two banks; mats — what may be built with; area — the building site [x0, y0, x1, y1];
// budget — what may be spent; par — what a plain sound bridge costs (the tests build it): spend less for more stars.
export const LEVELS = [
  { name: 'Ручей', gap: 4, cars: 2, anchors: [[0, -2], [4, -2]], mats: 'rw', area: [0, -3, 4, 2], par: 1860, budget: 2300 },
  { name: 'Овраг', gap: 6, cars: 2, anchors: [[0, -2], [6, -2]], mats: 'rw', area: [0, -3, 6, 2], par: 2920, budget: 3600 },
  { name: 'Каньон', gap: 8, cars: 2, anchors: [[0, -3], [8, -3]], mats: 'rw', area: [0, -4, 8, 2], par: 4860, budget: 5900 },
  { name: 'Опора', gap: 12, cars: 2, anchors: [[6, -2]], mats: 'rws', area: [0, -3, 12, 2], par: 8100, budget: 9800 },
  { name: 'Подъём', gap: 6, rise: 1, cars: 2, anchors: [[0, -2], [6, -1]], mats: 'rws', area: [0, -3, 6, 3], par: 3470, budget: 4200 },
  { name: 'Ванты', gap: 8, cars: 2, anchors: [[0, 3], [8, 3]], mats: 'rwsc', area: [0, -3, 8, 4], par: 3660, budget: 4400 },
  { name: 'Тяжёлый состав', gap: 8, cars: 4, anchors: [[0, -3], [8, -3]], mats: 'rwsc', area: [0, -4, 8, 2], par: 9880, budget: 11900 },
  { name: 'Большая вода', gap: 12, cars: 3, anchors: [[4, -3], [8, -3]], mats: 'rwsc', area: [0, -4, 12, 2], par: 8140, budget: 9800 },
];
// how well it was done: one star for getting the train across, two for doing it at par, three for well under
export const stars = (L, spent) => spent <= L.par*0.9 ? 3 : spent <= L.par*1.02 ? 2 : 1;
export const len = (b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
export const price = (b) => Math.round(MATS[b.t].cost*len(b)/10)*10;
export const cost = (beams) => beams.reduce((n, b) => n + price(b), 0);
const key = (p) => p[0] + ',' + p[1];
// the points that hold fast: the ends of the banks and the rock the level gives
export const anchors = (L) => [[0, 0], [L.gap, L.rise || 0]].concat(L.anchors || []);
// may this member be put: on the grid, inside the building site, not too long, not twice
export function canAdd(L, beams, b) { const m = MATS[b.t], l = len(b), A = L.area; if (!m || l < 0.5 || l > m.max + 1e-6) return false;
  for (const p of [b.a, b.b]) if (p[0] !== Math.round(p[0]) || p[1] !== Math.round(p[1]) || p[0] < A[0] || p[0] > A[2] || p[1] < A[1] || p[1] > A[3]) return false;
  return !beams.some((o) => (key(o.a) === key(b.a) && key(o.b) === key(b.b)) || (key(o.a) === key(b.b) && key(o.b) === key(b.a))); }

// a test of the bridge: the structure as points and springs, the train on the left bank
export function build(L, beams) {
  const idx = new Map(), nodes = [], node = (p) => { const k = key(p); if (!idx.has(k)) { idx.set(k, nodes.length); nodes.push({ x: p[0], y: p[1], vx: 0, vy: 0, m: 0.6, fix: false }); } return idx.get(k); };
  for (const p of anchors(L)) nodes[node(p)].fix = true;
  const bs = beams.map((b) => { const m = MATS[b.t], a = node(b.a), c = node(b.b), l = len(b); nodes[a].m += m.mass*l/2; nodes[c].m += m.mass*l/2; return { a, b: c, l, k: m.ea/l, t: b.t, str: m.str, road: !!m.road, rope: !!m.rope, f: 0, load: 0, broken: false }; });
  for (const b of bs) b.c = 0.25*2*Math.sqrt(b.k*Math.min(nodes[b.a].m, nodes[b.b].m));
  // the train: every car two wheels under a stiff body, the cars coupled; the first one is the engine
  const wheels = [], links = [], rise = L.rise || 0; let x = -0.9;
  for (let i = 0; i < (L.cars || 2); i++) { const base = i ? 1.0 : 1.2, m = i ? 9 : 15, f = wheels.length; wheels.push({ x, y: WHEEL, vx: 0, vy: 0, m, car: i, on: false }, { x: x - base, y: WHEEL, vx: 0, vy: 0, m, car: i, on: false }); links.push({ a: f, b: f + 1, l: base, k: 90000 }); if (i) links.push({ a: f - 1, b: f, l: 0.55, k: 40000 }); x -= base + 0.55; }
  return { L, nodes, beams: bs, wheels, links, ground: [[-60, 0, 0, 0], [L.gap, rise, L.gap + 60, rise]], t: 0, acc: 0, done: false, won: false, why: '', broke: 0, ev: [] };
}
function substep(S) {
  const N = S.nodes, W = S.wheels, go = S.t > 1.2;       // (the bridge first settles under its own weight, then the train sets off)
  // (its weight comes onto the bridge gradually, as if it were lowered into place, not dropped)
  const lower = S.t < 0.9 ? S.t/0.9 : 1, calm = S.t < 1.1 ? 0.994 : 0.9996;
  for (const n of N) { n.fx = 0; n.fy = -n.m*G*lower; } for (const w of W) { w.fx = 0; w.fy = -w.m*G; w.on = false; }
  for (const b of S.beams) { if (b.broken) continue; const p = N[b.a], q = N[b.b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-9, ux = dx/d, uy = dy/d; let f = b.k*(d - b.l);
    if (b.rope && f < 0) { b.f = 0; continue; } f += b.c*((q.vx - p.vx)*ux + (q.vy - p.vy)*uy); b.f = f; const a = Math.abs(f)/b.str; if (a > b.load) b.load = a;
    if (a > 1 && S.t > 0.05) { b.broken = true; S.broke++; S.ev.push(['break', (p.x + q.x)/2, (p.y + q.y)/2, b.t]); continue; }
    p.fx += f*ux; p.fy += f*uy; q.fx -= f*ux; q.fy -= f*uy; }
  for (const l of S.links) { const p = W[l.a], q = W[l.b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-9, ux = dx/d, uy = dy/d, f = l.k*(d - l.l) + 160*((q.vx - p.vx)*ux + (q.vy - p.vy)*uy); p.fx += f*ux; p.fy += f*uy; q.fx -= f*ux; q.fy -= f*uy; }
  // wheels on the road: on the banks and on the members that are a deck; what a wheel presses with goes into the two ends of the member
  const press = (w, x1, y1, x2, y2, p, q) => { const dx = x2 - x1, dy = y2 - y1, l2 = dx*dx + dy*dy; let u = ((w.x - x1)*dx + (w.y - y1)*dy)/l2; u = u < 0 ? 0 : u > 1 ? 1 : u; let nx = w.x - x1 - dx*u, ny = w.y - y1 - dy*u; const d = Math.hypot(nx, ny); if (d >= WHEEL || d < 1e-9) return; nx /= d; ny /= d; if (ny < 0.2) return;
    const vn = w.vx*nx + w.vy*ny, f = Math.max(0, 70000*(WHEEL - d) - 420*vn); w.fx += f*nx; w.fy += f*ny; w.on = true; if (p && !p.fix) { p.fx -= f*nx*(1 - u); p.fy -= f*ny*(1 - u); } if (q && !q.fix) { q.fx -= f*nx*u; q.fy -= f*ny*u; }
    // every wheel is driven: along the road, as hard as its grip allows, toward the speed of the train
    if (go) { const tx = ny, ty = -nx, vt = w.vx*tx + w.vy*ty, want = Math.max(-0.9*f, Math.min(0.9*f, (SPEED - vt)*w.m*14)); w.fx += want*tx; w.fy += want*ty; } };
  for (const w of W) { for (const g of S.ground) if (w.x > g[0] - 1 && w.x < g[2] + 1) press(w, g[0], g[1], g[2], g[3], null, null);
    for (const b of S.beams) if (b.road && !b.broken) { const p = N[b.a], q = N[b.b]; if (w.x > Math.min(p.x, q.x) - 0.5 && w.x < Math.max(p.x, q.x) + 0.5) press(w, p.x, p.y, q.x, q.y, p, q); } }
  for (const n of N) { if (n.fix) continue; n.vx = (n.vx + n.fx/n.m*H)*calm; n.vy = (n.vy + n.fy/n.m*H)*calm; n.x += n.vx*H; n.y += n.vy*H; }
  for (const w of W) { w.vx = (w.vx + w.fx/w.m*H)*0.9998; w.vy = (w.vy + w.fy/w.m*H)*0.9998; w.x += w.vx*H; w.y += w.vy*H; }
  S.t += H; const L = S.L, low = Math.min(0, L.rise || 0) - 2.2;
  if (W.every((w) => w.x > L.gap + 0.6)) { S.done = true; S.won = true; S.ev.push(['win']); }
  else if (W.some((w) => w.y < low)) { S.done = true; S.why = 'fell'; S.ev.push(['fail', 'fell']); }
  else if (S.t > 14 + L.gap*2.2) { S.done = true; S.why = 'stuck'; S.ev.push(['fail', 'stuck']); }
}
export function advance(S, secs) { S.acc += secs; let n = 0; while (S.acc >= H && !S.done && n++ < 4000) { S.acc -= H; substep(S); } if (n >= 4000) S.acc = 0; }
// a whole test at once, for the tests: the state at the end
export function test(L, beams) { const S = build(L, beams); while (!S.done) advance(S, 0.25); return S; }
