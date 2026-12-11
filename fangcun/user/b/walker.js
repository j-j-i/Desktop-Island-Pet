// Walkers: small clay people who wander the walkable ground of any world (sand, grass, paths, decks, snow).
// Like the other motion here they show no state; every open starts from the same moment and plays the same way.
//
// How they know where to walk: on load, the world's triangles are drawn from above into a height grid
// (top surface only). A cell is walkable when its top surface is one of the ground materials below and
// faces up, so roofs, water, tree tops and walls are not. Walkers stay on the largest connected patch,
// pick a spot, find a way there around obstacles, walk, pause, and pick the next.
import * as THREE from 'three';

const toThree = (x, y, z) => [x, z, -y];
const fract = (v) => v - Math.floor(v);
const R = (i, k) => fract(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const WALKABLE = /^(paving|asphalt|stripe|grass|deck|snow|sand|forest_floor|meadow|carpet|leaf_litter|path|track_red|lane|ski_run|stp_steps|terrain(?!_))/;   // terrain: the shaped land of island, lake, farm…, coloured per vertex

const CELL = 0.25;        // metres per grid cell
const STEP_UP = 0.3;      // highest step a walker takes between cells
const SPEED = 0.55;       // metres per second
const SHIRTS = ['#E2805F', '#4FA3E0', '#F0C24B', '#7FB069', '#E85D75', '#9B7FD1'];
const PANTS = ['#3F4A63', '#5A4636', '#2F3A4A', '#6B6F78'];
const HAIR = ['#2E2622', '#5B3A24', '#1F1F24', '#A8693A'];
const SKIN = ['#F1C9A5', '#D9A47C', '#A9714B', '#F5D7BC'];
const ROBES = ['#2B2840', '#3A2A2A', '#1F3534', '#3D2142', '#2A3142'];   // style 'robes': long dark robes and pointed hats
const TRIM = ['#C9A227', '#B23A3A', '#3F7D4E', '#3A5DA8', '#8A6BBE'];

function heightGrid(world) {
  const { pos, mat, materials, count } = world;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < count * 9; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); }
  const nx = Math.ceil((x1 - x0) / CELL) + 1, ny = Math.ceil((y1 - y0) / CELL) + 1;
  const H = new Float32Array(nx * ny).fill(-Infinity), W = new Uint8Array(nx * ny);
  const walk = materials.map((m) => !m.water && !m.bg && WALKABLE.test(m.id));
  for (let t = 0; t < count; t++) {
    const o = t * 9;
    const ax = pos[o], ay = pos[o + 1], az = pos[o + 2], bx = pos[o + 3], by = pos[o + 4], bz = pos[o + 5], cx = pos[o + 6], cy = pos[o + 7], cz = pos[o + 8];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;   // vertical faces cover no ground seen from above
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const crx = uy * vz - uz * vy, cry = uz * vx - ux * vz, crz = ux * vy - uy * vx;
    const flat = Math.abs(crz) / (Math.hypot(crx, cry, crz) || 1) > 0.85;
    const ok = walk[mat[t]] && flat;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / CELL)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / CELL)), j1 = Math.min(ny - 1, Math.ceil((Math.max(ay, by, cy) - y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * CELL, py = y0 + j * CELL;
      const w1 = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / area;
      const w2 = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / area;
      const w3 = 1 - w1 - w2;
      if (w1 < -1e-4 || w2 < -1e-4 || w3 < -1e-4) continue;
      const z = w1 * az + w2 * bz + w3 * cz, k = j * nx + i;
      if (z > H[k] + 1e-4) { H[k] = z; W[k] = ok ? 1 : 0; }
      else if (Math.abs(z - H[k]) <= 1e-4 && !ok) W[k] = 0;
    }
  }
  // Keep a margin: a cell is usable only when it and its eight neighbours are walkable and level enough.
  const OK = new Uint8Array(nx * ny);
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i;
    if (!W[k]) continue;
    let good = true;
    for (let dj = -1; dj <= 1 && good; dj++) for (let di = -1; di <= 1; di++) {
      const n = k + dj * nx + di;
      if (!W[n] || Math.abs(H[n] - H[k]) > STEP_UP) { good = false; break; }
    }
    OK[k] = good ? 1 : 0;
  }
  return { nx, ny, x0, y0, H, OK };
}

