// Modified in the j-j-i/Desktopisland fork (2026-12): tilt/zoom/pan camera, ?clear=1 transparent mode, ?fps cap, walkers. Original by @chaos-xxl.
// B：three.js（r187，WebGL）实时光照加像素化。和 A 用同一堆积木、同一个镜头和太阳：
// 显卡按真实光照把场景画在 480×400 上（官方的 RenderPixelatedPass，带法线和深度描边），再整数倍放大。
// 砖缝、木纹这类图案用 A 的同一套图案函数生成贴图；雪山的雪和岩石按顶点着色。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { RenderPixelatedPass } from 'three/addons/postprocessing/RenderPixelatedPass.js';
import { BG, MATERIALS, hexToRgb } from '../core/materials.js';
import { newSample, samplePattern } from '../core/patterns.js';
import { hashString } from '../core/rng.js';
import { VIEW, frame } from '../a/render.js';
import { loadWorld } from '../web/load.js';
import { addLife } from './life.js';
import { makeSound } from './sound.js';

const params = new URLSearchParams(location.search);
// ?sq=1：方形的画面（宣传页的循环视频用），上下多留出一点背景
const W = 480, H = params.get('sq') === '1' ? 480 : 400, S = 12, PX = 2;
const toThree = (x, y, z) => [x, z, -y];
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** 图案 → 一张可以平铺的贴图（在图案自己的面内坐标里，周期 Lu × Lv 米）。 */
function patternTexture(def, byId) {
  const p = def.pat;
  if (!p || ['mask', 'mountain', 'terrain', 'glass'].includes(p.t)) return null;
  let Lu = 4, Lv = 4;
  if (['tiles', 'bricks', 'blocks'].includes(p.t)) { Lu = p.w * 4; Lv = p.h * 4; }
  if (p.t === 'planks') { Lu = p.w * 2; Lv = p.h * 8; }
  if (p.t === 'rows') { Lu = p.h * 1.7 * 4; Lv = p.h * 4; }
  if (p.t === 'stripes') { Lu = p.w * 2; Lv = 1; }
  if (p.t === 'bands') { Lu = 1; Lv = p.h * 4; }
  const TPU = 24, w = Math.max(8, Math.min(512, Math.round(Lu * TPU))), h = Math.max(8, Math.min(512, Math.round(Lv * TPU)));
  const horizontal = def.ground || p.t === 'rows' || p.along === 'y';
  const seed = hashString(def.id) % 9973, s = newSample();
  const cells = new Uint32Array(w * h), cols = new Array(w * h);
  const base = hexToRgb(def.c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = ((i + 0.5) / w) * Lu, v = (1 - (j + 0.5) / h) * Lv;
    if (horizontal) samplePattern(p, seed, u, v, 0, 0, 0, 1, s); else samplePattern(p, seed, u, 0, v, 0, -1, 0, s);
    const c = s.alt ? hexToRgb(byId.get(s.alt).c) : base, k = 1 + 0.12 * s.off;
    cells[j * w + i] = s.cell; cols[j * w + i] = [c[0] * k, c[1] * k, c[2] * k, s.grout];
  }
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = j * w + i, c = cells[n];
    let [r, g, b, grout] = cols[n];
    const edge = c && ((i > 0 && cells[n - 1] && cells[n - 1] !== c) || (j > 0 && cells[n - w] && cells[n - w] !== c));
    if (edge) { if (grout) [r, g, b] = hexToRgb(byId.get(grout).c); else { r *= 0.72; g *= 0.72; b *= 0.76; } }
    data.set([clamp(r), clamp(g), clamp(b), 255], n * 4);
  }
  const tex = new THREE.DataTexture(data, w, h);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return { tex, Lu, Lv, rows: p.t === 'rows', horizontal };
}

function maskTexture(def, byId) {
  const { mask, alt } = def.pat, on = hexToRgb(byId.get(alt).c), off = hexToRgb(def.c);
  const data = new Uint8Array(mask.w * mask.h * 4);
  for (let j = 0; j < mask.h; j++) for (let i = 0; i < mask.w; i++) {
    const c = mask.data[(mask.h - 1 - j) * mask.w + i] ? on : off;
    data.set([c[0], c[1], c[2], 255], (j * mask.w + i) * 4);
  }
  const tex = new THREE.DataTexture(data, mask.w, mask.h);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  return tex;
}

