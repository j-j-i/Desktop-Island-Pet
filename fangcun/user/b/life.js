// Modified in the j-j-i/Desktopisland fork (2026-12): walkers and the 'brooms' actor (walker.js). Original by @chaos-xxl.
// B 的动态：让世界活起来，但不表示任何状态，也不跟真实的时间、天气走（53 号：时间过去世界不变）。
// 每次打开都从同一个时刻开始，播同样的循环：
//   风：树叶、藤、松针按高度轻轻摆
//   水：溪面和池面慢慢流，瀑布往下淌
//   粒子：山顶的雪（只在那件大事里有滑雪时才有）、飘落的叶子和花瓣、瀑布底下的水花、烟囱的烟、屋里的浮尘
//   小东西：池里的锦鲤、天上的鸟；灯笼和屋里的灯微微闪
import * as THREE from 'three';
import { addFlyers, addWalkers } from './walker.js';

const toThree = (x, y, z) => [x, z, -y];
const fract = (v) => v - Math.floor(v);
const R = (i, k) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);   // 粒子的初始位置，只为好看，不进世界的数据

function circleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), grd = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function points(count, place, colors, { size, opacity = 1, hd, blending = THREE.NormalBlending }) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos.set(place(i), i * 3);
    const c = new THREE.Color(colors[i % colors.length]);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, depthWrite: false, blending, map: hd ? circleTexture() : null, alphaTest: hd ? 0.05 : 0 });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