// Every connected walkable area (beach, pitch, courtyard, forest paths…), biggest first; tiny scraps are left out.
function patches(g) {
  const { nx, ny, H, OK } = g, pid = new Int32Array(nx * ny).fill(-1), list = [];
  for (let s = 0; s < nx * ny; s++) {
    if (!OK[s] || pid[s] >= 0) continue;
    const id = list.length, cells = [s]; pid[s] = id;
    for (let q = 0; q < cells.length; q++) {
      const k = cells[q];
      for (const n of [k - 1, k + 1, k - nx, k + nx]) {
        if (n < 0 || n >= nx * ny || !OK[n] || pid[n] >= 0 || Math.abs(H[n] - H[k]) > STEP_UP) continue;
        pid[n] = id; cells.push(n);
      }
    }
    list.push({ id, cells });
  }
  const keep = list.filter((p) => p.cells.length >= 60);
  for (const p of list) if (p.cells.length < 60) for (const k of p.cells) pid[k] = -1;
  return { pid, list: keep.sort((a, c) => c.cells.length - a.cells.length) };
}

function makePerson(i, style) {
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0 });
  // Each walker gets a different shirt; the rest is shuffled by a fixed seed.
  const pick = (list, k) => list[(i + Math.floor(R(7, k) * list.length)) % list.length];
  const skin = m(pick(SKIN, 31)), shirt = m(pick(SHIRTS, 32));
  const pants = m(PANTS[Math.floor(R(i, 33) * PANTS.length)]), hair = m(HAIR[Math.floor(R(i, 34) * HAIR.length)]), shoe = m('#2A2A30');
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const part = (geo, mat, x, y, z, parent = body) => { const p = new THREE.Mesh(geo, mat); p.position.set(x, y, z); p.castShadow = true; p.receiveShadow = true; parent.add(p); return p; };
  const limb = (x, y, parent = body) => { const p = new THREE.Group(); p.position.set(x, y, 0); parent.add(p); return p; };
  // Legs swing from the hips, arms from the shoulders. Forward is +z.
  const legs = [-1, 1].map((s) => {
    const hip = limb(s * 0.075, 0.4);
    part(new THREE.BoxGeometry(0.11, 0.36, 0.12), pants, 0, -0.18, 0, hip);
    part(new THREE.BoxGeometry(0.12, 0.06, 0.17), shoe, 0, -0.37, 0.025, hip);
    return hip;
  });
  part(new THREE.BoxGeometry(0.3, 0.36, 0.19), shirt, 0, 0.58, 0);
  const arms = [-1, 1].map((s) => {
    const sh = limb(s * 0.19, 0.74);
    part(new THREE.BoxGeometry(0.08, 0.27, 0.09), shirt, 0, -0.12, 0, sh);
    part(new THREE.BoxGeometry(0.075, 0.07, 0.08), skin, 0, -0.29, 0, sh);
    return sh;
  });
  if (style === 'robes') {
    // A long robe over the body (legs swing underneath, shoes peek out), sleeves in robe colour, a pointed hat
    const robe = m(pick(ROBES, 35)), trim = m(pick(TRIM, 36));
    part(new THREE.CylinderGeometry(0.17, 0.24, 0.66, 12), robe, 0, 0.42, 0);
    part(new THREE.CylinderGeometry(0.175, 0.175, 0.05, 12), trim, 0, 0.7, 0);
    for (const a of arms) a.children.forEach((c, k) => { if (k === 0) c.material = robe; });
    part(new THREE.CylinderGeometry(0.25, 0.25, 0.025, 16), robe, 0, 1.06, 0);
    const hat = part(new THREE.ConeGeometry(0.15, 0.4, 12), robe, 0, 1.27, -0.02);
    hat.rotation.x = -0.18;
    part(new THREE.CylinderGeometry(0.152, 0.155, 0.04, 12), trim, 0, 1.09, 0);
  }
  part(new THREE.SphereGeometry(0.17, 14, 10), skin, 0, 0.95, 0);
  const cap = part(new THREE.SphereGeometry(0.178, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.965, -0.012);
  cap.rotation.x = -0.25;
  return { g, body, legs, arms };
}

