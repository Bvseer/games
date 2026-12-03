// «Siyoh»: every level can be finished with all three stars within its ink, and none finishes by itself
import * as F from '../siyoh/sim.js';
import { MORE_REF } from './siyoh.refs.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
// a solution for each level: the lines a player could draw
const REF = [
  [[[8, 36], [86, 128]]],
  [[[37, 58.5], [63, 70.5]]],
  [[[6, 44], [58, 57]]],
  [[[6, 32], [36, 76]]],
  [[[3, 54], [76, 132]]],
  [[[3, 36], [12, 64], [24, 80], [38, 79]], [[63, 104], [98, 114]]],
  [[[48, 112], [62, 107], [68, 94]]],
  [[[4, 28], [86, 140]]],
  [[[3, 82], [3, 132]]],
  [[[3, 28], [22, 58]]],
].concat(MORE_REF);
ok(F.LEVELS.length === REF.length && F.LEVELS.length === 50, 'fifty sheets, a solution for every one');
// the further, the harder: more lines are needed and less ink is to spare
{ const lines = (a, b) => REF.slice(a, b).reduce((n, r) => n + r.length, 0)/(b - a), spare = (a, b) => F.LEVELS.slice(a, b).reduce((n, L, i) => n + L.ink/REF[a + i].reduce((q, s) => q + F.strokeLen(s), 0), 0)/(b - a);
  ok(lines(40, 50) > lines(10, 20) && spare(40, 50) < spare(10, 20) - 0.2, 'the last sheets need more lines (' + lines(40, 50).toFixed(1) + ' against ' + lines(10, 20).toFixed(1) + ') and leave less ink to spare (' + spare(40, 50).toFixed(2) + ' against ' + spare(10, 20).toFixed(2) + ')'); }
F.LEVELS.forEach((L, i) => { const ink = REF[i].reduce((a, s) => a + F.strokeLen(s), 0), S = F.play(L, REF[i], 25), none = F.play(L, [], 25);
  ok(S.won && S.got.every(Boolean), (i + 1) + ' «' + (L.name || '') + '» is finished with three stars: won ' + S.won + ', stars ' + S.got.filter(Boolean).length + ', ' + S.why);
  ok(ink <= L.ink && ink > L.ink*0.6, (i + 1) + ': the ink is enough but not plenty: ' + ink.toFixed(0) + ' of ' + L.ink);
  ok(!none.won, (i + 1) + ': with no line drawn the ball does not get there');
  ok(REF[i].every((s) => s.every((p) => F.canInk(L, p[0], p[1]))), (i + 1) + ': the solution keeps out of the places where ink does not hold');
  ok(L.stars.length === 3 && L.stars.every((s) => s[0] > 3 && s[0] < F.W - 3 && s[1] > 3 && s[1] < F.H - 3) && L.goal[0] > 4 && L.goal[0] < F.W - 4 && L.goal[1] < F.H - 4, (i + 1) + ': the stars and the cup are on the sheet'); });
// the same run twice goes the same way
{ const a = F.play(F.LEVELS[3], REF[3], 25), b = F.play(F.LEVELS[3], REF[3], 25); ok(a.x === b.x && a.y === b.y && a.t === b.t, 'a run is repeatable'); }
// a line drawn while the ball is on its way holds it too
{ const L = F.LEVELS[0], strokes = [], S = F.newRun(L, strokes); for (let i = 0; i < 60; i++) F.step(S); strokes.push(REF[0][0]); for (let i = 0; i < 240*20 && !S.done; i++) F.step(S); ok(S.won, 'a line added under way is ridden like any other'); }
ok(!F.canInk(F.LEVELS[5], 50, 50) && F.canInk(F.LEVELS[5], 10, 50), 'ink does not hold in the wet patch');
console.log(fails ? fails + ' FAILED' : 'siyoh ok'); if (fails) process.exitCode = 1;
