// «Ko'prik»: every crossing can be bridged within its budget, a bare deck never holds, and the test of a bridge is repeatable
import * as F from '../koprik/sim.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
// a plain sound bridge for each crossing, as [x1, y1, x2, y2, material]
const REF = [
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [0, 0, 1, -1, 'w'], [1, -1, 2, 0, 'w'], [2, 0, 3, -1, 'w'], [3, -1, 4, 0, 'w'], [1, -1, 3, -1, 'w']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [0, 0, 1, -1, 'w'], [1, -1, 2, 0, 'w'], [2, 0, 3, -1, 'w'], [3, -1, 4, 0, 'w'], [1, -1, 3, -1, 'w'], [4, 0, 5, -1, 'w'], [5, -1, 6, 0, 'w'], [3, -1, 5, -1, 'w']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [6, 0, 8, 0, 'r'], [0, 0, 1, -2, 'w'], [1, -2, 2, 0, 'w'], [2, 0, 3, -2, 'w'], [3, -2, 4, 0, 'w'], [1, -2, 3, -2, 'w'], [4, 0, 5, -2, 'w'], [5, -2, 6, 0, 'w'], [3, -2, 5, -2, 'w'], [6, 0, 7, -2, 'w'], [7, -2, 8, 0, 'w'], [5, -2, 7, -2, 'w']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [0, 0, 1, -2, 'w'], [1, -2, 2, 0, 'w'], [2, 0, 3, -2, 'w'], [3, -2, 4, 0, 'w'], [1, -2, 3, -2, 'w'], [4, 0, 5, -2, 'w'], [5, -2, 6, 0, 'w'], [3, -2, 5, -2, 'w'], [6, 0, 8, 0, 'r'], [8, 0, 10, 0, 'r'], [10, 0, 12, 0, 'r'], [6, 0, 7, -2, 'w'], [7, -2, 8, 0, 'w'], [8, 0, 9, -2, 'w'], [9, -2, 10, 0, 'w'], [7, -2, 9, -2, 'w'], [10, 0, 11, -2, 'w'], [11, -2, 12, 0, 'w'], [9, -2, 11, -2, 'w'], [6, -2, 6, 0, 's'], [5, -2, 6, -2, 'w'], [6, -2, 7, -2, 'w']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 1, 'r'], [4, 1, 6, 1, 'r'], [0, 0, 1, -1, 'w'], [1, -1, 2, 0, 'w'], [2, 0, 3, -1, 'w'], [3, -1, 4, 1, 'w'], [4, 1, 5, 0, 'w'], [5, 0, 6, 1, 'w'], [1, -1, 3, -1, 'w'], [3, -1, 5, 0, 'w'], [0, -2, 1, -1, 'w'], [6, -1, 5, 0, 'w']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [6, 0, 8, 0, 'r'], [0, 3, 2, 0, 'c'], [0, 3, 4, 0, 'c'], [8, 3, 6, 0, 'c'], [8, 3, 4, 0, 'c']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [6, 0, 8, 0, 'r'], [0, 0, 1, -2, 's'], [1, -2, 2, 0, 's'], [2, 0, 3, -2, 's'], [3, -2, 4, 0, 's'], [1, -2, 3, -2, 's'], [4, 0, 5, -2, 's'], [5, -2, 6, 0, 's'], [3, -2, 5, -2, 's'], [6, 0, 7, -2, 's'], [7, -2, 8, 0, 's'], [5, -2, 7, -2, 's']],
  [[0, 0, 2, 0, 'r'], [2, 0, 4, 0, 'r'], [4, 0, 6, 0, 'r'], [6, 0, 8, 0, 'r'], [8, 0, 10, 0, 'r'], [10, 0, 12, 0, 'r'], [0, 0, 1, -2, 'w'], [1, -2, 2, 0, 'w'], [2, 0, 3, -2, 'w'], [3, -2, 4, 0, 'w'], [1, -2, 3, -2, 'w'], [4, 0, 5, -2, 'w'], [5, -2, 6, 0, 'w'], [3, -2, 5, -2, 'w'], [6, 0, 7, -2, 'w'], [7, -2, 8, 0, 'w'], [5, -2, 7, -2, 'w'], [8, 0, 9, -2, 'w'], [9, -2, 10, 0, 'w'], [7, -2, 9, -2, 'w'], [10, 0, 11, -2, 'w'], [11, -2, 12, 0, 'w'], [9, -2, 11, -2, 'w'], [4, -3, 3, -2, 'w'], [4, -3, 5, -2, 'w'], [8, -3, 7, -2, 'w'], [8, -3, 9, -2, 'w']],
].map((r) => r.map((b) => ({ a: [b[0], b[1]], b: [b[2], b[3]], t: b[4] })));
ok(F.LEVELS.length === REF.length && REF.length >= 8, 'a bridge for every crossing');
F.LEVELS.forEach((L, i) => { const bs = REF[i], S = F.test(L, bs), spent = F.cost(bs), bare = F.test(L, bs.filter((b) => b.t === 'r')), none = F.test(L, []);
  ok(S.won && S.broke === 0, (i + 1) + ' «' + L.name + '»: the train crosses and nothing breaks: ' + (S.won ? 'crossed' : S.why) + ', broke ' + S.broke);
  ok(spent === L.par && spent <= L.budget && L.budget <= spent*1.25, (i + 1) + ': it fits the budget, with a little to spare: ' + spent + ' of ' + L.budget);
  const laid = []; ok(bs.every((b) => { const fine = F.canAdd(L, laid, b) && L.mats.includes(b.t); laid.push(b); return fine; }), (i + 1) + ': every member of it may be put, and is of a material the crossing allows');
  ok(!bare.won && !none.won, (i + 1) + ': a bare deck does not hold, and no bridge is no crossing');
  ok(F.stars(L, spent) === 2 && F.stars(L, L.budget) === 1 && F.stars(L, spent*0.85) === 3, (i + 1) + ': stars for spending less'); });
{ const a = F.test(F.LEVELS[2], REF[2]), b = F.test(F.LEVELS[2], REF[2]); ok(a.t === b.t && a.wheels[0].x === b.wheels[0].x, 'a test is repeatable'); }
{ const L = F.LEVELS[0]; ok(!F.canAdd(L, [], { a: [0, 0], b: [3, 0], t: 'r' }) && !F.canAdd(L, [], { a: [0, 0], b: [0.5, 0], t: 'r' }) && !F.canAdd(L, [{ a: [0, 0], b: [2, 0], t: 'r' }], { a: [2, 0], b: [0, 0], t: 'w' }) && !F.canAdd(L, [], { a: [0, 0], b: [0, 9], t: 'w' }), 'too long, off the grid, twice in one place, outside the site: not allowed'); ok(F.price({ a: [0, 0], b: [2, 0], t: 'r' }) === 440, 'a piece costs by its length'); }
{ const t0 = performance.now(); F.test(F.LEVELS[7], REF[7]); const ms = performance.now() - t0; ok(ms < 1500, 'the longest test is quick to compute: ' + ms.toFixed(0) + ' ms for ' + (14 + 12*2.2).toFixed(0) + ' s of it at most'); }
console.log(fails ? fails + ' FAILED' : 'koprik ok'); if (fails) process.exitCode = 1;
