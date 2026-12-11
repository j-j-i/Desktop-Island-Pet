#!/usr/bin/env node
// Modified in the j-j-i/Desktopisland fork (2026-12): a matter's style is carried into world.json. Original by @chaos-xxl.
// 从事情库算出 world.json（0.3 的骨架算法；虚构的人和用户自己的库用的是同一套）：
//   node fangcun/user/derive.mjs <目录> [<目录> ...]    虚构的人：读 <目录>/matters.json，写 <目录>/world.json
//   用户自己的库走 grow.mjs：读本机的快照和判断，写 world.auto.json（见 JUDGE.md）
// 规则（53 号第五节、61 号、D-229 以后）：
//   - 按上级建树。上级可以是一个（parent），也可以是几个（parents，字符串或 {id}）；挂在几件下面的事，每件都算它。
//   - 已取消的不算，只挂在已取消的事下面的也不算。
//   - 一件事的件数 = 它自己加上所有下级（同一件只算一次）。
//   - 顶层大事：没有上级、至少有一件下级的事。只有自己一件的顶层事算地面。调性写在顶层大事上，或者由判断给；判断写 null 的也算地面。
//   - 同调性的顶层大事先合在一起，按合起来的件数排，取前三种调性，就是三件大事（件数一样按 id 排，结果确定）。
//   - 一件大事的几处：判断里给了分法就照分法；没给，就是件数最多那件的三处（直接下级），同调性的其他大事各自当一处并进来。
//     大事自己身上的物件归到件数最多的那一处；第四处以后的事、没分进任何一处的事，物件归到件数最少的那一处。
//   - 其余的事算地面。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TONES = ['street', 'room', 'snow_mountain', 'beach', 'forest', 'meadow', 'track'];
const TONE_WORD = { street: '街角', room: '室内房间', snow_mountain: '雪山', beach: '海边', forest: '森林', meadow: '草地', track: '运动场' };

/** 物件写法统一成 { kind, ... }，同一样只留一个。 */
export function normItems(list) {
  const out = [], seen = new Set();
  for (const it of list) {
    const o = typeof it === 'string' ? { kind: it } : { ...it };
    const k = o.kind === 'landmark' ? `landmark:${o.name}` : o.kind;
    if (!o.kind || seen.has(k)) continue;
    seen.add(k); out.push(o);
  }
  return out;
}

/** 一棵事情树：上级、下级、件数、子树。events 里的每件事 { id, title, state, parent | parents, tone?, items? }。 */
export function buildTree(events, judgement = {}) {
  const by = new Map(events.map((e) => [e.id, e]));
  const parentsOf = (e) => (Array.isArray(e.parents) ? e.parents : e.parent != null ? [e.parent] : []).map((p) => (typeof p === 'string' ? p : p?.id)).filter((p) => p && by.has(p));
  const live = (e) => !!e && e.state !== 'cancelled';
  const kids = new Map(events.map((e) => [e.id, []]));
  for (const e of events) for (const p of parentsOf(e)) kids.get(p).push(e);
  // 还算数的事：自己没取消，而且是顶层，或者至少有一个还算数的上级
  const alive = new Map();
  const isAlive = (e, stack = new Set()) => {
    if (alive.has(e.id)) return alive.get(e.id);
    if (!live(e) || stack.has(e.id)) return false;
    stack.add(e.id);
    const ps = parentsOf(e), v = !ps.length || ps.some((p) => isAlive(by.get(p), stack));
    stack.delete(e.id); alive.set(e.id, v);
    return v;
  };
  const ok = events.filter((e) => isAlive(e));
  const children = (id) => (kids.get(id) || []).filter((c) => isAlive(c));
  const subtree = (id) => { const seen = new Set([id]); const walk = (x) => { for (const c of children(x)) if (!seen.has(c.id)) { seen.add(c.id); walk(c.id); } }; walk(id); return seen; };
  const sizeCache = new Map();
  const size = (id) => { if (!sizeCache.has(id)) sizeCache.set(id, subtree(id).size); return sizeCache.get(id); };
  // 判断里写了 null 的，是判断过「不算大事」（算地面）；没写的才是还要判断
  const judged = (e) => !!judgement.tones && e.id in judgement.tones;
  const toneOf = (e) => (judged(e) ? judgement.tones[e.id] : e.tone) || null;
  const itemsOf = (e) => [...(e.items || []), ...((judgement.items || {})[e.id] || [])];
  const roots = ok.filter((e) => !parentsOf(e).length);
  return { by, ok, roots, children, subtree, size, toneOf, judged, itemsOf };
}

const bySize = (size) => (a, b) => size(b.id) - size(a.id) || (a.id < b.id ? -1 : 1);

