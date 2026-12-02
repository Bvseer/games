// «Махач»: the rules of the fight, what goes over the wire, and how bots fare against each other
import * as F from '../mahach/sim.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
// a fight already under way (past the "round one" pause), fighters standing d apart
const ring = (c0, c1, d) => { const S = F.newFight(c0 | 0, c1 | 0); while (S.ph === F.PH_INTRO) F.step(S, 0, 0); S.f[0].x = -(d || 0.75)/2; S.f[1].x = (d || 0.75)/2; return S; };
const run = (S, n, k0, k1) => { const ev = []; for (let i = 0; i < n; i++) { F.step(S, typeof k0 === 'function' ? k0(i) : (i ? k0 & ~(F.P | F.K | F.X) : k0), typeof k1 === 'function' ? k1(i) : k1 | 0); for (const e of S.ev) ev.push(e); } return ev; };
const tap = (k) => (i) => i === 0 ? k : 0, hold = (k) => () => k;

// a jab lands, hurts, stuns; a crouching one lets it pass overhead; a blocking one takes a scratch
{ let S = ring(1, 2); const hp = S.f[1].hp; let ev = run(S, 8, tap(F.P), 0); ok(S.f[1].hp < hp && S.f[1].st === F.HIT && ev.some((e) => e[0] === 1), 'a jab lands: ' + (hp - S.f[1].hp));
  S = ring(1, 2); run(S, 4, 0, hold(F.D)); run(S, 8, tap(F.P), hold(F.D)); ok(S.f[1].hp < F.CHARS[2].hp, 'crouching beforehand does not take the head out of its way');
  S = ring(1, 2); ev = run(S, 14, tap(F.K), hold(F.B)); { const lost = F.CHARS[2].hp - S.f[1].hp; ok(lost >= 4 && lost <= 8 && S.f[1].st === F.BLK && S.f[1].bk < 100 && ev.some((e) => e[0] === 2), 'a kick to the body taken on a high guard: half of it comes through, and the guard is worn: ' + lost + ', guard ' + S.f[1].bk); } }
// where a blow goes: a guard held standing covers head and body, held low — body and legs
{ const kick = (keys, guard, n) => { const T = ring(1, 2, 0.9); const hp = T.f[1].hp; const ev = run(T, n || 20, (i) => i === 0 ? keys : keys & ~(F.P | F.K), hold(guard)); return { T, lost: hp - T.f[1].hp, blocked: ev.some((e) => e[0] === 2), d: T.f[1] }; };
  let r = kick(F.D | F.K, F.B); ok(r.lost >= 6 && !r.blocked && r.d.lg > 0 && r.d.y === 0, 'a kick to the legs goes under a standing guard: ' + r.lost + ', legs ' + r.d.lg);
  r = kick(F.D | F.K, F.B | F.D); ok(r.blocked && r.d.lg === 0, 'and is checked by a low guard');
  r = kick(F.U | F.K, F.B | F.D); ok(r.lost >= 14 && !r.blocked && r.d.hd > 0, 'a kick to the head goes over a low guard: ' + r.lost + ', head ' + r.d.hd);
  r = kick(F.U | F.K, F.B); ok(r.blocked, 'and is stopped by a standing one');
  r = kick(F.K, F.B); ok(r.blocked, 'a kick to the body is stopped by a standing guard'); r = kick(F.K, F.B | F.D); ok(r.blocked, 'and by a low one');
  const T = ring(1, 2, 0.75); F.step(T, F.U | F.P, 0); ok(T.f[0].mv === F.CROSS, 'up and punch is the rear hand'); const U = ring(1, 2, 2); run(U, 30, hold(F.U), 0); ok(U.f[0].y === 0 && U.f[0].st === F.IDLE, 'nobody jumps any more'); }
