// «Махач» — the rules of a one-on-one fight. The same file runs on the server (which decides everything), in the page
// for a fight against a bot, and in the page during an online fight to show the present before the server confirms it.
// Nothing here knows about drawing, sockets or time: a fight is a state and step(state, input of one, input of the other).
// Everything is counted in ticks, thirty to a second, and only with plain arithmetic, so every device gets the same result.
export const VERSION = '0.6';
export const TPS = 30, TICK_MS = 1000/TPS, DT = 1/TPS, HALF = 7, MAXD = 6.2, ROUND_T = 60*TPS, WINS = 2;
// breath: every blow spends it, it comes back while one is not swinging; WHIFF — how much longer a blow that met nothing takes to recover
export const STA = 100, WHIFF = 4, TIRED = 25;
// what a player holds down
export const L = 1, R = 2, U = 4, D = 8, P = 16, K = 32, B = 64, X = 128;
// the fighters: how fast, how tough, how hard they hit, and their special with its pause in seconds
export const CHARS = [
  { id: 'grom', name: 'Гром', spd: 2.3, hp: 106, pow: 1.03, sp: 'wave', cd: 3.5, about: 'Тяжёлый и крепкий. Спец: волна по земле — перепрыгни или блокируй сидя.' },
  { id: 'iskra', name: 'Искра', spd: 2.9, hp: 97, pow: 1, sp: 'fire', cd: 3, about: 'Самая быстрая. Спец: огненный шар — пригнись или блокируй.' },
  { id: 'moroz', name: 'Мороз', spd: 2.45, hp: 100, pow: 1, sp: 'snow', cd: 4.5, about: 'Спец: снежок, который замораживает на секунду. Блокируй или прыгай.' },
  { id: 'ten', name: 'Тень', spd: 2.7, hp: 95, pow: 1, sp: 'blink', cd: 3, about: 'Спец: исчезает и появляется за спиной у соперника.' },
];
// states of a fighter
export const IDLE = 0, JUMP = 1, ATK = 2, HIT = 3, BLK = 4, FALL = 5, LIE = 6, UP = 7, ICE = 8, DIZZY = 9, KO = 10, WIN = 11, DODGE = 12;
// moves, in ticks: su — wind-up, ac — the ticks it can land, rc — recovery. lvl: h high (passes over a crouching one),
// m middle, l low (block it crouching), o from above (block it standing), t a throw (cannot be blocked).
// hs/bs — how long the one hit / the one who blocked cannot act; push — how hard they are shoved; kd — knocks down: [along, up].
// sta — the breath a blow costs. The timings are those of a real blow: a jab takes a sixth of a second to arrive, a kick a third.
export const MOVES = [null,
  { n: 'jab', su: 5, ac: 2, rc: 9, dmg: 6, rng: 1.25, lvl: 'h', hs: 14, bs: 9, push: 2.2, stop: 2, sta: 7 },
  { n: 'kick', su: 9, ac: 3, rc: 12, dmg: 11, rng: 1.6, lvl: 'm', hs: 17, bs: 10, push: 3.4, stop: 3, sta: 12 },
  { n: 'upper', su: 9, ac: 3, rc: 18, dmg: 15, rng: 1.2, lvl: 'm', hs: 0, bs: 11, push: 2, stop: 5, kd: [2.2, 8.5], air: 1, sta: 16 },
  { n: 'sweep', su: 9, ac: 3, rc: 15, dmg: 8, rng: 1.55, lvl: 'l', hs: 0, bs: 9, push: 2, stop: 3, kd: [1.5, 3.6], sta: 13 },
  { n: 'airk', su: 4, ac: 30, rc: 0, dmg: 9, rng: 1.3, lvl: 'o', hs: 15, bs: 8, push: 2.6, stop: 3, air: 1, sta: 9 },
  { n: 'throw', su: 6, ac: 2, rc: 14, dmg: 12, rng: 1.0, lvl: 't', hs: 0, bs: 0, push: 0, stop: 4, kd: [3.4, 6], sta: 14 },
  { n: 'cast', su: 10, ac: 1, rc: 12, dmg: 0, rng: 0, lvl: 'x', sta: 10 },
  // a kick with a full turn (back + kick): slow to start and slow to recover, but it hits hard and knocks down
  { n: 'spin', su: 13, ac: 3, rc: 16, dmg: 18, rng: 1.75, lvl: 'm', hs: 0, bs: 12, push: 3, stop: 6, kd: [3.2, 4.6], sta: 20 },
  // the super: a dash and three blows in a row (jab, cross, a kick with a turn). multi — when each lands, counted from the end of the wind-up; dm — how hard; the last one knocks down
  { n: 'super', su: 6, ac: 24, rc: 16, dmg: 8, rng: 1.5, lvl: 'm', hs: 18, bs: 13, push: 1, stop: 4, multi: [1, 9, 22], dm: [8, 9, 17], last: [3.6, 5.6], sta: 0 },
];
export const JAB = 1, KICK = 2, UPPER = 3, SWEEP = 4, AIRK = 5, THROW = 6, CAST = 7, SPIN = 8, SUPER = 9;
// what a special throws: speed, height it flies at, level, damage; snow freezes for `ice` ticks
export const SHOTS = { wave: { v: 9, y: 0.25, lvl: 'l', dmg: 9, hs: 12, bs: 8, k: 1 }, fire: { v: 11.5, y: 1.3, lvl: 'h', dmg: 9, hs: 12, bs: 8, k: 2 }, snow: { v: 8.5, y: 0.95, lvl: 'm', dmg: 4, hs: 6, bs: 8, ice: 36, k: 3 } };
const SHOTK = [null, SHOTS.wave, SHOTS.fire, SHOTS.snow];
const GRAV = 26, JUMPV = 9.6, BODY = 0.42, r4 = (v) => Math.round(v*10000)/10000;
export const PH_INTRO = 0, PH_FIGHT = 1, PH_FINISH = 2, PH_KO = 3, PH_END = 4;

