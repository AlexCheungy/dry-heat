/** Dust devils: wandering twisters. See car/twister.js for what they do to the car. */
import * as THREE from 'three';
import { worldRandom } from '../math.js';
import { addGroup, addMesh, neon } from './scene.js';
import { terrainHeight } from './terrain.js';

const { cos, sin } = Math;

const HOMES = [
  [-130, -130],
  [420, 370],
  [-90, 300],
  [-470, 20],
  [330, -340],
  [150, 40],
];

export const DEVIL_HEIGHT = 38;
export const dustDevils = HOMES.map(([homeX, homeZ], i) => ({
  homeX,
  homeZ,
  x: homeX,
  z: homeZ,
  offset: i * 1.9,
}));

function swirlTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const y = worldRandom() * size;
    const x = worldRandom() * size;
    const length = 40 + worldRandom() * 130;
    const dust = worldRandom() < 0.5 ? '255,226,184' : '196,128,84';
    context.strokeStyle = `rgba(${dust},${0.25 + worldRandom() * 0.5})`;
    context.lineWidth = 2 + worldRandom() * 7;
    for (const wrap of [0, -size]) {
      context.beginPath();
      context.moveTo(x + wrap, y);
      context.lineTo(x + wrap + length, y - length * 0.22);
      context.stroke();
    }
  }
  // Fade out towards the top.
  context.globalCompositeOperation = 'destination-in';
  const fade = context.createLinearGradient(0, 0, 0, size);
  fade.addColorStop(0, '#0000');
  fade.addColorStop(0.35, '#000');
  fade.addColorStop(1, '#000');
  context.fillStyle = fade;
  context.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function buildDustDevils() {
  const swirl = swirlTexture();
  for (const devil of dustDevils) {
    devil.group = addGroup(0, 0, 0);
    devil.shells = [1, 0.62].map((scale) => {
      const profile = Array.from({ length: 14 }, (_, i) => {
        const t = i / 13;
        return new THREE.Vector2((1.2 + t ** 1.7 * 9.5) * scale, t * DEVIL_HEIGHT);
      });
      const material = neon(0xffffff, {
        map: swirl,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const funnel = new THREE.LatheGeometry(profile, 28);
      return addMesh(funnel, material, { parent: devil.group, shadow: false });
    });
  }
}

/** Runs before the physics, because the car is caught by wherever these are now. */
export function moveDustDevils(clock) {
  for (const devil of dustDevils) {
    const { group, shells, offset } = devil;
    devil.x = devil.homeX + cos(clock * 0.16 + offset) * 42;
    devil.z = devil.homeZ + sin(clock * 0.21 + offset) * 42;
    group.position.set(devil.x, terrainHeight(devil.x, devil.z) - 0.4, devil.z);
    group.rotation.set(sin(clock * 0.9 + offset) * 0.07, 0, cos(clock * 0.7 + offset) * 0.07);
    shells[0].rotation.y = clock * 4.5;
    shells[1].rotation.y = clock * 7;
  }
}
