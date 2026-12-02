// Prepares the fighters' models for «Махач» from the Quaternius packs (CC0): Universal Base Characters and
// Universal Animation Library 1 and 2 (the free "Standard" editions). Run: node tools/mahach_assets.mjs <folder with the packs' files>
// It writes into mahach/assets: the two bodies and the hair (as they are, pointing at smaller pictures), and one small
// file with only the movements the game uses, without fingers, thirty poses a second. Pictures are shrunk by the Python part below.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const SRC = process.argv[2], OUT = new URL('../mahach/assets/', import.meta.url).pathname;
const TEX = { 'T_Superhero_Male_Light.png': ['skin_m.jpg', 1024, 88], 'T_Superhero_Male_Dark.png': ['skin_m.jpg', 1024, 88], 'T_Superhero_Male_Normal.png': ['skin_m_n.jpg', 1024, 90], 'T_Superhero_Male_Roughness.png': ['skin_m_r.jpg', 512, 85],
  'T_Superhero_Female_Light_BaseColor.png': ['skin_f.jpg', 1024, 88], 'T_Superhero_Female_Dark_BaseColor.png': ['skin_f.jpg', 1024, 88], 'T_Superhero_Female_Normal.png': ['skin_f_n.jpg', 1024, 90], 'T_Superhero_Female_Roughness.png': ['skin_f_r.jpg', 512, 85],
  'T_Hair_1_BaseColor.png': ['hair1.jpg', 512, 88], 'T_Hair_1_Normal.png': ['hair1_n.jpg', 512, 88], 'T_Hair_2_BaseColor.png': ['hair2.jpg', 512, 88], 'T_Hair_2_Normal.png': ['hair2_n.jpg', 512, 88], 'T_Eye_Brown.png': ['eye.png', 0, 0], 'T_Eye_Normal.png': ['eye_n.png', 0, 0] };
const py = 'import sys,json\nfrom PIL import Image\nsrc,out,tex=sys.argv[1],sys.argv[2],json.loads(sys.argv[3])\ndone=set()\nfor name,(to,size,q) in tex.items():\n    if to in done: continue\n    done.add(to); im=Image.open(src+"/"+name)\n    if size: im.convert("RGB").resize((size,size),Image.LANCZOS).save(out+to,quality=q,optimize=True)\n    else: im.save(out+to,optimize=True)\n';
execFileSync('python3', ['-c', py, SRC, OUT, JSON.stringify(TEX)]);
// the bodies and the hair: the same files, their pictures renamed
const MODELS = { 'Superhero_Male_FullBody': 'male', 'Superhero_Female_FullBody': 'female', 'Hair_Beard': 'beard', 'Hair_Buns': 'buns', 'Hair_Buzzed': 'buzzed', 'Hair_Long': 'long', 'Hair_SimpleParted': 'parted' };
for (const [from, to] of Object.entries(MODELS)) { const j = JSON.parse(fs.readFileSync(path.join(SRC, from + '.gltf'), 'utf8')); for (const im of j.images || []) { const t = TEX[im.uri]; if (!t) throw new Error('no picture rule for ' + im.uri); im.uri = t[0]; im.mimeType = t[0].endsWith('.png') ? 'image/png' : 'image/jpeg'; }
  for (const b of j.buffers) { fs.copyFileSync(path.join(SRC, b.uri), OUT + to + '.bin'); b.uri = to + '.bin'; } fs.writeFileSync(OUT + to + '.gltf', JSON.stringify(j)); }
// the movements
const WANT = { 'UAL1_Standard.glb': ['A_TPose', 'Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Punch_Jab', 'Punch_Cross', 'Hit_Chest', 'Hit_Head', 'Death01', 'Roll', 'Spell_Simple_Shoot', 'Push_Loop', 'Dance_Loop', 'Sword_Attack'],
  'UAL2_Standard.glb': ['Melee_Hook', 'Melee_Hook_Rec', 'Hit_Knockback', 'LayToIdle', 'Sword_Block', 'Idle_Shield_Loop', 'OverhandThrow', 'Slide_Start', 'Slide_Loop', 'Slide_Exit', 'Zombie_Idle_Loop', 'NinjaJump_Start', 'NinjaJump_Idle_Loop', 'Shield_Dash', 'Idle_FoldArms_Loop', 'Yes'] };
