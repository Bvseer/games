// Makes the crossings of «Ko'prik». A crossing is a gap, a train, some rock to hold on to and a building site; for each one
// drawn here a number of plain sound bridges are tried on the game's own physics, and the cheapest that carries the train is
// kept as the proof that it can be done and as the measure of its budget. The crossings are then put in order of what
// that bridge costs — each dearer to cross than the one before — and the further, the less the budget leaves to spare.
// Run: node tools/koprik_levels.mjs — writes koprik/levels.js and test/koprik.refs.mjs.
import * as F from '../koprik/sim.js';
import fs from 'fs';
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; }; };
const B = (a, b, t) => ({ a, b, t }), dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
// the plain bridges to try: a deck in pieces of two cells, following the rise; a truss under it or over it, one or two cells
// deep; struts from the rock to the nearest joints; cables from the pylons
function designs(L) { const n = L.gap/2, rise = L.rise || 0, hy = (i) => Math.round(rise*i/n), deck = [], dn = []; for (let i = 0; i <= n; i++) dn.push([i*2, hy(i)]); for (let i = 0; i < n; i++) deck.push(B(dn[i], dn[i + 1], 'r'));
  const bankY = (p) => p[0] <= 0 ? 0 : rise, rock = (L.anchors || []).filter((p) => p[1] <= bankY(p)), pyl = (L.anchors || []).filter((p) => p[1] > bankY(p)), out = [];
  for (const mat of 'ws') { if (!L.mats.includes(mat)) continue; const mx = F.MATS[mat].max;
    for (const [side, d] of [[-1, 1], [-1, 2], [1, 1], [1, 2], [0, 0]]) { const bs = deck.slice(), tn = [];
      if (side) { for (let i = 0; i < n; i++) tn.push([i*2 + 1, side < 0 ? Math.min(hy(i), hy(i + 1)) - d : Math.max(hy(i), hy(i + 1)) + d]); for (let i = 0; i < n; i++) { bs.push(B(dn[i], tn[i], mat), B(tn[i], dn[i + 1], mat)); if (i) bs.push(B(tn[i - 1], tn[i], mat)); } }
      for (const ties of [0, 1, 2]) { const all = bs.slice(); if (ties) { if (!rock.length) continue; const tm = ties === 2 ? 's' : mat; if (ties === 2 && (mat === 's' || !L.mats.includes('s'))) continue;
          for (const a of rock) { const near = tn.concat(dn.slice(1, -1)).filter((p) => dist(p, a) > 0.5 && dist(p, a) <= F.MATS[tm].max + 1e-6).sort((p, q) => dist(p, a) - dist(q, a)).slice(0, 3); for (const p of near) all.push(B(a, p, tm)); } }
        for (const stay of pyl.length && L.mats.includes('c') ? [0, 1] : [0]) { const fin = all.slice(); if (stay) for (const a of pyl) { const near = dn.slice(1, -1).filter((p) => dist(p, a) <= 5.2).sort((p, q) => dist(p, a) - dist(q, a)).slice(0, 3); for (const p of near) fin.push(B(a, p, 'c')); }
          const laid = []; if (fin.every((b) => { const fine = F.canAdd(L, laid, b); laid.push(b); return fine; })) out.push(fin); } } } }
  return out; }
function solve(L) { let best = null; for (const bs of designs(L).sort((a, b) => F.cost(a) - F.cost(b))) { if (best && F.cost(bs) >= F.cost(best)) break; const S = F.test(L, bs); if (S.won && S.broke === 0 && Math.max(...S.beams.map((b) => b.load)) < 0.97) { best = bs; break; } } return best; }
// the crossings to try: every kind of site, wider and wider, the train longer and longer
const r = rng(7), specs = [], pick = (a) => a[Math.floor(r()*a.length)];
for (let k = 0; k < 420; k++) { const gap = pick([4, 6, 6, 8, 8, 10, 10, 12, 12, 14, 16]), cars = pick(gap <= 6 ? [2, 2, 3] : [2, 3, 3, 4, 5]), rise = gap >= 6 && r() < 0.3 ? pick([1, -1, 2, -2].filter((v) => Math.abs(v) <= gap/4)) : 0, kind = pick(['bare', 'rock', 'rock', 'pier', 'pier', 'piers', 'pylons', 'flood', 'floodpyl']);
  const L = { gap, cars, anchors: [], mats: 'rwsc', kind }; if (rise) L.rise = rise; const lowBank = Math.min(0, rise);
  if (kind === 'rock') { const d = pick([2, 3]); L.anchors = [[0, -d], [gap, rise - d]]; } else if (kind === 'pier') { if (gap < 8) continue; const x = 2*Math.round(gap/4) + pick([-2, 0, 0, 2]); L.anchors = [[x, lowBank - pick([1, 2, 3])]]; } else if (kind === 'piers') { if (gap < 12) continue; const a = 2*Math.round(gap/6), d = pick([2, 3]); L.anchors = [[a, lowBank - d], [gap - a, lowBank - d]]; }
  else if (kind === 'pylons' || kind === 'floodpyl') { if (gap < 8 || gap > 12) continue; const h = pick([3, 4]); L.anchors = [[0, h], [gap, rise + h]]; }
  const flood = kind.startsWith('flood'); L.area = [0, flood ? lowBank : Math.min(lowBank - 3, ...L.anchors.map((a) => a[1] - 1)), gap, Math.max(Math.max(0, rise) + 3, ...L.anchors.map((a) => a[1] + 1))]; if (flood) L.flood = true;
  specs.push(L); }