function fighter(c, x, f) { const ch = CHARS[c]; return { c, x, y: 0, vx: 0, vy: 0, f, hp: ch.hp, st: IDLE, t: 0, mv: 0, hit: 0, stun: 0, cd: 0, cr: 0, blk: 0, pin: 0, wins: 0, jc: 0, inv: 0, hs: 0, combo: 0, air: 0, ch: 0, gone: 0, en: 0, dg: 0, dk: 0, sta: STA, sd: 0, ctr: 0, wk: 0, dl: 0 }; }
export function newFight(c0, c1) { return { tick: 0, ph: PH_INTRO, pt: 60, time: ROUND_T, round: 1, last: -1, won: -1, f: [fighter(c0, -2, 1), fighter(c1, 2, -1)], pr: [], pid: 1, ev: [] }; }
function reset(S) { for (let i = 0; i < 2; i++) { const o = S.f[i], n = fighter(o.c, i ? 2 : -2, i ? -1 : 1); n.wins = o.wins; n.en = o.en; S.f[i] = n; } S.pr = []; S.time = ROUND_T; S.ph = PH_INTRO; S.pt = 60; }

// ---- sending a fight over the wire, and copying it ------------------------------
const FK = ['c', 'x', 'y', 'vx', 'vy', 'f', 'hp', 'st', 't', 'mv', 'hit', 'stun', 'cd', 'cr', 'blk', 'pin', 'wins', 'jc', 'inv', 'hs', 'combo', 'air', 'ch', 'gone', 'en', 'dg', 'dk', 'sta', 'sd', 'ctr', 'wk', 'dl'];
export function pack(S) { const a = [S.tick, S.ph, S.pt, S.time, S.round, S.last, S.won, S.pid]; for (const f of S.f) for (const k of FK) a.push(f[k]); for (const p of S.pr) a.push(p.id, p.o, p.x, p.k, p.d); return a; }
export function unpack(a) { const S = { tick: a[0], ph: a[1], pt: a[2], time: a[3], round: a[4], last: a[5], won: a[6], pid: a[7], f: [], pr: [], ev: [] }; let n = 8;
  for (let i = 0; i < 2; i++) { const f = {}; for (const k of FK) f[k] = a[n++]; S.f.push(f); }
  while (n + 4 < a.length) { S.pr.push({ id: a[n], o: a[n + 1], x: a[n + 2], k: a[n + 3], d: a[n + 4] }); n += 5; }
  return S; }
