// «Ko'prik»: every crossing can be bridged within its budget, a bare deck never holds, each crossing is dearer than the last
import * as F from '../koprik/sim.js';
import { REF as RAW } from './koprik.refs.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const REF = RAW.map((r) => r.map((b) => ({ a: [b[0], b[1]], b: [b[2], b[3]], t: b[4] })));
ok(F.LEVELS.length === REF.length && REF.length === 40, 'forty crossings, a bridge for every one');
F.LEVELS.forEach((L, i) => { const bs = REF[i], S = F.test(L, bs), spent = F.cost(bs), bare = F.test(L, bs.filter((b) => b.t === 'r'));
  ok(S.won && S.broke === 0, (i + 1) + ' «' + L.name + '»: the train crosses and nothing breaks: ' + (S.won ? 'crossed' : S.why) + ', broke ' + S.broke);
  ok(spent === L.par && spent <= L.budget && L.budget <= spent*1.31 + 100, (i + 1) + ': it fits the budget, with a little to spare: ' + spent + ' of ' + L.budget);
  const laid = []; ok(bs.every((b) => { const fine = F.canAdd(L, laid, b) && L.mats.includes(b.t); laid.push(b); return fine; }), (i + 1) + ': every member of it may be put, and is of a material the crossing allows');
  ok(!bare.won, (i + 1) + ': a bare deck does not hold');
  ok(F.stars(L, spent) === 3 && F.stars(L, L.budget) <= 2 && F.stars(L, spent + 10) === 2, (i + 1) + ': marks for spending less');
  if (i) ok(L.par > F.LEVELS[i - 1].par, (i + 1) + ': dearer to cross than the one before: ' + L.par + ' after ' + F.LEVELS[i - 1].par); });
// the further, the less the budget leaves to spare
{ const spare = (a, b) => F.LEVELS.slice(a, b).reduce((n, L) => n + L.budget/L.par, 0)/(b - a); ok(spare(30, 40) < spare(0, 10) - 0.08, 'the last crossings leave less to spare: ' + spare(30, 40).toFixed(2) + ' against ' + spare(0, 10).toFixed(2)); }
ok(!F.test(F.LEVELS[0], []).won, 'no bridge is no crossing');
{ const a = F.test(F.LEVELS[2], REF[2]), b = F.test(F.LEVELS[2], REF[2]); ok(a.t === b.t && a.wheels[0].x === b.wheels[0].x, 'a test is repeatable'); }
{ const L = F.LEVELS[0]; ok(!F.canAdd(L, [], { a: [0, 0], b: [3, 0], t: 'r' }) && !F.canAdd(L, [], { a: [0, 0], b: [0.5, 0], t: 'r' }) && !F.canAdd(L, [{ a: [0, 0], b: [2, 0], t: 'r' }], { a: [2, 0], b: [0, 0], t: 'w' }) && !F.canAdd(L, [], { a: [0, 0], b: [0, 9], t: 'w' }), 'too long, off the grid, twice in one place, outside the site: not allowed'); ok(F.price({ a: [0, 0], b: [2, 0], t: 'r' }) === 440, 'a piece costs by its length'); }
{ const t0 = performance.now(); F.test(F.LEVELS[39], REF[39]); const ms = performance.now() - t0; ok(ms < 2500, 'the longest test is quick to compute: ' + ms.toFixed(0) + ' ms'); }
console.log(fails ? fails + ' FAILED' : 'koprik ok'); if (fails) process.exitCode = 1;
