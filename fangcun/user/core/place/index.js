// Modified in the j-j-i/Desktopisland fork (2026-12): castle-style lots are drawn as castle halls (castle.js). Original by @chaos-xxl.
// 0.2 融合：一个地方，竖着叠，不横着分（D-225；规则见 COMPOSE.md）。
// 哪件大事放在这个地方的哪一部分由 plan.js 定；这里按部分去画，每一部分按它那件大事的调性长成不同的样子：
//   back   后左的高台：街角 → 楼挨着站在台面上；森林、草地或空着 → 台面按调性长东西。有楼或有家时是石砌的，都没有时是一道石崖
//   home   嵌在高台正面里的剖面房间，门口一块木平台
//   hill   右后的山，水从这里发源：雪山（积雪、松树）、森林（满山的树、林间空地）、草地（缓坡、花）、空着（青山）
//   water  右前的水：池塘（荷叶、锦鲤，从底座前沿泻下去）；海边那件大事在时换成一片海湾，剖面上看得见水和珊瑚
//   garden 左前的园子：踏石、绣球、石灯笼；森林、草地在这里时换成树林或花田
// 一条水从山顶的泉出发，跌几道小瀑布，过桥，汇进池塘或海里；连接件（台阶、木桥、石拱桥、踏石、拱门）把几部分串起来。
// 先排好每样东西的位置（地标的格子、户外物件的空位），再生成地面（用到的空位压平一小块），最后一样样画。
import { Builder } from '../geom.js';
import * as L from '../library.js';
import { MATERIALS } from '../materials.js';
import { noise2 } from '../rng.js';
import { floorsFor, SIDE, TILE } from '../rules.js';
import { background, makeContext, plinth, strata, TOP_LAYERS, worldSeed } from '../scene.js';
import { office, shop, studio } from '../tones.js';
import { planPlace, STATIONS } from '../plan.js';
import { castleHall } from './castle.js';
import { makeCoast } from './coast.js';
import { homeRoom, ROOM_KINDS } from './home.js';
import { BUILDING_KINDS, FIT, OUTDOOR } from './kinds.js';
import { archBridge, bigTree, campfire, carpet, flowers, hayBale, hedge, hydrangea, railing, stairs, stoneLantern, vineRow } from './parts.js';
import { byCount, has, polyDist, resample, ribbon, smooth } from './util.js';

const T = TILE, H = SIDE / 2;
const U = 2.6, ZT = T + U;                        // 高台顶
const OG = 1.7, OF = 1.25;                        // 高台上的楼：首层高、每层高（压矮，免得压住整个画面）
const ROOM = { x0: -6.6, x1: 1.6, y0: -0.2, y1: 4.8 };
const DECK = { x0: -5.8, x1: 1.0, y0: -4.9, y1: -0.2 };
const POND = { x: 1.6, y: -6.7, rx: 3.6, ry: 2.2, level: -0.12 };
const SEA_LEVEL = -0.1;
const STAIR_X = -7.2;
const SPRING = [[10.2, 10.4], [9.9, 8.6], [9.6, 7.4], [9.4, 5.6], [9.3, 4.4], [8.6, 2.4], [8.0, 0.6], [7.2, -1.6], [6.0, -3.6], [4.6, -5.0], [3.0, -6.2], [1.6, -6.7], [1.4, -9.0], [1.35, -11.95]];
// 山上的两层平台（高的在后、低的在前），高度按山高的比例（8 米高的山上是 2.4 米和 1 米）；sy 是格子在平台上往后挪的一点
const LEDGES = [
  { x: 7.4, y: 7.3, w: 3.8, d: 2.4, h8: 2.4, sy: 0.05, slot: { w: 3.6, d: 2.2 } },
  { x: 5.0, y: 3.6, w: 3.4, d: 2.8, h8: 1.0, sy: 0.1, slot: { w: 3.2, d: 2.6 } },
];
// 每一部分能放几个地标；放不下的按这个顺序挪到别处的空格子
const SLOTS = { hill: 2, water: 1, back: 1, garden: 1, home: 0 };
const SPILL = ['water', 'garden', 'back', 'hill'];
const HILL_SPREAD = { snow_mountain: 1, forest: 1.18, meadow: 1.42 };
const BIG_ON_LEDGE = new Set(['tent', 'picnic']);
const SPOT_SIZE = { small: 0.9, big: 2.4, tall: 2.0 };
const TONE_WORD = { snow_mountain: '雪山', forest: '森林', meadow: '草地', beach: '海边', street: '街角', room: '室内房间' };

