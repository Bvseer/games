// The phone's side: draws the ocean, reads the fingers, and talks either to the shared ocean on the server
// or to a private one that runs right here when there is no connection.
import * as THREE from 'three';
import * as G from './sim.js?v=0.16';
import { paint, paintDecor, HALF } from './art.js?v=0.16';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI*2, lerp = (a, b, t) => a + (b - a)*t;
const wrapA = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null, Q = new URLSearchParams(location.search);
const NAME = (TG && TG.initDataUnsafe && TG.initDataUnsafe.user && (TG.initDataUnsafe.user.first_name || TG.initDataUnsafe.user.username)) || Q.get('name') || 'Рыба';
if (TG) { try { TG.ready(); TG.expand(); TG.disableVerticalSwipes && TG.disableVerticalSwipes(); TG.requestFullscreen && TG.isVersionAtLeast && TG.isVersionAtLeast('8.0') && /Android|iPhone|iPad/i.test(navigator.userAgent) && TG.requestFullscreen();
  const top = () => document.documentElement.style.setProperty('--tg-top', ((TG.contentSafeAreaInset && TG.contentSafeAreaInset.top) || 0) + ((TG.safeAreaInset && TG.safeAreaInset.top) || 0) + 'px'); top(); TG.onEvent && TG.onEvent('contentSafeAreaChanged', top); TG.onEvent && TG.onEvent('safeAreaChanged', top); } catch (e) {} }

// ---------- the picture
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
let DPR = Math.min(window.devicePixelRatio || 1, 2), LITE = false;
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
const VIEW = { x: 200, y: G.floorAt(200) - 6, hh: 8, hw: 4, asp: 0.5 };   // the middle of the screen in the ocean, and half its height and width in metres
function resize() { const w = window.innerWidth, h = window.innerHeight; R.setPixelRatio(DPR); R.setSize(w, h, false); VIEW.asp = w/h; }
window.addEventListener('resize', resize); resize();

const mkTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; return t; };
const SHEET = paint(4096, 1, 2048), DSHEET = paintDecor(1024), TEX = mkTex(SHEET.canvas), DTEX = mkTex(DSHEET.canvas);
const AT = G.SPECIES.map((S) => SHEET.at[S.id]), GLOW = SHEET.at.glow, ANGLER = G.SPECIES.findIndex((S) => S.id === 'angler'), FISHER = G.SP.fisher;
const UPDOWN = new Set(['dolphin', 'orca', 'sperm', 'leviathan', 'basilo', 'blue', 'fisher']), JET = new Set(['squid', 'gsquid', 'csquid']), OARS = new Set(['turtle', 'krono', 'elasmo']);
// how fast the tail beats (radians a second): the bigger, the slower — a fry three times a second, a two-metre fish one and a half,
// a ten-metre shark less than once, a whale once in two seconds; lazily when drifting, harder in a dash
const spin = (o, a, dt) => { const w = dt > 0 && o.pa != null ? clamp(wrapA(a - o.pa)/dt, -12, 12) : 0; o.pa = a; o.w = (o.w || 0) + (w - (o.w || 0))*Math.min(1, dt*12); return o.w; };
const curl = (w, len, v) => clamp(0.5*w*len/Math.max(v, G.cruise(len)*0.45), -1.1, 1.1);
const beat = (len, v) => 13.8*Math.pow(Math.max(0.1, len), -0.45)*(0.35 + 0.65*Math.min(1.6, v/G.cruise(len)));
const WAY = G.SPECIES.map((S) => S.kind === 'drift' || S.kind === 'crab' || S.kind === 'jelly' ? 3 : JET.has(S.id) ? 2 : OARS.has(S.id) ? 4 : UPDOWN.has(S.id) ? 0 : 1);
const PRE = { side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, transparent: true, depthTest: false, depthWrite: false };
const U = { uT: { value: 0 }, uCam: { value: new THREE.Vector4() } };

// the water itself, the sky over it, the far hills and the seabed: one picture drawn straight onto the screen
const D = (m) => (m*G.DEEP/256).toFixed(1);   // the light was tuned when the ocean was 256 m deep: it reaches as far down as before, in shares of the depth
const SEA = `
  float hsh(vec2 p){ p = fract(p*vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f); return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
  ${G.FLOOR_GLSL}
  vec3 waterAt(float x, float d){ float z = x/${G.WW}.0; vec3 top = mix(vec3(0.16, 0.66, 0.74), vec3(0.09, 0.47, 0.72), smoothstep(0.14, 0.3, z)); top = mix(top, vec3(0.12, 0.52, 0.5), smoothstep(0.5, 0.6, z)*(1.0 - smoothstep(0.74, 0.84, z))); top = mix(top, vec3(0.07, 0.33, 0.62), smoothstep(0.76, 0.88, z));
    vec3 c = mix(top, top*0.42 + vec3(0.0, 0.02, 0.07), smoothstep(0.0, ${D(75)}, d)); return mix(c, vec3(0.012, 0.034, 0.095), smoothstep(${D(60)}, ${D(235)}, d)); }`;
const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `precision highp float; uniform vec4 uCam; uniform float uT; varying vec2 vP; ${SEA}
    void main(){ float x = uCam.x + vP.x*uCam.z, d = uCam.y - vP.y*uCam.w, px = uCam.w*0.003;
      float wave = sin(x*0.9 + uT*1.3)*0.1 + sin(x*0.37 - uT*0.8)*0.16 + sin(x*0.11 + uT*0.4)*0.25;
      vec3 c;
      if (d < wave) { float h = clamp((wave - d)/max(uCam.w*1.2, 6.0), 0.0, 1.0); c = mix(vec3(0.78, 0.9, 0.97), vec3(0.36, 0.63, 0.9), h); c += vec3(1.0, 0.95, 0.8)*exp(-length(vec2((vP.x - 0.35)*uCam.z/uCam.w, vP.y - 0.75))*3.5)*0.5; }
      else { c = waterAt(x, d);
        float ray = vn(vec2(x*0.05 + d*0.04 - uT*0.03, uT*0.06)); c += vec3(0.5, 0.78, 0.72)*pow(ray, 3.0)*exp(-d/${D(20)})*0.6;
        c += vec3(0.6, 0.85, 0.9)*exp(-(d - wave)/max(px*3.0, 0.05))*0.55 + vec3(0.25, 0.4, 0.4)*exp(-d/20.0)*0.4;
        // two rows of hills far away: they drift slower than the camera
        for (int i = 0; i < 2; i++) { float k = i == 0 ? 0.45 : 0.72, xl = x - uCam.x*(1.0 - k), f = floorG(xl)*(0.9 + 0.04*float(i)) - 10.0 + 12.0*sin(xl*0.021*(1.0 + float(i)) + float(i)*2.0) + 4.0*sin(xl*0.07 + float(i)); if (d > f) c = mix(c, c*0.7 + vec3(0.0, 0.01, 0.02), (0.3 + 0.15*float(i))*smoothstep(0.0, 2.0 + uCam.w*0.08, d - f)); }
        float f = floorG(x);
        if (d > f) { float sl = floorG(x + 0.5) - floorG(x - 0.5), t = (d - f)/sqrt(1.0 + sl*sl), z = x/${G.WW}.0; vec3 s = mix(vec3(0.86, 0.8, 0.62), vec3(0.6, 0.57, 0.5), smoothstep(0.18, 0.3, z)); s = mix(s, vec3(0.42, 0.38, 0.3), smoothstep(0.5, 0.6, z)); s = mix(s, vec3(0.22, 0.22, 0.26), smoothstep(0.76, 0.86, z));
          s *= 1.0 - 0.22*smoothstep(1.0, 3.0, abs(sl)); float n = vn(vec2(x, d)*1.7)*0.5 + vn(vec2(x, d)*6.0)*0.3 + vn(vec2(x*0.3, d*0.3))*0.4; s *= 0.78 + 0.3*n; s *= 1.0 - 0.55*smoothstep(0.0, 22.0, t); s += 0.1*exp(-t*2.5);
          float lit = 1.0 - 0.58*smoothstep(${D(25)}, ${D(215)}, d); c = mix(s*lit, waterAt(x, d), 0.22 + 0.25*smoothstep(${D(40)}, ${D(200)}, d)); } }
      gl_FragColor = vec4(c, 1.0); }` }));
bg.frustumCulled = false; bg.renderOrder = 0; scene.add(bg);

// ----- what stands on the seabed: one batch of stickers
const hash = (n) => { const s = Math.sin(n*127.1 + 3.7)*43758.5453; return s - Math.floor(s); };
function plantDecor() { const list = G.THINGS.map((t) => ({ a: DSHEET.at[t.k], x: t.x, y: t.y, w: t.w, h: t.h, sway: t.sway, ph: t.ph })).filter((d) => d.a);
  const n = list.length, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 1, 6); q.translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position);
  const A = new Float32Array(n*4), B = new Float32Array(n*4), C = new Float32Array(n*2); list.forEach((d, i) => { A.set([d.x, d.y, d.w, d.h], i*4); B.set([d.a.u, d.a.v, d.a.w, d.a.h], i*4); C.set([d.sway, d.ph], i*2); });
  g.setAttribute('iBox', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iUV', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iSway', new THREE.InstancedBufferAttribute(C, 2)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uTex: { value: DTEX } }, ...PRE,
    vertexShader: `attribute vec4 iBox; attribute vec4 iUV; attribute vec2 iSway; uniform float uT; varying vec2 vUv; varying float vD;
      void main(){ float sw = sin(uT*0.9 + iSway.y + position.y*2.0)*iSway.x*position.y*position.y*iBox.w; vec2 w = vec2(iBox.x + position.x*iBox.z + sw, -iBox.y + position.y*iBox.w); vUv = vec2(iUV.x + (position.x + 0.5)*iUV.z, iUV.y + (1.0 - position.y)*iUV.w); vD = iBox.y - position.y*iBox.w; gl_Position = projectionMatrix*viewMatrix*vec4(w, 0.0, 1.0); }`,
    fragmentShader: `precision highp float; uniform sampler2D uTex; varying vec2 vUv; varying float vD; void main(){ vec4 t = texture2D(uTex, vUv); float lit = 1.0 - 0.52*smoothstep(${D(25)}, ${D(215)}, vD); vec3 fog = vec3(0.03, 0.16, 0.3)*(1.0 - 0.6*smoothstep(${D(40)}, ${D(220)}, vD)); float fg = 0.2 + 0.14*smoothstep(${D(40)}, ${D(200)}, vD); gl_FragColor = vec4(mix(t.rgb*lit, fog*t.a, fg), t.a); }` }));
  m.frustumCulled = false; m.renderOrder = 1; scene.add(m); return n; }
