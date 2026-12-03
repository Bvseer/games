// «Махач» — the fighters as real models. The bodies, hair and movements are the Quaternius "Universal Base Characters"
// and "Universal Animation Library" packs (CC0), prepared by tools/mahach_assets.mjs into ./assets. Clothes are not
// separate meshes: fight wear is tight, so it is painted over the skin by zones of the body (shorts from here to here,
// gloves beyond the wrist), in the material itself. While these files load, or if they fail, the game draws the
// bodies it sculpts itself (body.js); the rules never depend on which is shown.
import * as THREE from '../glubina/lib/three.module.js';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { clone as cloneRig } from './lib/utils/SkeletonUtils.js';
import * as F from './sim.js?v=0.48';

export const M = { ready: false, failed: false };
const BASE = {}, HAIR = {}, CLIPS = { male: {}, female: {} }; let HEAD = null, FIST = null;
const ARMS = new Set(['upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r']);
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
  // (uHurt — how beaten the head, the body and the legs are, uSweat — how wet the skin: both set as the fight goes, see pose)
  const U = mat.userData.u = { hurt: { value: new THREE.Vector3() }, sweat: { value: 0 } };
  mat.color.set(look.skin); mat.onBeforeCompile = (sh) => { sh.uniforms.uZa = { value: za }; sh.uniforms.uZb = { value: zb }; sh.uniforms.uZc = { value: zc }; sh.uniforms.uHurt = U.hurt; sh.uniforms.uSweat = U.sweat;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', 'varying vec3 vRest;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `varying vec3 vRest; uniform vec4 uZa[${NZ}]; uniform vec4 uZb[${NZ}]; uniform float uZc[${NZ}]; uniform vec3 uHurt; uniform float uSweat; float clothR = -1.;
 float h31(vec3 p) { p = fract(p*.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y)*p.z); }
 float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n#include <common>`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), .22);
          float ax = abs(vRest.x), e = .006, shade = dot(diffuseColor.rgb, vec3(.33))*1.1 + .25;
          for (int i = 0; i < ${NZ}; i++) { vec4 a = uZa[i]; float w = smoothstep(a.x - e, a.x + e, vRest.y)*(1. - smoothstep(a.y - e, a.y + e, vRest.y))*smoothstep(a.z - e, a.z + e, ax)*(1. - smoothstep(a.w - e, a.w + e, ax))*smoothstep(uZc[i] - e, uZc[i] + e, vRest.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, uZb[i].rgb*shade, w); clothR = mix(clothR, uZb[i].a, w); }
          // what the fight leaves on the skin: reddened patches where the blows landed, darkening into bruises on the face
          if (clothR < 0.) { float blot = smoothstep(.38, .7, vn(vRest*13. + 4.)), fine = vn(vRest*41.);
            float head = uHurt.x*smoothstep(1.5, 1.57, vRest.y)*smoothstep(-.02, .05, vRest.z), body = uHurt.y*smoothstep(1.06, 1.12, vRest.y)*(1. - smoothstep(1.4, 1.47, vRest.y))*(1. - smoothstep(.2, .27, ax)), legs = uHurt.z*smoothstep(.3, .36, vRest.y)*(1. - smoothstep(.6, .66, vRest.y));
            float red = clamp((head + body + legs)*(.35 + .65*blot)*(.7 + .3*fine), 0., 1.);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.08, .52, .5), red*.75);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .07, .13), smoothstep(.55, 1., head)*smoothstep(.6, .85, vn(vRest*19. + 9.))*.55); } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (clothR >= 0.) roughnessFactor = clothR; else { roughnessFactor = roughnessFactor*.8 + .08; roughnessFactor = mix(roughnessFactor, .16, uSweat*(.3 + .7*smoothstep(.5, .8, vn(vRest*85.)))); }'); };
  mat.customProgramCacheKey = () => 'dress4-' + NZ; mat.side = THREE.FrontSide; mat.needsUpdate = true;
}