export function buildPlace(world, { logo = null, items = new Map() } = {}) {
  const seed = worldSeed(world);
  const b = new Builder({ seed });
  const lines = [];
  const ctx = makeContext(b, seed, { logo, items }, lines);
  const plan = planPlace(world), at = plan.at, wild = plan.wild, ambient = plan.ambient;
  const built = at.back?.tone === 'street' ? at.back : null;
  const home = at.home || null;
  const hillR = at.hill || null, hillTone = hillR?.tone || ambient || 'none', snowy = hillTone === 'snow_mountain';
  const backTone = built ? 'street' : at.back?.tone || ambient || 'none';
  const gardenTone = at.garden?.tone || ambient || 'none';
  const seaR = at.water?.tone === 'beach' ? at.water : null;
  const topPart = (r) => byCount(r?.parts || [])[0] || { key: r?.key || '', count: r?.count || 0, items: [] };
  const lvOf = (r) => (r ? floorsFor(topPart(r).count) : 0);
  const coast = seaR ? makeCoast(seed, lvOf(seaR)) : null;
  const inSea = (x, y, m = 0) => !!coast && coast.signed(x, y) < m;
  plinth(b, ctx, coast ? { skipTop: true, skipPebble: (side, u, z) => z > -TOP_LAYERS - 0.1 && (side === 'front' ? u > coast.frontX - 0.6 : u < coast.rightY + 0.6) } : {});
  lines.push(...plan.lines);
  const rand = ctx.rand('place');

  // ---------------------------------------------------------------- 尺寸
  const room = home ? { ...ROOM, zf: T + 0.1, zc: ZT - 0.32 } : null;
  const deck = room ? { ...DECK, z: T + 0.16 } : null;
  const peakPart = hillR ? byCount(hillR.parts || []).find((p) => has(p, 'ski_mountain')) || topPart(hillR) : null;
  const lv = peakPart ? floorsFor(peakPart.count) : 0;
  const peakH = snowy ? 6.0 + lv : hillTone === 'forest' ? 3.4 + 0.6 * lv : hillTone === 'meadow' ? 2.6 + 0.45 * lv : 4.4;
  const lvBack = lvOf(at.back);
  const pond = coast ? null : POND;
  const level = pond ? pond.level : SEA_LEVEL;
  // 海里的小岛（平顶，海边那件大事有地标时地标站在岛上）
  const islet = coast ? { x: 6.6, y: -8.3, r: 1.9, h: 0.75 } : null;

  // ---------------------------------------------------------------- 先排位置：地标的格子、户外物件的空位
  const marksOf = (r) => (r ? byCount(r.parts).flatMap((p) => (p.items || []).filter((it) => it.kind === 'landmark').map((it) => ({ name: it.name, part: p.key }))) : []);
  const marks = { hill: [], water: [], back: [], garden: [], home: [] }, spill = [];
  for (const s of ['hill', 'water', 'back', 'garden', 'home']) for (const m of marksOf(at[s])) (marks[s].length < SLOTS[s] ? marks[s] : spill).push(m);
  for (const m of spill) {
    const s = SPILL.find((k) => marks[k].length < SLOTS[k]);
    if (s) marks[s].push(m); else lines.push(`地标 ${m.name}（${m.part}）：放不下了，先不放`);
  }
  // 户外物件：屋里的进房间、楼里的进楼、滑雪是山上的雪，其余的回到自己那一部分的空位上
  const outdoor = [];
  for (const s of STATIONS) for (const p of byCount(at[s]?.parts || [])) for (const it0 of p.items || []) {
    const it = { ...it0, part: p.key, station: s };
    if (it.kind === 'landmark') continue;
    if (it.kind === 'ski_mountain') { if (s !== 'hill') lines.push(`${it.part}：ski_mountain 只在雪山上下雪，这里没有山，先不摆`); continue; }
    if (s === 'back' && built && BUILDING_KINDS.has(it.kind)) continue;
    if (s === 'home' && ROOM_KINDS.has(it.kind)) continue;
    if (!OUTDOOR[it.kind]) {
      const where = ROOM_KINDS.has(it.kind) ? '屋里' : BUILDING_KINDS.has(it.kind) ? '楼里' : null;
      lines.push(`${it.part}：${where ? `${it.kind} 只能放在${where}，这件大事没有${where === '屋里' ? '房间' : '楼'}` : `不认识 ${it.kind}（物件库里没有，也不是地标）`}，先不摆`);
      continue;
    }
    outdoor.push(it);
  }
  // 山上的平台：地标先占，林间空地上的大件（帐篷、野餐垫）再占剩下的
  const ledgeUse = marks.hill.map((m) => ({ mark: m }));
  for (const it of outdoor) if (it.station === 'hill' && BIG_ON_LEDGE.has(it.kind) && ledgeUse.length < LEDGES.length) { ledgeUse.push({ item: it }); it.onLedge = true; }
  const ledges = ledgeUse.map((use, i) => ({ ...LEDGES[i], h: LEDGES[i].h8 * (peakH / 8), use, stone: snowy || !!use.mark }));
  // 地标格子
  const slotAt = {
    hill: ledges.filter((l) => l.use.mark).map((l) => ({ x: l.x, y: l.y + l.sy, z: T + l.h + 0.04, ...l.slot })),
    water: [coast ? { x: islet.x, y: islet.y + 0.1, z: T + islet.h - 0.02, w: 2.6, d: 2.4 } : { x: 7.4, y: -6.6, w: 3.0, d: 3.0 }],
    back: [built ? { x: -1.0, y: 2.3, z: ZT + 0.05, w: 2.6, d: 2.2 } : { x: -5.0, y: 8.4, z: ZT + 0.05, w: 4.0, d: 3.6 }],
    garden: [{ x: -9.0, y: -8.4, w: 3.0, d: 2.6 }],
  };
  // 户外的空位（三档：small 一米见方，big 两米多，tall 高的东西）；z 没给的站在地面上，用到时压平一小块
  const spotsAt = {
    back: built ? [{ x: -9.9, y: 2.6, z: ZT + 0.05, size: 'small' }]
      : [{ x: -9.0, y: 8.8, z: ZT + 0.05, size: 'tall' }, { x: -3.4, y: 8.8, z: ZT + 0.05, size: 'big' }, { x: -9.8, y: 2.6, z: ZT + 0.05, size: 'small' }, { x: -0.4, y: 9.6, z: ZT + 0.05, size: 'big' }],
    home: deck ? [{ x: -0.3, y: -4.0, z: deck.z, size: 'small', rot: -30 }, { x: -4.6, y: -3.4, z: deck.z, size: 'small', rot: 20 }, { x: -3.0, y: -4.2, z: deck.z, size: 'small' }] : [],
    hill: [{ x: 8.0, y: 9.2, size: 'tall' }, { x: 6.2, y: 5.8, size: 'small' }, { x: 9.4, y: 1.6, size: 'small' }],
    water: pond ? [{ x: 5.6, y: -9.6, size: 'small' }, { x: -0.6, y: -10.4, size: 'big' }] : beachSpots(coast, deck),
    garden: [{ x: -8.6, y: -7.4, size: 'big' }, { x: -4.6, y: -10.0, size: 'big' }, { x: -10.6, y: -2.8, size: 'tall' }, { x: -2.2, y: -6.8, size: 'small' }],
  };
  const claims = [];
  const claim = (x, y, w, d, why) => claims.push({ x0: x - w / 2, y0: y - d / 2, x1: x + w / 2, y1: y + d / 2, why });
  const free = (x, y, r = 0) => !claims.some((c) => x > c.x0 - r && x < c.x1 + r && y > c.y0 - r && y < c.y1 + r);
  for (const s of ['water', 'back', 'garden']) marks[s].forEach((m, i) => { const sl = slotAt[s][i]; claim(sl.x, sl.y, sl.w + 0.6, sl.d + 0.6, `地标 ${m.name}`); });
  const lotPlan = lotsFor(built), lotTaken = new Set(lotPlan.map(([, i]) => i));
  if (lotTaken.has(0)) claim(-8.3, 8.1, 6.2, 6.2, '写字楼');
  if (lotTaken.has(1)) claim(-3.1, 9.15, 4.4, 4.9, '砖楼');
  if (lotTaken.has(2)) claim(-9.8, -2.0, 4.2, 4.0, '小铺子');
  // 物件按顺序挑空位：自己那一部分 → 没有大事的部分 → 别的部分
  const placements = [];
  const order = (s) => [s, ...['garden', 'back', 'water', 'hill'].filter((k) => k !== s && !at[k]), ...['garden', 'back', 'water', 'hill'].filter((k) => k !== s && at[k])];
  for (const it of outdoor) {
    if (it.onLedge) continue;
    const o = OUTDOOR[it.kind];
    let spot = null, where = null;
    // 先找大小正合适的空位，再找大一档的
    for (const s of order(it.station)) {
      for (const size of FIT[o.size]) {
        spot = spotsAt[s].find((sp) => !sp.used && sp.size === size && !inSea(sp.x, sp.y, 0.8) && free(sp.x, sp.y, 0.2));
        if (spot) break;
      }
      if (spot) { where = s; break; }
    }
    if (!spot) { lines.push(`${it.part}：${it.kind} 没有空位了，先不摆`); continue; }
    spot.used = it.kind;
    const sz = SPOT_SIZE[spot.size];
    claim(spot.x, spot.y, sz, sz, it.kind);
    placements.push({ it, spot, where });
  }
  // 站在地面上的格子和空位，地面压平一小块
  const pads = [];
  for (const { spot } of placements) if (spot.z === undefined) pads.push({ x: spot.x, y: spot.y, w: SPOT_SIZE[spot.size], d: SPOT_SIZE[spot.size] });
  if (marks.garden.length) pads.push({ ...slotAt.garden[0] });

  // ---------------------------------------------------------------- 地面：一张高度场，山、岭、溪床、池塘或海都在上面
  const spread = HILL_SPREAD[hillTone] ?? 1.15;
  const hill = (x, y) => {
    const g = (cx, cy, h, r) => h * Math.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (r * r * spread * spread)) * 1.6);
    let h = Math.max(g(9.4, 9.8, peakH, 3.0), g(6.6, 10.8, peakH * 0.62, 2.6), g(10.8, 6.0, peakH * 0.32, 2.2), g(4.4, 11.0, peakH * 0.42, 2.4));
    h += (noise2(x * 0.7, y * 0.7, seed + 3) - 0.5) * 0.5 * smooth(0.5, 2, h);
    // 山只在右后：往左、往前收；贴着右侧的那一段压低，免得切出一面土墙
    h *= smooth(2.6, 5.0, x) * smooth(0.0, 3.6, y);
    return Math.min(h, 0.9 + (H - x) * 2.2);
  };
  const ground0 = hill;
  for (const p of pads) p.h = ground0(p.x, p.y);
  let creek = resample(SPRING.map(([x, y]) => [x, y, 0]), 0.3);
  if (coast) { const k = creek.findIndex(([x, y]) => coast.signed(x, y) < 0); if (k > 0) creek = creek.slice(0, k + 1); }
  const branch = resample([[9.3, 4.4, 0], [10.6, 3.9, 0], [12.0, 3.6, 0]], 0.3);
  // 溪的高度顺着地走，往下游只降不升，降得急的地方攒成一小道跌水；进了池塘或海就是水面
  {
    const wetAt = pond ? (x, y) => Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) < 1 : (x, y) => coast.signed(x, y) < 0;
    let h = Infinity, acc = 0, wet = false;
    for (const p of creek) {
      wet = wet || wetAt(p[0], p[1]);
      const g = wet ? level : Math.max(level, ground0(p[0], p[1]) - 0.15);
      if (h === Infinity || g < h - 0.38) { h = g; acc = 0; } else if (g < h) { acc += h - g; if (acc > 0.3) { h = g; acc = 0; } }
      p[2] = h;
    }
    const near = creek.reduce((best, p) => (Math.hypot(p[0] - 9.3, p[1] - 4.4) < Math.hypot(best[0] - 9.3, best[1] - 4.4) ? p : best), creek[0]);
    for (const p of branch) p[2] = near[2];
  }
  const flat = (h, x, y, l) => {
    const dx = Math.max(Math.abs(x - l.x) - l.w / 2, 0), dy = Math.max(Math.abs(y - l.y) - l.d / 2, 0), k = 1 - smooth(0.05, 0.7, Math.hypot(dx, dy));
    return h * (1 - k) + l.h * k;
  };
  const heightFn = (x, y) => {
    let h = ground0(x, y);
    for (const l of ledges) h = flat(h, x, y, l);
    for (const p of pads) h = flat(h, x, y, p);
    h += (noise2(x * 0.4, y * 0.4, seed + 5) - 0.5) * 0.25;
    const [dc, hc] = polyDist(x, y, creek);
    h = Math.min(h, hc - 0.1 + smooth(0.22, 0.7, dc) * 4);
    const [db, hb] = polyDist(x, y, branch);
    h = Math.min(h, hb - 0.1 + smooth(0.18, 0.6, db) * 4);
    if (pond) {
      const pr = Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry);
      if (pr < 1.3) h = Math.min(h, pond.level - 0.45 * (1 - Math.min(1, pr * pr)) + smooth(0.88, 1.3, pr) * 4 - 0.02);
    }
    if (coast) {
      const d = coast.signed(x, y);
      if (d < 0) h = Math.min(h, SEA_LEVEL - 0.22 - 0.95 * smooth(0, 3.4, -d) + (noise2(x * 0.7, y * 0.7, seed + 43) - 0.5) * 0.25);
      else h = Math.min(h, SEA_LEVEL + 0.05 + 0.4 * smooth(0, 2.6, d) + smooth(2.2, 4.8, d) * 4);
      const r = Math.hypot(x - islet.x, (y - islet.y) * 1.15) / islet.r;
      if (r < 1.25) h = Math.max(h, SEA_LEVEL - 0.6 + (islet.h - SEA_LEVEL + 0.6) * (1 - smooth(0.55, 1.15, r)) + (noise2(x * 1.3, y * 1.3, seed + 45) - 0.5) * 0.3 * smooth(0.5, 0.9, r));
    }
    return Math.max(coast ? -1.2 : -0.6, h);
  };
  // 地面按所在部分的调性挑：草（默认）、林地、草甸；溪边、池边是岩石和沙；山上按海拔分雪和岩石；海边是沙滩
  const toneAt = (x, y) => {
    const w = (noise2(x * 0.3, y * 0.3, seed + 31) - 0.5) * 3;
    const hx = x + w, hy = y - w;
    if (hx > 3.4 && hy > 1.0) return hillTone;
    if (hy > -0.9 && hx < 3.4) return 'none';   // 高台底下，看不见
    if (hx < 0.3) return gardenTone;
    return 'none';
  };
  const isletR = (x, y) => (islet ? Math.hypot(x - islet.x, (y - islet.y) * 1.15) / islet.r : 9);
  // 草地的山上一条土路，从石拱桥那头弯弯地爬到山顶（画在地面上，不另加东西）
  const hillPath = hillTone === 'meadow' ? resample([[7.6, -1.6, 0], [6.4, 0.8, 0], [6.9, 3.0, 0], [8.6, 4.6, 0], [7.4, 6.4, 0], [8.0, 8.6, 0]], 0.3) : null;
  const groundFn = (x, y, z, nx, ny, nz) => {
    const hz = z - T, [dc] = polyDist(x, y, creek);
    if (coast) {
      const d = coast.signed(x, y), ir = isletR(x, y);
      if (ir < 1.3) return hz < SEA_LEVEL + 0.02 ? 'sea_floor' : ir < 0.62 && nz > 0.7 ? 'grass' : ir < 0.8 && nz > 0.6 ? 'sand' : 'mrock';
      // 海底：近岸是白沙，往外颜色慢慢变蓝（隔着水看就是浅处翠绿、深处蓝）
      if (d < 0.05) return d > -0.9 ? 'sea_floor' : d > -2.4 + (noise2(x * 0.6, y * 0.6, seed + 46) - 0.5) * 0.8 ? 'sea_floor_mid' : 'sea_floor_deep';
      if (d < 2.3 + (noise2(x * 0.7, y * 0.7, seed + 44) - 0.5) * 0.9) return 'sand';
    }
    const pr = pond ? Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) : 9;
    if (pr < 1.0 || dc < 0.28) return 'mrock';
    if (pr < 1.12 || dc < 0.42) return 'sand';
    if (hillPath && polyDist(x, y, hillPath)[0] < 0.32 + (noise2(x * 2, y * 2, seed + 15) - 0.5) * 0.12) return 'path';
    if (snowy && hz > peakH * 0.42 + (noise2(x * 0.8, y * 0.8, seed) - 0.5) * 0.9) return 'mountain_scene';
    const tone = toneAt(x, y);
    if (nz < (tone === 'forest' || tone === 'meadow' ? 0.6 : 0.75)) return 'mrock';
    if (tone === 'forest') return noise2(x * 0.55, y * 0.55, seed + 12) > 0.64 ? 'leaf_litter' : 'forest_floor';
    if (tone === 'meadow') {
      // 草地上一片片花毯，颜色按另一层噪声挑
      if (noise2(x * 0.3, y * 0.3, seed + 13) > 0.63) return ['carpet_yellow', 'carpet_pink', 'carpet_blue'][Math.min(2, Math.floor(noise2(x * 0.12, y * 0.12, seed + 14) * 3))];
      return noise2(x * 0.6, y * 0.6, seed + 11) > 0.62 ? 'leaf_light_ground' : 'meadow';
    }
    return noise2(x * 0.6, y * 0.6, seed + 11) > 0.7 ? 'leaf_light_ground' : 'grass';
  };
  if (snowy) b.custom.mountain_scene = { ...MATERIALS.mountain, id: 'mountain_scene', pat: { ...MATERIALS.mountain.pat, z0: T, peak: peakH } };
  b.custom.leaf_light_ground = { ...MATERIALS.grass, id: 'leaf_light_ground', c: '#9CCB72' };
  const lookup = (id) => b.custom[id] || MATERIALS[id];
  b.custom.terrain = { id: 'terrain', c: '#8CC26A', pat: { t: 'terrain', fn: groundFn, lookup }, ground: true };
  // 剖面：高处露岩石；有海时剖面一直到底座第三层，上两层的土色在这里画，海底下是沙
  const cutFn = coast
    ? (x, y, z) => (z > 1.2 ? 'mrock_cut' : coast.signed(x, y) < 0.3 ? 'sea_floor_mid' : z > -0.35 ? 'soil_top' : 'soil_b')
    : (x, y, z) => (z > 1.2 ? 'mrock_cut' : 'soil_top');
  b.custom.terrain_cut = { id: 'terrain_cut', c: '#9A6440', pat: { t: 'terrain', fn: strata(cutFn, T), lookup } };
  b.mat('rock'); b.mat('mrock_cut');
  for (const id of ['grass', 'sand', 'mrock', 'mrock_cut', 'soil_top', 'leaf_light_ground', ...(snowy ? ['mountain_scene'] : []), 'forest_floor', 'leaf_litter', 'meadow', 'carpet_yellow', 'carpet_pink', 'carpet_blue', 'path', ...(coast ? ['sea_floor', 'sea_floor_mid', 'sea_floor_deep', 'soil_b'] : [])]) b.mat(id);
  b.object(() => b.heightfield(-H, -H, H, H, 96, 96, (x, y) => T + heightFn(x, y), 'terrain', { base: coast ? -TOP_LAYERS : 0, skirt: 'terrain_cut' }));
  const zAt = (x, y) => T + heightFn(x, y);
  for (const s of ['water', 'garden']) for (const sl of slotAt[s]) if (sl.z === undefined) sl.z = zAt(sl.x, sl.y);

  // ---------------------------------------------------------------- 后面的高台：有楼或有家时是石砌的（栏杆、路灯、铺地），都没有时是一道石崖（木篱笆、土路）
  const heights = [0, 0, 0], lotUsed = [false, false, false];
  const wall = wild ? 'cliff' : 'stone_wall';
  const notch = room ? [[room.x0, -0.2], [room.x0, room.y1], [room.x1, room.y1], [room.x1, 1.4]] : [[ROOM.x1, -0.2], [ROOM.x1, 1.4]];
  const terracePoly = [[-11.9, -0.2], ...notch, [2.9, 1.4], [2.9, 3.8], [3.4, 6.2], [3.1, 11.9], [-11.9, 11.9]];
  const cap = backTone === 'forest' ? 'forest_floor' : backTone === 'meadow' ? 'meadow' : 'grass';
  // 石崖上的土路：从台阶口绕到去山上的木桥
  const trail = wild ? resample([[STAIR_X, -0.1, 0], [-7.0, 2.2, 0], [-4.6, 3.9, 0], [-1.6, 5.0, 0], [0.6, 6.6, 0], [2.0, 7.45, 0], [2.95, 7.45, 0]], 0.3) : null;
  if (trail) for (const [x, y] of trail) claim(x, y, 1.1, 1.1, '土路');
  b.object(() => {
    b.extrude(terracePoly, 'z', 0, ZT, wall, { side: wall, cap });
    if (room) {
      b.box(room.x0, room.y0, room.zc, room.x1, room.y1, ZT, wall);
      b.box(room.x0, room.y0, ZT - 0.01, room.x1, room.y1, ZT + 0.02, cap);
    }
    if (wild) ribbon(b, trail, 1.0, 'path', () => ZT + 0.03);
    else {
      // 楼前一条铺地的街，接到台阶口和去山上的木桥；没有楼时是园子里的小路
      b.box(-11.4, 3.9, ZT, 0.4, 5.1, ZT + 0.05, 'paving_plaza');
      b.box(-7.8, -0.2, ZT, -6.6, 3.9, ZT + 0.05, 'paving_plaza');
      b.box(-0.8, 5.1, ZT, 0.4, 7.9, ZT + 0.05, 'paving_plaza');
      b.box(0.4, 7.0, ZT, 2.9, 7.9, ZT + 0.05, 'paving_plaza');
    }
  });
  // 楼：挨着站在高台上，楼层矮一点。有公司标志的那一处放写字楼，小铺子给有咖啡机的那一处，其余按件数填
  // 世界风格 castle：三处都换成石头的厅堂（core/place/castle.js），同样按件数定层数
  const castle = built?.style === 'castle';
  const lots = castle ? [
    (p) => castleHall(b, ctx, p, -11.2, 5.2, 5.8, 5.8),
    (p) => castleHall(b, ctx, p, -5.1, 6.9, 4.0, 4.5),
    (p) => castleHall(b, ctx, p, -11.6, -3.8, 3.6, 3.55, { fh: 1.35 }),
  ] : [
    (p) => office(b, ctx, p, -11.2, 5.2, 5.8, 5.8, { gh: OG, fh: OF }),
    (p) => studio(b, ctx, p, -5.1, 6.9, 4.0, 4.5, { gh: OG, fh: OF }),
    (p) => shop(b, ctx, p, -11.6, -3.8, 3.6, 3.55, floorsFor(p.count) > 2 ? { fh: 1.45 } : {}),   // 站在前面，三层以上压矮一点
  ];
  const floorsAt = [1, 1, 1];
  if (built) {
    for (const [p, i] of lotPlan) {
      let hgt = 0;
      if (i < 2) b.at(0, 0, U, () => { hgt = lots[i](p); }); else hgt = lots[i](p);
      heights[i] = hgt; lotUsed[i] = true; floorsAt[i] = floorsFor(p.count);
      lines.push(`高台 · ${p.key}：${p.count} 件 → ${floorsFor(p.count)} 层（${hgt.toFixed(1)} 米）${i === 2 ? '，在高台脚下' : ''}`);
    }
  }
  // 高台前沿：栏杆（石崖上是矮木篱笆），藤垂下来盖住挡土墙和门楣的一部分；左边一段台阶下到园子
  const fence = wild ? { h: 0.55, every: 1.3, mat: 'wood' } : {};
  b.object(() => {
    railing(b, -11.8, -0.12, STAIR_X - 0.6, -0.12, ZT, fence);
    railing(b, STAIR_X + 0.55, -0.12, ROOM.x1, -0.12, ZT, fence);
    railing(b, ROOM.x1 + 0.05, 1.48, 2.85, 1.48, ZT, fence);
    railing(b, 2.85, 1.48, 2.85, 3.7, ZT, fence);
  });
  b.object(() => {
    vineRow(b, -11.6, -0.25, STAIR_X - 0.7, -0.25, ZT + 0.05, rand, { max: 2.2 });
    vineRow(b, STAIR_X + 0.7, -0.25, ROOM.x1, -0.25, ZT + 0.05, rand, room ? { min: 0.3, max: 0.9, every: 0.35 } : { max: 2.2 });
    vineRow(b, 1.7, 1.35, 2.8, 1.35, ZT + 0.05, rand, { max: 1.0 });
    vineRow(b, 3.0, 1.6, 3.0, 3.6, ZT + 0.05, rand, { out: [1, 0], max: 1.2, skip: (x, y) => Math.abs(y - 2.6) < 0.7 });
  });
  b.object(() => stairs(b, STAIR_X, -4.4, -0.2, T, ZT, 1.1));
  // 右前角矮一级的花台：一棵开花的树
  b.object(() => {
    b.box(ROOM.x1 + 0.12, -0.1, 0, 2.85, 1.35, T + 1.3, wall);
    b.box(ROOM.x1 + 0.12, -0.1, T + 1.3, 2.85, 1.35, T + 1.36, 'grass');
    b.at(2.3, 0.6, T + 1.36, () => L.treeOf(b, 'blossom', 2.2, 0.85, rand));
    L.bush(b, 0.3, 4, rand);
  });
  // 右侧墙上一道拱门：木门、石拱、门上一盏灯；石崖上是一个山洞口
  b.object(() => {
    const y = 2.6, w = 1.0, h = 1.75, zb = T, xr = 2.9;
    const arch = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10); arch.push([y + Math.cos(a) * (w / 2 + 0.16), zb + h - w / 2 + Math.sin(a) * (w / 2 + 0.16)]); }
    const inner = arch.map(([u, v]) => [y + (u - y) * (w / 2) / (w / 2 + 0.16), zb + h - w / 2 + (v - (zb + h - w / 2)) * (w / 2) / (w / 2 + 0.16)]);
    b.extrude([[y + w / 2 + 0.16, zb], ...arch, [y - w / 2 - 0.16, zb], [y - w / 2, zb], ...[...inner].reverse(), [y + w / 2, zb]], 'x', xr, xr + 0.12, wild ? 'mrock' : 'stp_col');
    b.box(xr, y - w / 2, zb, xr + 0.04, y + w / 2, zb + h - w / 2, wild ? 'black' : 'wood_dark');
    b.extrude(inner.slice(0, 11), 'x', xr, xr + 0.04, wild ? 'black' : 'wood_dark');
    if (!wild) {
      b.box(xr, y - 0.12, zb + h + 0.15, xr + 0.2, y + 0.12, zb + h + 0.4, 'paper_lamp');
      b.light(xr + 0.4, y, zb + h + 0.3, '#FFC07A', 0.8, 2.4);
    }
  });
  if (!wild) for (const [x, y] of [[-9.0, 3.6], [-1.4, 3.6]]) b.object(() => b.at(x, y, ZT, () => L.streetLamp(b, 2.4)));
  // 台面前面的园子：几棵树、花架、长椅、遮阳伞、盆栽，铺地之外都是草（石崖上没有花架、遮阳伞，盆栽换成灌木）
  for (const [x, y, h, s] of [[-10.4, 1.4, 2.3, 0.95], [-4.6, 2.0, 2.0, 0.85], [1.9, 5.4, 2.2, 0.9], [-2.6, 0.9, 1.8, 0.75]]) if (free(x, y, 0.6)) b.object(() => b.at(x, y, ZT, () => L.tree(b, h, s)));
  if (!wild) b.object(() => {   // 花架：四根柱子、几根梁，藤爬满
    const px = -7.4 + 3.0, py = 1.6;
    for (const [dx, dy] of [[-1.1, -0.7], [1.1, -0.7], [-1.1, 0.7], [1.1, 0.7]]) b.box(px + dx - 0.06, py + dy - 0.06, ZT, px + dx + 0.06, py + dy + 0.06, ZT + 2.1, 'wood_dark');
    for (let k = 0; k < 5; k++) b.box(px - 1.3, py - 0.75 + k * 0.37, ZT + 2.1, px + 1.3, py - 0.69 + k * 0.37, ZT + 2.18, 'wood');
    for (let k = 0; k < 14; k++) b.sphere(px - 1.2 + rand() * 2.4, py - 0.7 + rand() * 1.4, ZT + 2.2, 0.22 + rand() * 0.12, k % 2 ? 'leaf' : 'moss', { segs: 7, rings: 5, sz: 0.6 });
    vineRow(b, px - 1.2, py - 0.8, px + 1.2, py - 0.8, ZT + 2.12, rand, { every: 0.3, min: 0.3, max: 1.2 });
  });
  if (free(-4.4, 1.6, 0.2)) b.object(() => b.at(-4.4, 1.6, ZT, () => L.bench(b)));
  if (built && free(0.5, 1.8, 0.3)) b.object(() => b.at(0.5, 1.8, ZT + 0.02, () => L.umbrellaSet(b, rand)));
  for (const [x, y, k] of [[-11.2, 0.4, 'bush'], [-8.4, 0.4, 'flower'], [2.4, 0.4, 'monstera'], [-0.6, 0.4, 'snake'], [-6.0, 0.4, 'flower'], [-3.2, 0.4, 'bush']]) {
    if (wild) b.object(() => b.at(x, y, ZT, () => L.bush(b, 0.3, 4, rand)));
    else b.object(() => b.at(x, y, ZT, () => L.potted(b, k, 1.2, rand)));
  }
  // 楼顶女儿墙上也垂几串
  if (built) b.object(() => {
    if (lotUsed[0]) vineRow(b, -11.2, 5.1, -5.4, 5.1, ZT + OG + (floorsAt[0] - 1) * OF + 0.5, rand, { every: 0.8, min: 0.6, max: 2.4 });
    if (lotUsed[1]) vineRow(b, -1.05, 6.9, -1.05, 11.3, ZT + OG + (floorsAt[1] - 1) * OF + 0.6, rand, { every: 0.7, min: 0.5, max: 2.0, out: [1, 0] });
  });
  // 去山上的木桥：从高台右侧伸到山上那层高平台
  if (ledges[0]) b.object(() => {
    const y = 7.45, xa = 2.9, xb = 5.6, za = ZT, zb = T + ledges[0].h + 0.04;
    for (let k = 0; k < 9; k++) {
      const t0 = k / 9, t1 = (k + 1) / 9;
      b.box(xa + (xb - xa) * t0, y - 0.45, za + (zb - za) * t0 - 0.08, xa + (xb - xa) * t1 + 0.02, y + 0.45, za + (zb - za) * t0, 'wood');
    }
    for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) {
      const t = k / 4, x = xa + (xb - xa) * t, z = za + (zb - za) * t;
      b.box(x - 0.04, y + s * 0.42 - 0.04, z, x + 0.04, y + s * 0.42 + 0.04, z + 0.7, 'wood_dark');
    }
    b.cyl((xa + xb) / 2, y, T, 0.1, (za + zb) / 2 - T - 0.1, 'wood_dark', { sides: 8 });
  });
  // 楼和山之间一棵大树，树冠罩过去
  b.object(() => b.at(2.2, 10.0, ZT + 0.05, () => bigTree(b, rand, { h: 6.4, spread: 3.0 })));

  // ---------------------------------------------------------------- 家
  if (home) {
    // 屋里看得见的位置用完了，剩下的放到门口的平台上
    const { left } = homeRoom(b, ctx, home, room, rand);
    for (const it of left) {
      const s = OUTDOOR[it.kind] && spotsAt.home.find((sp) => !sp.used);
      if (!s) { lines.push(`家 · ${it.part}：${it.kind} 屋里和门口都没有位置了，先不摆`); continue; }
      s.used = it.kind;
      b.object(() => b.at(s.x, s.y, s.z, { rot: s.rot || 0 }, () => OUTDOOR[it.kind].build(b, ctx.rand(`out:${it.kind}:${it.part}`))));
      lines.push(`家门口 · ${it.part}：${it.kind}（屋里看得见的位置用完了）`);
    }
  }
  if (deck) {
    // 门口的木平台，架在池塘（或者沙滩）上
    b.object(() => {
      b.box(deck.x0, deck.y0, deck.z - 0.1, deck.x1, deck.y1, deck.z, 'deck');
      for (const [x, y] of [[deck.x0 + 0.2, deck.y0 + 0.2], [deck.x1 - 0.2, deck.y0 + 0.2], [(deck.x0 + deck.x1) / 2, deck.y0 + 0.2], [deck.x1 - 0.2, -3.0]]) b.cyl(x, y, T + level - 0.5, 0.09, deck.z - (T + level - 0.5), 'wood_dark', { sides: 8 });
      railing(b, deck.x0 + 0.1, deck.y0 + 0.08, deck.x1 - 0.1, deck.y0 + 0.08, deck.z, { h: 0.6, every: 1.0 });
    });
    b.object(() => b.at(-2.6, -2.8, deck.z, () => { b.box(-0.5, -0.35, 0, 0.5, 0.35, 0.3, 'wood'); b.box(-0.55, -0.4, 0.3, 0.55, 0.4, 0.34, 'wood_light'); b.cyl(0.2, 0.05, 0.34, 0.07, 0.12, 'ceramic', { sides: 8 }); }));
    b.object(() => b.at(-4.2, -2.0, deck.z, () => { b.box(-0.45, -0.45, 0, 0.45, 0.45, 0.22, 'cushion2'); b.box(-0.35, -0.3, 0.22, 0.35, 0.35, 0.36, 'cushion'); }));
    b.object(() => b.at(-1.0, -2.0, deck.z, () => { b.box(-0.45, -0.45, 0, 0.45, 0.45, 0.22, 'sofa'); }));
    for (const [x, y, k] of [[0.6, -0.8, 'flower'], [-5.4, -0.7, 'monstera'], [0.5, -4.4, 'bush']]) b.object(() => b.at(x, y, deck.z, () => L.potted(b, k, 1.2, rand)));
    b.object(() => b.at(-5.4, -4.4, deck.z, () => stoneLantern(b)));
    // 推拉门：两扇推到两边，门框亮着
    b.object(() => {
      for (const [a, c] of [[room.x0 + 0.12, room.x0 + 1.3], [room.x1 - 1.3, room.x1 - 0.12]]) {
        b.box(a, room.y0 + 0.02, room.zf, c, room.y0 + 0.1, room.zc - 0.12, 'frame_dark');
        b.box(a + 0.08, room.y0 - 0.0, room.zf + 0.1, c - 0.08, room.y0 + 0.02, room.zc - 0.22, 'glass_warm');
      }
    });
  }

  // ---------------------------------------------------------------- 水
  b.object(() => {
    ribbon(b, creek, 0.5, 'water', (x, y, i) => T + creek[i][2] + 0.02);
    for (let i = 0; i + 1 < creek.length; i++) {
      const [ax, ay, ah] = creek[i], [bx, by, bh] = creek[i + 1];
      if (ah - bh > 0.12) {
        const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * 0.27, ny = (dx / l) * 0.27;
        b.quad([bx - nx, by - ny, T + bh], [bx + nx, by + ny, T + bh], [bx + nx, by + ny, T + ah + 0.04], [bx - nx, by - ny, T + ah + 0.04], 'waterfall', [dx / l, dy / l, 0.15]);
        for (let k = 0; k < 3; k++) b.sphere(bx + (k - 1) * 0.15, by - 0.05, T + bh + 0.04, 0.1, 'white', { sz: 0.5, segs: 8, rings: 4 });
      }
    }
    if (pond) {
      const pts = [];
      for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; pts.push([pond.x + Math.cos(a) * pond.rx * 1.04, pond.y + Math.sin(a) * pond.ry * 1.04]); }
      b.extrude(pts, 'z', T + pond.level - 0.02, T + pond.level + 0.02, 'water');
      // 破边一：池塘从底座前沿的缺口泻下去
      const fx = 1.35, fz = T + pond.level;
      b.box(fx - 0.5, -H - 0.12, -3.6, fx + 0.5, -H + 0.05, fz, 'waterfall');
      b.box(fx - 0.9, -H - 2.0, -3.6, fx + 0.8, -H - 0.02, -3.58, 'water');
      for (let k = 0; k < 7; k++) b.sphere(fx - 0.45 + (k % 4) * 0.3, -H - 0.3 - (k > 3 ? 0.3 : 0), -3.55, 0.14, 'white', { sz: 0.55, segs: 8, rings: 4 });
    }
    // 破边二：石潭分一股往右，从底座右侧泻下去
    const ry = 3.6, rz = T + branch[0][2];
    ribbon(b, branch, 0.4, 'water', () => rz + 0.02);
    b.box(H - 0.05, ry - 0.32, -3.6, H + 0.12, ry + 0.32, rz, 'waterfall');
    for (let k = 0; k < 5; k++) b.sphere(H + 0.25 + (k % 3) * 0.25, ry - 0.3 + k * 0.14, -3.55, 0.12, 'white', { sz: 0.55, segs: 8, rings: 4 });
    // 跌水边上和溪边的石头
    for (const [x, y, r] of [[10.0, 7.7, 0.5], [10.9, 7.4, 0.42], [9.9, 5.6, 0.5], [8.8, 4.9, 0.46], [10.0, 4.6, 0.55], [8.6, 2.2, 0.4], [6.8, -1.0, 0.35], [5.2, -4.4, 0.38]]) {
      if (inSea(x, y, 0.4)) continue;
      b.sphere(x, y, zAt(x, y) + r * 0.3, r, 'rock_garden', { sx: 1.2, sy: 0.9, sz: 0.75, segs: 10, rings: 6 });
    }
  });
  if (pond) {
    b.object(() => {
      const rl = ctx.rand('pond');
      for (let k = 0; k < 8; k++) {
        const a = rl() * Math.PI * 2, d = 0.3 + rl() * 0.55;
        const x = pond.x + Math.cos(a) * pond.rx * d, y = pond.y + Math.sin(a) * pond.ry * d;
        if (deck && y > -5.0 && x < 1.2) continue;   // 平台底下不放
        b.cyl(x, y, T + pond.level + 0.02, 0.18 + rl() * 0.12, 0.02, 'lotus', { sides: 10 });
        if (k % 3 === 0) b.sphere(x + 0.08, y, T + pond.level + 0.1, 0.08, 'lotus_pink', { segs: 6, rings: 4 });
      }
      for (let k = 0; k < 14; k++) {
        const a = Math.PI * (0.55 + k * 0.08) + rl() * 0.05, x = pond.x + Math.cos(a) * pond.rx * 1.02, y = pond.y + Math.sin(a) * pond.ry * 1.02;
        b.cyl(x, y, T + pond.level - 0.05, 0.025, 0.6 + rl() * 0.4, 'leaf_dark', { r2: 0.01, sides: 4 });
      }
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + rl() * 0.2, x = pond.x + Math.cos(a) * pond.rx * 1.08, y = pond.y + Math.sin(a) * pond.ry * 1.08;
        if (deck && y > -5.4 && x < 1.3) continue;
        if (Math.hypot(x - 1.4, y + 9.0) < 0.9) continue;   // 出水口
        b.sphere(x, y, zAt(x, y) + 0.05, 0.16 + rl() * 0.14, 'rock_garden', { sx: 1.3, sz: 0.6, segs: 8, rings: 5 });
      }
    });
    b.actor('koi', { at: [pond.x + 0.6, pond.y - 0.3, T + pond.level - 0.09], rx: pond.rx * 0.6, ry: pond.ry * 0.5, count: 4 });
  }
  if (coast) seaSide(b, ctx, { coast, islet, seed, zAt, spots: spotsAt.water, seaR, p0: topPart(seaR), marked: marks.water.length > 0, lines });

  // ---------------------------------------------------------------- 山：平台、台阶、地标、树、雪
  for (const l of ledges) b.object(() => {
    const x0 = l.x - l.w / 2, x1 = l.x + l.w / 2, y0 = l.y - l.d / 2, y1 = l.y + l.d / 2;
    if (l.stone) {
      b.box(x0 - 0.1, y0 - 0.14, T + l.h - 1.2, x1 + 0.1, y0 + 0.05, T + l.h + 0.06, 'stone_wall');
      b.box(x0, y0, T + l.h - 0.02, x1, y1, T + l.h + 0.04, 'paving_plaza');
    } else {
      // 林间空地：不砌墙，前沿横一排原木
      for (let k = 0; k < 3; k++) b.cylX(x0 + 0.3 + k * (l.w - 0.6) / 3, x0 + 0.3 + (k + 1) * (l.w - 0.6) / 3 - 0.1, y0 - 0.02, T + l.h + 0.08, 0.1, 'trunk', { sides: 7 });
    }
  });
  b.object(() => {
    const [l0, l1] = ledges;
    if (l1) stairs(b, 5.0, 0.6, l1.y - l1.d / 2, T, T + l1.h, 1.0);
    if (l0 && l1) stairs(b, 7.3, l1.y + l1.d / 2 - 0.4, l0.y - l0.d / 2, T + l1.h, T + l0.h, 0.9);
    else if (l0) stairs(b, 7.3, 4.4, l0.y - l0.d / 2, zAt(7.3, 4.4) - 0.05, T + l0.h, 0.9);
  });
  // 地标：山上的平台、水边（或海里的小岛）、后面的高处、园子
  let mi = 0;
  for (const l of ledges) if (l.use.mark) ctx.placeLandmark(l.use.mark.name, slotAt.hill[mi++], l.use.mark.part);
  for (const s of ['water', 'back', 'garden']) marks[s].forEach((m, i) => ctx.placeLandmark(m.name, slotAt[s][i], m.part));
  hillVegetation(b, ctx, { hillTone, peakH, lv, heightFn, ledges, creek, free, spots: spotsAt.hill, path: hillPath });
  b.object(() => { for (const [x, y, r] of [[4.3, 9.4, 0.7], [6.0, 5.6, 0.6], [11.2, 8.6, 0.8], [8.4, 9.6, 0.9]]) if (free(x, y, r)) b.sphere(x, y, zAt(x, y) + r * 0.2, r, 'rock_garden', { sx: 1.1, sy: 1.0, sz: 0.85, segs: 10, rings: 7 }); });
  if (ledges[0]?.stone) b.object(() => vineRow(b, ledges[0].x - ledges[0].w / 2, ledges[0].y - ledges[0].d / 2 - 0.16, ledges[0].x + ledges[0].w / 2, ledges[0].y - ledges[0].d / 2 - 0.16, T + ledges[0].h + 0.05, rand, { max: 1.1 }));
  if (peakPart && has(peakPart, 'ski_mountain')) b.actor('snow', { box: [6.2, 6.6, peakH * 0.45, 12.0, 12.2, peakH + 4.5], count: 280 });
  if (peakPart) lines.push(`山：${peakPart.key} ${peakPart.count} 件 → 山高 ${+peakH.toFixed(2)} 米（${TONE_WORD[hillTone] || hillTone}）${ledges.length ? `；山上 ${ledges.length} 层平台` : ''}${has(peakPart, 'ski_mountain') ? '；山顶下着雪（那件大事里有滑雪）' : ''}`);
  else lines.push(`山：没有大事在这里，长成一座 ${peakH} 米的青山，水从山顶发源`);

  // ---------------------------------------------------------------- 园子、桥、小路
  if (!inSea(6.3, -2.6, 0.8)) b.object(() => archBridge(b, 5.0, 7.6, -2.6, zAt(6.3, -2.6) - 0.05, 0.95, 0.45));
  const stones = resample([[1.2, -3.0, 0], [3.4, -2.8, 0], [5.0, -2.6, 0]], 0.55).concat(resample([[7.6, -2.6, 0], [8.0, -1.0, 0], [6.6, 0.4, 0], [5.0, 0.6, 0]], 0.55)).concat(resample([[STAIR_X, -4.4, 0], [-6.9, -6.6, 0], [-4.0, -7.6, 0]], 0.6)).filter(([x, y]) => !inSea(x, y, 0.3) && free(x, y, 0));
  b.object(() => { for (const [x, y] of stones) b.cyl(x, y, zAt(x, y) - 0.02, 0.24, 0.06, 'stp_col', { sides: 8 }); });
  const rg = ctx.rand('garden');
  const plainGarden = gardenTone === 'none';
  for (const [x, y] of [[-3.0, -9.2], [5.6, -9.6], [-9.4, -9.2], [9.8, -3.6], [-2.4, -5.6]]) if (!inSea(x, y, 0.8) && free(x, y, 0.4)) b.object(() => b.at(x, y, zAt(x, y) - 0.04, () => hydrangea(b, rg)));
  for (const [x, y] of [[-1.6, -9.4], [5.4, -4.2], [-8.2, -6.2]]) if (!inSea(x, y, 0.8) && free(x, y, 0.4)) b.object(() => b.at(x, y, zAt(x, y), () => stoneLantern(b)));
  const kinds = ['round', 'blossom', 'cypress', 'round', 'birch'];
  [[-10.2, -7.8, 1.0], [-8.6, -10.2, 0.9], [10.4, -9.6, 1.05], [9.8, -0.6, 0.95], [-5.6, -10.6, 0.85]].forEach(([x, y, s], i) => { if (!inSea(x, y, 1.0) && free(x, y, 0.6)) b.object(() => b.at(x, y, zAt(x, y) - 0.04, () => L.treeOf(b, kinds[i % kinds.length], 2.2 + rg() * 0.5, s, rg))); });
  // 草地上的花丛和小石头
  for (let k = 0; k < 12; k++) {
    const x = -H + 1 + rg() * (SIDE - 2), y = -H + 1 + rg() * 9.5;
    if ((pond && Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) < 1.25) || (deck && x > deck.x0 - 0.3 && x < deck.x1 + 0.3 && y > deck.y0 - 0.3) || (x < -7.8 && y > -4.2)) continue;
    if (inSea(x, y, 2.4) || !free(x, y, 0.3)) continue;
    b.object(() => b.at(x, y, zAt(x, y), () => {
      for (let j = 0; j < 5; j++) b.sphere((rg() - 0.5) * 0.4, (rg() - 0.5) * 0.4, 0.08, 0.06, ['flower_pink', 'flower_yellow', 'flower_white', 'hydrangea'][j % 4], { segs: 5, rings: 3 });
      if (k % 3 === 0) b.sphere(0.4, 0.2, 0.05, 0.18, 'rock_garden', { sz: 0.6, segs: 7, rings: 4 });
    }));
  }
  if (lotUsed[2]) b.object(() => b.at(-9.0, -4.6, T, () => L.bike(b)));
  if (free(-6.4, -8.6, 0.4) && !inSea(-6.4, -8.6, 1.0)) b.object(() => b.at(-6.4, -8.6, T, { rot: 90 }, () => L.bench(b)));
  // 后面的高处（没有楼时）、园子：按那一部分的调性长东西
  if (!built) zoneVegetation(b, ctx, { tone: backTone, area: 'terrace', zAt, free, lv: lvBack, wild });
  // 山上平台的大件，和排好位置的户外物件
  for (const l of ledges) if (l.use.item) {
    const it = l.use.item;
    b.object(() => b.at(l.x - 0.4, l.y + 0.2, T + l.h + 0.04, { rot: -15 }, () => OUTDOOR[it.kind].build(b, ctx.rand(`out:${it.kind}`))));
    if (it.kind === 'tent') fire(b, l.x + 1.25, l.y - 0.45, T + l.h + 0.04);
    lines.push(`山 · ${it.part}：${it.kind} 在山上的林间空地上${it.kind === 'tent' ? '，旁边一堆营火' : ''}`);
  }
  const STATION_WORD = { back: '后面的高处', home: '家门口', hill: '山', water: '水边', garden: '园子' };
  for (const { it, spot, where } of placements) {
    const z = spot.z ?? zAt(spot.x, spot.y) - 0.03;
    b.object(() => b.at(spot.x, spot.y, z, { rot: spot.rot || 0 }, () => OUTDOOR[it.kind].build(b, ctx.rand(`out:${it.kind}:${it.part}`))));
    if (it.kind === 'tent') fire(b, spot.x + 1.3, spot.y - 0.5, z);
    lines.push(`${STATION_WORD[where]} · ${it.part}：${it.kind}${where !== it.station ? `（${STATION_WORD[it.station]}放不下，挪到这里）` : ''}`);
  }

  // 灌木：池边、台阶脚下、高台墙根
  const blocked = (x, y) => {
    if (Math.abs(x) > H - 0.4 || Math.abs(y) > H - 0.4) return true;
    if (y > -0.4 && x < 3.2) return true;                                              // 高台
    if (deck && x > deck.x0 - 0.2 && x < deck.x1 + 0.2 && y > deck.y0 - 0.2 && y < deck.y1) return true;
    if (lotUsed[2] && x < -7.9 && y > -4.2) return true;                               // 小铺子
    if (Math.abs(x - STAIR_X) < 0.8 && y > -4.6) return true;
    if (pond && Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) < 1.08) return true;
    if (inSea(x, y, 0.6)) return true;
    if (polyDist(x, y, creek)[0] < 0.5) return true;
    if (stones.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 0.4)) return true;
    if (ledges.some((l) => Math.abs(x - l.x) < l.w / 2 + 0.3 && Math.abs(y - l.y) < l.d / 2 + 0.3)) return true;
    if (pond && Math.abs(x - 7.4) < 1.7 && Math.abs(y + 6.6) < 1.7) return true;
    if (!free(x, y, 0)) return true;
    return heightFn(x, y) > 2.6;
  };
  if (!plainGarden) zoneVegetation(b, ctx, { tone: gardenTone, area: 'garden', zAt, free, lv: lvOf(at.garden), blocked });
  let nb = 0;
  for (let tries = 0; tries < 5000 && nb < 46; tries++) {
    const x = -H + rg() * SIDE, y = -H + rg() * SIDE;
    if (blocked(x, y)) continue;
    const near = Math.max(pond ? 1 - smooth(1.0, 2.4, Math.hypot((x - pond.x) / pond.rx, (y - pond.y) / pond.ry) * 2.5 - 2.5) : 0, 1 - smooth(0.2, 1.4, Math.abs(y + 0.4)), 1 - smooth(0.4, 2.0, H - Math.abs(y)), 1 - smooth(0.4, 2.0, H - Math.abs(x)), 0.15);
    if (rg() > near) continue;
    b.object(() => b.at(x, y, zAt(x, y) - 0.05, () => L.bush(b, 0.26 + rg() * 0.14, 4, rg)));
    nb++;
  }
  // 底座上沿一圈石块，草和灌木漫出去；前沿、右沿留出两道瀑布的缺口，海的那一段不放
  const rim = (fixed, sideX) => {
    let u = -H + 0.3;
    while (u < H - 0.3) {
      const w = 0.6 + rg() * 0.6, c = u + w / 2;
      const gap = sideX ? Math.abs(c - 3.6) < 0.7 || c > 2.8 : !!pond && Math.abs(c - 1.35) < 0.9;
      const wet = !!coast && (sideX ? c < coast.rightY + 0.9 : c > coast.frontX - 0.9);
      if (!gap && !wet) {
        const x = sideX ? fixed : c, y = sideX ? c : fixed, zz = zAt(x, y);
        b.object(() => b.at(x, y, zz - 0.15, { rot: (rg() - 0.5) * 16 }, () => {
          const hh = 0.35 + rg() * 0.3;
          b.box(-w / 2, -0.32, 0, w / 2, 0.32, hh, 'stone_rim');
          if (rg() < 0.55) L.bush(b, 0.2 + rg() * 0.12, 3, rg);
        }));
      }
      u += w + 0.04;
    }
  };
  rim(-H + 0.32, false);
  rim(H - 0.32, true);
  // 后、左两边（世界转过来才看得见）：用另一串随机数，前、右两边和后面的树都不受影响；地在水下的地方不放
  {
    const rb = ctx.rand('rim-back');
    for (const sideX of [false, true]) {
      let u = -H + 0.3;
      while (u < H - 0.3) {
        const w = 0.6 + rb() * 0.6, c = u + w / 2, x = sideX ? -H + 0.32 : c, y = sideX ? c : H - 0.32;
        if (zAt(x, y) - T > -0.02) b.object(() => b.at(x, y, zAt(x, y) - 0.15, { rot: (sideX ? 90 : 0) + (rb() - 0.5) * 16 }, () => {
          b.box(-w / 2, -0.32, 0, w / 2, 0.32, 0.35 + rb() * 0.3, 'stone_rim');
          if (rb() < 0.55) L.bush(b, 0.2 + rb() * 0.12, 3, rb);
        }));
        u += w + 0.04;
      }
    }
  }
  [[11.6, -1.8, 1.0, 'round'], [-2.6, -11.7, 0.9, 'blossom'], [4.2, -11.6, 1.0, 'round'], [11.55, -6.8, 0.9, 'cypress']].forEach(([x, y, s, kd]) => { if (!inSea(x, y, 0.8)) b.object(() => b.at(x, y, zAt(x, y) + 0.15, () => L.treeOf(b, kd, 2.0 + rg() * 0.4, s, rg))); });
  // 会动的东西：落叶和花瓣、瀑布的水花、天上的鸟、小铺子烟囱的烟、屋里的浮尘
  b.actor('leaves', { box: [-11, -11, 0.6, 11, 7, 6.5], count: 60 });
  if (pond) b.actor('spray', { at: [1.35, -H - 0.5, -3.5], count: 26 });
  b.actor('spray', { at: [H + 0.5, 3.6, -3.5], count: 20 });
  b.actor('birds', { at: [2.0, 3.0, 15.0], r: 7.5, count: 3 });
  if (lotUsed[2]) b.actor('smoke', { at: [-8.9, -1.32, T + heights[2] + 1.6], count: 14 });
  if (room) b.actor('motes', { box: [room.x0 + 0.3, room.y0 + 0.3, room.zf + 0.3, room.x1 - 0.3, room.y1 - 0.3, room.zc - 0.2], count: 36 });
  lines.push(`园子：${nb} 丛灌木；底座前沿、右沿一圈石块；${pond ? '两道瀑布从前沿和右侧泻下' : '一道瀑布从右侧泻下，海从右前角一直剖到底座第三层'}`);
  const occ = { min: [...b.min], max: [...b.max] };
  background(b);
  return { scene: b.finish(), occluders: occ, lines };
}

