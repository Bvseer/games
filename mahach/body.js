// «Махач» — the fighters' bodies. No model files are loaded: each fighter is sculpted here, when the page opens.
// A body is described as a few dozen soft shapes (bones' worth of muscle, a skull, a jaw, a nose, clothes, hair), these
// are melted together into one surface, the surface is turned into a mesh, every point of the mesh is tied to the
// bones near it, and painted (skin, cloth, shadow in the creases). Then the skeleton can be bent into any pose.
import * as THREE from '../glubina/lib/three.module.js';

// ---- the skeleton: where each joint is when the fighter stands with arms a little apart ----
// x is forward (the fighter looks along +x), y is up, z is to the side; the middle of the hips is the origin.
export const B = { pelvis: 0, waist: 1, chest: 2, neck: 3, head: 4, armF: 5, foreF: 6, handF: 7, armB: 8, foreB: 9, handB: 10, legF: 11, shinF: 12, footF: 13, legB: 14, shinB: 15, footB: 16 };
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15], ARM0 = 30*Math.PI/180;
function joints(sp) { const sw = sp.sw, hw = sp.hw, ad = [0, -Math.cos(ARM0), Math.sin(ARM0)], S = [0, 0.57, sw], E = [0, S[1] + ad[1]*0.3, S[2] + ad[2]*0.3], Wr = [0, E[1] + ad[1]*0.3, E[2] + ad[2]*0.3], m = (p) => [p[0], p[1], -p[2]];
  return [[0, 0, 0], [0, 0.12, 0], [0, 0.34, 0], [0, 0.61, 0], [0.005, 0.72, 0], S, E, Wr, m(S), m(E), m(Wr), [0, 0, hw], [0, -0.46, hw], [0, -0.92, hw], [0, 0, -hw], [0, -0.46, -hw], [0, -0.92, -hw]]; }