export const clone = (S) => unpack(pack(S));

const grounded = (f) => f.y <= 0 && (f.st === IDLE || f.st === ATK || f.st === HIT || f.st === BLK || f.st === ICE || f.st === DIZZY);
const helpless = (f) => f.st === LIE || f.st === UP || f.st === KO || f.inv > 0 || f.gone;
// a blow begins: it is paid for in breath at once; thrown with less breath than it costs, it comes out weak
function start(f, mv) { const c = MOVES[mv].sta; f.st = ATK; f.mv = mv; f.t = 0; f.hit = 0; f.blk = 0; f.wk = f.sta < c ? 1 : 0; f.sta = Math.max(0, f.sta - c); if (c) f.sd = 24; }

// one fighter, one tick: what the buttons do in the state it is in, then where it moves
function act(S, i, k) {
  const f = S.f[i], o = S.f[1 - i], ch = CHARS[f.c];
  if (f.hs > 0) { f.hs--; f.pin = k; return; }
  const press = k & ~f.pin; f.pin = k; if (f.cd > 0) f.cd--; if (f.inv > 0) f.inv--; if (f.ctr > 0) f.ctr--; if (f.dl > 0) f.dl--;
  // breath comes back while one is not swinging, half as fast behind a guard
  if (f.sd > 0) f.sd--; else if (f.st !== ATK && f.st !== DODGE && f.sta < STA && (!(f.blk || f.st === BLK) || S.tick & 1)) f.sta++;
  const toward = o.x >= f.x ? R : L, dir = (k & R ? 1 : 0) - (k & L ? 1 : 0);
  if (f.st === IDLE) {
    f.f = o.x >= f.x ? 1 : -1; f.cr = k & D ? 1 : 0; f.blk = k & B ? 1 : 0; f.ch = 0; f.jc = 0;
    const near = Math.abs(o.x - f.x) < 1.0 && grounded(o) && o.st !== HIT && o.st !== BLK;
    // a dodge: stepping back or ducking at the very moment a blow is being wound up (or something thrown is about to land) slips it
    const m2 = o.st === ATK ? MOVES[o.mv] : null, blow = !!m2 && m2.dmg > 0 && m2.lvl !== 't' && o.t <= m2.su + 1 && o.t >= m2.su - 5 && Math.abs(o.x - f.x) < m2.rng + 0.7; let shot = false; for (const p of S.pr) if (p.o !== i && Math.abs(p.x - f.x) < 1.5 && (p.x - f.x)*p.d < 0) shot = true;
    // (the press has to come in the last sixth of a second before the blow lands; pressed too early it is only a step or
    // a crouch, and the next try has to wait a moment — hammering the button slips nothing. A slip opens a moment for a counter.)
    const tries = !f.blk && (press & (toward === R ? L : R) || press & D);
    if ((blow || shot) && tries && f.dl === 0) { f.st = DODGE; f.t = 0; f.dk = press & D ? 2 : 1; f.dg = f.dk === 2 ? 10 : 9; f.vx = f.dk === 1 ? -f.f*5.5 : 0; f.cr = f.dk === 2 ? 1 : 0; f.en = Math.min(100, f.en + 10); f.ctr = 30; S.ev.push([12, f.x, 1.2, i, f.dk]); }
    // the super, when its bar is full: a pause for effect, then the dash
    else if (press & X && f.en >= 100) { start(f, SUPER); f.en = 0; f.inv = 8; f.hs = 12; o.hs = Math.max(o.hs, 12); S.ev.push([13, f.x, 1.2, i]); }
    else if (press & X && f.cd === 0) start(f, CAST);
    else if (press & P) start(f, f.cr ? UPPER : near && (k & toward) ? THROW : JAB);
    else if (press & K) start(f, f.cr ? SWEEP : (k & (L | R)) && !(k & toward) ? SPIN : KICK);
    else if (k & U && !f.blk) { f.st = JUMP; f.t = 0; f.vy = JUMPV; f.vx = dir*ch.spd*0.95; f.air = 0; f.cr = 0; }
    else { const want = f.blk || f.cr ? 0 : dir*ch.spd*(dir === f.f ? 1 : 0.8); f.vx += (want - f.vx)*0.4; if (Math.abs(f.vx - want) < 0.05) f.vx = want; }   // a body does not start or stop at once
    if (tries && f.st === IDLE) f.dl = 9;
  } else if (f.st === DODGE) { f.t++; if (--f.dg <= 0) { f.st = IDLE; f.t = 0; f.dk = 0; f.cr = 0; }
  } else if (f.st === JUMP) {
    f.t++; if (press & (P | K) && !f.air) { f.air = 1; start(f, AIRK); }
  } else if (f.st === ATK) {
    const m = MOVES[f.mv]; f.t++; if (f.mv === SUPER) f.vx = f.t <= m.su ? f.f*9*Math.min(1, f.t/3) : f.t < m.su + 24 ? f.f*Math.max(1.2, Math.abs(f.vx)*0.55) : 0;
    if (f.mv === CAST && f.t === m.su) {
      if (ch.sp === 'blink') { const side = f.x < o.x ? 1 : -1; f.x = o.x + side*1.15; f.f = -side; S.ev.push([7, f.x, 1, i]); }
      else { const s = SHOTS[ch.sp]; S.pr.push({ id: S.pid++, o: i, x: r4(f.x + f.f*0.7), k: s.k, d: f.f }); S.ev.push([6, f.x, s.y, i]); }
      f.cd = Math.round(ch.cd*TPS);
    }
    // a chain: a button pressed while recovering from a blow that landed starts the next blow at once (three in a row at most)
    if (f.y <= 0 && f.hit === 1 && f.t > m.su + m.ac && f.ch < 2 && (f.mv === JAB || f.mv === KICK)) {
      if (press & P && f.mv === JAB) { f.ch++; start(f, JAB); } else if (press & K) { f.ch++; start(f, k & D ? SWEEP : KICK); }
      else if (press & X && f.cd === 0) start(f, CAST);
    }
    // a blow that met nothing: more breath gone, and longer before one is ready again
    const missed = m.dmg > 0 && !f.hit && f.mv !== AIRK; if (missed && f.t === m.su + m.ac + 1) f.sta = Math.max(0, f.sta - (m.sta >> 1));
    if (f.mv !== AIRK && f.t >= m.su + m.ac + m.rc + (missed ? WHIFF : 0)) { f.st = IDLE; f.t = 0; f.mv = 0; f.wk = 0; }
  } else if (f.st === HIT || f.st === BLK) { if (--f.stun <= 0) { f.st = IDLE; f.t = 0; f.blk = k & B ? 1 : 0; f.cr = k & D ? 1 : 0; }   // a guard that is still held holds from the first moment
  } else if (f.st === ICE) { if (--f.stun <= 0) { f.st = IDLE; f.t = 0; }
  } else if (f.st === LIE) { if (++f.t >= 16) { f.st = UP; f.t = 0; }
  } else if (f.st === UP) { if (++f.t >= 8) { f.st = IDLE; f.t = 0; f.inv = 6; }
  } else if (f.st === DIZZY || f.st === WIN || f.st === KO || f.st === FALL) f.t++;
  // moving: gravity in the air, friction for one who was shoved
  if (f.y > 0 || f.vy > 0) { f.vy -= GRAV*DT; f.y += f.vy*DT;
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.vx = 0;
      if (f.st === FALL) { f.st = f.hp <= 0 && S.ph !== PH_FINISH ? KO : LIE; f.t = 0; S.ev.push([5, f.x, 0, i]); } else if (f.st === JUMP || (f.st === ATK && f.mv === AIRK)) { f.st = IDLE; f.t = 0; f.mv = 0; f.wk = 0; } } }
  else if (f.st !== IDLE) f.vx *= 0.78;
  f.x += f.vx*DT;
}