/**
 * 街角的几处 → 三块楼地（0 写字楼、1 砖楼、2 高台脚下的小铺子）。有公司标志的进写字楼，有咖啡机的进小铺子，其余按件数填。
 * 返回 [[处, 楼地]]，按件数从多到少排（画的顺序）。
 */
function lotsFor(built) {
  if (!built) return [];
  const parts = byCount(built.parts).slice(0, 3), lot = new Map(), used = [false, false, false];
  for (const p of parts) if (has(p, 'logo_sign') && !used[0]) { lot.set(p, 0); used[0] = true; }
  for (const p of parts) if (!lot.has(p) && has(p, 'espresso_machine') && !used[2]) { lot.set(p, 2); used[2] = true; }
  for (const p of parts) if (!lot.has(p)) { const i = used.indexOf(false); lot.set(p, i); used[i] = true; }
  return parts.map((p) => [p, lot.get(p)]);
}

function fire(b, x, y, z) {
  b.object(() => b.at(x, y, z, () => campfire(b)));
  b.actor('smoke', { at: [x, y, z + 0.5], count: 12 });
}

/** 沙滩上的空位：沿海岸线往里 1.4 米。大的给野餐垫、遮阳伞，高的给棕榈。 */
function beachSpots(coast, deck) {
  const pts = coast.pts, out = [];
  for (const f of [0.3, 0.78, 0.14, 0.46, 0.62, 0.92]) {
    const i = Math.min(pts.length - 2, Math.floor(f * (pts.length - 1))), [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
    const x = ax - (dy / l) * 1.4, y = ay + (dx / l) * 1.4;
    if (deck && x > deck.x0 - 0.6 && x < deck.x1 + 0.6 && y > deck.y0 - 0.6) continue;
    out.push({ x, y, size: f === 0.3 || f === 0.78 ? 'big' : 'tall', beach: true });
  }
  return out;
}

// ---------------------------------------------------------------- 海边
function seaSide(b, ctx, { coast, islet, seed, zAt, spots, seaR, p0, marked, lines }) {
  const zl = T + SEA_LEVEL, rs = ctx.rand('sea');
  // 海水：海岸线围起来的一整块，从底座第三层的顶一直到海面；两个剖面朝外
  b.object(() => b.extrude(coast.poly, 'z', -TOP_LAYERS + 0.01, zl, 'sea'));
  // 浪花：沿海岸线一条断断续续的白边
  b.object(() => {
    const pts = coast.pts;
    for (let i = 0; i + 1 < pts.length; i++) {
      if (noise2(i * 0.35, 0.5, seed + 47) < 0.32) continue;
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
      const o = 0.12, w = 0.16;
      b.quad([ax + nx * o, ay + ny * o, zl + 0.012], [bx + nx * o, by + ny * o, zl + 0.012], [bx + nx * (o + w), by + ny * (o + w), zl + 0.012], [ax + nx * (o + w), ay + ny * (o + w), zl + 0.012], 'foam', [0, 0, 1]);
    }
  });
  // 水下：珊瑚和海草，靠近两个剖面的多一些，从侧面看得见。珊瑚分三种：一丛丛的枝状、圆的脑珊瑚、竖着的扇
  const isletR = (x, y) => Math.hypot(x - islet.x, (y - islet.y) * 1.15) / islet.r;
  const corals = ['coral', 'coral_yellow', 'coral_purple'];
  b.object(() => {
    let n = 0;
    for (let tries = 0; tries < 1500 && n < 44; tries++) {
      const x = -H + 0.35 + rs() * (SIDE - 0.7), y = -H + 0.35 + rs() * (SIDE - 0.7), d = coast.signed(x, y);
      if (d > -0.8 || isletR(x, y) < 1.2) continue;
      const edge = Math.min(H - x, y + H);
      if (rs() > 0.25 + 0.75 * (1 - Math.min(1, edge / 3.0))) continue;
      const z = zAt(x, y) - 0.03, k = rs(), col = corals[Math.floor(rs() * 3)];
      b.at(x, y, z, { rot: rs() * 360 }, () => {
        if (k < 0.45) {
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * Math.PI * 2, dd = j ? 0.09 + rs() * 0.08 : 0, h = 0.22 + rs() * 0.3;
            b.cyl(Math.cos(a) * dd, Math.sin(a) * dd, 0, 0.035, h, col, { r2: 0.025, sides: 5 });
            b.sphere(Math.cos(a) * dd, Math.sin(a) * dd, h, 0.05, col, { segs: 5, rings: 3 });
          }
        } else if (k < 0.65) b.sphere(0, 0, 0.08, 0.2 + rs() * 0.12, col, { sz: 0.65, segs: 9, rings: 5 });
        else if (k < 0.8) b.extrude([[-0.02, 0], [0.02, 0], [0.24, 0.3], [0.1, 0.46], [-0.12, 0.44], [-0.24, 0.26]], 'y', -0.015, 0.015, col);
        else for (let j = 0; j < 3; j++) {
          // 海草：一串小叶子往上，跟着风摆
          const ox = (rs() - 0.5) * 0.25, oy = (rs() - 0.5) * 0.25, h = 0.45 + rs() * 0.4;
          for (let q = 0; q < 6; q++) b.sphere(ox + Math.sin(q * 1.3 + j) * 0.03, oy, (q / 6) * h, 0.045, 'seaweed', { sx: 0.7, sz: 1.6, segs: 5, rings: 3 });
        }
      });
      n++;
    }
  });
  // 鱼：几条在海里绕小圈游，圈心离岸和小岛都够远
  const paths = [];
  for (let tries = 0; tries < 400 && paths.length < 8; tries++) {
    const x = -H + 1 + rs() * (SIDE - 2), y = -H + 1 + rs() * (SIDE - 2), r = 0.5 + rs() * 0.9;
    if (coast.signed(x, y) > -(r + 0.6) || isletR(x, y) < 1.3 + r / islet.r) continue;
    const floor = zAt(x, y), z = floor + 0.2 + rs() * Math.max(0.05, zl - floor - 0.45);
    paths.push([x, y, z, r]);
  }
  b.actor('fish', { paths, count: paths.length });
  // 海边的植物：几棵棕榈，数目按海边那件大事的层数；一棵从前沿探出去，岛上一棵
  const lvs = floorsFor(p0.count);
  const tall = spots.filter((s) => s.size === 'tall' && !s.used);
  const n = Math.min(tall.length, 1 + lvs);
  for (let k = 0; k < n; k++) {
    const s = tall[k]; s.used = 'palm';
    b.object(() => b.at(s.x, s.y, zAt(s.x, s.y) - 0.05, { rot: 200 + rs() * 120 }, () => L.palm(b, 3.0 + rs() * 0.9, rs)));
  }
  const ex = coast.frontX - 1.3;
  b.object(() => b.at(ex, -H + 0.7, zAt(ex, -H + 0.7) - 0.05, { rot: -95 }, () => L.palm(b, 3.3, rs, { lean: 1.5 })));
  // 岛上一棵棕榈：岛上有地标时种在地标后面（左后），免得挡住它
  const [px, py, pr] = marked ? [islet.x - 1.0, islet.y + 0.55, 150] : [islet.x + 0.9, islet.y - 0.6, -40];
  b.object(() => b.at(px, py, zAt(px, py) - 0.05, { rot: pr }, () => L.palm(b, 2.6, rs, { lean: 1.0 })));
  b.object(() => { for (const [dx, dy, r] of [[-1.2, 0.6, 0.45], [1.3, 0.7, 0.35], [-0.5, -1.4, 0.4]]) b.sphere(islet.x + dx, islet.y + dy, zAt(islet.x + dx, islet.y + dy), r, 'rock_garden', { sz: 0.7, segs: 9, rings: 6 }); });
  lines.push(`海：${seaR.key} · ${p0.key} ${p0.count} 件 → 海湾占右前角，${n + 2} 棵棕榈，剖面里有珊瑚、海草和鱼`);
}

