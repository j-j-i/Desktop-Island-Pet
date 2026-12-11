// Three tall goal hoops for a broomstick sport: rings on slender poles of different heights,
// on a small grass pitch end with a low wooden stand.
export const meta = { name: 'goal_hoops', footprint: [3.4, 2.6], height: 4.0 };

export default function build(b) {
  b.box(-1.7, -1.3, 0, 1.7, 1.3, 0.05, 'grass');
  // Pitch line
  b.box(-1.5, -0.95, 0.05, 1.5, -0.88, 0.07, 'lane');
  // A hoop: a pole and a ring made of short boxes around a vertical circle facing -y
  const hoop = (x, poleTop, r) => {
    b.cyl(x, 0.15, 0.05, 0.06, poleTop - 0.05, 'gold', { sides: 8 });
    const n = 20;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, cx = x + Math.cos(a) * r, cz = poleTop + r + Math.sin(a) * r;
      b.at(cx, 0.15, cz, { rot: 0 }, () => b.box(-0.06, -0.05, -0.06, 0.06, 0.05, 0.06, 'gold'));
    }
  };
  hoop(-1.05, 2.3, 0.38);
  hoop(0, 3.0, 0.42);
  hoop(1.05, 2.0, 0.38);
  // Low stand behind, in house colours
  b.box(-1.5, 0.7, 0.05, 1.5, 1.2, 0.35, 'wood_dark');
  b.box(-1.5, 0.95, 0.35, 1.5, 1.2, 0.6, 'wood_dark');
  b.box(-1.5, 0.68, 0.35, 1.5, 0.72, 0.55, 'banner');
  b.box(-1.5, 0.93, 0.6, 1.5, 0.97, 0.8, 'banner_blue');
}
