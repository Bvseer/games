// «Махач» — the fighters as real models. The bodies, hair and movements are the Quaternius "Universal Base Characters"
// and "Universal Animation Library" packs (CC0), prepared by tools/mahach_assets.mjs into ./assets. Clothes are not
// separate meshes: fight wear is tight, so it is painted over the skin by zones of the body (shorts from here to here,
// gloves beyond the wrist), in the material itself. While these files load, or if they fail, the game draws the
// bodies it sculpts itself (body.js); the rules never depend on which is shown.
import * as THREE from '../glubina/lib/three.module.js';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { clone as cloneRig } from './lib/utils/SkeletonUtils.js';
import * as F from './sim.js?v=0.5';

export const M = { ready: false, failed: false };
const BASE = {}, HAIR = {}, CLIPS = { male: {}, female: {} }; let HEAD = null, FIST = null;
const LOWER = new Set(['pelvis', 'spine_01', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']);
// who wears what. Zones are in metres on the body as it stands with arms straight out to the sides:
// [from height, to height, from how far out from the middle, to how far out, colour, how matte, only in front of this depth]
// The look is that of mixed martial arts in general: bare torso, fight shorts with a waistband and a side stripe, small
// open-fingered gloves, bare feet. Nobody here is drawn after a real fighter, and there are no real emblems.
const far = 9, kit = (shorts, band, glove, top) => { const z = [[0.62, 1.075, 0, 0.3, shorts, 0.8], [0.62, 1.03, 0.175, 0.3, band, 0.7], [1.03, 1.09, 0, 0.3, band, 0.6], [0, far, 0.655, 0.8, glove, 0.55]]; if (top) z.push([1.02, 1.375, 0, 0.215, top, 0.75]); return z; };
const LOOKS = [
  { base: 'male', scale: [1.07, 1.06, 1.07], skin: 0xc7a48e, hair: [['beard', 0x1c120c], ['buzzed', 0x1c120c]], brows: 0x1c120c, zones: kit(0x17181c, 0xd6a11c, 0x17181c) },
  { base: 'female', scale: [1, 1, 1], skin: 0xf0dfd4, hair: [['buns', 0x5a2e16]], brows: 0x4a2412, zones: [[0.7, 1.035, 0, 0.3, 0xb3261c, 0.8], [0.7, 0.98, 0.16, 0.3, 0xf2f0ea, 0.7], [0.975, 1.04, 0, 0.3, 0xf2f0ea, 0.6], [0, far, 0.6, 0.735, 0xb3261c, 0.55], [1.02, 1.375, 0, 0.215, 0xb3261c, 0.75]] },
  { base: 'male', scale: [1.03, 1.02, 1.03], skin: 0xf3e4da, hair: [['beard', 0xd9dde2], ['parted', 0xcfd3d8]], brows: 0xcfd3d8, zones: kit(0x1f5a9a, 0xf2f0ea, 0x1f5a9a) },
  { base: 'male', scale: [0.98, 1, 0.98], skin: 0x9a7560, hair: [['buzzed', 0x0d0d10]], brows: 0x0d0d10, zones: kit(0x4a2a8f, 0x0e0e12, 0x0e0e12) },
];
const NZ = 6;
function dress(mat, look) {
  const za = [], zb = [], zc = []; for (let i = 0; i < NZ; i++) { const z = look.zones[i]; za.push(z ? new THREE.Vector4(z[0], z[1], z[2], z[3]) : new THREE.Vector4(9, 9, 9, 9)); const c = new THREE.Color(z ? z[4] : 0); zb.push(new THREE.Vector4(c.r, c.g, c.b, z ? z[5] : 1)); zc.push(z && z[6] != null ? z[6] : -9); }
  mat.color.set(look.skin); mat.onBeforeCompile = (sh) => { sh.uniforms.uZa = { value: za }; sh.uniforms.uZb = { value: zb }; sh.uniforms.uZc = { value: zc };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', 'varying vec3 vRest;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `varying vec3 vRest; uniform vec4 uZa[${NZ}]; uniform vec4 uZb[${NZ}]; uniform float uZc[${NZ}]; float clothR = -1.;\n#include <common>`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), .22);
          float ax = abs(vRest.x), e = .006, shade = dot(diffuseColor.rgb, vec3(.33))*1.1 + .25;
          for (int i = 0; i < ${NZ}; i++) { vec4 a = uZa[i]; float w = smoothstep(a.x - e, a.x + e, vRest.y)*(1. - smoothstep(a.y - e, a.y + e, vRest.y))*smoothstep(a.z - e, a.z + e, ax)*(1. - smoothstep(a.w - e, a.w + e, ax))*smoothstep(uZc[i] - e, uZc[i] + e, vRest.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, uZb[i].rgb*shade, w); clothR = mix(clothR, uZb[i].a, w); } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (clothR >= 0.) roughnessFactor = clothR; else roughnessFactor = roughnessFactor*.8 + .08;'); };
  mat.customProgramCacheKey = () => 'dress3-' + NZ; mat.side = THREE.FrontSide; mat.needsUpdate = true;
}

export async function load(path) {
  try {
    const gl = new GLTFLoader(), get = (n) => gl.loadAsync(path + n + '.gltf');
    const [buf, male, female, beard, buns, buzzed, long, parted] = await Promise.all([fetch(path + 'moves.bin').then((r) => { if (!r.ok) throw new Error('moves'); return r.arrayBuffer(); }), get('male'), get('female'), get('beard'), get('buns'), get('buzzed'), get('long'), get('parted')]);
    BASE.male = male.scene; BASE.female = female.scene; Object.assign(HAIR, { beard, buns, buzzed, long, parted });
    // the movements: every pose is the place of the hips and the turn of 22 bones
    const hl = new DataView(buf).getUint32(0, true); HEAD = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); FIST = HEAD.fist;
    const pos = new Float32Array(buf.slice(4 + hl, 4 + hl + HEAD.posBytes)), quat = new Int16Array(buf.slice(4 + hl + HEAD.posBytes)), nb = HEAD.bones.length, restZ = pos[HEAD.clips.A_TPose.at*3 + 2];
    for (const kind of ['male', 'female']) { const pel = BASE[kind].getObjectByName('pelvis'), k = pel.position.z/restZ;   // legs of another length: the hips ride higher or lower in proportion
      const make = (name, src, keep, frame) => { const c = HEAD.clips[src], n = frame == null ? c.keys : 2, k0 = frame == null ? 0 : Math.min(c.keys - 1, frame), times = new Float32Array(n), tracks = []; for (let i = 0; i < n; i++) times[i] = frame == null ? i/HEAD.fps : i*0.1;
        if (!keep || keep('pelvis')) { const v = new Float32Array(n*3); for (let i = 0; i < n; i++) { const a = (c.at + (frame == null ? i : k0))*3; v[i*3] = pel.position.x; v[i*3 + 1] = pel.position.y + (pos[a + 1] - pos[c.at*3 + 1])*0; v[i*3 + 2] = pos[a + 2]*k; } tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, v)); }
        HEAD.bones.forEach((b, bi) => { if (keep && !keep(b)) return; const v = new Float32Array(n*4); for (let i = 0; i < n; i++) { const a = ((c.at + (frame == null ? i : k0))*nb + bi)*4; for (let q = 0; q < 4; q++) v[i*4 + q] = quat[a + q]/32767; } tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, v)); });
        CLIPS[kind][name] = new THREE.AnimationClip(name, -1, tracks); };
      for (const name in HEAD.clips) make(name, name);
      const up = (b) => !LOWER.has(b), low = (b) => LOWER.has(b);
      make('guard', 'Punch_Jab', null, 0); make('guardUp', 'Punch_Jab', up, 0); make('walkLow', 'Walk_Loop', low); make('crouchLow', 'Crouch_Idle_Loop', low); make('jumpLow', 'Jump_Loop', low); make('down', 'Death01', null, 999); }
    M.ready = true;
  } catch (e) { M.failed = true; console.warn('models', e); }
  return M.ready;
}

