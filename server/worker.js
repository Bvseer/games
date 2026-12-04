// One bot with all the games. This worker serves the menu page and the games that live on this site, answers the bot,
// and runs the shared ocean of «Глубина»: a Durable Object that steps sim.js twenty times a second and tells every phone
// what is in its sight.
import * as G from '../glubina/sim.js';
import * as F from '../mahach/sim.js';
import { GAMES, linkOf } from '../games.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, CORS) });
const hex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();
async function hmac(key, msg) { const k = await crypto.subtle.importKey('raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return crypto.subtle.sign('HMAC', k, enc.encode(msg)); }
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
const FRESH = 7*24*3600, TICK = G.TICK_MS, KEEP = 7*24*3600*1000;
// the bot's own username: asked from Telegram once and remembered for as long as this copy of the worker lives
let BOT = null;
async function botName(env) { if (env.BOT_NAME) return env.BOT_NAME; if (!BOT && env.BOT_TOKEN) { const r = await tg(env, 'getMe', {}); if (r && r.ok && r.result) BOT = r.result.username; } return BOT || ''; }
const cleanName = (u) => String(u.first_name || u.username || 'Рыба').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Рыба';

// who is asking: Telegram signs the data it hands to a Mini App with the bot's token.
// The test copy (GUEST = "1") also lets a plain browser in: "guest:<id>:<name>".
async function whoIs(init, env) {
  if (!init || typeof init !== 'string' || init.length > 4096) return null;
  if (env.GUEST === '1' && init.startsWith('guest:')) { const p = init.split(':'); if (!/^[a-z0-9]{4,16}$/.test(p[1] || '')) return null; return { id: 'g' + p[1], name: cleanName({ first_name: p.slice(2).join(':') }) }; }
  if (!env.BOT_TOKEN) return null;
  const p = new URLSearchParams(init), hash = p.get('hash'); if (!hash) return null;
  const lines = []; for (const [k, v] of p) if (k !== 'hash') lines.push(k + '=' + v); lines.sort();
  const secret = await hmac('WebAppData', env.BOT_TOKEN), sign = hex(await hmac(secret, lines.join('\n')));
  if (!same(sign, hash)) return null;
  const at = parseInt(p.get('auth_date') || '0', 10); if (!(at > 0) || Date.now()/1000 - at > FRESH) return null;
  let u = null; try { u = JSON.parse(p.get('user') || 'null'); } catch (e) {}
  if (!u || !Number.isSafeInteger(u.id)) return null;
  return { id: String(u.id), name: cleanName(u) };
}
async function tg(env, method, body) { try { return await (await fetch('https://api.telegram.org/bot' + env.BOT_TOKEN + '/' + method, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); } catch (e) { return null; } }

// ---- one ocean --------------------------------------------------------------
export class Sea {
  // It comes to life with the first fish in and falls asleep when the last one leaves. How far each player has grown is
  // written down, so a dropped connection or a restart of the server costs nothing: come back within a week and go on.
  constructor(state, env) { this.state = state; this.env = env; this.socks = new Map(); this.O = null; this.timer = null; this.acc = 0; this.last = 0; }
  send(ws, o) { try { ws.send(typeof o === 'string' || o instanceof ArrayBuffer ? o : JSON.stringify(o)); } catch (e) {} }
  async fetch(request) {
    const path = new URL(request.url).pathname;
    // The owner's gift (the bot's /titan command, which asks for the key): put somebody on a rung of the ladder, at once if they
    // are in the water right now. From the titan up that is in the abyss.
    if (path === '/grant') { const id = request.headers.get('X-Uid'), old = (await this.state.storage.get('u:' + id)) || {}, st = Math.min(Math.max(+request.headers.get('X-Stage') | 0, 0), G.STAGES.length - 1), len = G.STAGE_LEN[st], east = st > G.GATE ? 1 : 0;
      await this.state.storage.put('u:' + id, { at: Date.now(), stage: st, mass: len*len, score: old.score || 0, best: Math.max(old.best | 0, st), eaten: old.eaten || 0, east, m2: 1 });
      for (const v of this.socks.values()) if (v.id === id && this.O && !v.p.role) { this.O.rise(v.p, st, !!east); v.p.best = Math.max(v.p.best | 0, st); } return json({ ok: true, stage: st, name: G.SPECIES[G.STAGES[st]].ru }); }
    // (For a few hours the abyss was a sea of its own, kept in an object of its own. This hands over what somebody had there, once.)
    if (path === '/old') { const k = 'u:' + request.headers.get('X-Uid'), u = await this.state.storage.get(k); if (u) await this.state.storage.delete(k); return json({ ok: true, u: u || null }); }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('ws only', { status: 426 });
    const id = request.headers.get('X-Uid'); let name = 'Рыба'; try { name = decodeURIComponent(request.headers.get('X-Name') || 'Рыба'); } catch (e) {}
    const role = request.headers.get('X-Role') === '1' ? 1 : 0; let saved = await this.state.storage.get((role ? 'f:' : 'u:') + id);
    if (!role && !(saved && saved.m2)) { try { const o = (await (await this.env.SEAS.get(this.env.SEAS.idFromName('sea2')).fetch(new Request('https://sea/old', { headers: { 'X-Uid': id } }))).json()).u;
        if (o && Date.now() - o.at < KEEP) { const st = Math.min(G.GATE + (o.stage | 0), G.STAGES.length - 1); if (!saved || (saved.stage | 0) <= st) saved = { at: Date.now(), stage: st, mass: Math.max(G.STAGE_LEN[st]**2, (o.mass || 0)*36), score: (o.score || 0) + (saved ? saved.score || 0 : 0), best: st, eaten: (o.eaten || 0) + (saved ? saved.eaten || 0 : 0), east: 1 }; } } catch (e) {}
      saved = Object.assign(saved || { at: 0, stage: 0, mass: 0 }, { m2: 1 }); await this.state.storage.put('u:' + id, saved); }
    const pair = new WebSocketPair(), [client, server] = Object.values(pair); server.accept();
    let old = null; for (const [ws, v] of this.socks) if (v.id === id) { old = v; this.send(ws, { t: 'no', why: 'ты зашёл с другого окна' }); try { ws.close(4000, 'again'); } catch (e) {} this.socks.delete(ws); }
    if (!old && this.socks.size >= G.MAXP) { this.send(server, { t: 'no', why: 'океан полон' }); try { server.close(4002, 'full'); } catch (e) {} return new Response(null, { status: 101, webSocket: client }); }
    if (!this.O) { this.O = new G.Ocean(); this.acc = 0; this.last = Date.now(); this.timer = setInterval(() => this.tick(), TICK); }
    let p = old && old.p; if (p && (p.role || 0) !== role) { this.O.leave(p); p = null; }
    if (!p && role) { p = this.O.join(id, name, 1); if (saved && Date.now() - saved.at < KEEP && saved.gear) { for (const k of G.GEAR_KEYS) p.gear[k] = Math.min(Math.max(saved.gear[k] | 0, 0), G.GEAR[k].cost.length - 1); p.coins = Math.max(0, saved.coins | 0); p.live = Math.min(5, Math.max(0, saved.live | 0)); p.meat = Math.min(9, Math.max(0, saved.meat | 0)); p.score = saved.score || 0; p.caught = p.eaten = saved.caught || 0; this.O.sail(p); } }
    if (!p) { p = this.O.join(id, name); if (saved && Date.now() - saved.at < KEEP && (saved.stage > 0 || saved.mass > p.mass)) { this.O.rise(p, Math.min(saved.stage, G.STAGES.length - 1), !!saved.east); p.mass = Math.max(p.mass, Math.min(saved.mass || 0, G.MAX_LEN**2)); p.len = Math.sqrt(p.mass); p.score = saved.score || 0; p.best = saved.best || p.stage; p.eaten = saved.eaten || 0; } }
    p.name = name; this.socks.set(server, { id, name, p, seen: Date.now() });
    this.send(server, { t: 'hi', id: p.id, v: G.VERSION, tick: this.O.tick }); this.send(server, { t: 'r', p: this.O.roster() });
    server.addEventListener('message', (e) => this.onMessage(server, e.data));
    const gone = () => this.leave(server); server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  onMessage(ws, data) { const v = this.socks.get(ws); if (!v || typeof data !== 'string' || data.length > 300) return; let m; try { m = JSON.parse(data); } catch (e) { return; } v.seen = Date.now(); const p = v.p;
    if (m.t === 'o') this.O && this.O.order(p, m.s | 0, (+m.x || 0)/100, (+m.y || 0)/100, !!m.d, +m.l || 0, (+m.a || 50)/100);
    else if (m.t === 'p') this.send(ws, { t: 'q', c: m.c });
    else if (m.t === 'again' && this.O && !p.alive && p.dead > 0.8) { if (p.role) this.O.sail(p); else this.O.revive(p); }
    else if (m.t === 'buy' && this.O && p.role && typeof m.k === 'string') { if (this.O.buy(p, m.k)) this.keep(v).catch(() => {}); }
    else if (m.t === 'bait' && this.O && p.role) this.O.baitSet(p, m.k | 0); }
  keep(v) { const p = v.p; if (p.role) return this.state.storage.put('f:' + v.id, { at: Date.now(), gear: p.gear, coins: p.coins, live: p.live, meat: p.meat, score: p.score, caught: p.caught }); return this.state.storage.put('u:' + v.id, { at: Date.now(), stage: p.alive || !this.O ? p.stage : this.O.fall(p), mass: p.alive ? p.mass : 0, score: p.score, best: p.best, eaten: p.eaten, east: p.east ? 1 : 0, m2: 1 }); }
  leave(ws) { const v = this.socks.get(ws); if (!v) return; this.socks.delete(ws); try { ws.close(); } catch (e) {} this.keep(v).catch(() => {}); if (this.O) this.O.leave(v.p);
    if (!this.socks.size) { clearInterval(this.timer); this.timer = null; this.O = null; } }
  tick() { const O = this.O; if (!O) return; const t = Date.now(); this.acc += Math.min(400, t - this.last); this.last = t; let n = 0;
    while (this.acc >= TICK && n++ < 5) { this.acc -= TICK; O.step();
      for (const [ws, v] of this.socks) this.send(ws, O.look(v.p));   // every step: twenty times a second, so that what is drawn between two messages is a short straight line
      if (O.tick % 20 === 0) { const r = JSON.stringify({ t: 'r', p: O.roster() }); for (const ws of this.socks.keys()) this.send(ws, r); }
      if (O.tick % 400 === 0) for (const v of this.socks.values()) this.keep(v).catch(() => {}); }
    if (n >= 5) this.acc = 0;
    // a phone that has said nothing for 20 s is gone, whatever its socket thinks
    if (O.tick % 40 === 0) for (const [ws, v] of this.socks) if (t - v.seen > 20000) this.leave(ws); }
}

// ---- «Махач»: one room, two fighters -------------------------------------------
// A room is a Durable Object named after its code. Two seats; whoever comes first sits down, picks a fighter and says
// "ready". The fight is stepped here thirty times a second with what each of the two holds down; both are told the
// whole state every other tick (it is tiny) and draw the moments in between, and a little ahead, themselves.
// The object named "lobby" is not a room: it only pairs up people looking for a stranger to fight.
const rid = () => { const a = new Uint8Array(6); crypto.getRandomValues(a); return Array.from(a, (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); };
export class Duel {
  constructor(state, env) { this.state = state; this.env = env; this.seats = [null, null]; this.S = null; this.timer = null; this.wait = null; this.rest = 0; this.stake = 0; this.watch = new Set(); }
  send(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) {} }
  async fetch(request) {
    const url = new URL(request.url), id = request.headers.get('X-Uid');
    if (url.pathname === '/q') { const now = Date.now(), mine = url.searchParams.get('room') || ''; let w = this.wait; if (w && now - w.at > 9000) w = this.wait = null;
      // someone is waiting: go to them. Nobody: wait in a room of your own (and keep saying so, or the place is lost).
      if (w && w.uid !== id) { this.wait = null; return json({ ok: true, room: w.room }); }
      this.wait = { room: w ? w.room : /^[a-z0-9]{4,12}$/.test(mine) ? mine : 'q' + rid(), uid: id, at: now }; return json({ ok: true, room: this.wait.room, waiting: true }); }
    let name = 'Боец'; try { name = decodeURIComponent(request.headers.get('X-Name') || name); } catch (e) {}
    // The book (kept by the one object named "bank"): every fighter's rating and fights won and lost. (Stakes in the game's coins
    // were here once and were taken out at the owner's word: no room can name one any more, so nothing changes hands.)
    if (url.pathname === '/me') return json({ ok: true, me: await this.prof(id, name) });
    if (url.pathname === '/top') return json({ ok: true, top: (await this.state.storage.get('top')) || [] });
    if (url.pathname === '/can') { const b = await request.json(), st = b.stake | 0; for (const u of b.ids) if ((await this.prof(u, '')).coins < st) return json({ ok: false }); return json({ ok: true }); }
    if (url.pathname === '/settle') { const b = await request.json(), P = [await this.prof(b.p[0].id, b.p[0].name), await this.prof(b.p[1].id, b.p[1].name)], st = Math.max(0, Math.min(b.stake | 0, P[0].coins, P[1].coins));
      const e0 = 1/(1 + Math.pow(10, (P[1].elo - P[0].elo)/400)), s0 = b.won === 0 ? 1 : b.won === 1 ? 0 : 0.5, de = Math.round(24*(s0 - e0)), out = [];
      for (let i = 0; i < 2; i++) { const u = P[i], win = b.won === i, lose = b.won === 1 - i, dc = win ? st : lose ? -st : 0, d = i ? -de : de; u.coins += dc; u.elo = Math.max(100, u.elo + d); if (win) u.w++; else if (lose) u.l++; await this.state.storage.put('u:' + b.p[i].id, u); out.push({ coins: u.coins, elo: u.elo, dc, de: d }); }
      let top = ((await this.state.storage.get('top')) || []).filter((t) => t.id !== b.p[0].id && t.id !== b.p[1].id); for (let i = 0; i < 2; i++) top.push({ id: b.p[i].id, name: P[i].name, elo: P[i].elo, w: P[i].w, l: P[i].l }); top.sort((x, y) => y.elo - x.elo); top = top.slice(0, 30); await this.state.storage.put('top', top);
      return json({ ok: true, d: out }); }
    const pair = new WebSocketPair(), [client, server] = Object.values(pair); server.accept();
    let n = this.seats.findIndex((v) => v && v.id === id);
    if (n >= 0) { const old = this.seats[n].ws; if (old) { this.send(old, { t: 'no', why: 'ты зашёл с другого окна' }); try { old.close(4000, 'again'); } catch (e) {} } }
    else { n = this.seats.findIndex((v) => !v);
      // both places taken: come in to watch
      if (n < 0) { if (this.watch.size >= 20) { this.send(server, { t: 'no', why: 'в этой комнате уже слишком много зрителей' }); try { server.close(4002, 'full'); } catch (e) {} return new Response(null, { status: 101, webSocket: client }); }
        this.watch.add(server); const out = () => { this.watch.delete(server); this.tell(); }; server.addEventListener('close', out); server.addEventListener('error', out); server.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.t === 'p') this.send(server, { t: 'q', c: m.c }); } catch (x) {} });
        this.tell(); if (this.S) this.send(server, { t: 's', s: F.pack(this.S), k: [this.seats[0] ? this.seats[0].k : 0, this.seats[1] ? this.seats[1].k : 0] }); return new Response(null, { status: 101, webSocket: client }); }
      this.seats[n] = { id, name, c: n, ready: false, ws: null, q: [], k: 0, off: 0 }; }
    const v = this.seats[n]; v.ws = server; v.name = name; v.off = 0; v.seen = Date.now();
    server.addEventListener('message', (e) => this.onMessage(v, server, e.data));
    const gone = () => this.leave(v, server); server.addEventListener('close', gone); server.addEventListener('error', gone);
    this.tell(); if (this.S) this.send(server, { t: 's', s: F.pack(this.S), k: [this.seats[0] ? this.seats[0].k : 0, this.seats[1] ? this.seats[1].k : 0] });
    return new Response(null, { status: 101, webSocket: client });
  }
  // who sits where and what the room is doing: told to both whenever it changes
  tell() { const pl = this.seats.map((v) => v ? { name: v.name, c: v.c, ready: v.ready, on: !!v.ws } : null), o = { t: 'room', seat: -1, st: this.S ? 'fight' : 'lobby', pl, v: F.VERSION, stake: this.stake, eyes: this.watch.size }; const all = JSON.stringify(o); for (const ws of this.watch) this.send(ws, all);
    this.seats.forEach((v, n) => { if (v && v.ws) { o.seat = n; this.send(v.ws, o); } }); }
  async prof(id, name) { const k = 'u:' + id; let u = await this.state.storage.get(k); if (!u) u = { name: name || 'Боец', coins: 1000, elo: 1000, w: 0, l: 0 }; if (name) u.name = name; if (u.coins < 100) u.coins = 100; return u; }
  bank(path, body) { return this.env.DUELS.get(this.env.DUELS.idFromName('bank')).fetch(new Request('https://duel' + path, { method: 'POST', body: JSON.stringify(body), headers: { 'X-Uid': '0' } })).then((r) => r.json()); }
  // both are ready: with a stake on the table, first see that both can cover it
  async tryBegin() { if (this.starting || this.S) return; const a = this.seats[0], b = this.seats[1]; this.starting = true;
    try { if (this.stake > 0) { const r = await this.bank('/can', { ids: [a.id, b.id], stake: this.stake }).catch(() => ({ ok: false })); if (!r.ok) { for (const v of this.seats) if (v) { v.ready = false; if (v.ws) this.send(v.ws, { t: 'msg', text: 'Кому-то не хватает монет на такую ставку' }); } this.tell(); return; } }
      if (!this.S && this.seats[0] === a && this.seats[1] === b && a.ready && b.ready && a.ws && b.ws) this.begin(); } finally { this.starting = false; } }
  // the fight is over: the rating moves, the stake changes hands, everyone in the room is told
  async settle(won, p, stake) { if (p[0].id === p[1].id) return; const r = await this.bank('/settle', { p, won, stake }).catch(() => null); if (!r || !r.ok) return; const msg = JSON.stringify({ t: 'res', won, stake, d: r.d });
    for (const v of this.seats) if (v && v.ws) this.send(v.ws, msg); for (const ws of this.watch) this.send(ws, msg); }
  onMessage(v, ws, data) { if (v.ws !== ws || typeof data !== 'string' || data.length > 200) return; let m; try { m = JSON.parse(data); } catch (e) { return; } v.seen = Date.now();
    if (m.t === 'in') { if (this.S && v.q.length < 60) v.q.push([m.n | 0, m.k & 1023]); }
    else if (m.t === 'p') this.send(ws, { t: 'q', c: m.c });
    else if (m.t === 'pick' && !this.S) { v.c = Math.max(0, Math.min(F.CHARS.length - 1, m.c | 0)); v.ready = false; this.tell(); }
    else if (m.t === 'ready' && !this.S) { v.ready = !!m.v; if (this.seats[0] && this.seats[1] && this.seats[0].ready && this.seats[1].ready && this.seats[0].ws && this.seats[1].ws) this.tryBegin(); else this.tell(); }
    else if (m.t === 'bye') this.leave(v, ws, true); }
  begin() { this.S = F.newFight(this.seats[0].c, this.seats[1].c); for (const v of this.seats) { v.q = []; v.k = 0; v.ready = false; } this.acc = 0; this.last = Date.now(); this.rest = 0; if (!this.timer) this.timer = setInterval(() => this.tick(), 16); this.tell(); }
  end() { const S = this.S; if (S && S.won >= 0 && this.seats[0] && this.seats[1]) this.settle(S.won, this.seats.map((v) => ({ id: v.id, name: v.name })), this.stake);
    clearInterval(this.timer); this.timer = null; this.S = null; for (let n = 0; n < 2; n++) if (this.seats[n] && !this.seats[n].ws) this.seats[n] = null; this.tell(); }
  leave(v, ws, forGood) { if (v.ws !== ws) return; v.ws = null; v.off = Date.now(); v.k = 0; v.q = []; try { ws.close(); } catch (e) {}
    // out of a fight: the seat is kept for a few seconds in case the phone only blinked; out of the lobby: the seat is free at once
    if (!this.S || forGood) { const n = this.seats.indexOf(v); if (n >= 0 && !this.S) this.seats[n] = null; else if (forGood) v.off = 1; }
    if (!this.seats.some((s) => s && s.ws)) { clearInterval(this.timer); this.timer = null; this.S = null; this.seats = [null, null]; this.stake = 0; for (const w of this.watch) { this.send(w, { t: 'no', why: 'бойцы ушли из комнаты' }); try { w.close(); } catch (e) {} } this.watch.clear(); return; }
    this.tell(); }
  tick() { const S = this.S; if (!S) return; const t = Date.now(); this.acc += Math.min(300, t - this.last); this.last = t; let n = 0;
    while (this.acc >= F.TICK_MS && n++ < 4) { this.acc -= F.TICK_MS;
      // what each holds for this tick: their messages in order, one change a tick at most, so a quick tap that arrived late in one bundle is not lost
      for (const v of this.seats) { if (!v) continue; const q = v.q; while (q.length && q[0][0] <= S.tick + 1) { const k = q.shift()[1]; if (k !== v.k) { v.k = k; break; } } if (!v.ws) v.k = 0; }
      F.step(S, this.seats[0] ? this.seats[0].k : 0, this.seats[1] ? this.seats[1].k : 0);
      // one who has been gone ten seconds has given the fight away
      if (S.ph !== F.PH_END) for (let i = 0; i < 2; i++) { const v = this.seats[i]; if (!v || (!v.ws && t - v.off > 10000)) { S.ph = F.PH_END; S.won = 1 - i; } }
      if (S.tick % 2 === 0 || S.ph === F.PH_END) { const msg = JSON.stringify({ t: 's', s: F.pack(S), k: [this.seats[0] ? this.seats[0].k : 0, this.seats[1] ? this.seats[1].k : 0] }); for (const v of this.seats) if (v && v.ws) this.send(v.ws, msg); for (const ws of this.watch) this.send(ws, msg); }
      if (S.ph === F.PH_END && ++this.rest > 100) { this.end(); return; } }
    if (n >= 4) this.acc = 0;
    if (S.tick % 60 === 0) for (const v of this.seats) if (v && v.ws && t - v.seen > 20000) this.leave(v, v.ws); }
}