/** 积木 → 每种材质一个网格。 */
function toMeshes(scene) {
  const { pos, nrm, mat, materials, count } = scene;
  const byId = new Map(Object.entries(MATERIALS));
  for (const m of materials) byId.set(m.id, m);
  const groups = materials.map(() => []);
  for (let t = 0; t < count; t++) groups[mat[t]].push(t);
  const meshes = [], smp = newSample();
  materials.forEach((def, mi) => {
    const tris = groups[mi];
    if (!tris.length) return;
    const P = new Float32Array(tris.length * 9), N = new Float32Array(tris.length * 9), UV = new Float32Array(tris.length * 6), C = new Float32Array(tris.length * 9);
    const tex = def.pat?.t === 'mask' ? null : patternTexture(def, byId);
    const isMask = def.pat?.t === 'mask', isMountain = def.pat?.t === 'mountain' || def.pat?.t === 'terrain';
    tris.forEach((t, k) => {
      let order = [0, 1, 2];
      const v = order.map((o) => (t * 3 + o) * 3);
      // 绕向和法线对齐（three 按绕向判断正反面）
      const a = toThree(pos[v[0]], pos[v[0] + 1], pos[v[0] + 2]), b = toThree(pos[v[1]], pos[v[1] + 1], pos[v[1] + 2]), c = toThree(pos[v[2]], pos[v[2] + 1], pos[v[2] + 2]);
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const gn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const sn = toThree(nrm[v[0]] + nrm[v[1]] + nrm[v[2]], nrm[v[0] + 1] + nrm[v[1] + 1] + nrm[v[2] + 1], nrm[v[0] + 2] + nrm[v[1] + 2] + nrm[v[2] + 2]);
      if (gn[0] * sn[0] + gn[1] * sn[1] + gn[2] * sn[2] < 0) order = [0, 2, 1];
      const fn = [nrm[v[0]] + nrm[v[1]] + nrm[v[2]], nrm[v[0] + 1] + nrm[v[1] + 1] + nrm[v[2] + 1], nrm[v[0] + 2] + nrm[v[1] + 2] + nrm[v[2] + 2]];
      const ax = Math.abs(fn[0]), ay = Math.abs(fn[1]), az = Math.abs(fn[2]);
      order.forEach((o, j) => {
        const i = (t * 3 + o) * 3, x = pos[i], y = pos[i + 1], z = pos[i + 2];
        const tp = toThree(x, y, z), tn = toThree(nrm[i], nrm[i + 1], nrm[i + 2]);
        P.set(tp, (k * 3 + j) * 3); N.set(tn, (k * 3 + j) * 3);
        let u = 0, w = 0;
        if (isMask) { const p = def.pat; u = ((x - p.o[0]) * p.U[0] + (y - p.o[1]) * p.U[1]) / p.lu; w = (z - p.o[2]) / p.lv; }
        else if (tex) {
          if (tex.rows) { const across = ax > ay ? x : y, along = ax > ay ? y : x; u = along / tex.Lu; w = across / tex.Lv; }
          else if (az >= ax && az >= ay) { [u, w] = def.pat?.along === 'y' ? [y, x] : [x, y]; u /= tex.Lu; w /= tex.Lv; }
          else if (ax >= ay) { u = y / tex.Lu; w = z / tex.Lv; } else { u = x / tex.Lu; w = z / tex.Lv; }
        }
        UV.set([u, w], (k * 3 + j) * 2);
        if (isMountain) {
          samplePattern(def.pat, hashString(def.id) % 9973, x, y, z, nrm[i], nrm[i + 1], nrm[i + 2], smp);
          const c = hexToRgb((byId.get(smp.alt) || def.pat.lookup?.(smp.alt) || def).c), f = 1 + 0.1 * smp.off;
          C.set([c[0], c[1], c[2]].map((q) => toLinear(Math.min(1, (q / 255) * f))), (k * 3 + j) * 3);
        }
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    if (isMountain) g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    let m;
    if (def.bg) m = new THREE.ShadowMaterial({ color: 0x3b3366, opacity: 0.2 });
    else {
      m = new THREE.MeshStandardMaterial({ color: tex || isMask || isMountain ? 0xffffff : new THREE.Color(def.c), roughness: 0.9, metalness: 0 });
      if (tex) m.map = tex.tex;
      if (isMask) m.map = maskTexture(def, byId);
      if (isMountain) m.vertexColors = true;
      if (def.emissive) { m.emissive = new THREE.Color(def.c); m.emissiveIntensity = 0.9; m.color = new THREE.Color(def.c).multiplyScalar(0.4); }
      if (def.water) { m.transparent = true; m.opacity = def.opacity ?? (def.id === 'waterfall' ? 0.82 : 0.72); m.depthWrite = false; m.roughness = 0.25; }
      m.shadowSide = THREE.DoubleSide;
      if (!def.water) m.side = THREE.DoubleSide;   // 世界能转，薄片从背面看也要在
    }
    const mesh = new THREE.Mesh(g, m);
    mesh.userData.def = def;
    mesh.castShadow = !def.bg && !def.water; mesh.receiveShadow = true;
    if (def.water) mesh.renderOrder = 2;
    meshes.push(mesh);
  });
  return meshes;
}

const t0 = performance.now();
// ?world=<名字>：画仓库里 examples/<名字>/ 下的虚构的人（换人时验证规则用），不给就画本机的私人数据
// ?auto=1：画从用户自己的库长出来的那份（grow.mjs 写的 world.auto.json）
const who = params.get('world');
const base = who && /^[a-z0-9_-]+$/.test(who) ? `/examples/${who}/` : '/data/';
const file = !who && params.get('auto') === '1' ? 'world.auto.json' : 'world.json';
const { scene: world, occluders, lines } = await loadWorld(base, { layout: params.get('layout') || 'place', file });
const tBuild = performance.now();
const F = frame(world, occluders, W, H, S);
// ?clear=1：透明背景、画面随窗口缩放（桌面小摆件用）；?fps=<n> 限帧
const CLEAR = params.get('clear') === '1', FPS = Number(params.get('fps')) || 0;
if (CLEAR) document.documentElement.classList.add('clear');
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: CLEAR, premultipliedAlpha: false });
if (CLEAR) renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(1);
renderer.setSize(W * PX, H * PX);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = params.get('tone') === 'agx' ? THREE.AgXToneMapping : THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = CLEAR ? null : new THREE.Color(BG);
const meshes = toMeshes(world);
for (const m of meshes) scene.add(m);
const target = new THREE.Vector3(...toThree(...F.target));
const sun = new THREE.DirectionalLight(0xffcf9a, Number(params.get('sun') || 2.4));
sun.target.position.copy(target);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 140 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0xb59a80, Number(params.get('sky') || 1.9)));
const lamps = [];
for (const l of world.lights || []) {
  const p = new THREE.PointLight(l.color, l.intensity * Number(params.get('lamps') || 2.2), l.distance, 1.6);
  p.position.set(...toThree(...l.p));
  scene.add(p); lamps.push(p);
}
const camera = new THREE.OrthographicCamera(-W / (2 * S), W / (2 * S), H / (2 * S), -H / (2 * S), 0.1, 400);
camera.up.set(0, 1, 0);
// 转动（D-233）：拖动绕着底座转，松手有一点惯性，双击回到正面，左右方向键也能转；?az=<度> 从某个角度开始。
// 太阳跟着镜头一起转：从哪个方向看，光都是调好的那样（从左前方低低地照过来）。
const UP = new THREE.Vector3(0, 1, 0);
const dir0 = new THREE.Vector3(...toThree(F.ce * Math.SQRT1_2, -F.ce * Math.SQRT1_2, F.se)), sun0 = new THREE.Vector3(...toThree(...VIEW.sun));
let az = ((Number(params.get('az')) || 0) * Math.PI) / 180, vel = 0, dragging = false, goal = null;
// 俯仰、缩放、平移（桌面小摆件）：上下拖改俯仰，滚轮/双指缩放，Shift+拖平移，双击全部回到默认
const EL0 = Math.atan2(F.se, F.ce), EL_MIN = (12 * Math.PI) / 180, EL_MAX = (80 * Math.PI) / 180;
const VW = W / S, VH = H / S;
let tilt = EL0, zoom = 1, panX = 0, panY = 0, resetting = false;
const clampPan = () => {
  const mx = (VW / 2) * (1 - 1 / zoom), my = (VH / 2) * (1 - 1 / zoom);
  panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY));
};
const place = () => {
  const dir = new THREE.Vector3(...toThree(Math.cos(tilt) * Math.SQRT1_2, -Math.cos(tilt) * Math.SQRT1_2, Math.sin(tilt))).applyAxisAngle(UP, az);
  camera.position.copy(target).add(dir.multiplyScalar(150));
  camera.lookAt(target);
  if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
  if (panX || panY) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(right, panX).addScaledVector(up, panY);
  }
  sun.position.copy(target).add(sun0.clone().applyAxisAngle(UP, az).multiplyScalar(60));
};
place();
// 默认不像素化：按屏幕分辨率画（视网膜屏最多两倍），4 倍多重采样抗锯齿。?px=1 改回像素画
const HD = params.get('px') !== '1';
if (HD) { renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W * PX, H * PX); }
const dpr = renderer.getPixelRatio();
const composer = HD ? new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * PX * dpr, H * PX * dpr, { samples: 4, type: THREE.HalfFloatType })) : new EffectComposer(renderer);
composer.setPixelRatio(dpr);
composer.setSize(W * PX, H * PX);
composer.addPass(HD ? new RenderPass(scene, camera) : new RenderPixelatedPass(PX, scene, camera, { normalEdgeStrength: 0.3, depthEdgeStrength: 0.4 }));
composer.addPass(new OutputPass());
// 动态：?still=1 不动（截图、分享卡用），?t= 从某个时刻开始
// ?walkers=<n>：岛上走来走去的小人（桌面小摆件用），默认没有
const update = addLife(scene, meshes, world, { hd: HD, lights: lamps, walkers: Math.min(6, Number(params.get('walkers')) || 0), walkerStyle: params.get('walkerStyle') || '' });
const tStart = Number(params.get('t') || 0);
update(tStart, 0);
composer.render();
renderer.getContext().finish();
const still = params.get('still') === '1';
const spin = (dt) => {
  if (resetting) {
    const k = Math.min(1, dt * 6);
    tilt += (EL0 - tilt) * k; zoom += (1 - zoom) * k; panX -= panX * k; panY -= panY * k;
    if (Math.abs(EL0 - tilt) < 1e-3 && Math.abs(1 - zoom) < 1e-3) { tilt = EL0; zoom = 1; panX = panY = 0; resetting = false; }
  }
  if (dragging) { place(); return; }
  if (goal !== null) { az += (goal - az) * Math.min(1, dt * 6); vel = 0; if (Math.abs(goal - az) < 1e-3) { az = goal; goal = null; } }
  else if (Math.abs(vel) > 1e-3) { az += vel * dt; vel *= Math.exp(-dt * 4); } else vel = 0;
  place();
};
if (!still) {
  const t0 = performance.now();
  let last = t0;
  const loop = (now) => {
    if (FPS && now - last < 1000 / FPS - 2) { requestAnimationFrame(loop); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(tStart + (now - t0) / 1000, dt);
    spin(dt);
    composer.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
{
  const el = renderer.domElement;
  el.style.cursor = 'grab'; el.style.touchAction = 'none';
  let lastX = 0, lastY = 0, lastT = 0, panning = false;
  const redraw = () => { if (still) { place(); composer.render(); } };
  // 屏幕上一个 CSS 像素合多少米（画布被窗口缩放时也对）
  // 放大以后直接拖就是平移（像地图），Shift+拖才转动；没放大时反过来
  const zoomed = () => zoom > 1.01;
  const idleCursor = () => { el.style.cursor = zoomed() ? 'move' : 'grab'; };
  const perPx = () => { const r = el.getBoundingClientRect(); return [VW / zoom / r.width, VH / zoom / r.height]; };
  el.addEventListener('pointerdown', (e) => { dragging = true; panning = zoomed() ? !e.shiftKey : e.shiftKey; resetting = false; goal = null; vel = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); el.setPointerCapture(e.pointerId); el.style.cursor = panning ? 'move' : 'grabbing'; });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (panning) {
      const [kx, ky] = perPx();
      panX -= dx * kx; panY += dy * ky; clampPan(); vel = 0;
    } else {
      const d = -dx * 0.006;
      az += d; vel = d / Math.max(0.008, (now - lastT) / 1000);
      tilt = Math.max(EL_MIN, Math.min(EL_MAX, tilt + dy * 0.006));
    }
    lastX = e.clientX; lastY = e.clientY; lastT = now;
    if (!still) place(); redraw();
  });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    resetting = false;
    const r = el.getBoundingClientRect();
    const fx = (e.clientX - r.left) / r.width - 0.5, fy = 0.5 - (e.clientY - r.top) / r.height;
    const z0 = zoom, z1 = Math.max(1, Math.min(4, zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
    // 缩放时光标下的那一点不动
    panX += fx * VW * (1 / z0 - 1 / z1); panY += fy * VH * (1 / z0 - 1 / z1);
    zoom = z1; clampPan(); place(); idleCursor(); if (still) composer.render();
  }, { passive: false });
  const release = () => { if (!dragging) return; dragging = false; idleCursor(); vel = performance.now() - lastT > 80 ? 0 : Math.max(-3, Math.min(3, vel)); };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);
  el.addEventListener('dblclick', () => { el.style.cursor = 'grab'; goal = Math.round(az / (2 * Math.PI)) * 2 * Math.PI + 0; vel = 0; resetting = true; if (still) { az = goal; goal = null; tilt = EL0; zoom = 1; panX = panY = 0; resetting = false; redraw(); } });
  addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') vel += 1.2; if (e.key === 'ArrowRight') vel -= 1.2; if (still && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { az += e.key === 'ArrowLeft' ? 0.2 : -0.2; vel = 0; redraw(); } });
}
// 分享卡（53 号）：按 scale 倍重画开头那一刻，没有文字，返回 PNG 的 data URL；画完恢复原样，动态接着走
const card = (scale = 2) => {
  const prev = renderer.getPixelRatio(), keep = [az, tilt, zoom, panX, panY];
  az = 0; tilt = EL0; zoom = 1; panX = panY = 0; place();   // 分享卡总是正面那一眼
  renderer.setPixelRatio(scale); composer.setPixelRatio(scale); composer.setSize(W * PX, H * PX);
  update(tStart, 0); composer.render();
  const url = renderer.domElement.toDataURL('image/png');
  renderer.setPixelRatio(prev); composer.setPixelRatio(prev); composer.setSize(W * PX, H * PX);
  [az, tilt, zoom, panX, panY] = keep; place(); composer.render();
  return url;
};
// 场景指纹：和 hash.mjs 算法一样（顶点坐标的 FNV-1a），用来核对离线那一份和服务上的是同一堆三角形
const hash = () => { let h = 2166136261 >>> 0; const u8 = new Uint8Array(Float32Array.from(world.pos).buffer); for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); };
// 环境声和右下角的两个按钮：开声音（浏览器要点一下才能出声）、存图（分享卡）；?ui=0 不要按钮（截图用）
const sound = makeSound(world.actors || [], { seed: hashString((world.actors || []).map((a) => a.kind).join(',')) });
if (params.get('ui') !== '0' && !CLEAR) {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;right:16px;bottom:16px;display:flex;gap:8px;z-index:2';
  const button = (label, title, fn) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.title = title; b.onclick = fn;
    b.style.cssText = 'font:13px/1 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:8px 14px;border:1px solid #d3cbbd;border-radius:16px;background:rgba(255,253,248,.85);color:#5f5b53;cursor:pointer';
    bar.appendChild(b); return b;
  };
  const sb = button('开声音', '风声、水声、浪声和鸟叫，跟着世界里的动态走', () => { sb.textContent = sound.toggle() ? '关声音' : '开声音'; });
  button('存图', '存两张图：两倍和三倍大小，正面那一眼，图上没有文字', async () => {
    for (const k of [2, 3]) {
      const blob = await (await fetch(card(k))).blob(), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `fangcun@${k}x.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  });
  document.body.appendChild(bar);
}
const view = (deg) => { az = (deg * Math.PI) / 180; vel = 0; goal = null; place(); composer.render(); };
// 录循环视频用（配 ?still=1）：按顺序一帧帧走，t 秒、转到 deg 度
const step = (t, deg, dt = 1 / 30) => { update(tStart + t, dt); az = (deg * Math.PI) / 180; vel = 0; goal = null; place(); composer.render(); };
window.__fcB = { ready: true, ms: { build: tBuild - t0, render: performance.now() - tBuild, total: performance.now() - t0 }, triangles: world.count, lines, gl: renderer.getContext().getParameter(renderer.getContext().VERSION), card, hash, view, step, sound, az: () => (az * 180) / Math.PI };