// one fighter on the stage: its own copy of the skeleton, its clothes, its hair
export function spawn(c) {
  const look = LOOKS[c], model = cloneRig(BASE[look.base]), root = new THREE.Group(), turn = new THREE.Group(), bones = {}, mats = [];
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material = o.material.clone(); mats.push(m);
      if (/Superhero/.test(m.name)) dress(m, look); else if (/Hair/.test(m.name)) m.color.set(look.brows); else if (/Eyes/.test(m.name) && look.eyes) { m.emissive = new THREE.Color(look.eyes); m.emissiveIntensity = 1.6; m.emissiveMap = m.map; } } });
  model.updateMatrixWorld(true);
  // hair is made for the same head: put it where it sits at rest, then let it ride on the head bone
  for (const [name, colour] of look.hair) HAIR[name].scene.traverse((o) => { if (!o.isMesh) return; const m = o.material.clone(); m.color.set(colour); m.side = THREE.DoubleSide; const h = new THREE.Mesh(o.geometry, m); h.castShadow = true; o.updateWorldMatrix(true, false); h.applyMatrix4(o.matrixWorld); model.add(h); bones.Head.attach(h); mats.push(m); });
  for (const b in FIST) if (bones[b]) bones[b].quaternion.fromArray(FIST[b]);
  model.scale.set(look.scale[0], look.scale[1], look.scale[2]); turn.add(model); root.add(turn);
  return { real: true, c, root, turn, model, bones, mats, mixer: new THREE.AnimationMixer(model), acts: {}, keep: {}, kind: look.base, key: '', since: 0, yaw: 65, leg: 0, flash: 0 };
}

