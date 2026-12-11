// An original castle school: a great hall with tall lit windows, clustered round towers
// with steep slate cones, a gatehouse and a crenellated front wall, on a rocky plinth.
export const meta = { name: 'wizard_castle', footprint: [3.4, 2.6], height: 5.0 };

export default function build(b) {
  // Rocky plinth the castle stands on
  b.box(-1.7, -1.3, 0, 1.7, 1.3, 0.25, 'stone_dark');
  b.box(-1.55, -1.15, 0.25, 1.55, 1.15, 0.4, 'stone');

  // Great hall: long body, tall arched lit windows on the front, steep slate roof
  b.wall(-0.85, 0.75, -0.35, -0.2, 0.4, 1.9, 'stone', [
    { x: -0.5, z: 1.12, w: 0.24, h: 0.62, arch: true, glass: 'glass_warm' },
    { x: -0.05, z: 1.12, w: 0.24, h: 0.62, arch: true, glass: 'glass_warm' },
    { x: 0.4, z: 1.12, w: 0.24, h: 0.62, arch: true, glass: 'glass_warm' },
  ]);
  b.box(-0.85, -0.2, 0.4, 0.75, 0.75, 1.9, 'stone');
  b.gable(-0.9, -0.42, 0.8, 0.8, 1.9, 0.75, 'roof_grey', { ridge: 'x', end: 'stone' });
  // Side windows on the +x end of the hall
  b.box(0.75, 0.05, 1.0, 0.79, 0.25, 1.45, 'glass_warm');
  b.box(0.75, 0.45, 1.0, 0.79, 0.65, 1.45, 'glass_warm');

  // A tower: round stone shaft, a ring of lit slit windows facing the camera, a steep slate cone
  const tower = (x, y, r, top, cone) => {
    b.cyl(x, y, 0.4, r, top - 0.4, 'stone', { sides: 14 });
    b.cyl(x, y, top, r * 1.12, 0.12, 'stone_trim', { sides: 14 });           // corbel ring
    b.cyl(x, y, top + 0.12, r * 1.08, cone, 'roof_grey', { sides: 14, r2: 0 });
    for (let z = 0.9; z < top - 0.3; z += 0.62) {
      b.box(x - 0.05, y - r - 0.01, z, x + 0.05, y - r + 0.03, z + 0.22, 'glass_warm');   // front
      b.box(x + r - 0.03, y - 0.05, z + 0.25, x + r + 0.01, y + 0.05, z + 0.47, 'glass_warm'); // right
    }
  };
  tower(1.1, 0.55, 0.42, 3.4, 1.45);    // the tall tower, back right
  tower(-1.15, 0.6, 0.36, 2.8, 1.2);    // back left
  tower(-1.2, -0.75, 0.34, 2.3, 1.0);   // front left
  tower(1.2, -0.8, 0.3, 1.9, 0.9);      // front right, small
  tower(0.15, 0.95, 0.26, 3.9, 0.95);   // slim spire behind the hall

  // Crenellated front wall between the two front towers, with a gatehouse arch
  b.wall(-0.9, 0.95, -1.0, -0.85, 0.4, 1.05, 'stone', [
    { x: 0.0, z: 0.4, w: 0.36, h: 0.5, arch: true, niche: 0.1, back: 'wood_dark' },
  ]);
  for (let x = -0.85; x < 0.95; x += 0.22) b.box(x, -1.0, 1.05, x + 0.11, -0.85, 1.17, 'stone');
  // Gatehouse block above the arch with its own little cone
  b.box(-0.25, -1.05, 1.05, 0.25, -0.75, 1.45, 'stone');
  b.box(-0.07, -1.06, 1.15, 0.07, -1.04, 1.35, 'glass_warm');
  b.pyramid(-0.3, -1.1, 0.3, -0.7, 1.45, 0.45, 'roof_grey');

  // Steps up to the gate
  b.box(-0.25, -1.3, 0.25, 0.25, -1.0, 0.33, 'stp_steps');
}
