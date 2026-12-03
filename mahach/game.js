// «Махач» — the page: draws the fight, reads the controller, plays against a bot here in the page or against a person
// through the server. The rules are all in sim.js; this file never decides who hit whom.
import * as F from './sim.js?v=0.49';
import * as THREE from '../glubina/lib/three.module.js';
import { sculpt, figure, bend, R } from './body.js?v=0.49';
import * as MD from './models.js?v=0.49';

const $ = (id) => document.getElementById(id);
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const Q = new URLSearchParams(location.search), TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a)*t;
const haptic = (kind) => { try { TG && TG.HapticFeedback && TG.HapticFeedback.impactOccurred(kind); } catch (e) {} };
if (TOUCH) document.body.classList.add('touch');
if (TG) { try { TG.ready(); TG.expand(); TG.disableVerticalSwipes && TG.disableVerticalSwipes(); TG.setHeaderColor && TG.setHeaderColor('#0b0d14'); TG.setBackgroundColor && TG.setBackgroundColor('#0b0d14');
  const top = () => { const a = TG.safeAreaInset || {}, c = TG.contentSafeAreaInset || {}, st = document.documentElement.style; st.setProperty('--top', (c.top || 0) + (a.top || 0) + 'px'); st.setProperty('--ts', (a.top || 0) + 'px'); st.setProperty('--sl', (c.left || 0) + (a.left || 0) + 'px'); st.setProperty('--sr', (c.right || 0) + (a.right || 0) + 'px'); }; top(); TG.onEvent && TG.onEvent('contentSafeAreaChanged', top); TG.onEvent && TG.onEvent('safeAreaChanged', top); } catch (e) {} }
if (/workers\.dev$|localhost|127\.0\.0\.1/.test(location.hostname)) $('toHub').style.display = 'block';
$('ver').textContent = 'v' + F.VERSION;
const NAME = (TG && TG.initDataUnsafe && TG.initDataUnsafe.user && TG.initDataUnsafe.user.first_name) || 'Ты';

// ---- how the fighters look --------------------------------------------------
// Each is sculpted in the page (body.js) from a build — how broad, how muscular, what they wear — and painted by a rule
// that says what colour a point of the surface is: skin here, cloth there. No pictures or model files are loaded.
const col = (hex) => new THREE.Color(hex), grain = (x, y, z) => { const v = Math.sin(x*311.7 + y*174.3 + z*269.5)*43758.5453; return v - Math.floor(v); };
// An edge between two colours is a soft step about one cell of the mesh wide: then it comes out as a clean line, not a saw.
const EDGE = 0.011, over = (v, th, w) => clamp((v - th)/((w || EDGE)*2) + 0.5, 0, 1), band = (v, lo, hi) => Math.min(over(v, lo), 1 - over(v, hi));
// how far along an arm a point is, from the shoulder (the elbow is at 0.3, the wrist at 0.6); the bodies are sculpted with arms 30° out
const along = (y, z, sw) => (0.57 - y)*0.866 + (Math.abs(z) - sw)*0.5;
// a painter: starts from a base colour and lays others over it, each with how strongly and how rough (matte) that stuff is
function brush(o, base, rough) { o.copy(base); o.rough = rough; return (c, w, r) => { if (w > 0) { o.lerp(c, w); o.rough += (r - o.rough)*w; } }; }
const finish = (o, x, y, z, amt) => { o.multiplyScalar(1 - amt/2 + amt*grain(x, y, z)); return o; };
function looks() {
  const L = [];
  { const skin = col('#a26d50'), red = col('#9e2318'), gold = col('#d6a11c'), wrap = col('#e6dfcc'), hair = col('#24170f'), lip = col('#85483a'), sw = 0.215;
    L.push({ size: 1.06, bulk: 1.2, sw, hw: 0.1, abs: true, coat: 1, sleeve: 1, pants: 1, glove: 1.08, boot: 1, top: 'beard', eye: 0x2a1a10,
      paint: (r, x, y, z, bone, o) => { const put = brush(o, skin, 0.5), torso = r === R.pelvis || r === R.belly || r === R.chest, arm = r === R.arm || r === R.fore || r === R.hand;
        if (r === R.beard || r === R.brow) put(hair, 1, 0.8); if (r === R.lips) put(lip, 1, 0.4); if (r === R.head) put(red, band(y, 0.872, 0.902), 0.85);
        if (torso || r === R.thigh) put(red, band(y, -0.2, 0.09), 0.8); if (torso) put(gold, band(y, 0.085, 0.135), 0.4);
        if (arm) put(wrap, over(along(y, z, sw), 0.47), 0.9); if (r === R.shin) put(wrap, 1 - over(y, -0.78), 0.9); if (r === R.foot) put(wrap, 1 - over(x, 0.1), 0.9);
        return finish(o, x, y, z, 0.08); } }); }
  { const skin = col('#d39f7c'), top = col('#e8620e'), dark = col('#1d1e29'), glove = col('#f1b414'), shoe = col('#ecebe6'), hair = col('#43200f'), lip = col('#a8434d'), sw = 0.172;
    L.push({ size: 0.95, bulk: 0.8, sw, hw: 0.098, female: true, abs: false, coat: 1, sleeve: 1, pants: 1, glove: 1.25, boot: 1.15, top: 'tail', eye: 0x1f3a2a,
      paint: (r, x, y, z, bone, o) => { const put = brush(o, skin, 0.5), low = r === R.pelvis || r === R.belly, arm = r === R.arm || r === R.fore || r === R.hand;
        if (r === R.hair || r === R.brow) put(hair, 1, 0.55); if (r === R.lips) put(lip, 1, 0.35); if (r === R.chest) put(top, band(y, 0.355, 0.56), 0.75);
        if (low || r === R.thigh || r === R.shin) put(dark, 1 - over(y, 0.075), 0.7); if (low) put(top, band(y, 0.075, 0.115), 0.75);
        if (arm) put(glove, over(along(y, z, sw), 0.5), 0.5); if (r === R.foot) { put(shoe, 1, 0.6); put(dark, 1 - over(y, -0.976, 0.006), 0.8); }
        return finish(o, x, y, z, 0.07); } }); }
  { const skin = col('#c99878'), coat = col('#28639f'), seam = col('#1b4572'), fur = col('#e8edf1'), pants = col('#353944'), boots = col('#55361f'), hat = col('#64401f'), bandC = col('#8b5b33'), belt = col('#16181d'), lip = col('#9a5a4a'), sw = 0.2;
    L.push({ size: 1.02, bulk: 1.05, sw, hw: 0.1, abs: false, coat: 1.1, sleeve: 1.15, pants: 1.12, glove: 1.3, boot: 1.25, top: 'hat', eye: 0x24384a,
      paint: (r, x, y, z, bone, o) => { const put = brush(o, skin, 0.5), torso = r === R.pelvis || r === R.belly || r === R.chest, arm = r === R.arm || r === R.fore || r === R.hand;
        if (r === R.lips) put(lip, 1, 0.4); if (r === R.hat) { put(hat, 1, 0.9); put(bandC, Math.max(1 - over(y, 0.872), over(Math.abs(z), 0.076)), 0.95); }
        if (torso || arm) { put(coat, 1, 0.85); if (x > 0 && torso) put(seam, 1 - over(Math.abs(z), 0.011, 0.006), 0.85); } if (torso) put(belt, band(y, 0.07, 0.12), 0.5);
        if (r === R.thigh || r === R.shin) { put(pants, 1, 0.9); put(coat, over(y, -0.04), 0.85); put(boots, 1 - over(y, -0.64), 0.6); } if (r === R.foot) put(boots, 1, 0.6);
        if (r === R.pelvis || r === R.thigh) put(fur, band(y, -0.14, -0.04), 1); if (arm) put(fur, over(along(y, z, sw), 0.52), 1); if (r === R.fur || r === R.brow) put(fur, 1, 1);
        return finish(o, x, y, z, o.rough > 0.95 ? 0.22 : 0.09); } }); }
  { const suit = col('#23263f'), sash = col('#7447d8'), wrap = col('#565a76'), sole = col('#12131f'), hood = col('#191b30'), mask = col('#32364d'), sw = 0.19;
    L.push({ size: 1, bulk: 0.92, sw, hw: 0.095, abs: false, coat: 1, sleeve: 1, pants: 1, glove: 1.05, boot: 1.05, top: 'hood', glow: 0xb48cff,
      paint: (r, x, y, z, bone, o) => { const put = brush(o, suit, 0.8), torso = r === R.pelvis || r === R.belly || r === R.chest, arm = r === R.arm || r === R.fore || r === R.hand;
        if (r === R.hood) put(hood, 1, 0.9); else if (r === R.head || r === R.face || r === R.lips || r === R.brow || r === R.neck) put(mask, 1, 0.7);
        if (torso) put(sash, band(y, 0.07, 0.145), 0.6); if (arm) put(wrap, over(along(y, z, sw), 0.36), 0.9); if (r === R.shin) put(wrap, 1 - over(y, -0.6), 0.9); if (r === R.foot) put(sole, 1, 0.8);
        return finish(o, x, y, z, 0.12); } }); }
  return L;
}
const LOOK = looks(), BODY = [];
const body = (c) => BODY[c] || (BODY[c] = sculpt(LOOK[c]));
// A pose: lean of the body, turn of the head, then shoulder and elbow of the front and of the back arm, then hip and
// knee of the front and of the back leg — all in degrees, for a fighter looking right. "Front" is the side nearer the other.
const POSE = {
  stand: [6, 0, 50, 100, 25, 115, 18, 22, -16, 14], walk1: [8, 0, 52, 100, 22, 112, 32, 22, -30, 32], walk2: [8, 0, 46, 102, 28, 116, -10, 30, 22, 14],
  crouch: [16, 0, 55, 105, 30, 118, 80, 125, 35, 120], jump: [4, 0, 40, 70, 30, 80, 60, 100, 20, 100],
  jab: [14, 0, 92, 2, 30, 120, 26, 20, -22, 10], kick: [-18, 0, 20, 60, -30, 50, 95, 5, -6, 12], upper: [-6, -8, 165, 25, 10, 80, 10, 5, -12, 5],
  sweep: [30, 0, 40, 60, -40, 30, 78, 4, 50, 140], airk: [-10, 0, 20, 50, -40, 40, 62, 0, -30, 110], throw: [18, 0, 80, 30, 70, 40, 24, 20, -20, 10],
  cast: [12, 0, 88, 4, 80, 14, 28, 24, -24, 8], blockS: [4, 6, 78, 116, 62, 128, 16, 20, -14, 14], blockC: [12, 6, 78, 116, 62, 128, 80, 125, 35, 120],
  hit: [-20, -15, -20, 30, -45, 40, 10, 10, -25, 25], fall: [-75, -10, -60, 20, -100, 20, 70, 40, 40, 60], lie: [-90, 0, -30, 10, -60, 10, 88, 6, 84, 14],
  up: [30, 0, 60, 30, 20, 60, 75, 120, 30, 115], win: [-2, -6, 172, 8, 20, 30, 8, 4, -10, 4], dizzy: [8, 22, 6, 12, -6, 12, 8, 10, -8, 12],
};
const ATKPOSE = [null, 'jab', 'kick', 'upper', 'sweep', 'airk', 'throw', 'cast', 'kick', 'jab'];
// which pose a fighter is going for right now
function poseOf(f, time) {
  const s = f.st;
  if (s === F.ATK) { const m = F.MOVES[f.mv]; return f.t <= m.su + m.ac + 1 || f.mv === F.AIRK ? POSE[ATKPOSE[f.mv]] || POSE.stand : f.cr ? POSE.crouch : POSE.stand; }
  if (s === F.JUMP) return POSE.jump;
  if (s === F.DODGE) return f.dk === 2 ? POSE.crouch : POSE.hit;
  if (s === F.HIT) return POSE.hit;
  if (s === F.BLK) return f.cr ? POSE.blockC : POSE.blockS;
  if (s === F.FALL) return POSE.fall;
  if (s === F.LIE || s === F.KO) return POSE.lie;
  if (s === F.UP) return POSE.up;
  if (s === F.WIN) return POSE.win;
  if (s === F.DIZZY) return POSE.dizzy;
  if (s === F.ICE) return POSE.stand;
  if (f.blk) return f.cr ? POSE.blockC : POSE.blockS;
  if (f.cr) return POSE.crouch;
  if (Math.abs(f.vx) > 0.2) return Math.sin(time*11) > 0 ? POSE.walk1 : POSE.walk2;
  return POSE.stand;
}
const RAD = Math.PI/180, T = { thigh: 0.46, shin: 0.46, body: 0.62, neck: 0.1, head: 0.17, arm: 0.3, fore: 0.3 };
// From a pose to points: everything is worked out from the hip, then the whole figure is set down so that its lowest point touches the floor.
function bones(p, sway) {
  const lean = (p[0] + sway)*RAD, dir = (a) => [Math.sin(a), -Math.cos(a)], hip = [0, 0], sh = [Math.sin(lean)*T.body, Math.cos(lean)*T.body];
  const ha = lean + p[1]*RAD, head = [sh[0] + Math.sin(ha)*(T.neck + T.head), sh[1] + Math.cos(ha)*(T.neck + T.head)];
  const limb = (from, a, bend, l1, l2, back) => { const d1 = dir(a*RAD), mid = [from[0] + d1[0]*l1, from[1] + d1[1]*l1], d2 = dir((back ? a - bend : a + bend)*RAD); return [mid, [mid[0] + d2[0]*l2, mid[1] + d2[1]*l2]]; };
  const aF = limb(sh, p[2], p[3], T.arm, T.fore, false), aB = limb(sh, p[4], p[5], T.arm, T.fore, false), lF = limb(hip, p[6], p[7], T.thigh, T.shin, true), lB = limb(hip, p[8], p[9], T.thigh, T.shin, true);
  const low = Math.min(lF[1][1] - 0.07, lB[1][1] - 0.07, hip[1] - 0.16, sh[1] - 0.16, head[1] - T.head, aF[1][1] - 0.06, aB[1][1] - 0.06);
  return { hip, sh, head, aF, aB, lF, lB, low };
}
// ---- the stage: a real scene with light, shadow and depth ---------------------------
// Two canvases: under, the scene (arena and fighters); over it, a flat one for sparks, health bars and words.
const cv = $('c'), g = cv.getContext('2d'), glc = $('gl'); let W = 0, H = 0, DPR = 1, VH = 0;
const REN = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
REN.outputColorSpace = THREE.SRGBColorSpace; REN.toneMapping = THREE.ACESFilmicToneMapping; REN.toneMappingExposure = 1.2; REN.shadowMap.enabled = true; REN.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.5, 300), CAM = { x: 0, w: 6 }, PART = [], SHAKE = { t: 0, a: 0 };
const hemi = new THREE.HemisphereLight(0xbcd0ff, 0x2a1d18, 1), key = new THREE.DirectionalLight(0xffe2c0, 2.8), rim = new THREE.DirectionalLight(0x7fa8ff, 2.2), glow = new THREE.PointLight(0xff8a2a, 0, 7, 1.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 3; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; { const c = key.shadow.camera; c.left = -6.5; c.right = 6.5; c.top = 5; c.bottom = -1.5; c.near = 1; c.far = 30; }
scene.add(hemi, key, key.target, rim, rim.target, glow);
// How sharp the picture is drawn. A phone that cannot keep up gets a softer picture rather than a jerky one (see loop).
const QUAL = [1.75, 1.35, 1.05, 0.85]; let qual = 0, slowT = 0, seenT = 0;
// (A phone held upright gets the page turned a quarter round, so the game is always on its side; then the width of the
// game is the height of the screen.)
let ROT = false;
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); ROT = TOUCH && innerHeight > innerWidth; const de = document.documentElement; de.classList.toggle('rot', ROT); W = ROT ? innerHeight : innerWidth; H = ROT ? innerWidth : innerHeight;
  de.classList.toggle('wide', W > H); de.classList.toggle('land', W > H && H <= 560); document.body.style.width = ROT ? W + 'px' : ''; document.body.style.height = ROT ? H + 'px' : ''; cv.width = Math.round(W*DPR); cv.height = Math.round(H*DPR); VH = H > W ? Math.round(H*0.6) : H;
  glc.style.height = VH + 'px'; REN.setPixelRatio(Math.min(DPR, QUAL[qual])); REN.setSize(W, VH, false); cam.aspect = W/VH; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