// an uppercut launches; a throw takes a blocker; a chain of three
{ let S = ring(0, 1); const sta0 = S.f[1].sta; run(S, 16, (i) => i === 0 ? F.D | F.P : F.D, 0); ok(S.f[0].mv === F.HOOK && S.f[1].st === F.HIT && S.f[1].y === 0 && S.f[1].sta < sta0 - 5 && S.f[1].bd > 0, 'a hook to the body takes breath and stays in the body: breath ' + S.f[1].sta + ', body ' + S.f[1].bd);
  S = ring(0, 1, 0.6); run(S, 12, (i) => i === 0 ? F.B | F.P : 0, hold(F.B)); ok(S.f[1].st === F.FALL, 'a throw takes one who blocks');
  S = ring(1, 0, 0.7); const hp = S.f[1].hp; let combo = 0; let hits = 0; for (let i = 0; i < 70; i++) { F.step(S, i % 2 === 0 ? (hits < 2 ? F.P : F.K) : 0, 0); for (const e of S.ev) if (e[0] === 1 || e[0] === 3) { hits++; combo = Math.max(combo, e[4]); } } ok(combo >= 3, 'jab, jab, kick chain into a combo of ' + combo + ' for ' + (hp - S.f[1].hp)); }
// a kick with a turn: back and kick together; slow, hard, knocks down; plain kick otherwise
{ let S = ring(1, 2, 1.1); F.step(S, F.L | F.K, 0); ok(S.f[0].mv === F.SPIN, 'back and kick starts the spinning kick'); const hp = S.f[1].hp; let ev = run(S, 18, 0, 0); ok(S.f[1].st === F.FALL && hp - S.f[1].hp >= 12 && ev.some((e) => e[0] === 3), 'it lands hard and knocks down: ' + (hp - S.f[1].hp));
  S = ring(1, 2, 1.1); F.step(S, F.R | F.K, 0); ok(S.f[0].mv === F.KICK, 'towards and kick is the plain kick'); S = ring(1, 2, 1.1); F.step(S, F.K, 0); ok(S.f[0].mv === F.KICK, 'and so is kick alone');
  S = ring(1, 2, 1.1); F.step(S, F.L | F.K, 0); run(S, 18, 0, hold(F.B)); ok(S.f[1].st === F.BLK || S.f[1].hp >= F.CHARS[2].hp - 3, 'it can be blocked'); for (let i = 0; i < 60 && S.f[0].st !== F.IDLE; i++) F.step(S, 0, 0); ok(S.f[0].st === F.IDLE, 'and the kicker is free again in the end'); }
// dodging: back or down pressed as a blow is wound up slips it; pressed with nothing coming, it is just a step or a crouch
{ let S = ring(1, 2, 0.9); const hp = S.f[1].hp; let ev = []; for (let i = 0; i < 18; i++) { F.step(S, i === 0 ? F.K : 0, i === 6 ? F.R : 0); ev = ev.concat(S.ev); } ok(S.f[1].hp === hp && ev.some((e) => e[0] === 12 && e[4] === 1), 'a step back in time slips a kick'); ok(S.f[1].x > 0.7 && S.f[1].en === 10, 'the dodger ends up further away and gains some super: ' + S.f[1].x);
  S = ring(1, 2, 0.9); ev = []; for (let i = 0; i < 24; i++) { F.step(S, i === 0 ? F.U | F.K : i < 3 ? F.U : 0, i === 9 ? F.D : 0); ev = ev.concat(S.ev); } ok(S.f[1].hp === hp && ev.some((e) => e[0] === 12 && e[4] === 2), 'a duck in time goes under a kick to the head');
  S = ring(1, 2, 0.9); for (let i = 0; i < 18; i++) F.step(S, i === 0 ? F.K : 0, i === 6 ? F.D : 0); ok(S.f[1].hp < hp, 'but not under a kick to the body');
  // to the side: a hand goes past, to the head or to the body; a leg does not
  const side = (keys, at, n) => { const T = ring(1, 2, 0.75), h = T.f[1].hp; let e = []; for (let i = 0; i < n; i++) { F.step(T, i === 0 ? keys : keys & ~(F.P | F.K), i === at ? F.U : 0); e = e.concat(T.ev); } return [h - T.f[1].hp, e.some((v) => v[0] === 12 && v[4] === 4)]; };
  let r = side(F.P, 2, 12); ok(r[0] === 0 && r[1], 'a slip to the side lets a jab past'); r = side(F.D | F.P, 6, 18); ok(r[0] === 0 && r[1], 'and a hook to the body'); r = side(F.K, 6, 18); ok(r[0] > 0, 'but not a kick: ' + r[0]);
  S = ring(1, 2, 0.9); for (let i = 0; i < 20; i++) F.step(S, i === 0 ? F.D | F.K : F.D, i === 6 ? F.D : 0); ok(S.f[1].hp < hp, 'but a duck does not slip a sweep');
  S = ring(1, 2, 0.9); for (let i = 0; i < 6; i++) F.step(S, 0, i === 1 ? F.R : 0); ok(S.f[1].st === F.IDLE && S.f[1].en === 0, 'with nothing coming there is no dodge'); }
