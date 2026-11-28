// The rules of the ocean. One copy of this file runs the shared ocean on the server, another runs the private ocean in the
// phone when there is no connection, and the phone also uses swim() to move its own fish at once without waiting for the server.
//
// Lengths are in metres, y is depth (0 = the surface, growing downwards), angles in radians (0 = to the right, +y = down).

export const VERSION = '0.15';
export const TICK = 1/20, TICK_MS = 50;
export const WW = 2400, DEEP = 1792;         // the ocean: this long, and never deeper than this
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
];
export const SP = {}; SPECIES.forEach((s, i) => { s.i = i; SP[s.id] = i; });
// The ladder the player climbs: each rung is a creature of the list above.
export const STAGES = ['fry', 'anchovy', 'clown', 'butterfly', 'tang', 'perch', 'mackerel', 'snapper', 'grouper', 'barracuda', 'mahi', 'tuna', 'sail', 'sword', 'xiph', 'reef', 'hammer', 'tiger', 'white', 'orca', 'dunk', 'megalodon', 'mosa', 'leviathan', 'titan'].map((id) => SP[id]);
export const STAGE_LEN = STAGES.map((sp) => SPECIES[sp].len);
export const MAX_LEN = 60;
export const stageOf = (len) => { let s = 0; while (s < STAGES.length - 1 && len >= STAGE_LEN[s + 1] - 1e-6) s++; return s; };

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI*2, wrapA = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const sstep = (a, b, x) => { const t = clamp((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };

// ---------- the seabed: a coral shelf in the west, open sea, a kelp plateau, and the abyss in the east
export const ZONES = [{ ru: 'Коралловая отмель', x0: 0, x1: 0.22 }, { ru: 'Открытое море', x0: 0.22, x1: 0.56 }, { ru: 'Лес водорослей', x0: 0.56, x1: 0.78 }, { ru: 'Бездна', x0: 0.78, x1: 1 }];
export function floorAt(x) { const z = x/WW; let d = 364 + sstep(0.2, 0.3, z)*616 - sstep(0.52, 0.6, z)*392 + sstep(0.76, 0.9, z)*1150;
  d += 14*Math.sin(x*0.013 + 0.5) + 6*Math.sin(x*0.043) + 3.2*Math.sin(x*0.11 + 1.3) + 1.6*Math.sin(x*0.29 + 2.1); d -= 196*(1 - sstep(0, 0.02, z)) + 280*sstep(0.985, 1, z); return clamp(d, 60, DEEP - 10); }
// the very same seabed for the picture (the test checks that the two agree)
export const FLOOR_GLSL = `float floorG(float x){ float z = x/${WW}.0; float d = 364.0 + smoothstep(0.2, 0.3, z)*616.0 - smoothstep(0.52, 0.6, z)*392.0 + smoothstep(0.76, 0.9, z)*1150.0;
  d += 14.0*sin(x*0.013 + 0.5) + 6.0*sin(x*0.043) + 3.2*sin(x*0.11 + 1.3) + 1.6*sin(x*0.29 + 2.1); d -= 196.0*(1.0 - smoothstep(0.0, 0.02, z)) + 280.0*smoothstep(0.985, 1.0, z); return clamp(d, 60.0, ${DEEP - 10}.0); }`;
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
export const THINGS = [], TCELL = 16, TB = [];
{ const hash = (n) => { const q = Math.sin(n*127.1 + 3.7)*43758.5453; return q - Math.floor(q); }, put = (k, x, w, sway, sink = 0.12) => { if (Math.abs(floorAt(x + w/2) - floorAt(x - w/2)) > Math.max(0.6, w*1.4)) return; THINGS.push({ k, x, y: floorAt(x) + w*sink, w, h: w*THING[k].tall, sway, ph: hash(x)*6 }); };
  for (let x = 6, i = 0; x < WW - 6; i++) { const z = zoneOf(x), r = hash(i*1.37), r2 = hash(i*2.11 + 5), r3 = hash(i*0.73 + 9);
    if (z === 0) { const k = r3 < 0.012 ? 'worm' : ['coral1', 'coral2', 'coral3', 'fan1', 'fan2', 'brain', 'tubes', 'tubes2', 'coral1', 'coral2', 'grass', 'grass2', 'rock3', 'rock1', 'coral3', 'grass', 'brain', 'grass2', 'rock3', 'coral2', 'fan1', 'coral3', 'anem', 'urchin', 'anem2'][Math.floor(r*25)];
      const w = k.startsWith('rock') ? 1.5 + r2*5 : k.startsWith('coral') ? 1.4 + r2*2.6 : k.startsWith('fan') ? 1 + r2*1.8 : k === 'urchin' ? 0.45 + r2*0.4 : k === 'worm' ? 0.5 + r2*0.3 : 0.7 + r2*1.3; put(k, x, w, k.startsWith('grass') ? 0.08 : k.startsWith('anem') ? 0.05 : k.startsWith('fan') ? 0.02 : 0, k === 'worm' ? 0.5 : 0.12); x += 0.7 + r3*1.6; }
    else if (z === 1) { const k = r < 0.6 ? ['rock1', 'rock2', 'rock3'][Math.floor(r2*3)] : r < 0.76 ? 'tubes' : r < 0.94 ? 'grass2' : r < 0.98 ? 'urchin' : 'worm'; put(k, x, k.startsWith('rock') ? 3 + r2*10 : k === 'urchin' ? 0.6 + r2*0.8 : k === 'worm' ? 0.8 + r2*0.6 : 1 + r2*2.5, k === 'grass2' ? 0.08 : 0, k === 'worm' ? 0.5 : 0.12); x += 3 + r3*8; }
    else if (z === 2) { const k = r < 0.72 ? (r2 < 0.5 ? 'kelp' : 'kelp2') : r < 0.84 ? 'rock1' : r < 0.97 ? 'grass' : 'urchin'; put(k, x, k.startsWith('kelp') ? 3 + r3*4.5 : k === 'rock1' ? 3 + r2*7 : k === 'urchin' ? 0.7 + r2 : 1.5 + r2*2, k.startsWith('kelp') ? 0.05 : k === 'grass' ? 0.08 : 0, k.startsWith('kelp') ? 0.02 : 0.12); x += 1.3 + r3*2.4; }
    else { const k = r < 0.76 ? 'rock2' : r < 0.95 ? 'tubes2' : 'worm'; put(k, x, k === 'rock2' ? 5 + r2*r2*22 : k === 'worm' ? 1.2 + r2*1.5 : 2 + r2*3, 0, k === 'worm' ? 0.5 : 0.12); x += 4 + r3*9; } }
  for (let i = 0; i < Math.ceil(WW/TCELL); i++) TB.push([]); THINGS.forEach((t, i) => { for (let c = Math.floor((t.x - t.w/2 - 1)/TCELL); c <= Math.floor((t.x + t.w/2 + 1)/TCELL); c++) if (TB[c]) TB[c].push(i); }); }

// ---------- fishermen. A boat stands at the surface with a baited hook let down on a line.
//   hold: the longest fish the tackle can land (a longer one snaps the line at once) · bite: how long you must be to bite the hull
//   The bait is three bites of very good food. Every bite is felt above: after a moment the fisherman strikes, and whoever
//   still has its mouth at the hook is caught on it. So: bite and get away, come back after the jerk. Each next bite is
//   bigger and the fisherman is quicker. On the hook you lose a heart and are reeled up; pull away (a dash pulls harder)
//   until the line snaps, or be landed.
export const BOAT = { skiff: { len: 3.8, hold: 3.2, bite: 3.2, hp: 3, crew: 1, bait: 0.5 }, ship: { len: 15, hold: 11, bite: 9.5, hp: 4, crew: 3, bait: 1.3 } };
export const BOATS = [];
{ const hash = (n) => { const q = Math.sin(n*91.7 + 1.3)*43758.5453; return q - Math.floor(q); }, put = (k, x, deep) => { const i = BOATS.length; BOATS.push({ i, k, x, deep: Math.round(clamp(deep, 5, floorAt(x) - 8)), side: i % 2 ? -1 : 1 }); };
  for (let i = 0; i < 5; i++) { const x = 95 + i*88 + hash(i)*30; put('skiff', x, i % 2 ? 10 + hash(i + 9)*45 : floorAt(x) - 16 - hash(i + 9)*24); }   // over the reef: every other line goes all the way down to the corals
  for (let i = 0; i < 3; i++) put('ship', WW*(0.33 + i*0.085), [70, 190, 36][i]);
  for (let i = 0; i < 4; i++) { const x = WW*(0.615 + i*0.042); put('skiff', x, i % 2 ? 12 + hash(i + 20)*40 : floorAt(x) - 40 - hash(i + 20)*30); }
  for (let i = 0; i < 2; i++) put('ship', WW*(0.91 + i*0.045), [110, 240][i]); }
// where the line leaves the rod, and where the hook hangs when nothing is going on
export const rodTip = (B) => [B.x + B.side*BOAT[B.k].len*0.54, -BOAT[B.k].len*0.3];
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
  if (p.line > 0) { p.line = Math.max(1.5, p.line - c*REEL*dt); const dx = p.x - p.lx, dy = p.y - p.ly, d = Math.hypot(dx, dy) || 1; p.pull = 0; if (d > p.line) { p.pull = clamp((Math.cos(p.a)*dx + Math.sin(p.a)*dy)/d*p.v/c, 0, 1.8); const k = p.line/d; p.x = p.lx + dx*k; p.y = p.ly + dy*k; } }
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
  constructor() { this.tick = 0; this.P = []; this.N = []; this.nextId = 1; this.grid = Array.from({ length: GW*GH }, () => []); this.used = []; this.boats = BOATS.map((B) => ({ hp: BOAT[B.k].hp, bait: 3, st: 0, t: 0, who: null, up: 0, biteT: 0 })); this.stamp = 0; this.wormT = {}; }
  id() { let i = this.nextId; this.nextId = i >= 65000 ? 1 : i + 1; return i; }

  // ----- players
  join(key, name) { const p = { key, name, id: this.id(), isP: true, x: 0, y: 0, a: 0, v: 0, len: STAGE_LEN[0], mass: STAGE_LEN[0]**2, stage: 0, sp: STAGES[0], hp: 3, dash: 1, rest: 0, stun: 0, inv: 0, kx: 0, ky: 0, dashing: false, combo: 0, comboT: 0, score: 0, eaten: 0, best: 0, alive: false, dead: 0, heal: 0, open: 0, hid: false, safe: 0, predT: 0, line: 0, lx: 0, ly: 0, pull: 0, strain: 0, land: 0, nibT: 0,
      inp: { ax: 0, ay: 0, dash: false }, seq: 0, ev: [], asp: 0.5, lag: 0, near: [], hX: new Float32Array(8), hY: new Float32Array(8) }; this.P.push(p); this.rise(p, 0); return p; }
  leave(p) { const i = this.P.indexOf(p); if (i >= 0) this.P.splice(i, 1); }
  // come (back) to life: `stage` rungs up the ladder, somewhere quiet on the coral shelf
  rise(p, stage) { this.unhook(p); p.stage = stage; p.sp = STAGES[stage]; p.len = STAGE_LEN[stage]; p.mass = p.len**2; p.hp = 3; p.alive = true; p.dead = 0; p.inv = 3; p.safe = stage < 4 ? 12 : 6; p.predT = 0; p.stun = 0; p.dash = 1; p.v = 0; p.kx = p.ky = 0; p.combo = 0; p.heal = 0;
    for (let k = 0; k < 20; k++) { p.x = stage < 6 ? rr(80, WW*0.2) : rr(WW*0.25, WW*0.7); const f = floorAt(p.x); p.y = stage < 6 ? f - rr(5, 28) : rr(30, Math.min(520, f - 4 - p.len)); if (!this.N.some((n) => SPECIES[n.sp].kind === 'pred' && n.len*EAT >= p.len && Math.hypot(n.x - p.x, n.y - p.y) < viewH(p.len))) break; } p.a = rnd() < 0.5 ? 0 : Math.PI; hold(p); p.hX.fill(p.x); p.hY.fill(p.y); }
  // lag: how many ticks behind the present this player sees everybody else (its line and its smoothing together)
  order(p, seq, ax, ay, dash, lag, asp) { p.seq = seq; if (lag != null) p.lag = clamp(Math.round(lag) || 0, 0, 7); if (asp) p.asp = clamp(+asp || 0.5, 0.4, 2.4); const m = Math.hypot(ax, ay); if (m > 1) { ax /= m; ay /= m; } p.inp.ax = ax || 0; p.inp.ay = ay || 0; p.inp.dash = !!dash; }

  // ----- boats, bait and hooks
  unhook(p) { if (p.line > 0) for (const b of this.boats) if (b.who === p) { b.who = null; b.st = 4; b.t = 7; } p.line = 0; p.pull = p.strain = p.land = 0; }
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
      if (b.st === 2) { b.t -= dt; b.up = 1.8*K.bait*Math.sin(Math.PI*clamp(1 - b.t/1.2, 0, 1)); if (b.t <= 0) { b.st = 0; b.up = 0; } continue; }
      // the bait hangs still (0) or has just been bitten and the strike is coming (1)
      if (b.bait > 0) for (const p of P) { if (!p.alive || p.line > 0 || p.nibT > 0) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36; if (Math.hypot(mx - hx, my - hy) > 0.2*K.bait + 0.12 + p.len*0.2) continue;
        b.bait--; p.nibT = 0.35; p.v *= 0.3; this.gain(p, Math.max(0.4, Math.min(p.len, K.hold)*0.9)*Math.sqrt([0.5, 0.3, 0.2][b.bait]), 0, 0); p.ev.push([6, b.bait, B.i, 0]); if (b.st === 0) { b.st = 1; b.t = [0.42, 0.58, 0.75][b.bait]; } if (!b.bait) break; }
      if (b.st === 1 && (b.t -= dt) <= 0) { let who = null, bd = 1e9; for (const p of P) { if (!p.alive || p.line > 0) continue; const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36, d = Math.hypot(mx - hx, my - hy); if (d < 0.2*K.bait + 0.3 + p.len*0.3 && d < bd) { bd = d; who = p; } }
        if (who && who.len > K.hold) { who.ev.push([9, 1, B.i, 0]); b.st = 4; b.t = 7; }   // too big for this tackle: the line parts at once
        else if (who) { b.st = 3; b.who = who; b.up = 0; who.lx = tip[0]; who.ly = tip[1]; who.line = Math.hypot(who.x - tip[0], who.y - tip[1]) + 0.3; who.strain = who.land = who.pull = 0; if (who.hp > 1) who.hp--; who.heal = 0; who.combo = 0; who.ev.push([8, 0, B.i, 0]); }
        else if (b.bait > 0) { b.st = 2; b.t = 1.2; } else { b.st = 4; b.t = 7; } } } }

  // ----- creatures
  spawn(sp, x, y, k = 1) { if (this.N.length >= MAXN) return null; const S = SPECIES[sp], n = { id: this.id(), sp, x, y, a: rnd() < 0.5 ? 0 : Math.PI, v: 0, len: S.len*k, mode: 0, tm: 0, gx: x, gy: y, goT: 0, tg: null, lead: null, ox: 0, oy: 0, puff: 0, open: 0, far: 0, tired: 0, lunge: 0, lungeCd: 0, hX: new Float32Array(8).fill(x), hY: new Float32Array(8).fill(y), hx: x, hy: y, see: (this.stamp++ % 6) }; this.N.push(n); return n; }
  // a place for a creature of this species near (x, y): its favourite depth, not inside the seabed
  place(S, x, len) { x = clamp(x, 6, WW - 6); const f = floorAt(x); if (S.kind === 'crab') return [x, f - len*0.25]; return [x, clamp(f*rr(S.d[0], S.d[1]), len*0.3 + 0.3, f - len*0.3 - 0.3)]; }

  // Keep the water around every player alive: enough to eat, some equals, and a few to fear. Everything is made just out of
  // sight and taken away when nobody is near, so a big ocean costs no more than the players in it.
  stock(p) { const L = p.len, vh = viewH(L), hy = vh*0.5, hx = vh*clamp(p.asp || 0.5, 0.4, 2.4)*0.5, cnt = [0, 0, 0, 0, 0]; let near = 0;
    for (const n of p.near) { if (Math.abs(n.x - p.x) > hx*1.8 || Math.abs(n.y - p.y) > hy*1.8) continue; near++; const r = n.len/L, K = SPECIES[n.sp].kind; cnt[r <= 0.3 ? 0 : r <= EAT ? 1 : r < 1/EAT ? 2 : (K === 'pred' ? 3 : 4)]++; }
    const area = clamp(hx/hy, 0.6, 1.6), want = [(p.stage < 5 ? 30 : 20)*area, 12*area, 6*area, (p.safe > 0 || this.tick < (p.predT || 0) ? 0 : p.stage < 4 ? 1 : p.stage < 12 ? 2 : 3)*area, 1.2]; if (near > 90) return;
    const zx = p.x/WW, todo = [0, 1, 2, 3, 4].filter((i) => cnt[i] < want[i]).sort((a, b) => cnt[a]/want[a] - cnt[b]/want[b]);
    for (const cls of todo) { const lo = [0.07, 0.3, EAT + 0.02, 1/EAT + 0.03, 1.4][cls]*L, hi = [0.3, EAT, 1/EAT - 0.02, 2.6, 6][cls]*L;
      const fit = SPECIES.filter((S) => { const l = S.len; if (l*1.2 < lo || l*0.85 > hi) return false; if (cls === 3 && S.kind !== 'pred') return false; if (cls === 4 && S.kind === 'pred') return false; if (S.out || (cls < 3 && S.kind === 'giant')) return false; return !(S.z && (zx < S.z[0] - 0.04 || zx > S.z[1] + 0.04)); });
      if (!fit.length) continue;
      for (let t = 0; t < 5; t++) { const a = rnd()*TAU, f = rr(1.1, 1.6); let x = p.x + Math.cos(a)*hx*f*(Math.abs(Math.cos(a)) > 0.7 ? 1 : 1.5), y = p.y + Math.sin(a)*hy*f*(Math.abs(Math.sin(a)) > 0.7 ? 1 : 1.5);
        if (y < 0.4 || y > floorAt(clamp(x, 5, WW - 5)) - 0.4) { x = p.x + (Math.cos(a) < 0 ? -1 : 1)*hx*f; y = p.y + rr(-1, 1)*hy; }   // no water there: come in from the side instead
        x = clamp(x, 5, WW - 5); const fl = floorAt(x), onFloor = y >= fl - 1.5; y = clamp(y, 0.4, fl - 0.4); if (Math.abs(x - p.x) < hx*1.08 && Math.abs(y - p.y) < hy*1.08) continue; const dz = y/fl;
        if (this.P.some((q) => q !== p && q.alive && Math.abs(q.x - x) < viewH(q.len)*0.6 && Math.abs(q.y - y) < viewH(q.len)*0.6)) continue;
        let ok = fit.filter((S) => S.kind === 'crab' ? onFloor : dz >= S.d[0] - 0.12 && dz <= S.d[1] + 0.12);
        if (!ok.length) { const off = (S) => S.kind === 'crab' ? 9 : Math.max(S.d[0] - dz, dz - S.d[1], 0); let m = 9; for (const S of fit) m = Math.min(m, off(S)); ok = fit.filter((S) => off(S) <= m + 0.08); if (!ok.length) continue; }   // nobody of this size lives at this depth: the nearest neighbours wander in, so no water is ever empty
        const S = ok[Math.floor(rnd()*ok.length)], k = clamp(rr(lo, hi)/S.len, 0.85, 1.2), len = S.len*k; if (S.kind === 'crab') y = fl - len*0.25; else y = clamp(y, len*0.3 + 0.3, fl - len*0.3 - 0.3);
        const first = this.spawn(S.i, x, y, k); if (!first) return; first.hx = x; first.hy = y; if (cls === 3) p.predT = this.tick + 20*(p.stage < 4 ? 14 : p.stage < 12 ? 9 : 6);   // the next hunter does not come at once
        if (S.kind !== 'crab' && S.id !== 'eel' && S.kind !== 'drift' && S.kind !== 'jelly') { const side = cls === 3 ? (rnd() < 0.5 ? -1 : 1)*rr(0.55, 1) : rr(-0.8, 0.8);   // the newcomer first swims across what the player sees (a hunter: along its edge), then lives its own life
          first.gx = clamp(p.x + rr(-0.8, 0.8)*hx, 5, WW - 5); first.gy = clamp(p.y + side*hy, len*0.3 + 0.3, floorAt(first.gx) - len*0.3 - 0.3); first.goT = 4 + Math.hypot(first.gx - x, first.gy - y)/(cruise(len)*S.v*0.38); first.a = Math.atan2(first.gy - y, first.gx - x); }
        const grp = S.n || (p.stage >= 9 ? S.pack : null); if (grp) { const m = Math.floor(rr(grp[0], grp[1] + 1)) - 1; for (let i = 0; i < m; i++) { const o = this.spawn(S.i, x + rr(-1, 1)*len*2.2, clamp(y + rr(-1, 1)*len*1.4, 0.5, fl - 0.5), k*rr(0.9, 1.05)); if (!o) break; o.lead = first; o.ox = rr(-1, 1)*len*(1.5 + m*0.22); o.oy = rr(-1, 1)*len*(0.8 + m*0.1); } }
        return; } } }

  // ----- one tick
  step() { const dt = TICK, N = this.N, P = this.P, grid = this.grid; this.tick++;
    for (const p of P) if (p.ev.length > 60) p.ev.splice(0, p.ev.length - 60);   // what happened waits here until look() takes it
    // players swim
    for (const p of P) { if (!p.alive) { p.dead += dt; continue; } swim(p, p.inp, dt); if (p.nibT > 0) p.nibT -= dt; if (p.inv > 0) p.inv -= dt; if (p.safe > 0) p.safe -= dt; if (p.open > 0) p.open--; if (p.comboT > 0 && (p.comboT -= dt) <= 0) p.combo = 0;
      if (p.hp < 3) { p.heal += dt; if (p.heal > 12) { p.heal = 0; p.hp++; } } this.cover(p); }
    // who is near whom: a grid of cells
    for (const g of this.used) g.length = 0; this.used.length = 0;   // only the cells that held somebody: the deep sea has thousands of them
    for (const n of N) { const g = grid[clamp(Math.floor(n.x/CELL), 0, GW - 1) + clamp(Math.floor(n.y/CELL), 0, GH - 1)*GW]; if (!g.length) this.used.push(g); g.push(n); }
    for (const p of P) { p.near.length = 0; const R = viewH(p.len)*1.25, Rx = R*clamp(p.asp || 0.5, 0.4, 2.4), x0 = clamp(Math.floor((p.x - Rx)/CELL), 0, GW - 1), x1 = clamp(Math.floor((p.x + Rx)/CELL), 0, GW - 1), y0 = clamp(Math.floor((p.y - R)/CELL), 0, GH - 1), y1 = clamp(Math.floor((p.y + R)/CELL), 0, GH - 1);
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) for (const n of grid[gx + gy*GW]) p.near.push(n); }
    // creatures think (a sixth of them each tick) and swim
    const ph = this.tick % 6;
    for (let i = N.length - 1; i >= 0; i--) { const n = N[i], S = SPECIES[n.sp]; if (n.gone) { N[i] = N[N.length - 1]; N.pop(); continue; }
      if (n.see === ph) this.think(n, S); this.move(n, S, dt); if (n.open > 0) n.open--; if (n.puff > 0) n.puff -= dt; }
    const hi = this.tick & 7; for (const n of N) { n.hX[hi] = n.x; n.hY[hi] = n.y; } for (const p of P) { p.hX[hi] = p.x; p.hY[hi] = p.y; }
    // mouths
    for (const p of P) if (p.alive) this.feed(p);
    this.boatStep(dt);
    // stock the water; forget those nobody can see
    for (const p of P) if (p.alive && (this.tick + p.id) % 2 === 0) this.stock(p);
    if (this.tick % 20 === 0) for (const n of N) { let seen = false; for (const p of P) if (Math.abs(p.x - n.x) < viewH(p.len)*1.5*clamp(p.asp || 0.5, 0.4, 2.4) + n.len && Math.abs(p.y - n.y) < viewH(p.len)*1.5 + n.len) { seen = true; break; } if (seen) n.far = 0; else if (++n.far >= 3) n.gone = true; }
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
  think(n, S) { const K = S.kind; let danger = null, dd = 1e9, prey = null, pd = 1e9; if (K === 'drift') return;
    for (const p of this.P) { if (!p.alive) continue; const d = Math.hypot(p.x - n.x, p.y - n.y);
      if (canEat(p.len, n.sp, n.len, n.puff > 0.3) || (K === 'puffer' && p.len*EAT >= n.len)) { if (d < dd) { dd = d; danger = p; } }
      else if (K === 'pred' && n.len*EAT >= p.len && p.inv <= 0 && !p.hid && p.safe <= 0 && p.len > n.len*0.12) { if (d < pd) { pd = d; prey = p; } } }
    const eyes = 5 + n.len*3.2;
    if (K === 'puffer') { if (danger && dd < 2.2 + danger.len*1.6 && n.puff <= 0 && n.tired <= 0) { n.puff = 3.2; n.tired = 7; } if (n.tired > 0) n.tired -= TICK*6; }
    if (K === 'jelly' || K === 'giant' || K === 'turtle' || K === 'sting') { n.mode = 0; }
    else if (danger && dd < eyes*(K === 'school' ? 0.75 : 0.6) + danger.len && K !== 'crab') { if (n.mode !== 1) { const d = dd || 1, cr = (n.x - danger.x)/d*Math.sin(n.a) - (n.y - danger.y)/d*Math.cos(n.a); n.esc = Math.abs(cr) > 0.05 ? Math.sign(cr) : rnd() < 0.5 ? -1 : 1; n.v = Math.max(n.v, cruise(n.len)*S.v*0.7); } n.mode = 1; n.tg = danger; n.tm = 1.2; }   // startled: it whips round towards the side it was already facing, never stopping dead, and bursts away
    else if (K === 'crab') { n.mode = danger && dd < 4 + danger.len ? 1 : 0; n.tg = danger; }
    else if (prey && pd < eyes*(S.id === 'eel' ? 0.45 : prey.stage < 4 ? 0.4 : prey.stage < 12 ? 0.6 : 0.85) && n.tired <= 0 && n.mode !== 2) { n.mode = 2; n.tg = prey; n.tm = 2.6; }
    else if (K === 'pred' && n.mode === 0 && n.tired <= 0 && rnd() < 0.2) {   // nothing of the players' around: snap at a smaller neighbour, so the sea looks alive
      const g = this.grid[clamp(Math.floor(n.x/CELL), 0, GW - 1) + clamp(Math.floor(n.y/CELL), 0, GH - 1)*GW]; for (let k = 0; k < 4 && g.length; k++) { const o = g[Math.floor(rnd()*g.length)]; if (o !== n && !o.gone && o.len <= n.len*0.6 && o.len >= n.len*0.12 && SPECIES[o.sp].kind !== 'jelly' && Math.hypot(o.x - n.x, o.y - n.y) < eyes) { n.mode = 3; n.tg = o; n.tm = 2.5; break; } } }
    if (n.tired > 0 && K !== 'puffer') n.tired -= TICK*6;
    if ((n.mode === 1 || n.mode === 2 || n.mode === 3) && ((n.tm -= TICK*6) <= 0 || !n.tg || n.tg.gone || n.tg.alive === false)) { if (n.mode === 2) n.tired = 5; if (n.mode === 3) n.tired = 1.5; n.mode = 0; n.tg = null; }
    if (n.mode === 2 && n.tg && (n.tg.inv > 0 || n.tg.hid || n.len*EAT < n.tg.len)) { n.mode = 0; n.tired = n.tg.hid ? 3.5 : 1.5; n.tg = null; }   // lost it: the prey is in a thicket
    // a new place to stroll to
    if (n.mode === 0 && (n.goT -= TICK*6) <= 0) { n.goT = rr(2, 5); if (n.lead && !n.lead.gone) return; n.lead = null; const span = 6 + n.len*7;
      if (S.id === 'eel' || K === 'crab') { n.gx = n.hx + rr(-1, 1)*(K === 'crab' ? 5 : 3); n.gy = n.hy + (K === 'crab' ? 0 : rr(-2, 0.5)); }
      else { const [gx, gy] = this.place(S, n.x + rr(-1, 1)*span, n.len); n.gx = gx; n.gy = clamp(gy, n.y - span*0.6, n.y + span*0.6); } } }

  move(n, S, dt) { const K = S.kind, c = cruise(n.len)*S.v; let tx = n.gx, ty = n.gy, sp = c*0.38, turn = turnRate(n.len)*0.7;
    if (K === 'drift') { n.x += Math.sin(this.tick*0.02 + n.id)*0.12*dt; n.y += Math.cos(this.tick*0.017 + n.id*1.7)*0.1*dt; return; }
    if (K === 'jelly') { n.y += Math.sin(this.tick*0.05 + n.id)*0.35*dt; n.x += Math.cos(this.tick*0.013 + n.id)*0.2*dt; n.a = 0; hold(n); return; }
    if (n.mode === 1 && n.tg) { const dx = n.x - n.tg.x, dy = n.y - n.tg.y, d = Math.hypot(dx, dy) || 1, f = floorAt(n.x), ax = dx/d, ay = dy/d, hx = Math.cos(n.a), hy = Math.sin(n.a), k = Math.max(0, -(ax*hx + ay*hy))*0.9*(n.esc || 1), ex = ax + hx*0.8 - ay*k, ey = ay + hy*0.8 + ax*k, em = Math.hypot(ex, ey) || 1; tx = n.x + ex/em*8; ty = n.y + ey/em*8 + (n.y < 2 ? 3 : n.y > f - 2 ? -3 : 0); if (n.x < 12) tx = n.x + 8; if (n.x > WW - 12) tx = n.x - 8; sp = c*(K === 'crab' ? 1.6 : 1.02); turn *= 1.3; if (K === 'crab') ty = floorAt(tx); }
    else if (n.mode === 2 && n.tg) { const p = n.tg, lead = 0.25, d = Math.hypot(p.x - n.x, p.y - n.y), pc = cruise(p.len); tx = p.x + Math.cos(p.a)*p.v*lead; ty = p.y + Math.sin(p.a)*p.v*lead; sp = Math.min(c*1.1, pc*0.88); turn *= 1.2;
      if (n.lunge > 0) { n.lunge -= dt; sp = pc*1.3; } else if (d < n.len*1.5 + p.len + 1 && n.lungeCd <= 0) { n.lunge = 0.45; n.lungeCd = 3.5; } if (n.lungeCd > 0) n.lungeCd -= dt;
      if (d < n.len*0.5 + p.len*0.3) { const hi = (this.tick - p.lag) & 7, mx = n.hX[hi] + Math.cos(n.a)*n.len*0.4, my = n.hY[hi] + Math.sin(n.a)*n.len*0.4; if (Math.hypot(p.x - mx, p.y - my) < n.len*0.2 + p.len*0.3 && p.inv <= 0) { this.hurt(p, n, 0); n.open = 6; n.mode = 0; n.tg = null; n.tired = 7; } }
      else if (d < n.len*1.4 + 1) n.open = 3; }
    else if (n.mode === 3 && n.tg) { const o = n.tg; tx = o.x; ty = o.y; sp = c; if (Math.hypot(o.x - n.x, o.y - n.y) < n.len*0.45) { o.gone = true; n.open = 6; n.mode = 0; n.tg = null; n.tired = 4; } }
    else if (n.lead && !n.lead.gone) { const l = n.lead; tx = l.x + n.ox - Math.cos(l.a)*n.len; ty = l.y + n.oy; const d = Math.hypot(tx - n.x, ty - n.y); sp = Math.min(c*1.1, l.v*0.9 + d*1.2); }
    else { const d = Math.hypot(tx - n.x, ty - n.y); if (d < n.len*0.6 + 0.3) sp = c*0.08; }
    const da = wrapA(Math.atan2(ty - n.y, tx - n.x) - n.a), w = turn*dt; n.a = wrapA(n.a + clamp(da, -w, w)); n.v += (sp*Math.max(n.mode === 1 ? 0.7 : 0.3, Math.cos(da*0.5)) - n.v)*Math.min(1, dt*(n.mode === 1 ? 9 : 3.5));
    n.x += Math.cos(n.a)*n.v*dt; n.y += Math.sin(n.a)*n.v*dt; if (K === 'crab') { n.x = clamp(n.x, 4, WW - 4); if (Math.abs(slopeAt(n.x)) > 1.2) { n.x -= Math.cos(n.a)*n.v*dt; n.gx = n.hx; } n.y = floorAt(n.x) - n.len*0.25; } else { hold(n); if (S.out && n.y > 1.4) n.y = 1.4; } }

  // a player's mouth: swallow what fits, get hurt by what does not
  feed(p) { const mx = p.x + Math.cos(p.a)*p.len*0.36, my = p.y + Math.sin(p.a)*p.len*0.36, L = p.len, hi = (this.tick - p.lag) & 7;
    for (const n of p.near) { if (n.gone) continue; const nx = n.hX[hi], ny = n.hY[hi], dx = nx - mx, dy = ny - my, reach = L*0.33 + n.len*0.36; if (dx > reach + L || dx < -reach - L) continue; const K = SPECIES[n.sp].kind, d = Math.hypot(dx, dy), puffed = n.puff > 0 && n.puff < 2.9;
      if (canEat(L, n.sp, n.len, puffed)) { if (d < reach) { n.gone = true; this.gain(p, n.sp === SP.fisher ? Math.max(n.len, L*0.5) : n.len, n.id, n.sp); } else if (d < reach*2.2) p.open = 3; continue; }
      if (p.inv > 0) continue; const body = Math.hypot(nx - p.x, ny - p.y);
      if ((K === 'jelly' || K === 'sting') && body < L*0.3 + n.len*0.42) { p.stun = 1.5; p.inv = 2.2; p.combo = 0; p.ev.push([2, 1, n.id, 0]); }
      else if (K === 'puffer' && puffed && body < L*0.3 + n.len*0.75) this.hurt(p, n, 2); }
    // players bite players: the clearly bigger one wins a heart off the smaller
    for (const q of this.P) { if (q === p || !q.alive || q.inv > 0 || q.hid || L*EAT < q.len) continue; if (Math.hypot(q.hX[hi] - mx, q.hY[hi] - my) < L*0.24 + q.len*0.3) { p.open = 6; const dead = this.hurt(q, p, 0); this.gain(p, q.len*(dead ? 1.3 : 0.6), q.id, q.sp); if (dead) p.ev.push([5, 0, q.id, 0]); } } }
  gain(p, len, id, sp) { p.combo = Math.min(99, p.combo + 1); p.comboT = 2.2; const mult = 1 + Math.min(p.combo - 1, 10)*0.08, eff = GROW*Math.pow(0.955, p.stage), m = len*len; p.mass += m*eff*mult; p.eaten++; const pts = Math.max(1, Math.round(m*12*mult)); p.score += pts; p.open = 5;
    p.len = Math.min(MAX_LEN, Math.sqrt(p.mass)); p.ev.push([1, Math.min(255, p.combo), id, Math.min(65535, pts)]);
    const s = stageOf(p.len); if (s > p.stage) { p.stage = s; p.sp = STAGES[s]; p.hp = Math.min(3, p.hp + 1); p.inv = Math.max(p.inv, 2); p.score += 100*s; p.ev.push([3, s, 0, 0]); } if (p.stage > p.best) p.best = p.stage; }
  // why: 0 bitten, 2 pricked by a porcupine fish, 3 by a sea urchin, 4 bitten by a bobbit worm. Returns true if that was the last heart.
  hurt(p, by, why, c = 0) { if (p.inv > 0 || !p.alive) return false; p.hp--; p.inv = 2.4; p.heal = 0; p.combo = 0; const dx = p.x - by.x, dy = p.y - by.y, d = Math.hypot(dx, dy) || 1, k = cruise(p.len)*1.5; p.kx = dx/d*k; p.ky = dy/d*k; p.ev.push([2, why, by.id, c]);
    if (p.hp <= 0) { p.alive = false; p.dead = 0; p.ev.push([4, by.isP ? 1 : 0, by.id, by.sp]); return true; } return false; }

  roster() { return this.P.map((p) => [p.id, p.name, p.stage, p.score, Math.round(p.x), Math.round(p.y), p.alive ? 1 : 0]); }
  // ----- what one player is told: its own state exactly, and whoever is in sight, packed tightly.
  // 92 bytes about itself, then 12 bytes per creature, 6 bytes per thing that just happened to it, 6 bytes per boat in sight.
  look(p) { const vh = viewH(p.len), hy = vh*0.72, hx = vh*clamp(p.asp || 0.5, 0.4, 2.4)*0.72, out = [], minLen = p.len*0.03;
    if (p.alive || p.dead < 4) { for (const n of p.near) if (!n.gone && n.len >= minLen && Math.abs(n.x - p.x) < hx + n.len && Math.abs(n.y - p.y) < hy + n.len) out.push(n);
      for (const q of this.P) if (q !== p && q.alive && Math.abs(q.x - p.x) < hx*1.2 + q.len && Math.abs(q.y - p.y) < hy*1.2 + q.len) out.push(q); }
    if (out.length > 170) { out.sort((a, b) => b.len - a.len); out.length = 170; }
    const bs = []; for (const B of BOATS) { const b = this.boats[B.i]; if (b.who === p || (Math.abs(B.x - p.x) < hx*1.3 + BOAT[B.k].len && p.y - hy*1.3 < B.deep + 4)) bs.push(B); }
    const ev = p.ev, buf = new ArrayBuffer(HEAD + out.length*12 + ev.length*6 + bs.length*6), v = new DataView(buf);
    v.setUint8(0, 1); v.setUint8(1, (p.alive ? 1 : 0) | (p.hid ? 4 : 0) | (p.dashing ? 8 : 0) | (p.open > 0 ? 16 : 0)); v.setUint16(2, p.seq & 65535, true); v.setUint32(4, this.tick, true);
    const next = p.stage < STAGES.length - 1 ? STAGE_LEN[p.stage + 1] : MAX_LEN, base = STAGE_LEN[p.stage], prog = clamp((p.mass - base*base)/(next*next - base*base), 0, 1), fs = [p.x, p.y, p.a, p.v, p.len, p.dash, prog, Math.max(0, p.stun), Math.max(0, p.inv), Math.max(0, p.rest), p.kx, p.ky];
    for (let i = 0; i < 12; i++) v.setFloat32(8 + i*4, fs[i], true); v.setUint8(71, bs.length); v.setFloat32(72, p.line, true); v.setFloat32(76, p.lx, true); v.setFloat32(80, p.ly, true); v.setFloat32(84, p.strain, true); v.setFloat32(88, p.land, true);
    v.setUint8(56, p.hp); v.setUint8(57, p.stage); v.setUint16(58, p.combo, true); v.setUint16(60, out.length, true); v.setUint16(62, ev.length, true); v.setUint32(64, p.score >>> 0, true); v.setUint16(68, Math.min(65535, p.eaten), true); v.setUint8(70, p.best);
    let o = HEAD;
    for (const n of out) { const fl = (n.open > 0 ? 1 : 0) | (n.puff > 0 && n.puff < 2.9 ? 2 : 0) | (n.isP ? 4 : 0) | (n.mode === 2 && n.tg === p ? 8 : 0) | (n.inv > 0 ? 16 : 0) | (n.mode === 1 ? 32 : 0) | (n.isP && n.dashing ? 64 : 0) | (n.isP && n.hid ? 128 : 0);
      v.setUint16(o, n.id, true); v.setUint8(o + 2, n.sp); v.setUint8(o + 3, fl); v.setUint16(o + 4, clamp(Math.round(n.x/WW*65535), 0, 65535), true); v.setUint16(o + 6, clamp(Math.round(n.y/DEEP*65535), 0, 65535), true); v.setUint16(o + 8, Math.min(65535, Math.round(n.len*500)), true);
      v.setUint8(o + 10, Math.round(((n.a % TAU) + TAU) % TAU/TAU*256) & 255); v.setUint8(o + 11, n.isP ? n.hp : Math.min(255, Math.round(n.v*8))); o += 12; }
    for (const e of ev) { v.setUint8(o, e[0]); v.setUint8(o + 1, e[1]); v.setUint16(o + 2, e[2], true); v.setUint16(o + 4, e[3], true); o += 6; }
    for (const B of bs) { const b = this.boats[B.i]; v.setUint8(o, B.i); v.setUint8(o + 1, b.st | (b.bait << 3) | (Math.max(0, b.hp) << 5)); v.setUint16(o + 2, Math.round(clamp(b.up, 0, 600)*100), true); v.setUint16(o + 4, b.who ? b.who.id : 0, true); o += 6; }
    ev.length = 0; return buf; }
}

