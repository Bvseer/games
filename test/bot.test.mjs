// The bot's answers, with Telegram itself replaced by a note of what was sent to it.
import worker from '../server/worker.js';
import { GAMES, linkOf } from '../games.js';
let fails = 0; const ok = (c, what) => { if (!c) { fails++; console.log('FAIL', what); } };
const sent = []; globalThis.fetch = async (url, o) => { const method = String(url).split('/').pop(), body = JSON.parse(o.body); sent.push({ method, body }); return new Response(JSON.stringify(method === 'getMe' ? { ok: true, result: { username: 'HubTestBot' } } : method === 'getWebhookInfo' ? { ok: true, result: { url: 'https://games.example/tg', pending_update_count: 2, last_error_message: 'Wrong response from the webhook: 403 Forbidden' } } : { ok: true }), { headers: { 'Content-Type': 'application/json' } }); };
const env = { BOT_TOKEN: 't', HOOK_SECRET: 's' }, say = async (text, type, secret = 's') => { sent.length = 0; const r = await worker.fetch(new Request('https://games.example/tg', { method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: { chat: { id: 5, type }, from: { first_name: 'Басир' }, text } }) }), env); return [r.status, sent.filter((s) => s.method === 'sendMessage')]; };
const flat = (m) => m.body.reply_markup.inline_keyboard.flat();

ok(new Set(GAMES.map((g) => g.id)).size === GAMES.length && GAMES.length === 6 && GAMES.every((g) => /^[a-z0-9]+$/.test(g.id) && (g.path || g.bot) && g.name && g.about), 'six games, each with a name of its own and a place to play');
ok(linkOf(GAMES[0], 'B') === 'https://t.me/B?startapp=glubina' && linkOf(GAMES[0], 'B', 'x_1') === 'https://t.me/B?startapp=glubina-x_1' && linkOf({ bot: 'Old', app: 'play' }, 'B') === 'https://t.me/Old/play?startapp' && linkOf({ bot: 'Old' }, 'B', 'r_7') === 'https://t.me/Old?startapp=r_7', 'links to the games');
let [st, m] = await say('/start', 'private'); ok(st === 200 && m.length === 1 && flat(m[0]).length === 6, 'a private /start lists all six games');
ok(flat(m[0])[0].web_app && flat(m[0])[0].web_app.url === 'https://games.example/glubina/' && flat(m[0]).slice(1).every((b) => b.url && b.url.startsWith('https://t.me/')), 'in private the ocean opens as a page, the rest as links to their bots');
[st, m] = await say('/games@HubTestBot', 'supergroup'); ok(m.length === 1 && flat(m[0]).length === 6 && flat(m[0]).every((b) => b.url && !b.web_app) && flat(m[0])[0].url === 'https://t.me/HubTestBot?startapp=glubina', 'in a group every game is a link (Telegram allows nothing else there)');
[st, m] = await say('/dive', 'group'); ok(m.length === 1 && flat(m[0]).length === 1 && flat(m[0])[0].url === 'https://t.me/HubTestBot?startapp=glubina' && m[0].body.text.includes('Басир'), '/dive calls a group into the ocean');
[st, m] = await say('привет', 'group'); ok(st === 200 && !m.length, 'plain talk in a group is left alone');
[st, m] = await say('/start', 'private', 'wrong'); ok(st === 403 && !m.length, 'nobody but Telegram can speak for it');
let r = await worker.fetch(new Request('https://games.example/setup?key=s'), env), j = await r.json(); ok(j.ok && j.bot === 'HubTestBot' && j.webhook && j.commands && j.button && sent.some((s) => s.method === 'setWebhook' && s.body.url === 'https://games.example/tg') && sent.some((s) => s.method === 'setChatMenuButton' && s.body.menu_button.web_app.url === 'https://games.example/'), 'setup points Telegram here and puts the menu button');
r = await worker.fetch(new Request('https://games.example/setup?key=no'), env); ok(r.status === 403, 'setup needs the key');
r = await worker.fetch(new Request('https://games.example/health'), env); j = await r.json(); ok(j.ok && j.bot === 'HubTestBot' && j.games.length === 6 && j.token && j.key && j.hook.here && j.hook.waiting === 2 && j.hook.lastError.includes('403') && !JSON.stringify(j).includes('"s"'), 'health says whether Telegram reaches the bot, and gives no secret away');
r = await worker.fetch(new Request('https://games.example/ws?init=guest:abcd1234:X'), env); ok(r.status === 401, 'no guests on the real bot');
console.log(fails ? fails + ' FAILED' : 'all ok'); process.exit(fails ? 1 : 0);
