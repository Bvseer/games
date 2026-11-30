// One bot with all the games. This worker serves the menu page and the games that live on this site, answers the bot,
// and runs the shared ocean of «Глубина»: a Durable Object that steps sim.js twenty times a second and tells every phone
// what is in its sight.
import * as G from '../glubina/sim.js';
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
  constructor(state, env) { this.state = state; this.env = env; this.sea = 0; this.socks = new Map(); this.O = null; this.timer = null; this.acc = 0; this.last = 0; }
  send(ws, o) { try { ws.send(typeof o === 'string' || o instanceof ArrayBuffer ? o : JSON.stringify(o)); } catch (e) {} }
  async fetch(request) {
    // the worker asks the first sea how far somebody has grown there, to know whether the next sea is open to them
    if (new URL(request.url).pathname === '/best') { const u = await this.state.storage.get('u:' + request.headers.get('X-Uid')); return json({ ok: true, best: u ? u.best | 0 : 0 }); }
    // The owner's gift (the bot's /titan command, which asks for the key): put somebody on a rung of the first sea's ladder,
    // at once if they are in the water right now.
    if (new URL(request.url).pathname === '/grant') { const id = request.headers.get('X-Uid'), sea = request.headers.get('X-Sea') === '1' ? 1 : 0, old = (await this.state.storage.get('u:' + id)) || {}; G.use(sea); const st = Math.min(Math.max(+request.headers.get('X-Stage') | 0, 0), G.topOf(sea)), len = G.STAGE_LEN[st];
      await this.state.storage.put('u:' + id, { at: Date.now(), stage: st, mass: len*len, score: old.score || 0, best: Math.max(old.best | 0, st), eaten: old.eaten || 0 });
      for (const v of this.socks.values()) if (v.id === id && this.O && this.sea === sea && !v.p.role) { this.O.rise(v.p, st); v.p.best = Math.max(v.p.best | 0, st); } G.use(sea); return json({ ok: true, sea, stage: st, name: G.SPECIES[G.STAGES[st]].ru }); }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('ws only', { status: 426 });
    this.sea = request.headers.get('X-Sea') === '1' ? 1 : 0; const seas = +request.headers.get('X-Seas') || 1;
    const id = request.headers.get('X-Uid'); let name = 'Рыба'; try { name = decodeURIComponent(request.headers.get('X-Name') || 'Рыба'); } catch (e) {}
    const role = request.headers.get('X-Role') === '1' && !this.sea ? 1 : 0, saved = await this.state.storage.get((role ? 'f:' : 'u:') + id);
    const pair = new WebSocketPair(), [client, server] = Object.values(pair); server.accept();
    let old = null; for (const [ws, v] of this.socks) if (v.id === id) { old = v; this.send(ws, { t: 'no', why: 'ты зашёл с другого окна' }); try { ws.close(4000, 'again'); } catch (e) {} this.socks.delete(ws); }
    if (!old && this.socks.size >= G.MAXP) { this.send(server, { t: 'no', why: 'океан полон' }); try { server.close(4002, 'full'); } catch (e) {} return new Response(null, { status: 101, webSocket: client }); }
    G.use(this.sea); if (!this.O) { this.O = new G.Ocean(this.sea); this.acc = 0; this.last = Date.now(); this.timer = setInterval(() => this.tick(), TICK); }
    let p = old && old.p; if (p && (p.role || 0) !== role) { this.O.leave(p); p = null; }
    if (!p && role) { p = this.O.join(id, name, 1); if (saved && Date.now() - saved.at < KEEP && saved.gear) { for (const k of G.GEAR_KEYS) p.gear[k] = Math.min(Math.max(saved.gear[k] | 0, 0), G.GEAR[k].cost.length - 1); p.coins = Math.max(0, saved.coins | 0); p.live = Math.min(5, Math.max(0, saved.live | 0)); p.meat = Math.min(9, Math.max(0, saved.meat | 0)); p.score = saved.score || 0; p.caught = p.eaten = saved.caught || 0; this.O.sail(p); } }
    if (!p) { p = this.O.join(id, name); if (saved && Date.now() - saved.at < KEEP && (saved.stage > 0 || saved.mass > p.mass)) { this.O.rise(p, Math.min(saved.stage, G.STAGES.length - 1)); p.mass = Math.max(p.mass, Math.min(saved.mass || 0, G.MAX_LEN**2)); p.len = Math.sqrt(p.mass); p.score = saved.score || 0; p.best = saved.best || p.stage; p.eaten = saved.eaten || 0; } }
    p.name = name; this.socks.set(server, { id, name, p, seen: Date.now() });
    this.send(server, { t: 'hi', id: p.id, v: G.VERSION, tick: this.O.tick, sea: this.sea, seas: Math.max(seas, !this.sea && (p.best | 0) >= G.topOf(0) ? 2 : 1) }); this.send(server, { t: 'r', p: this.O.roster() });
    server.addEventListener('message', (e) => this.onMessage(server, e.data));
    const gone = () => this.leave(server); server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  onMessage(ws, data) { const v = this.socks.get(ws); if (!v || typeof data !== 'string' || data.length > 300) return; let m; try { m = JSON.parse(data); } catch (e) { return; } v.seen = Date.now(); const p = v.p;
    if (m.t === 'o') this.O && this.O.order(p, m.s | 0, (+m.x || 0)/100, (+m.y || 0)/100, !!m.d, +m.l || 0, (+m.a || 50)/100);
    else if (m.t === 'p') this.send(ws, { t: 'q', c: m.c });
    else if (m.t === 'again' && this.O && !p.alive && p.dead > 0.8) { if (p.role) this.O.sail(p); else this.O.rise(p, Math.max(0, p.stage - 1)); }
    else if (m.t === 'buy' && this.O && p.role && typeof m.k === 'string') { if (this.O.buy(p, m.k)) this.keep(v).catch(() => {}); }
    else if (m.t === 'bait' && this.O && p.role) this.O.baitSet(p, m.k | 0); }
  keep(v) { const p = v.p; if (p.role) return this.state.storage.put('f:' + v.id, { at: Date.now(), gear: p.gear, coins: p.coins, live: p.live, meat: p.meat, score: p.score, caught: p.caught }); return this.state.storage.put('u:' + v.id, { at: Date.now(), stage: p.alive ? p.stage : Math.max(0, p.stage - 1), mass: p.alive ? p.mass : 0, score: p.score, best: p.best, eaten: p.eaten }); }
  leave(ws) { const v = this.socks.get(ws); if (!v) return; this.socks.delete(ws); try { ws.close(); } catch (e) {} this.keep(v).catch(() => {}); if (this.O) this.O.leave(v.p);
    if (!this.socks.size) { clearInterval(this.timer); this.timer = null; this.O = null; } }
  tick() { const O = this.O; if (!O) return; const t = Date.now(); this.acc += Math.min(400, t - this.last); this.last = t; let n = 0;
    while (this.acc >= TICK && n++ < 5) { this.acc -= TICK; O.step();
      for (const [ws, v] of this.socks) if (O.tick % 2 === 0 || v.p.ev.length) this.send(ws, O.look(v.p));
      if (O.tick % 20 === 0) { const r = JSON.stringify({ t: 'r', p: O.roster() }); for (const ws of this.socks.keys()) this.send(ws, r); }
      if (O.tick % 400 === 0) for (const v of this.socks.values()) this.keep(v).catch(() => {}); }
    if (n >= 5) this.acc = 0;
    // a phone that has said nothing for 20 s is gone, whatever its socket thinks
    if (O.tick % 40 === 0) for (const [ws, v] of this.socks) if (t - v.seen > 20000) this.leave(ws); }
}

