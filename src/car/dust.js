/** Dust, spray and nitro flame: one fixed pool of soft dots, reused in turn. */
import * as THREE from 'three';
import { onFrame, scene } from '../world/scene.js';

const { max, random } = Math;

const POOL_SIZE = 220;
const SAND = [0.93, 0.7, 0.5];

const pool = Array.from({ length: POOL_SIZE }, () => ({
  life: 0, // 1 when new, 0 when gone
  position: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  size: 1,
  color: SAND,
}));
let next = 0;

export function addDust(position, count, { color = SAND, up = 2, spread = 2 } = {}) {
  for (let i = 0; i < count; i++) {
    const dot = pool[next++ % POOL_SIZE];
    dot.life = 1;
    dot.position.copy(position);
    dot.position.x += (random() - 0.5) * 2;
    dot.position.y += 0.3;
    dot.position.z += (random() - 0.5) * 2;
    dot.velocity.set((random() - 0.5) * spread, up * random(), (random() - 0.5) * spread);
    dot.size = 0.5 + random();
    dot.color = color;
  }
}

const vertexShader = `
  attribute vec4 tint;
  attribute float size;
  varying vec4 color;
  void main() {
    color = tint;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = min(size * 600.0 / -seen.z, 160.0);
    gl_Position = projectionMatrix * seen;
  }`;

const fragmentShader = `
  varying vec4 color;
  void main() {
    float fromCentre = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(color.rgb, color.a * smoothstep(0.5, 0.2, fromCentre));
  }`;

export function buildDust() {
  const geometry = new THREE.BufferGeometry();
  const addAttribute = (name, itemSize) => {
    const attribute = new THREE.BufferAttribute(new Float32Array(POOL_SIZE * itemSize), itemSize);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const positions = addAttribute('position', 3);
  const tints = addAttribute('tint', 4);
  const sizes = addAttribute('size', 1);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  onFrame(({ dt }) => {
    pool.forEach((dot, i) => {
      dot.life = max(0, dot.life - dt * 1.3);
      dot.position.addScaledVector(dot.velocity, dt);
      positions.setXYZ(i, dot.position.x, dot.position.y, dot.position.z);
      tints.setXYZW(i, ...dot.color, dot.life * 0.55);
      sizes.setX(i, dot.life ? dot.size * (2.4 - dot.life) : 0);
    });
    positions.needsUpdate = tints.needsUpdate = sizes.needsUpdate = true;
  });
}