// ---- the hall -------------------------------------------------------------------
// An eight-sided cage on a raised platform in a dark hall: canvas underfoot, a wire fence on padded posts along the far
// sides (the near sides are left open, as a camera on the apron would see it), stands of spectators rising into the
// dark, lamps on a truss overhead. Nothing here is drawn after a real promotion: the mark on the canvas is the game's own.
const OCT = 8.4, octAt = (k) => { const a = (22.5 + k*45)*Math.PI/180; return [OCT*Math.cos(a), -OCT*Math.sin(a)]; };
const matTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#d9dade'; x.fillRect(0, 0, 1024, 1024);
  for (let n = 0; n < 16000; n++) { const v = 150 + Math.random()*80; x.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 4) + ',.16)'; x.fillRect(Math.random()*1024, Math.random()*1024, 1 + Math.random()*3, 1 + Math.random()*2); }
  for (let n = 0; n < 60; n++) { x.fillStyle = 'rgba(60,50,50,' + (0.02 + Math.random()*0.05) + ')'; x.beginPath(); x.ellipse(Math.random()*1024, Math.random()*1024, 10 + Math.random()*40, 6 + Math.random()*20, Math.random()*3, 0, 7); x.fill(); }
  const ring = (r, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let k = 0; k <= 8; k++) { const a = (22.5 + k*45)*Math.PI/180, px = 512 + r*Math.cos(a), py = 512 + r*Math.sin(a); if (k) x.lineTo(px, py); else x.moveTo(px, py); } x.stroke(); };
  // the two corners, red and blue, as panels by the side walls; a dark band along the fence; a line a step inside it
  for (const [sx, col] of [[-1, '#b3261e'], [1, '#1f5fc4']]) { x.fillStyle = col; x.beginPath(); for (const k of [sx < 0 ? 3 : 7, sx < 0 ? 4 : 8]) { const a = (22.5 + k*45)*Math.PI/180; x.lineTo(512 + 480*Math.cos(a), 512 + 480*Math.sin(a)); } for (const k of [sx < 0 ? 4 : 8, sx < 0 ? 3 : 7]) { const a = (22.5 + k*45)*Math.PI/180; x.lineTo(512 + 400*Math.cos(a) , 512 + 400*Math.sin(a)); } x.closePath(); x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1; }
  ring(500, 34, '#101115'); ring(452, 4, 'rgba(20,22,28,.6)'); x.strokeStyle = 'rgba(20,22,28,.55)'; x.lineWidth = 6; x.beginPath(); x.arc(512, 512, 150, 0, 7); x.stroke();
  x.fillStyle = 'rgba(20,22,28,.66)'; x.font = '900 86px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAYDON', 512, 518);
  // partners' marks around the centre, each facing its own side of the cage: the other games of the same bot, nobody else's names
  const marks = ['ТУРБО ДРИФТ', 'ГЛУБИНА', 'ЗАЛП', 'НЕОН ЗМЕЙКИ', 'ТУРБО ДРИФТ', 'ГЛУБИНА', 'ЗАЛП', 'НЕОН ЗМЕЙКИ']; x.font = '800 34px system-ui, sans-serif';
  marks.forEach((w, k) => { const a = k*45*Math.PI/180; x.save(); x.translate(512 + 330*Math.cos(a), 512 + 330*Math.sin(a)); x.rotate(a + Math.PI/2); x.fillStyle = k % 2 ? 'rgba(20,22,28,.5)' : 'rgba(150,30,24,.55)'; x.fillText(w, 0, 0); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
const floorMat = new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.62, metalness: 0 }), floor = new THREE.Mesh(new THREE.CircleGeometry(OCT, 8, 22.5*Math.PI/180), floorMat); floor.rotation.x = -Math.PI/2; floor.receiveShadow = true; scene.add(floor);
const padMat = new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.7 }), accMat = new THREE.MeshStandardMaterial({ color: 0x2a6fd6, roughness: 0.6 }), hallMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 1 });
{ const skirt = new THREE.Mesh(new THREE.CylinderGeometry(OCT + 0.95, OCT + 1.1, 0.9, 8, 1, true, -22.5*Math.PI/180 + Math.PI/2), padMat); skirt.position.y = -0.45; scene.add(skirt);
  const apron = new THREE.Mesh(new THREE.RingGeometry(OCT - 0.02, OCT + 0.95, 8, 1, 22.5*Math.PI/180), padMat); apron.rotation.x = -Math.PI/2; apron.position.y = 0.004; scene.add(apron);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), hallMat); ground.rotation.x = -Math.PI/2; ground.position.set(0, -0.9, -20); scene.add(ground); }
// The fence: black wire in diamonds, one sheet for all the far sides; thick padded posts with caps at the corners;
// a flat padded band along the top with the game's marks on it and a low one along the canvas; a gate in each far slanted side.
const wireTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); for (const [col, w] of [['rgba(8,9,11,.95)', 4.4], ['rgba(120,124,134,.9)', 1.5]]) { x.strokeStyle = col; x.lineWidth = w; for (const d of [-64, 0, 64]) { x.beginPath(); x.moveTo(d, 0); x.lineTo(d + 64, 64); x.stroke(); x.beginPath(); x.moveTo(d + 64, 0); x.lineTo(d, 64); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
const bandTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#0d0e12'; x.fillRect(0, 0, 1024, 64); x.font = '900 34px system-ui, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  ['MAYDON', 'ТУРБО ДРИФТ', 'MAYDON', 'ГЛУБИНА'].forEach((w, k) => { x.fillStyle = k % 2 ? '#c9ccd4' : '#ffffff'; x.fillText(w, 128 + k*256, 34); }); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; })();
const bandMat = new THREE.MeshStandardMaterial({ map: bandTex, roughness: 0.55 }), wireMat = new THREE.MeshBasicMaterial({ map: wireTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xb8bcc6 });
{ const pos = [], uv = [], idx = [], FH = 1.85; let n = 0;
  const post = (px, pz, mat, r) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, FH + 0.16, 14), mat); p.position.set(px, (FH + 0.16)/2, pz); p.castShadow = true; scene.add(p); const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, 7, 0, 1.6), mat); cap.position.set(px, FH + 0.16, pz); scene.add(cap); };
  for (let k = 0; k < 8; k++) { const a = octAt(k), b = octAt(k + 1), mx = (a[0] + b[0])/2, mz = (a[1] + b[1])/2; if (mz > 2) continue; const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]), ux = (b[0] - a[0])/len, uz = (b[1] - a[1])/len;
    pos.push(a[0], 0, a[1], b[0], 0, b[1], b[0], FH, b[1], a[0], FH, a[1]); uv.push(0, 0, len*9, 0, len*9, FH*9, 0, FH*9); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
    const top = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.24, 0.22), bandMat); top.position.set(mx, FH + 0.02, mz); top.rotation.y = ry; scene.add(top);
    const low = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.3, 0.1), padMat); low.position.set(mx, 0.15, mz); low.rotation.y = ry; scene.add(low);
    // a gate in the slanted far sides: two inner posts and a bar over them
    if (Math.abs(mx) > 2 && mz < -2) { for (const q of [-0.62, 0.62]) post(mx + ux*q, mz + uz*q, padMat, 0.085); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.16), accMat); bar.position.set(mx, 1.3, mz); bar.rotation.y = ry; scene.add(bar); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const fence = new THREE.Mesh(g, wireMat); fence.renderOrder = -1; scene.add(fence);
  for (let k = 0; k < 8; k++) { const a = octAt(k); if (a[1] > 0.5) continue; post(a[0], a[1], k % 2 ? padMat : accMat, 0.21); } }
