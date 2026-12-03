// «Махач» — the rules of a one-on-one fight. The same file runs on the server (which decides everything), in the page
// for a fight against a bot, and in the page during an online fight to show the present before the server confirms it.
// Nothing here knows about drawing, sockets or time: a fight is a state and step(state, input of one, input of the other).
// Everything is counted in ticks, thirty to a second, and only with plain arithmetic, so every device gets the same result.
export const VERSION = '0.51';
export const TPS = 30, TICK_MS = 1000/TPS, DT = 1/TPS, HALF = 7, MAXD = 6.2, ROUND_T = 90*TPS, WINS = 2;
// breath: every blow spends it, it comes back while one is not swinging; WHIFF — how much longer a blow that met nothing takes to recover
export const STA = 100, WHIFF = 4, TIRED = 25, CHARGE = 15, SPRING = 8;   // (SPRING: a hold shorter than this — an ordinary tap — winds up nothing)
// what a player holds down
// (P — the left hand, P2 — the right; K — the left, front leg, K2 — the right, rear one; B — the guard; X — the slip)
export const L = 1, R = 2, U = 4, D = 8, P = 16, K = 32, B = 64, X = 128, P2 = 256, K2 = 512, KEYS = 1023;
const HANDS = P | P2, LEGS = K | K2, ATKS = HANDS | LEGS;
// The fighters, each of a school of their own: how fast, how tough, how hard the hands (pun), the legs (kik) and the
// throws (thr) hit, how much a blow at the right moment adds (ctrb), and the signature move on the special button
// (The signature moves that once sat on the special button were taken out at the owner's word; sig and cd are what is left of them.)
// Each has strengths and weaknesses: hp — health; arm — how much of every blow they take (less is better armour); spd — how
// fast they move; pow — how hard they hit; gas — how long their breath lasts (a blow costs breath divided by it);
// pun/kik/thr — what their school adds to the hands, the legs, the throw; ctrb — to blows at the right moment.
export const CHARS = [
  { id: 'grom', name: 'Polvon', style: 'Борец', spd: 2.1, hp: 215, arm: 0.88, pow: 1, gas: 0.8, pun: 1, kik: 1, thr: 1.4, ctrb: 1, about: 'Борец. Крепче всех держит удар и больнее бросает (БЛОК + рука), но медленный и быстро выдыхается.' },
  { id: 'iskra', name: 'Barchin', style: 'Кикбоксер', spd: 3.15, hp: 200, arm: 1.02, pow: 0.98, gas: 1.3, pun: 0.95, kik: 1.15, thr: 1, ctrb: 1, about: 'Кикбоксер. Самая быстрая и выносливая, ногами бьёт сильнее, но удар держит хуже всех.' },
  { id: 'moroz', name: 'Ayoz', style: 'Боксёр', spd: 2.4, hp: 200, arm: 1, pow: 1.22, gas: 0.95, pun: 1.1, kik: 0.9, thr: 1, ctrb: 1, about: 'Боксёр. Бьёт сильнее всех, особенно руками, и быстро «трясёт» голову; в остальном средний.' },
  { id: 'ten', name: 'Soya', style: 'Контрудар', spd: 2.75, hp: 195, arm: 1.05, pow: 0.97, gas: 1.12, pun: 1, kik: 1, thr: 1, ctrb: 1.35, about: 'Мастер контрудара: быстрый, удар «в момент» и ответ после уклона у него больнее всех; удар держит чуть хуже среднего.' },
];