// did the blow of `a` reach `d`, and what came of it
function strike(S, ai) {
  const a = S.f[ai], d = S.f[1 - ai]; if (a.st !== ATK || a.hs > 0) return;
  const m = MOVES[a.mv]; if (!m.dmg) return; let dmg = m.dmg, kd = m.kd;
  let nth = 0; if (m.multi) { nth = m.multi.indexOf(a.t - m.su); if (nth < 0 || nth < a.hit) return; dmg = m.dm[nth]; kd = nth === m.multi.length - 1 ? m.last : null; } else if (a.hit || a.t <= m.su || a.t > m.su + m.ac) return;
  if (helpless(d)) return;
  // one who dodged: a step back slips anything for a moment; a duck slips all but what comes low
  if (d.st === DODGE && (d.dk === 1 ? d.t <= 8 : m.lvl !== 'l')) return;
  const dx = (d.x - a.x)*a.f; if (dx < -0.3 || dx > m.rng + BODY*0.5) return;
  const dAir = d.y > 0.45, dLow = d.cr && d.y <= 0 && (d.st === IDLE || d.st === BLK);
  if (a.mv === AIRK) { if (a.y - d.y > 1.5 || a.y - d.y < -1) return; }
  else if (m.lvl === 't') { if (dAir || d.st === HIT || d.st === BLK || d.st === FALL) return; }
  else if (dAir && !m.air) return;
  else if (m.lvl === 'h' && dLow) return;
  else if (m.lvl === 'l' && d.y > 0.3) return;
  // a tired arm hits softer: full power with half the breath left, down to seven tenths with none; a blow begun without the breath for it — half
  dmg *= a.wk ? 0.5 : 0.7 + 0.3*Math.min(1, a.sta/50);
  const blocked = land(S, ai, m.lvl, dmg, m.hs, m.bs, m.push, kd, m.stop, d.x - a.f*0.3, a.mv === AIRK ? a.y + 0.5 : m.lvl === 'l' ? 0.3 : m.lvl === 'h' ? 1.4 : 1.05, 0, 1);
  a.hit = m.multi ? nth + 1 : blocked ? 2 : 1;
}
// a blow or a shot of fighter ai lands on the other: blocked or not, damage, what state they are left in
// (melee — a blow of the body, not something thrown. Returns whether it was blocked.)
function land(S, ai, lvl, dmg, hs, bs, push, kd, stop, x, y, ice, melee) {
  const a = S.f[ai], d = S.f[1 - ai], side = d.x >= a.x ? 1 : -1;
  const facing = (a.x - d.x)*d.f >= 0; let guard = d.blk && facing && d.y <= 0 && (d.st === IDLE || d.st === BLK) && lvl !== 't' && (d.cr ? lvl !== 'o' : lvl !== 'l');
  // holding a guard costs breath with every blow taken on it; with none left the guard is knocked aside
  if (guard && melee) { if (d.sta <= 0) { guard = false; S.ev.push([14, x, y, ai]); } else { d.sta = Math.max(0, d.sta - Math.round(dmg*0.5) - 1); d.sd = Math.max(d.sd, 10); } }
  if (guard) { const chip = Math.min(d.hp - 1, Math.ceil(dmg*0.15)); if (chip > 0) d.hp -= chip; a.en = Math.min(100, a.en + 2); d.en = Math.min(100, d.en + 3); d.st = BLK; d.stun = bs; d.vx = side*push*0.7; a.hs = d.hs = Math.max(1, stop - 1); S.ev.push([2, x, y, ai]); return true; }
  // the right moment: a blow that follows one's own slip, or catches the other in the middle of theirs, hurts more and stuns longer
  const bonus = !melee ? 0 : a.ctr > 0 ? 2 : d.st === ATK ? 1 : 0; if (bonus === 2) a.ctr = 0; if (bonus) { dmg *= bonus === 2 ? 1.6 : 1.35; hs += 5; }
  const chained = d.st === HIT || d.st === FALL || d.st === ICE; a.combo = chained ? a.combo + 1 : 1;
  const hurt = Math.max(1, Math.round(dmg*CHARS[a.c].pow*Math.max(0.4, 1 - 0.12*(a.combo - 1))));
  // a blow to the body takes the breath away
  if (melee && lvl === 'm') { d.sta = Math.max(0, d.sta - Math.round(hurt*0.6)); d.sd = Math.max(d.sd, 15); }
  const finish = S.ph === PH_FINISH; d.hp = Math.max(0, d.hp - hurt); a.en = Math.min(100, a.en + Math.round(hurt*1.3)); d.en = Math.min(100, d.en + Math.round(hurt*0.7)); a.hs = d.hs = stop + (d.hp <= 0 ? 6 : 0);
  if (finish) { d.st = KO; d.t = 0; d.gone = 1; d.vx = 0; S.ev.push([8, d.x, 1, ai]); return; }
  const air = d.y > 0;
  if (ice && d.st !== ICE && !air && d.hp > 0) { d.st = ICE; d.stun = ice; d.vx = 0; d.blk = 0; S.ev.push([4, d.x, 1, ai]); return; }
  if (kd || air || d.hp <= 0) { const k = kd || [2, 5]; d.jc++; d.st = FALL; d.t = 0; d.vx = side*k[0]; d.vy = k[1]; d.y = Math.max(d.y, 0.02); d.blk = 0; d.cr = 0; if (d.jc > 2) d.inv = 40; }
  else { d.st = HIT; d.stun = hs; d.vx = side*push; d.blk = 0; }
  S.ev.push([hurt >= 13 ? 3 : 1, x, y, ai, a.combo, bonus]);
  return false;
}

