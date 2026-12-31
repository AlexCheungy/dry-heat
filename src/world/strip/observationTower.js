/** The observation tower: an elevator to an open deck with a lipped edge. */
import * as THREE from 'three';
import { addCircle, surfaces } from '../colliders.js';
import { addBuilding } from '../parts.js';
import { addMesh, box, cylinder, materials, matte, neon, onFrame, torus } from '../scene.js';
import { textTexture } from '../signs.js';
import { hotelWalls } from './boulevard.js';

const { PI, cos, hypot, max, sin } = Math;

export const TOWER = { x: 0, z: 2150, deckY: 206, deckRadius: 36 };

const FLAT_RADIUS = 22; // the deck curls up beyond this
const LIP_HEIGHT = 3.4;

export function buildObservationTower() {
  const { x, z, deckY, deckRadius } = TOWER;
  const { aqua, cream, dark, gold, pink, red, stone } = materials;

  for (let i = 0; i < 4; i++) {
    const angle = PI / 4 + (i * PI) / 2;
    const dx = sin(angle);
    const dz = cos(angle);
    // prettier-ignore
    const curve = [[20, -1], [12.5, 40], [9, 110], [10, 170], [17, deckY - 6]]
      .map(([out, y]) => new THREE.Vector3(dx * out, y, dz * out));
    const leg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve), 30, 2.3, 10);
    addMesh(leg, cream, { at: [x, 0, z] });
    addCircle(x + dx * 18.5, z + dz * 18.5, 2.6, 30);
    addMesh(cylinder(0.7, 0.9, 20, 8), stone, { at: [x + dx * 15, deckY + 9, z + dz * 15] });
    addCircle(x + dx * 15, z + dz * 15, 0.9, deckY + 18);
  }

  const glass = neon(0x9ff5ec, {
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  addMesh(cylinder(7, 7, deckY - 20, 24), glass, { at: [x, deckY / 2 - 1, z], shadow: false });

  // prettier-ignore
  const profile = [
    [0, 0], [FLAT_RADIUS, 0], [deckRadius, LIP_HEIGHT], [deckRadius + 0.6, 2.4],
    [30, -6], [12, -14], [6, -14],
  ].map(([radius, y]) => new THREE.Vector2(radius, y));
  const concrete = matte(0xb9aeb4, { side: THREE.DoubleSide });
  addMesh(new THREE.LatheGeometry(profile, 56), concrete, { at: [x, deckY, z] });
  const rings = [
    [deckRadius + 0.4, 3.3, pink],
    [FLAT_RADIUS, 0.12, gold],
  ];
  for (const [radius, lift, material] of rings) {
    const at = [x, deckY + lift, z];
    addMesh(torus(radius, 0.3, 6, 72), material, { at, shadow: false }).rotation.x = PI / 2;
  }

  addMesh(cylinder(17, 19, 5, 32), dark, { at: [x, deckY + 21, z] });
  addMesh(cylinder(18.6, 18.6, 0.7, 32), aqua, { at: [x, deckY + 20, z], shadow: false });
  addMesh(cylinder(9, 15, 7, 24), cream, { at: [x, deckY + 27, z] });
  addMesh(cylinder(0.6, 2.4, 64, 10), red, { at: [x, deckY + 62, z] });
  surfaces.push({
    x,
    z,
    reach: deckRadius,
    height: (dx, dz) => {
      const radius = hypot(dx, dz);
      if (radius >= deckRadius) return -99;
      const curl = max(0, radius - FLAT_RADIUS) / (deckRadius - FLAT_RADIUS);
      return deckY + curl * LIP_HEIGHT;
    },
  });

  const cab = addMesh(cylinder(6.4, 6.4, 0.5, 24), gold, { at: [x, -1.1, z], shadow: false });
  cab.userData.nonSolid = true; // The elevator moves with the car.
  onFrame(({ car }) => {
    cab.position.y = car.elevator ? car.position.y - 0.35 : -1.1;
  });

  const title = textTexture({
    width: 512,
    height: 128,
    background: '#3a1730',
    ink: '#ffd23f',
    lines: [{ text: 'Elevator', size: 72, y: 70 }],
  });
  addMesh(box(18, 4.5, 0.6), neon(0xffffff, { map: title }), {
    at: [x, 13, z - 15],
    shadow: false,
  });
  for (const side of [-1, 1]) {
    addBuilding(x + side * 70, z + 20, 60, 46, 40, hotelWalls.plum);
    addBuilding(x + side * 62, z - 32, 44, 14, 44, cream);
  }
}