// around the cage: the judges' tables with their screens, people seated at them, two cameramen on the apron, steps up to the gates
{ const dark = new THREE.MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.9 }), scr = new THREE.MeshBasicMaterial({ color: 0x9fd0ff }), cloth = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.95 });
  const person = (px, py, pz, h) => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, h, 4, 8), dark); b.position.set(px, py + h/2 + 0.2, pz); scene.add(b); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), dark); hd.position.set(px, py + h + 0.52, pz); scene.add(hd); };
  for (const tx of [-5.2, 0, 5.2]) { const tz = -OCT - 1.9 + Math.abs(tx)*0.33, table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 0.8), cloth); table.position.set(tx, -0.52, tz); scene.add(table);
    for (const q of [-1.1, 0, 1.1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.04), scr); m.position.set(tx + q, 0.02, tz + 0.1); m.rotation.x = -0.25; scene.add(m); person(tx + q, -0.9, tz - 0.6, 0.62); } }
  for (const sx of [-1, 1]) { const cx = sx*5.6, cz = -OCT + 1.05; person(cx, 0, cz - 2.1, 0.95); const cam3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.5), dark); cam3.position.set(cx - sx*0.1, 1.5, cz - 1.82); cam3.rotation.y = sx*0.5; scene.add(cam3);
    for (let st = 0; st < 3; st++) { const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.5), padMat); step.position.set(sx*(OCT*0.66 + 1.0 + st*0.34), -0.15 - st*0.3, -OCT*0.66 - 1.0 - st*0.34); step.rotation.y = sx*Math.PI/4; scene.add(step); } } }
// a ribbon of light along the foot of the stands, its words running
const ledTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#05060a'; x.fillRect(0, 0, 1024, 64); x.font = '900 40px system-ui, sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  ['MAYDON', '★', 'KATTA JANG', '★'].forEach((w, k) => { x.fillStyle = k % 2 ? '#ffcf3f' : '#ffffff'; x.fillText(w, 150 + k*250, 34); }); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
{ const mk = (w, px, pz, ry) => { const t = ledTex; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.1), new THREE.MeshBasicMaterial({ map: t, fog: false, color: 0xbfc4d0 })); m.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v*w/14; }); m.position.set(px, 0.35, pz); m.rotation.y = ry; scene.add(m); }; mk(60, 0, -15.2, 0); mk(40, -29.5, -6, 1.05); mk(40, 29.5, -6, -1.05); }
// the stands: rows of heads and shoulders, painted once and laid on three slopes around the far side
const crowdTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#06070a'; x.fillRect(0, 0, 512, 256);
  for (let r = 0; r < 16; r++) for (let q = 0; q < 46; q++) { const px = q*11.2 + (r % 2)*5.6 + Math.random()*3, py = r*16 + 5, sk = 70 + Math.random()*80, h = Math.random()*360; x.fillStyle = 'hsl(' + h + ',' + (10 + Math.random()*30) + '%,' + (10 + Math.random()*16) + '%)'; x.fillRect(px - 4.5, py + 3, 9, 12); x.fillStyle = 'rgb(' + sk + ',' + (sk*0.8) + ',' + (sk*0.68) + ')'; x.beginPath(); x.arc(px, py, 3.1, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const crowdMat = new THREE.MeshBasicMaterial({ map: crowdTex, color: 0x9098a8 });
{ const tier = (w, x, z, ry) => { const t = crowdTex.clone(); t.needsUpdate = true; t.repeat.set(w/11, 2.2); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 20), new THREE.MeshBasicMaterial({ map: t, color: 0x9098a8 })); m.material.color = crowdMat.color; m.position.set(x, 6.2, z); m.rotation.order = 'YXZ'; m.rotation.y = ry; m.rotation.x = -0.72; scene.add(m); };
  tier(64, 0, -22, 0); tier(44, -34, -8, 1.05); tier(44, 34, -8, -1.05); }
// lamps overhead and the light falling from them through the haze; cameras flashing in the stands
const coneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.032, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
{ const truss = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.14, 6, 8), padMat); truss.rotation.x = Math.PI/2; truss.rotation.z = Math.PI/8; truss.position.y = 10.5; scene.add(truss);
  for (let k = 0; k < 8; k++) { const a = (k*45 + 22.5)*Math.PI/180, lx = 6.2*Math.cos(a), lz = 6.2*Math.sin(a), lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.5), lampMat); lamp.position.set(lx, 10.3, lz); scene.add(lamp);
    if (lz < 1) { const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 10.4, 18, 1, true), coneMat); cone.position.set(lx*0.72, 5.2, lz*0.72); cone.rotation.z = lx*0.018; cone.renderOrder = 2; scene.add(cone); } } }
const FLASH = { n: 16, life: new Float32Array(16), geo: new THREE.BufferGeometry(), hype: 0 }; FLASH.geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16*3).fill(-999), 3));
{ const p = new THREE.Points(FLASH.geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.75, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.frustumCulled = false; scene.add(p); }
// the hall answers what happens in the cage: a blow that lands lifts it for a moment (cameras, and the noise of the crowd)
function hall(dt) { ledTex.offset.x = (ledTex.offset.x + dt*0.035) % 1; FLASH.hype = Math.max(0, FLASH.hype - dt*0.55); const a = FLASH.geo.attributes.position;
  for (let i = 0; i < FLASH.n; i++) { if (FLASH.life[i] > 0) { FLASH.life[i] -= dt; if (FLASH.life[i] <= 0) a.setY(i, -999); } else if (Math.random() < dt*(0.25 + FLASH.hype*2.2)) { const side = Math.random(), up = Math.random()*9; FLASH.life[i] = 0.07; if (side < 0.6) a.setXYZ(i, (Math.random() - 0.5)*56, 1.5 + up*0.75, -16.5 - up*0.66); else { const sg = side < 0.8 ? -1 : 1, al = (Math.random() - 0.5)*36; a.setXYZ(i, sg*(27 + up*0.55) - sg*al*0.5*0, 1.5 + up*0.75, -8 + al*0.5); } } }
  a.needsUpdate = true; if (CROWD && AC) { const live = MODE === 'solo' || MODE === 'net', h = Math.min(1.4, FLASH.hype); CROWD.g.gain.setTargetAtTime(live ? 0.07 + 0.3*h : 0.02, AC.currentTime, 0.18); CROWD.f.frequency.setTargetAtTime(520 + 520*h, AC.currentTime, 0.25); } }
// three evenings in the same hall: the colour of the corner pads and of the light
const ARENAS = [{ acc: 0x2a6fd6, key: 0xfff4e6, rim: 0x7fa8ff, air: 0xaab8d8, mat: 0x9aa0ac, hall: 0x6a7184, sky: ['#020308', '#070a14', '#0c1020'] }, { acc: 0xd6a22a, key: 0xfff0d8, rim: 0xffc070, air: 0xd8c8a8, mat: 0xa39c8e, hall: 0x766c5c, sky: ['#040302', '#0e0a06', '#16100a'] }, { acc: 0xc8322a, key: 0xffece6, rim: 0xff7a6a, air: 0xd8b0aa, mat: 0xa39896, hall: 0x766064, sky: ['#060203', '#12070a', '#1a0a0e'] }];
let ARENA = null;
function setArena(a) { if (ARENA === a) return; ARENA = a; const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, a.sky[0]); gr.addColorStop(0.6, a.sky[1]); gr.addColorStop(1, a.sky[2]); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (scene.background) scene.background.dispose(); scene.background = t; scene.fog = new THREE.Fog(new THREE.Color(a.sky[1]), 26, 85);
  accMat.color.set(a.acc); key.color.set(a.key); rim.color.set(a.rim); hemi.color.set(a.air); floorMat.color.set(a.mat); crowdMat.color.set(a.hall); coneMat.color.set(a.key); }
setArena(ARENAS[0]);
// What the hall gives back as light: a dark room with a ring of bright lamps overhead and a pale floor below. Skin, canvas
// and pads take their shine from it, so wet skin glistens under the lamps and nothing looks like plastic in a void.
{ const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#0a0c12'); gr.addColorStop(0.45, '#12151d'); gr.addColorStop(0.62, '#3a3d44'); gr.addColorStop(1, '#8b8d92'); x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 8; k++) { const px = (k + 0.5)*32, g2 = x.createRadialGradient(px, 16, 1, px, 16, 15); g2.addColorStop(0, 'rgba(255,250,240,1)'); g2.addColorStop(0.4, 'rgba(255,240,220,.6)'); g2.addColorStop(1, 'rgba(255,240,220,0)'); x.fillStyle = g2; x.fillRect(px - 16, 0, 32, 34); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(REN); scene.environment = pm.fromEquirectangular(t).texture; scene.environmentIntensity = 0.55; t.dispose(); pm.dispose(); }
// A soft dark patch under each foot: it ties a fighter to the canvas where the cast shadow is too thin or switched off.
const SOLE = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c), mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), out = []; for (let n = 0; n < 4; n++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), mat); m.rotation.x = -Math.PI/2; m.position.y = 0.006; m.renderOrder = 1; m.visible = false; scene.add(m); out.push(m); } return out; })(), soleV = new THREE.Vector3();
// dust hanging in the light of the lamps
const DUST = (() => { const n = 90, p = new Float32Array(n*3); for (let i = 0; i < n; i++) { p[i*3] = (Math.random() - 0.5)*14; p[i*3 + 1] = 0.4 + Math.random()*5; p[i*3 + 2] = (Math.random() - 0.5)*9 - 1; } const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const pts = new THREE.Points(g3, new THREE.PointsMaterial({ color: 0xfff2dc, size: 0.035, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; scene.add(pts); return pts; })();
// the two fighters on the stage; each is rebuilt only when another character takes the place
const FIG = [null, null], iceMat = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5, roughness: 0.15, metalness: 0.1, flatShading: true }), iceG = new THREE.IcosahedronGeometry(1, 1);
// (real models once they have loaded; until then, and if they never do, the bodies sculpted here)
function stand(i, c) { let f = FIG[i]; const real = MD.M.ready; if (f && f.c === c && !!f.real === real) return f; if (f) { scene.remove(f.root); if (f.real) MD.dispose(f); else f.mat.dispose(); }
  f = real ? MD.spawn(c) : figure(body(c), LOOK[c]); f.c = c; f.ice = new THREE.Mesh(iceG, iceMat); f.ice.scale.set(0.62, 1.12, 0.62); f.ice.position.y = real ? 1 : 0.05; f.ice.visible = false; f.root.add(f.ice); scene.add(f.root); FIG[i] = f; return f; }
const V3 = new THREE.Vector3(), toScreen = (x, y, z) => { V3.set(x, y, z || 0).project(cam); return [(V3.x*0.5 + 0.5)*W, (-V3.y*0.5 + 0.5)*VH]; };
function spark(x, y, col, n, speed) { for (let i = 0; i < n; i++) { const a = Math.random()*7, v = speed*(0.3 + Math.random()); PART.push({ x, y, vx: Math.cos(a)*v, vy: Math.sin(a)*v - speed*0.3, life: 0.25 + Math.random()*0.3, t: 0, col, r: 2 + Math.random()*3 }); } if (PART.length > 400) PART.splice(0, PART.length - 400); }
// a small portrait of a fighter for the menu: the same body, drawn once into a picture
const shot = (() => { const sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(24, 160/172, 0.5, 30), rt = new THREE.WebGLRenderTarget(320, 344, { samples: 4 }), px = new Uint8Array(320*344*4), k = new THREE.DirectionalLight(0xffe8d0, 3.2), r = new THREE.DirectionalLight(0x8fb0ff, 2.6);
  k.position.set(2.5, 3.5, 4); r.position.set(-3, 2.5, -4); sc.add(new THREE.HemisphereLight(0xcfd8ff, 0x30241e, 1.3), k, r); cm.position.set(1.35, 1.2, 3.95); cm.lookAt(0.03, 0.98, 0);
  return (c, canvas) => { const real = MD.M.ready, f = real ? MD.spawn(c) : figure(body(c), LOOK[c]), sz = LOOK[c].size; if (real) { MD.still(f); f.root.position.set(0, 0, 0); } else { bend(f, POSE.stand, { turn: -24 }); f.root.scale.setScalar(sz); f.root.position.set(0, 0.99*sz*0.985, 0); } sc.add(f.root);
    REN.setRenderTarget(rt); REN.setClearColor(0x000000, 0); REN.clear(); REN.render(sc, cm); REN.readRenderTargetPixels(rt, 0, 0, 320, 344, px); REN.setRenderTarget(null); sc.remove(f.root); if (real) MD.dispose(f); else f.mat.dispose();
    const x = canvas.getContext('2d'), im = x.createImageData(320, 344), d = im.data, lut = shot.lut || (shot.lut = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255*Math.pow(Math.min(1, v/255*1.25), 1/2.2))));
    for (let y = 0; y < 344; y++) for (let q = 0; q < 320; q++) { const s = ((343 - y)*320 + q)*4, t = (y*320 + q)*4; d[t] = lut[px[s]]; d[t + 1] = lut[px[s + 1]]; d[t + 2] = lut[px[s + 2]]; d[t + 3] = px[s + 3]; }
    x.putImageData(im, 0, 0); }; })();

