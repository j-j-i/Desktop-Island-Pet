// A slim round owlery on a rocky knoll: tall stone shaft, a ring of arched perch openings near the top,
// a wide slate cone with a little lantern, and a stair winding round the base.
export const meta = { name: 'owl_tower', footprint: [3.4, 2.6], height: 4.6 };

export default function build(b) {
  // Rocky knoll
  b.cyl(0, 0, 0, 1.35, 0.3, 'rock_garden', { sides: 9, r2: 1.15 });
  b.cyl(0, 0, 0.3, 1.05, 0.15, 'stone_dark', { sides: 12 });
  // Shaft
  b.cyl(0, 0, 0.45, 0.55, 2.6, 'stone', { sides: 16, r2: 0.5 });
  // Perch level: darker band with arched openings on the two faces the camera sees
  b.cyl(0, 0, 3.05, 0.6, 0.55, 'stone_dark', { sides: 16 });
  for (const [x, y, rot] of [[0, -0.6, 0], [0.6, 0, 90], [0.42, -0.42, 45]]) {
    b.at(x, y, 3.1, { rot }, () => b.box(-0.09, -0.03, 0, 0.09, 0.03, 0.32, 'black'));
  }
  // Wooden perches sticking out
  b.box(-0.05, -0.85, 3.08, 0.05, -0.58, 3.12, 'wood_dark');
  b.box(0.58, -0.05, 3.08, 0.85, 0.05, 3.12, 'wood_dark');
  // Wide slate cone and a small lantern finial
  b.cyl(0, 0, 3.6, 0.78, 0.9, 'roof_grey', { sides: 16, r2: 0 });
  b.cyl(0, 0, 4.35, 0.07, 0.2, 'glass_warm', { sides: 6 });
  // Slit windows lower down
  b.box(-0.04, -0.56, 1.3, 0.04, -0.52, 1.55, 'glass_warm');
  b.box(0.52, -0.04, 2.1, 0.56, 0.04, 2.35, 'glass_warm');
  // A few steps curling round the base to the door
  b.box(-0.2, -0.58, 0.45, 0.2, -0.53, 0.95, 'wood_dark');
  for (let i = 0; i < 4; i++) b.at(0, 0, 0.45, { rot: -30 * i - 20 }, () => b.box(-0.18, -0.95, 0, 0.18, -0.6, 0.06 + i * 0.07, 'stp_steps'));
}
