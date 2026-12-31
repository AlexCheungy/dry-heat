/** Building blocks that are both drawn and solid. */
import { lerp } from '../math.js';
import { buildings, decks } from './colliders.js';
import { addGroup, addMesh, box, cylinder, materials } from './scene.js';
import { PLAIN, terrainHeight } from './terrain.js';

const { atan2, cos, hypot, max, sin } = Math;

/** A box building with solid sides and a roof to land on. */
export function addBuilding(x, z, width, height, depth, material, base = PLAIN) {
  buildings.push({
    minX: x - width / 2,
    maxX: x + width / 2,
    minZ: z - depth / 2,
    maxZ: z + depth / 2,
    base,
    top: base + height,
  });
  return addMesh(box(width, height, depth), material, { at: [x, base + height / 2, z] });
}

/** A straight ramp on stilts, centred on x, z and rising from startY to endY along `yaw`. */
export function addRamp({ x, z, yaw, width, length, startY, endY, material = materials.wood }) {
  decks.push({ x, z, sin: sin(yaw), cos: cos(yaw), width, length, startY, endY });

  const rise = endY - startY;
  const group = addGroup(x, (startY + endY) / 2, z, yaw);
  const tilt = -atan2(rise, length);
  const slab = box(width, 0.5, hypot(length, rise));
  addMesh(slab, material, { parent: group, at: [0, -0.25, 0] }).rotation.x = tilt;
  for (let i = -1; i < 2; i++) {
    const at = [0, (rise * i) / 3 + 0.06, (length * i) / 3];
    const stripe = addMesh(box(width, 0.06, 0.5), materials.gold, {
      parent: group,
      at,
      shadow: false,
    });
    stripe.rotation.x = tilt;
    stripe.userData.nonSolid = true; // paint on the slab
  }
  for (let i = 0; i < 4; i++) {
    const along = (i + 0.5) / 4;
    const deckY = lerp(startY, endY, along);
    const height = max(1, deckY - terrainHeight(x, z) + 2);
    const y = deckY - (startY + endY) / 2 - height / 2 - 0.3;
    for (const side of [-1, 1]) {
      addMesh(cylinder(0.25, 0.3, height, 6), materials.dark, {
        parent: group,
        at: [side * (width / 2 - 0.4), y, (along - 0.5) * length],
      });
    }
  }
}