const FPS = 30, clips = {}, posAll = [], quatAll = []; let bones = null, fist = null;
for (const [file, names] of Object.entries(WANT)) { const buf = fs.readFileSync(path.join(SRC, file)), jl = buf.readUInt32LE(12), j = JSON.parse(buf.slice(20, 20 + jl).toString('utf8')), bin = buf.slice(20 + jl + 8);
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], off = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n*4, out = new Float32Array(a.count*n); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k*n + c] = bin.readFloatLE(off + k*stride + c*4); return out; };
  const all = j.skins[0].joints.map((i) => j.nodes[i].name), body = all.filter((n) => !/^(index|middle|ring|pinky|thumb)_|_leaf_/.test(n) && n !== 'root'); if (!bones) bones = body;
  for (const name of names) { const a = j.animations.find((x) => x.name === name); if (!a) throw new Error('no clip ' + name); const tr = {}; let dur = 0;
    for (const c of a.channels) { const nm = j.nodes[c.target.node].name, s = a.samplers[c.sampler], t = acc(s.input), v = acc(s.output); tr[nm + '.' + c.target.path] = { t, v }; dur = Math.max(dur, t[t.length - 1]); }
    const at = (k, time, n) => { const { t, v } = tr[k]; let i = 0; while (i < t.length - 2 && t[i + 1] <= time) i++; const u = t.length < 2 ? 0 : Math.max(0, Math.min(1, (time - t[i])/((t[i + 1] - t[i]) || 1))), o = []; if (n === 4) { let d = 0; for (let c = 0; c < 4; c++) d += v[i*4 + c]*v[(i + 1)*4 + c]; const s = d < 0 ? -1 : 1; let l = 0; for (let c = 0; c < 4; c++) { o[c] = v[i*4 + c]*(1 - u) + s*v[(i + 1)*4 + c]*u; l += o[c]*o[c]; } l = Math.sqrt(l) || 1; for (let c = 0; c < 4; c++) o[c] /= l; } else for (let c = 0; c < n; c++) o[c] = v[i*n + c]*(1 - u) + v[(i + 1)*n + c]*u; return o; };
    const keys = Math.max(2, Math.round(dur*FPS) + 1); clips[name] = { dur: +dur.toFixed(4), keys, at: posAll.length/3 };
    for (let k = 0; k < keys; k++) { const time = Math.min(dur, k/FPS); posAll.push(...at('pelvis.translation', time, 3)); for (const b of bones) quatAll.push(...at(b + '.rotation', time, 4)); }
    // closed fists for everybody: the fingers as they are at the start of a jab
    if (name === 'Punch_Jab') { fist = {}; for (const b of all) if (/^(index|middle|ring|pinky|thumb)_/.test(b) && tr[b + '.rotation']) fist[b] = at(b + '.rotation', 0, 4).map((v) => +v.toFixed(4)); } } }
const pos = new Float32Array(posAll), quat = new Int16Array(quatAll.length); quatAll.forEach((v, i) => { quat[i] = Math.round(v*32767); });
const head = Buffer.from(JSON.stringify({ fps: FPS, bones, fist, clips, posBytes: pos.byteLength })), pad = (4 - (head.length % 4)) % 4, len = Buffer.alloc(4); len.writeUInt32LE(head.length + pad);
fs.writeFileSync(OUT + 'moves.bin', Buffer.concat([len, head, Buffer.alloc(pad, 32), Buffer.from(pos.buffer), Buffer.from(quat.buffer)]));
console.log('clips', Object.keys(clips).length, '| poses', posAll.length/3, '| bones', bones.length, '| seconds', Object.values(clips).reduce((a, c) => a + c.dur, 0).toFixed(1));
