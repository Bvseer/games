// The rules of the ocean. One copy of this file runs the shared ocean on the server, another runs the private ocean in the
// phone when there is no connection, and the phone also uses swim() to move its own fish at once without waiting for the server.
//
// Lengths are in metres, y is depth (0 = the surface, growing downwards), angles in radians (0 = to the right, +y = down).

export const VERSION = '0.22';
export const TICK = 1/20, TICK_MS = 50;
export const WW = 2400, DEEP = 6144;         // the ocean: this long, and never deeper than this
export const EAT = 0.75;                     // you can swallow what is no longer than this share of you
export const MAXP = 24, MAXN = 1400;
export const GROW = 0.065;                   // how much of what you swallow becomes you

// ---------- who lives here. len = body length; v = how brisk (1 = like a player of that size); kind decides the behaviour
//   drift: floats;  prey: wanders and runs from the bigger;  school: prey that keeps together;  pred: hunts the smaller
//   d = the depths it likes, as shares of the water column (0 surface .. 1 seabed);  z = where along the ocean (0..1)
export const SPECIES = [
  { id: 'plankton', ru: 'планктон', len: 0.1, v: 0.15, kind: 'drift', d: [0.02, 0.95] },
  { id: 'egg', ru: 'икра', len: 0.14, v: 0.1, kind: 'drift', d: [0.5, 1] },
  { id: 'krill', ru: 'криль', len: 0.22, v: 0.5, kind: 'school', d: [0.05, 0.8], n: [4, 7] },
  { id: 'shrimp', ru: 'креветка', len: 0.34, v: 0.6, kind: 'prey', d: [0.6, 1] },
  { id: 'sardine', ru: 'сардина', len: 0.42, v: 0.9, kind: 'school', d: [0.03, 0.6], n: [7, 12] },
  { id: 'fry', ru: 'малёк', len: 0.5, v: 0.85, kind: 'school', d: [0.05, 0.7], n: [3, 6] },
  { id: 'herring', ru: 'сельдь', len: 0.52, v: 0.9, kind: 'school', d: [0.05, 0.6], n: [6, 10], z: [0.2, 1] },
  { id: 'crab', ru: 'краб', len: 0.55, v: 0.35, kind: 'crab', d: [1, 1] },
  { id: 'anchovy', ru: 'анчоус', len: 0.6, v: 0.9, kind: 'school', d: [0.03, 0.5], n: [6, 10] },
  { id: 'flying', ru: 'летучая рыба', len: 0.65, v: 1.1, kind: 'school', d: [0.0, 0.12], n: [3, 6], z: [0.15, 1] },
  { id: 'clown', ru: 'рыба-клоун', len: 0.72, v: 0.85, kind: 'prey', d: [0.6, 1], z: [0, 0.3] },
  { id: 'jelly', ru: 'медуза', len: 0.8, v: 0.12, kind: 'jelly', d: [0.03, 0.75] },
  { id: 'butterfly', ru: 'рыба-бабочка', len: 0.86, v: 0.85, kind: 'prey', d: [0.5, 1], z: [0, 0.3] },
  { id: 'puffer', ru: 'рыба-ёж', len: 0.9, v: 0.5, kind: 'puffer', d: [0.3, 0.95] },
  { id: 'angel', ru: 'рыба-ангел', len: 0.95, v: 0.8, kind: 'prey', d: [0.5, 1], z: [0, 0.3] },
  { id: 'tang', ru: 'рыба-хирург', len: 1.0, v: 0.9, kind: 'prey', d: [0.4, 1], z: [0, 0.35], n: [2, 4] },
  { id: 'lion', ru: 'крылатка', len: 1.1, v: 0.45, kind: 'sting', d: [0.6, 1], z: [0, 0.3] },
  { id: 'trigger', ru: 'спинорог', len: 1.15, v: 0.8, kind: 'prey', d: [0.5, 1], z: [0, 0.35] },
  { id: 'perch', ru: 'морской окунь', len: 1.2, v: 0.85, kind: 'pred', d: [0.3, 1] },
  { id: 'angler', ru: 'удильщик', len: 1.3, v: 0.6, kind: 'pred', d: [0.55, 1], z: [0.24, 1] },
  { id: 'parrot', ru: 'рыба-попугай', len: 1.35, v: 0.8, kind: 'prey', d: [0.5, 1], z: [0, 0.3] },
  { id: 'mackerel', ru: 'скумбрия', len: 1.45, v: 1.05, kind: 'school', d: [0.03, 0.5], n: [3, 6] },
  { id: 'squid', ru: 'кальмар', len: 1.5, v: 0.9, kind: 'prey', d: [0.35, 1] },
  { id: 'salmon', ru: 'лосось', len: 1.6, v: 1.0, kind: 'school', d: [0.05, 0.5], n: [2, 4], z: [0.5, 0.8] },
  { id: 'snapper', ru: 'луциан', len: 1.7, v: 0.9, kind: 'pred', d: [0.3, 1] },
  { id: 'cod', ru: 'треска', len: 1.8, v: 0.85, kind: 'pred', d: [0.5, 1], z: [0.2, 0.8] },
  { id: 'grouper', ru: 'групер', len: 2.0, v: 0.85, kind: 'pred', d: [0.5, 1] },
  { id: 'turtle', ru: 'черепаха', len: 2.2, v: 0.55, kind: 'turtle', d: [0.02, 0.5] },
  { id: 'barracuda', ru: 'барракуда', len: 2.4, v: 1.05, kind: 'pred', d: [0.03, 0.6] },
  { id: 'coel', ru: 'латимерия', len: 2.6, v: 0.6, kind: 'prey', d: [0.7, 1], z: [0.7, 1] },
  { id: 'mahi', ru: 'корифена', len: 2.9, v: 1.1, kind: 'pred', d: [0.02, 0.4], z: [0.2, 1] },
  { id: 'steth', ru: 'стетакант', len: 3.0, v: 0.9, kind: 'pred', d: [0.3, 0.9], z: [0.5, 0.8] },
  { id: 'sturgeon', ru: 'осётр', len: 3.2, v: 0.7, kind: 'prey', d: [0.8, 1], z: [0.2, 0.8] },
  { id: 'eel', ru: 'мурена', len: 3.4, v: 0.8, kind: 'pred', d: [0.85, 1] },
  { id: 'tuna', ru: 'тунец', len: 3.5, v: 1.05, kind: 'pred', d: [0.05, 0.6], z: [0.2, 1] },
  { id: 'dolphin', ru: 'дельфин', len: 3.8, v: 1.15, kind: 'prey', d: [0.01, 0.35], n: [2, 3] },
  { id: 'sail', ru: 'парусник', len: 4.2, v: 1.15, kind: 'pred', d: [0.02, 0.4], z: [0.2, 1] },
  { id: 'sun', ru: 'рыба-луна', len: 4.5, v: 0.4, kind: 'prey', d: [0.02, 0.4], z: [0.2, 1] },
  { id: 'sword', ru: 'рыба-меч', len: 5.0, v: 1.1, kind: 'pred', d: [0.03, 0.55], z: [0.2, 1] },
  { id: 'goblin', ru: 'акула-гоблин', len: 5.2, v: 0.75, kind: 'pred', d: [0.75, 1], z: [0.72, 1] },
  { id: 'mako', ru: 'акула-мако', len: 5.6, v: 1.15, kind: 'pred', d: [0.03, 0.5], z: [0.2, 1] },
  { id: 'xiph', ru: 'ксифактин', len: 5.9, v: 1.05, kind: 'pred', d: [0.05, 0.6], z: [0.2, 1] },
  { id: 'saw', ru: 'рыба-пила', len: 6.4, v: 0.8, kind: 'pred', d: [0.8, 1], z: [0.15, 0.8] },
  { id: 'bluesh', ru: 'синяя акула', len: 6.6, v: 1.0, kind: 'pred', d: [0.03, 0.5], z: [0.2, 1] },
  { id: 'reef', ru: 'рифовая акула', len: 7.0, v: 0.95, kind: 'pred', d: [0.2, 0.95], z: [0.1, 0.8] },
  { id: 'oar', ru: 'сельдяной король', len: 7.4, v: 0.6, kind: 'prey', d: [0.5, 1], z: [0.7, 1] },
  { id: 'ichthyo', ru: 'ихтиозавр', len: 7.8, v: 1.1, kind: 'pred', d: [0.02, 0.5], z: [0.2, 1] },
  { id: 'hammer', ru: 'акула-молот', len: 8.3, v: 0.95, kind: 'pred', d: [0.2, 0.95], z: [0.15, 1] },
  { id: 'helico', ru: 'геликоприон', len: 9.0, v: 0.9, kind: 'pred', d: [0.3, 0.9], z: [0.5, 1] },
  { id: 'greenland', ru: 'гренландская акула', len: 9.4, v: 0.6, kind: 'pred', d: [0.7, 1], z: [0.72, 1] },
  { id: 'tiger', ru: 'тигровая акула', len: 9.8, v: 0.95, kind: 'pred', d: [0.1, 0.9], z: [0.15, 1] },
  { id: 'gsquid', ru: 'гигантский кальмар', len: 10.5, v: 0.8, kind: 'pred', d: [0.6, 1], z: [0.7, 1] },
  { id: 'white', ru: 'белая акула', len: 11.6, v: 1.0, kind: 'pred', d: [0.05, 0.8], z: [0.2, 1] },
  { id: 'orca', ru: 'косатка', len: 13.7, v: 1.0, kind: 'pred', d: [0.02, 0.5], z: [0.2, 1], pack: [1, 2] },
  { id: 'basking', ru: 'гигантская акула', len: 14.5, v: 0.6, kind: 'giant', d: [0.02, 0.4], z: [0.2, 1] },
  { id: 'dunk', ru: 'дунклеостей', len: 16, v: 0.85, kind: 'pred', d: [0.4, 1], z: [0.5, 1] },
  { id: 'megalodon', ru: 'мегалодон', len: 19, v: 0.95, kind: 'pred', d: [0.2, 0.9], z: [0.25, 1] },
  { id: 'whalesh', ru: 'китовая акула', len: 20, v: 0.6, kind: 'giant', d: [0.02, 0.4], z: [0.2, 1] },
  { id: 'basilo', ru: 'базилозавр', len: 21, v: 0.9, kind: 'pred', d: [0.05, 0.7], z: [0.3, 1] },
  { id: 'mosa', ru: 'мозазавр', len: 22.5, v: 0.95, kind: 'pred', d: [0.05, 0.8], z: [0.3, 1] },
  { id: 'sperm', ru: 'кашалот', len: 24, v: 0.8, kind: 'pred', d: [0.1, 0.9], z: [0.3, 1] },
  { id: 'leeds', ru: 'лидсихтис', len: 25, v: 0.6, kind: 'giant', d: [0.05, 0.6], z: [0.3, 1] },
  { id: 'leviathan', ru: 'левиафан Мелвилла', len: 26.5, v: 0.9, kind: 'pred', d: [0.3, 1], z: [0.55, 1] },
  { id: 'blue', ru: 'синий кит', len: 34, v: 0.6, kind: 'giant', d: [0.05, 0.6], z: [0.25, 1] },
  // the deep and the ancient: more to fear and, later, more to eat
  { id: 'viper', ru: 'рыба-гадюка', len: 0.62, v: 0.8, kind: 'pred', d: [0.5, 1], z: [0.24, 1] },
  { id: 'gulper', ru: 'мешкорот', len: 1.9, v: 0.6, kind: 'pred', d: [0.6, 1], z: [0.24, 1] },
  { id: 'frilled', ru: 'плащеносная акула', len: 2.8, v: 0.7, kind: 'pred', d: [0.6, 1], z: [0.24, 1] },
  { id: 'krono', ru: 'кронозавр', len: 12.6, v: 0.9, kind: 'pred', d: [0.05, 0.7], z: [0.25, 1] },
  { id: 'elasmo', ru: 'эласмозавр', len: 15, v: 0.8, kind: 'pred', d: [0.03, 0.5], z: [0.25, 1] },
  { id: 'csquid', ru: 'колоссальный кальмар', len: 17.5, v: 0.7, kind: 'pred', d: [0.6, 1], z: [0.3, 1] },
  { id: 'titan', ru: 'ихтиотитан', len: 31, v: 0.9, kind: 'pred', d: [0.05, 0.8], z: [0.3, 1] },
  { id: 'fisher', ru: 'рыбак', len: 1.75, v: 0.3, kind: 'prey', d: [0, 0.01], out: 1 },
  // The deep keeps what the rest of the sea has lost. These live between two depths in metres (deep: [from, to]), not at a share of
  // the water, and the rarer they are (rare: 1 common … 5 almost never seen) the deeper they keep and the more a fisherman is paid.
  { id: 'lantern', ru: 'светящийся анчоус', len: 0.14, v: 0.9, kind: 'school', n: [6, 14], deep: [300, 1600], rare: 1 },
  { id: 'hatchet', ru: 'рыба-топорик', len: 0.12, v: 0.8, kind: 'school', n: [4, 9], deep: [500, 1800], rare: 2 },
  { id: 'megamouth', ru: 'большеротая акула', len: 5.5, v: 0.6, kind: 'prey', deep: [300, 1500], rare: 4 },
  { id: 'barrel', ru: 'бочкоглаз', len: 0.18, v: 0.7, kind: 'prey', deep: [600, 1500], rare: 3 },
  { id: 'chimaera', ru: 'химера', len: 1.2, v: 0.7, kind: 'prey', deep: [600, 2800], rare: 3 },
  { id: 'dragon', ru: 'рыба-дракон', len: 0.4, v: 0.8, kind: 'pred', deep: [700, 2600], rare: 3 },
  { id: 'fang', ru: 'саблезуб', len: 0.2, v: 0.8, kind: 'pred', deep: [900, 5000], rare: 2 },
  { id: 'blob', ru: 'рыба-капля', len: 0.38, v: 0.4, kind: 'prey', deep: [900, 2900], rare: 4 },
  { id: 'sixgill', ru: 'шестижаберная акула', len: 4.8, v: 0.7, kind: 'pred', deep: [1100, 2600], rare: 3 },
  { id: 'enchodus', ru: 'энходус', len: 1.4, v: 0.9, kind: 'pred', deep: [1600, 3600], rare: 3 },
  { id: 'squali', ru: 'скваликоракс', len: 4.6, v: 0.9, kind: 'pred', deep: [2000, 4200], rare: 4 },
  { id: 'creto', ru: 'кретоксирина', len: 7, v: 1, kind: 'pred', deep: [2400, 4800], rare: 4 },
  { id: 'cocco', ru: 'коккостеус', len: 0.42, v: 0.7, kind: 'prey', deep: [2600, 5200], rare: 4 },
  { id: 'onycho', ru: 'ониход', len: 3, v: 0.8, kind: 'pred', deep: [2800, 5000], rare: 4 },
  { id: 'edestus', ru: 'эдестус', len: 6.2, v: 0.9, kind: 'pred', deep: [3000, 5400], rare: 5 },
  { id: 'mawsonia', ru: 'мавсония', len: 5, v: 0.6, kind: 'prey', deep: [3200, 5600], rare: 5 },
  { id: 'titanich', ru: 'титанихтис', len: 7.5, v: 0.6, kind: 'prey', deep: [3800, 5800], rare: 5 },
  { id: 'saca', ru: 'сакабамбаспис', len: 0.3, v: 0.5, kind: 'prey', deep: [4200, 6200], rare: 5 },
  { id: 'snail', ru: 'марианский липарис', len: 0.28, v: 0.6, kind: 'prey', deep: [4800, 6200], rare: 5 },
  // ---- The second sea, «Море чудовищ». Its lengths are in its own units of 6 m (see SEAS below): the giants of the first sea
  // are small fry here, and the titan that has just arrived is one of the crowd. `art`: the picture is that of another creature.
  { id: 'w_tuna', ru: 'тунец', len: 0.58, v: 1.05, kind: 'school', d: [0.02, 0.5], n: [7, 12], sea: 1, art: 'tuna' },
  { id: 'w_dolphin', ru: 'дельфин', len: 0.64, v: 1.1, kind: 'school', d: [0.01, 0.3], n: [4, 8], sea: 1, art: 'dolphin' },
  { id: 'w_mako', ru: 'акула-мако', len: 0.93, v: 1.1, kind: 'prey', d: [0.02, 0.5], sea: 1, art: 'mako' },
  { id: 'w_gsquid', ru: 'гигантский кальмар', len: 1.75, v: 0.85, kind: 'prey', d: [0.3, 1], sea: 1, art: 'gsquid' },
  { id: 'w_white', ru: 'белая акула', len: 1.95, v: 1.0, kind: 'prey', d: [0.03, 0.7], sea: 1, art: 'white' },
  { id: 'w_orca', ru: 'косатка', len: 2.3, v: 1.0, kind: 'school', d: [0.02, 0.4], n: [2, 4], sea: 1, art: 'orca' },
  { id: 'w_dunk', ru: 'дунклеостей', len: 2.7, v: 0.85, kind: 'pred', d: [0.3, 1], sea: 1, art: 'dunk' },
  { id: 'w_megal', ru: 'мегалодон', len: 3.2, v: 0.95, kind: 'pred', d: [0.1, 0.9], sea: 1, art: 'megalodon' },
  { id: 'w_whalesh', ru: 'китовая акула', len: 3.3, v: 0.6, kind: 'prey', d: [0.02, 0.4], sea: 1, art: 'whalesh' },
  { id: 'w_mosa', ru: 'мозазавр', len: 3.75, v: 0.95, kind: 'pred', d: [0.05, 0.8], sea: 1, art: 'mosa' },
  { id: 'w_sperm', ru: 'кашалот', len: 4.0, v: 0.8, kind: 'school', d: [0.05, 0.8], n: [2, 3], sea: 1, art: 'sperm' },
  { id: 'w_levi', ru: 'левиафан Мелвилла', len: 4.4, v: 0.9, kind: 'pred', d: [0.2, 1], sea: 1, art: 'leviathan' },
  { id: 'w_titan', ru: 'ихтиотитан', len: 5.17, v: 0.9, kind: 'pred', d: [0.05, 0.8], sea: 1, art: 'titan' },
  { id: 'w_blue', ru: 'синий кит', len: 5.7, v: 0.6, kind: 'prey', d: [0.03, 0.5], sea: 1, art: 'blue' },
  // and those nobody has ever measured: out of sailors' stories from all over the world
  { id: 'demon', ru: 'Чёрный демон', len: 6.5, v: 1.0, kind: 'pred', d: [0.1, 0.9], sea: 1 },
  { id: 'medusa', ru: 'медуза-исполин', len: 7, v: 0.12, kind: 'jelly', d: [0.03, 0.7], sea: 1 },
  { id: 'isonade', ru: 'Исонадэ', len: 8, v: 1.0, kind: 'pred', d: [0.03, 0.7], sea: 1 },
  { id: 'ketos', ru: 'Кетос', len: 10, v: 0.95, kind: 'pred', d: [0.05, 0.8], sea: 1 },
  { id: 'hydra', ru: 'Гидра', len: 12.5, v: 0.85, kind: 'pred', d: [0.2, 1], sea: 1 },
  { id: 'serpent', ru: 'Морской змей', len: 15.5, v: 0.95, kind: 'pred', d: [0.02, 0.7], sea: 1 },
  { id: 'lusca', ru: 'Луска', len: 19, v: 0.9, kind: 'pred', d: [0.3, 1], sea: 1 },
  { id: 'baku', ru: 'Бакунава', len: 24, v: 0.95, kind: 'pred', d: [0.05, 0.8], sea: 1 },
  { id: 'aspido', ru: 'Аспидохелон', len: 28, v: 0.4, kind: 'giant', d: [0.0, 0.25], sea: 1 },
  { id: 'kraken', ru: 'Кракен', len: 30, v: 0.8, kind: 'pred', d: [0.4, 1], sea: 1 },
  { id: 'leviath', ru: 'Левиафан бездны', len: 37, v: 0.85, kind: 'pred', d: [0.3, 1], sea: 1 },
  { id: 'tiamat', ru: 'Тиамат', len: 46, v: 0.85, kind: 'pred', d: [0.1, 0.9], sea: 1 },
  { id: 'jormun', ru: 'Ёрмунганд', len: 56, v: 0.85, kind: 'pred', d: [0.05, 1], sea: 1 },
];
{ const R = { sun: 2, saw: 2, sturgeon: 2, greenland: 2, angler: 2, viper: 2, whalesh: 2, sperm: 2, goblin: 3, xiph: 3, oar: 3, gsquid: 3, gulper: 3, frilled: 3, blue: 3, coel: 4, steth: 4, helico: 4, csquid: 4, dunk: 4, leeds: 4, basilo: 4, mosa: 4, krono: 4, elasmo: 4, ichthyo: 4, megalodon: 5, titan: 5, leviathan: 5 }; for (const S of SPECIES) if (!S.rare) S.rare = R[S.id] || 1; }
// what a fisherman is paid: by size, by how rare the fish is, and by how deep it was hooked
export const RARE_PAY = [1, 1, 2, 4, 8, 16], deepPay = (depth) => 1 + Math.max(0, depth)/1500;
export const priceOf = (sp, len, depth) => Math.round((14*len*len + 15)*RARE_PAY[SPECIES[sp].rare]*deepPay(depth));
export const SP = {}; SPECIES.forEach((s, i) => { s.i = i; SP[s.id] = i; });
// The ladder the player climbs in the first sea: each rung is a creature of the list above. (The ladder in use — STAGES,
// STAGE_LEN — is that of the sea chosen with use(), further down.)
const LADDER0 = ['fry', 'anchovy', 'clown', 'butterfly', 'tang', 'perch', 'mackerel', 'snapper', 'grouper', 'barracuda', 'mahi', 'tuna', 'sail', 'sword', 'xiph', 'reef', 'hammer', 'tiger', 'white', 'orca', 'dunk', 'megalodon', 'mosa', 'leviathan', 'titan'], LADDER1 = ['w_titan', 'demon', 'isonade', 'ketos', 'hydra', 'serpent', 'lusca', 'baku', 'kraken', 'leviath', 'tiamat', 'jormun'];
export let STAGES = LADDER0.map((id) => SP[id]), STAGE_LEN = STAGES.map((sp) => SPECIES[sp].len);
export const MAX_LEN = 60;
export const stageOf = (len) => { let s = 0; while (s < STAGES.length - 1 && len >= STAGE_LEN[s + 1] - 1e-6) s++; return s; };

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI*2, wrapA = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const sstep = (a, b, x) => { const t = clamp((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };

// ---------- the seabed: a coral shelf in the west, open sea, a kelp plateau, and the abyss in the east
export let ZONES = [];
// the shape of the seabed in use: see SEAS
export let FL = [1250, 2110, 1340, 3950, 1, 600, 900];
export function floorAt(x) { const z = x/WW; let d = FL[0] + sstep(0.2, 0.3, z)*FL[1] - sstep(0.52, 0.6, z)*FL[2] + sstep(0.76, 0.9, z)*FL[3];
  d += FL[4]*(34*Math.sin(x*0.007 + 0.5) + 6*Math.sin(x*0.043) + 3.2*Math.sin(x*0.11 + 1.3) + 1.6*Math.sin(x*0.29 + 2.1)); d -= FL[5]*(1 - sstep(0, 0.02, z)) + FL[6]*sstep(0.985, 1, z); return clamp(d, 200, DEEP - 10); }
// the very same seabed for the picture (the test checks that the two agree); its shape comes in as uFl = FL
export const FLOOR_GLSL = `uniform float uFl[7];
float floorG(float x){ float z = x/${WW}.0; float d = uFl[0] + smoothstep(0.2, 0.3, z)*uFl[1] - smoothstep(0.52, 0.6, z)*uFl[2] + smoothstep(0.76, 0.9, z)*uFl[3];
  d += uFl[4]*(34.0*sin(x*0.007 + 0.5) + 6.0*sin(x*0.043) + 3.2*sin(x*0.11 + 1.3) + 1.6*sin(x*0.29 + 2.1)); d -= uFl[5]*(1.0 - smoothstep(0.0, 0.02, z)) + uFl[6]*smoothstep(0.985, 1.0, z); return clamp(d, 200.0, ${DEEP - 10}.0); }`;
// how steep the seabed is here: metres down for a metre to the right
export const slopeAt = (x) => floorAt(x + 0.5) - floorAt(x - 0.5);
export const zoneOf = (x) => { const z = x/WW; for (let i = 0; i < ZONES.length; i++) if (z < ZONES[i].x1) return i; return ZONES.length - 1; };

// ---------- what stands on the seabed. One list for the picture and for the rules: some of it hides you, some of it bites.
// (None of the dangerous ones is a plant, by the way: nothing that grows in the sea stings or eats. They are animals that
//  look like plants: anemones, fire coral, sea urchins — and the bobbit worm, which waits in the sand with its jaws open.)
//   hide: a fish no longer than this share of the thing's width is out of the hunters' sight inside it
//   sting: stuns · prick, bite: cost a heart · max: only those shorter than this (in widths) are touched
export const THING = { coral1: { tall: 1, hide: 0.55 }, coral2: { tall: 1, hide: 0.55 }, coral3: { tall: 1, hide: 0.55 }, fan1: { tall: 1, hide: 0.4 }, fan2: { tall: 1, hide: 0.4 }, brain: { tall: 0.6 }, tubes: { tall: 1, hide: 0.3 }, tubes2: { tall: 1, hide: 0.3 },
  anem: { tall: 1, sting: 1, max: 1.3, home: 'clown' }, anem2: { tall: 1, sting: 1, max: 1.3, home: 'clown' }, grass: { tall: 1, hide: 0.4 }, grass2: { tall: 1, hide: 0.4 }, rock1: { tall: 0.66 }, rock2: { tall: 0.84 }, rock3: { tall: 0.46 },
  kelp: { tall: 4, hide: 0.85 }, kelp2: { tall: 4, hide: 0.85 }, fire: { tall: 0.9, sting: 1, max: 2.2 }, urchin: { tall: 0.8, prick: 1, max: 6 }, worm: { tall: 1.6, bite: 1, max: 2.2 } };
export const TCELL = 16;
export let THINGS = [], TB = [];
// plant the seabed of the sea in use; `styles` says what each of its four zones looks like (a zone of the first sea)
function plant(styles) { const THINGS = [], TB = []; const hash = (n) => { const q = Math.sin(n*127.1 + 3.7)*43758.5453; return q - Math.floor(q); }, put = (k, x, w, sway, sink = 0.12) => { if (Math.abs(floorAt(x + w/2) - floorAt(x - w/2)) > Math.max(0.6, w*1.4)) return; THINGS.push({ k, x, y: floorAt(x) + w*sink, w, h: w*THING[k].tall, sway, ph: hash(x)*6 }); };
  for (let x = 6, i = 0; x < WW - 6; i++) { const z = styles[zoneOf(x)], r = hash(i*1.37), r2 = hash(i*2.11 + 5), r3 = hash(i*0.73 + 9);
    if (z === 0) { const k = r3 < 0.012 ? 'worm' : ['coral1', 'coral2', 'coral3', 'fan1', 'fan2', 'brain', 'tubes', 'tubes2', 'coral1', 'coral2', 'grass', 'grass2', 'rock3', 'rock1', 'coral3', 'grass', 'brain', 'grass2', 'rock3', 'coral2', 'fan1', 'coral3', 'anem', 'urchin', 'anem2'][Math.floor(r*25)];
      const w = k.startsWith('rock') ? 1.5 + r2*5 : k.startsWith('coral') ? 1.4 + r2*2.6 : k.startsWith('fan') ? 1 + r2*1.8 : k === 'urchin' ? 0.45 + r2*0.4 : k === 'worm' ? 0.5 + r2*0.3 : 0.7 + r2*1.3; put(k, x, w, k.startsWith('grass') ? 0.08 : k.startsWith('anem') ? 0.05 : k.startsWith('fan') ? 0.02 : 0, k === 'worm' ? 0.5 : 0.12); x += 0.7 + r3*1.6; }
    else if (z === 1) { const k = r < 0.6 ? ['rock1', 'rock2', 'rock3'][Math.floor(r2*3)] : r < 0.76 ? 'tubes' : r < 0.94 ? 'grass2' : r < 0.98 ? 'urchin' : 'worm'; put(k, x, k.startsWith('rock') ? 3 + r2*10 : k === 'urchin' ? 0.6 + r2*0.8 : k === 'worm' ? 0.8 + r2*0.6 : 1 + r2*2.5, k === 'grass2' ? 0.08 : 0, k === 'worm' ? 0.5 : 0.12); x += 3 + r3*8; }
    else if (z === 2) { const k = r < 0.72 ? (r2 < 0.5 ? 'kelp' : 'kelp2') : r < 0.84 ? 'rock1' : r < 0.97 ? 'grass' : 'urchin'; put(k, x, k.startsWith('kelp') ? 3 + r3*4.5 : k === 'rock1' ? 3 + r2*7 : k === 'urchin' ? 0.7 + r2 : 1.5 + r2*2, k.startsWith('kelp') ? 0.05 : k === 'grass' ? 0.08 : 0, k.startsWith('kelp') ? 0.02 : 0.12); x += 1.3 + r3*2.4; }
    else { const k = r < 0.76 ? 'rock2' : r < 0.95 ? 'tubes2' : 'worm'; put(k, x, k === 'rock2' ? 5 + r2*r2*22 : k === 'worm' ? 1.2 + r2*1.5 : 2 + r2*3, 0, k === 'worm' ? 0.5 : 0.12); x += 4 + r3*9; } }
  for (let i = 0; i < Math.ceil(WW/TCELL); i++) TB.push([]); THINGS.forEach((t, i) => { for (let c = Math.floor((t.x - t.w/2 - 1)/TCELL); c <= Math.floor((t.x + t.w/2 + 1)/TCELL); c++) if (TB[c]) TB[c].push(i); }); return [THINGS, TB]; }

// ---------- fishermen. A boat stands at the surface with a baited hook let down on a line.
//   hold: the longest fish the tackle can land (a longer one snaps the line at once) · bite: how long you must be to bite the hull
//   The bait is three bites of very good food. Every bite is felt above: after a moment the fisherman strikes, and whoever
//   still has its mouth at the hook is caught on it. So: bite and get away, come back after the jerk. Each next bite is
//   bigger and the fisherman is quicker. On the hook you lose a heart and are reeled up; pull away (a dash pulls harder)
//   until the line snaps, or be landed.
export const BOAT = { skiff: { len: 3.8, hold: 3.2, bite: 3.2, hp: 3, crew: 1 }, ship: { len: 15, hold: 11, bite: 9.5, hp: 4, crew: 3 } };
export const baitOf = (len) => clamp(len*0.13, 0.4, 2);   // how big the bait on a boat's hook is
// A player can be the fisherman. The boat goes left and right, the hook down and up, one button strikes and reels.
//   What he fishes with is his own choice: four baits, and gear bought with what the catch brings in.
//   · A strike hooks whoever has its mouth at the hook at that moment; a miss leaves the hook jumping and then the rod useless for a while.
//   · A fish on the hook fights: it makes runs, and reeling during a run strains the line (it snaps at 1); between runs it comes in.
//     A hooked player is played the same way, only the runs are his own.
//   · A small fish left on the hook is live bait: a hunter that takes it is hooked itself — or snaps the line if it is too big. A player
//     who eats a hooked fish swallows the hook with it.
//   · The lure is never eaten, draws fish only while it is jigged up and down, and a player that bites it is hooked at once.
export const GEAR = {
  line: { ru: 'Леска', about: 'какую рыбу удержит', hold: [2, 4, 8, 12, 17, 42], view: [1.6, 3.2, 6, 10, 17, 24], cost: [0, 150, 900, 5000, 26000, 110000] },
  reel: { ru: 'Катушка', about: 'быстрее мотает и опускает', k: [1, 1.3, 1.6, 2], cost: [0, 120, 800, 4500] },
  boat: { ru: 'Лодка', about: 'крепче борт, быстрее ход', names: ['Лодка', 'Баркас', 'Сейнер', 'Траулер', 'Китобой', 'Плавбаза'], len: [3.8, 5.4, 11, 16, 22, 50], art: [0, 0, 1, 1, 1, 1], hp: [2, 3, 4, 5, 6, 7], speed: [7, 8, 9, 10, 11, 12], cost: [0, 200, 1500, 8000, 40000, 160000] },
  rod: { ru: 'Удилище', about: 'быстрее готово после промаха, шире подсечка', cd: [1, 0.8, 0.6, 0.45], reach: [0, 0.08, 0.16, 0.25], cost: [0, 100, 700, 4000] },
  sonar: { ru: 'Эхолот', about: 'показывает игроков-рыб под лодкой', range: [0, 200, 500, 1200], cost: [0, 80, 600, 3500] },
  lure: { ru: 'Блесна', about: 'не съедается; игрок, куснув её, сразу на крючке', cost: [0, 300] } };
export const GEAR_KEYS = ['line', 'reel', 'boat', 'rod', 'sonar', 'lure'];
// A boat cannot land a fish bigger than itself: the line is never stronger than the boat allows (level for level), and at every
// level the longest fish it holds is about three quarters of the boat's length.
//   worm: small fish · live bait (a small catch kept alive): hunters · meat (cut from a middling catch): big hunters · lure: see above
export const BAITS = [{ ru: 'Червь', n: 3, size: 0.4 }, { ru: 'Живец', n: 1, size: 0.6 }, { ru: 'Мясо', n: 3, size: 1 }, { ru: 'Блесна', n: 1, size: 0.5 }];
export const baitSize = (bt, line) => BAITS[bt].size*(1 + 0.25*line);
export let BOATS = [];
function moor() { const BOATS = []; const hash = (n) => { const q = Math.sin(n*91.7 + 1.3)*43758.5453; return q - Math.floor(q); }, put = (k, x, deep) => { const i = BOATS.length; BOATS.push({ i, k, x, deep: Math.round(clamp(deep, 5, floorAt(x) - 8)), side: i % 2 ? -1 : 1 }); };
  for (let i = 0; i < 5; i++) { const x = 95 + i*88 + hash(i)*30; put('skiff', x, i % 2 ? 10 + hash(i + 9)*45 : floorAt(x) - 16 - hash(i + 9)*24); }   // over the reef: every other line goes all the way down to the corals
  for (let i = 0; i < 3; i++) put('ship', WW*(0.33 + i*0.085), [160, 620, 70][i]);
  for (let i = 0; i < 4; i++) { const x = WW*(0.615 + i*0.042); put('skiff', x, i % 2 ? 12 + hash(i + 20)*40 : floorAt(x) - 40 - hash(i + 20)*30); }
  for (let i = 0; i < 2; i++) put('ship', WW*(0.91 + i*0.045), [300, 900][i]); return BOATS; }

// ---------- The seas. Whoever grows to the top of one sea may go on to the next: bigger, deeper, with mightier things in it.
// Every sea is the same box of numbers, and `unit` says how many metres one of its numbers is. In the second sea a creature
// "5 long" is 30 metres: the titan that arrives there is small fry again, and nothing in the rules has to know about it —
// only what is shown to the player is multiplied by UNIT.
//   floor: the seabed [depth in the west, + the first drop, − the rise, + the last drop, × how rough, − the west rim, − the east rim]
//   decor: what stands on the seabed in each of the four zones, as a zone of the first sea
//   rank: the hunters treat a newcomer here as a player that many rungs up · fierce: how much farther they see and longer they chase
export const SEAS = [
  { ru: 'Океан', unit: 1, zones: ['Коралловая отмель', 'Открытое море', 'Лес водорослей', 'Бездна'], floor: [1250, 2110, 1340, 3950, 1, 600, 900], decor: [0, 1, 2, 3], rank: 0, fierce: 1, boats: 1, ladder: LADDER0 },
  { ru: 'Море чудовищ', unit: 6, zones: ['Чёрная впадина', 'Плато костей', 'Лес исполинов', 'Разлом'], floor: [5200, -2400, -2600, 550, 2.4, 600, 900], decor: [3, 1, 2, 3], rank: 12, fierce: 1.3, boats: 0, ladder: LADDER1 },
];
export let SEA = -1, UNIT = 1, RANK = 0, FIERCE = 1;
// Make one of the seas the sea in use: its seabed, what stands on it, its boats and its ladder. Everything below reads these.
// (An Ocean does this itself whenever it is stepped or asked, so two oceans of different seas can live side by side.)
export function use(i) { if (i === SEA) return; const S = SEAS[i]; SEA = i; UNIT = S.unit; RANK = S.rank; FIERCE = S.fierce; FL = S.floor; ZONES = S.zones.map((ru, k) => ({ ru, x0: [0, 0.22, 0.56, 0.78][k], x1: [0.22, 0.56, 0.78, 1][k] }));
  if (!S.stages) { S.stages = S.ladder.map((id) => SP[id]); S.lens = S.stages.map((sp) => SPECIES[sp].len); } STAGES = S.stages; STAGE_LEN = S.lens;
  if (!S.things) { [S.things, S.tb] = plant(S.decor); S.moored = S.boats ? moor() : []; } THINGS = S.things; TB = S.tb; BOATS = S.moored; }
use(0);
// the last rung of a sea's ladder: whoever has stood on it may enter the next sea
export const topOf = (i) => SEAS[i].ladder.length - 1;
// where the line leaves the rod, and where the hook hangs when nothing is going on
export const rodTip = (B) => [B.x + B.side*BOAT[B.k].len*0.54, -BOAT[B.k].len*0.3];
const tipOf = (f) => { const l = GEAR.boat.len[f.gear.boat]; return [f.bx + f.ss*l*0.54, -l*0.3]; };
export const SWING = 2.6;
// Which bait draws what, by size alone: a worm the small fry, a live fish anything middling, meat everything big - whales and
// other peaceful giants too; the lure whatever chases a glint. Jellyfish, crabs and plankton take no hook at all.
export const takes = (bt, k, l) => k !== 'drift' && k !== 'jelly' && k !== 'crab' && (bt === 0 ? l >= 0.12 && l <= 1.6 : bt === 1 ? l >= 0.8 && l <= 7 : bt === 2 ? l >= 2 : l >= 0.4 && l <= 4 && k !== 'prey');   // how fast the rod swings across: from one side (-1) to the other (+1) in three quarters of a second
export const REEL = 0.45;   // a hooked fish is reeled in at this share of its own cruising speed
// ---------- how fast things of a given length swim, turn and see
export const cruise = (len) => 2.2 + 3.1*Math.sqrt(len);   // everything swims at this pace: players, prey and hunters alike
export const turnRate = (len) => 7.5/Math.pow(len, 0.42);
export const viewH = (len) => 1.2 + 12*Math.pow(len, 0.82);        // the height of what a fish of this length sees
export const DASH = 1.8, DASH_T = 1.4, DASH_BACK = 3.6;

// May a thing `len` long swallow the creature (species sp, length elen, puffed up or not)?
export function canEat(len, sp, elen, puffed) { const k = SPECIES[sp].kind; if (k === 'jelly' || k === 'sting') return len >= 3 && len*EAT >= elen; if (k === 'turtle') return len >= elen*2.2; if (k === 'puffer' && puffed) return len >= elen*2.6; return len*EAT >= elen; }

// Move one fish for one tick by its orders. Used for players on the server and for the phone's own fish ahead of the server.
// p: { x, y, a, v, len, dash, stun, rest }   inp: { ax, ay (a stick, length 0..1), dash }
export function swim(p, inp, dt) { const m = Math.min(1, Math.hypot(inp.ax, inp.ay)), c = cruise(p.len), slow = p.stun > 0 ? 0.35 : 1; let want = c*0.1;
  let going = !!inp.dash && m > 0.05 && p.stun <= 0 && (p.dashing ? p.dash > 0 : p.dash > 0.2);
  if (m > 0.05) { const da = wrapA(Math.atan2(inp.ay, inp.ax) - p.a), w = turnRate(p.len)*1.35*(going ? 0.8 : 1)*slow*dt; p.a = wrapA(p.a + clamp(da, -w, w)); want = c*(0.15 + 0.85*m)*(going ? DASH : 1)*Math.max(0.6, Math.cos(da*0.5)); }
  p.dashing = going; if (going) { p.dash = Math.max(0, p.dash - dt/DASH_T); p.rest = 0.5; } else if (p.rest > 0) p.rest -= dt; else p.dash = Math.min(1, p.dash + dt/DASH_BACK);
  if (p.stun > 0) p.stun -= dt; want *= slow; p.v += (want - p.v)*Math.min(1, dt*(want > p.v ? 10 : m > 0.05 ? 6 : 1.8));
  p.x += Math.cos(p.a)*p.v*dt + (p.kx || 0)*dt; p.y += Math.sin(p.a)*p.v*dt + (p.ky || 0)*dt; if (p.kx || p.ky) { const f = Math.max(0, 1 - dt*4); p.kx *= f; p.ky *= f; if (Math.abs(p.kx) + Math.abs(p.ky) < 0.05) p.kx = p.ky = 0; }
  if (p.line > 0) { if (p.auto) p.line = Math.max(1.5, p.line - c*REEL*dt); const dx = p.x - p.lx, dy = p.y - p.ly, d = Math.hypot(dx, dy) || 1; p.pull = 0; if (d > p.line) { p.pull = clamp((Math.cos(p.a)*dx + Math.sin(p.a)*dy)/d*p.v/c, 0, 1.8); const k = p.line/d; p.x = p.lx + dx*k; p.y = p.ly + dy*k; } }
  hold(p); }
// keep a body inside the water: under the surface, over the seabed, between the cliffs
export function hold(p) { const r = p.len*0.2; p.x = clamp(p.x, r + 2, WW - r - 2); let f = floorAt(p.x) - r - 0.15;
  if (p.y > f) { const sl = slopeAt(p.x), d = p.y - f, q = 1 + sl*sl; p.x = clamp(p.x + sl*d/q, r + 2, WW - r - 2); p.y -= d/q; f = floorAt(p.x) - r - 0.15; if (p.y > f) p.y = f; }   // pushed out of the rock at a right angle to it: a cliff stops you, a gentle rise lifts you
  const top = Math.min(r*0.6 + 0.15, f - 0.1); if (p.y < top) p.y = top; }

// ---------- the ocean
const CELL = 24, GW = Math.ceil(WW/CELL), GH = Math.ceil(DEEP/CELL);
let rnd = Math.random; const rr = (a, b) => a + rnd()*(b - a);
// for the tests: the same sea every time
export function seed(n) { let a = n >>> 0; rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296; }; }

export class Ocean {
  constructor(sea = 0) { use(sea); this.sea = sea; this.tick = 0; this.P = []; this.N = []; this.nextId = 1; this.grid = Array.from({ length: GW*GH }, () => []); this.used = []; this.F = []; this.A = []; this.boats = BOATS.map((B) => ({ hp: BOAT[B.k].hp, bait: 3, st: 0, t: 0, who: null, up: 0, biteT: 0 })); this.stamp = 0; this.wormT = {}; }
  id() { let i = this.nextId; this.nextId = i >= 65000 ? 1 : i + 1; return i; }

  // ----- players
  join(key, name, role = 0) { use(this.sea); const p = { key, name, id: this.id(), isP: true, x: 0, y: 0, a: 0, v: 0, len: STAGE_LEN[0], mass: STAGE_LEN[0]**2, stage: 0, sp: STAGES[0], hp: 3, dash: 1, rest: 0, stun: 0, inv: 0, kx: 0, ky: 0, dashing: false, combo: 0, comboT: 0, score: 0, eaten: 0, best: 0, alive: false, dead: 0, heal: 0, open: 0, hid: false, safe: 0, predT: 0, line: 0, lx: 0, ly: 0, pull: 0, strain: 0, land: 0, nibT: 0, auto: 0, tire: 0, role: 0,
      inp: { ax: 0, ay: 0, dash: false }, seq: 0, ev: [], asp: 0.5, lag: 0, near: [], hX: new Float32Array(8), hY: new Float32Array(8) };
    if (role) { Object.assign(p, { role: 1, isP: false, gear: { line: 0, reel: 0, boat: 0, rod: 0, sonar: 0, lure: 0 }, coins: 0, bt: 0, live: 0, meat: 0, want: null, jig: 0, run: 0, runT: 2, bv: 0, wv: 0, tire: 0, ss: 1, caught: 0, bx: 0, side: 1, deep: 10, bait: 3, st: 0, t: 0, cd: 0, up: 0, who: null, whoN: false, btn: false, ayT: 0, biteT: 0, qx: 0, qy: 0, max: 0, line0: 1, idle: 0, safe: 1e9 }); this.F.push(p); this.A.push(p); this.sail(p); return p; }
    this.P.push(p); this.A.push(p); this.rise(p, 0); return p; }
  leave(p) { if (p.role) this.drop(p); else this.unhook(p); for (const L of [this.P, this.F, this.A]) { const i = L.indexOf(p); if (i >= 0) L.splice(i, 1); } }
  // come (back) to life: `stage` rungs up the ladder, somewhere quiet on the coral shelf
  rise(p, stage) { use(this.sea); this.unhook(p); p.stage = stage; p.sp = STAGES[stage]; p.len = STAGE_LEN[stage]; p.mass = p.len**2; p.hp = 3; p.alive = true; p.dead = 0; p.inv = 3; p.safe = stage + RANK < 4 ? 12 : 6; p.predT = 0; p.stun = 0; p.dash = 1; p.v = 0; p.kx = p.ky = 0; p.combo = 0; p.heal = 0;
    for (let k = 0; k < 20; k++) { p.x = stage + RANK < 6 ? rr(80, WW*0.2) : rr(WW*0.25, WW*0.7); const f = floorAt(p.x); p.y = stage + RANK < 6 ? f - rr(5, 28) : rr(30, Math.min(1500, f - 4 - p.len)); if (!this.N.some((n) => SPECIES[n.sp].kind === 'pred' && n.len*EAT >= p.len && Math.hypot(n.x - p.x, n.y - p.y) < viewH(p.len))) break; } p.a = rnd() < 0.5 ? 0 : Math.PI; hold(p); p.hX.fill(p.x); p.hY.fill(p.y); }
  // lag: how many ticks behind the present this player sees everybody else (its line and its smoothing together)
  order(p, seq, ax, ay, dash, lag, asp) { p.seq = seq; if (lag != null) p.lag = clamp(Math.round(lag) || 0, 0, 7); if (asp) p.asp = clamp(+asp || 0.5, 0.4, 2.4); const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; } p.inp.ax = ax || 0; p.inp.ay = ay || 0; p.inp.dash = !!dash; }

  // ----- boats, bait and hooks
  unhook(p) { if (p.line > 0) { for (const b of this.boats) if (b.who === p) { b.who = null; b.st = 4; b.t = 7; } for (const f of this.F) if (f.who === p) { f.who = null; f.st = 4; f.t = 5; f.up = 0; } } p.line = 0; p.pull = p.strain = p.land = p.auto = p.tire = 0; }

  // ----- the fisherman who is a player
  // put out (again) with the gear he owns
  // (a line stronger than the boat allows, bought before that rule existed, is taken back for its price)
  sail(f) { use(this.sea); const g = f.gear; this.drop(f); while (g.line > g.boat) { f.coins += GEAR.line.cost[g.line]; g.line--; } f.stage = g.boat; f.len = GEAR.line.view[g.line]; f.hp = GEAR.boat.hp[g.boat]; f.alive = true; f.dead = 0; f.bx = g.line < 2 ? rr(90, WW*0.2) : rr(WW*0.3, WW*0.72); f.side = f.ss = 1; f.deep = 10 + f.len*3; f.st = 0; f.t = 0; f.cd = 0; f.up = 0; f.biteT = 0; f.strain = 0; f.bv = f.wv = 0; f.best = Math.max(f.best, g.boat); this.rig(f, f.bt);
    const tip = tipOf(f); f.qx = f.x = tip[0]; f.qy = f.y = f.deep; f.hX.fill(f.x); f.hY.fill(f.y); }
  // put a bait on: the one asked for if there is any of it, a worm otherwise
  rig(f, bt) { if ((bt === 1 && f.live < 1) || (bt === 2 && f.meat < 1) || (bt === 3 && !f.gear.lure) || !BAITS[bt]) bt = 0; if (bt === 1) f.live--; if (bt === 2) f.meat--; f.bt = bt; f.bait = BAITS[bt].n; f.want = null; }
  baitSet(f, k) { k |= 0; if (!f.alive || f.st === 3 || f.st === 6 || !BAITS[k] || (k === 1 && f.live < 1) || (k === 2 && f.meat < 1) || (k === 3 && !f.gear.lure)) return false; if (k === f.bt && f.bait === BAITS[k].n && f.st === 0) return true; f.want = k; f.st = 4; f.t = 1.5; f.up = 0; return true; }
  buy(f, key) { const G = GEAR[key]; if (!G || !f.alive || f.st === 3 || f.st === 6) return false; const lv = f.gear[key], c = G.cost[lv + 1]; if (c == null || f.coins < c || (key === 'line' && lv + 1 > f.gear.boat)) return false; f.coins -= c; f.gear[key] = lv + 1;
    if (key === 'boat') { f.hp = GEAR.boat.hp[lv + 1]; f.stage = lv + 1; f.best = Math.max(f.best, lv + 1); } if (key === 'line') f.len = GEAR.line.view[lv + 1]; f.ev.push([13, GEAR_KEYS.indexOf(key), lv + 1, 0]); return true; }
  // let go of whatever is on the hook
  drop(f) { const w = f.who; f.who = null; if (!w) return; if (f.whoN) { if (!w.gone) { w.mode = 0; w.tired = 3; w.tg = null; w.run = 0; } } else if (w.line > 0) { w.line = 0; w.pull = w.strain = w.land = w.auto = w.tire = 0; } }
  // what a catch brings: coins, and bait for bigger fish
  earn(f, len, k, id, sp, depth = 0) { const pts = priceOf(sp, len, depth)*k; f.score += pts; f.coins += pts; f.ev.push([14, 0, pts & 65535, Math.min(65535, pts >>> 16)]); f.caught++; f.eaten = f.caught; if (k === 1) { if (len <= 0.7) f.live = Math.min(5, f.live + 1); else if (len <= 3) f.meat = Math.min(9, f.meat + 2); } f.ev.push([12, k > 1 ? 1 : 0, id, sp]); }
  hookPlayer(f, p) { const tip = tipOf(f); if (p.len > GEAR.line.hold[f.gear.line]) { f.ev.push([11, 3, p.id, 0]); p.ev.push([9, 1, 0x8000 | f.id, 0]); f.st = 4; f.t = 4; f.bait = 0; return; }
    f.st = 3; f.who = p; f.whoN = false; p.lx = tip[0]; p.ly = tip[1]; p.line = Math.hypot(p.x - tip[0], p.y - tip[1]) + 0.3; f.max = p.line + 60 + p.len*6; f.line0 = p.line; f.hookedAt = p.y; p.auto = 0; p.strain = p.land = p.pull = p.tire = 0; if (p.hp > 1) p.hp--; p.heal = 0; p.combo = 0; p.ev.push([8, 1, 0x8000 | f.id, 0]); f.ev.push([11, 2, p.id, 0]); }
  hookFish(f, n, why) { f.hookedAt = Math.max(n.y, why === 4 ? f.hookedAt || 0 : 0); f.st = 6; f.who = n; f.whoN = true; f.idle = 0; f.strain = 0; f.run = 0; f.tire = 0; f.runT = rr(0.3, 0.9); n.mode = 5; n.tg = f; n.lead = null; n.run = 0; const tip = tipOf(f); f.line0 = Math.hypot(n.x - tip[0], n.y - tip[1]) + 0.3; f.ev.push([11, why, n.id, 0]); }
  // somebody ate the fish that was on the hook: now the hook is in him
  snatch(f, e, npc) { f.who = null; if (!f.alive) return; if (!npc) return this.hookPlayer(f, e); if (e.len > GEAR.line.hold[f.gear.line]) { f.ev.push([9, 5, e.id, 0]); f.st = 4; f.t = 4; f.bait = 0; } else this.hookFish(f, e, 4); }
  fisherStep(dt) { const P = this.P;
    for (const f of this.F) { if (!f.alive) { f.dead += dt; continue; } const g = f.gear, BL = GEAR.boat.len[g.boat], HOLD = GEAR.line.hold[g.line], RK = GEAR.reel.k[g.reel], B = baitSize(f.bt, g.line), reach = GEAR.rod.reach[g.rod], inp = f.inp, btn = !!inp.dash, hit = btn && !f.btn; f.btn = btn; if (f.biteT > 0) f.biteT -= dt; if (f.cd > 0) f.cd -= dt; if (f.jig > 0) f.jig -= dt;
      // the boat and the winch
      const busy = f.st === 3 || f.st === 6, goX = Math.abs(inp.ax) > 0.2, goY = !busy && Math.abs(inp.ay) > 0.2; f.bv += ((goX ? inp.ax*GEAR.boat.speed[g.boat]*(busy ? 0.45 : 1) : 0) - f.bv)*(1 - Math.exp(-dt*5)); f.bx = clamp(f.bx + f.bv*dt, 20, WW - 20); if (goX && !busy) f.side = inp.ax > 0 ? 1 : -1; f.ss += clamp(f.side - f.ss, -SWING*dt, SWING*dt);   // the boat and the winch pick up speed and run on a little: nothing starts or stops dead
      const tip = tipOf(f); if (goY) { f.ayT = Math.min(1.7, f.ayT + dt*0.8); f.jig = 1.5; } else f.ayT = 0; f.wv += ((goY ? inp.ay*(5 + 40*f.ayT*f.ayT)*RK : 0) - f.wv)*(1 - Math.exp(-dt*6)); if (busy) f.wv = 0; else f.deep = clamp(f.deep + f.wv*dt, 3, floorAt(clamp(tip[0], 5, WW - 5)) - 2);
      f.qx = tip[0]; f.qy = f.deep - f.up;
      // a big enough fish bites the hull
      if (f.biteT <= 0) for (const p of P) { if (!p.alive || p.len < Math.min(BL*0.8, 30) || Math.abs(p.x - f.bx) > BL + p.len) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36; if (Math.abs(mx - f.bx) > BL*0.5 || my > BL*0.1 + 0.5) continue;
        f.biteT = 0.7; f.hp -= p.len >= BL*1.8 ? 9 : 1; p.open = 6; p.ev.push([7, Math.max(0, f.hp), 0x8000 | f.id, 0]); f.ev.push([7, Math.max(0, f.hp), p.id, 0]);
        if (f.hp <= 0) { this.drop(f); f.alive = false; f.dead = 0; f.st = 5; f.coins = Math.floor(f.coins*0.7); f.live = f.meat = 0; f.ev.push([4, 1, p.id, 253]); p.score += 150 + 100*g.boat; const n = this.spawn(SP.fisher, clamp(f.bx, 5, WW - 5), 0.9, 1); if (n) { n.gx = n.x + rr(-6, 6); n.gy = 0.9; n.goT = 3; } } break; }
      if (!f.alive) continue;
      if (f.st === 4) { if ((f.t -= dt) <= 0) { f.st = 0; f.up = 0; this.rig(f, f.want != null ? f.want : f.bt); } }
      else if (f.st === 2) { f.t -= dt; f.up = 1.8*B*Math.sin(Math.PI*clamp(1 - f.t/0.9, 0, 1)); if (f.t <= 0) { f.st = 0; f.up = 0; f.cd = GEAR.rod.cd[g.rod]; } }
      else if (f.st === 0) {
        if (f.bait > 0) for (const p of P) { if (!p.alive || p.line > 0 || p.nibT > 0) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36; if (Math.hypot(mx - f.qx, my - f.qy) > 0.2*B + 0.12 + p.len*0.2) continue;
          if (f.bt === 3) { this.hookPlayer(f, p); break; }   // the lure: no food in it, only the hook
          f.bait--; p.nibT = 0.35; p.v *= 0.3; this.gain(p, Math.max(0.4, Math.min(p.len, HOLD)*0.9*(f.bt === 2 ? 1.25 : 1))*Math.sqrt(BAITS[f.bt].n === 1 ? 1 : [0.5, 0.3, 0.2][f.bait]), 0, 0); p.ev.push([6, f.bait, 0x8000 | f.id, 0]); f.ev.push([10, f.bait, p.id, 1]); if (!f.bait) break; }
        // the fish of the sea come for the bait too: each bait draws its own kind
        if (f.st === 0 && f.bait > 0 && (this.tick + f.id) % 8 === 0 && (f.bt !== 3 || f.jig > 0)) { let on = 0; for (const n of f.near) if (n.mode === 4 && n.tg === f) on++; if (on < 2) { const bt = f.bt, c = f.near.filter((n) => { const k = SPECIES[n.sp].kind, l = n.len; if (n.gone || n.mode !== 0 || n.tired > 0 || l > HOLD*1.6 || !takes(bt, k, l)) return false; return Math.hypot(n.x - f.qx, n.y - f.qy) < 8 + viewH(f.len)*0.45; }); if (c.length && rnd() < 0.55) { const n = c[Math.floor(rnd()*c.length)]; n.mode = 4; n.tg = f; n.tm = 6; n.nib = 0; } } }
        if (f.st === 0 && hit && f.cd <= 0) {   // the strike: whose mouth is at the hook right now, as the fisherman saw it
          let who = null, npc = false, bd = 1e9; const hi = (this.tick - f.lag) & 7, R = 0.2*B + 0.3 + reach;
          for (const p of P) { if (!p.alive || p.line > 0) continue; const d = Math.hypot(p.hX[hi] + Math.cos(p.a)*p.len*0.36 - f.qx, p.hY[hi] + Math.sin(p.a)*p.len*0.36 - f.qy); if (d < R + p.len*0.3 && d < bd) { bd = d; who = p; } }
          if (!who) for (const n of f.near) { const k = SPECIES[n.sp].kind; if (n.gone || n.len < 0.12 || k === 'drift' || k === 'jelly' || k === 'crab') continue; const d = Math.hypot(n.hX[hi] + Math.cos(n.a)*n.len*0.36 - f.qx, n.hY[hi] + Math.sin(n.a)*n.len*0.36 - f.qy); if (d < R + n.len*0.3 && d < bd) { bd = d; who = n; npc = true; } }
          if (!who) { f.st = 2; f.t = 0.9; f.ev.push([11, 0, 0, 0]); }
          else if (!npc) this.hookPlayer(f, who);
          else if (who.len > HOLD) { f.ev.push([11, 3, who.id, 0]); who.mode = 1; who.tg = { x: f.qx, y: f.qy, gone: false }; who.tm = 1.5; f.st = 4; f.t = 4; f.bait = 0; }
          else this.hookFish(f, who, 1); }
        // the last bite can be struck too: the hook stays in the mouth that took it for a moment before it is bare
        if (f.st === 0 && !f.bait && (f.bare = (f.bare || 0) + dt) > 0.6) { f.st = 4; f.t = 4; } if (f.bait) f.bare = 0; }
      else if (f.st === 3) { const p = f.who; if (!p || !p.alive || p.line <= 0 || P.indexOf(p) < 0) { this.drop(f); f.st = 4; f.t = 4; }
        else { p.lx = tip[0]; p.ly = tip[1]; const c = cruise(p.len), pull = p.pull*(1 - 0.6*p.tire), Tb = 3.4 - 2*clamp(p.len/HOLD, 0, 1), side = 1 + Math.min(1, Math.abs(p.x - tip[0])/Math.max(4, p.line)); p.tire = Math.min(1, p.tire + dt*p.pull/16);   // a line that runs off to the side is strained harder: keep the boat over the fish
          if (btn) { p.line = Math.max(1.5, p.line - (3 + 0.5*c + p.line*0.05)*RK*(1 - 0.7*Math.min(1, pull))*dt); p.strain = Math.max(0, p.strain + dt*(pull > 0.2 ? pull*side/Tb : -0.1)); } else { if (pull > 0.2) p.line = Math.min(f.max, p.line + pull*c*0.6*dt); p.strain = Math.max(0, p.strain - 0.25*dt); }
          const near = 2 + p.len*0.5; p.land = clamp(1 - (p.line - near)/Math.max(1, f.line0 - near), 0, 1); f.x = p.x; f.y = p.y;
          if (p.strain >= 1 || (p.line >= f.max && !btn)) { const why = p.strain >= 1 ? 0 : 3; this.unhook(p); p.inv = Math.max(p.inv, 1.2); p.ev.push([9, why, 0x8000 | f.id, 0]); f.ev.push([9, why, p.id, 0]); }
          else if (p.line <= near) { const len = p.len, id = p.id, sp = p.sp; this.unhook(p); p.alive = false; p.dead = 0; p.combo = 0; p.ev.push([4, 1, f.id, 252]); this.earn(f, len, 3, id, sp, f.hookedAt); f.st = 4; f.t = 3; } } }
      else if (f.st === 6) { const n = f.who; if (!n || n.gone) { f.who = null; f.st = 4; f.t = 3; f.ev.push([9, 4, 0, 0]); }
        else { const dx = tip[0] - n.x, dy = tip[1] - n.y, d = Math.hypot(dx, dy) || 1, k = clamp(n.len/HOLD, 0, 1), c = cruise(n.len), near = 2 + n.len*0.5;
          // a fish worth the name makes runs; reeling against a run strains the line, between runs it comes in
          if (f.run > 0) { if ((f.run -= dt) <= 0) f.tire = Math.min(1, f.tire + 0.2); } else if (k > 0.3 && f.tire < 0.9 && (f.runT -= dt) <= 0) { f.run = rr(1.1, 1.5 + k); f.runT = rr(1.2, 2.4); } n.run = f.run > 0 ? 1 : 0;   // every run takes it out of the fish: after four or five it has no more in it
          if (f.run > 0) { const w = 1 - 0.5*f.tire; if (btn) f.strain += dt*w/(2.4 - 1.5*k); else { n.x -= dx/d*c*0.6*w*dt; n.y = clamp(n.y - dy/d*c*0.6*w*dt, 0.5, floorAt(clamp(n.x, 5, WW - 5)) - 1); f.strain = Math.max(0, f.strain - 0.3*dt); } }
          else { if (btn) { const v = (2.5 + c*0.4 + d*0.06)*RK*(1 - 0.55*k*(1 - f.tire)); n.x += dx/d*v*dt; n.y += dy/d*v*dt; f.idle = 0; } else { f.idle += dt; n.y = Math.min(n.y + dt*0.6, floorAt(clamp(n.x, 5, WW - 5)) - 1); } f.strain = Math.max(0, f.strain - 0.3*dt); }
          n.x = clamp(n.x, 5, WW - 5); n.a = Math.atan2(-dy, -dx) + Math.sin(this.tick*(f.run > 0 ? 1.6 : 0.9) + n.id)*0.5; n.v = f.run > 0 ? c : 0; f.x = n.x; f.y = Math.max(0.5, n.y);
          // left hanging, a small fish is live bait for a hunter
          if (!btn && f.idle > 1 && (this.tick + f.id) % 10 === 0) { const c2 = f.near.filter((o) => !o.gone && o !== n && o.mode === 0 && o.tired <= 0 && SPECIES[o.sp].kind === 'pred' && o.len >= n.len*1.7 && o.len <= n.len*9 && Math.hypot(o.x - n.x, o.y - n.y) < 10 + o.len*3); if (c2.length && rnd() < 0.5) { const o = c2[Math.floor(rnd()*c2.length)]; o.mode = 3; o.tg = n; o.tm = 4; } }
          if (f.strain >= 1) { this.drop(f); f.ev.push([9, 0, 1, 0]); f.st = 4; f.t = 4; f.bait = 0; }
          else if (d < near) { n.gone = true; f.who = null; this.earn(f, n.len, 1, n.id, n.sp, f.hookedAt); f.st = 4; f.t = 2.5; }
          else if (f.idle > 14) { this.drop(f); f.ev.push([9, 0, 0, 0]); f.st = 4; f.t = 4; } } }
      if (f.st !== 3 && f.st !== 6) { f.x = f.qx; f.y = f.qy; } } }

  // ----- the boats nobody steers
  boatStep(dt) { const P = this.P;
    for (const B of BOATS) { const b = this.boats[B.i], K = BOAT[B.k]; if (b.biteT > 0) b.biteT -= dt;
      if (b.st === 5) { if ((b.t -= dt) <= 0) { b.st = 0; b.hp = K.hp; b.bait = 3; b.up = 0; } continue; }
      const tip = rodTip(B), hx = tip[0], hy = B.deep - b.up;
      // a big enough fish bites the hull; when it gives way the crew is in the water
      if (b.biteT <= 0) for (const p of P) { if (!p.alive || p.len < K.bite || Math.abs(p.x - B.x) > K.len + p.len) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36; if (Math.abs(mx - B.x) > K.len*0.5 || my > K.len*0.1 + 0.5) continue;
        b.biteT = 0.7; b.hp -= p.len >= K.bite*2.2 ? K.hp : 1; p.open = 6; p.ev.push([7, Math.max(0, b.hp), B.i, 0]);
        if (b.hp <= 0) { if (b.who) { const q = b.who; this.unhook(q); q.ev.push([9, 2, B.i, 0]); } b.st = 5; b.t = 80; b.who = null; b.up = 0; p.score += 100*K.crew; for (let i = 0; i < K.crew; i++) { const n = this.spawn(SP.fisher, clamp(B.x + rr(-0.5, 0.5)*K.len, 5, WW - 5), 0.9, 1); if (n) { n.gx = n.x + rr(-6, 6); n.gy = 0.9; n.goT = 3; } } } break; }
      if (b.st === 5) continue;
      if (b.st === 3) { const p = b.who; if (!p || !p.alive || p.line <= 0 || P.indexOf(p) < 0) { if (p) { p.line = 0; p.strain = p.land = 0; } b.who = null; b.st = 4; b.t = 7; continue; }
        const Tb = 3.2 - 2*clamp(p.len/K.hold, 0, 1); p.strain = Math.max(0, p.strain + dt*(p.pull > 0.2 ? p.pull/Tb : -0.12)); p.land += dt/3.8;
        if (p.strain >= 1) { this.unhook(p); p.inv = Math.max(p.inv, 1.2); p.ev.push([9, 0, B.i, 0]); }
        else if (p.land >= 1) { this.unhook(p); p.alive = false; p.dead = 0; p.combo = 0; p.ev.push([4, 0, 0, 252]); }
        continue; }
      if (b.st === 4) { if ((b.t -= dt) <= 0) { b.st = 0; b.bait = 3; b.up = 0; } continue; }
      if (b.st === 2) { b.t -= dt; b.up = 1.8*baitOf(K.len)*Math.sin(Math.PI*clamp(1 - b.t/1.2, 0, 1)); if (b.t <= 0) { b.st = 0; b.up = 0; } continue; }
      // the bait hangs still (0) or has just been bitten and the strike is coming (1)
      if (b.bait > 0) for (const p of P) { if (!p.alive || p.line > 0 || p.nibT > 0) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36; if (Math.hypot(mx - hx, my - hy) > 0.2*baitOf(K.len) + 0.12 + p.len*0.2) continue;
        b.bait--; p.nibT = 0.35; p.v *= 0.3; this.gain(p, Math.max(0.4, Math.min(p.len, K.hold)*0.9)*Math.sqrt([0.5, 0.3, 0.2][b.bait]), 0, 0); p.ev.push([6, b.bait, B.i, 0]); if (b.st === 0) { b.st = 1; b.t = [0.42, 0.58, 0.75][b.bait]; } if (!b.bait) break; }
      if (b.st === 1 && (b.t -= dt) <= 0) { let who = null, bd = 1e9; for (const p of P) { if (!p.alive || p.line > 0) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36, d = Math.hypot(mx - hx, my - hy); if (d < 0.2*baitOf(K.len) + 0.3 + p.len*0.3 && d < bd) { bd = d; who = p; } }
        if (who && who.len > K.hold) { who.ev.push([9, 1, B.i, 0]); b.st = 4; b.t = 7; }   // too big for this tackle: the line parts at once
        else if (who) { b.st = 3; b.who = who; b.up = 0; who.lx = tip[0]; who.ly = tip[1]; who.line = Math.hypot(who.x - tip[0], who.y - tip[1]) + 0.3; who.auto = 1; who.strain = who.land = who.pull = 0; if (who.hp > 1) who.hp--; who.heal = 0; who.combo = 0; who.ev.push([8, 0, B.i, 0]); }
        else if (b.bait > 0) { b.st = 2; b.t = 1.2; } else { b.st = 4; b.t = 7; } } } }

  // ----- creatures
  spawn(sp, x, y, k = 1) { use(this.sea); if (this.N.length >= MAXN) return null; const S = SPECIES[sp], n = { id: this.id(), sp, x, y, a: rnd() < 0.5 ? 0 : Math.PI, v: 0, len: S.len*k, mode: 0, tm: 0, gx: x, gy: y, goT: 0, tg: null, lead: null, ox: 0, oy: 0, puff: 0, open: 0, far: 0, tired: 0, lunge: 0, lungeCd: 0, hX: new Float32Array(8).fill(x), hY: new Float32Array(8).fill(y), hx: x, hy: y, see: (this.stamp++ % 6) }; this.N.push(n); return n; }
  // a place for a creature of this species near (x, y): its favourite depth, not inside the seabed
  place(S, x, len) { x = clamp(x, 6, WW - 6); const f = floorAt(x); if (S.kind === 'crab') return [x, f - len*0.25]; return [x, clamp(S.deep ? rr(S.deep[0], Math.min(S.deep[1], f)) : f*rr(S.d[0], S.d[1]), len*0.3 + 0.3, f - len*0.3 - 0.3)]; }

  // Keep the water around every player alive: enough to eat, some equals, and a few to fear. Everything is made just out of
  // sight and taken away when nobody is near, so a big ocean costs no more than the players in it.
  stock(p) { const L = p.len, vh = viewH(L), hy = vh*0.5, hx = vh*clamp(p.asp || 0.5, 0.4, 2.4)*0.5, cnt = [0, 0, 0, 0, 0]; let near = 0;
    for (const n of p.near) { if (Math.abs(n.x - p.x) > hx*1.8 || Math.abs(n.y - p.y) > hy*1.8) continue; near++; const r = n.len/L, K = SPECIES[n.sp].kind; cnt[r <= 0.3 ? 0 : r <= EAT ? 1 : r < 1/EAT ? 2 : (K === 'pred' ? 3 : 4)]++; }
    const area = clamp(hx/hy, 0.6, 1.6), rk = p.stage + RANK, want = [(rk < 5 ? 30 : 20)*area, 12*area, 6*area, (p.safe > 0 || this.tick < (p.predT || 0) ? 0 : rk < 4 ? 1 : rk < 12 ? 2 : FIERCE > 1 ? 4 : 3)*area, 1.2]; if (near > 90) return;
    const zx = p.x/WW, todo = [0, 1, 2, 3, 4].filter((i) => cnt[i] < want[i]).sort((a, b) => cnt[a]/want[a] - cnt[b]/want[b]);
    for (const cls of todo) { const lo = [0.07, 0.3, EAT + 0.02, 1/EAT + 0.03, 1.4][cls]*L, hi = [0.3, EAT, 1/EAT - 0.02, 2.6, 6][cls]*L;
      const fit = SPECIES.filter((S) => { const l = S.len; if ((S.sea || 0) !== SEA) return false; if (l*1.2 < lo || l*0.85 > hi) return false; if (cls === 3 && S.kind !== 'pred') return false; if (cls === 4 && S.kind === 'pred') return false; if (S.out || (cls < (p.role ? 1 : 3) && S.kind === 'giant')) return false; return !(S.z && (zx < S.z[0] - 0.04 || zx > S.z[1] + 0.04)); }), lot = (L2) => { let w = 0; for (const S of L2) w += S.deep ? 1.3/S.rare : 1; let r = rnd()*w; for (const S of L2) { r -= S.deep ? 1.3/S.rare : 1; if (r <= 0) return S; } return L2[L2.length - 1]; };
      if (!fit.length) continue;
      for (let t = 0; t < 5; t++) { const a = rnd()*TAU, f = rr(1.1, 1.6); let x = p.x + Math.cos(a)*hx*f*(Math.abs(Math.cos(a)) > 0.7 ? 1 : 1.5), y = p.y + Math.sin(a)*hy*f*(Math.abs(Math.sin(a)) > 0.7 ? 1 : 1.5);
        if (y < 0.4 || y > floorAt(clamp(x, 5, WW - 5)) - 0.4) { x = p.x + (Math.cos(a) < 0 ? -1 : 1)*hx*f; y = p.y + rr(-1, 1)*hy; }   // no water there: come in from the side instead
        x = clamp(x, 5, WW - 5); const fl = floorAt(x), onFloor = y >= fl - 1.5; y = clamp(y, 0.4, fl - 0.4); if (Math.abs(x - p.x) < hx*1.08 && Math.abs(y - p.y) < hy*1.08) continue; const dz = y/fl;
        if (this.P.some((q) => q !== p && q.alive && Math.abs(q.x - x) < viewH(q.len)*0.6 && Math.abs(q.y - y) < viewH(q.len)*0.6)) continue;
        let ok = fit.filter((S) => S.kind === 'crab' ? onFloor : S.deep ? y >= S.deep[0] - 60 && y <= S.deep[1] + 60 : dz >= S.d[0] - 0.12 && dz <= S.d[1] + 0.12);
        if (!ok.length) { const off = (S) => S.kind === 'crab' || S.deep ? 9 : Math.max(S.d[0] - dz, dz - S.d[1], 0); let m = 9; for (const S of fit) m = Math.min(m, off(S)); ok = fit.filter((S) => off(S) <= m + 0.08); if (!ok.length) continue; }   // nobody of this size lives at this depth: the nearest neighbours wander in, so no water is ever empty
        const S = lot(ok), k = clamp(rr(lo, hi)/S.len, 0.85, 1.2), len = S.len*k; if (S.kind === 'crab') y = fl - len*0.25; else y = clamp(y, len*0.3 + 0.3, fl - len*0.3 - 0.3);
        const first = this.spawn(S.i, x, y, k); if (!first) return; first.hx = x; first.hy = y; if (cls === 3) p.predT = this.tick + 20*(p.stage + RANK < 4 ? 14 : p.stage + RANK < 12 ? 9 : 6/FIERCE);   // the next hunter does not come at once
        if (S.kind !== 'crab' && S.id !== 'eel' && S.kind !== 'drift' && S.kind !== 'jelly') { const side = cls === 3 ? (rnd() < 0.5 ? -1 : 1)*rr(0.55, 1) : rr(-0.8, 0.8);   // the newcomer first swims across what the player sees (a hunter: along its edge), then lives its own life
          first.gx = clamp(p.x + rr(-0.8, 0.8)*hx, 5, WW - 5); first.gy = clamp(p.y + side*hy, len*0.3 + 0.3, floorAt(first.gx) - len*0.3 - 0.3); first.goT = 4 + Math.hypot(first.gx - x, first.gy - y)/(cruise(len)*S.v*0.38); first.a = Math.atan2(first.gy - y, first.gx - x); }
        const grp = S.n || (p.stage >= 9 ? S.pack : null); if (grp) { const m = Math.floor(rr(grp[0], grp[1] + 1)) - 1; for (let i = 0; i < m; i++) { const o = this.spawn(S.i, x + rr(-1, 1)*len*2.2, clamp(y + rr(-1, 1)*len*1.4, 0.5, fl - 0.5), k*rr(0.9, 1.05)); if (!o) break; o.lead = first; o.ox = rr(-1, 1)*len*(1.5 + m*0.22); o.oy = rr(-1, 1)*len*(0.8 + m*0.1); } }
        return; } } }

  // ----- one tick
  step() { use(this.sea); const dt = TICK, N = this.N, P = this.P, grid = this.grid; this.tick++;
    const A = this.A; for (const p of A) if (p.ev.length > 60) p.ev.splice(0, p.ev.length - 60);   // what happened waits here until look() takes it
    // players swim
    for (const p of P) { if (!p.alive) { p.dead += dt; continue; } swim(p, p.inp, dt); if (p.nibT > 0) p.nibT -= dt; if (p.inv > 0) p.inv -= dt; if (p.safe > 0) p.safe -= dt; if (p.open > 0) p.open--; if (p.comboT > 0 && (p.comboT -= dt) <= 0) p.combo = 0;
      if (p.hp < 3) { p.heal += dt; if (p.heal > 12) { p.heal = 0; p.hp++; } } this.cover(p); }
    // who is near whom: a grid of cells
    for (const g of this.used) g.length = 0; this.used.length = 0;   // only the cells that held somebody: the deep sea has thousands of them
    for (const n of N) { const g = grid[clamp(Math.floor(n.x/CELL), 0, GW - 1) + clamp(Math.floor(n.y/CELL), 0, GH - 1)*GW]; if (!g.length) this.used.push(g); g.push(n); }
    for (const p of A) { p.near.length = 0; const R = viewH(p.len)*1.25, Rx = R*clamp(p.asp || 0.5, 0.4, 2.4), x0 = clamp(Math.floor((p.x - Rx)/CELL), 0, GW - 1), x1 = clamp(Math.floor((p.x + Rx)/CELL), 0, GW - 1), y0 = clamp(Math.floor((p.y - R)/CELL), 0, GH - 1), y1 = clamp(Math.floor((p.y + R)/CELL), 0, GH - 1);
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) for (const n of grid[gx + gy*GW]) p.near.push(n); }
    // creatures think (a sixth of them each tick) and swim
    const ph = this.tick % 6;
    for (let i = N.length - 1; i >= 0; i--) { const n = N[i], S = SPECIES[n.sp]; if (n.gone) { N[i] = N[N.length - 1]; N.pop(); continue; }
      if (n.see === ph) this.think(n, S); this.move(n, S, dt); if (n.open > 0) n.open--; if (n.puff > 0) n.puff -= dt; }
    const hi = this.tick & 7; for (const n of N) { n.hX[hi] = n.x; n.hY[hi] = n.y; } for (const p of A) { p.hX[hi] = p.x; p.hY[hi] = p.y; }
    // mouths
    for (const p of P) if (p.alive) this.feed(p);
    this.boatStep(dt); this.fisherStep(dt);
    // stock the water; forget those nobody can see
    for (const p of A) if (p.alive && (this.tick + p.id) % 2 === 0) this.stock(p);
    if (this.tick % 20 === 0) for (const n of N) { let seen = n.mode === 5; if (!seen) for (const p of A) if (Math.abs(p.x - n.x) < viewH(p.len)*1.5*clamp(p.asp || 0.5, 0.4, 2.4) + n.len && Math.abs(p.y - n.y) < viewH(p.len)*1.5 + n.len) { seen = true; break; } if (seen) n.far = 0; else if (++n.far >= 3) n.gone = true; }
  }

  // the seabed around a player: is it hidden in a thicket, and has it touched something it should not have
  cover(p) { p.hid = false; const cell = TB[clamp(Math.floor(p.x/TCELL), 0, TB.length - 1)], L = p.len, me = SPECIES[p.sp].id;
    for (const i of cell) { const t = THINGS[i], K = THING[t.k], dx = Math.abs(p.x - t.x), top = t.y - t.h; if (dx > t.w*0.5 + L*0.25 || p.y < top - L*0.25) continue;
      if (K.hide && L <= t.w*K.hide && dx < t.w*0.42 && p.y > top + t.h*0.08) p.hid = true;
      else if (K.home === me && dx < t.w*0.6) p.hid = true;   // a clownfish is at home in an anemone
      else if (p.inv <= 0 && L <= t.w*(K.max || 0) && dx < t.w*0.26 + L*0.1 && p.y > top + t.h*0.35 - L*0.1) {   // only a real touch counts
        if (K.sting) { p.stun = 1.6; p.inv = 2.4; p.combo = 0; p.ev.push([2, K.home ? 5 : 6, 0, i]); }
        else if (K.prick) this.hurt(p, { x: t.x, y: t.y, id: 0, sp: 250 }, 3, i);
        else if (K.bite && (this.wormT[i] || 0) < this.tick) { this.wormT[i] = this.tick + 60; this.hurt(p, { x: t.x, y: t.y, id: 0, sp: 251 }, 4, i); } } } }

  // what a creature decides: run, hunt, follow its school or wander
  think(n, S) { const K = S.kind; let danger = null, dd = 1e9, prey = null, pd = 1e9; if (K === 'drift' || n.mode === 5) return;
    for (const p of this.P) { if (!p.alive) continue; const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (canEat(p.len, n.sp, n.len, n.puff > 0.3) || (K === 'puffer' && p.len*EAT >= n.len)) { if (d < dd) { dd = d; danger = p; } }
      else if (K === 'pred' && n.len*EAT >= p.len && p.inv <= 0 && !p.hid && p.safe <= 0 && p.len > n.len*0.12) { if (d < pd) { pd = d; prey = p; } } }
    const eyes = 5 + n.len*3.2;
    if (K === 'puffer') { if (danger && dd < 2.2 + danger.len*1.6 && n.puff <= 0 && n.tired <= 0) { n.puff = 3.2; n.tired = 7; } if (n.tired > 0) n.tired -= TICK*6; }
    if (K === 'jelly' || K === 'giant' || K === 'turtle' || K === 'sting') { if (n.mode !== 4) n.mode = 0; }
    else if (danger && dd < eyes*(K === 'school' ? 0.75 : 0.6) + danger.len && K !== 'crab') { if (n.mode !== 1) { const d = dd || 1, cr = (n.x - danger.x)/d*Math.sin(n.a) - (n.y - danger.y)/d*Math.cos(n.a); n.esc = Math.abs(cr) > 0.05 ? Math.sign(cr) : rnd() < 0.5 ? -1 : 1; n.v = Math.max(n.v, cruise(n.len)*S.v*0.7); } n.mode = 1; n.tg = danger; n.tm = 1.2; }   // startled: it whips round towards the side it was already facing, never stopping dead, and bursts away
    else if (K === 'crab') { n.mode = danger && dd < 4 + danger.len ? 1 : 0; n.tg = danger; }
    else if (prey && pd < eyes*(S.id === 'eel' ? 0.45 : prey.stage + RANK < 4 ? 0.4 : prey.stage + RANK < 12 ? 0.6 : 0.85*FIERCE) && n.tired <= 0 && n.mode !== 2) { n.mode = 2; n.tg = prey; n.tm = 2.6*FIERCE; }
    else if (K === 'pred' && n.mode === 0 && n.tired <= 0 && rnd() < 0.2) {   // nothing of the players' around: snap at a smaller neighbour, so the sea looks alive
      const g = this.grid[clamp(Math.floor(n.x/CELL), 0, GW - 1) + clamp(Math.floor(n.y/CELL), 0, GH - 1)*GW]; for (let k = 0; k < 4 && g.length; k++) { const o = g[Math.floor(rnd()*g.length)]; if (o !== n && !o.gone && o.mode !== 5 && o.len <= n.len*0.6 && o.len >= n.len*0.12 && SPECIES[o.sp].kind !== 'jelly' && Math.hypot(o.x - n.x, o.y - n.y) < eyes) { n.mode = 3; n.tg = o; n.tm = 2.5; break; } } }
    if (n.tired > 0 && K !== 'puffer') n.tired -= TICK*6;
    if ((n.mode === 1 || n.mode === 2 || n.mode === 3 || n.mode === 4) && ((n.tm -= TICK*6) <= 0 || !n.tg || n.tg.gone || n.tg.alive === false)) { if (n.mode === 2) n.tired = 5; if (n.mode === 3) n.tired = 1.5; n.mode = 0; n.tg = null; }
    if (n.mode === 2 && n.tg && (n.tg.inv > 0 || n.tg.hid || n.len*EAT < n.tg.len)) { n.mode = 0; n.tired = n.tg.hid ? 3.5 : 1.5; n.tg = null; }   // lost it: the prey is in a thicket
    // a new place to stroll to
    if (n.mode === 0 && (n.goT -= TICK*6) <= 0) { n.goT = rr(2, 5); if (n.lead && !n.lead.gone) return; n.lead = null; const span = 6 + n.len*7;
      if (S.id === 'eel' || K === 'crab') { n.gx = n.hx + rr(-1, 1)*(K === 'crab' ? 5 : 3); n.gy = n.hy + (K === 'crab' ? 0 : rr(-2, 0.5)); }
      else { const [gx, gy] = this.place(S, n.x + rr(-1, 1)*span, n.len); n.gx = gx; n.gy = clamp(gy, n.y - span*0.6, n.y + span*0.6); } } }

  move(n, S, dt) { const K = S.kind, c = cruise(n.len)*S.v; let tx = n.gx, ty = n.gy, sp = c*0.38, turn = turnRate(n.len)*0.7;
    if (K === 'drift') { n.x += Math.sin(this.tick*0.02 + n.id)*0.12*dt; n.y += Math.cos(this.tick*0.017 + n.id*1.7)*0.1*dt; return; }
    if (n.mode === 5) return;
    if (K === 'jelly') { n.y += Math.sin(this.tick*0.05 + n.id)*0.35*dt; n.x += Math.cos(this.tick*0.013 + n.id)*0.2*dt; n.a = 0; hold(n); return; }
    if (n.mode === 1 && n.tg) { const dx = n.x - n.tg.x, dy = n.y - n.tg.y, d = Math.hypot(dx, dy) || 1, f = floorAt(n.x), ax = dx/d, ay = dy/d, hx = Math.cos(n.a), hy = Math.sin(n.a), k = Math.max(0, -(ax*hx + ay*hy))*0.9*(n.esc || 1), ex = ax + hx*0.8 - ay*k, ey = ay + hy*0.8 + ax*k, em = Math.hypot(ex, ey) || 1; tx = n.x + ex/em*8; ty = n.y + ey/em*8 + (n.y < 2 ? 3 : n.y > f - 2 ? -3 : 0); if (n.x < 12) tx = n.x + 8; if (n.x > WW - 12) tx = n.x - 8; sp = c*(K === 'crab' ? 1.6 : 1.02); turn *= 1.3; if (K === 'crab') ty = floorAt(tx); }
    else if (n.mode === 2 && n.tg) { const p = n.tg, lead = 0.25, d = Math.hypot(p.x - n.x, p.y - n.y), pc = cruise(p.len); tx = p.x + Math.cos(p.a)*p.v*lead; ty = p.y + Math.sin(p.a)*p.v*lead; sp = Math.min(c*1.1, pc*0.88); turn *= 1.2;
      if (n.lunge > 0) { n.lunge -= dt; sp = pc*1.3; } else if (d < n.len*1.5 + p.len + 1 && n.lungeCd <= 0) { n.lunge = 0.45; n.lungeCd = 3.5; } if (n.lungeCd > 0) n.lungeCd -= dt;
      if (d < n.len*0.5 + p.len*0.3) { const hi = (this.tick - p.lag) & 7, mx = n.hX[hi] + Math.cos(n.a)*n.len*0.4, my = n.hY[hi] + Math.sin(n.a)*n.len*0.4; if (Math.hypot(p.x - mx, p.y - my) < n.len*0.2 + p.len*0.3 && p.inv <= 0) { this.hurt(p, n, 0); n.open = 6; n.mode = 0; n.tg = null; n.tired = 7; } }
      else if (d < n.len*1.4 + 1) n.open = 3; }
    else if (n.mode === 3 && n.tg) { const o = n.tg; tx = o.x; ty = o.y; sp = c; if (Math.hypot(o.x - n.x, o.y - n.y) < n.len*0.45) { o.gone = true; n.open = 6; n.mode = 0; n.tg = null; n.tired = 4; if (o.tg && o.tg.role && o.tg.who === o) this.snatch(o.tg, n, true); } }
    else if (n.mode === 4 && n.tg) { const f = n.tg; if (!f.alive || f.st !== 0 || (!f.bait && n.nib <= 0)) { n.mode = 0; n.tired = 2; n.tg = null; } else { tx = f.qx; ty = f.qy; sp = c*0.55; turn *= 1.3;
        if (n.nib > 0) { sp = c*0.04; if ((n.nib -= dt) <= 0) { n.mode = 0; n.tired = 4; n.tg = null; n.goT = 0; } } else if (Math.hypot(n.x + Math.cos(n.a)*n.len*0.36 - tx, n.y + Math.sin(n.a)*n.len*0.36 - ty) < 0.2*baitSize(f.bt, f.gear.line) + 0.12 + n.len*0.2) { if (f.bt !== 3) f.bait--; f.ev.push([10, f.bait, n.id, 0]); n.nib = rr(0.3, 0.8); n.open = 4; } } }
    else if (n.lead && !n.lead.gone) { const l = n.lead; tx = l.x + n.ox - Math.cos(l.a)*n.len; ty = l.y + n.oy; const d = Math.hypot(tx - n.x, ty - n.y); sp = Math.min(c*1.1, l.v*0.9 + d*1.2); }
    else { const d = Math.hypot(tx - n.x, ty - n.y); if (d < n.len*0.6 + 0.3) sp = c*0.08; }
    const da = wrapA(Math.atan2(ty - n.y, tx - n.x) - n.a), w = turn*dt; n.a = wrapA(n.a + clamp(da, -w, w)); n.v += (sp*Math.max(n.mode === 1 ? 0.7 : 0.3, Math.cos(da*0.5)) - n.v)*Math.min(1, dt*(n.mode === 1 ? 9 : 3.5));
    n.x += Math.cos(n.a)*n.v*dt; n.y += Math.sin(n.a)*n.v*dt; if (K === 'crab') { n.x = clamp(n.x, 4, WW - 4); if (Math.abs(slopeAt(n.x)) > 1.2) { n.x -= Math.cos(n.a)*n.v*dt; n.gx = n.hx; } n.y = floorAt(n.x) - n.len*0.25; } else { hold(n); if (S.out && n.y > 1.4) n.y = 1.4; } }

  // a player's mouth: swallow what fits, get hurt by what does not
  feed(p) { const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36, L = p.len, hi = (this.tick - p.lag) & 7;
    for (const n of p.near) { if (n.gone) continue; const nx = n.hX[hi], ny = n.hY[hi], dx = nx - mx, dy = ny - my, reach = L*0.33 + n.len*0.36; if (dx > reach + L || dx < -reach - L) continue; const K = SPECIES[n.sp].kind, d = Math.hypot(dx, dy), puffed = n.puff > 0 && n.puff < 2.9;
      if (canEat(L, n.sp, n.len, puffed)) { if (d < reach) { n.gone = true; this.gain(p, n.sp === SP.fisher ? Math.max(n.len, L*0.5) : n.len, n.id, n.sp); if (n.tg && n.tg.role && n.tg.who === n && p.line <= 0) this.snatch(n.tg, p, false); } else if (d < reach*2.2) p.open = 3; continue; }
      if (p.inv > 0) continue; const body = Math.hypot(nx - p.x, ny - p.y);
      if ((K === 'jelly' || K === 'sting') && body < L*0.3 + n.len*0.42) { p.stun = 1.5; p.inv = 2.2; p.combo = 0; p.ev.push([2, 1, n.id, 0]); }
      else if (K === 'puffer' && puffed && body < L*0.3 + n.len*0.75) this.hurt(p, n, 2); }
    // players bite players: the clearly bigger one wins a heart off the smaller
    for (const q of this.P) { if (q === p || !q.alive || q.inv > 0 || q.hid || L*EAT < q.len) continue; if (Math.hypot(q.hX[hi] - mx, q.hY[hi] - my) < L*0.24 + q.len*0.3) { p.open = 6; const dead = this.hurt(q, p, 0); this.gain(p, q.len*(dead ? 1.3 : 0.6), q.id, q.sp); if (dead) p.ev.push([5, 0, q.id, 0]); } } }
  gain(p, len, id, sp) { p.combo = Math.min(99, p.combo + 1); p.comboT = 2.2; const mult = 1 + Math.min(p.combo - 1, 10)*0.08, eff = GROW*Math.pow(0.955, p.stage + RANK), m = len*len; p.mass += m*eff*mult; p.eaten++; const pts = Math.max(1, Math.round(m*12*mult)); p.score += pts; p.open = 5;
    p.len = Math.min(MAX_LEN, Math.sqrt(p.mass)); p.ev.push([1, Math.min(255, p.combo), id, Math.min(65535, pts)]);
    const s = stageOf(p.len); if (s > p.stage) { p.stage = s; p.sp = STAGES[s]; p.hp = Math.min(3, p.hp + 1); p.inv = Math.max(p.inv, 2); p.score += 100*s; p.ev.push([3, s, 0, 0]); if (s === STAGES.length - 1 && SEA + 1 < SEAS.length) p.ev.push([15, SEA + 1, 0, 0]); } if (p.stage > p.best) p.best = p.stage; }
  // why: 0 bitten, 2 pricked by a porcupine fish, 3 by a sea urchin, 4 bitten by a bobbit worm. Returns true if that was the last heart.
  hurt(p, by, why, c = 0) { if (p.inv > 0 || !p.alive) return false; p.hp--; p.inv = 2.4; p.heal = 0; p.combo = 0; const dx = p.x - by.x, dy = p.y - by.y, d = Math.hypot(dx, dy) || 1, k = cruise(p.len)*1.5; p.kx = dx/d*k; p.ky = dy/d*k; p.ev.push([2, why, by.id, c]);
    if (p.hp <= 0) { p.alive = false; p.dead = 0; p.ev.push([4, by.isP ? 1 : 0, by.id, by.sp]); return true; } return false; }

  roster() { return this.A.map((p) => [p.id, p.name, p.stage, p.score, Math.round(p.role ? p.bx : p.x), Math.round(p.role ? 0 : p.y), p.alive ? 1 : 0, p.role]); }
  // ----- what one player is told: its own state exactly, and whoever is in sight, packed tightly.
  // 104 bytes about itself, then 12 bytes per creature (placed from the player, so a small fish is told to the millimetre in a sea
  // six kilometres deep), 6 bytes per thing that just happened to it, 20 bytes per boat in sight.
  look(p) { use(this.sea); const vh = viewH(p.len), hy = vh*0.72, hx = vh*clamp(p.asp || 0.5, 0.4, 2.4)*0.72, out = [], minLen = p.len*0.03, qs = (Math.max(hx, hy)*1.3 + 90)/32000;
    if (p.alive || p.dead < 4) { for (const n of p.near) if (!n.gone && n.len >= minLen && Math.abs(n.x - p.x) < hx + n.len && Math.abs(n.y - p.y) < hy + n.len) out.push(n);
      for (const q of this.P) if (q !== p && q.alive && Math.abs(q.x - p.x) < hx*1.2 + q.len && Math.abs(q.y - p.y) < hy*1.2 + q.len) out.push(q); }
    if (out.length > 170) { out.sort((a, b) => b.len - a.len); out.length = 170; }
    const bs = []; for (const B of BOATS) { const b = this.boats[B.i]; if (b.who === p || (Math.abs(B.x - p.x) < hx*1.3 + BOAT[B.k].len && p.y - hy*1.3 < B.deep + 4)) bs.push(B); }
    for (const f of this.F) if ((f.alive || f.dead < 4) && (f === p || f.who === p || (Math.abs(f.bx - p.x) < hx*1.3 + GEAR.boat.len[f.gear.boat] && p.y - hy*1.3 < f.deep + 4))) bs.push(f);
    const ev = p.ev, buf = new ArrayBuffer(HEAD + out.length*12 + ev.length*6 + bs.length*20), v = new DataView(buf);
    v.setUint8(0, 1); v.setUint8(1, (p.alive ? 1 : 0) | (p.hid ? 4 : 0) | (p.dashing ? 8 : 0) | (p.open > 0 ? 16 : 0)); v.setUint16(2, p.seq & 65535, true); v.setUint32(4, this.tick, true);
    let prog; if (p.role) { let c = 1e9; for (const k of GEAR_KEYS) { const q = GEAR[k].cost[p.gear[k] + 1]; if (q != null && q < c) c = q; } prog = c < 1e9 ? clamp(p.coins/c, 0, 1) : 1; } else { const next = p.stage < STAGES.length - 1 ? STAGE_LEN[p.stage + 1] : MAX_LEN, base = STAGE_LEN[p.stage]; prog = clamp((p.mass - base*base)/(next*next - base*base), 0, 1); }
    const hooked = p.role && (p.st === 3 || p.st === 6) && p.who, hn = hooked && p.whoN ? p.who : null, hd = hn ? Math.hypot(hn.x - p.qx, hn.y + GEAR.boat.len[p.gear.boat]*0.3) : 0, fs = [p.x, p.y, p.role ? 0 : p.a, p.role ? 0 : p.v, p.len, p.role ? clamp(1 - p.cd, 0, 1) : p.dash, prog, Math.max(0, p.stun), Math.max(0, p.inv), Math.max(0, p.rest), p.kx, p.ky];
    for (let i = 0; i < 12; i++) v.setFloat32(8 + i*4, fs[i], true); v.setUint8(71, bs.length); v.setFloat32(72, hn ? hd : hooked ? p.who.line : p.line, true); v.setFloat32(76, p.lx, true); v.setFloat32(80, p.ly, true); v.setFloat32(84, hn ? p.strain : hooked ? p.who.strain : p.strain, true); v.setFloat32(88, hn ? clamp(1 - (hd - 2 - hn.len*0.5)/Math.max(1, p.line0 - 2 - hn.len*0.5), 0, 1) : hooked ? p.who.land : p.land, true);
    v.setUint8(56, Math.max(0, p.hp)); v.setUint8(57, p.stage); v.setUint16(58, p.combo, true); v.setUint16(60, out.length, true); v.setUint16(62, ev.length, true); v.setUint32(64, p.score >>> 0, true); v.setUint16(68, Math.min(65535, p.eaten), true); v.setUint8(70, p.best);
    v.setUint8(92, p.role); v.setUint8(93, p.role ? p.st : 0); v.setUint8(94, p.role ? p.bait : 0); v.setUint8(95, (p.auto ? 1 : 0) | (p.role && p.run > 0 ? 2 : 0)); v.setFloat32(96, p.role ? p.bx : 0, true); v.setFloat32(100, qs, true);
    if (p.role) { const g = p.gear; v.setUint32(104, p.coins >>> 0, true); v.setUint32(108, g.line | (g.reel << 4) | (g.boat << 8) | (g.rod << 12) | (g.sonar << 16) | (g.lure << 20), true); v.setUint8(112, p.bt); v.setUint8(113, p.live); v.setUint8(114, p.meat); }
    let o = HEAD;
    for (const n of out) { const fl = (n.open > 0 ? 1 : 0) | (n.puff > 0 && n.puff < 2.9 ? 2 : 0) | (n.isP ? 4 : 0) | (n.mode === 2 && n.tg === p ? 8 : 0) | (n.inv > 0 ? 16 : 0) | (n.mode === 1 || (n.mode === 5 && n.run) ? 32 : 0) | (n.isP && n.dashing ? 64 : 0) | (n.isP && n.hid ? 128 : 0);
      v.setUint16(o, n.id, true); v.setUint8(o + 2, n.sp); v.setUint8(o + 3, fl); v.setInt16(o + 4, clamp(Math.round((n.x - p.x)/qs), -32767, 32767), true); v.setInt16(o + 6, clamp(Math.round((n.y - p.y)/qs), -32767, 32767), true); v.setUint16(o + 8, Math.min(65535, Math.round(n.len*500)), true);
      v.setUint8(o + 10, Math.round(((n.a % TAU) + TAU) % TAU/TAU*256) & 255); v.setUint8(o + 11, n.isP ? n.hp : Math.min(255, Math.round(n.v*8))); o += 12; }
    for (const e of ev) { v.setUint8(o, e[0]); v.setUint8(o + 1, e[1]); v.setUint16(o + 2, e[2], true); v.setUint16(o + 4, e[3], true); o += 6; }
    for (const B of bs) { const f = B.role ? B : null, b = f || this.boats[B.i], st = f ? (f.alive ? f.st : 5) : b.st, blen = f ? GEAR.boat.len[f.gear.boat] : BOAT[B.k].len;
      v.setUint16(o, f ? 0x8000 | f.id : B.i, true); v.setUint8(o + 2, st | (b.bait << 3) | (Math.min(7, Math.max(0, b.hp)) << 5)); v.setUint8(o + 3, (f ? GEAR.boat.art[f.gear.boat] : B.k === 'ship' ? 1 : 0) | ((f ? f.side : B.side) < 0 ? 2 : 0) | (f ? 4 | (f.bt << 3) | (f.gear.line << 5) : 0)); v.setFloat32(o + 4, f ? f.bx : B.x, true); v.setFloat32(o + 8, f ? f.deep : B.deep, true);
      v.setUint16(o + 12, Math.round(clamp(b.up, 0, 600)*100), true); v.setUint16(o + 14, b.who ? b.who.id : 0, true); v.setFloat32(o + 16, blen, true); o += 20; }
    ev.length = 0; return buf; }
}