// ---- which movement, and how far into it -------------------------------------------
// A layer is [clip, time in it, how fast it loops (0: the time is given)]. Legs and upper body can take different clips.
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), one = new THREE.Vector3();
// a blow: the wind-up of the rules is stretched over the clip up to its moment of impact (a share of the clip), the rest over what follows
const strike = (f, m, clip, hitAt, k) => { const t = f.t + k, d = clip.duration; return t <= m.su ? t/m.su*hitAt*d : Math.min(d*0.98, (hitAt + (t - m.su)/(m.ac + m.rc)*(1 - hitAt))*d); };
function plan(fig, f, k) {
  const C = CLIPS[fig.kind], s = f.st, since = fig.since;
  if (s === F.ATK) { const m = F.MOVES[f.mv];
    if (f.mv === F.JAB) return [['Punch_Jab', strike(f, m, C.Punch_Jab, 0.3, k)]];
    // the super: a jab, a cross, then the kick with a turn (led by hand over the stance)
    if (f.mv === F.SUPER) { const t = f.t + k, s1 = m.su + 2, s2 = m.su + 9; if (t < s1) return [['Punch_Jab', Math.min(1, t/(m.su + 1))*0.3*C.Punch_Jab.duration]]; if (t < s2) return [['Punch_Cross', (0.12 + Math.min(1, (t - s1)/4)*0.3 + Math.max(0, t - s1 - 4)*0.04)*C.Punch_Cross.duration]]; return [['guard', 0]]; }
    if (f.mv === F.UPPER) return [['Melee_Hook', strike(f, m, C.Melee_Hook, 0.42, k)]];
    if (f.mv === F.THROW) return [['Push_Loop', strike(f, m, C.Push_Loop, 0.4, k)]];
    if (f.mv === F.CAST) return [['Spell_Simple_Shoot', strike(f, m, C.Spell_Simple_Shoot, 0.35, k)]];
    if (f.mv === F.SWEEP) return [['Slide_Loop', C.Slide_Loop.duration*0.5]];
    if (f.mv === F.AIRK) return [['jumpLow', since, 1], ['guardUp', 0]];
    return [['guard', 0]]; }
  if (s === F.JUMP) return [['jumpLow', since, 1], ['guardUp', 0]];
  if (s === F.DODGE) return f.dk === 2 ? [['crouchLow', since, 1], ['guardUp', 0]] : [['guard', 0]];
  if (s === F.HIT) return [[fig.alt ? 'Hit_Head' : 'Hit_Chest', Math.min(since*1.3, C.Hit_Chest.duration*0.95)]];
  if (s === F.BLK) return f.cr ? [['crouchLow', since, 1], ['guardUp', 0]] : [['guard', 0]];
  if (s === F.FALL) return [['Death01', Math.min(since*1.25, C.Death01.duration*0.99)]];
  if (s === F.LIE || s === F.KO) return [['down', 0]];
  if (s === F.UP) return [['LayToIdle', Math.min((f.t + k)/8, 1)*C.LayToIdle.duration*0.98]];
  if (s === F.DIZZY) return [['Zombie_Idle_Loop', since, 1]];
  if (s === F.WIN) return [['Dance_Loop', since, 1]];
  if (f.cr) return [['crouchLow', since, 1], ['guardUp', 0]];
  if (Math.abs(f.vx) > 0.2) return [['walkLow', since*(f.vx*f.f > 0 ? 1.25 : -1.1), 1], ['guardUp', 0]];
  return [['guard', 0]];
}
// turn a bone so that the next joint lies in the given direction (in the model's own space: z forward, y up), by a share w
function aim(fig, bone, child, dir, w) {
  mA.copy(fig.model.matrixWorld).invert(); mB.multiplyMatrices(mA, bone.matrixWorld).decompose(tmpA, tmpQ, one); mB.multiplyMatrices(mA, child.matrixWorld); tmpB.setFromMatrixPosition(mB).sub(tmpA).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(tmpB, dir); if (w < 1) q.slerp(new THREE.Quaternion(), 1 - w);
  mB.multiplyMatrices(mA, bone.parent.matrixWorld).decompose(tmpA, tmpP, one); bone.quaternion.copy(tmpP.invert()).multiply(q).multiply(tmpQ); bone.updateMatrixWorld(true);
}
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u*u*(3 - 2*u); }, mixn = (a, b, p) => a + (b - a)*p, DEG = Math.PI/180;
// A kick, beat by beat. t — ticks into the move. Fills K: how far the leg has left the stance (w), where the thigh
// and the shin point (angles from straight down towards the front; `out` — how far to the side), how the body leans.
const K = { w: 0, th: new THREE.Vector3(0, -1, 0), sh: new THREE.Vector3(0, -1, 0), back: 0, side: 0, turn: 0 };
function kickAt(mv, t, m) {
  const end = m.su + m.ac, dir = (v, a, out) => v.set(-out, -Math.cos(a*DEG), Math.sin(a*DEG)).normalize(); K.back = K.side = K.turn = 0;
  if (mv === F.KICK) {
    // a front kick: the knee comes up with the shin folded under it, the shin snaps out, the foot comes back the same way
    const c = m.su*0.55; let a, s;
    if (t < c) { const p = ease(t/c); a = mixn(25, 84, p); s = mixn(5, -35, p); } else if (t < m.su) { const p = ease((t - c)/(m.su - c)); a = mixn(84, 96, p); s = mixn(-35, 96, p); }
    else if (t <= end) { a = 96; s = 96; } else { const p = ease((t - end)/(m.rc*0.55)); a = mixn(96, 62, p); s = mixn(96, -25, p); }
    dir(K.th, a, 0.1); dir(K.sh, s, 0.1); K.w = ease(t/1.6)*(1 - ease((t - end - m.rc*0.35)/(m.rc*0.5))); K.back = 0.24*ease((s - 15)/80);
  } else if (mv === F.SPIN) {
    // a spinning kick: the body turns its back, the far leg swings round at hip height and lands as the turn completes
    const up = ease((t - m.su*0.4)/(m.su*0.5)); K.th.set(-1, 0.1, 0.12).normalize(); K.sh.set(-1, mixn(-0.5, 0.14, ease((t - m.su*0.6)/(m.su*0.4))), 0.1).normalize();
    K.w = t > end ? 1 - ease((t - end)/(m.rc*0.45)) : up; K.side = 0.42*K.w; K.turn = t <= m.su ? 258*ease(t/m.su) : 258 + 102*ease((t - m.su)/((m.ac + m.rc)*0.75));
  } else { dir(K.th, 58, 0.1); K.sh.copy(K.th); K.w = ease(t/Math.max(1, m.su)); }
}
const SIDE = -1, HAND = ['spine_01', 'thigh_r', 'calf_r', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r'], legDir = new THREE.Vector3(), armU = new THREE.Vector3(), armF = new THREE.Vector3();
export function pose(fig, f, x, y, k, dt, time, idx) {
  // how long the fighter has been doing what it does now (counted here: the rules count only what they need)
  const key = f.st + ':' + f.mv + ':' + (f.blk ? 1 : 0) + (f.cr ? 1 : 0) + (Math.abs(f.vx) > 0.2 ? 1 : 0); if (key !== fig.key) { fig.key = key; fig.since = 0; if (f.st === F.HIT) fig.alt = !fig.alt; } else fig.since += dt;
  const frozen = f.st === F.ICE, C = CLIPS[fig.kind], want = frozen ? null : plan(fig, f, k), fast = f.st === F.ATK || f.st === F.HIT || f.st === F.BLK ? 26 : 12, r = Math.min(1, dt*fast);
  if (want) { const on = {}, first = !fig.key0; fig.key0 = true; for (const l of want) on[l[0]] = l;
    for (const l of want) if (!fig.acts[l[0]]) { const a = fig.mixer.clipAction(C[l[0]]); a.play(); a.setEffectiveWeight(0); fig.acts[l[0]] = { a, w: 0 }; }
    for (const name in fig.acts) { const s = fig.acts[name], l = on[name]; s.w += ((l ? 1 : 0) - s.w)*(first ? 1 : r); if (s.w < 0.002 && !l) s.w = 0; s.a.setEffectiveWeight(s.w);
      if (l) { const d = C[name].duration; s.a.time = l[2] ? (((l[1]*l[2]) % d) + d) % d : Math.max(0, Math.min(d, l[1])); } }
    fig.mixer.update(0); }
  // where it stands, which way it looks: side on, the chest opened a little to the viewer while it is not striking
  const loose = f.st === F.IDLE || f.st === F.JUMP || f.st === F.BLK || f.st === F.WIN || f.st === F.DIZZY; fig.yaw += ((loose ? 62 : f.st === F.LIE || f.st === F.KO || f.st === F.FALL || f.st === F.UP ? 90 : 78) - fig.yaw)*Math.min(1, dt*9);
  // (the library writes a bone only when its own value changes, so a bone turned by hand below would keep that turn: put back what the clip gave first)
  if (!frozen) for (const n of HAND) { const b = fig.bones[n], s = fig.keep[n] || (fig.keep[n] = { clip: b.quaternion.clone(), mine: new THREE.Quaternion(9, 9, 9, 9) }); if (b.quaternion.equals(s.mine)) b.quaternion.copy(s.clip); else s.clip.copy(b.quaternion); }
  const m = f.st === F.ATK ? F.MOVES[f.mv] : null, sup = !!m && f.mv === F.SUPER && f.t + k >= m.su + 6, kicking = sup || (!!m && (f.mv === F.KICK || f.mv === F.AIRK || f.mv === F.SPIN)); if (sup) kickAt(F.SPIN, f.t + k - m.su - 6, F.MOVES[F.SPIN]); else if (kicking) kickAt(f.mv, f.t + k, m); else { K.w = 0; K.turn = 0; }
  fig.turn.rotation.y = (fig.yaw - K.turn)*Math.PI/180; fig.root.position.set(x, y, idx ? -0.1 : 0.1); fig.root.scale.set(f.f, 1, 1); fig.root.updateMatrixWorld(true);
  // kicks are not in the library: the leg nearer the viewer is led by hand, beat by beat, over the fighting stance
  if (!frozen) { if (kicking) { fig.leg = K.w; fig.kth = (fig.kth || new THREE.Vector3()).copy(K.th); fig.ksh = (fig.ksh || new THREE.Vector3()).copy(K.sh); fig.kback = K.back; fig.kside = K.side; } else fig.leg += (0 - fig.leg)*Math.min(1, dt*14); }
  if (fig.leg > 0.02 && fig.kth && !frozen) { const b = fig.bones; aim(fig, b.thigh_r, b.calf_r, fig.kth, fig.leg); aim(fig, b.calf_r, b.foot_r, fig.ksh, fig.leg);
    if (fig.kback || fig.kside) { b.spine_01.rotateX(-fig.kback*fig.leg); b.spine_01.rotateZ(SIDE*fig.kside*fig.leg); b.spine_01.updateMatrixWorld(true); } }
  // a dodge: leaning far back out of reach, or weaving down and to the side under the blow
  const slip = f.st === F.DODGE ? (f.dk === 2 ? 2 : 1) : 0; if (!frozen) { fig.slip = (fig.slip || 0) + ((slip ? 1 : 0) - (fig.slip || 0))*Math.min(1, dt*20); if (slip) fig.slipK = slip; }
  if (fig.slip > 0.02 && !frozen) { const b = fig.bones; if (fig.slipK === 1) b.spine_01.rotateX(-0.6*fig.slip); else { b.spine_01.rotateX(0.35*fig.slip); b.spine_01.rotateZ(-SIDE*0.45*fig.slip); } b.spine_01.updateMatrixWorld(true); }
  // a guard: both forearms brought up in front of the face
  const guard = (f.st === F.BLK || (f.st === F.IDLE && f.blk)) ? 1 : 0; if (!frozen) fig.arms = (fig.arms || 0) + (guard - (fig.arms || 0))*Math.min(1, dt*22);
  if (fig.arms > 0.02 && !frozen) { const b = fig.bones; for (const [sd, sx] of [['l', 1], ['r', -1]]) { aim(fig, b['upperarm_' + sd], b['lowerarm_' + sd], armU.set(sx*0.16, -0.72, 0.68).normalize(), fig.arms); aim(fig, b['lowerarm_' + sd], b['hand_' + sd], armF.set(-sx*0.1, 0.95, 0.3).normalize(), fig.arms); } }
  if (!frozen) for (const n of HAND) fig.keep[n].mine.copy(fig.bones[n].quaternion);
  fig.root.visible = !f.gone && !(f.inv > 0 && f.st !== F.LIE && Math.floor(time*20) % 2 === 0);
  fig.flash = Math.max(0, fig.flash - dt*5); for (const mt of fig.mats) if (mt.emissive && !mt.emissiveMap) mt.emissive.setScalar(fig.flash*0.5);
}
// a still pose for a portrait
export function still(fig) { const a = fig.mixer.clipAction(CLIPS[fig.kind].guard); a.play(); a.setEffectiveWeight(1); fig.mixer.update(0); fig.turn.rotation.y = 50*Math.PI/180; }
export function dispose(fig) { fig.mixer.stopAllAction(); for (const m of fig.mats) m.dispose(); }
export const clipNames = () => Object.keys(CLIPS.male);
export function debugPose(fig, name, share) { for (const n in fig.acts) fig.acts[n].a.setEffectiveWeight(0); fig.mixer.stopAllAction(); fig.acts = {}; const c = CLIPS[fig.kind][name], a = fig.mixer.clipAction(c); a.play(); a.setEffectiveWeight(1); a.time = c.duration*share; fig.mixer.update(0); }