export function deriveWorld(events, { note = '', judgement = {}, source = {} } = {}) {
  const T = buildTree(events, judgement);
  const { by, ok, roots, children, subtree, size, toneOf, judged, itemsOf } = T;
  const lines = [], needTone = [];
  const big = roots.filter((r) => size(r.id) > 1);
  // 同调性的顶层大事先合在一起
  const groups = new Map();
  for (const r of big.sort(bySize(size))) {
    const t = toneOf(r);
    if (!t) { if (judged(r)) lines.push(`${r.title || r.id}：判断过不算大事，算地面`); else needTone.push(r); continue; }
    if (!TONES.includes(t)) lines.push(`${r.title || r.id}：没有「${t}」这种调性，照写进去，画的时候按山城或草地放`);
    if (!groups.has(t)) groups.set(t, []);
    groups.get(t).push(r);
  }
  const union = (ids) => { const s = new Set(); for (const id of ids) for (const x of subtree(id)) s.add(x); return s; };
  const ranked = [...groups.entries()].map(([tone, rs]) => ({ tone, rs, all: union(rs.map((r) => r.id)) }))
    .sort((a, b) => b.all.size - a.all.size || (a.rs[0].id < b.rs[0].id ? -1 : 1));
  const top = ranked.slice(0, 3);
  for (const g of top) if (g.rs.length > 1) lines.push(`${g.rs.map((r) => `${r.title || r.id} ${size(r.id)}`).join(' + ')} 都是${TONE_WORD[g.tone] || g.tone}，合成一件大事（${g.all.size} 件）`);
  const itemsUnder = (ids) => { const out = []; for (const x of union(ids)) out.push(...itemsOf(by.get(x))); return out; };

  const regions = top.map(({ tone, rs, all }) => {
    const lead = rs[0];
    const plan = (judgement.groups || {})[lead.id];
    let parts, own, leftItems, leftN;
    if (plan) {
      // 判断给的分法：每一处是几件事（连同下级）
      for (const g of plan) for (const id of g.events) if (!all.has(id)) lines.push(`${lead.title || lead.id}：分法里的 ${id} 不在这件大事里，不算`);
      parts = plan.map((g) => { const ids = g.events.filter((id) => all.has(id)); return { key: g.key, title: g.title || by.get(ids[0])?.title || g.key, eventIds: ids, count: union(ids).size }; });
      const covered = union(parts.flatMap((p) => p.eventIds));
      const left = [...all].filter((id) => !covered.has(id) && !rs.some((r) => r.id === id));
      leftItems = left.flatMap((id) => itemsOf(by.get(id))); leftN = left.length;
      own = rs.filter((r) => !covered.has(r.id)).flatMap((r) => itemsOf(r));
    } else {
      const sorted = children(lead.id).sort(bySize(size)), dropped = sorted.slice(3).map((c) => c.id);
      parts = [...sorted.slice(0, 3), ...rs.slice(1)].map((e) => ({ key: e.id, title: e.title, eventIds: [e.id], count: size(e.id) }));
      leftItems = itemsUnder(dropped); leftN = union(dropped).size;
      own = itemsOf(lead);
    }
    parts = parts.filter((p) => p.count > 0).sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : 1));
    // 物件：每一处自己的；大事自己身上的归到它最大的一处，第四处以后、没分进任何一处的归到它最小的一处
    // （没给分法时，「它的」只算件数最多那件大事自己的几处，不往并进来的别的大事里放）
    const mine = plan ? parts : parts.filter((p) => !rs.slice(1).some((r) => r.id === p.key));
    const first = mine[0], last = mine[mine.length - 1];
    for (const p of parts) p.items = normItems([...(p === first ? own : []), ...itemsUnder(p.eventIds), ...(p === last ? leftItems : [])]);
    if (leftN) lines.push(`${lead.title || lead.id}：${leftN} 件没分进前几处，物件归到「${last?.title}」`);
    // style：顶层大事上可选的画法（现在只有 castle：街角的楼画成石头厅堂），原样带进 world.json
    return { key: lead.id, title: lead.title || lead.id, eventIds: rs.map((r) => r.id), tone, count: all.size, parts, ...(lead.style ? { style: lead.style } : {}) };
  });
  const inWorld = union(top.flatMap((g) => g.rs.map((r) => r.id)));
  const total = ok.length;
  lines.unshift(`一共 ${total} 件（不算已取消的）；顶层大事 ${big.length} 件，按调性合起来：${ranked.map((g) => `${TONE_WORD[g.tone] || g.tone} ${g.all.size}`).join('、') || '没有'}；取前三：${regions.map((r) => `${r.title} ${r.count} 件（${Math.round((100 * r.count) / total)}%）`).join('，') || '没有'}；其余 ${total - inWorld.size} 件算地面`);
  if (needTone.length) lines.push(`没有标调性的顶层大事（先算地面）：${needTone.map((r) => `${r.title || r.id} ${size(r.id)}`).join('、')}`);
  return { world: { version: 1, source: { ...source, derived: true, note }, layout: 'place', regions, ground: { count: total - inWorld.size } }, lines, needTone, tree: T };
}

const here = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === here) {
  for (const dir of process.argv.slice(2)) {
    if (!fs.existsSync(path.join(dir, 'matters.json'))) { console.log(`== ${dir}：没有 matters.json，跳过`); continue; }
    const matters = JSON.parse(fs.readFileSync(path.join(dir, 'matters.json'), 'utf8'));
    const lifeFile = path.join(dir, 'life.md');
    const note = fs.existsSync(lifeFile) ? fs.readFileSync(lifeFile, 'utf8').split('\n')[0].replace(/^#\s*/, '') : '';
    const { world, lines } = deriveWorld(matters, { note, source: { fictional: true, from: 'matters.json' } });
    fs.writeFileSync(path.join(dir, 'world.json'), JSON.stringify(world, null, 1) + '\n');
    console.log(`== ${path.basename(path.resolve(dir))}：${note}`);
    for (const l of lines) console.log('  ' + l);
    for (const r of world.regions) console.log(`  [${r.tone}] ${r.title} ${r.count}：${r.parts.map((p) => `${p.title} ${p.count}${p.items.length ? `〔${p.items.map((it) => it.name || it.kind).join('、')}〕` : ''}`).join('；')}`);
  }
}