// ---- sound: a few bursts made on the spot ----------------------------------------
// ---- sound ----------------------------------------------------------------------
// Nothing here is a recording and nothing is a tone that slides ("pew"): a blow in life is a dull knock of the body, a
// slap of skin or glove on top, and air moved. So every sound is put together from short bursts of noise through a
// filter (the slap, the swish, the breath out) and a low thump that dies at once; the only thing that rings is the bell.
let AC = null, OUT = null, NOISE = null, CROWD = null;
function wire(a) { const c = a.createDynamicsCompressor(), g = a.createGain(); c.threshold.value = -14; c.knee.value = 10; c.ratio.value = 6; c.attack.value = 0.002; c.release.value = 0.12; g.gain.value = store.get('mh_mute') === '1' ? 0 : 0.9; g.connect(c); c.connect(a.destination); OUT = g;
  NOISE = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1; }
// the hall: the same noise, looped, through three bands a crowd of voices fills, swelling and sinking a little by itself
function murmur(a) { const n = a.createBufferSource(), am = a.createGain(), g = a.createGain(), f = a.createBiquadFilter(); n.buffer = NOISE; n.loop = true; f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.3; am.gain.value = 0.7; g.gain.value = 0.0001;
  for (const [hz, q, v] of [[430, 0.9, 1], [1050, 1.1, 0.55], [2300, 1.3, 0.2]]) { const b = a.createBiquadFilter(), bg = a.createGain(); b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = q; bg.gain.value = v; n.connect(b); b.connect(bg); bg.connect(am); }
  for (const [hz, d] of [[0.13, 0.18], [0.37, 0.12], [0.83, 0.08]]) { const o = a.createOscillator(), og = a.createGain(); o.frequency.value = hz; og.gain.value = d; o.connect(og); og.connect(am.gain); o.start(); }
  const sh = a.createBiquadFilter(); sh.type = 'highshelf'; sh.frequency.value = 900; sh.gain.value = 0; am.connect(f); f.connect(g); f.frequency.value = 900; g.connect(OUT); n.start(); CROWD = { g, f }; }
const audio = () => { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); wire(AC); murmur(AC); } catch (e) {} } if (AC && AC.state === 'suspended' && AC.destination.maxChannelCount && !AC.startRendering) AC.resume(); return AC; };
// noise through a filter that slides from f0 to f1: kind of filter, how narrow, how long, how loud, when, how slowly it swells
function hiss(kind, f0, f1, q, dur, vol, at, rise) { const a = audio(); if (!a) return; const t = a.currentTime + (at || 0), n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  n.buffer = NOISE; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (rise || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); n.connect(f); f.connect(g); g.connect(OUT); n.start(t, Math.random()*(1 - Math.min(0.95, dur)), dur + 0.02); }
// the thump under a blow: a low, round push that drops and is gone
function boom(f0, f1, dur, vol, at) { const a = audio(); if (!a) return; const t = a.currentTime + (at || 0), o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur*0.7);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + dur + 0.02); }
// the bell of the ring
function bell(vol, at) { const a = audio(); if (!a) return; const t = a.currentTime + (at || 0); hiss('bandpass', 3200, 2400, 1, 0.02, vol*0.5, at);
  [[1, 1, 1.3], [2.0, 0.45, 0.9], [2.76, 0.55, 0.7], [4.07, 0.25, 0.45], [5.4, 0.15, 0.3]].forEach(([k, v, d]) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = 830*k; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol*v*0.4, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(OUT); o.start(t); o.stop(t + d + 0.02); }); }
const SND = {
  // a blow that landed: where (to the head — a sharp smack, to the body — a deep knock, to the legs — a slap), heavy or not, at the right moment or not
  // (A phone's speaker gives almost nothing below three hundred hertz, so the knock is carried by the middle: a short dull
  // knock and a wide slap of noise there, with the deep thump under them for headphones and bigger speakers.)
  hit(y, heavy, bonus) { const v = heavy ? 1.25 : 1;
    if (y > 1.25) { boom(190, 60, 0.13, 0.45*v); boom(430, 190, 0.055, 0.5*v); hiss('bandpass', 750, 380, 0.9, 0.09, 3*v); hiss('bandpass', 2600, 1200, 0.8, 0.04, 1.6*v); }
    else if (y > 0.6) { boom(140, 45, 0.18, 0.4*v); boom(320, 130, 0.075, 0.7*v); hiss('bandpass', 700, 300, 0.7, 0.12, 4*v); hiss('bandpass', 1800, 800, 0.8, 0.03, 1.2*v); }
    else { boom(160, 70, 0.1, 0.3*v); hiss('bandpass', 1500, 600, 1, 0.06, 2.4*v); hiss('bandpass', 500, 300, 1, 0.05, 1.5*v); }
    if (heavy) { boom(90, 35, 0.32, 0.4); hiss('bandpass', 600, 220, 0.6, 0.25, 3); }
    if (bonus) hiss('bandpass', 3800, 2200, 0.7, 0.05, 1.6); },
  block() { hiss('lowpass', 950, 320, 0.7, 0.07, 1.9); boom(270, 140, 0.05, 0.3); },
  // a limb through the air, and the sharp breath out that goes with it
  swing(big) { if (big) hiss('bandpass', 350, 1100, 1.4, 0.26, 0.5, 0, 0.14); else hiss('bandpass', 500, 1500, 1.4, 0.16, 0.36, 0, 0.09); hiss('highpass', 3000, 3000, 0.5, 0.07, 0.07, big ? 0.1 : 0.04); },
  fall() { boom(100, 38, 0.28, 0.4); boom(250, 95, 0.1, 0.55); hiss('bandpass', 600, 200, 0.6, 0.2, 3.6); hiss('lowpass', 500, 150, 0.7, 0.1, 0.9, 0.13); },
  ice() { hiss('bandpass', 5200, 3500, 4, 0.35, 0.3); for (let i = 0; i < 4; i++) hiss('highpass', 6000, 6000, 1, 0.012, 0.3, i*0.04 + Math.random()*0.02); },
  cast() { hiss('bandpass', 300, 1900, 1.2, 0.3, 0.3, 0, 0.15); boom(120, 60, 0.15, 0.3); },
  blink() { hiss('bandpass', 2400, 300, 1.5, 0.22, 0.3, 0, 0.02); },
  slip() { hiss('bandpass', 1500, 3200, 1.5, 0.11, 0.4, 0, 0.05); },
  rumble() { boom(70, 40, 0.8, 0.5); hiss('lowpass', 500, 120, 0.7, 0.8, 1.2, 0, 0.1); },
  sup() { boom(80, 35, 0.7, 0.55); hiss('lowpass', 600, 150, 0.7, 0.5, 1.2); hiss('bandpass', 200, 2600, 1.2, 0.5, 0.9, 0, 0.4); },
  bell(n) { for (let i = 0; i < n; i++) bell(0.8, i*0.24); },
};

// ---- big words across the screen ----------------------------------------------
let bigT = 0; function big(html, ms) { const el = $('big'); el.innerHTML = html; el.classList.add('on'); clearTimeout(bigT); bigT = setTimeout(() => el.classList.remove('on'), ms || 1100); }

// ---- the controller ---------------------------------------------------------------
let HELD = 0, TAPPED = 0, SWIPE = 0, SWIPE_T = 0;
const press = (b) => { HELD |= b; TAPPED |= b; audio(); }, release = (b) => { HELD &= ~b; };
const sample = () => { if (SWIPE && performance.now() > SWIPE_T) SWIPE = 0; const k = HELD | TAPPED | SWIPE; TAPPED = 0; return k; };
{ const pad = $('pad'), knob = $('knob'); let id = null;
  const read = (e) => { const r = pad.getBoundingClientRect(), sx = e.clientX - (r.left + r.width/2), sy = e.clientY - (r.top + r.height/2), dx = ROT ? sy : sx, dy = ROT ? -sx : sy, d = Math.hypot(dx, dy), lim = r.width*0.34, kx = d > lim ? dx/d*lim : dx, ky = d > lim ? dy/d*lim : dy;
    knob.style.transform = 'translate(' + kx + 'px,' + ky + 'px)'; HELD &= ~(F.L | F.R | F.U | F.D); const dead = r.width*0.11; let b = 0; if (dx < -dead) b |= F.L; if (dx > dead) b |= F.R; if (dy < -dead*1.5) b |= F.U; if (dy > dead*1.5) b |= F.D; press(b); };
  const end = (e) => { if (e.pointerId !== id) return; id = null; HELD &= ~(F.L | F.R | F.U | F.D); knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) {} read(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) read(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
  // Six buttons: a hand and a leg of each side, the guard, the slip. A swipe up or down on a button of a blow is the same as
  // the pad held up or down for a moment: it turns the blow that has just begun into the one over the top or the one from below.
  for (const [el, bit] of [['bP', F.P], ['bP2', F.P2], ['bK', F.K], ['bK2', F.K2], ['bB', F.B], ['bX', F.X]]) { const b = $(el), blow = bit & (F.P | F.P2 | F.K | F.K2); let x0 = 0, y0 = 0, done = true; const up = (e) => { release(bit); b.classList.remove('dn'); done = true; };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} press(bit); b.classList.add('dn'); haptic('light'); x0 = e.clientX; y0 = e.clientY; done = !blow; }); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('pointermove', (e) => { if (done) return; const sx = e.clientX - x0, sy = e.clientY - y0, dy = ROT ? -sx : sy; if (Math.abs(dy) > 12) { done = true; SWIPE = dy < 0 ? F.U : F.D; SWIPE_T = performance.now() + 200; } }); }
  // (A and D walk, W and S choose the blow; U and I — the hands, J and K — the legs, L — the guard, the space bar — the slip.
  // For those who walk with the arrows: Z and X — the hands, C and V — the legs, the left Shift — the guard.)
  const KEY = { KeyA: F.L, ArrowLeft: F.L, KeyD: F.R, ArrowRight: F.R, KeyW: F.U, ArrowUp: F.U, KeyS: F.D, ArrowDown: F.D, KeyU: F.P, KeyI: F.P2, KeyJ: F.K, KeyK: F.K2, KeyL: F.B, Space: F.X, KeyZ: F.P, KeyX: F.P2, KeyC: F.K, KeyV: F.K2, ShiftLeft: F.B };
  // on a computer the keys are written on the buttons, and a pressed key lights its button up
  const BTN = { [F.P]: 'bP', [F.P2]: 'bP2', [F.K]: 'bK', [F.K2]: 'bK2', [F.B]: 'bB', [F.X]: 'bX' }, lit = (b, on) => { if (BTN[b]) $(BTN[b]).classList.toggle('dn', on); };
  if (!TOUCH) { for (const [id, k] of [['bP', 'U'], ['bP2', 'I'], ['bK', 'J'], ['bK2', 'K'], ['bB', 'L'], ['bX', '␣']]) $(id).insertAdjacentHTML('beforeend', '<small>' + k + '</small>'); const map = { u: 'W', d: 'S', l: 'A', r: 'D' }; for (const i of $('pad').querySelectorAll('i')) i.textContent = map[i.className]; }
  addEventListener('keydown', (e) => { const b = KEY[e.code]; if (b) { if (!e.repeat) { press(b); lit(b, true); } e.preventDefault(); } }); addEventListener('keyup', (e) => { const b = KEY[e.code]; if (b) { release(b); lit(b, false); } });
  addEventListener('blur', () => { HELD = 0; }); }