export function addLife(scene, meshes, world, { hd = false, lights = [], walkers = 0, walkerStyle = '' } = {}) {
  const time = { value: 0 };
  const updates = [];
  const walk = addWalkers(scene, world, walkers, walkerStyle);
  if (walk) updates.push(walk);
  const sz = (px) => (hd ? px * 2 : px);
  // ---------------------------------------------------------------- 风：叶子按高度摆
  for (const mesh of meshes) {
    const def = mesh.userData.def;
    if (!def?.sway) continue;
    const m = mesh.material;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float ph = position.x * 0.55 + position.z * 0.4;
          float k = smoothstep(0.3, 7.0, position.y);
          transformed.x += (sin(uTime * 1.7 + ph) + 0.4 * sin(uTime * 3.1 + ph * 2.3)) * 0.045 * k;
          transformed.z += cos(uTime * 1.3 + ph * 1.2) * 0.03 * k;`);
    };
    m.customProgramCacheKey = () => 'sway';
  }
  // ---------------------------------------------------------------- 水：贴图慢慢挪
  for (const mesh of meshes) {
    const def = mesh.userData.def;
    if (!def?.water || !mesh.material.map) continue;
    const map = mesh.material.map, fall = def.id === 'waterfall';
    updates.push((t, dt) => { if (fall) map.offset.y += dt * 0.9; else { map.offset.x += dt * 0.035; map.offset.y += dt * 0.02; } });
  }
  // ---------------------------------------------------------------- 粒子和小东西
  for (const a of world.actors || []) {
    if (a.kind === 'snow') {
      const [x0, y0, z0, x1, y1, z1] = a.box, n = a.count || 200;
      const p = points(n, (i) => toThree(x0 + R(i, 1) * (x1 - x0), y0 + R(i, 2) * (y1 - y0), z0 + R(i, 3) * (z1 - z0)), ['#FFFFFF', '#EEF4FF'], { size: sz(2), opacity: 0.95, hd });
      scene.add(p);
      const pos = p.geometry.attributes.position;
      updates.push((t, dt) => {
        for (let i = 0; i < n; i++) {
          let y = pos.getY(i) - dt * (0.55 + R(i, 4) * 0.35);
          let x = pos.getX(i) + Math.sin(t * 0.9 + i) * dt * 0.25;
          if (y < z0) { y = z1; x = x0 + R(i, Math.floor(t)) * (x1 - x0); }
          pos.setXY(i, x, y);
        }
        pos.needsUpdate = true;
      });
    } else if (a.kind === 'leaves') {
      const [x0, y0, z0, x1, y1, z1] = a.box, n = a.count || 50;
      const p = points(n, (i) => toThree(x0 + R(i, 5) * (x1 - x0), y0 + R(i, 6) * (y1 - y0), z0 + R(i, 7) * (z1 - z0)), ['#F2B3C6', '#E8A24A', '#A9CF72', '#F9D6E0', '#D9853B'], { size: sz(2), hd });
      scene.add(p);
      const pos = p.geometry.attributes.position;
      updates.push((t, dt) => {
        for (let i = 0; i < n; i++) {
          let y = pos.getY(i) - dt * (0.25 + R(i, 8) * 0.2);
          const x = pos.getX(i) + (Math.sin(t * 1.3 + i * 1.7) * 0.45 + 0.18) * dt, z = pos.getZ(i) + Math.cos(t * 1.1 + i) * 0.3 * dt;
          if (y < z0) { y = z1; pos.setXYZ(i, x0 + R(i, Math.floor(t) + 9) * (x1 - x0), y, -(y0 + R(i, Math.floor(t) + 10) * (y1 - y0))); continue; }
          pos.setXYZ(i, x > x1 ? x0 : x, y, z);
        }
        pos.needsUpdate = true;
      });
    } else if (a.kind === 'spray' || a.kind === 'smoke') {
      const smoke = a.kind === 'smoke', n = a.count || 20, [cx, cy, cz] = toThree(...a.at), life = smoke ? 3.2 : 0.9;
      const p = points(n, () => [cx, cy, cz], smoke ? ['#D8D4CE', '#C9C4BD'] : ['#FFFFFF', '#E4F4FA'], { size: sz(smoke ? 3 : 2), opacity: smoke ? 0.55 : 0.9, hd });
      scene.add(p);
      const pos = p.geometry.attributes.position;
      updates.push((t) => {
        for (let i = 0; i < n; i++) {
          const age = fract(t / life + R(i, 11)), k = Math.floor(t / life + R(i, 11));
          const dx = (R(i, 12 + k) - 0.5) * (smoke ? 0.4 : 1.0), dz = (R(i, 13 + k) - 0.5) * (smoke ? 0.4 : 0.8);
          if (smoke) pos.setXYZ(i, cx + dx * age + age * 0.9, cy + age * 2.4, cz + dz * age);
          else pos.setXYZ(i, cx + dx * age, cy + Math.sin(age * Math.PI) * (0.35 + R(i, 14) * 0.35), cz + dz * age);
        }
        pos.needsUpdate = true;
      });
    } else if (a.kind === 'motes') {
      const [x0, y0, z0, x1, y1, z1] = a.box, n = a.count || 30;
      const p = points(n, (i) => toThree(x0 + R(i, 15) * (x1 - x0), y0 + R(i, 16) * (y1 - y0), z0 + R(i, 17) * (z1 - z0)), ['#FFE2B0', '#FFF1D6'], { size: sz(1), opacity: 0.85, hd, blending: THREE.AdditiveBlending });
      scene.add(p);
      const pos = p.geometry.attributes.position, base = Float32Array.from(pos.array);
      updates.push((t) => {
        for (let i = 0; i < n; i++) pos.setXYZ(i, base[i * 3] + Math.sin(t * 0.3 + i) * 0.25, base[i * 3 + 1] + Math.sin(t * 0.21 + i * 2) * 0.2, base[i * 3 + 2] + Math.cos(t * 0.27 + i) * 0.25);
        pos.needsUpdate = true;
      });
    } else if (a.kind === 'koi') {
      const n = a.count || 3, [cx, cy, cz] = toThree(...a.at), fish = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), new THREE.MeshStandardMaterial({ color: i % 2 ? '#F08A3C' : '#F4EEE6', roughness: 0.6 }));
        body.scale.set(2.3, 0.7, 0.9);
        const spot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 5), new THREE.MeshStandardMaterial({ color: i % 2 ? '#F4EEE6' : '#E2552F', roughness: 0.6 }));
        spot.position.set(0.04, 0.035, 0); spot.scale.set(1.4, 0.6, 1.0);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 6), body.material);
        tail.rotation.z = Math.PI / 2; tail.position.x = -0.27;
        g.add(body, spot, tail); scene.add(g); fish.push({ g, tail, ph: (i / n) * Math.PI * 2, sp: 0.35 + R(i, 18) * 0.2, dir: i % 2 ? 1 : -1 });
      }
      updates.push((t) => {
        for (const f of fish) {
          const ang = f.ph + t * f.sp * f.dir, x = cx + Math.cos(ang) * a.rx, z = cz - Math.sin(ang) * a.ry;
          f.g.position.set(x, cy, z);
          const vx = -Math.sin(ang) * a.rx * f.dir, vz = -Math.cos(ang) * a.ry * f.dir;
          f.g.rotation.y = Math.atan2(-vz, vx);
          f.tail.rotation.y = Math.sin(t * 9 + f.ph) * 0.5;
        }
      });
    } else if (a.kind === 'fish') {
      // 海里的小鱼：各绕自己的小圈游，隔着水和剖面看得见
      const colors = ['#F6C445', '#4FA3E0', '#F08A3C', '#F4EEE6', '#E85D75'], fish = [];
      (a.paths || []).forEach(([x, y, z, r], i) => {
        const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 5), mat);
        body.scale.set(2.2, 0.8, 0.9);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 5), mat);
        tail.rotation.z = Math.PI / 2; tail.position.x = -0.19;
        g.add(body, tail); scene.add(g);
        fish.push({ g, tail, c: toThree(x, y, z), r, ph: R(i, 22) * Math.PI * 2, sp: (0.5 + R(i, 23) * 0.4) * (i % 2 ? 1 : -1) });
      });
      updates.push((t) => {
        for (const f of fish) {
          const ang = f.ph + t * f.sp / Math.max(0.4, f.r);
          f.g.position.set(f.c[0] + Math.cos(ang) * f.r, f.c[1] + Math.sin(t * 1.3 + f.ph) * 0.04, f.c[2] - Math.sin(ang) * f.r);
          const s = Math.sign(f.sp);
          f.g.rotation.y = Math.atan2(Math.cos(ang) * s, -Math.sin(ang) * s);
          f.tail.rotation.y = Math.sin(t * 11 + f.ph) * 0.6;
        }
      });
    } else if (a.kind === 'lift') {
      // 缆车：吊椅沿缆绳一侧上山、另一侧下山，循环
      const pts = (a.pts || []).map((p) => new THREE.Vector3(...toThree(...p)));
      if (pts.length < 2) continue;
      const seg = [], total = pts.slice(1).reduce((s, p, i) => { const l = p.distanceTo(pts[i]); seg.push(l); return s + l; }, 0);
      const side = new THREE.Vector3().subVectors(pts[pts.length - 1], pts[0]).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(a.off || 0.62);
      const mat = new THREE.MeshStandardMaterial({ color: '#D9483A', roughness: 0.6 }), rod = new THREE.MeshStandardMaterial({ color: '#3B3A44', roughness: 0.7 });
      const n = a.count || 12, chairs = [];
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.34), mat); seat.position.y = -0.78;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.05), mat); back.position.set(0, -0.62, -0.15);
        const hang = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 0.03), rod); hang.position.y = -0.38;
        g.add(seat, back, hang); scene.add(g); chairs.push({ g, s: i / n });
      }
      const at = (d) => {
        let k = 0;
        while (k < seg.length - 1 && d > seg[k]) { d -= seg[k]; k++; }
        return new THREE.Vector3().lerpVectors(pts[k], pts[k + 1], Math.min(1, d / seg[k]));
      };
      const ang = Math.atan2(side.x, side.z);
      updates.push((t) => {
        for (const c of chairs) {
          const u = (c.s + t * 0.012) % 1, up = u < 0.5, d = (up ? u * 2 : (1 - u) * 2) * total;
          const p = at(d).add(up ? side : side.clone().negate());
          c.g.position.copy(p); c.g.rotation.y = ang;
        }
      });
    } else if (a.kind === 'brooms') {
      updates.push(addFlyers(scene, a));
    } else if (a.kind === 'birds') {
      const n = a.count || 3, [cx, cy, cz] = toThree(...a.at), birds = [];
      const mat = new THREE.MeshStandardMaterial({ color: '#3B3A44', roughness: 0.8, side: THREE.DoubleSide });
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group(), wings = [];
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), mat);
          w.geometry.translate(0.16, 0, 0);
          w.rotation.y = s < 0 ? Math.PI : 0;
          const pivot = new THREE.Group(); pivot.add(w); g.add(pivot); wings.push({ pivot, s });
        }
        scene.add(g); birds.push({ g, wings, ph: (i / n) * Math.PI * 2 + R(i, 19), r: a.r * (0.7 + R(i, 20) * 0.4), h: (R(i, 21) - 0.5) * 2 });
      }
      updates.push((t) => {
        for (const bd of birds) {
          const ang = bd.ph + t * 0.18;
          bd.g.position.set(cx + Math.cos(ang) * bd.r, cy + bd.h + Math.sin(t * 0.7 + bd.ph) * 0.4, cz - Math.sin(ang) * bd.r);
          bd.g.rotation.y = ang;
          for (const w of bd.wings) w.pivot.rotation.x = Math.sin(t * 7 + bd.ph) * 0.7 * w.s;
        }
      });
    }
  }
  // ---------------------------------------------------------------- 灯微微闪
  lights.forEach((l, i) => { const base = l.intensity; updates.push((t) => { l.intensity = base * (1 + 0.06 * Math.sin(t * 7.3 + i * 1.9) * Math.sin(t * 2.9 + i)); }); });
  return (t, dt) => { time.value = t; for (const u of updates) u(t, dt); };
}