// ---- the shapes a body is made of ---------------------------------------------------
// regions, for painting: what part of the body (or of the clothes) a point of the surface belongs to
export const R = { skin: 0, pelvis: 1, belly: 2, chest: 3, neck: 4, head: 5, face: 6, arm: 7, fore: 8, hand: 9, thigh: 10, shin: 11, foot: 12, hair: 13, hat: 14, beard: 15, hood: 16, fur: 17, brow: 18, lips: 19 };
function anatomy(sp) {
  const P = [], b = sp.bulk, J = joints(sp), fem = !!sp.female;
  // a capsule from a to b, thick r1 at a and r2 at b; an ellipsoid at c with radii r. k: how softly it melts into the rest.
  const cap = (bone, reg, a, c, r1, r2, k) => P.push({ t: 0, a, b: c, r1, r2: r2 == null ? r1 : r2, k: k || 0.035, bone, reg });
  const ell = (bone, reg, c, r, k) => P.push({ t: 1, a: c, b: r, r1: 0, r2: 0, k: k || 0.035, bone, reg });
  const both = (fn) => { fn(1, 0); fn(-1, 3); }, mix = (p, q, t, dx) => [p[0] + (q[0] - p[0])*t + (dx || 0), p[1] + (q[1] - p[1])*t, p[2] + (q[2] - p[2])*t];
  // hips and seat
  ell(B.pelvis, R.pelvis, [-0.005, 0.03, 0], [0.115*sp.coat, 0.13, sp.hw + 0.085 + (fem ? 0.015 : 0)]);
  both((s) => ell(B.pelvis, R.pelvis, [-0.075, -0.02, s*0.075], [0.085, 0.095, 0.085]));
  // belly, with the muscles of it on those who show it
  ell(B.waist, R.belly, [0.005, 0.19, 0], [0.105*b*sp.coat, 0.14, (fem ? 0.112 : 0.135)*b*sp.coat]);
  both((s) => ell(B.waist, R.belly, [0, 0.17, s*0.12*b], [0.07, 0.09, 0.04]));
  if (sp.abs) for (let row = 0; row < 3; row++) both((s) => ell(B.waist, R.belly, [0.098*b, 0.125 + row*0.066, s*0.036], [0.027, 0.03, 0.034], 0.014));
  // ribs, chest, back, shoulders
  ell(B.chest, R.chest, [0, 0.42, 0], [0.125*b*sp.coat, 0.19, (fem ? 0.145 : 0.17)*b*sp.coat]);
  both((s) => { if (fem) ell(B.chest, R.chest, [0.088, 0.445, s*0.07], [0.06, 0.06, 0.066], 0.02); else ell(B.chest, R.chest, [0.085*b, 0.47, s*0.08], [0.055*b, 0.065, 0.08*b], 0.022);
    ell(B.chest, R.chest, [-0.04, 0.38, s*0.14*b], [0.07, 0.15, 0.055]); ell(B.chest, R.chest, [-0.09*b, 0.48, s*0.075], [0.045, 0.09, 0.075]);
    cap(B.chest, R.chest, [-0.03, 0.63, 0], [-0.02, 0.575, s*sp.sw*0.78], 0.055*b, 0.045*b); cap(B.chest, R.chest, [0.04, 0.6, s*0.02], [0.03, 0.585, s*sp.sw*0.82], 0.016, 0.016, 0.014); });
  // neck and head: skull, jaw, chin, nose, brows, cheekbones, ears, lips
  cap(B.neck, R.neck, [-0.005, 0.6, 0], [0.01, 0.73, 0], 0.06*Math.sqrt(b), 0.052);
  ell(B.head, R.head, [-0.005, 0.845, 0], [0.1, 0.105, 0.08]); ell(B.head, R.face, [0.03, 0.775, 0], [0.07, 0.075, 0.063]); ell(B.head, R.face, [0.062, 0.725, 0], [0.03, 0.028, 0.035], 0.02);
  cap(B.head, R.face, [0.092, 0.835, 0], [0.118, 0.79, 0], 0.012, 0.016, 0.012); cap(B.head, R.brow, [0.086, 0.85, -0.045], [0.086, 0.85, 0.045], 0.014, 0.014, 0.012);
  ell(B.head, R.lips, [0.09, 0.762, 0], [0.014, 0.011, 0.028], 0.01);
  both((s) => { ell(B.head, R.face, [0.07, 0.8, s*0.045], [0.028, 0.025, 0.025], 0.02); ell(B.head, R.face, [-0.01, 0.815, s*0.08], [0.022, 0.032, 0.012], 0.01); });
  // arms: shoulder, upper arm with its two muscles, forearm, fist
  both((s, o) => { const S = J[5 + o], E = J[6 + o], Wr = J[7 + o], d = [0, -Math.cos(ARM0), s*Math.sin(ARM0)], sl = sp.sleeve;
    ell(B.armF + o, R.arm, [0, 0.565, s*(sp.sw + 0.01)], [0.075*b*sl, 0.07*b*sl, 0.065*b*sl]); cap(B.armF + o, R.arm, S, E, 0.052*b*sl, 0.042*b*sl);
    ell(B.armF + o, R.arm, mix(S, E, 0.5, 0.022), [0.045*b*sl, 0.085, 0.042*b*sl], 0.02); ell(B.armF + o, R.arm, mix(S, E, 0.45, -0.025), [0.04*b*sl, 0.09, 0.04*b*sl], 0.02);
    cap(B.foreF + o, R.fore, E, Wr, 0.043*b*sl, 0.03*sl); ell(B.foreF + o, R.fore, mix(E, Wr, 0.25), [0.045*b*sl, 0.07, 0.04*b*sl], 0.02);
    ell(B.handF + o, R.hand, [0.012, Wr[1] + d[1]*0.065, Wr[2] + d[2]*0.065], [0.047*sp.glove, 0.058*sp.glove, 0.042*sp.glove], 0.02); });
  // legs: thigh front and back, knee, shin and calf, foot and heel
  both((s, o) => { const H = J[11 + o], Kn = J[12 + o], An = J[13 + o], pt = sp.pants;
    cap(B.legF + o, R.thigh, H, Kn, 0.088*b*pt, 0.058*b*pt); ell(B.legF + o, R.thigh, mix(H, Kn, 0.4, 0.03), [0.07*b*pt, 0.16, 0.07*b*pt], 0.025); ell(B.legF + o, R.thigh, mix(H, Kn, 0.45, -0.035), [0.06*b*pt, 0.15, 0.06*b*pt], 0.025);
    ell(B.shinF + o, R.shin, [0.015, Kn[1], Kn[2]], [0.05*pt, 0.05, 0.048*pt], 0.02); cap(B.shinF + o, R.shin, Kn, An, 0.052*b*pt, 0.036*pt); ell(B.shinF + o, R.shin, mix(Kn, An, 0.3, -0.028), [0.05*b*pt, 0.11, 0.048*b*pt], 0.02);
    cap(B.footF + o, R.foot, [0, An[1] - 0.03, An[2]], [0.165, An[1] - 0.048, An[2]], 0.04*sp.boot, 0.033*sp.boot, 0.02); ell(B.footF + o, R.foot, [-0.03, An[1] - 0.035, An[2]], [0.042*sp.boot, 0.036, 0.036*sp.boot], 0.02); });
  // what is on the head
  if (sp.top === 'beard') { ell(B.head, R.beard, [0.047, 0.738, 0], [0.062, 0.062, 0.067], 0.015); ell(B.head, R.beard, [0.094, 0.774, 0], [0.012, 0.01, 0.034], 0.008); }
  if (sp.top === 'tail') { ell(B.head, R.hair, [-0.022, 0.862, 0], [0.104, 0.1, 0.087], 0.01); cap(B.head, R.hair, [-0.1, 0.9, 0], [-0.2, 0.8, 0], 0.04, 0.032, 0.02); cap(B.head, R.hair, [-0.2, 0.8, 0], [-0.225, 0.6, 0], 0.032, 0.014, 0.02); both((s) => ell(B.head, R.hair, [0.03, 0.87, s*0.062], [0.05, 0.05, 0.03], 0.012)); }
  if (sp.top === 'hat') { ell(B.head, R.hat, [-0.005, 0.895, 0], [0.118, 0.08, 0.102], 0.012); both((s) => ell(B.head, R.hat, [-0.012, 0.805, s*0.09], [0.042, 0.075, 0.02], 0.014));
    ell(B.head, R.fur, [0.05, 0.722, 0], [0.064, 0.072, 0.07], 0.015); cap(B.head, R.fur, [0.07, 0.69, 0], [0.085, 0.6, 0], 0.045, 0.02, 0.02); ell(B.head, R.fur, [0.094, 0.774, 0], [0.012, 0.01, 0.036], 0.008);
    for (let n = 0; n < 10; n++) { const a = n/10*Math.PI*2, a2 = (n + 1)/10*Math.PI*2; cap(B.chest, R.fur, [Math.cos(a)*0.085, 0.615, Math.sin(a)*0.1], [Math.cos(a2)*0.085, 0.615, Math.sin(a2)*0.1], 0.034, 0.034, 0.02); } }
  if (sp.top === 'hood') { ell(B.head, R.hood, [-0.03, 0.85, 0], [0.11, 0.125, 0.1], 0.012); cap(B.chest, R.hood, [-0.06, 0.66, 0], [-0.05, 0.6, 0], 0.07, 0.085, 0.03); }
  return { P, J };
}