// states of a fighter
export const IDLE = 0, JUMP = 1, ATK = 2, HIT = 3, BLK = 4, FALL = 5, LIE = 6, UP = 7, ICE = 8, DIZZY = 9, KO = 10, WIN = 11, DODGE = 12, ROCK = 13;
// Moves, in ticks: su — wind-up, ac — the ticks it can land, rc — recovery. lvl — where it goes: h the head, m the body,
// l the legs, t a grab (cannot be blocked). A guard held standing covers head and body, held low — body and legs.
// hs/bs — how long the one hit / the one who blocked cannot act; push — how hard they are shoved; kd — knocks down: [along, up].
// rng — how far the fist or the foot really gets from the middle of the one who throws it (measured on the movements
// themselves: a blow lands only where it can be seen to land); step — the small step in that goes with the blow.
// kind — p a hand, k a leg (for what the fighter's school adds). sta — the breath it costs.
// Blows of several hits: multi — when each lands, counted from the end of the wind-up; dm — how hard; lv — where each goes.
// The timings are those of real blows: a jab takes a sixth of a second to arrive, a kick to the head — two fifths.
export const MOVES = [null,
  { n: 'jab', su: 5, ac: 2, rc: 9, dmg: 6, rng: 0.7, step: 0.8, lvl: 'h', hs: 8, bs: 9, push: 2.2, stop: 2, sta: 7, kind: 'p' },
  { n: 'kick', su: 9, ac: 3, rc: 12, dmg: 11, rng: 0.67, rf: 0.81, step: 1.2, lvl: 'm', hs: 10, bs: 10, push: 3.4, stop: 3, sta: 12, kind: 'k' },
  { n: 'hook', su: 9, ac: 3, rc: 16, dmg: 13, rng: 0.95, step: 1.4, lvl: 'm', hs: 10, bs: 11, push: 2.4, stop: 4, sta: 14, kind: 'p' },
  { n: 'lowk', su: 7, ac: 3, rc: 12, dmg: 7, rng: 0.7, rf: 0.78, step: 1.8, lvl: 'l', hs: 8, bs: 9, push: 1.2, stop: 2, sta: 10, kind: 'k' },
  { n: 'airk', su: 4, ac: 30, rc: 0, dmg: 9, rng: 0.8, lvl: 'h', hs: 9, bs: 8, push: 2.6, stop: 3, air: 1, sta: 9, kind: 'k' },
  { n: 'throw', su: 6, ac: 2, rc: 14, dmg: 12, rng: 0.6, step: 1.2, lvl: 't', hs: 0, bs: 0, push: 0, stop: 4, kd: [3.4, 6], sta: 14 },
  // a step off the line (the counter-striker's own): no blow, but nothing can touch it for a moment and the next blow counts as a counter
  { n: 'step', su: 1, ac: 1, rc: 9, dmg: 0, rng: 0, lvl: 'x', sta: 8 },
  // a kick with a full turn (back + kick): slow to start and slow to recover, but it hits hard and knocks down
  { n: 'spin', su: 13, ac: 3, rc: 16, dmg: 18, rng: 0.89, step: 1.0, lvl: 'm', hs: 0, bs: 12, push: 3, stop: 6, kd: [3.2, 4.6], sta: 20, kind: 'k' },
  // the super: a dash and three blows in a row (jab, cross, a kick with a turn); the last one knocks down
  { n: 'super', su: 6, ac: 24, rc: 16, dmg: 8, rng: 0.9, lvl: 'm', hs: 11, bs: 13, push: 1, stop: 4, multi: [1, 9, 22], dm: [8, 9, 17], lv: ['h', 'h', 'm'], kn: ['p', 'p', 'k'], last: [3.6, 5.6], sta: 0 },
  // up + punch: the rear hand, slower than a jab and much harder; up + kick: a kick to the head, the hardest single blow
  { n: 'cross', su: 8, ac: 2, rc: 13, dmg: 11, rng: 0.78, step: 1.6, lvl: 'h', hs: 10, bs: 10, push: 3, stop: 3, sta: 11, kind: 'p' },
  { n: 'highk', su: 12, ac: 3, rc: 16, dmg: 16, rng: 0.66, rf: 0.59, step: 1.2, lvl: 'h', hs: 12, bs: 12, push: 3, stop: 5, sta: 17, kind: 'k' },
  // the signatures: the wrestler's shot at the legs (a grab at the end of a low dash), the boxer's three, the kickboxer's low-high
  { n: 'take', su: 10, ac: 3, rc: 16, dmg: 12, rng: 0.6, lvl: 't', hs: 0, bs: 0, push: 0, stop: 4, kd: [2.6, 4.5], sta: 16 },
  { n: 'trio', su: 5, ac: 21, rc: 14, dmg: 8, rng: 0.85, lvl: 'h', hs: 10, bs: 11, push: 1, stop: 2, multi: [1, 9, 20], dm: [5, 9, 11], lv: ['h', 'h', 'm'], sta: 22, kind: 'p' },
  // toward + punch: the lead hand round the side of a guard, short and heavy; back + punch: a blow from below with the rear hand,
  // short too — and the one blow a duck does not go under: one who ducks into it takes half as much again
  { n: 'hookh', su: 7, ac: 2, rc: 13, dmg: 10, rng: 0.52, step: 1.0, lvl: 'h', hs: 10, bs: 10, push: 2.4, stop: 3, sta: 11, kind: 'p' },
  { n: 'upper', su: 8, ac: 2, rc: 15, dmg: 13, rng: 0.5, step: 1.0, lvl: 'h', hs: 11, bs: 10, push: 2, stop: 4, sta: 13, kind: 'p' },
  { n: 'lohi', su: 7, ac: 15, rc: 16, dmg: 8, rng: 0.8, lvl: 'l', hs: 10, bs: 11, push: 1.5, stop: 3, multi: [1, 14], dm: [6, 14], lv: ['l', 'h'], sta: 22, kind: 'k' },
  // up + a hand: the swing over the top — the arm goes up and round and comes down on the head over a guard; slow, and heavy
  { n: 'over', su: 10, ac: 2, rc: 16, dmg: 14, rng: 0.72, step: 1.4, lvl: 'h', hs: 11, bs: 11, push: 2.6, stop: 4, sta: 14, kind: 'p' },
];
export const JAB = 1, KICK = 2, HOOK = 3, LOWK = 4, AIRK = 5, THROW = 6, STEP = 7, SPIN = 8, SUPER = 9, CROSS = 10, HIGHK = 11, TAKE = 12, TRIO = 13, HOOKH = 14, UPPER = 15, LOHI = 16, OVER = 17;
// the tick of a move at which its next blow lands (-1: none to come), and where that blow goes
export const nextHit = (m, t) => { if (!m.dmg) return -1; if (!m.multi) return t <= m.su + 1 ? m.su + 1 : -1; for (const n of m.multi) if (m.su + n >= t) return m.su + n; return -1; };
// is that blow thrown with a hand (p) or a leg (k)
export const kindAt = (m, t) => { if (!m.kn) return m.kind || ''; for (let n = 0; n < m.multi.length; n++) if (m.su + m.multi[n] >= t) return m.kn[n]; return m.kn[m.kn.length - 1]; };
export const levelAt = (m, t) => { if (!m.multi) return m.lvl; for (let n = 0; n < m.multi.length; n++) if (m.su + m.multi[n] >= t) return m.lv[n]; return m.lv[m.lv.length - 1]; };
// what a special throws: speed, height it flies at, level, damage; snow freezes for `ice` ticks
export const SHOTS = { wave: { v: 9, y: 0.25, lvl: 'l', dmg: 9, hs: 12, bs: 8, k: 1 }, fire: { v: 11.5, y: 1.3, lvl: 'h', dmg: 9, hs: 12, bs: 8, k: 2 }, snow: { v: 8.5, y: 0.95, lvl: 'm', dmg: 4, hs: 6, bs: 8, ice: 36, k: 3 } };
const SHOTK = [null, SHOTS.wave, SHOTS.fire, SHOTS.snow];
// BODY — how close two can stand, from middle to middle, halved; TORSO — from the middle of a body to its surface; PUSH — how far a blow shoves
const GRAV = 26, JUMPV = 9.6, BODY = 0.28, TORSO = 0.17, PUSH = 0.45, r4 = (v) => Math.round(v*10000)/10000;
export const PH_INTRO = 0, PH_FIGHT = 1, PH_FINISH = 2, PH_KO = 3, PH_END = 4;