// ---- the bot ----------------------------------------------------------------
// In a private chat a button opens the page itself. In a group Telegram allows only links, so every game there is a link
// to the bot's Mini App with the game's name in it: the menu page reads the name and goes straight to the game.
async function telegram(env, request, origin) {
  if (!env.HOOK_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.HOOK_SECRET) return new Response('no', { status: 403 });
  let up = null; try { up = await request.json(); } catch (e) { return new Response('ok'); }
  const m = up && up.message; if (!m || !m.chat || typeof m.text !== 'string') return new Response('ok');
  // in a group with topics the answer goes into the topic it was called from, not into the general one
  const topic = m.is_topic_message && m.message_thread_id ? { message_thread_id: m.message_thread_id } : {};
  const cmd = m.text.trim().split(/[\s@]/)[0].toLowerCase(), who = m.from ? cleanName(m.from) : '', solo = m.chat.type === 'private', hub = await botName(env);
  const btn = (g) => solo && g.path ? { text: g.emoji + ' ' + g.name, web_app: { url: origin + g.path } } : { text: g.emoji + ' ' + g.name, url: linkOf(g, hub) };
  // the menu of all the games: a page in a private chat, a link to the bot's app in a group (Telegram allows nothing else there)
  const menu = [solo ? { text: '🎮 Открыть игры', web_app: { url: origin + '/' } } : { text: '🎮 Открыть игры', url: 'https://t.me/' + hub + '?startapp' }];
  const sea = GAMES.find((g) => g.id === 'glubina'), ring = GAMES.find((g) => g.id === 'mahach');
  // /titan KEY [rung]: for whoever holds the key (the owner), in a private chat only. The message with the key is deleted.
  // Rungs are counted from 1: 25 is the titan, the last creature of the ocean; 26 and up are in the abyss east of it.
  if (cmd === '/titan') { if (!solo || !m.from) return new Response('ok'); const part = m.text.trim().split(/\s+/), key = part[1] || '';
    if (!key || !same(key, env.HOOK_SECRET)) { await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: 'Нужен ключ: /titan КЛЮЧ' }); return new Response('ok'); }
    const st = Math.min(part[2] ? Math.max(1, parseInt(part[2], 10) || 1) - 1 : G.GATE, G.STAGES.length - 1); let r = null;
    try { r = await (await env.SEAS.get(env.SEAS.idFromName('sea1')).fetch(new Request('https://sea/grant', { headers: { 'X-Uid': String(m.from.id), 'X-Stage': String(st) } }))).json(); } catch (e) { r = null; }
    await tg(env, 'deleteMessage', { chat_id: m.chat.id, message_id: m.message_id });
    await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: r && r.ok ? 'Готово: в «Глубине» ты теперь — ' + r.name + (r.stage > G.GATE ? ', в Глубокой бездне.' : r.stage === G.GATE ? '. Путь на восток, в Глубокую бездну, открыт: плыви вправо до конца океана.' : '.') + '\nСообщение с ключом я удалил.' : 'Не получилось — попробуй ещё раз.', reply_markup: { inline_keyboard: [[btn(sea)]] } }); return new Response('ok'); }
  if (cmd === '/dive') await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: '🦈 ' + who + ' зовёт в океан! Все ныряют в одно море: начинаешь мальком, ешь тех, кто меньше, и растёшь — или садишься в лодку и ловишь остальных.', reply_markup: { inline_keyboard: [[btn(sea)]] } });
  // /fight: a room of its own for this call — the first two to tap the button fight each other
  else if (cmd === '/fight' && ring) await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: '🥊 ' + who + ' зовёт на бой в Maydon! Кто первый нажмёт — тот и дерётся.', reply_markup: { inline_keyboard: [[{ text: '🥊 Принять вызов', url: linkOf(ring, hub, rid()) }]] } });
  else if (cmd === '/games' || cmd === '/game' || cmd === '/play' || (cmd === '/start' && !solo)) await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: (solo ? 'Все игры — в одном меню:' : '🎮 ' + who + ' зовёт играть! Все игры — в меню:'), reply_markup: { inline_keyboard: [menu] } });
  else if (cmd === '/start' || cmd === '/help') await tg(env, 'sendMessage', { chat_id: m.chat.id, ...topic, text: 'Здесь все игры сразу — выбирай любую.\n\nС друзьями: добавь меня в группу и напиши /games. Сразу в океан — /dive, подраться один на один — /fight.', reply_markup: { inline_keyboard: [menu] } });
  return new Response('ok');
}
async function setup(env, origin) {
  const hook = await tg(env, 'setWebhook', { url: origin + '/tg', secret_token: env.HOOK_SECRET, allowed_updates: ['message'], drop_pending_updates: true });
  const cmds = await tg(env, 'setMyCommands', { commands: [{ command: 'games', description: 'Все игры' }, { command: 'dive', description: 'Глубина: позвать всех в океан' }, { command: 'fight', description: 'Maydon: вызвать на бой' }, { command: 'help', description: 'Что здесь есть' }] });
  const menu = await tg(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Игры', web_app: { url: origin + '/' } } });
  const out = { bot: await botName(env), webhook: !!(hook && hook.ok), commands: !!(cmds && cmds.ok), button: !!(menu && menu.ok) };
  // what Telegram said when it refused (never the token or the key)
  const why = [hook, cmds, menu].filter((r) => !r || !r.ok).map((r) => r ? String(r.description || 'refused').slice(0, 160) : 'no answer from Telegram'); if (why.length) out.why = why;
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(env.HOOK_SECRET || '')) out.hint = 'HOOK_SECRET may hold only Latin letters, digits, _ and -';
  return out;
}
// is Telegram really sending the bot's messages here? Only what is safe to show: no token, no key
async function hookState(env, origin) { if (!env.BOT_TOKEN) return null; const r = await tg(env, 'getWebhookInfo', {}); if (!r || !r.ok) return { ok: false, why: r ? String(r.description || '').slice(0, 160) : 'no answer from Telegram' };
  const i = r.result || {}; return { here: i.url === origin + '/tg', set: !!i.url, waiting: i.pending_update_count || 0, lastError: i.last_error_message ? String(i.last_error_message).slice(0, 160) : '', lastErrorAt: i.last_error_date || 0, keyFits: /^[A-Za-z0-9_-]{1,256}$/.test(env.HOOK_SECRET || '') }; }

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (path === '/ws') { const me = await whoIs(url.searchParams.get('init'), env); if (!me) return json({ ok: false, err: 'auth' }, 401);
        const h = new Headers(request.headers); h.set('X-Uid', me.id); h.set('X-Name', encodeURIComponent(me.name)); h.set('X-Role', url.searchParams.get('role') === '1' ? '1' : '0');
        return env.SEAS.get(env.SEAS.idFromName('sea1')).fetch(new Request(request.url, { headers: h })); }
      if (path === '/fme' || path === '/ftop') { const me = path === '/fme' ? await whoIs(url.searchParams.get('init'), env) : { id: '0', name: '' }; if (!me) return json({ ok: false, err: 'auth' }, 401);
        return env.DUELS.get(env.DUELS.idFromName('bank')).fetch(new Request('https://duel' + (path === '/fme' ? '/me' : '/top'), { headers: { 'X-Uid': me.id, 'X-Name': encodeURIComponent(me.name) } })); }
      if (path === '/fws' || path === '/fq') { const room = url.searchParams.get('room') || '', me = await whoIs(url.searchParams.get('init'), env); if (!me) return json({ ok: false, err: 'auth' }, 401);
        if (path === '/fws' && !/^[a-z0-9]{4,12}$/.test(room)) return json({ ok: false, err: 'room' }, 400);
        const h = new Headers(request.headers); h.set('X-Uid', me.id); h.set('X-Name', encodeURIComponent(me.name));
        if (path === '/fq') return env.DUELS.get(env.DUELS.idFromName('lobby')).fetch(new Request('https://duel/q?room=' + encodeURIComponent(room), { headers: h }));
        return env.DUELS.get(env.DUELS.idFromName('r:' + room)).fetch(new Request(request.url, { headers: h })); }
      if (path === '/tg' && request.method === 'POST') return await telegram(env, request, url.origin);
      if (path === '/setup') { if (!env.HOOK_SECRET || url.searchParams.get('key') !== env.HOOK_SECRET) return json({ ok: false, err: 'key' }, 403); return json(Object.assign({ ok: true }, await setup(env, url.origin))); }
      if (path === '/health') return json({ ok: true, name: 'Games', glubina: G.VERSION, mahach: F.VERSION, games: GAMES.map((g) => g.id), bot: await botName(env), seas: !!env.SEAS, token: !!env.BOT_TOKEN, key: !!env.HOOK_SECRET, guest: env.GUEST === '1', hook: await hookState(env, url.origin) });
      return json({ ok: false, err: 'path' }, 404);
    } catch (e) { return json({ ok: false, err: 'server', msg: String(e && e.message || e).slice(0, 200) }, 500); }
  },
};