export async function load(path) {
  try {
    const gl = new GLTFLoader(), get = (n) => gl.loadAsync(path + n + '.gltf');
    const [buf, male, female, beard, buns, buzzed, long, parted] = await Promise.all([fetch(path + 'moves.bin?v=' + F.VERSION).then((r) => { if (!r.ok) throw new Error('moves'); return r.arrayBuffer(); }), get('male'), get('female'), get('beard'), get('buns'), get('buzzed'), get('long'), get('parted')]);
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
      make('guard', 'Punch_Jab', null, 0); make('guardUp', 'Punch_Jab', up, 0); make('walkLow', 'Walk_Loop', low); make('crouchLow', 'Crouch_Idle_Loop', low); make('jumpLow', 'Jump_Loop', low); make('down', 'Death01', null, 999); make('pushUp', 'Push_Loop', up, 0);
      // kicks recorded from a living karateka (the CMU motion capture database): everything but the arms, which keep the guard
      if (HEAD.clips.mc_frontkick && HEAD.clips.mc_roundhouse) { const arms = (b) => ARMS.has(b), rest = (b) => !ARMS.has(b); make('mcFront', 'mc_frontkick', rest); make('mcRound', 'mc_roundhouse', rest); make('guardArms', 'Punch_Jab', arms, 0); M.mocap = true; }
      // and blows of the hands from a boxer of the same database, the whole body
      // And blows of the hands from a boxer of the same database — from the waist up only. The legs and the hips stay in the
      // fighter's own stance all through (a fighter does not change stance from blow to blow), and the chest is set on them
      // turned exactly as the boxer's was, so the fist still goes where his went.
      if (HEAD.clips.mc_cross && HEAD.clips.mc_hook && HEAD.clips.mc_upper) { const bi = (n) => HEAD.bones.indexOf(n), Q = (c, i, b) => { const a = ((c.at + i)*nb + bi(b))*4; return new THREE.Quaternion(quat[a]/32767, quat[a + 1]/32767, quat[a + 2]/32767, quat[a + 3]/32767).normalize(); };
        const g = HEAD.clips.Punch_Jab, hips = Q(g, 0, 'pelvis').multiply(Q(g, 0, 'spine_01')).invert();
        const top = (name, src) => { const c = HEAD.clips[src], n = c.keys, times = new Float32Array(n), tracks = []; for (let i = 0; i < n; i++) times[i] = i/HEAD.fps;
          HEAD.bones.forEach((b, k) => { if (LOWER.has(b)) return; const v = new Float32Array(n*4); for (let i = 0; i < n; i++) { const q = b === 'spine_02' ? hips.clone().multiply(Q(c, i, 'pelvis').multiply(Q(c, i, 'spine_01')).multiply(Q(c, i, 'spine_02'))) : Q(c, i, b); v[i*4] = q.x; v[i*4 + 1] = q.y; v[i*4 + 2] = q.z; v[i*4 + 3] = q.w; } tracks.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, v)); });
          CLIPS[kind][name] = new THREE.AnimationClip(name, -1, tracks); };
        top('mcCross', 'mc_cross'); top('mcHook', 'mc_hook'); top('mcUpper', 'mc_upper'); make('guardLow', 'Punch_Jab', low, 0); M.box = true;
        // the same two as in a mirror, for the other hand
        if (HEAD.clips.mc_hook_r && HEAD.clips.mc_upper_l) { top('mcHookR', 'mc_hook_r'); top('mcUpperL', 'mc_upper_l'); M.both = true; } } }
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
  return { real: true, c, root, turn, model, bones, mats, mixer: new THREE.AnimationMixer(model), acts: {}, raw: null, spr: null, kind: look.base, key: '', since: 0, yaw: 65, leg: 0, flash: 0, walk: 0, lastX: null, calm: 1, beat: c*1.7, air: c*0.9, tired: 0 };
}