// the super: fills from fighting, then three blows in a row
{ let S = ring(1, 2, 0.75); for (let n = 0; n < 60 && S.f[0].en < 100; n++) { run(S, 16, tap(F.K), 0); run(S, 40, 0, 0); S.f[1].hp = 90; S.f[1].x = S.f[0].x + 0.75; } ok(S.f[0].en >= 100, 'the bar fills from landing blows');
  S = ring(1, 2, 2.2); S.f[0].en = 100; const hp = S.f[1].hp; let hits = 0, sup = false, fell = false; for (let i = 0; i < 70; i++) { F.step(S, i === 0 ? F.X : 0, 0); fell = fell || S.f[1].st === F.FALL; for (const e of S.ev) { if (e[0] === 13) sup = true; if (e[0] === 1 || e[0] === 3) hits++; } }
  ok(sup && S.f[0].en < 100, 'the special button spends a full bar on the super'); ok(hits === 3 && hp - S.f[1].hp >= 20, 'three blows land from mid range for ' + (hp - S.f[1].hp)); ok(fell, 'and the last one knocks down');
  S = ring(1, 2, 2.2); S.f[0].en = 100; for (let i = 0; i < 70; i++) F.step(S, i === 0 ? F.X : 0, F.B); ok(hp - S.f[1].hp <= 16, 'a guard takes most of it: ' + (hp - S.f[1].hp));
  S = ring(1, 2, 2.2); S.f[0].en = 40; F.step(S, F.X, 0); ok(S.f[0].st === F.IDLE, 'without a full bar the button does nothing'); }
// breath: blows cost it, rest brings it back, a blow thrown without it is weak, and one that meets nothing costs more and recovers later
{ let S = ring(1, 2, 0.75); run(S, 3, tap(F.P), 0); ok(S.f[0].sta === F.STA - F.MOVES[F.JAB].sta, 'a jab costs breath: ' + S.f[0].sta); run(S, 90, 0, 0); ok(S.f[0].sta === F.STA, 'and rest brings it back');
  S = ring(1, 2, 4); let n = 0; for (let i = 0; i < 400 && S.f[0].sta > 0; i++) { F.step(S, i % 2 ? 0 : F.K, 0); n++; } ok(S.f[0].sta === 0 && n > 60, 'hammering the kick into the air empties it in ' + (n/30).toFixed(1) + ' s');
  const blow = (sta) => { const T = ring(1, 2, 0.9); T.f[0].sta = sta; const hp = T.f[1].hp; run(T, 16, tap(F.K), 0); return hp - T.f[1].hp; }; const fresh = blow(100), spent = blow(5); ok(fresh >= 10 && spent <= fresh/2 + 1 && spent > 0, 'a kick without breath is half a kick: ' + fresh + ' against ' + spent);
  const free = (d) => { const T = ring(1, 2, d); let i = 0; F.step(T, F.P, 0); while (T.f[0].st === F.ATK && i < 60) { F.step(T, 0, 0); i++; } return [i, T.f[0].sta]; }; const hit = free(0.75), miss = free(4); ok(miss[0] > hit[0] - 3 && miss[1] < hit[1], 'a jab that meets nothing leaves one open longer and more tired: ' + miss + ' against ' + hit);
  S = ring(1, 2, 0.9); let ev = [], broke = 0; for (let n = 0; n < 8 && !broke; n++) { S.f[0].sta = 100; S.f[1].hp = 90; S.f[1].x = S.f[0].x + 0.9; ev = run(S, 26, tap(F.U | F.K), hold(F.B)); if (ev.some((e) => e[0] === 14)) broke = n + 1; }
  ok(broke >= 3 && S.f[1].st !== F.BLK, 'a guard is worn through by blow after blow: knocked aside by kick number ' + broke); run(S, 120, 0, 0); ok(S.f[1].bk === 100, 'and comes back with rest');
  S = ring(1, 2, 0.9); run(S, 20, (i) => i === 0 ? F.D | F.K : 0, hold(F.B | F.D)); ok(S.f[0].lg >= 10 && S.f[1].lg === 0, 'a kick to the legs met by a low guard hurts the kicker\'s own leg: ' + S.f[0].lg);
  S = ring(1, 2, 3); F.step(S, F.R, 0); const v1 = S.f[0].vx; run(S, 12, hold(F.R), 0); ok(v1 > 0 && v1 < S.f[0].vx && Math.abs(S.f[0].vx - F.CHARS[1].spd) < 0.01, 'a step picks up speed, not all at once: ' + v1 + ' then ' + S.f[0].vx); }