// One tick. k0, k1 — what each player holds. Events of the tick are left in S.ev as [kind, x, y, who, more]:
// 1 a hit, 2 blocked, 3 a heavy hit (for 1 and 3 `more` is the count of the combo, then 1 — caught in the middle of their own blow, 2 — a counter after a slip),
// 4 frozen, 5 fell, 6 a special thrown, 7 a blink, 8 finished off, 9 round over, 10 fight!, 11 finish him, 12 a slip, 13 the super, 14 a guard knocked aside
export function step(S, k0, k1) {
  S.tick++; S.ev = [];
  if (S.ph === PH_END) return S;
  if (S.ph === PH_INTRO) { if (--S.pt <= 0) { S.ph = PH_FIGHT; S.ev.push([10, 0, 0, 0]); } k0 = k1 = 0; S.f[0].pin = S.f[1].pin = 0; }
  const free = S.ph === PH_FIGHT || S.ph === PH_FINISH, ks = [k0, k1];
  for (let i = 0; i < 2; i++) { const f = S.f[i]; act(S, i, free && f.hp > 0 && f.st !== DIZZY && f.st !== KO && f.st !== WIN ? ks[i] & 255 : 0); }
  // they do not walk through each other on the ground, do not leave the arena, do not drift further apart than the screen
  const a = S.f[0], b = S.f[1];
  if (a.y < 0.9 && b.y < 0.9 && !a.gone && !b.gone) { const gap = Math.abs(b.x - a.x); if (gap < BODY*2) { const push = (BODY*2 - gap)/2, s = b.x > a.x || (b.x === a.x && a.f > 0) ? 1 : -1; a.x -= s*push; b.x += s*push; } }
  for (const f of S.f) f.x = Math.max(-HALF, Math.min(HALF, f.x));
  if (Math.abs(b.x - a.x) > MAXD) { const mid = (a.x + b.x)/2, s = b.x > a.x ? 1 : -1; a.x = mid - s*MAXD/2; b.x = mid + s*MAXD/2; }
  if (free) { strike(S, 0); strike(S, 1); }
  // what was thrown flies on, meets the other one, or the other's throw, or the edge
  if (S.pr.length) { const keep = [];
    for (const p of S.pr) { const s = SHOTK[p.k], d = S.f[1 - p.o]; p.x = r4(p.x + p.d*s.v*DT);
      let gone = Math.abs(p.x) > HALF + 1;
      for (const q of S.pr) if (q !== p && q.o !== p.o && Math.abs(q.x - p.x) < 0.5 && !q.dead) { gone = true; q.dead = 1; S.ev.push([2, p.x, s.y, p.o]); }
      if (!gone && !p.dead && free && Math.abs(d.x - p.x) < 0.5 && !helpless(d) && !(d.st === DODGE && (d.dk === 1 ? d.t <= 8 : s.lvl !== 'l'))) {
        const duck = d.cr && d.y <= 0 && (d.st === IDLE || d.st === BLK);
        if (!(s.lvl === 'h' && (duck || d.y > 1.1)) && !(s.lvl !== 'h' && d.y > 0.7)) { land(S, p.o, s.lvl, s.dmg, s.hs, s.bs, 2.4, null, 3, p.x, s.y, s.ice || 0); gone = true; } }
      if (!gone && !p.dead) keep.push(p); }
    S.pr = keep.filter((p) => !p.dead); }
  for (const f of S.f) { f.x = r4(f.x); f.y = r4(f.y); f.vx = r4(f.vx); f.vy = r4(f.vy); }
  // how the round goes
  if (S.ph === PH_FIGHT) {
    const d0 = a.hp <= 0, d1 = b.hp <= 0; S.time--;
    if (d0 || d1) { const w = d0 && d1 ? -1 : d0 ? 1 : 0;
      if (w >= 0 && S.f[w].wins === WINS - 1) { const l = S.f[1 - w]; S.ph = PH_FINISH; S.pt = 150; S.last = w; S.ev.push([11, 0, 0, w]); if (l.y <= 0) { l.st = DIZZY; l.t = 0; l.vx = 0; l.blk = 0; l.cr = 0; } }
      else over(S, w); }
    else if (S.time <= 0) { const r0 = a.hp/CHARS[a.c].hp, r1 = b.hp/CHARS[b.c].hp; over(S, r0 === r1 ? -1 : r0 > r1 ? 0 : 1); }
  } else if (S.ph === PH_FINISH) {
    const l = S.f[1 - S.last]; if (l.st === IDLE) { l.st = DIZZY; l.t = 0; l.vx = 0; l.blk = 0; l.cr = 0; l.inv = 0; }
    if (l.st === KO) over(S, S.last); else if (--S.pt <= 0) { l.st = FALL; l.vy = 2.5; l.y = 0.02; l.vx = 0; over(S, S.last); }
  } else if (S.ph === PH_KO) {
    const wf = S.last >= 0 ? S.f[S.last] : null; if (wf && wf.st === IDLE) { wf.st = WIN; wf.t = 0; wf.vx = 0; }
    if (--S.pt <= 0) { if (S.last >= 0) S.f[S.last].wins++; if (S.last >= 0 && S.f[S.last].wins >= WINS) { S.ph = PH_END; S.won = S.last; } else { S.round++; reset(S); } }
  }
  return S;
}
function over(S, w) { S.ph = PH_KO; S.pt = 80; S.last = w; S.ev.push([9, 0, 0, w]); if (w >= 0) { const f = S.f[w]; if (f.y <= 0 && f.st !== ATK) { f.st = WIN; f.t = 0; f.vx = 0; } } }