function fighter(c, x, f) { const ch = CHARS[c]; return { c, x, y: 0, vx: 0, vy: 0, f, hp: ch.hp, st: IDLE, t: 0, mv: 0, hit: 0, stun: 0, cd: 0, cr: 0, blk: 0, pin: 0, wins: 0, jc: 0, inv: 0, hs: 0, combo: 0, air: 0, ch: 0, gone: 0, en: 0, dg: 0, dk: 0, sta: STA, sd: 0, ctr: 0, wk: 0, dl: 0, hd: 0, bd: 0, lg: 0, hq: 0, bk: 100, bq: 0, xr: 0, pf: 0, lh: 0, lt: 99, cg: 0, ds: 100, hk: 0 }; }
export function newFight(c0, c1) { return { tick: 0, ph: PH_INTRO, pt: 60, time: ROUND_T, round: 1, last: -1, won: -1, f: [fighter(c0, -2, 1), fighter(c1, 2, -1)], pr: [], pid: 1, ev: [] }; }
function reset(S) { for (let i = 0; i < 2; i++) { const o = S.f[i], n = fighter(o.c, i ? 2 : -2, i ? -1 : 1); n.wins = o.wins; n.en = o.en; n.ds = o.ds; n.bd = o.bd >> 1; n.lg = o.lg >> 1; S.f[i] = n; } S.pr = []; S.time = ROUND_T; S.ph = PH_INTRO; S.pt = 60; }

// ---- sending a fight over the wire, and copying it ------------------------------
const FK = ['c', 'x', 'y', 'vx', 'vy', 'f', 'hp', 'st', 't', 'mv', 'hit', 'stun', 'cd', 'cr', 'blk', 'pin', 'wins', 'jc', 'inv', 'hs', 'combo', 'air', 'ch', 'gone', 'en', 'dg', 'dk', 'sta', 'sd', 'ctr', 'wk', 'dl', 'hd', 'bd', 'lg', 'hq', 'bk', 'bq', 'xr', 'pf', 'lh', 'lt', 'cg', 'ds', 'hk'];
export function pack(S) { const a = [S.tick, S.ph, S.pt, S.time, S.round, S.last, S.won, S.pid]; for (const f of S.f) for (const k of FK) a.push(f[k]); for (const p of S.pr) a.push(p.id, p.o, p.x, p.k, p.d); return a; }
export function unpack(a) { const S = { tick: a[0], ph: a[1], pt: a[2], time: a[3], round: a[4], last: a[5], won: a[6], pid: a[7], f: [], pr: [], ev: [] }; let n = 8;
  for (let i = 0; i < 2; i++) { const f = {}; for (const k of FK) f[k] = a[n++]; S.f.push(f); }
  while (n + 4 < a.length) { S.pr.push({ id: a[n], o: a[n + 1], x: a[n + 2], k: a[n + 3], d: a[n + 4] }); n += 5; }
  return S; }
export const clone = (S) => unpack(pack(S));

const grounded = (f) => f.y <= 0 && (f.st === IDLE || f.st === ATK || f.st === HIT || f.st === BLK || f.st === ICE || f.st === DIZZY || f.st === ROCK);
const helpless = (f) => f.st === LIE || f.st === UP || f.st === KO || f.inv > 0 || f.gone;
// a blow begins: it is paid for in breath at once; thrown with less breath than it costs, it comes out weak
// Which blow a button gives. Each hand and each leg has a button of its own; the pad chooses the blow:
// a hand — straight (the left a jab, the right the heavier one); up — the swing over the top; back — a hook to the head;
// down — from below; with the guard held — a grab.
// a leg — to the body; up — to the head; down — to the legs; back — the kick with a turn.
// (Holding the pad toward the other is walking, not a choice of blow: it changes nothing, so one can walk in and hit.)
const blowOf = (b, k, toward) => b & HANDS ? (k & B ? THROW : k & D ? UPPER : k & U ? OVER : k & (L | R) & ~toward ? HOOKH : b & P ? JAB : CROSS) : k & D ? LOWK : k & U ? HIGHK : k & (L | R) & ~toward ? SPIN : KICK;
const BTN = [0, P, P2, K2, K], limbOf = (b) => b & P ? 1 : b & P2 ? 2 : b & K2 ? 3 : b & K ? 4 : 0;
// (lh — the limb the blow is thrown with: 1 the left hand, 2 the right, 3 the right leg, 4 the left)
function start(f, mv, b) { const c = Math.round(MOVES[mv].sta/CHARS[f.c].gas), kd = MOVES[mv].kind; f.lh = MOVES[mv].multi || !kd || mv === AIRK || mv === SPIN ? 0 : kd === 'p' ? (b & P2 ? 2 : 1) : b & K ? 4 : 3; f.lt = 0;
  f.st = ATK; f.mv = mv; f.t = 0; f.hit = 0; f.blk = 0; f.xr = 0; f.cg = 0; f.wk = f.sta < c ? 1 : 0; f.sta = Math.max(0, f.sta - c); if (c) f.sd = 24; f.vx += f.f*(MOVES[mv].step || 0); }

