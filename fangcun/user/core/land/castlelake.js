// Castle Lake: the landform for worlds whose biggest matter carries style "castle" (a school of magic).
// It has its own skeleton, not the hill town's:
//   back left   a rock crag rising from the lake; the biggest matter's parts stand on it as stone halls
//               (castleHall, floors by count), joined by crenellated walls; the tallest landmark stands at its front
//   front left  a dark lake with boats and fish, a little jetty, spilling over the front edge as a waterfall
//   back right  a mountain (snowy, with snow falling, when a snow_mountain matter is among the three);
//               a ledge on it for a landmark, and a stone viaduct from the mountain to the crag
//   middle right a flat pitch (a landmark like goal hoops stands on it)
//   front right a dark pine forest
//   in the cliff the room matter, if any, is a lit room cut into the crag's face, looking over the lake
// Stairs climb the crag's face from the shore to the castle gate, with lanterns.
import * as L from '../library.js';
import { MATERIALS } from '../materials.js';
import { noise2 } from '../rng.js';
import { floorsFor } from '../rules.js';
import { FIT, OUTDOOR } from '../place/kinds.js';
import { homeRoom, ROOM_KINDS } from '../place/home.js';
import { stairs, stoneLantern } from '../place/parts.js';
import { byCount, smooth } from '../place/util.js';
import { castleHall } from '../place/castle.js';
import { begin, carve, claims, distTo, drawCreek, edgeFall, edgeTrees, end, flatten, groundMaterials, H, label, rim, routeCreek, scatter, T, terrain, tree } from './kit.js';
import { itemsOf, marksOf, placeOutdoor } from './dress.js';

