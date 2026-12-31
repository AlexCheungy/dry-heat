/** Three stepped casino towers with neon crowns and signs, east of the boulevard. */
import { addBuilding } from '../parts.js';
import { addMesh, box, matte, neon, torus } from '../scene.js';
import { textTexture } from '../signs.js';
import { PLAIN } from '../terrain.js';

const { PI } = Math;

// Each tier is [width, height, depth]; the tiers stack from the ground up.
const CASINOS = [
  {
    name: 'GOLDEN DUNE',
    x: 420,
    z: 1000,
    paint: 0xd9a441,
    glow: 0xffd76a,
    tiers: [
      [92, 22, 72],
      [70, 52, 56],
      [48, 40, 42],
    ],
  },
  {
    name: 'SAGUARO',
    x: 430,
    z: 1400,
    paint: 0x2fb3a8,
    glow: 0x8ff5ea,
    tiers: [
      [80, 26, 80],
      [58, 60, 58],
    ],
  },
  {
    name: 'ACE OF DUNES',
    x: 425,
    z: 1810,
    paint: 0xd6497f,
    glow: 0xff8fc0,
    tiers: [
      [100, 20, 60],
      [76, 46, 46],
      [52, 36, 34],
    ],
  },
];

export function buildCasinos() {
  for (const { name, x, z, paint, glow, tiers } of CASINOS) {
    const wall = matte(paint);
    const neonGlow = neon(glow);
    let base = PLAIN;
    for (const [width, height, depth] of tiers) {
      addBuilding(x, z, width, height, depth, wall, base);
      base += height;
    }

    // A ring of neon around the top and a sign on the road-facing side.
    addMesh(torus(tiers[0][0] * 0.3, 0.9, 6, 48), neonGlow, {
      at: [x, base + 2, z],
      shadow: false,
    }).rotation.x = PI / 2;
    const [width, , depth] = tiers[0];
    const sign = textTexture({
      width: 256,
      height: 128,
      background: '#1a0b2e',
      ink: '#ffffff',
      lines: [{ text: name, size: 36, y: 74, maxWidth: 240 }],
    });
    addMesh(box(0.6, 12, depth * 0.6), neon(0xffffff, { map: sign }), {
      at: [x - width / 2 - 0.4, PLAIN + 14, z],
      shadow: false,
    });
  }
}