// one fighter, one tick: what the buttons do in the state it is in, then where it moves
function act(S, i, k) {
  const f = S.f[i], o = S.f[1 - i], ch = CHARS[f.c];
  if (f.hs > 0) { f.hs--; f.pin = k; return; }
  const press = k & ~f.pin; f.pin = k; if (f.cd > 0) f.cd--; if (f.inv > 0) f.inv--; if (f.ctr > 0) { if (--f.ctr === 0) f.pf = 0; } if (f.dl > 0) f.dl--;
  // breath comes back while one is not swinging, half as fast behind a guard
  // (a body that has been worked over holds less of it; a shaken head clears by itself if it is left alone for a while)
  if (f.sd > 0) f.sd--; else if (f.st !== ATK && f.st !== DODGE && f.sta < STA - (f.bd >> 1) && (!(f.blk || f.st === BLK) || S.tick & 1)) f.sta++;
  if (f.hq > 0) f.hq--; else if (f.hd > 0 && S.tick % 5 === 0) f.hd--;
  // a guard that has taken blows tires; left alone for a moment it comes back
  if (f.bq > 0) f.bq--; else if (f.bk < 100) f.bk = Math.min(100, f.bk + 2);
  if (f.lt < 99) f.lt++; if (f.hk > 0) f.hk--;
  const toward = o.x >= f.x ? R : L, dir = (k & R ? 1 : 0) - (k & L ? 1 : 0);
  if (f.st === IDLE) {
    f.f = o.x >= f.x ? 1 : -1; f.cr = k & D ? 1 : 0; f.blk = k & B ? 1 : 0; f.ch = 0; f.jc = 0;
    const near = Math.abs(o.x - f.x) < 1.0 && grounded(o) && o.st !== HIT && o.st !== BLK;
    // a dodge: stepping back or ducking at the very moment a blow is being wound up (or something thrown is about to land) slips it
    const m2 = o.st === ATK ? MOVES[o.mv] : null, nh = m2 ? nextHit(m2, o.t) : -1, blow = nh >= 0 && (m2.lvl !== 't' || o.mv === TAKE) && o.t <= nh && Math.abs(o.x - f.x) < m2.rng + TORSO + (o.mv === TAKE ? 1.6 : 0.5); let shot = false; for (const p of S.pr) if (p.o !== i && Math.abs(p.x - f.x) < 1.5 && (p.x - f.x)*p.d < 0) shot = true;
    // (The press may come at any moment from the start of the blow until it lands. A slip costs a little breath and cannot
    // be followed by another at once, so hammering the pad wears one out. A slip opens a moment for a counter.)
    // Three ways out, each for its own kind of blow: a step back (back) takes one away from anything, but away from the
    // answer too; a duck (down) goes under whatever comes at the head; a slip to the side (up) lets a hand go past, to the
    // head or to the body, and leaves one standing right there, the first to hit back.
    // The slip has a button of its own. With the pad down it is a duck, with the pad back a step back, with the pad up a slip
    // to the side; with nothing held the fighter takes the way out that suits what is coming — to the side of a hand, under a
    // kick to the head, back from anything else. It can be pressed at any time, but only a slip of a real blow opens a counter.
    const away = toward === R ? L : R, real = blow || shot;
    if (press & X && f.dl === 0) { f.st = DODGE; f.t = 0; f.blk = 0;
      f.dk = k & D ? 2 : k & away ? 1 : k & U || !blow ? (k & U || !shot ? 4 : 1) : kindAt(m2, o.t) === 'p' ? 4 : levelAt(m2, o.t) === 'h' ? 2 : 1;
      f.dg = f.dk === 2 ? 10 : f.dk === 4 ? 8 : 9; f.vx = f.dk === 1 ? -f.f*3.2 : 0; f.cr = f.dk === 2 ? 1 : 0; f.sta = Math.max(0, f.sta - 5); if (real) { f.en = Math.min(100, f.en + 10); f.ctr = 30; }
      // Pressed in the very last moment — within the two ticks before the blow lands — the slip is perfect: one is free sooner,
      // the other is left open longer, some breath comes back, and the answer that follows is the hardest blow in the game.
      const perfect = blow && nh - o.t <= 2 ? 1 : 0; if (perfect) { f.pf = 1; f.ctr = 40; f.dg -= 3; o.xr = 7; f.sta = Math.min(STA - (f.bd >> 1), f.sta + 12); f.en = Math.min(100, f.en + 12); }
      S.ev.push([12, f.x, 1.2, i, f.dk, perfect, real ? 1 : 0]); }
    // (the fourth button, once the special and the super, was taken out at the owner's word: X does nothing now)
    // hands: a jab; with "up" — a hook to the head; with "down" — from below; forward — the rear hand; back — a hook to the body;
    // with the guard held — a grab.
    // legs: a kick to the body; with "up" — to the head; with "down" — to the legs; with "back" — the kick with a turn.
    else if (press & ATKS) { const b = BTN[limbOf(press)]; start(f, blowOf(b, k, toward), b); }
    // (behind a guard or low one still moves — only slower)
    else { const want = dir*ch.spd*(dir === f.f ? 1 : 0.8)*(1 - 0.45*f.lg/100)*(f.blk ? 0.55 : f.cr ? 0.4 : 1); f.vx += (want - f.vx)*0.4; if (Math.abs(f.vx - want) < 0.05) f.vx = want; }   // a body does not start or stop at once; beaten legs carry it slower
  } else if (f.st === DODGE) { f.t++; if (--f.dg <= 0) { f.st = IDLE; f.t = 0; f.dk = 0; f.cr = 0; f.dl = 10; }
  } else if (f.st === JUMP) {
    f.t++; if (press & ATKS && !f.air) { f.air = 1; start(f, AIRK, 0); }
  } else if (f.st === ATK) {
    // A blow wound up like a spring: while its button is held, the wind-up goes on at half speed and gathers power — up to three
    // quarters more — at the price of some breath; let go (or wound up all the way) and the rest of it shoots out twice as fast.
    let m = MOVES[f.mv]; const mine = BTN[f.lh];
    // The pad may come a moment after the button (a swipe on the button, or two keys not quite together): in the first ticks
    // the blow that has just begun still turns into the one the pad asks for.
    if (mine && f.t <= Math.min(6, m.su) && !f.hit && f.cg >= 0 && press & (U | D)) { const nx = blowOf(mine, k & ~B, toward); if (nx !== f.mv) { const g = CHARS[f.c].gas, c0 = Math.round(m.sta/g), c1 = Math.round(MOVES[nx].sta/g); f.sta = Math.max(0, f.sta + c0 - c1); f.mv = nx; m = MOVES[nx]; } }
    const btn = mine || (m.kind === 'k' ? LEGS : 0);
    // (only while held without a break since the press: let go once and it is let go — tapping fast does not wind anything up)
    const held = btn && !m.multi && f.t < m.su && k & btn && f.cg >= 0 && f.cg < CHARGE && f.sta > 0;
    if (held) { f.cg = Math.min(CHARGE, f.cg + 2); if (f.cg & 2) f.t++; else f.sta--; }
    else { if (f.cg > 0) f.cg = -f.cg; if (f.cg <= -SPRING && f.t < m.su) f.t = Math.min(m.su, f.t + 2); else f.t++; } if (f.mv === SUPER) f.vx = f.t <= m.su ? f.f*9*Math.min(1, f.t/3) : f.t < m.su + 24 ? f.f*Math.max(1.2, Math.abs(f.vx)*0.55) : 0;
    if (f.mv === TAKE) { if (f.t <= m.su) f.vx = f.f*6.5*Math.min(1, f.t/3); } else if (m.multi && f.mv !== SUPER && f.t < m.su + m.ac) f.vx = f.f*1.1;
    // A series. The punch button pressed again while a blow of the hand is on its way is remembered, and as soon as that blow
    // has landed or gone past the next starts straight out of it, without the way home: the other hand each time — left,
    // right, left, right — or the blow the pad asks for; a kick can close the series. It goes on for as long as the button
    // is pressed and there is breath for the next blow. Kicks go the same way: the kick button pressed again and again gives
    // right leg, left leg, right leg. Tapped with a pause between, every blow is the first one again.
    const hand = m.kind === 'p' && !m.multi, leg = m.kind === 'k' && !m.multi && f.mv !== SPIN;
    if ((hand || leg) && press & ATKS) f.ch = limbOf(press);
    // One hand after the other is the fastest thing there is: the second hand is already on its way while the first comes
    // home, so it starts sooner and with part of its wind-up behind it. The same hand twice has to come home first.
    const swap = hand && f.ch && f.ch <= 2 && f.ch !== f.lh && f.lh > 0;
    if (f.y <= 0 && f.ch && (hand || leg) && f.t >= (swap ? (f.hit ? m.su + 1 : m.su + m.ac) : m.su + m.ac + 2) + f.xr) {
      const b = BTN[f.ch], nx = blowOf(b, k & ~B, toward), next = nx === SPIN ? KICK : nx;
      f.ch = 0; if (f.sta >= MOVES[next].sta) { start(f, next, b); if (swap && MOVES[next].kind === 'p') f.t = Math.min(4, MOVES[next].su - 4); return move(S, f, i); } }
    // a blow that met nothing: more breath gone, and longer before one is ready again
    const missed = m.dmg > 0 && !f.hit && f.mv !== AIRK; if (missed && f.t === m.su + m.ac + 1) f.sta = Math.max(0, f.sta - (m.sta >> 1));
    // The way home of a blow can be cut short: a quarter of the way back (a little more after a miss, or after one's blow was
    // slipped) a step or the guard takes over at once. The full way home still holds anyone who does nothing.
    const home = m.su + m.ac + Math.ceil(m.rc*0.25) + (missed ? 2 : 0) + f.xr;
    if (!m.multi && f.t >= home && k & (((L | R) & ~toward) | B | X) && f.y <= 0 && !f.ch) { f.st = IDLE; f.t = 0; f.mv = 0; f.wk = 0; f.blk = k & B ? 1 : 0; f.pin &= ~X; }
    else if (f.mv !== AIRK && f.t >= m.su + m.ac + m.rc + (missed ? WHIFF : 0) + f.xr) { f.st = IDLE; f.t = 0; f.mv = 0; f.wk = 0; }
  } else if (f.st === HIT || f.st === BLK || f.st === ROCK) { if (f.st === HIT && f.t++ < 4 && press & X) S.ev.push([17, f.x, 1.5, i, 1]);
    // Taken a blow, one is not helpless until the next: after a sixth of a second the guard can come up, or a step back or a
    // slip can be tried against the blow on its way. (A way out pressed in that moment is kept as a fresh press, so the stance
    // that comes next sees it.) Only a fighter who swims (ROCK) has to wait it out.
    if (f.st === HIT && f.t >= 5 && k & (B | X | (toward === R ? L : R))) { f.st = IDLE; f.t = 0; f.stun = 0; f.blk = k & B ? 1 : 0; f.cr = 0; f.pin &= ~X; }
    else if (--f.stun <= 0) { f.st = IDLE; f.t = 0; f.blk = k & B ? 1 : 0; f.cr = k & D ? 1 : 0; }   // a guard that is still held holds from the first moment
  } else if (f.st === ICE) { if (--f.stun <= 0) { f.st = IDLE; f.t = 0; }
  } else if (f.st === LIE) { if (++f.t >= 16) { f.st = UP; f.t = 0; }
  // Getting up is a moment of one's own, not the other's: nothing can touch the one who rises for a little while yet; one who
  // holds the guard while rising stands up behind it, whole again; one who holds "back" rises with a step away.
  } else if (f.st === UP) { if (++f.t >= 8) { f.st = IDLE; f.t = 0; f.inv = 12; f.bk = 100; f.bq = 0; f.blk = k & B ? 1 : 0; f.cr = k & D ? 1 : 0; if (k & (toward === R ? L : R)) f.vx = -f.f*3; }
  } else if (f.st === DIZZY || f.st === WIN || f.st === KO || f.st === FALL) f.t++;
  move(S, f, i);
}
// moving: gravity in the air, friction for one who was shoved
function move(S, f, i) {
  if (f.y > 0 || f.vy > 0) { f.vy -= GRAV*DT; f.y += f.vy*DT;
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.vx = 0;
      if (f.st === FALL) { f.st = f.hp <= 0 && S.ph !== PH_FINISH ? KO : LIE; f.t = 0; S.ev.push([5, f.x, 0, i]); } else if (f.st === JUMP || (f.st === ATK && f.mv === AIRK)) { f.st = IDLE; f.t = 0; f.mv = 0; f.wk = 0; } } }
  else if (f.st !== IDLE) f.vx *= 0.78;
  f.x += f.vx*DT;
}