// ---- what is on the screen: two moments of a fight and how far we are between them -----
// MODE: 'menu' | 'solo' | 'net'.  VIEW.a is the tick before, VIEW.b the tick now; me — which of the two fighters is mine.
let MODE = 'menu', MY = +(store.get('mh_char') || 0) % F.CHARS.length;
const VIEW = { a: null, b: null, k: 0, me: 0, names: ['', ''] }, SEEN = new Set();
let lastPh = -1, lastRound = 0, combo = { t: 0, text: '', who: 0 }, flashT = 0;
// what happened in a tick is shown and heard once, even if that tick is worked out again later
const SWUNG = [{ mv: 0, t: 0, at: -99 }, { mv: 0, t: 0, at: -99 }];
function events(S) {
  // the swish of a blow on its way, a little before it arrives (once for each blow, whatever the rules replay)
  for (let i = 0; i < 2; i++) { const f = S.f[i]; if (f.st !== F.ATK) continue; const m = F.MOVES[f.mv]; if (!m.dmg) continue;
    const due = m.multi ? m.multi.some((n) => f.t === m.su + n - 4) : f.t === Math.max(1, m.su - 4); if (!due) continue;
    const w = SWUNG[i], key = S.tick*64 + 60 + i; if (SEEN.has(key) || (w.mv === f.mv && w.t === f.t && Math.abs(S.tick - w.at) < 20)) continue; SEEN.add(key); w.mv = f.mv; w.t = f.t; w.at = S.tick;
    if (MODE !== 'menu') SND.swing(F.MOVES[f.mv].kind === 'k' || f.mv === F.HOOK || f.mv === F.TAKE); }
  for (const e of S.ev) { const key = S.tick*64 + e[0]*4 + e[3]; if (SEEN.has(key)) continue; SEEN.add(key); if (SEEN.size > 600) SEEN.clear();
    const at = toScreen(e[1], e[2]), x = at[0], y = at[1], mine = e[3] === VIEW.me; if ((e[0] === 1 || e[0] === 3) && FIG[1 - e[3]]) FIG[1 - e[3]].flash = e[0] === 3 ? 1 : 0.6;
    // (a blow to the head knocks the sweat off it)
    if ((e[0] === 1 || e[0] === 3) && e[2] > 1.25) spark(x, y, 'rgba(225,240,255,.9)', e[0] === 3 ? 16 : 8, 380);
    if (e[0] === 1 || e[0] === 3) { spark(x, y, e[0] === 3 ? '#ffcf3f' : '#ffffff', e[0] === 3 ? 26 : 12, e[0] === 3 ? 520 : 340); SND.hit(e[2], e[0] === 3, e[5]); FLASH.hype += e[0] === 3 || e[5] ? 0.7 : 0.3; SHAKE.t = e[0] === 3 ? 0.28 : 0.12; SHAKE.a = e[0] === 3 ? 10 : 4; haptic(mine ? 'light' : 'heavy'); if (e[5]) { combo = { t: 1.5, text: e[5] === 3 ? 'ИДЕАЛЬНАЯ КОНТРАТАКА!' : e[5] === 2 ? 'КОНТРАТАКА!' : 'КОНТРУДАР!', who: e[3] }; spark(x, y, '#ff7a1a', 16, 420); } else if (e[4] >= 2) combo = { t: 1.4, text: e[4] + ' подряд!', who: e[3] }; }
    else if (e[0] === 2) { spark(x, y, '#7fd0ff', 8, 260); SND.block(); }
    else if (e[0] === 4) { spark(x, y, '#bfeaff', 22, 300); SND.ice(); }
    else if (e[0] === 5) { FLASH.hype += 0.6; SND.fall(); SHAKE.t = 0.15; SHAKE.a = 5; }
    else if (e[0] === 6) SND.cast();
    else if (e[0] === 7) { spark(x, y, '#9b6bff', 18, 260); SND.blink(); }
    else if (e[0] === 8) { spark(x, y, '#ffcf3f', 70, 620); spark(x, y, '#ffffff', 40, 480); SND.hit(1.4, true, 1); SND.rumble(); SND.bell(3); SHAKE.t = 0.5; SHAKE.a = 16; haptic('heavy'); big(mine ? 'ДОБИЛ!' : 'ДОБИТ…', 1600); }
    else if (e[0] === 9) { FLASH.hype += 1.6; if (S.ph !== F.PH_KO || S.f.some((f) => f.gone)) continue; big(e[3] < 0 ? 'НИЧЬЯ' : mine ? 'РАУНД ТВОЙ' : 'РАУНД ПРОИГРАН', 1500); }
    else if (e[0] === 10) { big('БОЙ!', 700); SND.bell(1); }
    else if (e[0] === 11) { big(mine ? 'ДОБЕЙ!' : 'ДЕРЖИСЬ…', 1500); SND.rumble(); }
    else if (e[0] === 15) { FLASH.hype += 1.2; big(mine ? 'ПОПЛЫЛ!' : 'ТЫ ПОПЛЫЛ…', 1100); SND.rumble(); SHAKE.t = 0.3; SHAKE.a = 9; haptic('heavy'); }
    else if (e[0] === 16) { FLASH.hype += 1.4; big(e[4] === 2 ? 'НОГА ОТБИТА!' : 'НОКДАУН!', 1100); SND.hit(1.05, true, 1); haptic('heavy'); }
    // a perfect slip: the moment is held (against a bot time itself slows for a breath), the hall gasps
    else if (e[0] === 12) { if (e[6]) combo = { t: e[5] ? 1.5 : 1, text: e[5] ? 'ИДЕАЛЬНЫЙ УКЛОН!' : 'УКЛОН!', who: e[3] }; SND.slip(); if (e[5]) { SLOWT = 0.5; flashT = 0.22; FLASH.hype += 0.8; boom(70, 40, 0.5, 0.5); hiss('bandpass', 2600, 400, 1.2, 0.45, 0.5, 0, 0.02); } if (mine && e[6]) haptic(e[5] ? 'heavy' : 'light'); }
    else if (e[0] === 17) { if (mine && MODE !== 'menu' && e[4]) combo = { t: 0.8, text: 'ПОЗДНО', who: e[3] }; }
    else if (e[0] === 14) { combo = { t: 1.3, text: 'БЛОК ПРОБИТ!', who: e[3] }; spark(x, y, '#7fd0ff', 22, 420); SND.block(); hiss('bandpass', 3000, 1500, 0.8, 0.06, 1.6); }
    else if (e[0] === 13) { big('СУПЕР!', 900); flashT = 0.45; SND.sup(); haptic('heavy'); } }
}
let supShown = false, wkShown = false, padCue = 0;
const DRAWN = [{ p: POSE.stand.slice(), hp: 1, turn: 0 }, { p: POSE.stand.slice(), hp: 1, turn: 0 }];
function draw(dt, time) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  const S = VIEW.b, A = VIEW.a || S; if (!S) { REN.render(scene, cam); return; }
  const k = VIEW.k, xs = [0, 1].map((i) => { const a = A.f[i].x, b = S.f[i].x; return Math.abs(b - a) > 1 ? b : lerp(a, b, k); }), ys = [0, 1].map((i) => lerp(A.f[i].y, S.f[i].y, k));
  // the camera stands between the two and steps back as they part
  const mid = (xs[0] + xs[1])/2, want = clamp(Math.abs(xs[1] - xs[0]) + 2.8, 4, 9); CAM.w += (want - CAM.w)*Math.min(1, dt*5); CAM.x += (clamp(mid, -F.HALF - 0.9 + CAM.w/2, F.HALF + 0.9 - CAM.w/2) - CAM.x)*Math.min(1, dt*8);
  const half = Math.tan(14*Math.PI/180), dist = Math.max(CAM.w/2/(half*cam.aspect), 1.75/half), up = Math.max(1.02, dist*half*0.56); let jx = 0, jy = 0; if (SHAKE.t > 0) { SHAKE.t -= dt; jx = (Math.random() - 0.5)*SHAKE.a*0.012; jy = (Math.random() - 0.5)*SHAKE.a*0.012; }
  // The camera stands low and a little behind the player's own fighter, at an angle, as a broadcast camera on the apron would —
  // not straight from the side as in the old fighting games. It swings round smoothly when the two change sides.
  const side = xs[VIEW.me] <= mid ? -1 : 1; CAM.s = (CAM.s == null ? side : CAM.s) + (side - (CAM.s == null ? side : CAM.s))*Math.min(1, dt*3); const ang = 0.4*CAM.s, dd = dist*0.92;
  cam.position.set(CAM.x + Math.sin(ang)*dd + jx, up + 0.12 + jy, Math.cos(ang)*dd); cam.lookAt(CAM.x + CAM.s*0.3 + jx, up - 0.08 + jy, 0); cam.updateMatrixWorld();
  key.position.set(CAM.x + 3.5, 8, 7); key.target.position.set(CAM.x, 0.8, 0); rim.position.set(CAM.x - 5, 5, -8); rim.target.position.set(CAM.x, 1, 0);
  // the two fighters: each eases into the pose its state calls for, and is set down so that its lowest point touches the floor
  for (let i = 0; i < 2; i++) { if (!MD.M.ready && !MD.M.failed) { if (FIG[i]) FIG[i].root.visible = false; continue; }   // still loading: an empty arena for a moment
    const f = S.f[i], d = DRAWN[i], look = LOOK[f.c], fig = stand(i, f.c);
    // how far into its state the fighter is, between the two ticks (it stands still while a blow that landed holds both for a moment)
    const fa = A.f[i], tt = fa.st === f.st && fa.mv === f.mv && f.t >= fa.t ? fa.t + (f.t - fa.t)*k : f.t*k;
    if (fig.real) { MD.pose(fig, f, xs[i], ys[i], tt, dt, time, i); fig.ice.visible = f.st === F.ICE;
      for (let n = 0; n < 2; n++) { const sm = SOLE[i*2 + n], b = fig.bones[n ? 'foot_r' : 'foot_l']; b.getWorldPosition(soleV); sm.visible = fig.root.visible; sm.position.x = soleV.x; sm.position.z = soleV.z; sm.material.opacity = 1; sm.scale.setScalar(Math.max(0.3, 1 - soleV.y*1.6)); } continue; }
    const want = poseOf(f, time), quick = f.st === F.ATK || f.st === F.HIT || f.st === F.BLK, rate = Math.min(1, dt*(quick ? 38 : 16)); if (f.st !== F.ICE) for (let n = 0; n < 10; n++) d.p[n] += (want[n] - d.p[n])*rate;
    const loose = f.st === F.IDLE || f.st === F.WIN || f.st === F.JUMP || f.st === F.DIZZY, sway = f.st === F.DIZZY ? Math.sin(time*4)*9 : f.st === F.IDLE && !f.cr ? Math.sin(time*2.2 + i*2)*1.2 : 0; d.turn += ((loose ? -24 : f.st === F.BLK ? -12 : 0) - d.turn)*Math.min(1, dt*10);
    const b = bones(d.p, sway); fig.root.visible = !f.gone && !(f.inv > 0 && f.st !== F.LIE && Math.floor(time*20) % 2 === 0); fig.root.position.set(xs[i], (-b.low*look.size + ys[i])*0.985, i ? -0.08 : 0.08); fig.root.scale.set(look.size*f.f, look.size, look.size);
    bend(fig, d.p, { sway, turn: d.turn, open: f.st === F.BLK || f.blk ? 4 : 10, stance: f.st === F.LIE || f.st === F.KO ? 9 : 5 });
    fig.flash = Math.max(0, fig.flash - dt*5); fig.mat.emissive.setScalar(fig.flash*0.55); fig.ice.visible = f.st === F.ICE; }
  // what was thrown lights up whoever it flies past
  glow.intensity = 0; for (const p of S.pr) { const q = A.pr.find((v) => v.id === p.id), px = q ? lerp(q.x, p.x, k) : p.x, py = p.k === 1 ? 0.25 : p.k === 2 ? 1.3 : 0.95; glow.position.set(px, py, 0.5); glow.color.set(p.k === 1 ? 0xffcf3f : p.k === 2 ? 0xff7a1a : 0xbfe8ff); glow.intensity = 14; }
  { const a = DUST.geometry.attributes.position; for (let n = 0; n < a.count; n++) { let y = a.getY(n) + dt*0.05, x = a.getX(n) + dt*0.03*Math.sin(time*0.4 + n); if (y > 5.6) y = 0.4; a.setXY(n, x, y); } a.needsUpdate = true; }
  if (window.__mh && window.__mh.look) window.__mh.look(cam);
  REN.render(scene, cam);
  // the edges of the picture fall off into the dark, as through a lens
  { if (!draw.vg || draw.vgW !== W || draw.vgH !== VH) { draw.vgW = W; draw.vgH = VH; const gr = g.createRadialGradient(W/2, VH*0.5, Math.min(W, VH)*0.45, W/2, VH*0.5, Math.hypot(W, VH)*0.62); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); draw.vg = gr; } g.fillStyle = draw.vg; g.fillRect(0, 0, W, VH); }
  g.save(); g.beginPath(); g.rect(0, 0, W, VH); g.clip();
  for (const p of S.pr) { const q = A.pr.find((v) => v.id === p.id), px = q ? lerp(q.x, p.x, k) : p.x, at = toScreen(px, p.k === 1 ? 0.05 : p.k === 2 ? 1.3 : 0.95), x = at[0], y = at[1], u = Math.abs(toScreen(px + 1, 0)[0] - toScreen(px, 0)[0]);
    if (p.k === 1) { g.strokeStyle = '#ffcf3f'; g.lineWidth = 5; g.lineCap = 'round'; for (let n = 0; n < 3; n++) { g.globalAlpha = 1 - n*0.3; g.beginPath(); g.arc(x - p.d*n*u*0.22, y, u*(0.42 - n*0.08), Math.PI, Math.PI*2); g.stroke(); } g.globalAlpha = 1; }
    else { const col = p.k === 2 ? '#ff8a2a' : '#eaf6ff', r = u*(p.k === 2 ? 0.2 : 0.17), gr = g.createRadialGradient(x, y, 2, x, y, r*2.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r*2.2, 0, 7); g.fill(); if (Math.random() < 0.6) PART.push({ x, y, vx: -p.d*60, vy: (Math.random() - 0.5)*60, life: 0.3, t: 0, col, r: 3 }); } }
  const xsS = xs.map((x) => toScreen(x, 2.25));
  for (let n = PART.length - 1; n >= 0; n--) { const p = PART[n]; p.t += dt; if (p.t >= p.life) { PART.splice(n, 1); continue; } p.vy += 900*dt; p.x += p.vx*dt; p.y += p.vy*dt; g.globalAlpha = 1 - p.t/p.life; g.fillStyle = p.col; g.fillRect(p.x - p.r/2, p.y - p.r/2, p.r, p.r); } g.globalAlpha = 1;
  if (combo.t > 0) { combo.t -= dt; const at = xsS[combo.who], x = clamp(at[0], 70, W - 70); g.font = '900 20px system-ui'; g.textAlign = 'center'; g.fillStyle = '#07080d'; g.fillText(combo.text, x + 1, at[1] + 1); g.fillStyle = '#ffcf3f'; g.fillText(combo.text, x, at[1]); }
  if (flashT > 0) { flashT -= dt; g.fillStyle = 'rgba(255,240,200,' + Math.max(0, flashT)*1.1 + ')'; g.fillRect(0, 0, W, VH); }
  g.restore();
  // health, names, the clock, rounds won
  // (kept clear of the notch at the sides and of Telegram's own buttons at the top)
  const cs = getComputedStyle($('safe')), gL = parseFloat(cs.paddingLeft) || 0, gR = parseFloat(cs.paddingRight) || 0, top = Math.max(parseFloat(cs.paddingTop) || 0, (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0)) + 8 + ($('toHub').style.display === 'block' ? 22 : 0), wide = W > H, bw = wide ? Math.max(120, Math.min(240, W/2 - 28 - 200)) : (W - gL - gR)/2 - 40, bh = wide ? 10 : 16, cx = gL + (W - gL - gR)/2;
  // (on a phone on its side the bars are short and thin, close to the clock, so that they do not cover the fight; and they
  // go right up to the top edge, between Telegram's own buttons in the corners)
  const topW = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ts')) || 0) + 8, tp = wide ? topW : top;
  for (let i = 0; i < 2; i++) { const f = S.f[i], d = DRAWN[i], full = F.CHARS[f.c].hp, r = clamp(f.hp/full, 0, 1), x0 = i ? cx + 28 : cx - 28 - bw; d.hp = d.hp > r ? Math.max(r, d.hp - dt*0.35) : r;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0 - 2, tp - 2, bw + 4, bh + 4); g.fillStyle = '#5a1512'; g.fillRect(x0, tp, bw, bh);
    const fill = (rr, col) => { g.fillStyle = col; if (i) g.fillRect(x0, tp, bw*rr, bh); else g.fillRect(x0 + bw*(1 - rr), tp, bw*rr, bh); }; fill(d.hp, '#ffe7b0'); fill(r, r > 0.5 ? '#3ddc6a' : r > 0.25 ? '#ffcf3f' : '#ff4d3d');
    // breath: a thin bar right under health; it blinks red when there is too little left to hit hard
    const sr = clamp(f.sta/F.STA, 0, 1), sy = tp + bh + 3; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0 - 2, sy, bw + 4, 7); g.fillStyle = f.sta < F.TIRED ? (Math.floor(time*8) % 2 ? '#ff4d3d' : '#ff9a3d') : '#59c7ff'; if (i) g.fillRect(x0, sy + 1, bw*sr, 4); else g.fillRect(x0 + bw*(1 - sr), sy + 1, bw*sr, 4);
    g.font = '800 13px system-ui'; g.textAlign = i ? 'right' : 'left'; g.fillStyle = '#07080d'; const nm = VIEW.names[i] + (i === VIEW.me && MODE === 'net' && VIEW.names[i] !== 'Ты' ? ' (ты)' : ''), nx = i ? x0 + bw : x0; g.fillText(nm, nx + 1, tp + bh + 25); g.fillStyle = i === VIEW.me ? '#ffcf3f' : '#f2f4fa'; g.fillText(nm, nx, tp + bh + 24);
    // how much the guard can still take: a short bar over the head while it is worn
    if (f.bk < 100 && !f.gone && S.ph !== F.PH_KO && S.ph !== F.PH_END) { const at = toScreen(xs[i], ys[i] + 2.02), bx = at[0] - 22, by = Math.max(at[1], tp + bh + 64); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(bx - 1, by - 1, 46, 7); g.fillStyle = f.bk < 30 ? '#ff4d3d' : '#7fd0ff'; g.fillRect(bx, by, 44*clamp(f.bk/100, 0, 1), 5); }
    // where the fighter has been hurt: head, body, legs — from green to red; the head blinks while it swims
    { const hue = (v) => v < 50 ? 'rgb(' + Math.round(61 + 194*v/50) + ',' + Math.round(220 - 13*v/50) + ',' + Math.round(106 - 43*v/50) + ')' : 'rgb(255,' + Math.round(207 - 130*(v - 50)/50) + ',61)', zx = wide ? (i ? x0 + bw + 20 : x0 - 20) : i ? x0 + 16 : x0 + bw - 16, zy = wide ? tp + 4 : tp + bh + 33;
      const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fill(); };
      // (a rounded little figure: a round head on a neck, shoulders sloping into a soft trunk, two legs with round ends)
      g.fillStyle = 'rgba(0,0,0,.45)'; rr(zx - 9, zy - 7, 18, 37, 8);
      g.fillStyle = f.st === F.ROCK && Math.floor(time*8) % 2 ? '#ffffff' : hue(Math.min(100, f.hd)); g.beginPath(); g.arc(zx, zy, 4.6, 0, 7); g.fill();
      g.fillStyle = hue(Math.min(100, f.bd)); rr(zx - 4.6, zy + 5.4, 9.2, 13, 2.6);
      g.fillStyle = hue(Math.min(100, f.lg)); rr(zx - 4.6, zy + 18.9, 4.1, 9.5, 2); rr(zx + 0.5, zy + 18.9, 4.1, 9.5, 2); }
    for (let n = 0; n < F.WINS; n++) { g.beginPath(); g.arc(i ? x0 + 8 + n*16 : x0 + bw - 8 - n*16, tp + bh + 20, 5, 0, 7); g.fillStyle = n < f.wins ? '#ffcf3f' : 'rgba(255,255,255,.18)'; g.fill(); } }
  g.font = '900 24px system-ui'; g.textAlign = 'center'; g.fillStyle = '#07080d'; const sec = String(Math.max(0, Math.ceil(S.time/F.TPS))); g.fillText(sec, W/2 + 1, tp + 18); g.fillStyle = S.time < 10*F.TPS ? '#ff4d3d' : '#f2f4fa'; g.fillText(sec, W/2, tp + 17);
  // how much of the super is still to be gathered, on its button
  const me = S.f[VIEW.me], sup = me.en >= 100;
  // the ring of the pad lights up while a blow can be slipped, and turns white in the last moment, when the slip would be perfect
  { const o = S.f[1 - VIEW.me], om = o.st === F.ATK ? F.MOVES[o.mv] : null, nh = om ? F.nextHit(om, o.t) : -1, can = MODE !== 'menu' && nh >= 0 && me.st === F.IDLE && o.t <= nh && Math.abs(o.x - me.x) < om.rng + (o.mv === F.TAKE ? 1.77 : 0.67), cue = can ? (nh - o.t <= 2 ? 2 : 1) : 0;
    if (cue !== padCue) { padCue = cue; $('bX').classList.toggle('dw', cue === 1); $('bX').classList.toggle('pf', cue === 2); } } if (!!me.wk !== wkShown) { wkShown = !!me.wk; if (wkShown && MODE !== 'menu') combo = { t: 1.2, text: 'НЕТ ДЫХАЛКИ', who: VIEW.me }; }
  if (S.ph !== lastPh || S.round !== lastRound) { if (S.ph === F.PH_INTRO) { if (MODE !== 'menu') big('РАУНД ' + S.round, 1200); DRAWN[0].hp = DRAWN[1].hp = 1; } lastPh = S.ph; lastRound = S.round; }
}

