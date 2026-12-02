// «Махач»: real movements of martial arts for the fighters. Takes recordings of the CMU Graphics Lab Motion Capture
// Database (free for any use; mocap.cs.cmu.edu, created with funding from NSF EIA-0196217) in the BVH conversion by
// B. Hahne, cuts the pieces listed below out of them, carries each over to the game's skeleton and adds them to
// mahach/assets/moves.bin under names beginning with "mc_".   node tools/mahach_mocap.mjs <the "data" folder of the recordings>
import fs from 'fs';
const DIR = process.argv[2], OUT = new URL('../mahach/assets/', import.meta.url).pathname, show = process.argv[3] === 'probe';
// ---- small quaternion kit: [x, y, z, w] ----
const qmul = (a, b) => [a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1], a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0], a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3], a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2]];
const qinv = (a) => [-a[0], -a[1], -a[2], a[3]], qax = (ax, deg) => { const h = deg*Math.PI/360, s = Math.sin(h); return [ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0, Math.cos(h)]; };
const qrot = (q, v) => { const p = qmul(qmul(q, [v[0], v[1], v[2], 0]), qinv(q)); return [p[0], p[1], p[2]]; };
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x/l); }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const qfrom = (a, b) => { const d = a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; if (d < -0.9999) return [1, 0, 0, 0]; const c = [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], q = [c[0], c[1], c[2], 1 + d], l = Math.hypot(...q); return q.map((x) => x/l); };
// ---- a recording: the tree of joints, then a line of numbers for every frame ----
export function bvh(text) { const tok = text.split(/\s+/); let i = 0; const J = [], stack = []; let chans = 0;
  while (tok[i] !== 'MOTION') { const t = tok[i++];
    if (t === 'ROOT' || t === 'JOINT') { J.push({ name: tok[i++], parent: stack.length ? stack[stack.length - 1] : -1, off: [0, 0, 0], ch: [], at: 0, end: null }); }
    else if (t === 'End') { i++; J.push({ name: '_end', parent: stack[stack.length - 1], off: [0, 0, 0], ch: [], at: 0, isEnd: true }); }
    else if (t === '{') stack.push(J.length - 1); else if (t === '}') stack.pop();
    else if (t === 'OFFSET') { J[J.length - 1].off = [+tok[i], +tok[i + 1], +tok[i + 2]]; i += 3; }
    else if (t === 'CHANNELS') { const n = +tok[i++], j = J[J.length - 1]; j.at = chans; for (let k = 0; k < n; k++) j.ch.push(tok[i++]); chans += n; } }
  i++; const frames = +tok[i + 1]; i += 2; const dt = +tok[i + 2]; i += 3; const data = new Float32Array(frames*chans); for (let k = 0; k < data.length; k++) data[k] = +tok[i++];
  return { J, frames, dt, chans, data }; }
// every joint of one frame: where it is and how it is turned, in the recording's own space
export function frameOf(B, f) { const R = [], P = [], row = f*B.chans;
  B.J.forEach((j, n) => { let q = [0, 0, 0, 1], p = j.off.slice(); j.ch.forEach((c, k) => { const v = B.data[row + j.at + k]; if (c === 'Xposition') p[0] = v; else if (c === 'Yposition') p[1] = v; else if (c === 'Zposition') p[2] = v; else q = qmul(q, qax(c[0] === 'X' ? 0 : c[0] === 'Y' ? 1 : 2, v)); });
    if (j.parent < 0) { R[n] = q; P[n] = p; } else { R[n] = qmul(R[j.parent], q); P[n] = add(P[j.parent], qrot(R[j.parent], p)); } }); return { R, P }; }