const DECOR_N = plantDecor();

// ----- everything that swims: one batch, refilled every frame
const MAXD = 260, cg = new THREE.InstancedBufferGeometry(), cq = new THREE.PlaneGeometry(HALF*2, 2, 18, 4); cg.index = cq.index; cg.setAttribute('position', cq.attributes.position);
const cA = new Float32Array(MAXD*4), cB = new Float32Array(MAXD*4), cC = new Float32Array(MAXD*4), cD = new Float32Array(MAXD*4), cE = new Float32Array(MAXD*2), cF = new Float32Array(MAXD);
const ia = (arr) => { const a = new THREE.InstancedBufferAttribute(arr, 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
const aA = ia(cA), aB = ia(cB), aC = ia(cC), aD = ia(cD); cg.setAttribute('aPos', aA); cg.setAttribute('aUV', aB); cg.setAttribute('aFx', aC); cg.setAttribute('aTint', aD); const aE = new THREE.InstancedBufferAttribute(cE, 2); aE.setUsage(THREE.DynamicDrawUsage); cg.setAttribute('aGulp', aE); const aF = new THREE.InstancedBufferAttribute(cF, 1); aF.setUsage(THREE.DynamicDrawUsage); cg.setAttribute('aBend', aF); cg.instanceCount = 0;
const swimmers = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: { ...U, uTex: { value: TEX } }, ...PRE,
  // How each one swims is in aFx.y: a whole number for the way + the size of the stroke.
  //   0 up and down (whales, dolphins) · 1 side to side (fish, sharks, sea lizards): seen from the side that is a tail fin that narrows and
  //   widens and light running along the flank, with only a little rise and fall · 2 a squid's pulse · 3 does not bend · 4 rows with paddles
  //   Fish and whales also ripple their fins: the outer rows of the picture sway a little.
  // aPos: x, depth, length, angle · aUV: the sticker · aFx: tail phase, way + stroke, half height (in lengths), opacity · aTint: flash colour rgb + strength · aGulp: where along the body the swallowed lump is, and how big · aBend: how sharply the body curves into a turn (radians of arc per body length; the head leads, the tail follows the same curve)
  vertexShader: `attribute vec4 aPos; attribute vec4 aUV; attribute vec4 aFx; attribute vec4 aTint; attribute vec2 aGulp; attribute float aBend; varying vec2 vUv; varying float vD; varying float vA; varying vec4 vT; varying float vS;
    void main(){ float tail = 1.0 - smoothstep(-0.5, 0.2, position.x), ca = cos(aPos.w), sa = sin(aPos.w), fl = ca < 0.0 ? -1.0 : 1.0, way = floor(aFx.y + 0.001), amp = aFx.y - way;
      float up = step(way, 0.5), side = step(0.5, way)*step(way, 1.5), jet = step(1.5, way)*step(way, 2.5), oar = step(3.5, way), ph = aFx.x + position.x*6.5, wv = sin(ph);
      float x = position.x, y = position.y*aFx.z*(1.0 + aGulp.y*exp(-pow((position.x - aGulp.x)*8.0, 2.0)));
      x *= 1.0 - up*0.06*tail*(0.5 + 0.5*sin(aFx.x*2.0)); y += up*wv*amp*tail;
      x += side*tail*tail*amp*1.3*wv*wv; y += side*wv*amp*tail*0.34; vS = side*clamp(3.2*amp*tail*cos(ph), -0.2, 0.2);
      float edge = smoothstep(0.5, 1.0, abs(position.y)), mid = 1.0 - smoothstep(0.24, 0.44, position.x); x += (up + side)*edge*mid*(0.01 + amp*0.2)*sin(aFx.x*1.7 + position.x*11.0 + sign(position.y)*1.3);
      float arms = smoothstep(0.1, 0.5, position.x); y *= 1.0 + jet*(0.05*sin(aFx.x) + 0.3*arms*sin(aFx.x - 1.2)); x *= 1.0 + jet*0.03*sin(aFx.x - 0.6);
      y *= 1.0 + oar*edge*0.24*sin(aFx.x*0.8 + position.x*3.0); x += oar*edge*0.025*sin(aFx.x*0.8 + 1.0);
      float kb = -aBend*fl, th = kb*x; if (abs(kb) > 0.002) { float cx = sin(th)/kb, cy = (1.0 - cos(th))/kb; x = cx - y*sin(th); y = cy + y*cos(th); }
      vec2 l = vec2(x, y*fl)*aPos.z;
      vec2 w = vec2(aPos.x + l.x*ca + l.y*sa, -aPos.y - l.x*sa + l.y*ca); vUv = vec2(aUV.x + (position.x/${(HALF*2).toFixed(2)} + 0.5)*aUV.z, aUV.y + (0.5 - position.y*0.5)*aUV.w); vD = aPos.y; vA = aFx.w; vT = aTint; gl_Position = projectionMatrix*viewMatrix*vec4(w, 0.0, 1.0); }`,
  fragmentShader: `precision highp float; uniform sampler2D uTex; varying vec2 vUv; varying float vD; varying float vA; varying vec4 vT; varying float vS;
    void main(){ vec4 t = texture2D(uTex, vUv); t.rgb *= 1.0 + vS; float lit = 1.0 - 0.36*smoothstep(${D(30)}, ${D(220)}, vD); vec3 fog = vec3(0.03, 0.17, 0.32)*(1.0 - 0.6*smoothstep(${D(40)}, ${D(220)}, vD)); float fg = 0.1 + 0.1*smoothstep(${D(40)}, ${D(200)}, vD);
      vec3 c = mix(t.rgb*lit, fog*t.a, fg); c = mix(c, vT.rgb*t.a, vT.a); gl_FragColor = vec4(c, t.a)*vA; }` }));
swimmers.frustumCulled = false; swimmers.renderOrder = 3; scene.add(swimmers);

// ----- fishermen: the boats come with every look; here they are drawn, with their lines
const BST = new Map(), BV = [], LMAX = 16, lP = new Float32Array(LMAX*6), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lP, 3)); lg.setDrawRange(0, 0);
const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe6eef2, transparent: true, opacity: 0.6, depthTest: false, depthWrite: false })); lines.frustumCulled = false; lines.renderOrder = 2; scene.add(lines);
let baitHint = false;
function boats(n, dt) { let li = 0; const still = 0;
  for (const q of BST.values()) { const A = SHEET.at[q.art ? 'ship' : 'skiff'], bs = G.baitOf(q.len), v = BV[q.i] || (BV[q.i] = { st: q.st, sunk: -99 }); if (!A || n >= MAXD - 4) continue;
    if (q.st === 5 && v.st !== 5) v.sunk = T; if (q.st === 1 && v.st !== 1) tone(1500, 1900, 0.07, 0.12, 'square'); v.st = q.st;
    const bob = Math.sin(T*1.3 + q.i)*0.05, tilt = Math.sin(T*0.9 + q.i*2)*0.025, down = q.st === 5 ? (T - v.sunk)/4.5 : 0;
    if (down < 1) { cA.set([q.x, bob + down*down*q.len*1.3, q.len, (q.side > 0 ? 0 : Math.PI) + (tilt + down*1.4)*q.side], n*4); cB.set([A.u, A.v, A.w, A.h], n*4); cC.set([still, 3, A.box, 1 - down], n*4); cD.set([0, 0, 0, 0], n*4); cE[n*2] = 0; cE[n*2 + 1] = 0; n++; }
    if (q.st === 4 || q.st === 5) continue;
    const tx = q.x + q.side*q.len*0.54, ty = -q.len*0.3 + bob; let ex = tx, ey = q.deep - q.up;
    if (q.st === 3 || q.st === 6) { const mine = ME.base && !ME.base.role && ME.base.line > 0 && Math.abs(ME.base.lx - tx) < 1.5, r = mine ? null : ENT.get(q.who); if (mine) { ex = ME.sx + Math.cos(ME.sa)*ME.p.len*0.4; ey = ME.sy + Math.sin(ME.sa)*ME.p.len*0.4; } else if (r) { ex = r.x + Math.cos(r.a)*r.len*0.4; ey = r.y + Math.sin(r.a)*r.len*0.4; } else continue; }
    else { const H = SHEET.at.bait, sz = bs*(q.bait ? 0.75 + 0.1*q.bait : 0.8), sway = Math.sin(T*0.8 + q.i)*0.04*bs; ex += sway; if (H) { const bare = !q.bait; cA.set([ex, ey, sz*(q.st === 1 ? 1 + 0.12*Math.sin(T*40) : 1), 0], n*4); cB.set([bare ? H.u2 : H.u, bare ? H.v2 : H.v, H.w, H.h], n*4); cC.set([still, 3, H.box, 1], n*4); cD.set([1, 0.15, 0.1, q.st === 1 ? 0.4 + 0.35*Math.sin(T*40) : 0], n*4); cE[n*2] = 0; cE[n*2 + 1] = 0; n++; }
      if (!baitHint && q.bait && ME.shown && ME.base && !ME.base.role && Math.abs(ex - ME.sx) < VIEW.hw && Math.abs(ey - ME.sy) < VIEW.hh) { baitHint = true; hint(q.man ? 'Наживка рыбака-игрока. Куснул — уходи: он подсекает сам, когда решит' : 'Наживка на крючке — очень сытная. Куснул — сразу отплывай: рыбак подсекает! Вернись после рывка', 7); } ey -= sz*0.5; }
    if (li < LMAX) { lP.set([tx, -ty, 0, ex, -ey, 0], li*6); li++; } }
  lg.setDrawRange(0, li*2); lg.attributes.position.needsUpdate = true; return n; }