// did the blow of `a` reach `d`, and what came of it
function strike(S, ai) {
  const a = S.f[ai], d = S.f[1 - ai]; if (a.st !== ATK || a.hs > 0) return;
  const m = MOVES[a.mv], ca = CHARS[a.c]; if (!m.dmg) return; let dmg = m.dmg, kd = m.kd, lvl = m.lvl;
  let nth = 0; if (m.multi) { nth = m.multi.indexOf(a.t - m.su); if (nth < 0 || nth < a.hit) return; dmg = m.dm[nth]; lvl = m.lv[nth]; kd = nth === m.multi.length - 1 ? m.last || null : null; } else if (a.hit || a.t <= m.su || a.t > m.su + m.ac) return;
  if (helpless(d)) return;
  // one who dodged: a step back slips anything for a moment; a duck slips all but what comes low
  if (d.st === DODGE && (d.dk === 1 ? d.t <= 8 : d.dk === 2 ? lvl === 'h' && a.mv !== UPPER : (m.kn ? m.kn[nth] : m.kind) === 'p')) return;
  const dx = (d.x - a.x)*a.f; if (dx < -0.3 || dx > (a.lh === 4 && m.rf ? m.rf : m.rng) + TORSO) return;   // (rf — the reach of the same kick with the front leg)
  const dAir = d.y > 0.45;
  if (a.mv === AIRK) { if (a.y - d.y > 1.5 || a.y - d.y < -1) return; }
  else if (lvl === 't') { if (dAir || d.st === HIT || d.st === BLK || d.st === FALL) return; }
  else if (dAir && !m.air) return;
  else if (lvl === 'l' && d.y > 0.3) return;
  // what the fighter's school adds to the hands, the legs, the throws
  dmg *= m.kind === 'p' ? ca.pun : m.kind === 'k' ? ca.kik : lvl === 't' ? ca.thr : 1;
  if (Math.abs(a.cg) >= SPRING) dmg *= 1 + 0.05*Math.abs(a.cg);
  if (a.mv === UPPER && (d.cr || (d.st === DODGE && d.dk === 2))) dmg *= 1.5;
  // a tired arm hits softer: full power with half the breath left, down to seven tenths with none; a blow begun without the breath for it — half
  dmg *= a.wk ? 0.5 : 0.7 + 0.3*Math.min(1, a.sta/50);
  const blocked = land(S, ai, lvl, dmg, m.hs, m.bs, m.push, kd, m.stop, d.x - a.f*0.3, a.mv === AIRK ? a.y + 0.5 : lvl === 'l' ? 0.3 : lvl === 'h' ? 1.4 : 1.05, 0, 1);
  a.hit = m.multi ? nth + 1 : blocked ? 2 : 1;
}
// a blow or a shot of fighter ai lands on the other: blocked or not, damage, what state they are left in
// (melee — a blow of the body, not something thrown. Returns whether it was blocked.)
function land(S, ai, lvl, dmg, hs, bs, push, kd, stop, x, y, ice, melee) {
  const a = S.f[ai], d = S.f[1 - ai], side = d.x >= a.x ? 1 : -1;
  const facing = (a.x - d.x)*d.f >= 0; let guard = d.blk && facing && d.y <= 0 && (d.st === IDLE || d.st === BLK) && lvl !== 't' && (d.cr ? lvl !== 'h' : lvl !== 'l');
  // holding a guard costs breath with every blow taken on it; with none left the guard is knocked aside
  // A guard is not a wall. Every blow taken on it wears it down, and a guard worn through is knocked aside: that blow
  // lands whole and stuns longer. A part of every blow comes through anyway — a quarter, and half of a blow to the body
  // taken on a guard held high. A kick to the legs met by a low guard is checked: it is the kicker's shin that suffers.
  if (guard && melee) { d.bk -= Math.round(dmg*1.7) + 4; d.bq = 45; d.sta = Math.max(0, d.sta - 2); d.sd = Math.max(d.sd, 10); if (d.bk <= 0) { d.bk = 45; guard = false; hs += 8; S.ev.push([14, x, y, ai]); } else if (lvl === 'l') { a.lg = Math.min(95, a.lg + 10); a.hs += 4; } }
  if (guard) { d.hk = 0; const chip = Math.min(d.hp - 1, Math.ceil(dmg*(melee && lvl === 'm' && !d.cr ? 0.5 : 0.25))); if (chip > 0) d.hp -= chip; a.en = Math.min(100, a.en + 2); d.en = Math.min(100, d.en + 3); d.st = BLK; d.stun = bs; d.vx = side*push*0.7*PUSH; a.hs = Math.max(a.hs, 0) + Math.max(1, stop - 1); d.hs = Math.max(1, stop - 1); S.ev.push([2, x, y, ai]); return true; }
  // the right moment: a blow that follows one's own slip, or catches the other in the middle of theirs, hurts more and stuns longer
  const bonus = !melee ? 0 : a.ctr > 0 ? (a.pf ? 3 : 2) : d.st === ATK ? 1 : 0; if (bonus >= 2) { a.ctr = 0; a.pf = 0; } if (bonus) { dmg *= (bonus === 3 ? 2 : bonus === 2 ? 1.6 : 1.35)*CHARS[a.c].ctrb; hs += bonus === 3 ? 9 : 5; }
  // one who is already swimming and takes another to the head goes down
  const swims = d.st === ROCK && lvl === 'h' && melee; if (swims) { dmg *= 1.4; kd = kd || [2.4, 4.6]; }
  // (a blow counts as part of the same combination while the one hit has not got a guard up or got away: hk is the half second
  // after a blow in which the next one still counts)
  const chained = d.st === HIT || d.st === FALL || d.st === ICE || d.hk > 0; a.combo = chained ? a.combo + 1 : 1; d.hk = 16;
  // (ds — a handicap in percent: a bot on the first floors of the tower hits softer)
  const hurt = Math.max(1, Math.round(dmg*a.ds/100*CHARS[a.c].pow*CHARS[d.c].arm*Math.max(0.4, 1 - 0.12*(a.combo - 1))));
  // Where it landed matters. The body: breath goes, and less of it comes back for the rest of the fight. The legs: they
  // carry slower and slower, and beaten enough they give way. The head: it is shaken, and shaken enough — the fighter swims.
  let down = 0;
  if (melee && lvl === 'm') { d.sta = Math.max(0, d.sta - Math.round(hurt*0.6)); d.sd = Math.max(d.sd, 15); d.bd = Math.min(100, d.bd + Math.round(hurt*1.1)); }
  else if (melee && lvl === 'l') { d.lg += Math.round(hurt*2.6); if (d.lg >= 100) { d.lg = 60; down = 1; kd = kd || [1.2, 3.2]; } }
  else if (melee && lvl === 'h') { d.hd = Math.min(100, d.hd + Math.round(hurt*2.3*(bonus ? 1.4 : 1)*(CHARS[a.c].pun > 1 ? 1.15 : 1))); d.hq = 50; }
  const finish = S.ph === PH_FINISH; d.hp = Math.max(0, d.hp - hurt); a.en = Math.min(100, a.en + Math.round(hurt*1.3)); d.en = Math.min(100, d.en + Math.round(hurt*0.7)); a.hs = d.hs = stop + (d.hp <= 0 ? 6 : 0);
  if (finish) { d.st = KO; d.t = 0; d.gone = 1; d.vx = 0; S.ev.push([8, d.x, 1, ai]); return; }
  const air = d.y > 0;
  if (ice && d.st !== ICE && !air && d.hp > 0) { d.st = ICE; d.stun = ice; d.vx = 0; d.blk = 0; S.ev.push([4, d.x, 1, ai]); return; }
  if (swims || down) S.ev.push([16, x, y, ai, swims ? 1 : 2]);
  // the head has had too much: swimming, unable to guard or answer for nearly two seconds
  if (d.hd >= 100 && !kd && !air && d.hp > 0) { d.hd = 50; d.st = ROCK; d.stun = 52; d.vx = side*push*PUSH; d.blk = 0; d.cr = 0; S.ev.push([15, x, y, ai]); S.ev.push([hurt >= 13 ? 3 : 1, x, y, ai, a.combo, bonus]); return false; }
  if (kd || air || d.hp <= 0) { const k = kd || [2, 5]; d.jc++; d.st = FALL; d.t = 0; d.vx = side*k[0]; d.vy = k[1]; d.y = Math.max(d.y, 0.02); d.blk = 0; d.cr = 0; if (d.jc > 2) d.inv = 40; }
  else { d.st = HIT; d.t = 0; d.stun = hs; d.vx = side*push*PUSH; d.blk = 0; }
  S.ev.push([hurt >= 13 || Math.abs(a.cg) >= 10 ? 3 : 1, x, y, ai, a.combo, bonus]);
  return false;
}