// ---------------------------------------------------------------- 山上的植被（按调性）
function hillVegetation(b, ctx, { hillTone, peakH, lv, heightFn, ledges, creek, free, spots, path }) {
  const rp = ctx.rand('pines'), placed = [];
  const near = (x, y, d) => placed.some(([sx, sy]) => Math.hypot(x - sx, y - sy) < d);
  const onLedge = (x, y, m) => ledges.some((l) => Math.abs(x - l.x) < l.w / 2 + m && Math.abs(y - l.y) < l.d / 2 + m);
  if (hillTone === 'snow_mountain') {
    for (let tries = 0, n = 0; n < 12 && tries < 4000; tries++) {
      const x = 4.0 + rp() * 7.6, y = 4.0 + rp() * 7.6, h = heightFn(x, y);
      if (near(x, y, 1.1) || h < 1.2 || h > peakH * 0.6) continue;
      if (onLedge(x, y, 0.8)) continue;
      if (polyDist(x, y, creek)[0] < 0.7) continue;
      const ph = 1.2 + rp() * 0.8;
      b.object(() => b.at(x, y, T + h - 0.08, () => L.pine(b, ph)));
      placed.push([x, y]); n++;
    }
    return;
  }
  // 森林：满山的树，针叶和阔叶混着；草地：几棵树，满坡的花；空着：青山上几棵松树和圆冠树
  const target = hillTone === 'forest' ? 30 + 6 * lv : hillTone === 'meadow' ? 4 : 10;
  const gap = hillTone === 'forest' ? 0.95 : 1.4;
  const nearSpot = (x, y, d) => spots.some((s) => s.used && Math.hypot(x - s.x, y - s.y) < d) || (!!path && polyDist(x, y, path)[0] < d * 0.5);
  for (let tries = 0, n = 0; n < target && tries < 6000; tries++) {
    const x = 3.6 + rp() * 8.0, y = 1.6 + rp() * 10.0, h = heightFn(x, y);
    if (near(x, y, gap) || h < 0.3 || x > H - 0.5 || y > H - 0.5) continue;
    if (onLedge(x, y, 0.6) || nearSpot(x, y, 1.4) || !free(x, y, 0.4)) continue;
    if (polyDist(x, y, creek)[0] < 0.7) continue;
    const k = rp();
    if (hillTone === 'meadow') { const kind = k < 0.5 ? 'round' : 'birch', th = 2.0 + rp() * 0.6; b.object(() => b.at(x, y, T + h - 0.06, () => L.treeOf(b, kind, th, 0.95, rp))); }
    else if (k < (hillTone === 'forest' ? 0.45 : 0.6)) { const ph = 1.4 + rp() * 1.2; b.object(() => b.at(x, y, T + h - 0.08, () => L.pine(b, ph, false))); }
    else { const kind = k < 0.78 ? 'round' : k < 0.9 ? 'birch' : 'cypress', th = 2.1 + rp() * 0.9, ts = 0.9 + rp() * 0.25; b.object(() => b.at(x, y, T + h - 0.06, () => L.treeOf(b, kind, th, ts, rp))); }
    placed.push([x, y]); n++;
  }
  // 草地上几卷草捆，躺在缓坡上
  if (hillTone === 'meadow') {
    const rh = ctx.rand('hay');
    for (let tries = 0, n = 0; n < 3 + Math.min(2, lv) && tries < 800; tries++) {
      const x = 4.2 + rh() * 7.0, y = 2.0 + rh() * 9.0, h = heightFn(x, y);
      if (h < 0.4 || near(x, y, 1.3) || onLedge(x, y, 0.6) || nearSpot(x, y, 1.6) || polyDist(x, y, creek)[0] < 0.9 || !free(x, y, 0.5)) continue;
      const g = [(heightFn(x + 0.3, y) - heightFn(x - 0.3, y)) / 0.6, (heightFn(x, y + 0.3) - heightFn(x, y - 0.3)) / 0.6];
      if (Math.hypot(g[0], g[1]) > 0.45) continue;   // 太陡了放不住
      const rot = rh() * 180;
      b.object(() => b.at(x, y, T + h + 0.3, () => hayBale(b, rot)));
      placed.push([x, y]); n++;
    }
  }
  // 地被：森林里是灌木和蘑菇，草地上是一丛丛花
  const rf = ctx.rand('hill-floor');
  b.object(() => {
    for (let k = 0, m = 0; k < 1200 && m < (hillTone === 'meadow' ? 60 : 30); k++) {
      const x = 3.8 + rf() * 7.8, y = 1.6 + rf() * 10.0, h = heightFn(x, y);
      if (h < 0.4 || onLedge(x, y, 0.2) || near(x, y, 0.5) || nearSpot(x, y, 1.0) || polyDist(x, y, creek)[0] < 0.5 || !free(x, y, 0.2)) continue;
      b.at(x, y, T + h - 0.02, () => {
        if (hillTone === 'meadow') flowers(b, rf, { n: 6, r: 0.25, palette: ['flower_yellow', 'flower_white', 'flower_pink', 'flower_yellow'] });
        else if (hillTone === 'forest' && m % 4 === 0) L.mushrooms(b, rf);
        else L.bush(b, 0.18 + rf() * 0.1, 3, rf);
      });
      m++;
    }
  });
}