// ---- which movement, and how far into it -------------------------------------------
// A layer is [clip, time in it, how fast it loops (0: the time is given)]. Legs and upper body can take different clips.
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Quaternion(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), one = new THREE.Vector3();
// A blow. Its wind-up in the rules is laid over the clip up to its moment of impact (a share of the clip); the arm stays
// out while the blow can land; after that the clip runs on at its own pace — and goes on running while it fades out once
// the fighter is free again, so the arm comes home by itself instead of being pulled there. Everything is drawn through
// springs (see pose) which trail what they follow by about LEAD ticks, so a blow is asked for that much ahead.
// (The lead is taken up over the first ticks of the blow, not all at its start.)
const LEAD = 1.5, TAIL = 1.15, ahead = (tt) => tt + LEAD*Math.min(1, tt/4);
// from, hit, back — shares of the clip: where its movement really begins, where the fist is furthest out (measured on the
// clips themselves), and where the way home begins; warp — how the wind-up is paced.
const strike = (m, clip, tt, from, hit, back, tail, warp, cap) => { const t = ahead(tt), d = clip.duration, out = m.ac*0.6, u = Math.max(0, t)/m.su; return t <= m.su ? (from + (hit - from)*(warp ? warp(u) : u))*d : t <= m.su + out ? hit*d : Math.min(d*(cap || 0.98), back*d + (t - m.su - out)/F.TPS*(tail || TAIL)); };
function plan(fig, f, tt) {
  const C = CLIPS[fig.kind], s = f.st, since = fig.since;
  if (s === F.ATK) { const m = F.MOVES[f.mv];
    if (f.mv === F.JAB || (f.mv === F.OVER && f.lh !== 2)) return [['Punch_Jab', strike(m, C.Punch_Jab, tt, 0.13, 0.25, 0.42)]];
    // the super: a jab on the run, a cross, then the kick with a turn (led by hand over the stance)
    if (f.mv === F.SUPER) { const t = ahead(tt), s1 = m.su + 3, s2 = m.su + 12; if (t < s1) return [['Punch_Jab', (0.13 + 0.12*Math.min(1, Math.max(0, t)/m.su))*C.Punch_Jab.duration]]; if (t < s2) return [['Punch_Cross', Math.min(0.98, 0.14 + Math.min(1, (t - s1)/5)*0.16 + Math.max(0, t - s1 - 6)/F.TPS*TAIL/C.Punch_Cross.duration)*C.Punch_Cross.duration]]; return [['guard', 0]]; }
    // a hook from below, and the way back from it, which the library keeps as a movement of its own
    // (the arm is drawn back in the first half of the wind-up and swung in the rest: the clip itself swings within one of its frames, faster than an arm can)
    // the kick to the body and the kick to the head, as a karateka throws them: the knee comes up, the hip turns over, the leg comes back before it is set down
    // (The recorded kicks are thrown with the rear leg. A kick with the front leg is led by hand over the stance instead — see
    // pose — so that the stance stays what it is: a fighter does not turn into a left-hander for one kick.)
    const rear = f.lh !== 4;
    if (M.mocap && rear && f.mv === F.KICK) return [['mcFront', strike(m, C.mcFront, tt, 0.2, 0.45, 0.47, 0.9, null, 0.7)], ['guardArms', 0]];
    if (M.mocap && rear && f.mv === F.HIGHK) return [['mcRound', strike(m, C.mcRound, tt, 0.12, 0.5, 0.52, 0.9, null, 0.78)], ['guardArms', 0]];
    // a low kick: the same turn of the hips as the kick to the head, the leg brought down to the height of a thigh (see pose)
    if (M.mocap && rear && f.mv === F.LOWK) return [['mcRound', strike(m, C.mcRound, tt, 0.12, 0.5, 0.52, 1.05, null, 0.78)], ['guardArms', 0]];
    if (M.mocap && f.mv === F.LOHI && ahead(tt) >= 10) return [['mcRound', strike(F.MOVES[F.HIGHK], C.mcRound, tt - 9, 0.12, 0.5, 0.52, 0.9, null, 0.78)], ['guardArms', 0]];
    if (M.box && (f.mv === F.CROSS || f.mv === F.HOOKH || f.mv === F.UPPER || f.mv === F.OVER)) { const c = f.mv === F.CROSS ? 'mcCross' : f.mv === F.OVER ? (f.lh === 2 ? 'mcCross' : 'mcHook') : f.mv === F.HOOKH ? (M.both && f.lh === 2 ? 'mcHookR' : 'mcHook') : M.both && f.lh === 1 ? 'mcUpperL' : 'mcUpper'; return [[c, strike(m, C[c], tt, 0.15, 0.47, 0.5, 1, null, 0.92)], ['guardLow', 0]]; }
    if (f.mv === F.CROSS || f.mv === F.UPPER || f.mv === F.OVER) return [['Punch_Cross', strike(m, C.Punch_Cross, tt, 0.14, 0.3, 0.5)]];
    if (f.mv === F.HOOKH) return [['Punch_Jab', strike(m, C.Punch_Jab, tt, 0.13, 0.25, 0.42)]];
    if (f.mv === F.HOOK) { const at = strike(m, C.Melee_Hook, tt, 0, 0.6, 0.6, 1, (u) => u < 0.45 ? u/0.45*0.833 : 0.833 + (u - 0.45)/0.55*0.167), over = (ahead(tt) - m.su - m.ac*0.6)/F.TPS - C.Melee_Hook.duration*0.38; return over > 0 ? [['Melee_Hook_Rec', Math.min(C.Melee_Hook_Rec.duration*0.98, over)]] : [['Melee_Hook', at]]; }
    if (f.mv === F.THROW) return [['Push_Loop', since]];
    // the wrestler's shot: low, the arms reaching for the legs
    if (f.mv === F.TAKE) return [['crouchLow', since, 1], ['pushUp', 0]];
    // the boxer's three: a jab, the rear hand, a hook to the body
    if (f.mv === F.TRIO) { const t = ahead(tt), s1 = m.su + 3, s2 = m.su + 13, dC = C.Punch_Cross.duration, dH = C.Melee_Hook.duration, u = (t - s2)/6.5, over = (t - s2 - 8.5)/F.TPS - dH*0.38;
      if (t < s1) return [['Punch_Jab', (0.13 + 0.12*Math.min(1, Math.max(0, t)/m.su))*C.Punch_Jab.duration]];
      if (t < s2) return [['Punch_Cross', Math.min(0.98, 0.14 + Math.min(1, (t - s1)/5.5)*0.16 + Math.max(0, t - s1 - 6.5)/F.TPS*TAIL/dC)*dC]];
      if (over > 0) return [['Melee_Hook_Rec', Math.min(C.Melee_Hook_Rec.duration*0.98, over)]];
      return [['Melee_Hook', (u < 1 ? 0.25 + 0.35*(u < 0.4 ? u/0.4*0.7 : 0.7 + (u - 0.4)/0.6*0.3) : Math.min(0.98, 0.6 + Math.max(0, t - s2 - 8.5)/F.TPS/dH))*dH]]; }
    if (f.mv === F.AIRK) return [['jumpLow', since, 1], ['guardUp', 0]];
    return [['guard', 0]]; }
  if (s === F.JUMP) return [['jumpLow', since, 1], ['guardUp', 0]];
  if (s === F.DODGE) return f.dk === 2 ? [['crouchLow', since, 1], ['guardUp', 0]] : [['guard', 0]];
  if (s === F.HIT) return [[fig.alt ? 'Hit_Head' : 'Hit_Chest', Math.min(since*1.1, C.Hit_Chest.duration*0.95)]];
  if (s === F.BLK) return f.cr ? [['crouchLow', since, 1], ['guardUp', 0]] : [['guard', 0]];
  if (s === F.FALL) return [['Death01', Math.min(since*1.25, C.Death01.duration*0.99)]];
  if (s === F.LIE || s === F.KO) return [['down', 0]];
  if (s === F.UP) return [['LayToIdle', Math.min(tt/8, 1)*C.LayToIdle.duration*0.98]];
  if (s === F.DIZZY) return [['Zombie_Idle_Loop', since, 1]];
  if (s === F.ROCK) return [['Zombie_Idle_Loop', since*1.4, 1]];
  // the winner stands tall (the arms go up by hand, see pose)
  if (s === F.WIN) return [['Idle_Loop', since, 1]];
  if (f.cr) return [['crouchLow', since, 1], ['guardUp', 0]];
  // steps follow the ground covered, not the clock: the feet do not slide, and a walk starts and stops with the body
  // (moving, a fighter does not walk: it stays in its stance and shuffles on the balls of its feet — see the bounce in pose)
  if (Math.abs(f.vx) > 0.2) return [['guard', 0]];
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
    // (the thigh rises in one go, quick at first and easing as it arrives; only the shin turns back on itself)
    const c = m.su*0.55; let a, s;
    if (t < m.su) { const u = Math.max(0, t)/m.su; a = mixn(25, 96, 1 - Math.pow(1 - u, 2.2)); s = t < c ? mixn(5, -35, ease(t/c)) : mixn(-35, 96, ease((t - c)/(m.su - c))); }
    else if (t <= end) { a = 96; s = 96; } else { const p = ease((t - end)/(m.rc*0.55)); a = mixn(96, 62, p); s = mixn(96, -25, p); }
    dir(K.th, a, 0.1); dir(K.sh, s, 0.1); K.w = ease(t/1.6)*(1 - ease((t - end - m.rc*0.35)/(m.rc*0.5))); K.back = 0.24*ease((s - 15)/80);
  } else if (mv === F.LOWK) {
    // a kick to the legs: the leg swings low from the hip, hardly bent, slaps and comes straight back
    const u = ease(t/m.su), home = t > end ? 1 - ease((t - end)/(m.rc*0.6)) : 1; dir(K.th, mixn(10, 60, u), 0.22); dir(K.sh, mixn(-10, 64, ease((t - m.su*0.35)/(m.su*0.65))), 0.22); K.w = ease(t/1.6)*home; K.back = 0.1*u*home; K.side = 0.12*u*home;
  } else if (mv === F.HIGHK) {
    // a kick to the head: the knee comes up high and out, the hip turns over, the shin whips up to the height of the head
    const c = m.su*0.5; let a, s;
    if (t < m.su) { const u = Math.max(0, t)/m.su; a = mixn(25, 128, 1 - Math.pow(1 - u, 2)); s = t < c ? mixn(5, 20, ease(t/c)) : mixn(20, 132, ease((t - c)/(m.su - c))); } else if (t <= end) { a = 128; s = 132; } else { const p = ease((t - end)/(m.rc*0.6)); a = mixn(128, 60, p); s = mixn(132, -20, p); }
    const up = ease((a - 40)/80); dir(K.th, a, 0.3); dir(K.sh, s, 0.3); K.w = ease(t/1.6)*(1 - ease((t - end - m.rc*0.4)/(m.rc*0.5))); K.back = 0.42*up; K.side = 0.2*up;
  } else if (mv === F.SPIN) {
    // a spinning kick: the body turns its back, the far leg swings round at hip height and lands as the turn completes
    const up = ease((t - m.su*0.4)/(m.su*0.5)); K.th.set(-1, 0.1, 0.12).normalize(); K.sh.set(-1, mixn(-0.5, 0.14, ease((t - m.su*0.6)/(m.su*0.4))), 0.1).normalize();
    K.w = t > end ? 1 - ease((t - end)/(m.rc*0.45)) : up; K.side = 0.42*K.w; K.turn = t <= m.su ? 258*ease(t/m.su) : 258 + 102*ease((t - m.su)/((m.ac + m.rc)*0.75));
  } else { dir(K.th, 58, 0.1); K.sh.copy(K.th); K.w = ease(t/Math.max(1, m.su)); }
}
const SIDE = -1, STRIDE = 2.0, legDir = new THREE.Vector3(), armU = new THREE.Vector3(), armF = new THREE.Vector3(), eQ = new THREE.Quaternion(), eV = new THREE.Vector3(), tV = new THREE.Vector3();
// A spring between the pose asked for and the pose shown: the shown one chases the asked one and keeps its own speed,
// so nothing ever jumps — neither between two movements, nor when a blow is cut short, nor in the moves led by hand.
// (Critically damped: it arrives without swinging past. w — how tight: the pose trails by about 2/w seconds.)
function chase(s, target, w, dt) {
  eQ.copy(target).invert().premultiply(s.q); if (eQ.w < 0) { eQ.x = -eQ.x; eQ.y = -eQ.y; eQ.z = -eQ.z; eQ.w = -eQ.w; }
  const n = Math.hypot(eQ.x, eQ.y, eQ.z), ang = n > 1e-6 ? 2*Math.atan2(n, eQ.w)/n : 2; eV.set(eQ.x*ang, eQ.y*ang, eQ.z*ang);
  const e = Math.exp(-w*dt); tV.copy(s.v).addScaledVector(eV, w).multiplyScalar(dt); s.v.addScaledVector(tV, -w).multiplyScalar(e); eV.add(tV).multiplyScalar(e);
  const a = eV.length(); if (a > 1e-6) { const h = Math.sin(a/2)/a; eQ.set(eV.x*h, eV.y*h, eV.z*h, Math.cos(a/2)); s.q.copy(eQ).multiply(target); } else s.q.copy(target);
}
export function pose(fig, f, x, y, tt, dt, time, idx) {
  // how long the fighter has been doing what it does now (counted here: the rules count only what they need)
  const key = f.st + ':' + f.mv + ':' + (f.blk ? 1 : 0) + (f.cr ? 1 : 0) + (Math.abs(f.vx) > 0.2 ? 1 : 0); if (key !== fig.key) { fig.key = key; fig.since = 0; if (f.st === F.HIT) fig.alt = !fig.alt; } else fig.since += dt;
  const frozen = f.st === F.ICE, C = CLIPS[fig.kind], B = fig.bones, first = !fig.raw;
  if (first) { fig.raw = {}; fig.spr = {}; for (const n of HEAD.bones) { fig.raw[n] = B[n].quaternion.clone(); fig.spr[n] = { q: B[n].quaternion.clone(), v: new THREE.Vector3() }; } fig.rawP = B.pelvis.position.clone(); fig.sprP = { p: B.pelvis.position.clone(), v: new THREE.Vector3() }; }
  // the ground covered since the last picture, in strides (a jump in place — a blink, a new round — is not a walk)
  const moved = fig.lastX == null || Math.abs(x - fig.lastX) > 0.6 ? 0 : (x - fig.lastX)*f.f; fig.lastX = x; fig.walk += moved/STRIDE;
  // where it stands, which way it looks: side on, the chest opened a little to the viewer while it is not striking
  const loose = f.st === F.IDLE || f.st === F.JUMP || f.st === F.BLK || f.st === F.WIN || f.st === F.DIZZY; fig.yaw += ((f.st === F.WIN ? 28 : loose ? 62 : f.st === F.LIE || f.st === F.KO || f.st === F.FALL || f.st === F.UP ? 90 : 78) - fig.yaw)*Math.min(1, dt*9);
  const m = f.st === F.ATK ? F.MOVES[f.mv] : null, sup = !!m && f.mv === F.SUPER && ahead(tt) >= m.su + 11, kicking = sup || (!!m && ((f.mv === F.KICK && (!M.mocap || f.lh === 4)) || f.mv === F.AIRK || f.mv === F.SPIN || (f.mv === F.LOWK && (!M.mocap || f.lh === 4)) || (f.mv === F.HIGHK && (!M.mocap || f.lh === 4)) || (f.mv === F.LOHI && !(M.mocap && ahead(tt) >= 10)))); if (sup) kickAt(F.SPIN, (ahead(tt) - m.su - 11)*1.3, F.MOVES[F.SPIN]); else if (kicking && f.mv === F.LOHI) { const t = ahead(tt); if (t < 10) kickAt(F.LOWK, t, F.MOVES[F.LOWK]); else kickAt(F.HIGHK, t - 9, F.MOVES[F.HIGHK]); } else if (kicking) kickAt(f.mv, ahead(tt), m); else { K.w = 0; K.turn = 0; }
  fig.turn.rotation.y = (fig.yaw - K.turn)*Math.PI/180; fig.root.position.set(x, y, idx ? -0.1 : 0.1); fig.root.scale.set(f.f, 1, 1);
  fig.root.visible = !f.gone && !(f.inv > 0 && f.st !== F.LIE && Math.floor(time*20) % 2 === 0);
  fig.flash = Math.max(0, fig.flash - dt*5); for (const mt of fig.mats) if (mt.emissive && !mt.emissiveMap) mt.emissive.setScalar(fig.flash*0.5);
  if (frozen) return;
  // 1. the movements of the library, mixed. (It writes a bone only when its own answer changes, so the bones are first
  //    put back to what it gave last time: otherwise it would take the pose shown, which is not its own, for its answer.)
  const want = plan(fig, f, tt), quick = f.st === F.ATK || f.st === F.HIT || f.st === F.BLK || f.st === F.DODGE, r = Math.min(1, dt*(quick ? 34 : 13)), on = {}; for (const l of want) on[l[0]] = l;
  for (const l of want) if (!fig.acts[l[0]]) { const a = fig.mixer.clipAction(C[l[0]]); a.play(); a.setEffectiveWeight(0); fig.acts[l[0]] = { a, w: 0, rate: 0, loop: false }; }
  for (const name in fig.acts) { const s = fig.acts[name], l = on[name], d = C[name].duration; s.w += ((l ? 1 : 0) - s.w)*(first ? 1 : r); if (s.w < 0.002 && !l) s.w = 0; s.a.setEffectiveWeight(s.w);
    if (l) { const at = l[2] ? (((l[1]*l[2]) % d) + d) % d : Math.max(0, Math.min(d, l[1])); s.loop = !!l[2]; if (dt > 0 && !s.loop) s.rate = Math.max(0, Math.min(1.3, (at - s.a.time)/dt)); s.a.time = at; }
    else if (!s.loop && s.w > 0) s.a.time = Math.min(d*0.98, s.a.time + s.rate*dt); }
  for (const n of HEAD.bones) B[n].quaternion.copy(fig.raw[n]); B.pelvis.position.copy(fig.rawP);
  fig.mixer.update(0);
  for (const n of HEAD.bones) fig.raw[n].copy(B[n].quaternion); fig.rawP.copy(B.pelvis.position);
  fig.root.updateMatrixWorld(true);
  // 2. what the library does not have, led by hand over it.
  // Kicks: the leg nearer the viewer, beat by beat, over the fighting stance
  if (kicking) { fig.kleft = f.lh === 4; fig.leg = K.w; fig.kth = (fig.kth || new THREE.Vector3()).copy(K.th); fig.ksh = (fig.ksh || new THREE.Vector3()).copy(K.sh); fig.kback = K.back; fig.kside = K.side; } else fig.leg += (0 - fig.leg)*Math.min(1, dt*10);
  // (the other leg: the same lines as in a mirror)
  if (fig.leg > 0.02 && fig.kth) { const sd = fig.kleft ? 'l' : 'r', mx = fig.kleft ? -1 : 1; fig.kth.x *= mx; fig.ksh.x *= mx; aim(fig, B['thigh_' + sd], B['calf_' + sd], fig.kth, fig.leg); aim(fig, B['calf_' + sd], B['foot_' + sd], fig.ksh, fig.leg); fig.kth.x *= mx; fig.ksh.x *= mx;
    if (fig.kback || fig.kside) { B.spine_01.rotateX(-fig.kback*fig.leg); B.spine_01.rotateZ(mx*SIDE*fig.kside*fig.leg); B.spine_01.updateMatrixWorld(true); } }
  // a dodge: leaning far back out of reach, or weaving down and to the side under the blow
  const slip = f.st === F.DODGE ? (f.dk === 2 ? 2 : f.dk === 4 ? 4 : 1) : m && f.mv === F.STEP ? 4 : 0; if (slip && !fig.slipOn) fig.slipSide = -(fig.slipSide || 1); fig.slipOn = !!slip; fig.slip = (fig.slip || 0) + ((slip ? 1 : 0) - (fig.slip || 0))*Math.min(1, dt*16); if (slip) fig.slipK = slip;
  // (to the side: the trunk tips over from the hips, now to one side, now to the other, the head carried off the line and kept level)
  if (fig.slip > 0.02 && fig.slipK === 4) { const z = SIDE*fig.slipSide*fig.slip; B.spine_01.rotateZ(0.42*z); B.spine_01.rotateX(0.12*fig.slip); B.spine_02.rotateZ(0.26*z); B.Head.rotateZ(-0.34*z); B.spine_01.updateMatrixWorld(true); }
  else if (fig.slip > 0.02) { if (fig.slipK === 1) B.spine_01.rotateX(-0.6*fig.slip); else { B.spine_01.rotateX(0.35*fig.slip); B.spine_01.rotateZ(-SIDE*0.45*fig.slip); } B.spine_01.updateMatrixWorld(true); }
  // The hook to the head and the blow from below, made plain to see over whatever the clip does with the arm:
  // a hook — the elbow swings out to the side at the height of the shoulder and the forearm, bent square, sweeps across
  // with the turn of the chest; from below — the fist drops to the waist with the knees, then drives straight up to the chin.
  if (m && (f.mv === F.HOOKH || f.mv === F.UPPER || f.mv === F.OVER)) { const t = ahead(tt), u = Math.max(0, Math.min(1, t/m.su)), end = m.su + m.ac, back = t > end ? 1 - ease((t - end)/(m.rc*0.6)) : 1, w = ease(t/1.5)*back,
      sd = f.lh === 2 ? 'r' : 'l', sx = sd === 'l' ? 1 : -1, ua = B['upperarm_' + sd], la = B['lowerarm_' + sd], hd = B['hand_' + sd], strike = ease((u - 0.45)/0.55);
    if (w > 0.02) { if (f.mv === F.HOOKH) { const out = ease(u/0.45)*(1 - strike); const lf = sd === 'l' ? 1 : 0; armU.set(sx*(0.35 + 0.55*out - (0.1 + 0.15*lf)*strike), 0.22 + 0.1*out, 0.9 - 0.6*out + 0.1*lf*strike).normalize(); armF.set(-sx*(0.25 + (0.6 - 0.1*lf)*strike), 0.18, 0.95 - (0.4 - 0.1*lf)*strike).normalize(); aim(fig, ua, la, armU, w); aim(fig, la, hd, armF, w); B.spine_01.rotateY(sx*(0.25*out - (lf ? 0.2 : 0.55)*strike)*w); }
      // (The left shoulder already leads in the stance, so the chest turns less behind the left hand than behind the right.)
      // over the top: the elbow goes up and out behind the ear, the fist above the head; then the whole arm comes round and
      // down on the other's head, the chest turning in and falling forward after it
      else if (f.mv === F.OVER) { const a = ease(u/0.45); armU.set(sx*0.35, -0.3, 0.7).lerp(tV.set(sx*0.75, 0.6, -0.15), a).lerp(tV.set(sx*0.1, 0.75, 0.65), strike).normalize(); armF.set(-sx*0.2, 0.85, 0.4).lerp(tV.set(-sx*0.1, 0.9, 0.3), a).lerp(tV.set(-sx*0.4, 0, 0.9), strike).normalize(); aim(fig, ua, la, armU, w); aim(fig, la, hd, armF, w); const lf = sd === 'l'; B.spine_01.rotateY(sx*(0.3*a*(1 - strike) - (lf ? 0.12 : 0.5)*strike)*w); B.spine_01.rotateX((lf ? 0.28 : 0.05)*strike*w); }
      else { const low = ease(u/0.5)*(1 - strike); armU.set(sx*0.2, -0.85*low - 0.32*strike - 0.3*(1 - low - strike), 0.35 + 0.6*strike).normalize(); armF.set(-sx*0.08*strike, 0.2 + 0.75*strike, 0.95 - 0.6*strike).normalize(); aim(fig, ua, la, armU, w); aim(fig, la, hd, armF, w); B.pelvis.position.z -= 0.07*low*w; B.spine_01.rotateZ(-sx*SIDE*0.18*low*w); B.spine_01.rotateX((0.15*low - 0.12*strike)*w); }
      B.pelvis.updateMatrixWorld(true); } }
  // The low kick of the rear leg: the clip lifts and turns the leg as for the head; here, as much as it is lifted, it is laid
  // over to slant down at the other's thigh — the shin nearly level, coming down a little at the end like an axe.
  if (m && f.mv === F.LOWK && M.mocap && f.lh !== 4) { B.foot_r.getWorldPosition(tmpA); B.pelvis.getWorldPosition(tmpB); const lift = Math.max(0, Math.min(1, (tmpA.y - tmpB.y + 0.75)/0.55));
    if (lift > 0.02) { aim(fig, B.thigh_r, B.calf_r, legDir.set(0.22, -0.62, 0.75).normalize(), lift); aim(fig, B.calf_r, B.foot_r, armU.set(0.1, -0.3, 0.95).normalize(), lift*0.9); B.spine_01.rotateX(0.18*lift); B.spine_01.updateMatrixWorld(true); } }
  // the wrestler's shot: the back goes down flat behind the reaching arms
  fig.shoot = (fig.shoot || 0) + ((m && f.mv === F.TAKE ? 1 : 0) - (fig.shoot || 0))*Math.min(1, dt*12); if (fig.shoot > 0.02) { B.spine_01.rotateX(0.55*fig.shoot); B.spine_01.updateMatrixWorld(true); }
  // the stance is alive: weight shifting from foot to foot, the shoulders rolling, the chest breathing — deeper and
  // faster the less breath is left, with the body sagging forward. All of it dies down while a blow is thrown or taken.
  const still = f.st === F.IDLE || f.st === F.BLK, tired = 1 - Math.min(1, f.sta/60); fig.tired += (tired - fig.tired)*Math.min(1, dt*2); fig.calm += ((still ? 1 : f.st === F.ATK || f.st === F.DODGE ? 0.25 : 0) - fig.calm)*Math.min(1, dt*(still ? 4 : 12));
  const moving = f.st === F.IDLE && Math.abs(f.vx) > 0.2; fig.mvg = (fig.mvg || 0) + ((moving ? 1 : 0) - (fig.mvg || 0))*Math.min(1, dt*8);
  fig.beat += dt*(9.6 + 5*fig.mvg - 2.5*fig.tired); fig.air += dt*(2.2 + 5.5*fig.tired);
  if (fig.calm > 0.01 && f.y <= 0) { const c = fig.calm, sw = Math.sin(fig.beat*0.5), bob = Math.sin(fig.beat), br = Math.sin(fig.air), deep = 0.022 + 0.07*fig.tired;
    // on the balls of the feet: the whole body bounces, more and quicker while it moves, and leans a little the way it goes
    B.pelvis.position.z -= c*(0.016 + (0.014 + 0.012*fig.mvg)*bob + 0.03*fig.tired);
    if (fig.mvg > 0.02) B.spine_01.rotateX(fig.mvg*0.08*Math.sign(f.vx*f.f));
    B.spine_01.rotateZ(c*0.035*sw); B.spine_01.rotateY(c*0.05*Math.sin(fig.beat*0.5 + 0.9)); B.spine_01.rotateX(c*(0.05*fig.tired + 0.012*bob));
    B.spine_03.rotateX(c*deep*br); B.clavicle_l.rotateZ(c*deep*0.5*br); B.clavicle_r.rotateZ(-c*deep*0.5*br);
    B.upperarm_l.rotateX(c*0.05*Math.sin(fig.beat + 1.3)); B.upperarm_r.rotateX(c*0.05*Math.sin(fig.beat + 2.6)); B.Head.rotateZ(-c*0.03*sw); B.Head.rotateX(c*(0.06*fig.tired - deep*0.6*br));
    B.pelvis.updateMatrixWorld(true); }
  // a guard: both forearms brought up in front of the face
  const guard = (f.st === F.BLK || (f.st === F.IDLE && f.blk)) ? 1 : 0; fig.arms = (fig.arms || 0) + (guard - (fig.arms || 0))*Math.min(1, dt*18);
  if (fig.arms > 0.02) for (const [sd, sx] of [['l', 1], ['r', -1]]) { aim(fig, B['upperarm_' + sd], B['lowerarm_' + sd], armU.set(sx*0.16, -0.72, 0.68).normalize(), fig.arms); aim(fig, B['lowerarm_' + sd], B['hand_' + sd], armF.set(-sx*0.1, 0.95, 0.3).normalize(), fig.arms); }
  // A blow that lands throws the head: it snaps back (or aside, from a hook) and the chest goes with it a little.
  if (f.st === F.HIT && fig.since < dt*1.5) { fig.snap = 1; fig.snapK = fig.alt ? 1 : 0; } fig.snap = Math.max(0, (fig.snap || 0) - dt*4.5);
  if (fig.snap > 0.01) { const e = fig.snap*fig.snap; if (fig.snapK) { B.Head.rotateZ(0.5*e*SIDE); B.neck_01.rotateZ(0.25*e*SIDE); } else { B.Head.rotateX(-0.55*e); B.neck_01.rotateX(-0.2*e); } B.spine_03.rotateX(-0.18*e); }
  // the winner: turned to the hall, both fists thrown up, one of them punching the air, the head back
  fig.won = (fig.won || 0) + ((f.st === F.WIN ? 1 : 0) - (fig.won || 0))*Math.min(1, dt*5);
  if (fig.won > 0.02) { const pump = Math.sin(time*7.5), wv = fig.won; for (const [sd, sx] of [['l', 1], ['r', -1]]) { const hi = sd === 'r' ? 0.16*pump : 0.04*Math.sin(time*3.1); aim(fig, B['upperarm_' + sd], B['lowerarm_' + sd], armU.set(sx*0.5, 0.82 + hi, 0.08).normalize(), wv); aim(fig, B['lowerarm_' + sd], B['hand_' + sd], armF.set(sx*0.14, 0.98, sd === 'r' ? 0.12 + 0.2*pump : 0.1).normalize(), wv); } B.Head.rotateX(-0.22*wv); B.spine_03.rotateX(-0.1*wv); }
  // The marks of the fight. Sweat comes with the minutes and with lost breath; where the blows land the skin reddens and stays
  // red for the round (a new round, when health is whole again, starts clean).
  { const full = F.CHARS[f.c].hp; if (fig.hpSeen == null || f.hp > fig.hpSeen + 20) { fig.mk = [0, 0, 0]; fig.wet = fig.wet == null ? 0.12 : fig.wet*0.7; } fig.hpSeen = f.hp; const lost = 1 - f.hp/full;
    fig.mk[0] = Math.max(fig.mk[0], f.hd/100, lost*0.9); fig.mk[1] = Math.max(fig.mk[1], f.bd/70, lost*0.5); fig.mk[2] = Math.max(fig.mk[2], f.lg/80); fig.wet = Math.min(0.65, fig.wet + dt*0.006);
    const wet = Math.min(1, fig.wet + 0.4*(1 - f.sta/100)); for (const mt of fig.mats) { const u = mt.userData.u; if (u) { u.hurt.value.set(Math.min(1, fig.mk[0]), Math.min(1, fig.mk[1]), Math.min(1, fig.mk[2])); u.sweat.value = wet; } } }
  // 3. the pose shown chases the pose asked for: tighter when a blow lands or is thrown, looser between
  const w = first ? 0 : f.st === F.HIT || f.st === F.FALL ? 55 : f.st === F.ATK ? (f.mv === F.HOOK || f.mv === F.TRIO ? 30 : 38) : f.st === F.BLK || f.st === F.DODGE ? 36 : f.st === F.LIE || f.st === F.KO ? 16 : 22;
  // (the legs and hips, unless they kick or are knocked about, take their time: getting up out of a duck is not as quick as a hand)
  const wl = f.st === F.HIT || f.st === F.FALL || fig.leg > 0.02 || (m && m.kind === 'k') ? w : Math.min(w, 20);
  for (const n of HEAD.bones) { const s = fig.spr[n], b = B[n]; if (first) { s.q.copy(b.quaternion); s.v.set(0, 0, 0); } else { chase(s, b.quaternion, LOWER.has(n) ? wl : w, dt); b.quaternion.copy(s.q); } }
  { const s = fig.sprP, p = B.pelvis.position; if (first) { s.p.copy(p); s.v.set(0, 0, 0); } else { const e = Math.exp(-wl*dt); eV.copy(s.p).sub(p); tV.copy(s.v).addScaledVector(eV, wl).multiplyScalar(dt); s.v.addScaledVector(tV, -wl).multiplyScalar(e); s.p.copy(p).add(eV.add(tV).multiplyScalar(e)); p.copy(s.p); } }
}
// a still pose for a portrait
export function still(fig) { const a = fig.mixer.clipAction(CLIPS[fig.kind].guard); a.play(); a.setEffectiveWeight(1); fig.mixer.update(0); fig.turn.rotation.y = 50*Math.PI/180; }
export function dispose(fig) { fig.mixer.stopAllAction(); for (const m of fig.mats) m.dispose(); }
export const clipNames = () => Object.keys(CLIPS.male);
export const clipLen = () => Object.fromEntries(Object.keys(CLIPS.male).map((n) => [n, +CLIPS.male[n].duration.toFixed(3)]));
export function debugPose(fig, name, share) { for (const n in fig.acts) fig.acts[n].a.setEffectiveWeight(0); fig.mixer.stopAllAction(); fig.acts = {}; const c = CLIPS[fig.kind][name], a = fig.mixer.clipAction(c); a.play(); a.setEffectiveWeight(1); a.time = c.duration*share; fig.mixer.update(0); }