// ---- from shapes to one surface --------------------------------------------------
// The body is put in a box of small cubes; at every corner is written how far that point is from the surface (inside
// is negative). Each shape only touches the corners near it, so a whole body takes a fraction of a second.
const CELL = 0.0105, smin = (a, c, k) => { const h = Math.max(k - Math.abs(a - c), 0)/k; return Math.min(a, c) - h*h*k*0.25; };
function distance(p, x, y, z) {
  if (p.t === 0) { const a = p.a, c = p.b, bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.max(0, Math.min(1, (px*bx + py*by + pz*bz)/(bx*bx + by*by + bz*bz))), dx = px - bx*t, dy = py - by*t, dz = pz - bz*t; return Math.sqrt(dx*dx + dy*dy + dz*dz) - (p.r1 + (p.r2 - p.r1)*t); }
  const c = p.a, r = p.b, ux = (x - c[0])/r[0], uy = (y - c[1])/r[1], uz = (z - c[2])/r[2], k0 = Math.sqrt(ux*ux + uy*uy + uz*uz), vx = ux/r[0], vy = uy/r[1], vz = uz/r[2], k1 = Math.sqrt(vx*vx + vy*vy + vz*vz); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0*(k0 - 1)/k1;
}
function field(P) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) { const m = p.t === 0 ? Math.max(p.r1, p.r2) : 0; for (let d = 0; d < 3; d++) { const a = p.t === 0 ? Math.min(p.a[d], p.b[d]) - m : p.a[d] - p.b[d], c = p.t === 0 ? Math.max(p.a[d], p.b[d]) + m : p.a[d] + p.b[d]; p['lo' + d] = a; p['hi' + d] = c; lo[d] = Math.min(lo[d], a); hi[d] = Math.max(hi[d], c); } }
  const pad = CELL*4, o = lo.map((v) => v - pad), n = hi.map((v, d) => Math.ceil((v + pad - o[d])/CELL) + 1), N = n[0]*n[1]*n[2], f = new Float32Array(N).fill(1), near = new Float32Array(N).fill(1), own = new Uint8Array(N);
  P.forEach((p, pi) => { const m = p.k + CELL*2, i0 = [], i1 = []; for (let d = 0; d < 3; d++) { i0[d] = Math.max(0, Math.floor((p['lo' + d] - m - o[d])/CELL)); i1[d] = Math.min(n[d] - 1, Math.ceil((p['hi' + d] + m - o[d])/CELL)); }
    for (let k = i0[2]; k <= i1[2]; k++) for (let j = i0[1]; j <= i1[1]; j++) { let at = i0[0] + n[0]*(j + n[1]*k); const y = o[1] + j*CELL, z = o[2] + k*CELL;
      for (let i = i0[0]; i <= i1[0]; i++, at++) { const d = distance(p, o[0] + i*CELL, y, z); if (d < near[at]) { near[at] = d; own[at] = pi; } f[at] = smin(f[at], d, p.k); } } });
  return { f, own, n, o };
}
// the surface between inside and outside, as a mesh: one point in every cube the surface passes through, joined to its neighbours
const EA = [], EB = []; for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) if (!(c & bit)) { EA.push(c); EB.push(c | bit); }
function surface(G) {
  const { f, n } = G, nx = n[0], ny = n[1], nz = n[2], pos = [], cellV = new Int32Array(nx*ny*nz).fill(-1), idx = [], g = new Float32Array(8), step = [1, nx, nx*ny];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const at = i + nx*(j + ny*k); let mask = 0;
    for (let c = 0; c < 8; c++) { const v = f[at + (c & 1) + ((c >> 1) & 1)*nx + ((c >> 2) & 1)*nx*ny]; g[c] = v; if (v < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue; let sx = 0, sy = 0, sz = 0, m = 0;
    for (let e = 0; e < 12; e++) { const a = EA[e], c = EB[e]; if (((mask >> a) & 1) === ((mask >> c) & 1)) continue; const t = g[a]/(g[a] - g[c]), d = a ^ c; sx += (a & 1) + (d === 1 ? t : 0); sy += ((a >> 1) & 1) + (d === 2 ? t : 0); sz += ((a >> 2) & 1) + (d === 4 ? t : 0); m++; }
    cellV[at] = pos.length/3; pos.push(i + sx/m, j + sy/m, k + sz/m); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const at = i + nx*(j + ny*k), s0 = f[at] < 0;
    for (let d = 0; d < 3; d++) { if (s0 === (f[at + step[d]] < 0)) continue; const du = step[(d + 1) % 3], dv = step[(d + 2) % 3], a = cellV[at], b = cellV[at - du], c = cellV[at - du - dv], e = cellV[at - dv]; if (a < 0 || b < 0 || c < 0 || e < 0) continue;
      if (s0) idx.push(a, c, b, a, e, c); else idx.push(a, b, c, a, c, e); } }
  return { pos, idx };
}

// ---- a fighter's body, ready to be posed ------------------------------------------
// spec: build and clothes (see LOOKS in game.js); paint(region, x, y, z) gives the colour of a point of the surface.
export function sculpt(spec) {
  const { P, J } = anatomy(spec), G = field(P), M = surface(G), { f, own, n, o } = G, nv = M.pos.length/3;
  const sample = (x, y, z) => { const i = Math.max(0, Math.min(n[0] - 2, Math.floor(x))), j = Math.max(0, Math.min(n[1] - 2, Math.floor(y))), k = Math.max(0, Math.min(n[2] - 2, Math.floor(z))), u = x - i, v = y - j, w = z - k, at = i + n[0]*(j + n[1]*k), sx = 1, sy = n[0], sz = n[0]*n[1];
    const a = f[at] + (f[at + sx] - f[at])*u, b = f[at + sy] + (f[at + sy + sx] - f[at + sy])*u, c = f[at + sz] + (f[at + sz + sx] - f[at + sz])*u, d = f[at + sz + sy] + (f[at + sz + sy + sx] - f[at + sz + sy])*u; return (a + (b - a)*v) + ((c + (d - c)*v) - (a + (b - a)*v))*w; };
  const pos = new Float32Array(nv*3), nor = new Float32Array(nv*3), col = new Float32Array(nv*3), si = new Uint16Array(nv*4), sw = new Float32Array(nv*4), rough = new Float32Array(nv), nb = PARENT.length, db = new Float32Array(nb), tmp = new THREE.Color();
  for (let v = 0; v < nv; v++) { const gx = M.pos[v*3], gy = M.pos[v*3 + 1], gz = M.pos[v*3 + 2], x = o[0] + gx*CELL, y = o[1] + gy*CELL, z = o[2] + gz*CELL;
    // which way the surface faces: towards where the distance grows
    let nx = sample(gx + 0.7, gy, gz) - sample(gx - 0.7, gy, gz), ny = sample(gx, gy + 0.7, gz) - sample(gx, gy - 0.7, gz), nz = sample(gx, gy, gz + 0.7) - sample(gx, gy, gz - 0.7); const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    pos[v*3] = x; pos[v*3 + 1] = y; pos[v*3 + 2] = z; nor[v*3] = nx; nor[v*3 + 1] = ny; nor[v*3 + 2] = nz;
    // which bones it follows: those whose shapes are nearest, the nearer the more
    db.fill(1e9); for (const p of P) { const d = distance(p, x, y, z); if (d < db[p.bone]) db[p.bone] = d; }
    let best = 1e9; for (let k = 0; k < nb; k++) if (db[k] < best) best = db[k];
    const top = []; for (let k = 0; k < nb; k++) { const w = Math.exp(-(db[k] - best)/0.02); if (w > 0.02) top.push([w, k]); } top.sort((a, c) => c[0] - a[0]); top.length = Math.min(4, top.length); const sum = top.reduce((a, t) => a + t[0], 0);
    for (let k = 0; k < 4; k++) { si[v*4 + k] = top[k] ? top[k][1] : 0; sw[v*4 + k] = top[k] ? top[k][0]/sum : 0; }
    // its colour, darker where the surface folds in on itself (armpits, between muscles, under the chin)
    const p = P[own[Math.round(gx) + n[0]*(Math.round(gy) + n[1]*Math.round(gz))]], c = spec.paint(p.reg, x, y, z, p.bone, tmp);
    const open = Math.max(0, Math.min(1, sample(gx + nx*3, gy + ny*3, gz + nz*3)/(3*CELL)))*0.55 + Math.max(0, Math.min(1, sample(gx + nx*7, gy + ny*7, gz + nz*7)/(7*CELL)))*0.45, shade = 0.42 + 0.58*open;
    col[v*3] = c.r*shade; col[v*3 + 1] = c.g*shade; col[v*3 + 2] = c.b*shade; rough[v] = c.rough == null ? 0.6 : c.rough; }
  // faces turned to look outwards
  const idx = new Uint32Array(M.idx);
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t]*3, b = idx[t + 1]*3, c = idx[t + 2]*3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    if ((uy*vz - uz*vy)*nor[a] + (uz*vx - ux*vz)*nor[a + 1] + (ux*vy - uy*vx)*nor[a + 2] < 0) { const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('rough', new THREE.BufferAttribute(rough, 1));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2.5);
  return { geo, J, verts: nv, tris: idx.length/3 };
}