// ---- the bot ----------------------------------------------------------------
// What a bot holds down this tick. `m` is its own memory (make it with botMind); level 1 is slow and careless, 5 reads
// nearly everything. It sees the same state a player sees on the screen, only a little late.
export function botMind(level, seed) { let s = (seed || 1) >>> 0; return { lv: Math.max(1, Math.min(5, level | 0)), rnd: () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; }, hold: 0, until: 0, wait: 0, plan: 0, tap: 0, slip: 0, slipK: 0 }; }
export function bot(S, i, m) {
  const f = S.f[i], o = S.f[1 - i], dx = o.x - f.x, d = Math.abs(dx), toward = dx >= 0 ? R : L, away = dx >= 0 ? L : R, lv = m.lv, r = m.rnd;
  if (S.ph !== PH_FIGHT && S.ph !== PH_FINISH) return 0;
  if (S.ph === PH_FINISH && S.last === i) return d > 1.1 ? toward : (S.tick % 6 < 2 ? K : 0);
  if (f.st !== IDLE && f.st !== JUMP && f.st !== ATK) { m.hold = 0; return 0; }
  if (m.until > S.tick) return m.hold;
  m.hold = 0;
  // a slip it has made up its mind to try: pressed at the last moment, not before
  if (m.slip) { const due = S.tick >= m.slip, kk = m.slipK; if (due) m.slip = 0; if (due && o.st === ATK && f.st === IDLE && f.dl === 0) return kk; }
  const sharp = 0.12 + lv*0.16;
  // defence: a blow on its way, something flying at it, someone dropping on it
  if (o.st === ATK && o.t <= MOVES[o.mv].su + 1 && MOVES[o.mv].dmg && d < MOVES[o.mv].rng + 0.5 && f.st === IDLE && r() < sharp) {
    const lvl = MOVES[o.mv].lvl; if (lvl === 't') { m.hold = U | away; m.until = S.tick + 3; return m.hold; }
    if (!m.slip && !(f.pin & (L | R | D)) && f.dl === 0 && o.t <= MOVES[o.mv].su - 4 && r() < 0.03 + lv*0.11) { m.slip = S.tick + Math.max(1, MOVES[o.mv].su - 4 - o.t); m.slipK = lvl === 'l' || r() < 0.5 ? away : D; m.until = m.slip; return 0; }
    if (o.mv === AIRK && r() < 0.35*sharp && d < 1.3) { m.hold = D | P; m.until = S.tick + 2; return m.hold; }
    m.hold = B | (lvl === 'l' ? D : 0); m.until = S.tick + 8; return m.hold; }
  for (const p of S.pr) if (p.o !== i && Math.abs(p.x - f.x) < 2.6 && (p.x - f.x)*p.d < 0 && f.st === IDLE && r() < sharp*1.2) {
    const s = SHOTK[p.k]; if (s.lvl === 'l') m.hold = r() < 0.5 ? U | toward : D | B; else if (s.lvl === 'h') m.hold = r() < 0.6 ? D : B; else m.hold = r() < 0.5 ? B : U | toward;
    m.until = S.tick + 9; return m.hold; }
  if (f.st === JUMP) return d < 1.5 && f.vy < 2 && r() < 0.5 + lv*0.1 ? K : 0;
  if (f.st === ATK) return f.hit === 1 && f.sta > 20 && r() < 0.25 + lv*0.12 ? (f.mv === JAB && r() < 0.6 ? P : K) : 0;
  // the right moment: straight after its own slip, or while the other is still recovering from a blow that met nothing
  if (f.ctr > 0 && f.ctr < 22 && r() < 0.3 + lv*0.14) return d < 1.3 ? P : d < 1.65 ? K : toward;
  if (o.st === ATK && o.t > MOVES[o.mv].su + MOVES[o.mv].ac && !o.hit && d < 1.6 && r() < sharp*0.9) return d < 1.3 ? P : K;
  // out of breath: a careless one swings on regardless, a sharper one steps off and gets it back
  if (f.sta < 8 + lv*3 && lv > 1) { m.wait = 4; return d < 2.0 ? away | (r() < 0.3 ? B : 0) : 0; }
  if (m.wait > 0) { m.wait--; return d > 2.2 ? toward : d < 1.0 ? away : 0; }
  // attack: by distance
  const calm = 16 - lv*2;
  if (f.en >= 100 && f.st === IDLE) { if (d < 2.3 && r() < 0.2) { m.wait = 3; return X; } if (d >= 2.3) return toward; }
  if (d > 3.4) { if (f.cd === 0 && r() < 0.05 + lv*0.012) { m.wait = 6; return X; } if (r() < 0.012 + lv*0.004) { m.hold = U | toward; m.until = S.tick + 3; return m.hold; } return toward; }
  if (d > 1.55) { if (r() < 0.02 + lv*0.008) { m.hold = U | toward; m.until = S.tick + 3; return m.hold; } if (f.cd === 0 && r() < 0.012 + lv*0.004) { m.wait = 6; return X; } return toward; }
  m.wait = Math.floor(r()*calm) + 2;
  const q = r(); if (o.blk && !o.cr && q < 0.3 + lv*0.06) return D | K; if (o.blk && d < 1.0 && q < 0.6) return toward | P;
  return q < 0.34 ? P : q < 0.6 ? K : q < 0.76 ? D | K : q < 0.86 ? D | P : q < 0.92 ? toward | P : q < 0.92 + lv*0.012 ? away | K : away;
}