// the right moment: a blow into the other's own blow, and a counter after a slip, hurt more; a slip pressed too early is no slip
{ const plain = (() => { const T = ring(1, 2, 0.75); const hp = T.f[1].hp; run(T, 10, tap(F.P), 0); return hp - T.f[1].hp; })();
  let S = ring(1, 2, 0.75); const hp = S.f[1].hp; let ev = []; for (let i = 0; i < 12; i++) { F.step(S, i === 2 ? F.P : 0, i === 0 ? F.D | F.P : 0); ev = ev.concat(S.ev); } ok(ev.some((e) => e[0] === 1 && e[5] === 1) && hp - S.f[1].hp > plain, 'a jab that catches the other winding up hurts more: ' + (hp - S.f[1].hp) + ' against ' + plain);
  S = ring(1, 2, 0.8); const hp0 = S.f[0].hp; ev = []; let slipped = false; for (let i = 0; i < 40; i++) { const me = S.f[1]; if (me.st === F.DODGE) slipped = true; F.step(S, i === 0 ? F.P : 0, i === 2 ? F.U : slipped && me.st === F.IDLE && !ev.some((e) => e[3] === 1 && e[0] === 1) && i % 2 ? F.P : 0); ev = ev.concat(S.ev); }
  ok(ev.some((e) => e[0] === 1 && e[3] === 1 && e[5] === 2) && hp0 - S.f[0].hp > plain, 'a slip to the side, then a jab while the other is still open: a counter for ' + (hp0 - S.f[0].hp));
  S = ring(1, 2, 0.9); const st1 = S.f[1].sta; for (let i = 0; i < 14; i++) F.step(S, i === 0 ? F.K : 0, i === 1 ? F.R : 0); ok(S.f[1].st !== F.HIT && S.f[1].sta < st1, 'a slip may be pressed as soon as the blow starts, and costs a little breath: ' + S.f[1].sta); }
// a hook to the head and a blow from below; the blow from below catches one who ducks
{ let S = ring(1, 2, 0.7); F.step(S, F.R | F.P, 0); ok(S.f[0].mv === F.HOOKH, 'toward and punch is the hook to the head'); S = ring(1, 2, 0.7); F.step(S, F.L | F.P, 0); ok(S.f[0].mv === F.UPPER, 'back and punch is the blow from below');
  const up = (duck) => { const T = ring(1, 2, 0.7), h = T.f[1].hp; let e = []; for (let i = 0; i < 20; i++) { F.step(T, i === 0 ? F.L | F.P : 0, duck && i === 5 ? F.D : 0); e = e.concat(T.ev); } return [h - T.f[1].hp, e.some((v) => v[0] === 12)]; };
  const plainUp = up(false), ducked = up(true); ok(ducked[1] && ducked[0] > plainUp[0], 'a duck does not go under it — it meets it: ' + ducked[0] + ' against ' + plainUp[0]);
  S = ring(1, 2, 0.7); const hp = S.f[1].hp; let ev = []; for (let i = 0; i < 20; i++) { F.step(S, i === 0 ? F.R | F.P : 0, i === 4 ? F.D : 0); ev = ev.concat(S.ev); } ok(S.f[1].hp === hp && ev.some((v) => v[0] === 12), 'the hook to the head is ducked like any blow to the head'); }