const HEAD = 92;
// Read what look() packed: { tick, seq, me: {...}, ents: [{ id, sp, fl, x, y, len, a, k }], ev: [[type, a, b, c]] }
// ent flags: 1 mouth open, 2 puffed up, 4 a player, 8 hunting you, 16 cannot be hurt now, 32 fleeing, 64 dashing
// events: [1, combo, id, points] ate · [2, why, id, thing] hurt (0 bitten, 1 stung by a jelly, 2 pricked, 3 urchin, 4 worm, 5 anemone, 6 fire coral) · [3, stage] grew into the next creature
//         [4, byPlayer, id, species] eaten (species 250 urchin, 251 worm, 252 landed by a fisherman) · [5, 0, id] you ate a player
//         [6, baitLeft, boat] bit the bait · [7, hullLeft, boat] bit a boat · [8, 0, boat] hooked · [9, why, boat] the line parted (0 you broke it, 1 you are too big for it, 2 the boat sank)
// boats: [{ i, st (0 waiting, 1 about to strike, 2 jerking, 3 playing a fish, 4 no bait, 5 sunk), bait, hp, up, who }]
export function unpack(buf) { const v = new DataView(buf), fl = v.getUint8(1), f = (i) => v.getFloat32(8 + i*4, true);
  const me = { alive: !!(fl & 1), hid: !!(fl & 4), dashing: !!(fl & 8), open: !!(fl & 16), x: f(0), y: f(1), a: f(2), v: f(3), len: f(4), dash: f(5), prog: f(6), stun: f(7), inv: f(8), rest: f(9), kx: f(10), ky: f(11), hp: v.getUint8(56), stage: v.getUint8(57), combo: v.getUint16(58, true), score: v.getUint32(64, true), eaten: v.getUint16(68, true), best: v.getUint8(70), line: v.getFloat32(72, true), lx: v.getFloat32(76, true), ly: v.getFloat32(80, true), strain: v.getFloat32(84, true), land: v.getFloat32(88, true) };
  const n = v.getUint16(60, true), ne = v.getUint16(62, true), nb = v.getUint8(71), ents = new Array(n), ev = [], boats = []; let o = HEAD;
  for (let i = 0; i < n; i++) { ents[i] = { id: v.getUint16(o, true), sp: v.getUint8(o + 2), fl: v.getUint8(o + 3), x: v.getUint16(o + 4, true)/65535*WW, y: v.getUint16(o + 6, true)/65535*DEEP, len: v.getUint16(o + 8, true)/500, a: v.getUint8(o + 10)/256*TAU, k: v.getUint8(o + 11) }; o += 12; }
  for (let i = 0; i < ne; i++) { ev.push([v.getUint8(o), v.getUint8(o + 1), v.getUint16(o + 2, true), v.getUint16(o + 4, true)]); o += 6; }
  for (let i = 0; i < nb; i++) { const f = v.getUint8(o + 1); boats.push({ i: v.getUint8(o), st: f & 7, bait: (f >> 3) & 3, hp: f >> 5, up: v.getUint16(o + 2, true)/100, who: v.getUint16(o + 4, true) }); o += 6; }
  return { tick: v.getUint32(4, true), seq: v.getUint16(2, true), me, ents, ev, boats }; }

// ---------- the phone's clock for showing what the server sends: a little behind, evenly, however unevenly it arrives
export function playClock() { return { off: null, a: 1e15, b: 1e15, turn: 0, jit: 0, depth: 2, last: 0 }; }
export function clockHeard(C, tick, now) { const o = now - tick*TICK_MS; if (now - C.turn > 4000) { C.turn = now; C.b = C.a; C.a = 1e15; } if (o - Math.min(C.a, C.b) > 350) { C.a = C.b = o; C.jit = 0; }   // the stream stopped for a while (the phone slept, the page was hidden): this is a new beginning
  if (o < C.a) C.a = o; const best = Math.min(C.a, C.b); C.off = best; const late = o - best; C.jit = Math.max(late, C.jit*0.985); C.depth = clamp(1.6 + C.jit/TICK_MS*1.1, 1.8, 7); C.last = now; }
// which (fractional) tick to show now
export function clockNow(C, now) { return C.off == null ? 0 : (now - C.off)/TICK_MS - C.depth; }