// ---- the bot ----------------------------------------------------------------
// In a private chat a button opens the page itself. In a group Telegram allows only links, so every game there is a link
// to the bot's Mini App with the game's name in it: the menu page reads the name and goes straight to the game.
async function telegram(env, request, origin) {
  if (!env.HOOK_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.HOOK_SECRET) return new Response('no', { status: 403 });
  let up = null; try { up = await request.json(); } catch (e) { return new Response('ok'); }
  const m = up && up.message; if (!m || !m.chat || typeof m.text !== 'string') return new Response('ok');
  const cmd = m.text.trim().split(/[\s@]/)[0].toLowerCase(), who = m.from ? cleanName(m.from) : '', solo = m.chat.type === 'private', hub = await botName(env);
  const btn = (g) => solo && g.path ? { text: g.emoji + ' ' + g.name, web_app: { url: origin + g.path } } : { text: g.emoji + ' ' + g.name, url: linkOf(g, hub) };
  const rows = []; GAMES.forEach((g, i) => { if (i % 2) rows[rows.length - 1].push(btn(g)); else rows.push([btn(g)]); });
  const sea = GAMES.find((g) => g.id === 'glubina');
  // /titan KEY [rung]: for whoever holds the key (the owner), in a private chat only. The message with the key is deleted.
  // Rungs are counted through the seas: 1-25 are the first sea's, 26 is the second rung of the second sea (its first is the titan), and so on.
  if (cmd === '/titan') { if (!solo || !m.from) return new Response('ok'); const part = m.text.trim().split(/\s+/), key = part[1] || '';
    if (!key || !same(key, env.HOOK_SECRET)) { await tg(env, 'sendMessage', { chat_id: m.chat.id, text: 'Нужен ключ: /titan КЛЮЧ' }); return new Response('ok'); }
    const n = part[2] ? Math.max(1, parseInt(part[2], 10) || 1) : G.topOf(0) + 1, far = n > G.topOf(0) + 1, grant = async (sea, st) => (await env.SEAS.get(env.SEAS.idFromName('sea' + (sea + 1))).fetch(new Request('https://sea/grant', { headers: { 'X-Uid': String(m.from.id), 'X-Sea': String(sea), 'X-Stage': String(st) } }))).json();
    let r = null; try { r = await grant(0, far ? G.topOf(0) : n - 1); if (far && r && r.ok) r = await grant(1, Math.min(n - 1 - G.topOf(0), G.topOf(1))); } catch (e) { r = null; }
    await tg(env, 'deleteMessage', { chat_id: m.chat.id, message_id: m.message_id });
    await tg(env, 'sendMessage', { chat_id: m.chat.id, text: r && r.ok ? 'Готово: в «Глубине» ты теперь — ' + r.name + (r.sea ? ' в «Море чудовищ» (а в первом океане — ихтиотитан). Если моря ещё нет в меню — нырни один раз в обычный океан.' : r.stage >= G.topOf(0) ? '. «Море чудовищ» открыто: нырни один раз в океан, и оно появится в меню.' : '.') + '\nСообщение с ключом я удалил.' : 'Не получилось — попробуй ещё раз.', reply_markup: { inline_keyboard: [[btn(sea)]] } }); return new Response('ok'); }
  if (cmd === '/dive') await tg(env, 'sendMessage', { chat_id: m.chat.id, text: '🦈 ' + who + ' зовёт в океан! Все ныряют в одно море: начинаешь мальком, ешь тех, кто меньше, и растёшь — или садишься в лодку и ловишь остальных.', reply_markup: { inline_keyboard: [[btn(sea)]] } });
  else if (cmd === '/games' || cmd === '/game' || cmd === '/play' || (cmd === '/start' && !solo)) await tg(env, 'sendMessage', { chat_id: m.chat.id, text: (solo ? 'Во что играем?' : '🎮 ' + who + ' зовёт играть! Выбирайте игру:'), reply_markup: { inline_keyboard: rows } });
  else if (cmd === '/start' || cmd === '/help') await tg(env, 'sendMessage', { chat_id: m.chat.id, text: 'Здесь все игры сразу — выбирай любую.\n\nС друзьями: добавь меня в группу и напиши /games. Сразу в океан — /dive.', reply_markup: { inline_keyboard: rows } });
  return new Response('ok');
}
async function setup(env, origin) {
  const hook = await tg(env, 'setWebhook', { url: origin + '/tg', secret_token: env.HOOK_SECRET, allowed_updates: ['message'], drop_pending_updates: true });
  const cmds = await tg(env, 'setMyCommands', { commands: [{ command: 'games', description: 'Все игры' }, { command: 'dive', description: 'Глубина: позвать всех в океан' }, { command: 'help', description: 'Что здесь есть' }] });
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
        // The second sea is open to whoever has stood on the last rung of the first. Anybody else who asks for it is let into
        // the first instead, and told so.
        const first = env.SEAS.get(env.SEAS.idFromName('sea1')); let sea = url.searchParams.get('sea') === '1' && url.searchParams.get('role') !== '1' ? 1 : 0, seas = 1;
        if (sea) { let best = 0; try { best = (await (await first.fetch(new Request('https://sea/best', { headers: { 'X-Uid': me.id } }))).json()).best | 0; } catch (e) {} if (best >= G.topOf(0) || env.GUEST === '1') seas = 2; else sea = 0; }   // on the test copy, where guests are let in, every sea is open: there is nothing to lose there
        const h = new Headers(request.headers); h.set('X-Uid', me.id); h.set('X-Name', encodeURIComponent(me.name)); h.set('X-Role', url.searchParams.get('role') === '1' ? '1' : '0'); h.set('X-Sea', String(sea)); h.set('X-Seas', String(seas));
        return (sea ? env.SEAS.get(env.SEAS.idFromName('sea2')) : first).fetch(new Request(request.url, { headers: h })); }
      if (path === '/tg' && request.method === 'POST') return await telegram(env, request, url.origin);
      if (path === '/setup') { if (!env.HOOK_SECRET || url.searchParams.get('key') !== env.HOOK_SECRET) return json({ ok: false, err: 'key' }, 403); return json(Object.assign({ ok: true }, await setup(env, url.origin))); }
      if (path === '/health') return json({ ok: true, name: 'Games', glubina: G.VERSION, games: GAMES.map((g) => g.id), bot: await botName(env), seas: !!env.SEAS, token: !!env.BOT_TOKEN, key: !!env.HOOK_SECRET, guest: env.GUEST === '1', hook: await hookState(env, url.origin) });
      return json({ ok: false, err: 'path' }, 404);
    } catch (e) { return json({ ok: false, err: 'server', msg: String(e && e.message || e).slice(0, 200) }, 500); }
  },
};