// the perfect slip: pressed in the very last moment it leaves the other open longer and makes the answer the hardest blow there is
{ const slip = (at) => { const T = ring(1, 2, 0.9); let e = [], open = 0; for (let i = 0; i < 60; i++) { F.step(T, i === 0 ? F.K : 0, i === at ? F.R : 0); e = e.concat(T.ev); if (T.f[0].st === F.ATK) open = i; } return { perfect: e.some((v) => v[0] === 12 && v[5] === 1), slipped: e.some((v) => v[0] === 12), early: e.some((v) => v[0] === 17 && v[4] === 0), open, hp: T.f[1].hp }; };
  const good = slip(6), best = slip(9), early = slip(1); ok(good.slipped && !good.perfect && best.perfect && best.open > good.open + 4, 'a slip in the very last moment is perfect and leaves the kicker open longer: until tick ' + best.open + ' against ' + good.open);
  ok(early.slipped && !early.perfect && early.hp === F.CHARS[2].hp, 'pressed early it still slips the kick, only not perfectly');
  const answer = (at) => { const T = ring(1, 2, 0.75), h = T.f[0].hp; let e = [], sl = false; for (let i = 0; i < 40; i++) { const me = T.f[1]; if (me.st === F.DODGE) sl = true; F.step(T, i === 0 ? F.P : 0, i === at ? F.U : sl && me.st === F.IDLE && !e.some((v) => v[3] === 1 && v[0] === 1) && i % 2 ? F.P : 0); e = e.concat(T.ev); } const hit = e.find((v) => (v[0] === 1 || v[0] === 3) && v[3] === 1); return [h - T.f[0].hp, hit ? hit[5] : -1]; };
  const a2 = answer(2), a3 = answer(4); ok(a2[1] === 2 && a3[1] === 3 && a3[0] > a2[0], 'the answer to a perfect slip hurts most: ' + a3[0] + ' against ' + a2[0] + ' after an ordinary one'); }
// thinking beats hammering: a bot of the middle level against one who only mashes the buttons
{ let w = 0; for (let g = 0; g < 12; g++) { let s = g*7 + 3; const r = () => { s = (s*1664525 + 1013904223) >>> 0; return s/4294967296; }, S = F.newFight(g % 4, (g + 1) % 4), m = F.botMind(3, g + 1); let n = 0;
    while (S.ph !== F.PH_END && n < 30*600) { const f = S.f[1], o = S.f[0], q = r(); F.step(S, F.bot(S, 0, m), (S.tick % 3 === 0 ? (q < 0.5 ? F.P : q < 0.85 ? F.K : q < 0.93 ? F.D | F.K : F.X) : 0) | (Math.abs(o.x - f.x) > 1.1 ? (o.x >= f.x ? F.R : F.L) : 0)); n++; } if (S.won === 0) w++; }
  ok(w >= 10, 'one who hammers the buttons loses to one who picks the moment: ' + w + '/12'); }