// ---- screens -------------------------------------------------------------------
// The game is played with the phone on its side, menus and all. In Telegram the fight asks for the whole screen, and once the phone is
// turned, the picture is held that way until the fight is over (Telegram can only hold the way the phone is already turned,
// it cannot turn it itself). While the phone is upright during a fight a sign asks to turn it, and a fight against a bot
// waits meanwhile.
let TURN = false, FULL = false, HELDO = false;
const tgv = (v) => !!(TG && TG.isVersionAtLeast && TG.isVersionAtLeast(v));
function orient() { const fight = TOUCH, upright = innerHeight > innerWidth && TOUCH, turn = false;
  if (fight && !FULL && tgv('8.0')) { FULL = true; try { TG.requestFullscreen(); } catch (e) {} }
  if (fight && !upright && !HELDO && tgv('8.0')) { HELDO = true; try { TG.lockOrientation(); } catch (e) {} }
  if (!fight && (FULL || HELDO) && tgv('8.0')) { try { if (HELDO) TG.unlockOrientation(); if (FULL) TG.exitFullscreen(); } catch (e) {} FULL = HELDO = false; }
  if (turn !== TURN) { TURN = turn; $('turn').classList.toggle('on', turn); } }
function show(id) { for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === id); $('ctl').classList.toggle('on', !id); $('big').classList.remove('on'); }
function picker(el, onPick) { el.innerHTML = ''; F.CHARS.forEach((c, i) => { const b = document.createElement('button'), cn = document.createElement('canvas'); cn.width = 160; cn.height = 172; b.appendChild(cn); b.appendChild(document.createTextNode(c.name)); b.onclick = () => onPick(i);
    cn.width = 320; cn.height = 344; cn.dataset.c = i; el.appendChild(b); }); }