// One tick. k0, k1 — what each player holds. Events of the tick are left in S.ev as [kind, x, y, who, more]:
// 1 a hit, 2 blocked, 3 a heavy hit (for 1 and 3 `more` is the count of the combo, then 1 — caught in the middle of their own blow, 2 — a counter after a slip, 3 — after a perfect slip),
// 4 frozen, 5 fell, 6 a special thrown, 7 a blink, 8 finished off, 9 round over, 10 fight!, 11 finish him, 12 a slip (more: 1 back, 2 under, 3 the step off the line, 4 to the side; then 1 if it was perfect), 17 a way out pressed at the wrong moment (more: 0 too early, 1 too late), 13 the super, 14 a guard knocked aside,
// 15 the head has had too much — swimming, 16 down (more: 1 — hit again while swimming, 2 — the legs gave way)
export function step(S, k0, k1) {
  S.tick++; S.ev = [];
  if (S.ph === PH_END) return S;
  if (S.ph === PH_INTRO) { if (--S.pt <= 0) { S.ph = PH_FIGHT; S.ev.push([10, 0, 0, 0]); } k0 = k1 = 0; S.f[0].pin = S.f[1].pin = 0; }
  const free = S.ph === PH_FIGHT || S.ph === PH_FINISH, ks = [k0, k1];
  for (let i = 0; i < 2; i++) { const f = S.f[i]; act(S, i, free && f.hp > 0 && f.st !== DIZZY && f.st !== KO && f.st !== WIN ? ks[i] & KEYS : 0); }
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
      // (There used to be a pause here in the deciding round, the loser left swaying to be finished off. It is gone: one who is
      // out is out, and until then everybody can fight.)
      over(S, w); }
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
export function bot(S, i, m) { const k = bot0(S, i, m); if (!(k & (P | K))) return k; const o = S.f[1 - i], tw = o.x >= S.f[i].x ? R : L, aw = tw === R ? L : R, rest = k & (B | X);
  // (the bot below still asks with the old pad of one punch and one kick button; here that is turned into the buttons of today)
  // hands: plain — the left straight; up — the right straight; toward — a left hook; down — a right hook (or the swing over the
  // top); back — from below with the right
  if (k & P) return rest | (k & B ? P : k & U ? P2 : k & tw ? aw | P : k & D ? (m.rnd() < 0.5 ? aw | P2 : U | P2) : k & aw ? D | P2 : P);
  // legs: mostly the rear one, the heavier
  return rest | (k & (U | D)) | (k & aw) | (m.rnd() < 0.7 ? K2 : K); }