// the three places a fight is won in: the head swims, the legs give way, the body runs out of breath
{ let S = ring(2, 1, 0.75), rock = false, down = false; for (let n = 0; n < 12 && !rock; n++) { S.f[0].sta = 100; S.f[1].hp = 90; S.f[1].x = S.f[0].x + 0.75; const ev = run(S, 30, tap(F.U | F.P), 0); rock = ev.some((e) => e[0] === 15); }
  ok(rock && S.f[1].st === F.ROCK, 'enough blows to the head and the fighter swims'); const hp = S.f[1].hp; S.f[1].x = S.f[0].x + 0.75; S.f[0].sta = 100; let ev = run(S, 14, tap(F.P), hold(F.B | F.P)); down = ev.some((e) => e[0] === 16 && e[4] === 1);
  ok(down && S.f[1].st === F.FALL && hp - S.f[1].hp >= 7, 'swimming, they cannot guard, and another to the head puts them down: ' + (hp - S.f[1].hp));
  S = ring(1, 2, 0.9); const v0 = (() => { const T = ring(1, 2, 3); run(T, 12, 0, hold(F.L)); return Math.abs(T.f[1].vx); })(); let gave = false, kicks = 0; for (let n = 0; n < 14 && !gave; n++) { S.f[0].sta = 100; S.f[1].hp = 90; S.f[1].x = S.f[0].x + 0.9; ev = run(S, 30, (i) => i === 0 ? F.D | F.K : 0, 0); kicks++; gave = ev.some((e) => e[0] === 16 && e[4] === 2); if (n === 2) { const T = F.clone(S); T.f[1].x = 3; T.f[0].x = -3; run(T, 12, 0, hold(F.L)); ok(Math.abs(T.f[1].vx) < v0*0.9, 'beaten legs carry slower: ' + Math.abs(T.f[1].vx) + ' against ' + v0); } }
  ok(gave && kicks >= 4, 'and beaten enough they give way: after ' + kicks + ' kicks');
  S = ring(1, 2, 0.9); for (let n = 0; n < 5; n++) { S.f[0].sta = 100; S.f[1].hp = 90; S.f[1].x = S.f[0].x + 0.9; run(S, 30, tap(F.K), 0); } run(S, 200, 0, 0); ok(S.f[1].bd > 30 && S.f[1].sta === F.STA - (S.f[1].bd >> 1) && S.f[1].sta < 90, 'a body worked over holds less breath: ' + S.f[1].sta); }
// getting up: nothing can touch the one who rises, and one who holds the guard stands up behind it
{ const rise = (keys) => { const T = ring(1, 2, 1.0); F.step(T, F.L | F.K, 0); let n = 0; while (T.f[1].st !== F.LIE && n++ < 60) F.step(T, 0, 0); const hp = T.f[1].hp; let got = [], hit = false, blocked = false;
    for (let i = 0; i < 90; i++) { const me = T.f[1], him = T.f[0]; T.f[0].sta = 100; if (Math.abs(me.x - him.x) > 0.8) him.x = me.x - 0.8; F.step(T, i % 3 === 0 ? F.K : 0, keys); for (const e of T.ev) { if ((e[0] === 1 || e[0] === 3) && e[3] === 0) hit = true; if (e[0] === 2) blocked = true; } if (hit || blocked) break; got.push(me.st); }
    return { hit, blocked, lost: hp - T.f[1].hp, stood: got.includes(F.IDLE) || blocked }; };
  const g = rise(F.B); ok(g.stood && g.blocked && !g.hit, 'kicked at again and again while down, one who holds the guard rises behind it: the first blow that reaches them is blocked');
  const S = ring(1, 2, 1.0); S.f[1].st = F.UP; S.f[1].t = 6; S.f[1].bk = 20; F.step(S, 0, F.B); F.step(S, 0, F.B); F.step(S, 0, F.B); ok(S.f[1].st === F.IDLE && S.f[1].inv >= 9 && S.f[1].blk === 1 && S.f[1].bk === 100, 'risen: a moment nothing can touch them, the guard up and whole'); }
{
  const T = F.newFight(0, 1), ma = F.botMind(4, 3), mb = F.botMind(4, 4); let shots = 0, air = 0; for (let i = 0; i < 4000 && T.ph !== F.PH_END; i++) { F.step(T, F.bot(T, 0, ma), F.bot(T, 1, mb)); shots += T.pr.length; if (T.f.some((f) => f.st === F.JUMP || f.st === F.ICE)) air++; } ok(shots === 0 && air === 0, 'nothing is thrown, nobody is frozen or leaps'); }