// ---- the game's skeleton as it stands at rest, from the model file ----
const MAP = { pelvis: 'Hips', spine_01: 'LowerBack', spine_02: 'Spine', spine_03: 'Spine1', neck_01: 'Neck', Head: 'Head', clavicle_l: 'LeftShoulder', upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand', clavicle_r: 'RightShoulder', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand', thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase', thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase' };
const NEXT = { spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head', clavicle_l: 'upperarm_l', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', clavicle_r: 'upperarm_r', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', thigh_l: 'calf_l', calf_l: 'foot_l', foot_l: 'ball_l', thigh_r: 'calf_r', calf_r: 'foot_r', foot_r: 'ball_r' };
function rig() { const g = JSON.parse(fs.readFileSync(OUT + 'male.gltf', 'utf8')), W = {}, par = {};
  const walk = (n, q, p, up) => { const o = g.nodes[n], lq = o.rotation || [0, 0, 0, 1], lp = o.translation || [0, 0, 0], wq = qmul(q, lq), wp = add(p, qrot(q, lp)); if (o.name) { W[o.name] = { q: wq, p: wp, lq, lp }; par[o.name] = up; } for (const c of o.children || []) walk(c, wq, wp, o.name || up); };
  for (const n of g.scenes[g.scene || 0].nodes) walk(n, [0, 0, 0, 1], [0, 0, 0], null); return { W, par }; }
// ---- carrying a stretch of a recording over ----
// from, to — frames of the recording; face — the frame at which the fighter's line to the opponent is taken (by the hips),
// or { hand, at }: the line from the chest to that hand at that frame (where a blow of the hand lands)
// mirror — the same movement as in a mirror: what the right leg did the left one does
export function carry(B, T, HEAD, from, to, face, mirror) { const mb = (b) => !mirror ? b : /_l$/.test(b) ? b.slice(0, -1) + 'r' : /_r$/.test(b) ? b.slice(0, -1) + 'l' : b, mq = (q) => mirror ? [q[0], -q[1], -q[2], q[3]] : q, mv = (v) => mirror ? [-v[0], v[1], v[2]] : v; const idx = {}; B.J.forEach((j, n) => { if (!j.isEnd && !(j.name in idx)) idx[j.name] = n; }); const step = Math.round(1/B.dt/HEAD.fps), rest = frameOf({ ...B, data: new Float32Array(B.chans) }, 0);
  // the line the hips face on the ground at the chosen frame is turned to straight ahead
  const fz = frameOf(B, typeof face === 'object' ? face.at : face), fwd = mv(typeof face === 'object' ? sub(fz.P[idx[face.hand + 'Hand']], fz.P[idx.Spine1]) : qrot(fz.R[idx.Hips], [0, 0, 1])), yaw = Math.atan2(fwd[0], fwd[2]), H = qax(1, -yaw*180/Math.PI);
  const srcLeg = Math.hypot(...sub(rest.P[idx.LeftLeg], rest.P[idx.LeftUpLeg])) + Math.hypot(...sub(rest.P[idx.LeftFoot], rest.P[idx.LeftLeg])), tgtLeg = Math.hypot(...sub(T.W.calf_l.p, T.W.thigh_l.p)) + Math.hypot(...sub(T.W.foot_l.p, T.W.calf_l.p)), k = tgtLeg/srcLeg;
  let stand = 0; for (let f = from; f <= to; f += step) stand = Math.max(stand, frameOf(B, f).P[idx.Hips][1]);
  const A = {}; for (const b of HEAD.bones) { const nx = NEXT[b]; A[b] = nx ? qfrom(norm(sub(T.W[nx].p, T.W[b].p)), norm(mv(sub(rest.P[idx[MAP[mb(nx)]]], rest.P[idx[MAP[mb(b)]]])))) : [0, 0, 0, 1]; }
  const pos = [], quat = [];
  for (let f = from; f <= to; f += step) { const fr = frameOf(B, f), world = {};
    for (const b of HEAD.bones) world[b] = qmul(H, qmul(mq(fr.R[idx[MAP[mb(b)]]]), qmul(A[b], T.W[b].q)));
    for (const b of HEAD.bones) { const p = T.par[b], pw = HEAD.bones.includes(p) ? world[p] : T.W[p].q; let q = qmul(qinv(pw), world[b]); if (q[3] < 0) q = q.map((x) => -x); quat.push(...q.map((x) => Math.round(Math.max(-1, Math.min(1, x))*32767))); }
    pos.push(0, 0, T.W.pelvis.lp[2] + (fr.P[idx.Hips][1] - stand)*k*HEAD.restK); }
  return { pos, quat, keys: pos.length/3 }; }
// ---- which stretches, and under what names ----
const CUTS = JSON.parse(fs.readFileSync(new URL('./mahach_mocap.json', import.meta.url), 'utf8'));
const buf = fs.readFileSync(OUT + 'moves.bin'), hl = buf.readUInt32LE(0), HEAD = JSON.parse(buf.subarray(4, 4 + hl).toString()), T = rig();
let pos = Array.from(new Float32Array(buf.buffer.slice(buf.byteOffset + 4 + hl, buf.byteOffset + 4 + hl + HEAD.posBytes))), quat = Array.from(new Int16Array(buf.buffer.slice(buf.byteOffset + 4 + hl + HEAD.posBytes)));
// (the hips of the library's own clips ride at this height standing; the same scale is kept for the new ones)
HEAD.restK = 1; const nb = HEAD.bones.length;
// drop what an earlier run added, then add anew
{ let cutAt = Infinity; for (const n in HEAD.clips) if (n.startsWith('mc_')) { cutAt = Math.min(cutAt, HEAD.clips[n].at); delete HEAD.clips[n]; } if (cutAt < Infinity) { pos.length = cutAt*3; quat.length = cutAt*nb*4; } }
// where the blows of the hands are in a recording, and of what kind: the moments a hand moves fastest relative to the chest
if (process.argv[3] === 'punch') { const B = bvh(fs.readFileSync(DIR + '/' + process.argv[4], 'utf8')), idx = {}; B.J.forEach((j, n) => { if (!j.isEnd) idx[j.name] = n; }); const rel = [], N = B.frames;
  for (let f = 0; f < N; f += 2) { const fr = frameOf(B, f), fw = qrot(fr.R[idx.Hips], [0, 0, 1]), yaw = Math.atan2(fw[0], fw[2]), H = qax(1, -yaw*180/Math.PI), row = {};
    for (const h of ['Left', 'Right']) { const p = qrot(H, sub(fr.P[idx[h + 'Hand']], fr.P[idx.Spine1])), u = norm(sub(fr.P[idx[h + 'ForeArm']], fr.P[idx[h + 'Arm']])), v = norm(sub(fr.P[idx[h + 'Hand']], fr.P[idx[h + 'ForeArm']])); row[h] = { p, bend: Math.round(Math.acos(Math.max(-1, Math.min(1, u[0]*v[0] + u[1]*v[1] + u[2]*v[2])))*180/Math.PI) }; } rel.push(row); }
  const out = []; for (const h of ['Left', 'Right']) { const sp = rel.map((r, i) => i ? Math.hypot(...sub(r[h].p, rel[i - 1][h].p))*60 : 0);
    for (let i = 6; i < rel.length - 8; i++) if (sp[i] > 75 && sp[i] >= Math.max(...sp.slice(i - 6, i + 7))) { const d = norm(sub(rel[i + 1][h].p, rel[i - 2][h].p)), e = rel[i + 4][h]; if (d[2] < 0.25 && Math.abs(d[0]) < 0.6 && d[1] < 0.5) continue;
      const kind = d[1] > 0.6 ? 'UPPER' : Math.abs(d[0]) > 0.62 && e.bend > 55 ? 'HOOK' : d[2] > 0.6 && e.bend < 50 ? 'STRAIGHT' : '?'; out.push([i*2, h[0], kind, Math.round(sp[i]), d.map((x) => x.toFixed(1)).join(','), e.bend, e.p.map((x) => Math.round(x)).join(',')].join(' ')); } }
  console.log('frames', N); console.log(out.sort((a, b) => parseInt(a) - parseInt(b)).join(' | ')); process.exit(0); }
if (show) { const B = bvh(fs.readFileSync(DIR + '/' + process.argv[4], 'utf8')), idx = {}; B.J.forEach((j, n) => { if (!j.isEnd) idx[j.name] = n; }); const rest = frameOf({ ...B, data: new Float32Array(B.chans) }, 0);
  console.log('frames', B.frames, 'dt', B.dt, 'joints', B.J.filter((j) => !j.isEnd).map((j) => j.name).join(' ')); console.log('root channels', B.J[0].ch.join(' '), '| a joint:', B.J[idx.LeftArm].ch.join(' '));
  console.log('rest: LeftArm', rest.P[idx.LeftArm].map((v) => v.toFixed(1)), 'LeftHand', rest.P[idx.LeftHand].map((v) => v.toFixed(1)), 'LeftToe', rest.P[idx.LeftToeBase].map((v) => v.toFixed(1)), 'LeftFoot', rest.P[idx.LeftFoot].map((v) => v.toFixed(1)));
  console.log('ours: upperarm_l', T.W.upperarm_l.p.map((v) => v.toFixed(2)), 'hand_l', T.W.hand_l.p.map((v) => v.toFixed(2)), 'ball_l', T.W.ball_l.p.map((v) => v.toFixed(2)), 'foot_l', T.W.foot_l.p.map((v) => v.toFixed(2)), 'pelvis local', T.W.pelvis.lp.map((v) => v.toFixed(2)), 'parent of pelvis', T.par.pelvis);
  // how far each foot and each hand is from the hips along the ground, frame by frame (every 12th): where the blows are
  const line = (a) => { const o = []; for (let f = 0; f < B.frames; f += 12) { const fr = frameOf(B, f), d = sub(fr.P[idx[a]], fr.P[idx.Hips]); o.push(Math.round(Math.hypot(d[0], d[2]))); } return o.join(' '); };
  for (const a of (process.argv[5] || 'LeftFoot,RightFoot').split(',')) console.log(a, line(a)); process.exit(0); }
for (const c of CUTS) { const B = bvh(fs.readFileSync(DIR + '/' + c.file, 'utf8')), r = carry(B, T, HEAD, c.from, c.to, c.face == null ? c.from : c.face, !!c.mirror); HEAD.clips[c.name] = { at: pos.length/3, keys: r.keys }; pos.push(...r.pos); quat.push(...r.quat); console.log(c.name, r.keys, 'keys'); }
delete HEAD.restK; HEAD.posBytes = pos.length*4; const hj = Buffer.from(JSON.stringify(HEAD)), pad = (4 - (hj.length % 4)) % 4, head = Buffer.concat([hj, Buffer.alloc(pad, 32)]), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
fs.writeFileSync(OUT + 'moves.bin', Buffer.concat([len, head, Buffer.from(new Float32Array(pos).buffer), Buffer.from(new Int16Array(quat).buffer)])); console.log('moves.bin', fs.statSync(OUT + 'moves.bin').size, 'bytes,', Object.keys(HEAD.clips).length, 'clips');