function bot0(S, i, m) {
  const f = S.f[i], o = S.f[1 - i], dx = o.x - f.x, d = Math.abs(dx), toward = dx >= 0 ? R : L, away = dx >= 0 ? L : R, lv = m.lv, r = m.rnd, ch = CHARS[f.c];
  if (S.ph !== PH_FIGHT && S.ph !== PH_FINISH) return 0;
  if (S.ph === PH_FINISH && S.last === i) return d > 0.8 ? toward : (S.tick % 6 < 2 ? K : 0);
  if (f.st === UP || f.st === LIE) return r() < 0.3 + lv*0.14 ? B : 0;
  if (f.st !== IDLE && f.st !== ATK) { m.hold = 0; return 0; }
  if (m.until > S.tick) return m.hold;
  m.hold = 0;
  // a slip it has made up its mind to try: pressed late, the sharper ones in the very last moment
  if (m.slip) { const due = S.tick >= m.slip, kk = m.slipK; if (due) m.slip = 0; if (due && o.st === ATK && f.st === IDLE && f.dl === 0) return kk; }
  // A bot sees a blow only after the time a person needs to see it — a quarter of a second for the first floors, a tenth
  // for the last — so a quick jab simply gets through to a slow one. And it does not always see it even then.
  const react = [0, 9, 7, 6, 4, 3][lv], sharp = 0.02 + lv*0.15, om = o.st === ATK ? MOVES[o.mv] : null, nh = om ? nextHit(om, o.t) : -1;
  // defence: a blow on its way — slip it the right way, step off the line, or put the right guard up (high for head and body, low for legs)
  if (nh >= 0 && o.t >= react && d < om.rng + TORSO + (o.mv === TAKE ? 1.6 : 0.35) && f.st === IDLE && r() < sharp) {
    const lvl = levelAt(om, o.t), wait = nh - 3 - o.t;
    if (lvl === 't' && o.mv !== TAKE) { m.hold = away; m.until = S.tick + 4; return m.hold; }
    if (!m.slip && !(f.pin & X) && f.dl === 0 && wait >= 0 && f.sta > 15 && r() < (lv === 1 ? 0.05 : (lvl === 't' ? 0.2 : f.bk < 35 ? 0.2 : 0.03) + lv*0.14)) { const hand = kindAt(om, o.t) === 'p', q = r(); m.slip = S.tick + Math.max(1, wait + (r() < (lv - 3)*0.3 ? 1 : 0)); m.slipK = X | (lvl === 'l' || lvl === 't' ? away : hand ? (o.mv === UPPER ? (q < 0.7 ? U : away) : q < 0.6 ? U : lvl === 'h' && q < 0.8 ? D : away) : lvl === 'h' ? (q < 0.65 ? D : away) : away); m.until = m.slip; return 0; }
    if (f.bk < 25 && lv > 1) { m.hold = away; m.until = S.tick + 5; return m.hold; }
    if (lvl === 't') { m.hold = away; m.until = S.tick + 5; return m.hold; }
    m.hold = B | (lvl === 'l' ? D : 0); m.until = S.tick + 6; return m.hold; }
  if (f.st === ATK) return f.hit === 1 && f.sta > 20 && r() < 0.25 + lv*0.12 ? (f.mv === JAB ? (r() < 0.45 ? P : r() < 0.6 ? U | P : K) : r() < 0.5 ? D | K : K) : 0;
  // the right moment: straight after its own slip, or while the other is still recovering from a blow that met nothing, or swimming
  if (f.ctr > 0 && f.ctr < 26 && r() < 0.3 + lv*0.14) return d < 0.84 ? P : d < 1.0 ? (r() < 0.5 ? U | P : K) : toward;
  if (o.st === ATK && nh < 0 && !o.hit && o.t >= om.su + om.ac + react && d < 1.0 && r() < sharp*0.9) return d < 0.84 ? P : lv > 2 && r() < 0.5 ? U | P : K;
  if (o.st === ROCK && r() < 0.4 + lv*0.1) return d < 1.0 ? U | P : toward;
  // out of breath: a careless one swings on regardless, a sharper one steps off and gets it back
  if (f.sta < 8 + lv*3 && lv > 1) { m.wait = 4; return d < 1.3 ? away | (r() < 0.3 ? B : 0) : 0; }
  if (m.wait > 0) { m.wait--; return d > 1.35 ? toward : d < 0.62 ? away : 0; }
  // attack: by distance
  const calm = 8 + lv*2.5;   // (a sharper one waits for its moment longer)
  if (d > 2.4) return toward;
  if (d > 0.9) return toward;
  m.wait = Math.floor(r()*calm) + 2;
  // where to aim: under or over the guard that is up, at the head that is already shaken, at the legs that are nearly gone;
  // and what reaches: the hands only from close in, the short hooks from closer still
  const q = r(), think = r() < 0.05 + lv*0.19, hands = d < 0.84, tight = d < 0.66, low = d < 0.84;
  if (!hands && d > 0.82 && !(d < 1.4 && r() < 0.5 - lv*0.1)) return toward;
  if (think && o.blk) { if (o.cr) return hands ? (q < 0.5 ? P : U | P) : U | K; return tight && q > 0.6 ? B | P : low ? D | K : toward; }
  if (think && (o.cr || (o.st === DODGE && o.dk === 2)) && tight) return away | P;
  if (think && o.hd > 60) return hands ? (q < 0.5 ? U | P : P) : U | K;
  if (think && o.lg > 60) return low ? D | K : toward;
  if (!hands) return q < 0.4 ? toward : q < 0.6 ? U | P : q < 0.82 ? K : U | K;
  return q < 0.28 ? P : q < 0.4 ? U | P : q < 0.5 ? D | P : q < 0.62 ? K : q < 0.74 ? D | K : q < 0.8 ? U | K : q < 0.88 ? (tight ? toward | P : P) : q < 0.93 ? (tight ? away | P : U | P) : q < 0.96 ? (tight ? B | P : P) : q < 0.96 + lv*0.008 ? away | K : away;
}
