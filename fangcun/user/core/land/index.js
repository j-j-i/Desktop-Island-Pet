// Modified in the j-j-i/Desktopisland fork (2026-12): worlds whose biggest matter has style 'castle' use Castle Lake (castlelake.js). Original by @chaos-xxl.
// 千人千面（61 号）：件数最多的那件大事定这是一个什么样的地方（地形），另外两件按调性改这个地方的某一部分。
//   街角 → 山城（place/index.js，第 3 轮的那种）   海边 → 海岛   雪山 → 大雪山   草地 → 田园
//   室内房间 → 大屋（家里有孩子或狗）或城里的一套（没有）   运动场 → 环湖   森林 → 暂时也是山城（林谷还没做）
//   街角最大、另一件是海边 → 港口小镇
// 和最大那件同调性的大事并进它；另外两件调性相同时也并在一起。
import { buildPlace } from '../place/index.js';
import { label } from './kit.js';
import { buildIsland } from './island.js';
import { buildLake } from './lake.js';
import { buildMountain } from './mountain.js';
import { buildFarm } from './farm.js';
import { buildHouse, isFamily } from './house.js';
import { buildFlat } from './flat.js';
import { buildHarbor } from './harbor.js';
import { buildCastleLake } from './castlelake.js';

export const LANDFORM = { street: 'town', beach: 'island', snow_mountain: 'mountain', meadow: 'farm', room: 'house', track: 'lake', forest: 'town' };
const FORM_WORD = { castle: 'Castle Lake', town: '山城', island: '海岛', mountain: '大雪山', farm: '田园', house: '大屋', flat: '城里的一套', lake: '环湖', harbor: '港口小镇' };
const TONE_WORD = { street: '街角', room: '室内房间', snow_mountain: '雪山', beach: '海边', forest: '森林', meadow: '草地', track: '运动场' };
const BUILDERS = { castle: buildCastleLake, island: buildIsland, lake: buildLake, mountain: buildMountain, farm: buildFarm, house: buildHouse, flat: buildFlat, harbor: buildHarbor };

const merge = (a, r) => ({ ...a, parts: [...(a.parts || []), ...(r.parts || [])], count: (a.count || 0) + (r.count || 0), merged: [...(a.merged || [a]), r] });

export function planLand(world) {
  const regions = [...(world.regions || [])].sort((a, c) => c.count - a.count).slice(0, 3);
  const lines = [];
  if (!regions.length) return { form: 'town', main: null, extras: {}, regions, lines };
  let main = regions[0];
  let form = LANDFORM[main.tone] || 'town';
  if (!LANDFORM[main.tone]) lines.push(`${label(main)}：没有「${main.tone}」这种调性，先按山城放`);
  const extras = {};
  for (const r of regions.slice(1)) {
    if (r.tone === main.tone) { main = merge(main, r); lines.push(`${label(r)} 和 ${label(regions[0])} 都是${TONE_WORD[r.tone] || r.tone}，并在一起`); continue; }
    const t = TONE_WORD[r.tone] ? r.tone : 'meadow';
    if (!TONE_WORD[r.tone]) lines.push(`${label(r)}：没有「${r.tone}」这种调性，先按草地放`);
    if (extras[t]) { extras[t] = merge(extras[t], r); lines.push(`${label(r)} 和 ${label(extras[t])} 调性一样，并在一起`); } else extras[t] = r;
  }
  // 街角那件最大、另一件是海边：楼沿着码头站成一排（港口小镇），不再是后左一块高台
  if (main.tone === 'street' && extras.beach) form = 'harbor';
  // style castle on the biggest matter (a school of magic): its own landform, Castle Lake (castlelake.js)
  if (main.style === 'castle') form = 'castle';
  // 室内房间最大：家里有孩子（婴儿床、玩具、推车）或狗是带院子的大屋，没有是城里一栋公寓楼里的一套
  if (form === 'house' && !isFamily(main)) form = 'flat';
  lines.unshift(`这是${form === 'flat' ? '' : '一座'}${FORM_WORD[form]}（最大的那件：${label(main)}，${TONE_WORD[main.tone] || main.tone}，${main.count} 件）${Object.entries(extras).map(([t, r]) => `；${label(r)}（${TONE_WORD[t]}，${r.count} 件）改它的一部分`).join('')}`);
  return { form, main, extras, regions, lines };
}

export function buildLand(world, opts = {}) {
  const plan = planLand(world);
  const build = BUILDERS[plan.form];
  if (!build) {
    const out = buildPlace(world, opts);
    out.lines.unshift(...plan.lines);
    if (plan.main && TONE_WORD[plan.main.tone] && plan.main.tone !== 'street') out.lines.unshift(`（${TONE_WORD[plan.main.tone]}最大的地形还没做，先用山城）`);
    return out;
  }
  return build(world, plan, opts);
}