const seen = new Set(), pool = [];
for (const L of specs) { const sig = JSON.stringify([L.gap, L.cars, L.rise || 0, L.anchors, L.flood || 0]); if (seen.has(sig)) continue; seen.add(sig); const ref = solve(L); if (!ref) continue; if (F.test(L, ref.filter((b) => b.t === 'r')).won) continue; pool.push({ L, ref, par: F.cost(ref) }); }
pool.sort((a, b) => a.par - b.par);
// Forty of them, taken evenly along the whole range of cost, each dearer than the last; no two of a kind in a row where
// that can be helped. The first two are the plainest there are: a small gap, a short train, rock to lean on.
const WANT = 40, chosen = []; let lastPar = 0, lastKind = '';
for (const g of [4, 6]) { const p = pool.find((q) => !q.used && q.L.gap === g && q.L.cars === 2 && q.L.kind === 'rock' && !q.L.rise); if (p) { p.used = true; p.first = true; chosen.push(p); lastPar = p.par; lastKind = 'rock'; } }
// (what is new comes in by turns: the first eight are level crossings with rock or a pier and a short train; then high
// water and pylons; a far bank that is higher or lower only after sixteen)
const plain = (p) => !p.L.rise && ['rock', 'bare', 'pier'].includes(p.L.kind) && p.L.cars <= 3, fits = (p, n) => n < 8 ? plain(p) : n < 16 ? !p.L.rise : true;
const rest = pool.filter((p) => !p.used && p.par > lastPar), left = WANT - chosen.length;
for (let i = 0; i < left; i++) { const at = Math.round((i + 0.5)*rest.length/left), n = chosen.length, win = rest.slice(Math.max(0, at - 4), at + 4).filter((p) => !p.used && p.par > lastPar && fits(p, n)); const more = win.length ? win : rest.filter((p) => !p.used && p.par > lastPar && fits(p, n)).slice(0, 3); if (!more.length) break; const p = more.find((q) => q.L.kind !== lastKind) || more[0]; p.used = true; chosen.push(p); lastPar = p.par; lastKind = p.L.kind; }
const NAME = { bare: 'Ущелье', rock: 'Скальные упоры', pier: 'Опора', piers: 'Две опоры', pylons: 'Ванты', flood: 'Паводок', floodpyl: 'Паводок с вышками' };
chosen.forEach((p, i) => { const L = p.L, slack = 1.3 - 0.2*i/(chosen.length - 1); L.name = i === 0 ? 'Ручей, 16 м' : i === 1 ? 'Овраг, 24 м' : ((L.rise || 0) > 0 && L.kind === 'bare' ? 'Подъём' : (L.rise || 0) < 0 && L.kind === 'bare' ? 'Спуск' : NAME[L.kind]) + ', ' + L.gap*4 + ' м'; L.par = p.par; L.budget = Math.ceil(p.par*slack/100)*100;
  // what may be built with comes in one thing at a time: timber, then steel, then cable
  const need = new Set(p.ref.map((b) => b.t)); L.mats = i < 2 && !need.has('s') && !need.has('c') ? 'rw' : i < 5 && !need.has('c') ? 'rws' : 'rwsc'; });
const js = (v) => JSON.stringify(v).replace(/"/g, "'").replace(/,/g, ', ').replace(/:/g, ': ');
const order = ['name', 'gap', 'rise', 'cars', 'anchors', 'flood', 'mats', 'area', 'par', 'budget'], line = (L) => '  { ' + order.filter((k) => L[k] !== undefined && !(k === 'anchors' && !L.anchors.length)).map((k) => k + ': ' + js(L[k])).join(', ') + ' },';
fs.writeFileSync(new URL('../koprik/levels.js', import.meta.url), "// The crossings of «Ko'prik», made by tools/koprik_levels.mjs (do not edit by hand: run the tool again).\nexport const CROSSINGS = [\n" + chosen.map((p) => line(p.L).replace(/,  (\d)/g, ', $1')).join('\n') + '\n];\n');
fs.writeFileSync(new URL('../test/koprik.refs.mjs', import.meta.url), "// A plain sound bridge for each crossing of «Ko'prik», as [x1, y1, x2, y2, material]; made together with them by tools/koprik_levels.mjs.\nexport const REF = [\n" + chosen.map((p) => '  ' + js(p.ref.map((b) => [b.a[0], b.a[1], b.b[0], b.b[1], b.t])) + ',').join('\n') + '\n];\n');
console.log('tried', specs.length, 'sites,', pool.length, 'can be bridged;', chosen.length, 'kept | par', chosen.map((p) => p.par).join(' '), '\n' + chosen.map((p, i) => (i + 1) + ' ' + p.L.name + ' ×' + p.L.cars).join(' | '));