export function buildCastleLake(world, plan, opts) {
  const { main, extras } = plan;
  const { seed, b, ctx, lines } = begin(world, opts);
  lines.push(...plan.lines);
  const rand = ctx.rand('castlelake');
  const parts = byCount(main.parts || []);
  const lv = floorsFor(parts[0]?.count || main.count);
  const snowy = !!extras.snow_mountain, home = extras.room || null;
  const cl = claims();

  // ---------------------------------------------------------------- where everything goes
  const crH = 3.6 + 0.15 * lv;                                   // crag top, above the base
  const crag = { x0: -11.7, x1: 2.9, y0: 0.6, y1: 11.7 };
  const lake = { x: -5.0, y: -6.0, rx: 6.4, ry: 4.4, level: -0.18 };
  const peak = { x: 9.0, y: 9.0, h: (snowy ? 8.2 : 5.6) + 0.3 * lv };
  const room = home ? { x0: -9.4, x1: -3.6, y0: 0.6, y1: 4.1 } : null;
  const pitch = { x: 7.4, y: 0.6, w: 7.0, d: 5.2, h: 0.3 };
  const ledge = { x: 6.3, y: 5.6, w: 3.6, d: 2.8, h: 2.5, edge: 0.6 };
  const shorePad = { x: -6.5, y: -0.4, w: 8.2, d: 2.0, h: 0.25, edge: 0.5 };
  const stair = { x: 1.6, y0: -2.9, y1: crag.y0, w: 1.1 };
  const viaduct = { x0: crag.x1 - 0.2, x1: 7.6, y: 9.0, d: 0.9 };
  const pads = [pitch, ledge, shorePad];
  const inRect = (x, y, r, m = 0) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;
  const rectOut = (x, y, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.y0 - y, 0, y - r.y1));
  cl.add((crag.x0 + crag.x1) / 2, (crag.y0 + crag.y1) / 2, crag.x1 - crag.x0, crag.y1 - crag.y0, 'crag');
  cl.add(pitch.x, pitch.y, pitch.w, pitch.d, 'pitch');
  cl.add(stair.x, (stair.y0 + stair.y1) / 2, stair.w + 0.6, stair.y1 - stair.y0, 'stairs');

  // Landmarks: goal-like things to the pitch, the tallest to the crag front, the next to the mountain ledge
  const slots = {
    crag: { x: 0.5, y: 2.6, w: 3.4, d: 2.6, key: 'crag', z: T + crH },
    ledge: { x: ledge.x, y: ledge.y, w: 3.4, d: 2.4, key: 'ledge', z: T + ledge.h + 0.04 },
    pitch: { x: pitch.x, y: pitch.y + 0.9, w: 3.4, d: 2.6, key: 'pitch', z: T + pitch.h },
  };
  const marks = [...marksOf(main), ...Object.values(extras).flatMap(marksOf)];
  const tall = (m) => ctx.itemMeta(m.name)?.height ?? 3;
  const used = [], free = new Set(['crag', 'ledge', 'pitch']);
  for (const m of marks.filter((m) => /hoop|goal|pitch|field/.test(m.name))) if (free.delete('pitch')) used.push({ m, slot: slots.pitch });
  for (const m of marks.filter((m) => !used.some((u) => u.m === m)).sort((a, c) => tall(c) - tall(a))) {
    const k = ['crag', 'ledge', 'pitch'].find((s) => free.has(s));
    if (!k) { lines.push(`landmark ${m.name} (${m.part}): no slot left`); continue; }
    free.delete(k); used.push({ m, slot: slots[k] });
  }

  // ---------------------------------------------------------------- the ground
  const mountain = (x, y) => peak.h * Math.exp(-(((x - peak.x) ** 2 + (y - peak.y) ** 2) / 26) * 1.1)
    + 0.55 * peak.h * Math.exp(-(((x - 4.6) ** 2 + (y - 11.2) ** 2) / 9) * 1.2);
  const ground0 = (x, y) => {
    let h = 0.22 + (noise2(x * 0.2, y * 0.2, seed + 2) - 0.5) * 0.4 + mountain(x, y);
    // the crag: steep sides, a slightly rough rim
    const k = 1 - smooth(0.0, 0.55, rectOut(x, y, crag));
    h = Math.max(h, (crH + (noise2(x * 0.9, y * 0.9, seed + 5) - 0.5) * 0.25 * (1 - k)) * k);
    return h;
  };
  const lakeR = (x, y) => Math.hypot((x - lake.x) / lake.rx, (y - lake.y) / lake.ry);
  const outlet = routeCreek([[lake.x - 0.2, lake.y - lake.ry * 0.85], [lake.x - 0.4, -H + 0.6], [lake.x - 0.4, -H - 0.2]], ground0, { level: lake.level });
  const height = (x, y) => {
    if (room && inRect(x, y, room, 0.02)) return shorePad.h;           // the room's hollow in the cliff
    let h = flatten(ground0(x, y), x, y, pads);
    const pr = lakeR(x, y);
    if (pr < 1.3) h = Math.min(h, lake.level - 0.7 * (1 - Math.min(1, pr * pr)) + smooth(0.9, 1.3, pr) * 3);
    if (distTo(x, y, outlet) < 0.6) h = carve(h, x, y, outlet, { inner: 0.2, outer: 0.55 });   // carve caps everything else, so only near the creek
    return Math.max(-0.9, h);
  };
  groundMaterials(b, { peak: snowy ? peak.h : 0 });
  b.custom.lake_dark = { ...MATERIALS.water, id: 'lake_dark', c: '#4C8197', opacity: 0.72 };
  b.custom.night_grass = { ...MATERIALS.grass, id: 'night_grass', c: '#6FA35A' };
  b.mat('lake_dark');
  const ground = (x, y, z, nx, ny, nz) => {
    const hz = z - T, pr = lakeR(x, y);
    if (pr < 1.02 && hz < 0.05) return pr < 0.6 ? 'sea_floor_deep' : 'sea_floor_mid';
    if (pr < 1.14) return noise2(x * 1.3, y * 1.3, seed + 9) > 0.55 ? 'mrock' : 'sand';
    if (snowy && hz > peak.h * 0.42 + (noise2(x * 0.8, y * 0.8, seed) - 0.5) * 0.8 && !inRect(x, y, crag, 0.3)) return 'mountain_scene';
    if (nz < 0.74) return 'mrock';
    if (inRect(x, y, crag, -0.1) && hz > crH - 0.4) return noise2(x * 0.5, y * 0.5, seed + 4) > 0.55 ? 'paving_plaza' : 'night_grass';
    if (x > 3.0 && y < -2.4) return noise2(x * 0.55, y * 0.55, seed + 12) > 0.62 ? 'leaf_litter' : 'forest_floor';
    if (Math.abs(x - pitch.x) < pitch.w / 2 && Math.abs(y - pitch.y) < pitch.d / 2) return 'grass';
    return noise2(x * 0.6, y * 0.6, seed + 11) > 0.7 ? 'leaf_light_ground' : 'night_grass';
  };
  const cut = (x, y, z) => (z > T + 1.0 ? 'mrock_cut' : 'soil_top');
  const zAt = terrain(b, { height, ground, cut, mats: ['sea_floor_deep', 'sea_floor_mid', 'grass', 'night_grass', 'sand', 'mrock', 'mrock_cut', 'soil_top', 'leaf_light_ground', 'forest_floor', 'leaf_litter', 'paving_plaza', ...(snowy ? ['mountain_scene'] : [])] });

  // ---------------------------------------------------------------- the lake: dark water, rocks, reeds, a jetty, boats, fish
  const rl = ctx.rand('castlelake:lake');
  b.object(() => {
    const pts = [];
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; pts.push([lake.x + Math.cos(a) * lake.rx * 1.06, lake.y + Math.sin(a) * lake.ry * 1.06]); }
    b.extrude(pts, 'z', T + lake.level - 0.02, T + lake.level + 0.02, 'lake_dark');
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2 + rl() * 0.2, x = lake.x + Math.cos(a) * lake.rx * 1.1, y = lake.y + Math.sin(a) * lake.ry * 1.1;
      if (distTo(x, y, outlet) < 0.9 || Math.abs(x - stair.x) < 1.2) continue;
      b.sphere(x, y, zAt(x, y) + 0.05, 0.18 + rl() * 0.18, 'rock_garden', { sx: 1.3, sz: 0.6, segs: 8, rings: 5 });
    }
    for (let k = 0; k < 14; k++) {
      const a = Math.PI * (0.9 + k * 0.06) + rl() * 0.05, x = lake.x + Math.cos(a) * lake.rx * 1.0, y = lake.y + Math.sin(a) * lake.ry * 1.0;
      b.cyl(x, y, T + lake.level - 0.05, 0.025, 0.6 + rl() * 0.4, 'leaf_dark', { r2: 0.01, sides: 4 });
    }
  });
  // jetty from the shore below the room out over the water
  const jx = -2.6;
  b.object(() => {
    b.box(jx - 0.55, -3.3, T + lake.level + 0.18, jx + 0.55, -0.4, T + lake.level + 0.28, 'deck');
    for (const y of [-3.2, -2.2, -1.2]) for (const s of [-1, 1]) b.cyl(jx + s * 0.48, y, T + lake.level - 0.6, 0.07, 0.95, 'wood_dark', { sides: 6 });
  });
  cl.add(jx, -1.9, 1.6, 3.2, 'jetty');
  const boats = [[jx - 1.3, -2.8, 15], [lake.x - 1.8, lake.y + 0.6, -30], [lake.x + 2.2, lake.y - 1.4, 60]];
  if ([...itemsOf(main), ...Object.values(extras).flatMap(itemsOf)].some((it) => it.kind === 'boat')) {
    // little wooden rowing boats with a lantern at the bow (the library boat is a white motorboat)
    const rowboat = () => {
      b.extrude([[-0.75, 0.26], [-0.7, 0.04], [-0.45, 0], [0.45, 0], [0.8, 0.26], [0.75, 0.3], [-0.72, 0.3]], 'y', -0.28, 0.28, 'wood_dark');
      b.box(-0.62, -0.22, 0.18, 0.62, 0.22, 0.22, 'wood');
      for (const x of [-0.3, 0.25]) b.box(x - 0.06, -0.24, 0.22, x + 0.06, 0.24, 0.26, 'wood_light');
      b.box(0.64, -0.02, 0.3, 0.68, 0.02, 0.62, 'metal_dark');
      b.box(0.6, -0.06, 0.58, 0.72, 0.06, 0.7, 'glass_warm');
    };
    for (const [x, y, r] of boats) { b.object(() => b.at(x, y, T + lake.level - 0.04, { rot: r }, rowboat)); b.light(x, y, T + lake.level + 0.7, '#FFC27A', 0.5, 2.2); }
    lines.push('Castle Lake: boats on the lake');
  }
  b.actor('fish', { paths: [[lake.x, lake.y, T + lake.level - 0.3, 1.6], [lake.x + 2.4, lake.y - 0.6, T + lake.level - 0.35, 0.9], [lake.x - 2.6, lake.y + 0.4, T + lake.level - 0.3, 1.1], [lake.x + 0.8, lake.y + 1.6, T + lake.level - 0.3, 0.7]] });
  drawCreek(b, outlet, 0.6);
  edgeFall(b, 'front', outlet[outlet.length - 1][0], T + outlet[outlet.length - 1][2], { w: 1.2 });

  // ---------------------------------------------------------------- the castle on the crag
  const hallLots = [
    { x0: -7.4, y0: 5.6, w: 5.8, d: 5.6 },
    { x0: -11.3, y0: 8.0, w: 3.6, d: 3.4 },
    { x0: -11.3, y0: 4.4, w: 3.6, d: 3.2 },
  ];
  parts.slice(0, 3).forEach((p, i) => {
    const lot = hallLots[i];
    let hgt = 0;
    b.at(0, 0, crH, () => { hgt = castleHall(b, ctx, p, lot.x0, lot.y0, lot.w, lot.d, i === 2 ? { fh: 1.35 } : {}); });
    lines.push(`Castle Lake · hall ${label(p)}: ${p.count} matters → ${floorsFor(p.count)} floors (${hgt.toFixed(1)} m)`);
  });
  for (const p of parts.slice(3)) lines.push(`Castle Lake · ${label(p)}: only three halls fit on the crag, not drawn`);
  // crenellated curtain walls along the crag's edges, with gaps for the stair and the viaduct
  const zc = T + crH;
  const wallRun = (x0, y0, x1, y1) => b.object(() => {
    const alongX = Math.abs(x1 - x0) > Math.abs(y1 - y0), t = 0.28, hgt = 0.7;
    if (alongX) b.box(Math.min(x0, x1), y0 - t / 2, zc - 0.1, Math.max(x0, x1), y0 + t / 2, zc + hgt, 'stone');
    else b.box(x0 - t / 2, Math.min(y0, y1), zc - 0.1, x0 + t / 2, Math.max(y0, y1), zc + hgt, 'stone');
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(y1 - y0), n = Math.floor(len / 0.36);
    for (let k = 0; k < n; k += 2) {
      const a = (alongX ? Math.min(x0, x1) : Math.min(y0, y1)) + k * 0.36;
      if (alongX) b.box(a, y0 - t / 2, zc + hgt, a + 0.2, y0 + t / 2, zc + hgt + 0.16, 'stone');
      else b.box(x0 - t / 2, a, zc + hgt, x0 + t / 2, a + 0.2, zc + hgt + 0.16, 'stone');
    }
  });
  const fy = crag.y0 + 0.18, rx = crag.x1 - 0.18;
  wallRun(crag.x0 + 0.2, fy, stair.x - 0.8, fy);
  wallRun(stair.x + 0.8, fy, rx, fy);
  wallRun(rx, crag.y0 + 0.2, rx, viaduct.y - viaduct.d / 2 - 0.1);
  wallRun(rx, viaduct.y + viaduct.d / 2 + 0.1, rx, crag.y1 - 0.2);
  // gate towers either side of the stair head
  for (const s of [-1, 1]) b.object(() => {
    const x = stair.x + s * 0.95;
    b.cyl(x, fy, zc - 0.2, 0.34, 1.6, 'stone', { sides: 12 });
    b.cyl(x, fy, zc + 1.4, 0.4, 0.95, 'roof_grey', { sides: 12, r2: 0 });
    b.box(x - 0.05, fy - 0.36, zc + 0.6, x + 0.05, fy - 0.3, zc + 0.95, 'glass_warm');
  });

  // ---------------------------------------------------------------- the room in the cliff
  if (room) {
    const R = { ...room, zf: T + shorePad.h + 0.02, zc: T + 2.5 }, rr = ctx.rand(`cliffroom:${home.key}`);
    const res = homeRoom(b, ctx, home, R, rr, { report: false });
    b.object(() => {
      // the crag closes over the room again, and a stone frame with lanterns round the opening
      b.box(room.x0 - 0.05, room.y0, R.zc, room.x1 + 0.05, room.y1 + 0.05, zc, 'mrock');
      b.box(room.x0 - 0.05, room.y0, zc - 0.04, room.x1 + 0.05, room.y1 + 0.05, zc + 0.02, 'paving_plaza');
      b.box(room.x0 - 0.3, room.y0 - 0.22, R.zc, room.x1 + 0.3, room.y0 + 0.02, R.zc + 0.4, 'stone');
      for (const x of [room.x0 - 0.18, room.x1 + 0.18]) b.box(x - 0.14, room.y0 - 0.22, T + shorePad.h, x + 0.14, room.y0 + 0.02, R.zc + 0.4, 'stone');
      b.box(room.x0 - 0.2, room.y0 - 1.0, T + shorePad.h - 0.02, room.x1 + 0.2, room.y0 + 0.02, T + shorePad.h + 0.08, 'deck');
    });
    b.light((room.x0 + room.x1) / 2, room.y0 + 1.6, T + 1.9, '#FFC890', 1.5, 6);
    cl.add((room.x0 + room.x1) / 2, room.y0 - 0.6, room.x1 - room.x0 + 0.6, 1.4, 'room front');
    lines.push(`Castle Lake · ${label(home)}: a lit room cut into the cliff, with ${[...res.placed].join(', ') || 'no room items'}`);
  }

  // ---------------------------------------------------------------- stairs up the cliff, lanterns
  b.object(() => stairs(b, stair.x, stair.y0, stair.y1 + 0.3, zAt(stair.x, stair.y0) - 0.05, zc, stair.w));
  for (const [x, y] of [[stair.x - 0.85, stair.y0 + 0.2], [stair.x + 0.85, stair.y0 + 0.2]]) {
    b.object(() => b.at(x, y, zAt(x, y), () => stoneLantern(b)));
    b.light(x, y, zAt(x, y) + 0.7, '#FFB870', 0.9, 3.5);
  }

  // ---------------------------------------------------------------- the viaduct from the mountain to the crag
  b.object(() => {
    const { x0, x1, y, d } = viaduct, top = zc, n = 4, span = (x1 - x0) / n, ops = [];
    for (let k = 0; k < n; k++) ops.push({ x: x0 + span * (k + 0.5), z: T - 0.2, w: span * 0.62, h: Math.max(1.0, crH - 1.1), arch: true });
    b.wall(x0, x1, y - d / 2, y + d / 2, T - 0.4, top, 'bridge_stone', ops);
    b.box(x0, y - d / 2 - 0.05, top, x1, y + d / 2 + 0.05, top + 0.08, 'paving_plaza');
    for (const s of [-1, 1]) b.box(x0, y + s * (d / 2) - 0.06, top + 0.08, x1, y + s * (d / 2) + 0.06, top + 0.4, 'bridge_stone');
  });
  cl.add((viaduct.x0 + viaduct.x1) / 2, viaduct.y, viaduct.x1 - viaduct.x0, 1.6, 'viaduct');

  // ---------------------------------------------------------------- the pitch
  b.object(() => {
    const x0 = pitch.x - pitch.w / 2 + 0.3, x1 = pitch.x + pitch.w / 2 - 0.3, y0 = pitch.y - pitch.d / 2 + 0.3, y1 = pitch.y + pitch.d / 2 - 0.3, z = T + pitch.h + 0.01;
    for (const [a, c, d, e] of [[x0, y0, x1, y0 + 0.06], [x0, y1 - 0.06, x1, y1], [x0, y0, x0 + 0.06, y1], [x1 - 0.06, y0, x1, y1], [pitch.x - 0.03, y0, pitch.x + 0.03, y1]]) b.box(a, c, z, d, e, z + 0.02, 'lane');
  });

  // ---------------------------------------------------------------- landmarks
  for (const { m, slot } of used) {
    ctx.placeLandmark(m.name, slot, m.part);
    lines.push(`Castle Lake · landmark ${m.name} (${m.part}): on the ${slot.key}`);
    if (slot.key === 'ledge') b.object(() => {
      const x0 = ledge.x - ledge.w / 2, x1 = ledge.x + ledge.w / 2, y0 = ledge.y - ledge.d / 2;
      b.box(x0 - 0.1, y0 - 0.14, T + ledge.h - 1.4, x1 + 0.1, y0 + 0.05, T + ledge.h + 0.06, 'stone_wall');
      b.box(x0, y0, T + ledge.h - 0.02, x1, ledge.y + ledge.d / 2, T + ledge.h + 0.04, 'paving_plaza');
      stairs(b, x0 + 0.6, y0 - 2.0, y0, zAt(x0 + 0.6, y0 - 2.0) - 0.05, T + ledge.h, 0.8);
    });
    cl.add(slot.x, slot.y, slot.w + 0.4, slot.d + 0.4, 'landmark');
  }

  // ---------------------------------------------------------------- other outdoor items (greenhouse, mushrooms, …)
  const out = [], seen = new Set(['boat', 'ski_mountain']);
  for (const r of [main, ...Object.values(extras)]) for (const it of itemsOf(r)) {
    if (r === home && ROOM_KINDS.has(it.kind)) continue;
    if (seen.has(it.kind) || ROOM_KINDS.has(it.kind)) continue;
    seen.add(it.kind); out.push(it);
  }
  const spots = [
    { x: -0.2, y: 6.6, size: 'big', z: zc },       // on the crag, between the halls and the viaduct
    { x: 6.2, y: -5.6, size: 'small' }, { x: 8.6, y: -8.4, size: 'small' },   // forest clearings
    { x: 4.4, y: -3.4, size: 'big' }, { x: -10.6, y: -0.6, size: 'small' },
  ].filter((s) => s.z || cl.free(s.x, s.y, 0.3));
  const zSpot = (x, y) => spots.find((s) => s.x === x && s.y === y && s.z)?.z ?? zAt(x, y);
  placeOutdoor(b, ctx, out, spots, zSpot, lines, 'Castle Lake', { OUTDOOR, FIT });

  // ---------------------------------------------------------------- trees: the dark forest, pines on the mountain, a few on the crag
  const rv = ctx.rand('castlelake-veg'), taken = [];
  const okAt = (x, y, m = 0.5) => cl.free(x, y, m) && lakeR(x, y) > 1.18 && distTo(x, y, outlet) > 0.8 && !(room && inRect(x, y, room, 1.2));
  for (const [x, y] of scatter(rv, { n: 34, box: [3.2, -11.5, 11.5, -3.2], gap: 0.85, taken, ok: (x, y) => okAt(x, y, 0.3) })) tree(b, x, y, zAt(x, y) - 0.08, rv() < 0.8 ? 'pine' : 'cypress', rv, 0.9 + rv() * 0.35);
  for (const [x, y] of scatter(rv, { n: 22, box: [3.4, 3.6, 11.6, 11.6], gap: 1.0, taken, ok: (x, y) => okAt(x, y) && zAt(x, y) - T > 0.8 && zAt(x, y) - T < peak.h * 0.75 })) tree(b, x, y, zAt(x, y) - 0.08, snowy ? 'snowpine' : 'pine', rv);
  for (const [x, y] of scatter(rv, { n: 8, box: [-11.4, -11.4, 2.0, -0.4], gap: 1.6, taken, ok: (x, y) => okAt(x, y, 0.6) && Math.abs(x - stair.x) > 1.4 && !(x > jx - 1 && x < jx + 1) })) tree(b, x, y, zAt(x, y) - 0.05, rv() < 0.5 ? 'willow' : 'birch', rv, 0.85);
  b.object(() => {
    for (const [x, y] of scatter(rv, { n: 26, box: [-11.6, -11.6, 11.6, 11.6], gap: 0.8, taken, ok: (x, y) => okAt(x, y, 0.3) && !inRect(x, y, crag, 0.2) && zAt(x, y) - T < 2.2 })) {
      b.at(x, y, zAt(x, y) - 0.03, () => L.bush(b, 0.2 + rv() * 0.12, 3, rv));
    }
  });
  edgeTrees(b, zAt, rv, [[11.55, -6.2, 'pine'], [8.2, -11.55, 'pine'], [11.55, -1.0, 'pine']], (x, y) => !cl.free(x, y, 0.4));
  rim(b, ctx.rand('rim'), zAt, (side, u) => side === 'front' && Math.abs(u - outlet[outlet.length - 1][0]) < 1.0);

  // ---------------------------------------------------------------- life
  const snowing = snowy && byCount(extras.snow_mountain.parts || []).some((p) => (p.items || []).some((it) => it.kind === 'ski_mountain'));
  if (snowing) b.actor('snow', { box: [3, 3, peak.h * 0.25, 12, 12, peak.h + 4], count: 240 });
  // broom riders: a few looping over the pitch, one circling the castle towers
  // broom riders, each looping round its own spot: the pitch, the lake, the forest, the castle towers, the mountain
  b.actor('brooms', { at: [pitch.x, pitch.y, T + 4.5], r: 3.0, style: 'robes', spots: [
    [pitch.x, pitch.y, T + pitch.h + 4.0, 2.8],
    [lake.x + 0.5, lake.y + 0.5, T + 3.2, 3.6],
    [7.2, -7.4, T + 5.6, 2.6],
    [-5.0, 6.5, zc + 9.5, 5.0],
    [peak.x - 1.5, peak.y - 1.5, T + peak.h + 1.8, 3.2],
  ] });
  b.actor('birds', { at: [-4, 7, zc + 9], r: 5, count: 4 });
  b.actor('leaves', { box: [3, -11, 0.6, 11, -3, 4.5], count: 30 });
  lines.push(`Castle Lake: crag ${crH.toFixed(1)} m with ${Math.min(3, parts.length)} halls; lake ${(lake.rx * 2).toFixed(0)} × ${(lake.ry * 2).toFixed(0)} m spilling over the front edge; mountain ${peak.h.toFixed(1)} m${snowing ? ' with snow falling' : ''}`);
  return end(b, lines);
}