// the bodies are sculpted one after another once the page is up (the chosen fighter first), and their portraits appear as they are ready
function sculptAll() { const order = [MY, 0, 1, 2, 3].filter((c, n, a) => a.indexOf(c) === n); let n = 0;
  const next = () => { if (n >= order.length) return; const c = order[n++]; body(c); for (const cn of document.querySelectorAll('.pick canvas')) if (+cn.dataset.c === c) shot(c, cn); setTimeout(next, 250); }; setTimeout(next, 80); }
function marks() { for (const el of [$('pick'), $('pick2')]) [...el.children].forEach((b, i) => b.classList.toggle('on', i === MY)); $('about').innerHTML = statsOf(MY); }
// strengths and weaknesses at a glance: five steps for each, from the numbers of the rules
function statsOf(c) { const ch = F.CHARS[c], all = F.CHARS, step = (v, lo, hi) => Math.max(2, Math.min(5, Math.round(2 + 3*(v - lo)/(hi - lo || 1)))), rng = (f) => [Math.min(...all.map(f)), Math.max(...all.map(f))];
  const row = (name, v) => '<span class="st"><i>' + name + '</i>' + '<b></b>'.repeat(v) + '<u></u>'.repeat(5 - v) + '</span>';
  const arm = (x) => x.hp/x.arm, pow = (x) => x.pow*(x.pun + x.kik)/2, r1 = rng(arm), r2 = rng((x) => x.spd), r3 = rng(pow), r4 = rng((x) => x.gas);
  return '<div class="stats">' + row('Броня', step(arm(ch), r1[0], r1[1])) + row('Скорость', step(ch.spd, r2[0], r2[1])) + row('Сила', step(pow(ch), r3[0], r3[1])) + row('Дыхалка', step(ch.gas, r4[0], r4[1])) + '</div>' + ch.about.replace(/[<>&]/g, ''); }
const choose = (i) => { MY = i; store.set('mh_char', String(i)); marks(); if (NET.ws && NET.st === 'lobby') netSend({ t: 'pick', c: MY }); };
picker($('pick'), choose); picker($('pick2'), choose); marks();
// the real models are fetched first; the page sculpts its own bodies only if they do not come
MD.load('./assets/').then((ok) => { if (ok) { for (const cn of document.querySelectorAll('.pick canvas')) shot(+cn.dataset.c, cn); } else sculptAll(); });
$('goHelp').onclick = () => show('help'); $('helpBack').onclick = () => show('menu');

// ---- a fight against a bot, here in the page: a tower of five, each sharper than the last ----
const SOLO = { S: null, mind: null, acc: 0, stage: 0, done: false };
// the opponent: any of the other three, drawn at random (a rematch keeps the same one)
function soloStart(again) { const stage = again === true ? SOLO.stage : clamp(+(store.get('mh_stage') || 0), 0, 4), opp = again === true && SOLO.opp != null ? SOLO.opp : (MY + 1 + Math.floor(Math.random()*(F.CHARS.length - 1))) % F.CHARS.length; SOLO.opp = opp;
  SOLO.S = F.newFight(MY, opp); SOLO.S.f[1].ds = [62, 66, 72, 82, 92][stage]; SOLO.mind = F.botMind(stage + 1, (Math.random()*1e9) | 0); SOLO.acc = 0; SOLO.stage = stage; SOLO.done = false;
  setArena(ARENAS[stage % ARENAS.length]); VIEW.a = VIEW.b = SOLO.S; VIEW.me = 0; VIEW.names = [NAME, F.CHARS[opp].name]; HELD = TAPPED = 0; SEEN.clear(); lastPh = -1; MODE = 'solo'; show(null); audio(); }
let SLOWT = 0;
function soloFrame(dt) { const S = SOLO.S; if (SLOWT > 0) SLOWT -= dt; SOLO.acc += Math.min(0.1, dt)*1000*(SLOWT > 0 ? 0.3 : 1);
  while (SOLO.acc >= F.TICK_MS) { SOLO.acc -= F.TICK_MS; VIEW.a = F.clone(S); F.step(S, sample(), F.bot(S, 1, SOLO.mind)); events(S); }
  VIEW.b = S; VIEW.k = SOLO.acc/F.TICK_MS;
  if (S.ph === F.PH_END && !SOLO.done) { SOLO.done = true; const won = S.won === 0; if (won) store.set('mh_stage', String(SOLO.stage >= 4 ? 0 : SOLO.stage + 1));
    setTimeout(() => result(won, won ? (SOLO.stage >= 4 ? 'Башня пройдена! Все пятеро побеждены.' : 'Этаж ' + (SOLO.stage + 1) + ' из 5 пройден.') : 'Этаж ' + (SOLO.stage + 1) + ' из 5. Попробуй ещё раз.', won ? (SOLO.stage >= 4 ? 'Сначала' : 'Дальше') : 'Ещё раз', soloStart), 900); } }