/** Adds `count` walkers to the scene; returns an update(t, dt) for the life loop, or null if there is nowhere to walk. */
export function addWalkers(scene, world, count, style = '') {
  if (!count || !world.count) return null;
  const grid = heightGrid(world), { nx, x0, y0, H } = grid;
  const { pid, list } = patches(grid);
  if (!list.length) return null;
  const walkable = (k) => k >= 0 && k < pid.length && pid[k] >= 0;
  const cellPos = (k) => [x0 + (k % nx) * CELL, y0 + Math.floor(k / nx) * CELL];
  const cellAt = (x, y) => Math.round((y - y0) / CELL) * nx + Math.round((x - x0) / CELL);
  const ground = (x, y) => { const k = cellAt(x, y); return walkable(k) ? H[k] : null; };

  // Straight line between two cells stays on the patch and never climbs more than a step at a time.
  const clear = (a, b) => {
    const [ax, ay] = cellPos(a), [bx, by] = cellPos(b), n = Math.ceil(Math.hypot(bx - ax, by - ay) / (CELL * 0.5));
    let prev = H[a];
    for (let s = 1; s <= n; s++) {
      const k = cellAt(ax + ((bx - ax) * s) / n, ay + ((by - ay) * s) / n);
      if (!walkable(k) || pid[k] !== pid[a] || Math.abs(H[k] - prev) > STEP_UP) return false;
      prev = H[k];
    }
    return true;
  };
  // Breadth-first way across the patch, then pulled straight where the line is clear.
  const route = (from, to) => {
    const back = new Int32Array(nx * grid.ny).fill(-1), q = [from];
    back[from] = from;
    for (let i = 0; i < q.length && back[to] < 0; i++) {
      const k = q[i];
      for (const n of [k - 1, k + 1, k - nx, k + nx]) {
        if (!walkable(n) || pid[n] !== pid[from] || back[n] >= 0 || Math.abs(H[n] - H[k]) > STEP_UP) continue;
        back[n] = k; q.push(n);
      }
    }
    if (back[to] < 0) return null;
    const raw = [to];
    while (raw[raw.length - 1] !== from) raw.push(back[raw[raw.length - 1]]);
    raw.reverse();
    const out = [raw[0]];
    for (let i = 0; i < raw.length - 1;) {
      let j = raw.length - 1;
      while (j > i + 1 && !clear(raw[i], raw[j])) j--;
      out.push(raw[j]); i = j;
    }
    return out.map(cellPos);
  };

  // Share the walkers out over the areas: bigger areas get more, but every sizeable area gets someone
  // before any area gets a second (weights by the square root of the size).
  const given = list.map(() => 0), weight = list.map((p) => Math.sqrt(p.cells.length));
  const areaFor = () => { let best = 0; for (let a = 1; a < list.length; a++) if ((given[a] + 1) / weight[a] < (given[best] + 1) / weight[best]) best = a; given[best]++; return list[best]; };
  const walkers = [];
  // Pick a spot in the walker's own area that is far from where the others are and are heading,
  // and not right where it is standing: a few seeded candidates, the most open one wins.
  const pickSpot = (w, area, salt) => {
    let best = null, score = -Infinity;
    for (let c = 0; c < 10; c++) {
      const k = area.cells[Math.floor(R(w.i * 131 + salt * 17 + c, 43) * area.cells.length)], [x, y] = cellPos(k);
      let near = 8;
      for (const o of walkers) {
        if (o === w || o.area !== area) continue;
        near = Math.min(near, Math.hypot(o.x - x, o.y - y), o.goal ? Math.hypot(o.goal[0] - x, o.goal[1] - y) : 8);
      }
      const away = w.x === undefined ? 4 : Math.min(6, Math.hypot(w.x - x, w.y - y));
      const sc = near + 0.4 * away + R(w.i + c, 47 + salt) * 0.8;
      if (sc > score) { score = sc; best = k; }
    }
    return best;
  };
  for (let i = 0; i < count; i++) {
    const p = makePerson(i, style), area = areaFor();
    scene.add(p.g);
    const w = { ...p, i, area, path: [], wait: R(i, 41) * 2.5, trip: 0, heading: R(i, 42) * Math.PI * 2, stride: 0, goal: null };
    const start = pickSpot(w, area, 0), [sx, sy] = cellPos(start);
    Object.assign(w, { x: sx, y: sy, z: H[start] });
    walkers.push(w);
  }

  const place = (w) => {
    const [tx, ty, tz] = toThree(w.x, w.y, w.z);
    w.g.position.set(tx, ty, tz);
    w.g.rotation.y = w.heading;
  };
  walkers.forEach(place);

  return (t, dt) => {
    if (!dt) return;
    for (const w of walkers) {
      if (w.wait > 0) {
        // Standing: limbs ease back to rest.
        w.wait -= dt;
        for (const l of [...w.legs, ...w.arms]) l.rotation.x *= Math.max(0, 1 - dt * 8);
        w.body.position.y *= Math.max(0, 1 - dt * 8);
        if (w.wait <= 0) {
          w.trip++;
          const goal = pickSpot(w, w.area, w.trip);
          w.goal = cellPos(goal);
          let from = cellAt(w.x, w.y);
          if (!walkable(from) || pid[from] !== w.area.id) {   // rounding put us just off the area: start from its nearest cell
            let d = Infinity;
            for (const k of w.area.cells) { const [x, y] = cellPos(k), e = (x - w.x) ** 2 + (y - w.y) ** 2; if (e < d) { d = e; from = k; } }
          }
          w.path = route(from, goal) || [];
          if (!w.path.length) w.wait = 0.5;
        }
        continue;
      }
      const target = w.path[0];
      if (!target) { w.wait = 1 + R(w.i * 97 + w.trip, 44) * 3; continue; }
      const dx = target[0] - w.x, dy = target[1] - w.y, d = Math.hypot(dx, dy), step = SPEED * dt;
      if (d <= step) { w.x = target[0]; w.y = target[1]; w.path.shift(); }
      else { w.x += (dx / d) * step; w.y += (dy / d) * step; }
      // Face the way we're walking (world x/y → three's x/-z), turning smoothly.
      if (d > 1e-3) {
        const want = Math.atan2(dx, -dy);   // model faces +z; world +y is three's -z
        let diff = want - w.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        w.heading += diff * Math.min(1, dt * 8);
      }
      const gz = ground(w.x, w.y);
      if (gz !== null) w.z += (gz - w.z) * Math.min(1, dt * 12);
      w.stride += step / 0.32;
      const swing = Math.sin(w.stride * Math.PI);
      w.legs[0].rotation.x = swing * 0.6; w.legs[1].rotation.x = -swing * 0.6;
      w.arms[0].rotation.x = -swing * 0.5; w.arms[1].rotation.x = swing * 0.5;
      w.body.position.y = Math.abs(swing) * 0.025;
      place(w);
    }
  };
}