const HEAD = 116;
// Read what look() packed: { tick, seq, me: {...}, ents: [{ id, sp, fl, x, y, len, a, k }], ev: [[type, a, b, c]] }
// ent flags: 1 mouth open, 2 puffed up, 4 a player, 8 hunting you, 16 cannot be hurt now, 32 fleeing, 64 dashing
// events: [1, combo, id, points] ate · [2, why, id, thing] hurt (0 bitten, 1 stung by a jelly, 2 pricked, 3 urchin, 4 worm, 5 anemone, 6 fire coral) · [3, stage] grew into the next creature
//         [4, byPlayer, id, species] eaten (species 250 urchin, 251 worm, 252 landed by a fisherman) · [5, 0, id] you ate a player
//         [6, baitLeft, boat] bit the bait · [7, hullLeft, boat] bit a boat · [8, 0, boat] hooked · [9, why, boat] the line parted (0 you broke it, 1 you are too big for it, 2 the boat sank)
//         to a fisherman: [10, baitLeft, id, byPlayer] a bite · [11, 0 missed | 1 a fish on | 2 a player on | 3 too big | 4 a hunter took the live bait and is on, id] the strike · [12, wasPlayer, id, species] landed · [13, gearIndex, level] bought · [14, 0, coins low 16 bits, high bits] paid for the catch · [9, 0 snapped | 3 line ran out | 4 the catch was eaten | 5 a hunter too big took it, …] · [4, 1, id, 253] sunk
// boats: [{ i (a player's boat: 0x8000 + its id), st (0 waiting, 1 about to strike, 2 jerking, 3 playing a player, 4 no bait, 5 sunk, 6 a fish on), bait, hp, art, side, man, x, deep, up, who, len }]
export function unpack(buf) { const v = new DataView(buf), fl = v.getUint8(1), f = (i) => v.getFloat32(8 + i*4, true);
  const me = { alive: !!(fl & 1), hid: !!(fl & 4), dashing: !!(fl & 8), open: !!(fl & 16), x: f(0), y: f(1), a: f(2), v: f(3), len: f(4), dash: f(5), prog: f(6), stun: f(7), inv: f(8), rest: f(9), kx: f(10), ky: f(11), hp: v.getUint8(56), stage: v.getUint8(57), combo: v.getUint16(58, true), score: v.getUint32(64, true), eaten: v.getUint16(68, true), best: v.getUint8(70), line: v.getFloat32(72, true), lx: v.getFloat32(76, true), ly: v.getFloat32(80, true), strain: v.getFloat32(84, true), land: v.getFloat32(88, true), role: v.getUint8(92), fst: v.getUint8(93), bait: v.getUint8(94), auto: v.getUint8(95) & 1, run: !!(v.getUint8(95) & 2), bx: v.getFloat32(96, true), coins: v.getUint32(104, true), gear: (() => { const q = v.getUint32(108, true); return { line: q & 15, reel: (q >> 4) & 15, boat: (q >> 8) & 15, rod: (q >> 12) & 15, sonar: (q >> 16) & 15, lure: (q >> 20) & 15 }; })(), bt: v.getUint8(112), live: v.getUint8(113), meat: v.getUint8(114) };
  const n = v.getUint16(60, true), ne = v.getUint16(62, true), nb = v.getUint8(71), ents = new Array(n), ev = [], boats = [], qs = v.getFloat32(100, true); let o = HEAD;
  for (let i = 0; i < n; i++) { ents[i] = { id: v.getUint16(o, true), sp: v.getUint8(o + 2), fl: v.getUint8(o + 3), x: me.x + v.getInt16(o + 4, true)*qs, y: me.y + v.getInt16(o + 6, true)*qs, len: v.getUint16(o + 8, true)/500, a: v.getUint8(o + 10)/256*TAU, k: v.getUint8(o + 11) }; o += 12; }
  for (let i = 0; i < ne; i++) { ev.push([v.getUint8(o), v.getUint8(o + 1), v.getUint16(o + 2, true), v.getUint16(o + 4, true)]); o += 6; }
  for (let i = 0; i < nb; i++) { const f = v.getUint8(o + 2), k = v.getUint8(o + 3); boats.push({ i: v.getUint16(o, true), st: f & 7, bait: (f >> 3) & 3, hp: f >> 5, art: k & 1, side: k & 2 ? -1 : 1, man: !!(k & 4), bt: (k >> 3) & 3, bsz: k & 4 ? baitSize((k >> 3) & 3, k >> 5) : 0, x: v.getFloat32(o + 4, true), deep: v.getFloat32(o + 8, true), up: v.getUint16(o + 12, true)/100, who: v.getUint16(o + 14, true), len: v.getFloat32(o + 16, true) }); o += 20; }
  return { tick: v.getUint32(4, true), seq: v.getUint16(2, true), me, ents, ev, boats }; }

// ---------- the phone's clock for showing what the server sends: a little behind, evenly, however unevenly it arrives
export function playClock() { return { off: null, a: 1e15, b: 1e15, turn: 0, jit: 0, depth: 2, last: 0 }; }
export function clockHeard(C, tick, now) { const o = now - tick*TICK_MS; if (now - C.turn > 4000) { C.turn = now; C.b = C.a; C.a = 1e15; } if (o - Math.min(C.a, C.b) > 350) { C.a = C.b = o; C.jit = 0; }   // the stream stopped for a while (the phone slept, the page was hidden): this is a new beginning
  if (o < C.a) C.a = o; const best = Math.min(C.a, C.b); C.off = best; const late = o - best; C.jit = Math.max(late, C.jit*0.985); C.depth = clamp(1.6 + C.jit/TICK_MS*1.1, 1.8, 7); C.last = now; }
// which (fractional) tick to show now
export function clockNow(C, now) { return C.off == null ? 0 : (now - C.off)/TICK_MS - C.depth; }