// ----- bubbles and the dust of the sea
const PN = 420, pP = new Float32Array(PN*3), pS = new Float32Array(PN*2), PT = [], pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pg.setAttribute('aS', new THREE.BufferAttribute(pS, 2));
for (let i = 0; i < PN; i++) PT.push({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, s: 0, k: 0 });
const dots = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
  vertexShader: `attribute vec2 aS; uniform float uPx; varying vec2 vS; void main(){ vS = aS; gl_PointSize = max(1.5, position.z*uPx); gl_Position = projectionMatrix*viewMatrix*vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `precision mediump float; varying vec2 vS; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; if (d > 1.0) discard; float a = vS.y > 0.5 ? (1.0 - d)*0.6 : (smoothstep(0.55, 0.9, d)*0.7 + 0.12)*(1.0 - smoothstep(0.9, 1.0, d)) + (1.0 - smoothstep(0.0, 0.25, length(gl_PointCoord - vec2(0.33, 0.33))*2.0))*0.6; gl_FragColor = vec4(0.86, 0.96, 1.0, a*vS.x); }` }));
dots.frustumCulled = false; dots.renderOrder = 4; scene.add(dots); let pNext = 0;
// kind 0: a bubble (rises), 1: a speck (drifts)
function puff(x, y, n, size, kind = 0, spread = 1) { for (let i = 0; i < n; i++) { const p = PT[pNext]; pNext = (pNext + 1) % (PN - 90); p.life = p.max = 0.5 + Math.random()*0.9; p.x = x + (Math.random() - 0.5)*size*spread; p.y = y + (Math.random() - 0.5)*size*spread; p.vx = (Math.random() - 0.5)*size*1.6; p.vy = kind ? (Math.random() - 0.5)*size : -size*(1.2 + Math.random()*2); p.s = size*(0.12 + Math.random()*0.22); p.k = kind; } }
function dotsStep(dt) { const span = VIEW.hh*2.4; for (let i = PN - 90; i < PN; i++) { const p = PT[i]; if (p.life <= 0 || Math.abs(p.x - VIEW.x) > VIEW.hw*1.3 + 1 || Math.abs(p.y - VIEW.y) > VIEW.hh*1.3 + 1) { p.life = p.max = 1e9; p.x = VIEW.x + (Math.random() - 0.5)*VIEW.hw*2.6; p.y = VIEW.y + (Math.random() - 0.5)*span; p.vx = -0.15 - Math.random()*0.2; p.vy = 0.05 + Math.random()*0.1; p.s = VIEW.hh*(0.006 + Math.random()*0.012); p.k = 1; } }
  for (let i = 0; i < PN; i++) { const p = PT[i]; if (p.life > 0) { p.life -= dt; p.x += p.vx*dt; p.y += p.vy*dt; if (!p.k && p.y < 0.1) p.life = 0; if (i < PN - 90) { p.vx *= 1 - dt*1.5; } } const on = p.life > 0; pP[i*3] = p.x; pP[i*3 + 1] = -p.y; pP[i*3 + 2] = on ? p.s : 0; pS[i*2] = on ? (i < PN - 90 ? clamp(p.life/p.max*2, 0, 1) : 0.5) : 0; pS[i*2 + 1] = p.k; }
  pg.attributes.position.needsUpdate = true; pg.attributes.aS.needsUpdate = true; dots.material.uniforms.uPx.value = window.innerHeight*DPR/(VIEW.hh*2); }

// ---------- sound: all of it is made here, nothing is downloaded
let AC = null, MUTE = store.get('gl_mute') === '1';
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f0, f1, t, vol, type = 'sine', when = 0) { const a = AC; if (!a || MUTE) return; const o = a.createOscillator(), g = a.createGain(), T = a.currentTime + when; o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + t); g.gain.setValueAtTime(vol, T); g.gain.exponentialRampToValueAtTime(0.001, T + t); o.connect(g).connect(a.destination); o.start(T); o.stop(T + t + 0.02); }
function noise(t, vol, f0, f1) { const a = AC; if (!a || MUTE) return; const n = Math.floor(a.sampleRate*t), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random()*2 - 1)*(1 - i/n); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, a.currentTime); f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + t); g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start(); }
const SFX = { bite(big) { noise(0.09, 0.5, big ? 900 : 2200, 300); tone(big ? 160 : 320, big ? 70 : 140, 0.09, 0.25, 'triangle'); }, hurt() { noise(0.25, 0.6, 600, 80); tone(140, 50, 0.3, 0.4, 'sawtooth'); }, sting() { tone(900, 300, 0.2, 0.2, 'square'); }, grow() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.22, 0.22, 'triangle', i*0.09)); }, dash() { noise(0.2, 0.25, 500, 2500); }, gulp(big) { tone(big ? 170 : 300, big ? 60 : 110, big ? 0.16 : 0.1, 0.2, 'sine'); }, over() { [330, 262, 196, 131].forEach((f, i) => tone(f, f*0.97, 0.3, 0.25, 'sine', i*0.16)); } };

// ---------- the line to the ocean. Either kind hands over the same packed looks and takes the same orders.
let LINK = null, CLK = G.playClock(), SEQ = 0;
const ENT = new Map(), ROSTER = new Map();
const ME = { dp: '', gulpT: 0, gulpS: 0, hooked: false, btnLab: 'РЫВОК', base: null, tick: 0, fresh: false, p: { x: 0, y: 0, a: 0, v: 0, len: 0.5, dash: 1, stun: 0, rest: 0, kx: 0, ky: 0, dashing: false }, sx: 0, sy: 0, sa: 0, ex: 0, ey: 0, log: [], phase: 0, open: 0, id: 0, stage: -1, zone: -1, hp: 3, flash: 0, deadAt: 0, shown: false };
const SAVE = 'gl_run', WEEK = 7*24*3600*1000;
function saved() { try { const v = JSON.parse(store.get(SAVE) || 'null'); return v && Date.now() - v.at < WEEK && v.stage >= 0 && v.stage < G.STAGES.length && (v.stage > 0 || v.mass > G.STAGE_LEN[0]**2 + 0.001) ? v : null; } catch (e) { return null; } }
const SAVEF = 'gl_fisher';
function savedF() { try { const v = JSON.parse(store.get(SAVEF) || 'null'); return v && Date.now() - v.at < WEEK && v.tier >= 0 && v.tier < G.TACKLE.length && (v.tier > 0 || v.cm > 0) ? v : null; } catch (e) { return null; } }
function localLink(role) { const O = new G.Ocean(), p = O.join('me', NAME, role ? 1 : 0); let acc = 0; ME.id = p.id;
  if (role) { const was = savedF(); if (was) { p.cm = +was.cm || 0; O.sail(p, was.tier); p.score = was.score | 0; p.caught = p.eaten = was.caught | 0; }
    const keep = () => store.set(SAVEF, JSON.stringify({ at: Date.now(), tier: p.alive ? p.tier : Math.max(0, p.tier - 1), cm: p.alive ? p.cm : G.TACKLE[Math.max(0, p.tier - 1)].need, score: p.score, caught: p.caught })); keepLocal = keep;
    return { kind: 'local', lead: 0, rtt: 0, O, p, step(dt, now) { acc = Math.min(acc + dt, 0.25); while (acc >= G.TICK) { acc -= G.TICK; O.step(); if (O.tick % 2 === 0 || p.ev.length) onLook(O.look(p), now); if (O.tick % 20 === 0) onRoster(O.roster()); if (O.tick % 40 === 0) keep(); } },
      order(seq, ax, ay, dash, lag) { O.order(p, seq, ax, ay, dash, lag, VIEW.asp); }, again() { const t = Math.max(0, p.tier - 1); p.cm = G.TACKLE[t].need; O.sail(p, t); keep(); }, close() { keep(); keepLocal = null; } }; }
  const was = saved(); if (was) { O.rise(p, was.stage); p.mass = clamp(+was.mass || 0, p.mass, G.MAX_LEN**2); if (was.stage < G.STAGES.length - 1) p.mass = Math.min(p.mass, G.STAGE_LEN[was.stage + 1]**2*0.999); p.len = Math.sqrt(p.mass); p.score = was.score | 0; p.eaten = was.eaten | 0; p.best = Math.max(p.stage, was.best | 0); }
  const keep = () => store.set(SAVE, JSON.stringify({ at: Date.now(), stage: p.alive ? p.stage : Math.max(0, p.stage - 1), mass: p.alive ? p.mass : 0, score: p.score, eaten: p.eaten, best: p.best })); keepLocal = keep;
  return { kind: 'local', lead: 0, rtt: 0, O, p, step(dt, now) { acc = Math.min(acc + dt, 0.25); while (acc >= G.TICK) { acc -= G.TICK; O.step(); if (O.tick % 2 === 0 || p.ev.length) onLook(O.look(p), now); if (O.tick % 20 === 0) onRoster(O.roster()); if (O.tick % 40 === 0) keep(); } },
    order(seq, ax, ay, dash, lag) { O.order(p, seq, ax, ay, dash, lag, VIEW.asp); }, again() { O.rise(p, Math.max(0, p.stage - 1)); keep(); }, close() { keep(); keepLocal = null; } }; }
let keepLocal = null; for (const ev of ['pagehide', 'visibilitychange']) window.addEventListener(ev, () => { if (keepLocal) keepLocal(); });
function netLink(onFail, role) { const proto = location.protocol === 'https:' ? 'wss:' : 'ws:', init = TG ? TG.initData : 'guest:' + (store.get('gl_guest') || (() => { const g = Math.random().toString(36).slice(2, 10); store.set('gl_guest', g); return g; })()) + ':' + NAME;
  const L = { kind: 'net', lead: 2, rtt: 120, rA: 1e9, rB: 1e9, rT: 0, ok: false, ws: null, pingT: 0, step(dt, now) { if (L.ok && now - L.pingT > 1500) { L.pingT = now; L.send({ t: 'p', c: now }); } },
    send(m) { if (L.ws && L.ws.readyState === 1) L.ws.send(JSON.stringify(m)); }, order(seq, ax, ay, dash, lag) { L.send({ t: 'o', s: seq, x: Math.round(ax*100), y: Math.round(ay*100), d: dash ? 1 : 0, l: lag, a: Math.round(VIEW.asp*100) }); }, again() { L.send({ t: 'again' }); }, close() { L.dead = true; try { L.ws.close(); } catch (e) {} } };
  let ws; try { ws = new WebSocket(proto + '//' + location.host + '/ws?init=' + encodeURIComponent(init) + (role ? '&role=1' : '')); } catch (e) { setTimeout(() => onFail('нет связи'), 0); return L; } ws.binaryType = 'arraybuffer'; L.ws = ws; const timer = setTimeout(() => { if (!L.ok && !L.dead) { L.dead = true; try { ws.close(); } catch (e) {} onFail('сервер не отвечает'); } }, 6000);
  ws.onmessage = (e) => { const now = performance.now(); if (typeof e.data !== 'string') return onLook(e.data, now); let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m.t === 'hi') { L.ok = true; clearTimeout(timer); ME.id = m.id; if (m.v !== G.VERSION) { $('net').textContent = 'Вышла новая версия — обнови страницу'; } L.onOpen && L.onOpen(); } else if (m.t === 'r') onRoster(m.p); else if (m.t === 'q') { const r = now - m.c; if (now - L.rT > 6000) { L.rT = now; L.rB = L.rA; L.rA = 1e9; } if (r < L.rA) L.rA = r; L.rtt = Math.min(L.rA, L.rB); L.lead = clamp(L.rtt/G.TICK_MS + 0.5, 0.5, 10); } else if (m.t === 'no') { L.dead = true; clearTimeout(timer); onFail(m.why || 'не пустили'); } };
  ws.onclose = () => { clearTimeout(timer); if (!L.dead) { L.dead = true; onFail(L.ok ? 'связь оборвалась' : 'нет связи'); } }; return L; }
function onRoster(list) { ROSTER.clear(); for (const r of list) ROSTER.set(r[0], { name: r[1], stage: r[2], score: r[3], x: r[4], y: r[5], alive: r[6], role: r[7] || 0 }); }
function onLook(buf, now) { const s = G.unpack(buf); if (CLK.off == null || s.tick < ME.tick - 40) { CLK = G.playClock(); ENT.clear(); } G.clockHeard(CLK, s.tick, now); if (s.tick < ME.tick) return;
  happen(s); ME.base = s.me; ME.tick = s.tick; ME.fresh = true; BST.clear(); for (const q of s.boats) BST.set(q.i, q);
  for (const e of s.ents) { let r = ENT.get(e.id); if (!r) { r = { id: e.id, h: [], phase: Math.random()*6, born: now, sp: e.sp, fl: e.fl, x: e.x, y: e.y, a: e.a, len: e.len, open: 0 }; ENT.set(e.id, r); } r.sp = e.sp; r.fl = e.fl; r.k = e.k; r.seen = s.tick; r.h.push({ t: s.tick, x: e.x, y: e.y, a: e.a, len: e.len }); if (r.h.length > 6) r.h.shift(); }
  for (const [id, r] of ENT) if (r.seen !== s.tick) { ENT.delete(id); if (now - r.born < 400 || Math.abs(r.x - VIEW.x) > VIEW.hw*1.1 || Math.abs(r.y - VIEW.y) > VIEW.hh*1.1) continue; let by = null, bd = 1e9; for (const e of ENT.values()) { if (e.seen !== s.tick || !(e.fl & 1) || e.len*G.EAT < r.len) continue; const d = Math.hypot(e.x + Math.cos(e.a)*e.len*0.4 - r.x, e.y + Math.sin(e.a)*e.len*0.4 - r.y); if (d < e.len*0.6 + r.len*0.4 && d < bd) { bd = d; by = e; } } if (by) swallow(r, by); } }

// ---------- what has just happened to me
// A caught creature does not vanish: it is sucked to the mouth, goes in, and a lump runs down the eater's body.
const BITS = [], GULP = 0.42;
function swallow(r, by) { if (BITS.length >= 40) return; const el = by === ME ? ME.p.len : by.len, k = clamp(r.len/Math.max(0.05, el), 0.05, 0.8); BITS.push({ by, sp: r.sp, len: r.len, x0: r.x, y0: r.y, a0: r.a, phase: r.phase || 0, t: 0, dur: 0.24 + 0.42*k, k, done: false }); if (by === ME) ME.open = Math.max(ME.open, (0.24 + 0.42*k)*0.7); }
function bits(n, dt, mine) { for (let i = BITS.length - 1; i >= 0; i--) { const m = BITS[i]; if ((m.by === ME) !== mine) continue; const e = m.by, gone = mine ? !(ME.base && ME.base.alive) : ENT.get(e.id) !== e; m.t += dt; const u = m.t/m.dur; if (gone || u >= 1 || n >= MAXD - 2) { BITS.splice(i, 1); continue; }
    const ex = mine ? ME.sx : e.x, ey = mine ? ME.sy : e.y, ea = mine ? ME.sa : e.a, el = mine ? ME.p.len : e.len, ca = Math.cos(ea), sa = Math.sin(ea), tx = ex + ca*el*0.47, ty = ey + sa*el*0.47, hx = ex + ca*el*0.1, hy = ey + sa*el*0.1, a = AT[m.sp]; if (!a) { BITS.splice(i, 1); continue; }
    let x, y, sc = 1, al = 1, hs = 1; if (u < 0.45) { let k = u/0.45; k = k*k*(3 - 2*k); x = lerp(m.x0, tx, k); y = lerp(m.y0, ty, k); } else { const k = (u - 0.45)/0.55; x = lerp(tx, hx, k); y = lerp(ty, hy, k); sc = 1 - 0.55*k; al = 1 - clamp((k - 0.5)/0.5, 0, 1); const eb = (AT[mine ? G.STAGES[ME.base.stage] : e.sp] || a).box; hs = lerp(1, Math.min(1, eb*el*0.6/(a.box*m.len*sc)), Math.min(1, k*3)); }
    const to = Math.cos(m.a0 - ea) >= 0 ? ea : ea + Math.PI, ang = m.a0 + wrapA(to - m.a0)*Math.min(1, u/0.4); m.phase += dt*beat(m.len, 99)*1.6;
    if (!m.done && u >= 0.7) { m.done = true; const big = m.k > 0.4; puff(tx, ty, big ? 7 : 2, el*0.3); if (big) puff(tx, ty, 5, el*0.3, 1, 1.4); const s = clamp(0.12 + m.k*0.5, 0.12, 0.45); if (mine) { SFX.gulp(el > 4); ME.gulpT = GULP; ME.gulpS = Math.max(ME.gulpT > 0 ? ME.gulpS || 0 : 0, s); } else { e.gulpT = GULP; e.gulpS = s; } }
    cA.set([x, y, m.len*sc, ang], n*4); cB.set([a.u, a.v, a.w, a.h], n*4); cC.set([m.phase, WAY[m.sp] + (WAY[m.sp] === 3 ? 0 : 0.075*hs), a.box*hs, al], n*4); cD.set([0, 0, 0, 0], n*4); cE[n*2] = 0; cE[n*2 + 1] = 0; n++; } return n; }
// the lump: it starts behind the head and runs towards the belly, swelling and settling
function lump(o, dt, n) { if (o.gulpT > 0) { o.gulpT -= dt; const k = 1 - Math.max(0, o.gulpT)/GULP; cE[n*2] = 0.3 - 0.4*k; cE[n*2 + 1] = (o.gulpS || 0.15)*Math.sin(Math.PI*Math.min(1, k)); } else { cE[n*2] = 0; cE[n*2 + 1] = 0; } }
let RUN = false, shake = 0, toastT = 0, hintT = 0, comboT = 0, best = { stage: +(store.get('gl_stage') || 0), score: +(store.get('gl_score') || 0) }, lastScore = 0, killer = '';
function thumb(cv, sp, open) { const c = cv.getContext('2d'), a = AT[sp]; c.clearRect(0, 0, cv.width, cv.height); if (!a) return; const W = SHEET.canvas.width, H = SHEET.canvas.height, sw = a.w*W, sh = a.h*H, k = Math.min(cv.width/sw, cv.height/sh); c.drawImage(SHEET.canvas, (open ? a.u2 : a.u)*W, (open ? a.v2 : a.v)*H, sw, sh, (cv.width - sw*k)/2, (cv.height - sh*k)/2, sw*k, sh*k); }
function toast(html, t = 2.4) { const el = $('toast'); el.innerHTML = html; el.classList.add('on'); toastT = t; return el; }
function hint(text, t = 5) { const el = $('hint'); el.textContent = text; el.classList.add('on'); hintT = t; }
function pop(x, y, text, col) { const el = document.createElement('div'); el.className = 'pop'; el.textContent = text; if (col) el.style.color = col; const sx = ((x - VIEW.x)/VIEW.hw*0.5 + 0.5)*innerWidth, sy = ((y - VIEW.y)/VIEW.hh*0.5 + 0.5)*innerHeight; el.style.left = sx + 'px'; el.style.top = sy + 'px'; $('tags').appendChild(el); requestAnimationFrame(() => { el.style.transform = 'translate(-50%, -260%)'; el.style.opacity = '0'; }); setTimeout(() => el.remove(), 750); }
const nameOf = (id) => { const r = ROSTER.get(id); return r ? r.name : 'игрок'; };
function happenF(s) { for (const e of s.ev) { const b = s.me, x = b.x, y = b.y;
    if (e[0] === 10) { puff(x, y, 4, 0.5, 1, 1.2); tone(900, 1300, 0.08, 0.22, 'triangle'); setTimeout(() => tone(1100, 1500, 0.07, 0.2, 'triangle'), 90); pop(x, y - 0.6, e[3] ? 'клюёт игрок!' : 'клюёт!'); if (TG && TG.HapticFeedback) try { TG.HapticFeedback.impactOccurred('light'); } catch (z) {} }
    else if (e[0] === 11) { if (e[1] === 0) { hint('Мимо. Секунду удочка не слушается — наживка без присмотра', 2.6); noise(0.12, 0.25, 2200, 900); } else if (e[1] === 1) { hint('Есть! Держи кнопку — тяни к лодке', 3); SFX.bite(false); shake = Math.max(shake, 0.3); } else if (e[1] === 2) { toast('Игрок на крючке!<small>' + nameOf(e[2]) + '</small>', 2.4); SFX.sting(); shake = Math.max(shake, 0.5); } else { toast('Леска лопнула<small>рыба слишком велика для этой снасти</small>', 2.6); tone(1200, 200, 0.12, 0.25, 'sawtooth'); } }
    else if (e[0] === 12) { const S = G.SPECIES[e[3]]; toast((e[1] ? 'Поймал игрока!' : 'Поймал!') + '<small>' + (e[1] ? nameOf(e[2]) + ' — ' : '') + (S ? S.ru : 'рыба') + '</small>', 2.4); tone(520, 780, 0.12, 0.25, 'triangle'); setTimeout(() => tone(780, 1040, 0.16, 0.25, 'triangle'), 110); puff(x, y, 8, 1); }
    else if (e[0] === 13) { const K = G.TACKLE[e[1]]; toast('Новая снасть: ' + K.ru + '<small>держит рыбу до ' + K.hold + ' м</small>', 3.2); tone(520, 1040, 0.3, 0.25, 'triangle'); }
    else if (e[0] === 9) { toast(e[1] === 3 ? 'Ушла!<small>вытянула всю леску — мотай, пока не поздно</small>' : e[1] === 4 ? 'Улов съели<small>кто-то оказался быстрее</small>' : e[2] ? 'Леска лопнула<small>не тяни, когда рыба рвётся</small>' : 'Сорвалась', 2.4); tone(1200, 200, 0.12, 0.25, 'sawtooth'); }
    else if (e[0] === 7) { shake = Math.max(shake, 0.7); noise(0.3, 0.7, 900, 120); tone(110, 50, 0.25, 0.3, 'square'); ME.flash = 0.4; $('vig').style.opacity = 0.7; setTimeout(() => { $('vig').style.opacity = 0; }, 260); if (e[1] > 0) hint('Лодку грызёт ' + nameOf(e[2]) + '! Уводи её', 3); }
    else if (e[0] === 4) { ME.killSp = 253; killer = nameOf(e[2]); ME.deadAt = performance.now(); SFX.over(); } } }
function happen(s) { if (s.me.role) return happenF(s); for (const e of s.ev) { const who = ENT.get(e[2]);
    if (e[0] === 1) { const x = who ? who.x : ME.sx, y = who ? who.y : ME.sy, big = who && who.len > ME.p.len*0.45; if (who) swallow(who, ME); else { puff(x, y, 4, ME.p.len*0.5); ME.open = Math.max(ME.open, 0.22); } pop(x, y, '+' + e[3]); SFX.bite(ME.p.len > 4); if (big) shake = Math.max(shake, 0.25); if (e[1] >= 3) { const c = $('combo'); c.textContent = 'x' + e[1]; c.classList.add('on'); comboT = 1.2; } if (who) ENT.delete(e[2]); }
    else if (e[0] === 2) { ME.flash = 0.5; shake = 0.7; const th = e[1] >= 3 ? G.THINGS[e[3]] : null; if (th) puff(th.x, th.y - th.h*0.6, 8, Math.max(0.5, ME.p.len*0.5));
      if (e[1] === 1 || e[1] === 5 || e[1] === 6) { SFX.sting(); hint(e[1] === 1 ? 'Медуза жжётся! Её можно есть, только когда вырастешь' : 'Актиния жалит всех, кроме рыбы-клоуна — ему она дом. Кораллы и водоросли безопасны', 3.5); } else { SFX.hurt(); if (e[1] === 3) hint('Морской ёж! Не задевай иглы', 3); if (e[1] === 4) hint('Червь-боббит прячется в песке и хватает тех, кто проплывает над ним', 4); if (e[1] === 0 && ME.p.len < 2.5) hint('Спрячься в кораллах или водорослях — хищник тебя потеряет', 4); $('vig').style.opacity = 0.85; setTimeout(() => { $('vig').style.opacity = 0; }, 260); } if (TG && TG.HapticFeedback) try { TG.HapticFeedback.impactOccurred('heavy'); } catch (x) {} }
    else if (e[0] === 3) { const S = G.SPECIES[G.STAGES[e[1]]]; const el = toast('<canvas width="300" height="152"></canvas>Ты теперь — ' + S.ru + '!<small>ступень ' + (e[1] + 1) + ' из ' + G.STAGES.length + '</small>', 3); thumb(el.querySelector('canvas'), S.i, false); SFX.grow(); puff(ME.sx, ME.sy, 26, ME.p.len*1.6); if (TG && TG.HapticFeedback) try { TG.HapticFeedback.notificationOccurred('success'); } catch (x) {} }
    else if (e[0] === 4) { const S = G.SPECIES[e[3]] || { ru: e[3] === 250 ? 'морской ёж' : e[3] === 251 ? 'червь-боббит' : e[3] === 252 ? 'рыбак' : 'кто-то' }, pl = e[1] ? ROSTER.get(e[2]) : null; killer = pl ? pl.name + ' (' + S.ru + ')' : S.ru; ME.killSp = e[3]; ME.deadAt = performance.now(); SFX.over(); }
    else if (e[0] === 6) { const mx = ME.sx + Math.cos(ME.sa)*ME.p.len*0.4, my = ME.sy + Math.sin(ME.sa)*ME.p.len*0.4; puff(mx, my, 5, Math.max(0.3, ME.p.len*0.3), 1, 1.4); ME.open = Math.max(ME.open, 0.2); if (!e[1]) hint('Наживка съедена! Рыбак насадит новую', 3); else if (e[1] === 2) hint('Уходи от крючка — сейчас подсекут! Потом вернись за следующим куском', 4); }
    else if (e[0] === 7) { const B = BST.get(e[2]); shake = Math.max(shake, 0.6); if (B) { puff(B.x, 0.3, 12, B.len*0.5); puff(B.x, 0.2, 10, B.len*0.4, 1, 1.6); } noise(0.3, 0.7, 900, 120); tone(110, 50, 0.25, 0.3, 'square'); if (!e[1] && B) toast(B.art ? 'Судно потоплено!<small>' + (B.man ? 'рыбак-игрок за бортом' : 'команда за бортом') + '</small>' : 'Лодка потоплена!<small>рыбак за бортом</small>', 2.6); else hint('Ещё укус — и пойдёт ко дну', 2); }
    else if (e[0] === 8) { SFX.sting(); ME.flash = 0.45; shake = Math.max(shake, 0.6); $('vig').style.opacity = 0.7; setTimeout(() => { $('vig').style.opacity = 0; }, 260); if (TG && TG.HapticFeedback) try { TG.HapticFeedback.impactOccurred('heavy'); } catch (x) {} }
    else if (e[0] === 9) { toast(e[1] === 1 ? 'Леска лопнула!<small>ты слишком велик для этой снасти</small>' : e[1] === 2 ? 'Свободен!<small>лодка пошла ко дну</small>' : 'Леска лопнула!<small>ты свободен</small>', 2.2); tone(1200, 200, 0.12, 0.25, 'sawtooth'); noise(0.1, 0.4, 3000, 800); }
    else if (e[0] === 5) { const pl = ROSTER.get(e[2]); toast('Ты съел игрока' + (pl ? ' ' + pl.name : '') + '!', 2.2); } } }

// ---------- fingers
const MOUSE = Q.get('mouse') === '1';
const CTL = { ax: 0, ay: 0, dash: false, id: -1, ox: 0, oy: 0, keys: {}, mouse: false, mx: -1, my: -1, md: false, sentAt: 0, last: '' };
const pad = $('pad'), stick = $('stick'), knob = $('knob');
pad.addEventListener('pointerdown', (e) => { audio(); if (e.target.closest('#bDash')) return; if (e.pointerType === 'mouse') { if (MOUSE) { CTL.mouse = true; CTL.mx = e.clientX; CTL.my = e.clientY; CTL.md = true; } return; } CTL.mouse = false; if (CTL.id !== -1) return; CTL.id = e.pointerId; CTL.ox = e.clientX; CTL.oy = e.clientY; CTL.mouse = e.pointerType === 'mouse'; if (!CTL.mouse) { stick.classList.remove('hide'); stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; knob.style.transform = ''; } else aim(e); try { pad.setPointerCapture(e.pointerId); } catch (x) {} });
function aim(e) { if (CTL.mouse) { const dx = e.clientX - innerWidth/2, dy = e.clientY - innerHeight/2, m = Math.hypot(dx, dy), k = Math.min(1, m/(Math.min(innerWidth, innerHeight)*0.22)); CTL.ax = m ? dx/m*k : 0; CTL.ay = m ? dy/m*k : 0; return; }
  let dx = e.clientX - CTL.ox, dy = e.clientY - CTL.oy; const m = Math.hypot(dx, dy), Rr = 48; if (m > Rr) { CTL.ox += dx*(1 - Rr/m)*0.6; CTL.oy += dy*(1 - Rr/m)*0.6; stick.style.left = CTL.ox + 'px'; stick.style.top = CTL.oy + 'px'; dx = e.clientX - CTL.ox; dy = e.clientY - CTL.oy; } const mm = Math.hypot(dx, dy), k = Math.min(1, mm/Rr); CTL.ax = mm > 4 ? dx/mm*k : 0; CTL.ay = mm > 4 ? dy/mm*k : 0; knob.style.transform = 'translate(' + clamp(dx, -Rr, Rr) + 'px,' + clamp(dy, -Rr, Rr) + 'px)'; }
pad.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { if (MOUSE) { CTL.mouse = true; CTL.mx = e.clientX; CTL.my = e.clientY; } return; } if (e.pointerId === CTL.id) aim(e); });
window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') CTL.md = false; }); document.addEventListener('mouseleave', () => { CTL.mx = -1; });
const up = (e) => { if (e.pointerType === 'mouse') { CTL.md = false; return; } if (e.pointerId !== CTL.id) return; CTL.id = -1; CTL.ax = CTL.ay = 0; stick.classList.add('hide'); };
pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
const bDash = $('bDash'); bDash.addEventListener('pointerdown', (e) => { audio(); e.preventDefault(); CTL.dash = true; try { bDash.setPointerCapture(e.pointerId); } catch (x) {} }); for (const ev of ['pointerup', 'pointercancel']) bDash.addEventListener(ev, () => { CTL.dash = false; });
window.addEventListener('keydown', (e) => { CTL.keys[e.code] = true; if (RUN && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault(); }); window.addEventListener('keyup', (e) => { CTL.keys[e.code] = false; if (RUN && e.code === 'Space') e.preventDefault(); });
window.addEventListener('contextmenu', (e) => e.preventDefault());
// You choose where to swim; the game helps the mouth to land. If something you can swallow is close and roughly ahead,
// The heading is bent towards a catch only when the mouth is right next to it: closer than about half a body length. From
// further away the fish goes exactly where it is told. The nearer the catch, the stronger the pull.
function assist(ax, ay, keyed) { const m = Math.hypot(ax, ay); if (m < 0.3 || !ME.shown) return [ax, ay]; const L = ME.p.len, dir = Math.atan2(ay, ax), reach = L*0.55, cone = keyed ? 0.85 : 0.45, mx = ME.sx + Math.cos(ME.sa)*L*0.36, my = ME.sy + Math.sin(ME.sa)*L*0.36; let best = null, bs = 1e9, bg = 0;
  for (const r of ENT.values()) { if ((r.fl & 4) || !G.canEat(L, r.sp, r.len, r.fl & 2)) continue; const gap = Math.hypot(r.x - mx, r.y - my) - r.len*0.4; if (gap > reach) continue; const dx = r.x - ME.sx, dy = r.y - ME.sy, da = Math.abs(wrapA(Math.atan2(dy, dx) - dir)); if (da > cone) continue; const sc = da*1.5 + Math.max(0, gap)/reach - Math.min(0.4, r.len/L*0.4); if (sc < bs) { bs = sc; best = r; bg = gap; } }
  if (!best) return [ax, ay]; const d = Math.hypot(best.x - ME.sx, best.y - ME.sy), t = Math.min(0.35, d/Math.max(1, ME.p.v)), tx = best.x + Math.cos(best.a)*(best.sp1 || 0)*t, ty = best.y + Math.sin(best.a)*(best.sp1 || 0)*t, pull = 0.3 + 0.55*clamp(1 - bg/reach, 0, 1), na = dir + wrapA(Math.atan2(ty - ME.sy, tx - ME.sx) - dir)*pull; return [Math.cos(na)*m, Math.sin(na)*m]; }
function orders(now) { let ax = CTL.ax, ay = CTL.ay, dash = CTL.dash;
  if (CTL.mouse) { ax = ay = 0; if (CTL.mx >= 0 && ME.shown) { const fx = ((ME.sx - VIEW.x)/VIEW.hw*0.5 + 0.5)*innerWidth, fy = ((ME.sy - VIEW.y)/VIEW.hh*0.5 + 0.5)*innerHeight, dx = CTL.mx - fx, dy = CTL.my - fy, m = Math.hypot(dx, dy), full = Math.min(innerWidth, innerHeight)*0.16, dead = Math.max(10, innerHeight/(VIEW.hh*2)*ME.p.len*0.35); if (m > dead) { const k = Math.min(1, (m - dead)/full); ax = dx/m*k; ay = dy/m*k; } } dash = dash || CTL.md; }
  const K = CTL.keys, kx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), ky = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0); if (kx || ky) { const m = Math.hypot(kx, ky); ax = kx/m; ay = ky/m; } if (K.Space || K.ShiftLeft || K.ShiftRight || K.KeyJ) dash = true;
  if (!(ME.base && ME.base.role)) [ax, ay] = assist(ax, ay, !!(kx || ky));
  const key = Math.round(ax*20) + ',' + Math.round(ay*20) + ',' + (dash ? 1 : 0); if (key !== CTL.last || now - CTL.sentAt > 120) { if (key !== CTL.last && now - CTL.sentAt < 45) return; CTL.last = key; CTL.sentAt = now; SEQ = (SEQ + 1) & 65535; ME.log.push({ t: now, ax, ay, dash }); if (ME.log.length > 80) ME.log.shift();
    LINK.order(SEQ, ax, ay, dash, clamp(Math.round(CLK.depth + LINK.lead), 0, 7)); } }

// my own fish does not wait for the server: from the last word about it, it is moved on by my own orders up to this very moment
const TMP = {};
function predict(now, dt) { const b = ME.base, p = ME.p; if (!b || CLK.off == null) return; if (b.role) { const k = Math.min(1, dt*12); p.len = b.len; p.v = 0; p.dashing = false; ME.sx = ME.shown ? lerp(ME.sx, b.x, k) : b.x; ME.sy = ME.shown ? lerp(ME.sy, b.y, k) : b.y; ME.sa = 0; ME.shown = true; ME.fresh = false; return; } const baseAt = CLK.off + ME.tick*G.TICK_MS, f = clamp((now - baseAt)/G.TICK_MS + LINK.lead, 0, 14), n = Math.floor(f), log = ME.log;
  p.x = b.x; p.y = b.y; p.a = b.a; p.v = b.v; p.len = b.len; p.dash = b.dash; p.stun = b.stun; p.rest = b.rest; p.kx = b.kx; p.ky = b.ky; p.dashing = b.dashing; p.line = b.line; p.lx = b.lx; p.ly = b.ly;
  while (log.length > 1 && (log[1].t - baseAt)/G.TICK_MS + LINK.lead <= 0) log.shift(); let li = 0, inp = log[0] || CTL, px = p.x, py = p.y, pa = p.a;
  if (b.alive) for (let i = 0; i <= n; i++) { while (li + 1 < log.length && (log[li + 1].t - baseAt)/G.TICK_MS + LINK.lead <= i) li++; inp = log[li] || inp; px = p.x; py = p.y; pa = p.a; G.swim(p, inp, G.TICK); }
  const k = f - n, x = lerp(px, p.x, k), y = lerp(py, p.y, k), a = pa + wrapA(p.a - pa)*k;
  if (ME.fresh) { ME.fresh = false; if (ME.shown) { ME.ex = ME.sx - x; ME.ey = ME.sy - y; if (Math.hypot(ME.ex, ME.ey) > Math.max(4, p.len*4)) ME.ex = ME.ey = 0; } }
  const d = Math.exp(-dt*10); ME.ex *= d; ME.ey *= d; ME.sx = x + ME.ex; ME.sy = y + ME.ey; ME.sa = a; ME.shown = true; }

// where a creature is at playing time `pt` (in ticks): between two words about it, or a little past the last one
function place(r, pt) { const h = r.h; let i = h.length - 1; while (i > 0 && h[i].t > pt) i--; const a = h[i], b = h[Math.min(i + 1, h.length - 1)]; if (a === b) { if (i > 0) { const q = h[i - 1], t = clamp((pt - q.t)/(a.t - q.t || 1), 0, 1.7); r.x = lerp(q.x, a.x, t); r.y = lerp(q.y, a.y, t); r.a = q.a + wrapA(a.a - q.a)*Math.min(t, 1); r.len = a.len; r.sp1 = Math.hypot(a.x - q.x, a.y - q.y)/((a.t - q.t || 1)*G.TICK); } else { r.x = a.x; r.y = a.y; r.a = a.a; r.len = a.len; r.sp1 = 0; } return; }
  const t = clamp((pt - a.t)/(b.t - a.t || 1), 0, 1); r.x = lerp(a.x, b.x, t); r.y = lerp(a.y, b.y, t); r.a = a.a + wrapA(b.a - a.a)*t; r.len = lerp(a.len, b.len, t); r.sp1 = Math.hypot(b.x - a.x, b.y - a.y)/((b.t - a.t || 1)*G.TICK); }

const HERE = /workers\.dev$|^localhost$|^127\./.test(location.hostname);   // anywhere else (a preview page) there is no server: dive into the private ocean at once
// ---------- screens
const SWING = { drift: 0, jelly: 0, crab: 0.01, turtle: 0.015, giant: 0.022 };
function ladder() { const el = $('ladder'); el.innerHTML = ''; G.STAGES.forEach((sp, i) => { const cv = document.createElement('canvas'); cv.width = 124; cv.height = 62; if (i <= best.stage) cv.className = 'on'; thumb(cv, sp, false); cv.title = G.SPECIES[sp].ru; el.appendChild(cv); });
  const sv = saved(), local = !HERE; $('goPlay').textContent = local && sv ? 'Продолжить: ' + G.SPECIES[G.STAGES[sv.stage]].ru + ' (' + (sv.stage + 1) + '/' + G.STAGES.length + ')' : 'Нырнуть'; { const sf = savedF(); $('goFish').textContent = sf ? 'Рыбак: ' + G.TACKLE[sf.tier].ru + ' (снасть ' + (sf.tier + 1) + '/' + G.TACKLE.length + ')' : 'Быть рыбаком'; }
  $('goSolo').textContent = sv && !local ? 'Свой океан: ' + G.SPECIES[G.STAGES[sv.stage]].ru + ' (' + (sv.stage + 1) + '/' + G.STAGES.length + ')' : 'Свой океан (без сети)'; $('goNew').classList.toggle('hide', !sv);
  $('rec').textContent = best.score ? 'Рекорд: ' + G.SPECIES[G.STAGES[best.stage]].ru + ' · ' + best.score + ' очков' : ''; }
function start(kind, role) { ROLE = role ? 1 : 0; audio(); if (LINK) LINK.close(); ENT.clear(); ROSTER.clear(); CLK = G.playClock(); ME.base = null; ME.tick = 0; ME.shown = false; ME.log.length = 0; ME.stage = -1; ME.zone = -1; ME.deadAt = 0; ME.ex = ME.ey = 0; lastScore = 0;
  const go = () => { RUN = true; $('menu').classList.add('hide'); $('over').classList.add('hide'); $('hud').classList.remove('hide'); $('pad').classList.remove('hide'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); meT = ROLE ? 0 : 6; if (ROLE) hint(matchMedia('(pointer: coarse)').matches ? 'Палец влево-вправо — лодка, вверх-вниз — крючок. Кнопка — подсечь, когда клюёт' : 'A/D — лодка, W/S — крючок выше/глубже, пробел — подсечь, когда клюёт, и тянуть', 9); else hint(matchMedia('(pointer: coarse)').matches ? 'Веди пальцем — куда плыть. Ешь тех, кто меньше тебя' : 'Стрелки или WASD — плыть, пробел — рывок. Ешь тех, кто меньше тебя', 7); };
  if (kind === 'local') { LINK = localLink(ROLE); go(); $('net').textContent = ''; }
  else { $('net').textContent = 'Соединяюсь…'; LINK = netLink((why) => { if (RUN && LINK && LINK.kind === 'net') { home(); $('net').textContent = 'Связь с океаном потеряна (' + why + ')'; } else { $('net').textContent = 'Общий океан недоступен (' + why + ') — ныряю в свой'; start('local', ROLE); } }, ROLE); LINK.onOpen = () => { $('net').textContent = ''; go(); }; } }
function home() { RUN = false; if (LINK) LINK.close(); LINK = null; ENT.clear(); ME.base = null; ME.shown = false; $('hud').classList.add('hide'); $('pad').classList.add('hide'); $('over').classList.add('hide'); $('menu').classList.remove('hide'); ladder(); }
function over() { const b = ME.base; $('over').classList.remove('hide'); $('pad').classList.add('hide'); if (b.role) { const c = $('oPic').getContext('2d'); c.clearRect(0, 0, $('oPic').width, $('oPic').height); $('oTitle').textContent = 'Лодку потопили'; $('oSub').textContent = 'Это был(а) ' + killer + '. Крупная рыба грызёт борт — уводи лодку вовремя'; $('oRows').innerHTML = 'Снасть: <b>' + G.TACKLE[b.best].ru + '</b><br>Очки: <b>' + b.score + '</b> · поймал: <b>' + b.eaten + '</b>'; $('oAgain').textContent = b.stage >= 1 ? 'Выйти снова (снасть на уровень ниже)' : 'Выйти снова'; return; } thumb($('oPic'), ME.killSp != null && AT[ME.killSp] ? ME.killSp : G.STAGES[b.stage], true); $('oTitle').textContent = ME.killSp === 252 ? 'Тебя поймали' : 'Тебя съели'; $('oSub').textContent = ME.killSp === 252 ? 'Рыбак вытащил тебя на крючке. Попался — плыви прочь от лодки и жми рывок' : 'Это был(а) ' + killer;
  $('oRows').innerHTML = 'Дорос до: <b>' + G.SPECIES[G.STAGES[b.best]].ru + '</b> (' + (b.best + 1) + ' из ' + G.STAGES.length + ')<br>Очки: <b>' + b.score + '</b> · съел: <b>' + b.eaten + '</b>'; $('oAgain').textContent = b.stage >= 1 ? 'Вернуться (на ступень ниже)' : 'Ещё раз';
  if (b.best > best.stage) { best.stage = b.best; store.set('gl_stage', b.best); } if (b.score > best.score) { best.score = b.score; store.set('gl_score', b.score); } }
let ROLE = 0; $('goFish').onclick = () => start(HERE ? 'net' : 'local', 1);
$('goPlay').onclick = () => start(HERE ? 'net' : 'local'); if (!HERE) $('goSolo').classList.add('hide');
$('goNew').onclick = () => { store.set(SAVE, ''); start('local'); }; $('goSolo').onclick = () => start('local'); $('oMenu').onclick = home; $('quit').onclick = home;
$('oAgain').onclick = () => { if (!LINK) return; LINK.again(); $('over').classList.add('hide'); $('pad').classList.remove('hide'); ME.deadAt = 0; ME.shown = false; meT = ROLE ? 0 : 5; $('oAgain').blur(); };
$('mute').onclick = () => { MUTE = !MUTE; store.set('gl_mute', MUTE ? '1' : '0'); $('mute').textContent = MUTE ? '🔇' : '🔊'; }; $('mute').textContent = MUTE ? '🔇' : '🔊';

// the strip at the top: the whole ocean end to end, with me and the others on it
const MH = 96, mapBg = document.createElement('canvas'); mapBg.width = 720; mapBg.height = MH; { const c = mapBg.getContext('2d'); for (let i = 0; i < 720; i++) { const x = i/720*G.WW, f = G.floorAt(x)/G.DEEP*MH, z = G.zoneOf(x), g = c.createLinearGradient(0, 0, 0, MH); g.addColorStop(0, ['#2aa8b8', '#1a6aa8', '#2a8a78', '#1a4a8a'][z]); g.addColorStop(1, '#061230'); c.fillStyle = g; c.fillRect(i, 0, 1, f); c.fillStyle = ['#d8c890', '#8a8474', '#5a5040', '#30303a'][z]; c.fillRect(i, f, 1, MH - f); } c.fillStyle = '#fff'; for (const B of G.BOATS) { const w = B.k === 'ship' ? 9 : 5; c.fillRect(B.x/G.WW*720 - w/2, 0, w, 5); } }
function drawMap() { const c = $('map').getContext('2d'); c.drawImage(mapBg, 0, 0); for (const [id, r] of ROSTER) { if (id === ME.id || !r.alive) continue; c.fillStyle = '#ffd24a'; if (r.role) { c.fillRect(r.x/G.WW*720 - 6, 0, 12, 7); continue; } c.beginPath(); c.arc(r.x/G.WW*720, r.y/G.DEEP*MH, 5, 0, TAU); c.fill(); } c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; if (ME.base && ME.base.role) { const bx = ME.base.bx/G.WW*720; c.fillRect(bx - 7, 0, 14, 8); c.strokeRect(bx - 7, 0, 14, 8); c.beginPath(); c.moveTo(bx, 8); c.lineTo(ME.sx/G.WW*720, ME.sy/G.DEEP*MH); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = '#000'; c.lineWidth = 2; } c.beginPath(); c.arc(ME.sx/G.WW*720, ME.sy/G.DEEP*MH, ME.base && ME.base.role ? 4 : 6, 0, TAU); c.fill(); c.stroke();
  const dp = Math.round(ME.sy), fl = Math.max(0, Math.round(G.floorAt(clamp(ME.sx, 0, G.WW)) - ME.sy)), fb = ME.base && ME.base.role ? ME.base : null, key = dp + ' ' + fl + (fb ? ' ' + fb.bait + fb.fst : ''); if (key !== ME.dp) { ME.dp = key; $('depth').textContent = fb ? 'крючок на ' + dp + ' м · до дна ' + fl + ' м · наживка ' + (fb.fst === 4 ? 'меняю…' : '●●●'.slice(0, fb.bait) + '○○○'.slice(0, 3 - fb.bait)) : 'глубина ' + dp + ' м · до дна ' + fl + ' м'; } }

// ---------- a frame
let last = performance.now(), T = 0, mapT = 0, hudKey = '', warnEls = [], tagEls = [], meT = 0;
const order = [];
function frame(now) { requestAnimationFrame(frame); if (document.hidden) { last = now; return; } if (CAP && now - last < CAP) return; const dt = Math.min(0.1, (now - last)/1000), t0 = performance.now(); last = now; T += dt; U.uT.value = T;
  let n = 0;
  if (RUN && LINK) { LINK.step(dt, now); orders(now); predict(now, dt); const b = ME.base;
    if (b && ME.shown) { const p = ME.p, vh = G.viewH(p.len)*(VIEW.asp > 1.3 ? 0.62 : 1), k = 1 - Math.exp(-dt*1.6); VIEW.hh = lerp(VIEW.hh, vh/2, k); VIEW.hw = VIEW.hh*VIEW.asp;
      const lead = p.v*0.1, tx = ME.sx + Math.cos(ME.sa)*lead, ty = ME.sy + Math.sin(ME.sa)*lead, kk = 1 - Math.exp(-dt*9); VIEW.x = lerp(VIEW.x, tx, Math.abs(tx - VIEW.x) > VIEW.hw*3 ? 1 : kk); VIEW.y = lerp(VIEW.y, ty, Math.abs(ty - VIEW.y) > VIEW.hh*3 ? 1 : kk);
      { const fl = G.floorAt(clamp(ME.sx, 0, G.WW)), lo = VIEW.hh*0.46, hi = fl - VIEW.hh*0.5; VIEW.y = hi < lo ? (lo + hi)/2 : clamp(VIEW.y, lo, hi); }   // not too much sky, not too much sand
      VIEW.x = clamp(VIEW.x, VIEW.hw*0.6, G.WW - VIEW.hw*0.6);
      // everybody else, at the moment the clock says
      const pt = G.clockNow(CLK, now); order.length = 0; for (const r of ENT.values()) { place(r, pt); order.push(r); } order.sort((a, b) => b.len - a.len);
      cF.fill(0); let warn = 0, tags = 0, near = false; const myLen = p.len, mx = ME.sx + Math.cos(ME.sa)*p.len*0.4, my = ME.sy + Math.sin(ME.sa)*p.len*0.4; n = boats(n, dt); n = bits(n, dt, false);
      for (const r of order) { if (n >= MAXD - 1) break; const S = G.SPECIES[r.sp], a = AT[r.sp]; if (!a) continue; const kind = S.kind, puffed = r.fl & 2, open = r.sp === FISHER ? Math.sin(T*9 + r.id) > 0 : (r.fl & 1) || puffed; const tw = spin(r, r.a, dt), bends = WAY[r.sp] < 2 && !(puffed && kind === 'puffer'), go = Math.max(r.sp1 || 0, (r.fl & 32) ? G.cruise(r.len)*1.3 : 0) + Math.abs(tw)*r.len*0.35; r.phase += dt*beat(r.len, go); if (!(r.phase < 6283)) r.phase = r.phase > 0 ? r.phase - 6283.185 : 0; let ang = r.a, len = r.len, half = a.box, sw = SWING[kind] ?? (0.02 + Math.min(0.05, go/(G.cruise(r.len)*14)));
        if (kind === 'jelly') { half = a.box*(1 + 0.08*Math.sin(r.phase*0.8)); } if (kind === 'puffer' && puffed) len *= 1.25; const fade = clamp((now - r.born)/300, 0, 1);
        cA.set([r.x, r.y, len, ang], n*4); cB.set([open ? a.u2 : a.u, open ? a.v2 : a.v, a.w, a.h], n*4); cC.set([r.phase, (kind === 'puffer' && puffed ? 3 : WAY[r.sp]) + Math.min(0.2, sw), half, fade*((r.fl & 16) ? 0.55 + 0.3*Math.sin(T*18) : 1)*((r.fl & 128) ? 0.5 : 1)], n*4); cD.set([1, 0.2, 0.15, (r.fl & 8) ? 0.18 + 0.12*Math.sin(T*10) : 0], n*4); lump(r, dt, n); cF[n] = bends ? curl(tw, r.len, r.sp1 || 0) : 0; n++; if (r.sp === ANGLER && GLOW && n < MAXD - 2) { const ca = Math.cos(ang), sa = Math.sin(ang), up = (ca < 0 ? -1 : 1)*0.262*len, fw = 0.43*len, k = 0.8 + 0.2*Math.sin(T*3.1 + r.id) + 0.08*Math.sin(T*17 + r.id*3); cA.set([r.x + fw*ca + up*sa, r.y + fw*sa - up*ca, len*0.95*k, 0], n*4); cB.set([GLOW.u, GLOW.v, GLOW.w, GLOW.h], n*4); cC.set([0, 3, HALF, fade*0.9], n*4); cD.set([0.55, 1, 0.82, 1], n*4); cE[n*2] = 0; cE[n*2 + 1] = 0; n++; } if (!near && b.alive && Math.hypot(r.x - mx, r.y - my) < myLen*0.42 + r.len*0.45 && G.canEat(myLen, r.sp, r.len, puffed) && !(r.fl & 4)) near = true;
        if ((r.fl & 8) && warn < 4) { const el = warnEls[warn] || (warnEls[warn] = Object.assign(document.createElement('div'), { className: 'warn', textContent: '!' })); if (!el.parentNode) $('tags').appendChild(el); const sx = clamp(((r.x - VIEW.x)/VIEW.hw*0.5 + 0.5)*innerWidth, 20, innerWidth - 20), sy = clamp(((r.y - r.len*0.35 - VIEW.y)/VIEW.hh*0.5 + 0.5)*innerHeight, 110, innerHeight - 130); el.style.left = sx + 'px'; el.style.top = sy + 'px'; el.style.display = ''; warn++; }
        if ((r.fl & 4) && tags < 8) { const el = tagEls[tags] || (tagEls[tags] = Object.assign(document.createElement('div'), { className: 'tag' })); if (!el.parentNode) $('tags').appendChild(el); const ro = ROSTER.get(r.id); el.textContent = ro ? ro.name : ''; el.style.color = r.len*G.EAT >= myLen ? '#ff9a8a' : myLen*G.EAT >= r.len ? '#b8ffa0' : '#fff'; el.style.left = ((r.x - VIEW.x)/VIEW.hw*0.5 + 0.5)*innerWidth + 'px'; el.style.top = ((r.y - r.len*0.4 - VIEW.y)/VIEW.hh*0.5 + 0.5)*innerHeight + 'px'; el.style.display = ''; tags++; } }
      for (let i = warn; i < warnEls.length; i++) warnEls[i].style.display = 'none'; for (let i = tags; i < tagEls.length; i++) tagEls[i].style.display = 'none';
      // me, on top of everyone
      if (b.alive && !b.role) { const sp = G.STAGES[b.stage], a = AT[sp]; const mw = spin(ME, ME.sa, dt); ME.phase += dt*beat(p.len, p.v + Math.abs(mw)*p.len*0.35); if (!(ME.phase < 6283)) ME.phase = ME.phase > 0 ? ME.phase - 6283.185 : 0; if (ME.open > 0) ME.open -= dt; if (ME.flash > 0) ME.flash -= dt; n = bits(n, dt, true); const open = ME.open > 0 || near, inv = b.inv > 0.05;
        cA.set([ME.sx, ME.sy, p.len, ME.sa], n*4); cB.set([open ? a.u2 : a.u, open ? a.v2 : a.v, a.w, a.h], n*4); cC.set([ME.phase, WAY[sp] + 0.022 + Math.min(0.05, p.v/(G.cruise(p.len)*14)), a.box, (inv ? 0.75 + 0.25*Math.sin(T*16) : 1)*(b.hid ? 0.6 : 1)], n*4); cD.set([1, 0.15, 0.1, clamp(ME.flash*1.6, 0, 0.7)], n*4); lump(ME, dt, n); cF[n] = WAY[sp] < 2 ? curl(mw, p.len, p.v)*0.8 : 0; n++;
        { const el = $('me'); if (meT > 0) { meT -= dt; el.style.display = ''; el.style.left = ((ME.sx - VIEW.x)/VIEW.hw*0.5 + 0.5)*innerWidth + 'px'; el.style.top = ((ME.sy - p.len*0.45 - VIEW.y)/VIEW.hh*0.5 + 0.5)*innerHeight + 'px'; el.style.opacity = Math.min(1, meT); } else el.style.display = 'none'; }
        if (p.dashing && Math.random() < dt*40) puff(ME.sx - Math.cos(ME.sa)*p.len*0.45, ME.sy - Math.sin(ME.sa)*p.len*0.45, 1, p.len*0.35); }
      // the panel
      const key = b.role + '|' + b.stage + '|' + b.hid + '|' + b.hp + '|' + Math.round(b.prog*100) + '|' + b.score + '|' + Math.round(b.dash*25) + '|' + p.dashing;
      if (key !== hudKey) { hudKey = key; if (b.role && b.stage !== ME.stage) { ME.stage = b.stage; const K = G.TACKLE[b.stage], N = G.TACKLE[b.stage + 1], pic = (cv, k) => { const c = cv.getContext('2d'), a = SHEET.at[k.art ? 'ship' : 'skiff'], W = SHEET.canvas.width, H = SHEET.canvas.height; c.clearRect(0, 0, cv.width, cv.height); if (!a) return; const sw = a.w*W, sh = a.h*H, z = Math.min(cv.width/sw, cv.height/sh); c.drawImage(SHEET.canvas, a.u*W, a.v*H, sw, sh, (cv.width - sw*z)/2, (cv.height - sh*z)/2, sw*z, sh*z); }; pic($('meImg'), K); if (N) pic($('nextImg'), N); else $('nextImg').getContext('2d').clearRect(0, 0, 174, 90); $('meName').innerHTML = K.ru + ' <small>снасть ' + (b.stage + 1) + '/' + G.TACKLE.length + ' · держит до ' + K.hold + ' м</small>'; }
        if (!b.role && b.stage !== ME.stage) { ME.stage = b.stage; thumb($('meImg'), G.STAGES[b.stage], false); const nx = G.STAGES[b.stage + 1]; if (nx != null) thumb($('nextImg'), nx, false); else $('nextImg').getContext('2d').clearRect(0, 0, 174, 90); $('meName').innerHTML = G.SPECIES[G.STAGES[b.stage]].ru.replace(/^./, (c) => c.toUpperCase()) + ' <small>' + (b.stage + 1) + '/' + G.STAGES.length + '</small>'; if (b.stage >= 7 && G.zoneOf(ME.sx) === 0) hint('Крупная добыча живёт дальше, в открытом море →', 6); }
        $('hid').classList.toggle('hide', !b.hid); $('barFill').style.width = Math.round(b.prog*100) + '%'; const hs = $('hearts').children; const hpN = b.role ? Math.ceil(b.hp/G.TACKLE[b.stage].hp*3) : b.hp; for (let i = 0; i < 3; i++) hs[i].className = i < hpN ? 'on' : ''; $('score').textContent = b.score; bDash.style.setProperty('--g', Math.round(b.dash*100)); bDash.classList.toggle('on', p.dashing); }
      { const on = b.alive && (b.role ? b.fst === 3 : b.line > 0); if (on !== ME.hooked) { ME.hooked = on; $('hook').classList.toggle('hide', !on); $('hkT').textContent = b.role ? 'Игрок на крючке!' : 'На крючке!'; $('hkD').textContent = b.role ? 'держи кнопку — тянешь; отпускай, когда леска трещит' : (b.auto ? 'плыви прочь от лодки, рывок рвёт леску' : 'тяни прочь, когда рыбак мотает; рывок рвёт леску'); $('hkA').textContent = 'леска рвётся'; $('hkB').textContent = b.role ? 'подтянул к лодке' : 'рыбак вытягивает'; }
        if (b.role) { const lab = b.fst === 3 || b.fst === 6 ? 'ТЯНУТЬ' : 'ПОДСЕЧЬ'; if (lab !== ME.btnLab) { ME.btnLab = lab; bDash.querySelector('span').innerHTML = '<b>🎣</b>' + lab; } bDash.classList.toggle('on', b.fst === 0 && b.dash < 0.99); } else if (ME.btnLab !== 'РЫВОК') { ME.btnLab = 'РЫВОК'; bDash.querySelector('span').innerHTML = '<b>💨</b>РЫВОК'; } if (on) { $('hkS').style.width = Math.round(clamp(b.strain, 0, 1)*100) + '%'; $('hkL').style.width = Math.round(clamp(b.land, 0, 1)*100) + '%'; } }
      const z = G.zoneOf(ME.sx); if (z !== ME.zone) { if (ME.zone >= 0) toast(G.ZONES[z].ru, 1.8); ME.zone = z; }
      if ((mapT -= dt) <= 0) { mapT = 0.3; drawMap(); }
      if (!b.alive && ME.deadAt && now - ME.deadAt > 1300 && $('over').classList.contains('hide')) over();
    } }
  else { VIEW.hh = lerp(VIEW.hh, 9, 0.02); VIEW.hw = VIEW.hh*VIEW.asp; VIEW.x = 150 + Math.sin(T*0.05)*70; VIEW.y = lerp(VIEW.y, G.floorAt(VIEW.x) - VIEW.hh*0.75, 0.05); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on'); if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on'); if (comboT > 0 && (comboT -= dt) <= 0) $('combo').classList.remove('on');
  let shx = 0, shy = 0; if (shake > 0) { shake = Math.max(0, shake - dt*2.2); shx = (Math.random() - 0.5)*shake*VIEW.hh*0.06; shy = (Math.random() - 0.5)*shake*VIEW.hh*0.06; }
  cg.instanceCount = n; aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = aD.needsUpdate = aE.needsUpdate = aF.needsUpdate = true; dotsStep(dt);
  cam.left = VIEW.x + shx - VIEW.hw; cam.right = VIEW.x + shx + VIEW.hw; cam.top = -(VIEW.y + shy) + VIEW.hh; cam.bottom = -(VIEW.y + shy) - VIEW.hh; cam.updateProjectionMatrix(); U.uCam.value.set(VIEW.x + shx, VIEW.y + shy, VIEW.hw, VIEW.hh);
  R.render(scene, cam); quality(dt, performance.now() - t0, n); }

// Too slow for this phone? First an even 60 on a fast screen, then fewer pixels. Only ever downwards.
const QF = []; let qT = -1, qMs = 0, CAP = 0, STATS = !!store.get('gl_stats');
function quality(dt, ms, n) { qT += dt; if (qT < 0) return; QF.push(dt); qMs += ms; if (qT < 2) return; const m = QF.length, fps = m/qT; QF.sort((a, b) => a - b); const base = QF[Math.floor(m*0.2)], late = QF.filter((d) => d > base*1.6).length/m, slow = base > 0.0225;
  if ((late > 0.08 || slow) && m > 20 && !window.__noAdapt) { if (!slow && !CAP && base < 0.013) CAP = 12.5; else if (DPR > 1) { DPR = Math.max(1, DPR - 0.25); resize(); } }
  if (STATS) $('stats').textContent = 'v' + G.VERSION + ' · ' + Math.round(fps) + ' fps · late ' + Math.round(late*100) + '% · ' + DPR.toFixed(2) + 'x' + (CAP ? ' · 60' : '') + ' · кадр ' + (qMs/m).toFixed(1) + ' мс · существ ' + n + (ME.base ? ' · я ' + [ME.sx, ME.sy, ME.p.len, ME.sa, ME.phase, VIEW.x, VIEW.y, VIEW.hh].map((v) => (+v).toFixed(1)).join(' ') + (ME.base.alive ? '' : ' мёртв') + (ME.base.hid ? ' скрыт' : '') : '') + (LINK && LINK.kind === 'net' ? ' · пинг ' + Math.round(LINK.rtt) + ' · запас ' + Math.round(CLK.depth*G.TICK_MS) + ' мс' : LINK ? ' · свой океан' : '');
  window.__q = { fps, late, dpr: DPR, ms: qMs/m, n }; qT = 0; qMs = 0; QF.length = 0; }
$('ver').textContent = 'v' + G.VERSION; { let taps = 0, tapT = 0; $('ver').addEventListener('pointerdown', () => { const t = performance.now(); taps = t - tapT < 600 ? taps + 1 : 1; tapT = t; if (taps >= 3) { taps = 0; STATS = !STATS; store.set('gl_stats', STATS ? '1' : ''); $('stats').textContent = STATS ? 'считаю…' : ''; } }); }
ladder(); requestAnimationFrame(frame);
window.__gl = { SHEET, BITS, ROSTER, BST, G, VIEW, ME, ENT, CTL, start, cg, get LINK() { return LINK; }, R, DECOR_N };