// One fighter on the stage: its own skeleton and skin over a sculpted body (two fighters can share one body).
const EYEG = new THREE.SphereGeometry(1, 12, 8);
export function figure(body, spec) {
  const bones = body.J.map(() => new THREE.Bone()); body.J.forEach((p, i) => { const q = PARENT[i] < 0 ? [0, 0, 0] : body.J[PARENT[i]]; bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (PARENT[i] >= 0) bones[PARENT[i]].add(bones[i]); });
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02 });
  // how matte each point is comes with the paint: skin has a sheen, cloth and fur have none
  mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', 'attribute float rough; varying float vRough;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRough = rough;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', 'varying float vRough;\n#include <common>').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vRough;'); };
  const mesh = new THREE.SkinnedMesh(body.geo, mat); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = true; mesh.frustumCulled = false;
  // eyes: the whites and the pupils (or two lights, under a hood)
  for (const s of [1, -1]) { if (spec.glow) { const e = new THREE.Mesh(EYEG, new THREE.MeshBasicMaterial({ color: spec.glow })); e.scale.set(0.007, 0.006, 0.014); e.position.set(0.093 - 0.005, 0.823 - 0.72, s*0.033); bones[B.head].add(e); continue; }
    const w = new THREE.Mesh(EYEG, new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.25 })); w.scale.setScalar(0.0125); w.position.set(0.071, 0.823 - 0.72, s*0.033); bones[B.head].add(w);
    const i = new THREE.Mesh(EYEG, new THREE.MeshStandardMaterial({ color: spec.eye || 0x2a1a10, roughness: 0.2 })); i.scale.setScalar(0.0068); i.position.set(0.0785, 0.823 - 0.72, s*0.0325); bones[B.head].add(i); }
  const root = new THREE.Group(); root.add(mesh); return { root, mesh, mat, bones, flash: 0 };
}