/**
 * Broom riders: robed people seated on broomsticks, flying loops round a centre (actor kind 'brooms').
 * a = { at: [x, y, z] world centre, r: loop radius, count, style, spots? }. With spots ([[x, y, z, r?], …], world
 * coordinates) each rider loops round its own spot instead of all sharing `at`, so they spread over the world. Each rider has its own loop size, height,
 * speed and direction; they rise and dip as they go and lean into the turn.
 */
export function addFlyers(scene, a, { toThree: tt = toThree } = {}) {
  const n = a.count || (a.spots ? a.spots.length : 3), riders = [];
  const centres = (a.spots && a.spots.length ? a.spots : [[...a.at, a.r]]).map(([x, y, z, r]) => [...tt(x, y, z), r ?? a.r]);
  const broomWood = new THREE.MeshStandardMaterial({ color: '#7A5233', roughness: 0.9 });
  const straw = new THREE.MeshStandardMaterial({ color: '#C9A45C', roughness: 1 });
  for (let i = 0; i < n; i++) {
    const p = makePerson(20 + i, a.style || 'robes');
    // Seated: legs forward, arms reaching to the handle, body a little forward
    p.legs.forEach((l, k) => { l.rotation.x = -1.35; l.rotation.z = (k ? -1 : 1) * 0.12; });
    p.arms.forEach((l) => { l.rotation.x = -1.0; });
    p.body.position.y = -0.38;
    p.body.rotation.x = 0.15;
    // The broom along +z (forward), under the rider
    const broom = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.55, 6), broomWood);
    stick.rotation.x = Math.PI / 2; stick.position.set(0, 0, 0.15);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 8), straw);
    tail.rotation.x = Math.PI / 2; tail.position.set(0, 0, -0.75);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8), broomWood);
    band.rotation.x = Math.PI / 2; band.position.set(0, 0, -0.5);
    for (const m of [stick, tail, band]) { m.castShadow = true; broom.add(m); }
    p.body.add(broom); broom.position.set(0, 0.42, 0);
    const roll = new THREE.Group(); roll.add(p.body); p.g.add(roll);
    scene.add(p.g);
    const [cx, cy, cz, cr] = centres[i % centres.length];
    riders.push({ ...p, roll, cx, cy, cz, ph: R(i, 51) * Math.PI * 2, r: cr * (0.7 + R(i, 52) * 0.6), sq: 0.55 + R(i, 53) * 0.45,
      h: (R(i, 54) - 0.5) * 1.6, sp: (0.32 + R(i, 55) * 0.2) * (i % 2 ? -1 : 1), bob: 1 + R(i, 56) });
  }
  return (t) => {
    for (const f of riders) {
      const ang = f.ph + t * f.sp, s = Math.sign(f.sp);
      const x = f.cx + Math.cos(ang) * f.r, z = f.cz - Math.sin(ang) * f.r * f.sq;
      const y = f.cy + f.h + Math.sin(ang * 2 + f.ph) * 0.7 + Math.sin(t * 2.3 * f.bob + f.ph) * 0.08;
      f.g.position.set(x, y, z);
      // velocity in three's x/z → yaw so +z (the broom's front) points along it
      const vx = -Math.sin(ang) * f.r * s, vz = -Math.cos(ang) * f.r * f.sq * s;
      f.g.rotation.y = Math.atan2(vx, vz);
      f.roll.rotation.z = 0.35 * s;                                   // lean into the turn
      f.roll.rotation.x = -Math.cos(ang * 2 + f.ph) * 0.18;           // nose up when climbing
    }
  };
}
