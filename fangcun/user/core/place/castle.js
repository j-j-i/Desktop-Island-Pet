// Castle style for the hill town's buildings (world style "castle"): instead of the office, studio and shop,
// each part of the biggest matter becomes a stone hall. Floors still follow the part's count (floorsFor),
// so a busier part is a taller hall. Every face has windows so the world holds up when turned.
import { floorsFor, TILE } from '../rules.js';

/** A stone hall on the lot (x0, y0, w, d). Returns its height above the lot, like office/studio/shop. */
export function castleHall(b, ctx, part, x0, y0, w, d, opts = {}) {
  const rand = ctx.rand(`castle:${part.key}`);
  const floors = floorsFor(part.count), gh = opts.gh ?? 2.0, fh = opts.fh ?? 1.5, hgt = gh + (floors - 1) * fh, z0 = TILE;
  const x1 = x0 + w, y1 = y0 + d, cx = x0 + w / 2, cy = y0 + d / 2;
  const ins = 0.35;                              // the hall sits in from the lot edge; the turret overhangs the corner
  const hx0 = x0 + ins, hx1 = x1 - ins, hy0 = y0 + ins, hy1 = y1 - ins, top = z0 + hgt;
  const lit = () => (rand() < 0.8 ? 'glass_warm' : 'black');
  const rise = Math.min(2.2, (hy1 - hy0) * 0.42);

  b.object(() => {
    // Plinth and body
    b.box(hx0 - 0.12, hy0 - 0.12, z0, hx1 + 0.12, hy1 + 0.12, z0 + 0.3, 'stone_dark');
    b.box(hx0, hy0 + 0.18, z0 + 0.3, hx1, hy1, top, 'stone');

    // Front facade: one wall with a door on the ground floor and arched lit windows on every floor
    const n = Math.max(2, Math.round((hx1 - hx0) / 1.05)), step = (hx1 - hx0) / n, ops = [];
    for (let f = 0; f < floors; f++) {
      const fz = z0 + 0.3 + (f === 0 ? 0 : gh - 0.3 + (f - 1) * fh), fhh = f === 0 ? gh - 0.3 : fh;
      for (let i = 0; i < n; i++) {
        const x = hx0 + step * (i + 0.5);
        if (f === 0 && i === Math.floor(n / 2)) ops.push({ x, z: fz, w: 0.62, h: Math.min(1.5, fhh - 0.25), arch: true, niche: 0.12, back: 'wood_dark' });
        else ops.push({ x, z: fz + fhh * 0.28, w: 0.34, h: fhh * 0.52, arch: true, glass: lit() });
      }
    }
    b.wall(hx0, hx1, hy0, hy0 + 0.18, z0 + 0.3, top, 'stone', ops);

    // String courses between floors and a cornice
    for (let f = 1; f < floors; f++) {
      const z = z0 + gh + (f - 1) * fh;
      b.box(hx0 - 0.05, hy0 - 0.05, z - 0.05, hx1 + 0.05, hy1 + 0.05, z + 0.05, 'stone_trim');
    }
    b.box(hx0 - 0.1, hy0 - 0.1, top - 0.12, hx1 + 0.1, hy1 + 0.1, top, 'stone_trim');

    // Windows on the other three faces (lit slits, two per floor per face at least)
    const sideN = Math.max(2, Math.round((hy1 - hy0) / 1.1));
    for (let f = 0; f < floors; f++) {
      const fz = z0 + 0.3 + (f === 0 ? 0.35 : gh - 0.3 + (f - 1) * fh + 0.3), hh = Math.min(0.75, (f === 0 ? gh : fh) * 0.5);
      for (let i = 0; i < sideN; i++) {
        const y = hy0 + 0.4 + ((hy1 - hy0 - 0.8) * (i + 0.5)) / sideN;
        b.box(hx1 - 0.02, y - 0.13, fz, hx1 + 0.04, y + 0.13, fz + hh, lit());   // right
        b.box(hx0 - 0.04, y - 0.13, fz, hx0 + 0.02, y + 0.13, fz + hh, lit());   // left
      }
      for (let i = 0; i < n; i++) {
        const x = hx0 + step * (i + 0.5);
        b.box(x - 0.13, hy1 - 0.02, fz, x + 0.13, hy1 + 0.04, fz + hh, lit());   // back
      }
    }

    // Steep slate roof with stone gable ends, and a small dormer-like bell cote on the ridge
    b.gable(hx0 - 0.15, hy0 - 0.15, hx1 + 0.15, hy1 + 0.15, top, rise, 'roof_grey', { ridge: 'x', end: 'stone' });
    const bx = cx + (rand() - 0.5) * (hx1 - hx0) * 0.3;
    b.box(bx - 0.22, cy - 0.22, top + rise - 0.2, bx + 0.22, cy + 0.22, top + rise + 0.45, 'stone');
    b.pyramid(bx - 0.3, cy - 0.3, bx + 0.3, cy + 0.3, top + rise + 0.45, 0.6, 'roof_grey');
  });

  // Corner turret at the front-right corner: round, a little taller than the hall, with a tall slate cone
  const tr = Math.min(0.62, w * 0.14), tx = hx1, ty = hy0, tTop = top + 0.7;
  b.object(() => {
    b.cyl(tx, ty, z0, tr, tTop - z0, 'stone', { sides: 14 });
    b.cyl(tx, ty, tTop, tr * 1.15, 0.14, 'stone_trim', { sides: 14 });
    b.cyl(tx, ty, tTop + 0.14, tr * 1.1, 1.5 + 0.15 * floors, 'roof_grey', { sides: 14, r2: 0 });
    for (let z = z0 + 0.9; z < tTop - 0.4; z += 1.1) {
      b.box(tx - 0.06, ty - tr - 0.02, z, tx + 0.06, ty - tr + 0.04, z + 0.32, 'glass_warm');
      b.box(tx + tr - 0.04, ty - 0.06, z + 0.45, tx + tr + 0.02, ty + 0.06, z + 0.77, 'glass_warm');
    }
  });
  // A second, slimmer turret at the back-left on taller halls
  if (floors >= 3) b.object(() => {
    const r2 = tr * 0.8, sx = hx0, sy = hy1, sTop = top + 1.2;
    b.cyl(sx, sy, z0, r2, sTop - z0, 'stone', { sides: 12 });
    b.cyl(sx, sy, sTop, r2 * 1.12, 1.4, 'roof_grey', { sides: 12, r2: 0 });
    b.box(sx - 0.05, sy - r2 - 0.02, sTop - 0.9, sx + 0.05, sy - r2 + 0.04, sTop - 0.55, 'glass_warm');
  });
  return hgt + rise + 0.6;
}