// ---- bending the skeleton -----------------------------------------------------------
// A pose is ten angles in the plane of the fight (see POSE in game.js). Here they become turns of the bones, with what a
// flat drawing has no need of: the chest turned a little to the viewer, arms held off the body, feet flat on the floor.
const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1), D2R = Math.PI/180;
const rot = (out, yaw, z, x) => { out.setFromAxisAngle(AY, yaw*D2R); qa.setFromAxisAngle(AZ, z*D2R); out.multiply(qa); if (x) { qa.setFromAxisAngle(AX, x*D2R); out.multiply(qa); } return out; };
const world = [], W = (i) => world[i] || (world[i] = new THREE.Quaternion());
export function bend(fig, p, o) {
  const bn = fig.bones, lean = p[0] + (o.sway || 0), turn = o.turn || 0, open = o.open == null ? 10 : o.open;
  // the trunk: the hips turn least, the chest most; the head keeps looking at the other fighter
  rot(W(0), turn*0.4, -lean*0.15); rot(W(1), turn*0.7, -lean*0.55); rot(W(2), turn, -lean); rot(W(3), turn*0.5, -(lean*0.8 + p[1]*0.5)); rot(W(4), 0, -(lean*0.65 + p[1]));
  // arms: swung in the plane of the fight, held a little out from the body (the body was sculpted with them 30° out)
  rot(W(5), turn, p[2], 30 - open); rot(W(8), turn, p[4], -(30 - open));
  // legs: the same, standing a little apart
  rot(W(11), turn*0.3, p[6], -(o.stance || 5)); rot(W(14), turn*0.3, p[8], o.stance || 5);
  for (const i of [0, 1, 2, 3, 4, 5, 8, 11, 14]) { const par = PARENT[i]; if (par < 0) bn[i].quaternion.copy(world[i]); else { qb.copy(world[par]).invert(); bn[i].quaternion.copy(qb).multiply(world[i]); } }
  bn[6].quaternion.setFromAxisAngle(AZ, p[3]*D2R); bn[9].quaternion.setFromAxisAngle(AZ, p[5]*D2R); bn[7].quaternion.identity(); bn[10].quaternion.identity();
  bn[12].quaternion.setFromAxisAngle(AZ, -p[7]*D2R); bn[15].quaternion.setFromAxisAngle(AZ, -p[9]*D2R);
  // feet: flat to the floor when the leg stands, in line with the shin when it kicks high
  const foot = (a) => Math.max(-70, Math.min(55, -a)); bn[13].quaternion.setFromAxisAngle(AZ, foot(p[6] - p[7])*D2R); bn[16].quaternion.setFromAxisAngle(AZ, foot(p[8] - p[9])*D2R);
}