// A rematch straight from the result. Against a bot: the same opponent again after a win (after a loss the main button
// already says "once more", so a second one would only repeat it). Against a person: this one
// is ready at once, and the fight starts as soon as the other presses it too (or "ready" in the room).
let REMATCH = null;
$('resRe').onclick = () => { if (REMATCH) REMATCH(); };
function result(won, sub, go, act) { REMATCH = MODE === 'solo' ? (won ? () => soloStart(true) : null) : NET.ws && NET.seat >= 0 ? () => { netSend({ t: 'ready', v: true }); roomDraw(); show('room'); $('roomNote').textContent = 'Ждём, пока соперник согласится на реванш.'; } : null; $('resRe').style.display = REMATCH ? '' : 'none'; $('resRe').textContent = 'Реванш'; $('resT').textContent = won ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'; $('resS').textContent = sub; $('resGo').textContent = go; $('resGo').onclick = act; show('res'); if (won) SND.bell(3); else boom(90, 40, 0.6, 0.7); }
$('goSolo').onclick = soloStart; $('resMenu').onclick = () => { netBye(); MODE = 'menu'; show('menu'); };

// ---- a fight against a person ------------------------------------------------------
// The server decides everything and tells both the whole state every other tick. So that the buttons answer at once,
// the page does not wait for it: from the last state the server sent, it steps the fight forward to "now" itself, with
// what this player has pressed since and with the other one still doing what they did last, and draws that. When
// the next state comes it starts again from there, so a wrong guess about the other lasts a tick or two.
const API = Q.get('api') || location.origin, NET = { ws: null, room: '', seat: 0, st: '', pl: [null, null], base: null, kk: [0, 0], t0: null, rtt: 120, inp: new Map(), sampled: -1, sentK: -1, sentAt: 0, key: '', queue: false, qT: 0, hadFight: false, pingT: 0, stake: 0, eyes: 0 };
// what the book says about this player: the rating and the fights won and lost
let ME = null; const meLine = () => { $('meLine').textContent = ME ? 'Рейтинг ' + ME.elo + (ME.w + ME.l ? ' · ' + ME.w + ' поб. / ' + ME.l + ' пор.' : '') : ''; };
function meAsk() { fetch(API + '/fme?init=' + encodeURIComponent(initStr())).then((r) => r.json()).then((j) => { if (j && j.ok) { ME = j.me; meLine(); } }).catch(() => {}); }
const initStr = () => TG ? TG.initData : 'guest:' + (store.get('mh_guest') || (() => { const v = Math.random().toString(36).slice(2, 10); store.set('mh_guest', v); return v; })()) + ':' + NAME;
const netSend = (o) => { if (NET.ws && NET.ws.readyState === 1) NET.ws.send(JSON.stringify(o)); };
function netBye() { if (NET.ws) { try { netSend({ t: 'bye' }); NET.ws.onclose = null; NET.ws.close(); } catch (e) {} } NET.ws = null; NET.base = null; NET.queue = false; NET.st = ''; }
function netJoin(room, queue) {
  netBye(); NET.room = room; NET.queue = !!queue; NET.hadFight = false; NET.pl = [null, null]; $('roomSub').textContent = queue ? 'ищем соперника…' : 'код ' + room; roomDraw(); show('room');
  const ws = new WebSocket(API.replace(/^http/, 'ws') + '/fws?room=' + room + '&init=' + encodeURIComponent(initStr())); NET.ws = ws;
  ws.onopen = () => { netSend({ t: 'pick', c: MY }); if (queue) netSend({ t: 'ready', v: true }); };
  ws.onmessage = (e) => { if (NET.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'room') { const was = NET.st; NET.seat = m.seat; NET.st = m.st; NET.pl = m.pl; NET.stake = m.stake | 0; NET.eyes = m.eyes | 0; VIEW.me = Math.max(0, m.seat); VIEW.names = m.pl.map((p) => p ? p.name : '');
      if (m.st === 'fight' && was !== 'fight') { NET.base = null; NET.t0 = null; NET.inp.clear(); NET.sampled = -1; NET.sentK = -1; NET.hadFight = true; HELD = TAPPED = 0; SEEN.clear(); lastPh = -1; setArena(ARENAS[(room.charCodeAt(1) + room.charCodeAt(2)) % ARENAS.length]); MODE = 'net'; show(null); audio(); }
      else if (m.st === 'lobby') { if (was === 'fight') { const S = VIEW.b, won = !!S && S.won === NET.seat; MODE = 'menu'; if (NET.seat < 0) { result(true, 'Комната остаётся: можно смотреть следующий бой.', 'В комнату', () => { roomDraw(); show('room'); }); $('resT').textContent = S && S.won >= 0 && m.pl[S.won] ? 'ПОБЕДИЛ ' + m.pl[S.won].name.toUpperCase() : 'БОЙ ОКОНЧЕН'; } else result(won, 'Комната остаётся: можно сразу реванш.', 'В комнату', () => { roomDraw(); show('room'); }); }
        else if ($('res').classList.contains('on') && m.seat >= 0 && m.pl[1 - m.seat] && m.pl[1 - m.seat].ready) $('resRe').textContent = 'Реванш — соперник уже ждёт';
        roomDraw(); } }
    // the book after the fight: how the rating moved and where the stake went
    else if (m.t === 'res') { if (NET.seat >= 0 && m.d && m.d[NET.seat]) { const d = m.d[NET.seat], sg = (v) => (v > 0 ? '+' : '') + v; ME = Object.assign(ME || { w: 0, l: 0 }, { coins: d.coins, elo: d.elo }); meLine(); meAsk(); if ($('res').classList.contains('on')) $('resS').textContent = 'Рейтинг ' + sg(d.de) + ' (теперь ' + d.elo + ')' + '. Комната остаётся: можно сразу реванш.'; } }
    else if (m.t === 'msg') big('<small>' + String(m.text).replace(/[<>&]/g, '') + '</small>', 2200);
    else if (m.t === 's') { const S = F.unpack(m.s), now = performance.now(), est = now - S.tick*F.TICK_MS - NET.rtt/2; NET.base = S; NET.kk = m.k; NET.key = '';
      // when tick zero was, by this phone's clock: a message that came sooner than expected is believed at once, a late one hardly at all
      if (NET.t0 == null || Math.abs(est - NET.t0) > 400) NET.t0 = est; else NET.t0 += (est - NET.t0)*(est < NET.t0 ? 0.3 : 0.02); }
    else if (m.t === 'q') NET.rtt = NET.rtt*0.7 + (performance.now() - m.c)*0.3;
    else if (m.t === 'no') { toastOut(m.why); } };
  ws.onclose = () => { if (NET.ws !== ws) return; NET.ws = null; if (MODE === 'net' || $('room').classList.contains('on')) toastOut('Связь с комнатой потеряна'); };
}
function toastOut(why) { netBye(); MODE = 'menu'; show('menu'); big('<small>' + why + '</small>', 2200); }
function roomDraw() { for (let i = 0; i < 2; i++) { const p = NET.pl[i], el = $('seat' + i); el.className = 'seat' + (i === NET.seat && p ? ' me' : ''); el.innerHTML = p ? '<b>' + p.name.replace(/[<>&]/g, '') + '</b><i>' + F.CHARS[p.c].name + '</i><u>' + (p.ready ? 'готов' : '') + '</u>' : '<i>ждём соперника…</i>'; }
  const me = NET.pl[NET.seat], eye = NET.seat < 0; $('ready').textContent = me && me.ready ? 'Не готов' : 'Готов'; $('ready').style.display = eye || (NET.queue && !NET.hadFight) ? 'none' : ''; $('invite').style.display = NET.queue ? 'none' : ''; $('pick2').style.display = eye ? 'none' : '';
  $('roomNote').textContent = (eye ? 'Ты зритель: бой покажут, как только бойцы будут готовы. ' : '') + (NET.eyes ? 'Зрителей: ' + NET.eyes : ''); }
// sound on and off: remembered, in the menu and by a small button during a fight
const sndDraw = () => { const off = store.get('mh_mute') === '1'; $('goSnd').textContent = off ? 'Звук: выкл' : 'Звук: вкл'; $('sndBtn').textContent = off ? '🔇' : '🔊'; };
const sndFlip = () => { const off = store.get('mh_mute') !== '1'; store.set('mh_mute', off ? '1' : '0'); if (OUT && AC) OUT.gain.setValueAtTime(off ? 0 : 0.9, AC.currentTime); sndDraw(); };
// leaving a fight for the menu: asked once more, since a fight against a person is then lost
$('outBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); HELD = TAPPED = 0; const net = MODE === 'net'; if (!confirm(net ? 'Выйти в меню? Бой будет засчитан как поражение.' : 'Выйти в меню? Бой не сохранится.')) return; if (net) netBye(); MODE = 'menu'; show('menu'); });
$('goSnd').onclick = sndFlip; $('sndBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sndFlip(); }); sndDraw();
$('goTop').onclick = () => { $('topList').textContent = 'загружаю…'; show('top'); fetch(API + '/ftop').then((r) => r.json()).then((j) => { const t = (j && j.top) || []; $('topList').innerHTML = t.length ? t.map((u, i) => '<div><b>' + (i + 1) + '</b>' + String(u.name).replace(/[<>&]/g, '') + '<i>' + u.elo + ' · ' + u.w + '/' + u.l + '</i></div>').join('') : 'Пока никто не дрался с человеком. Будь первым.'; }).catch(() => { $('topList').textContent = 'Не получилось загрузить.'; }); };
$('topBack').onclick = () => show('menu');
$('ready').onclick = () => { const me = NET.pl[NET.seat]; netSend({ t: 'ready', v: !(me && me.ready) }); };
$('leave').onclick = () => { netBye(); MODE = 'menu'; show('menu'); };
const newRoom = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
$('goFriend').onclick = () => netJoin(newRoom(), false);
let HUB = ''; fetch(API + '/health').then((r) => r.json()).then((j) => { HUB = j.bot || ''; }).catch(() => {});
meAsk();
$('invite').onclick = () => { const link = HUB ? 'https://t.me/' + HUB + '?startapp=mahach-' + NET.room : location.origin + '/mahach/?sp=' + NET.room, text = 'Maydon: выходи на бой!';
  if (TG && TG.openTelegramLink && HUB) { try { TG.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(text)); return; } catch (e) {} }
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => big('<small>Ссылка скопирована — отправь другу</small>', 1800), () => prompt('Ссылка для друга', link)); else prompt('Ссылка для друга', link); };
// a stranger: the server pairs up whoever asks; the one who waits keeps saying "still here"
async function queueAsk(mine) { try { const r = await (await fetch(API + '/fq?init=' + encodeURIComponent(initStr()) + (mine ? '&room=' + mine : ''), { method: 'POST' })).json(); return r && r.ok ? r : null; } catch (e) { return null; } }
$('goRandom').onclick = async () => { $('goRandom').disabled = true; const r = await queueAsk(''); $('goRandom').disabled = false; if (!r) { big('<small>Не получилось связаться с сервером</small>', 1800); return; } netJoin(r.room, true); NET.qT = performance.now(); };
async function queueKeep() { if (!NET.queue || !NET.ws || NET.st !== 'lobby' || NET.hadFight || (NET.pl[0] && NET.pl[1])) return; const room = NET.room, r = await queueAsk(room); if (r && r.room !== room && NET.queue && NET.room === room) netJoin(r.room, true); }
setInterval(queueKeep, 4000);
function netFrame() {
  const now = performance.now(); if (now - NET.pingT > 2000) { NET.pingT = now; netSend({ t: 'p', c: now }); }
  const base = NET.base; if (!base || NET.t0 == null) return;
  // the tick the server will be working out when what is pressed now reaches it
  const pf = (now - NET.t0 + NET.rtt/2)/F.TICK_MS + 1.5, P = Math.min(Math.floor(pf), base.tick + 20);
  if (NET.sampled < base.tick) NET.sampled = base.tick;
  for (let n = NET.sampled + 1; n <= P && NET.seat >= 0; n++) { const k = n === NET.sampled + 1 ? sample() : HELD; NET.inp.set(n, k); if (k !== NET.sentK || now - NET.sentAt > 300) { netSend({ t: 'in', n, k }); NET.sentK = k; NET.sentAt = now; } }
  if (P > NET.sampled) NET.sampled = P;
  const key = base.tick + ':' + P;
  if (key !== NET.key) { NET.key = key; const S = F.clone(base); let prev = S, last = NET.kk[NET.seat];
    for (let n = base.tick + 1; n <= P; n++) { if (NET.inp.has(n)) last = NET.inp.get(n); const mine = last, other = NET.kk[1 - NET.seat]; prev = F.clone(S); if (NET.seat < 0) F.step(S, NET.kk[0], NET.kk[1]); else F.step(S, NET.seat ? other : mine, NET.seat ? mine : other); events(S); }
    VIEW.a = prev; VIEW.b = S; for (const n of NET.inp.keys()) if (n < base.tick - 3) NET.inp.delete(n); }
  VIEW.k = clamp(pf - P, 0, 1);
}

// a link straight into a room: ?sp=<code> (the menu page of the bot passes it on)
// (Telegram's own start word counts only when it names a room — "mahach-<code>". The bare name of the game, which is what the
// list of games in a group opens it with, is not a room: taken for one, it used to put everyone who came that way into the same room.)
{ const tp = (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || '', sp = Q.get('sp') || (tp.indexOf('mahach-') === 0 ? tp.slice(7) : ''); if (/^[a-z0-9]{4,12}$/.test(sp)) netJoin(sp, false); }

// ---- the menu's backdrop: two bots sparring ---------------------------------------
const DEMO = { S: null, m: [null, null], acc: 0 };
function demoFrame(dt) { if (!DEMO.S || DEMO.S.ph === F.PH_END) { DEMO.S = F.newFight((Math.random()*4) | 0, (Math.random()*4) | 0); DEMO.m = [F.botMind(3, (Math.random()*1e9) | 0), F.botMind(3, (Math.random()*1e9) | 0)]; }
  const S = DEMO.S; DEMO.acc += Math.min(0.1, dt)*1000; while (DEMO.acc >= F.TICK_MS) { DEMO.acc -= F.TICK_MS; VIEW.a = F.clone(S); F.step(S, F.bot(S, 0, DEMO.m[0]), F.bot(S, 1, DEMO.m[1])); S.ev.length = 0; }
  VIEW.b = S; VIEW.k = DEMO.acc/F.TICK_MS; VIEW.me = 0; VIEW.names = S.f.map((f) => F.CHARS[f.c].name); }

let lastT = performance.now();
let fakeT = 0;
function loop(now) { requestAnimationFrame(loop); if (window.__mh && window.__mh.manual) return; const dt = Math.min(0.1, (now - lastT)/1000); lastT = now;
  // smoothness first: if frames keep taking longer than a forty-fifth of a second, draw fewer pixels (and at the last step, no shadows)
  if (dt < 0.1 && MD.M.ready && (seenT += dt) > 3) { slowT = dt > 0.022 ? slowT + dt : Math.max(0, slowT - dt*2); if (slowT > 1.2 && qual < QUAL.length - 1) { qual++; slowT = 0; seenT = 1.5; if (qual === 1 && key.shadow.map) { key.shadow.mapSize.set(1024, 1024); key.shadow.map.dispose(); key.shadow.map = null; } if (qual === QUAL.length - 1) key.castShadow = false; resize(); } }
  orient(); if (MODE === 'solo') { if (!TURN) soloFrame(dt); } else if (MODE === 'net') netFrame(); else if (MODE !== 'hold') demoFrame(dt);
  hall(dt); draw(dt, now/1000); }
requestAnimationFrame(loop);
async function soundProbe(name, args) { const ac = AC, out = OUT, nz = NOISE, off = new OfflineAudioContext(1, 44100*1.6, 44100); AC = off; wire(off); try { if (name === 'boom') boom(90, 40, 0.6, 0.7); else SND[name](...(args || [])); } finally { AC = ac; OUT = out; NOISE = nz; } return Array.from((await off.startRendering()).getChannelData(0)); }
window.__mh = { F, VIEW, NET, SOLO, soloStart, press, release, manual: false, soundProbe, frame(dt) { fakeT += dt; if (MODE === 'solo') soloFrame(dt); draw(dt, fakeT); }, get MODE() { return MODE; }, set MODE(v) { MODE = v; }, MD, THREE, REN, scene, cam, FIG, POSE, look: null };