// a round, a match, the finishing blow
{ const S = ring(1, 2); S.f[1].hp = 3; let ev = run(S, 14, tap(F.K), 0); ok(S.ph === F.PH_KO && ev.some((e) => e[0] === 9 && e[3] === 0), 'a round ends when one is out'); run(S, 200, 0, 0); ok(S.round === 2 && S.f[0].wins === 1 && S.f[1].hp === F.CHARS[2].hp && S.ph !== F.PH_END, 'the next round starts fresh, the win is counted');
  while (S.ph === F.PH_INTRO) F.step(S, 0, 0); S.f[0].x = -0.37; S.f[1].x = 0.37; S.f[1].hp = 3; ev = run(S, 14, tap(F.K), 0); ok(S.ph === F.PH_FINISH && ev.some((e) => e[0] === 11), 'the deciding round stops for the finishing blow');
  let dizzy = false; for (let i = 0; i < 70; i++) { F.step(S, 0, F.P | F.R); dizzy = dizzy || S.f[1].st === F.DIZZY; } ok(dizzy && S.ph === F.PH_FINISH, 'the loser sways and cannot act');
  S.f[0].x = S.f[1].x - 0.75; ev = run(S, 14, tap(F.K), 0); ok(ev.some((e) => e[0] === 8) && S.f[1].gone === 1, 'and is finished off'); run(S, 120, 0, 0); ok(S.ph === F.PH_END && S.won === 0 && S.f[0].wins === 2, 'the match is won'); const t = S.tick; F.step(S, F.P, F.P); ok(S.tick === t + 1 && S.ph === F.PH_END, 'nothing happens after the end'); }
{ const S = ring(1, 2, 4); S.time = 3; S.f[0].hp = 50; run(S, 5, 0, 0); ok(S.ph === F.PH_KO && S.last === 1, 'when time runs out, the one with more health left takes the round'); }
// the wire: a fight packed and unpacked goes on exactly as the original
{ const A = F.newFight(0, 3), ma = F.botMind(4, 7), mb = F.botMind(4, 9); let same = true, bytes = 0, n = 0;
  for (let i = 0; i < 3000 && A.ph !== F.PH_END; i++) { const k0 = F.bot(A, 0, ma), k1 = F.bot(A, 1, mb); const B = F.clone(A); F.step(A, k0, k1); F.step(B, k0, k1); const ja = JSON.stringify(F.pack(A)); if (ja !== JSON.stringify(F.pack(B))) same = false; bytes += ja.length; n++; }
  ok(same, 'a copy sent over the wire steps exactly like the original'); console.log('a packed fight is', Math.round(bytes/n), 'bytes on average'); ok(bytes/n < 400, 'and small'); }
// bots: every fight ends, nobody is helpless, a sharper bot beats a duller one
{ let done = 0, ticks = 0, strong = 0, fights = 0; const wins = [0, 0, 0, 0], t0 = performance.now();
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let g = 0; g < 3; g++) { const S = F.newFight(a, b), ma = F.botMind(3, a*17 + b*5 + g + 1), mb = F.botMind(3, a*31 + b*7 + g + 2); let n = 0; while (S.ph !== F.PH_END && n < 30*400) { F.step(S, F.bot(S, 0, ma), F.bot(S, 1, mb)); n++; } if (S.ph === F.PH_END) { done++; wins[S.won ? b : a]++; } ticks += n; fights++; }
  for (let g = 0; g < 32; g++) { const S = F.newFight(g % 4, (g + 1) % 4), ma = F.botMind(5, g + 100), mb = F.botMind(1, g + 200); let n = 0; while (S.ph !== F.PH_END && n < 30*400) { F.step(S, F.bot(S, 0, ma), F.bot(S, 1, mb)); n++; } if (S.won === 0) strong++; }
  console.log('bot fights finished', done + '/' + fights, '| a fight lasts', Math.round(ticks/fights/30), 's | wins', F.CHARS.map((c, i) => c.name + ' ' + wins[i]).join(', '), '| level 5 beats level 1 in', strong + '/32 |', ((performance.now() - t0)/(ticks + 1)*1000).toFixed(1), 'µs a tick');
  ok(done === fights, 'every fight between bots ends'); ok(Math.min(...wins) >= 4, 'no fighter is hopeless'); ok(strong >= 25, 'a sharp bot beats a dull one'); }
console.log(fails ? fails + ' FAILED' : 'mahach ok'); if (fails) process.exitCode = 1;