// ---------------------------------------------------------------- 别的部分的植被（高台的台面、园子）
// 森林：成片的树，针叶阔叶混着，林下灌木和蘑菇；草地：一小片树林、几棵孤树、一片片同色的花、高草；空着：几棵树、绣球、花丛
function zoneVegetation(b, ctx, { tone, area, zAt, free, lv = 0, wild = false, blocked = () => false }) {
  const r = ctx.rand(`zone:${area}`);
  const whole = wild || tone === 'forest';
  const box = area === 'garden' ? [-11.4, -11.4, -0.8, -1.0] : whole ? [-11.4, 0.5, 2.5, 11.4] : [-11.4, 5.4, 2.5, 11.4];
  const zOf = (x, y) => (area === 'terrace' ? ZT + 0.02 : zAt(x, y) - 0.05);
  const taken = [];
  const okAt = (x, y, d) => free(x, y, 0.35) && !blocked(x, y) && !taken.some(([a, c]) => Math.hypot(x - a, y - c) < d);
  const pick = () => [box[0] + r() * (box[2] - box[0]), box[1] + r() * (box[3] - box[1])];
  const tree = (x, y, kind, h, s) => b.object(() => b.at(x, y, zOf(x, y), () => (kind === 'pine' ? L.pine(b, h, false) : L.treeOf(b, kind, h, s, r))));
  if (tone === 'forest') {
    const n = (area === 'garden' ? 8 : 16) + 3 * lv;
    for (let tries = 0, k = 0; k < n && tries < 4000; tries++) {
      const [x, y] = pick();
      if (!okAt(x, y, 1.05)) continue;
      const q = r(), kind = q < 0.4 ? 'pine' : q < 0.75 ? 'round' : q < 0.9 ? 'birch' : 'cypress';
      tree(x, y, kind, kind === 'pine' ? 1.6 + r() * 1.2 : 2.1 + r() * 0.9, 0.9 + r() * 0.25);
      taken.push([x, y]); k++;
    }
  } else if (tone === 'meadow') {
    // 一小片树林（三四棵挨着），再两棵孤树
    const [cx, cy] = area === 'garden' ? [-9.6, -9.4] : [-9.6, 9.6];
    for (let k = 0; k < 4; k++) { const x = cx + (r() - 0.5) * 2.6, y = cy + (r() - 0.5) * 2.0; if (okAt(x, y, 1.2)) { tree(x, y, k % 2 ? 'round' : 'birch', 2.2 + r() * 0.7, 1.0); taken.push([x, y]); } }
    for (let tries = 0, k = 0; k < 2 && tries < 400; tries++) { const [x, y] = pick(); if (okAt(x, y, 3.0)) { tree(x, y, 'round', 2.4 + r() * 0.5, 1.05); taken.push([x, y]); k++; } }
    // 台面上：几块花毯，两道树篱把草地分成几块
    if (area === 'terrace') {
      const mats = ['carpet_yellow', 'carpet_pink', 'carpet_blue', 'carpet_yellow', 'carpet_pink', 'carpet_yellow'], laid = [];
      b.object(() => {
        for (const m of mats) for (let t = 0; t < 40; t++) {
          const [x, y] = pick(), rr = 1.1 + r() * 0.9;
          if (!free(x, y, rr * 0.6) || laid.some(([a, c, q]) => Math.hypot(x - a, y - c) < rr + q)) continue;
          carpet(b, x, y, ZT + 0.005, rr, m, r); laid.push([x, y, rr]); break;
        }
      });
      const skip = (x, y) => !free(x, y, 0.25) || taken.some(([a, c]) => Math.hypot(x - a, y - c) < 0.9);
      b.object(() => { hedge(b, -11.2, 6.2, -4.2, 6.2, ZT, r, skip); hedge(b, -3.4, 7.0, -3.4, 11.2, ZT, r, skip); });
    }
    // 几卷草捆
    for (let tries = 0, k = 0; k < 2 && tries < 300; tries++) {
      const [x, y] = pick();
      if (!okAt(x, y, 1.4)) continue;
      const rot = r() * 180;
      b.object(() => b.at(x, y, zOf(x, y) + 0.32, () => hayBale(b, rot)));
      taken.push([x, y]); k++;
    }
  } else {
    for (let tries = 0, k = 0; k < (area === 'garden' ? 0 : 6) && tries < 2000; tries++) {
      const [x, y] = pick();
      if (!okAt(x, y, 1.8)) continue;
      tree(x, y, r() < 0.3 ? 'blossom' : 'round', 2.0 + r() * 0.7, 0.9 + r() * 0.15);
      taken.push([x, y]); k++;
    }
  }
  // 地被
  b.object(() => {
    if (tone === 'meadow') {
      // 一片片同色的花：几个花心，每个花心周围一圈同一种颜色
      const drifts = ['flower_yellow', 'flower_white', 'flower_pink', 'hydrangea', 'flower_yellow'];
      drifts.forEach((col) => {
        let c = null;
        for (let t = 0; t < 60 && !c; t++) { const [x, y] = pick(); if (okAt(x, y, 0.8)) c = [x, y]; }
        if (!c) return;
        for (let k = 0; k < 16; k++) {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.7, x = c[0] + Math.cos(a) * d, y = c[1] + Math.sin(a) * d * 0.8;
          if (x < box[0] || x > box[2] || y < box[1] || y > box[3] || !okAt(x, y, 0.3)) continue;
          b.at(x, y, zOf(x, y) + 0.02, () => flowers(b, r, { n: 5, r: 0.22, palette: [col, col, col, 'flower_white'] }));
        }
      });
      // 高草
      for (let k = 0, n = 0; k < 600 && n < 40; k++) {
        const [x, y] = pick();
        if (!okAt(x, y, 0.35)) continue;
        b.at(x, y, zOf(x, y), () => { for (let j = 0; j < 3; j++) b.cyl((r() - 0.5) * 0.2, (r() - 0.5) * 0.2, 0, 0.03, 0.3 + r() * 0.25, j % 2 ? 'leaf_light' : 'leaf', { r2: 0, sides: 4 }); });
        n++;
      }
      return;
    }
    const m = tone === 'forest' ? 34 : 22;
    for (let k = 0, n = 0; k < 1500 && n < m; k++) {
      const [x, y] = pick();
      if (!okAt(x, y, 0.45)) continue;
      b.at(x, y, zOf(x, y) + 0.03, () => {
        if (tone === 'forest' && n % 3 === 0) L.mushrooms(b, r);
        else if (tone === 'forest' || n % 2) L.bush(b, 0.2 + r() * 0.12, 3, r);
        else if (n % 4 === 0) hydrangea(b, r);
        else flowers(b, r, { n: 5, r: 0.2 });
      });
      taken.push([x, y]); n++;
    }
  });
}
