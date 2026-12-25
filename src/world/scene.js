/** The three.js scene, shared materials, and small helpers for adding things to it. */
import * as THREE from 'three';

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf2a673, 450, 4800);

export const UP = new THREE.Vector3(0, 1, 0);

export const matte = (color, options = {}) => new THREE.MeshLambertMaterial({ color, ...options });

/** Unlit colour, for things that glow. */
export const neon = (color, options = {}) => new THREE.MeshBasicMaterial({ color, ...options });

export const materials = {
  bone: matte(0xfbe6c8),
  hull: matte(0x7d3b52, { side: THREE.DoubleSide }),
  red: matte(0xe23d2e),
  teal: matte(0x12a5a0),
  dark: matte(0x33222e),
  wood: matte(0x9b6547),
  cream: matte(0xfff0dc),
  stone: matte(0xd8c3ad),
  fur: matte(0xb98a63),
  gold: neon(0xffd23f),
  pink: neon(0xff4f8b),
  aqua: neon(0x4ff2e0),
  bulb: neon(0xfff3c4),
  /** Takes its colours from the geometry. See mergeParts. */
  painted: matte(0xffffff, { vertexColors: true }),
};

export const box = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);
export const cylinder = (topRadius, bottomRadius, height, sides = 12) =>
  new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides);
export const cone = (radius, height, sides = 12) => new THREE.ConeGeometry(radius, height, sides);
export const sphere = (radius, segments = 14) =>
  new THREE.SphereGeometry(radius, segments, segments);
export const torus = (radius, tube, tubeSides, segments, arc) =>
  new THREE.TorusGeometry(radius, tube, tubeSides, segments, arc);

export function addMesh(
  geometry,
  material,
  { parent = scene, at = [0, 0, 0], shadow = true } = {},
) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export function addGroup(x, y, z, yaw = 0, parent = scene) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  parent.add(group);
  return group;
}

export function buildGeometry(positions, indices, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const placer = new THREE.Object3D();

/** The matrix for an object after `place` has positioned it. Valid until the next call. */
export function placementMatrix(place) {
  placer.position.set(0, 0, 0);
  placer.rotation.set(0, 0, 0);
  placer.scale.set(1, 1, 1);
  if (place) place(placer);
  placer.updateMatrix();
  return placer.matrix;
}

/** Many copies of one shape in a single draw call. Each placement positions one copy. */
export function addInstances(geometry, material, placements, { shadow = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  placements.forEach((place, index) => mesh.setMatrixAt(index, placementMatrix(place)));
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/** Joins [geometry, colour, place] parts into one shape, so a whole tree can be instanced. */
export function mergeParts(parts) {
  const positions = [];
  const normals = [];
  const colors = [];
  const color = new THREE.Color();
  for (const [source, partColor, place] of parts) {
    const part = source.index ? source.toNonIndexed() : source.clone();
    part.applyMatrix4(placementMatrix(place));
    color.set(partColor);
    positions.push(...part.attributes.position.array);
    normals.push(...part.attributes.normal.array);
    for (let i = 0; i < part.attributes.position.count; i++) {
      colors.push(color.r, color.g, color.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

const animations = [];

/** Registers `animate({ dt, clock, night, car })` to run on every drawn frame. */
export const onFrame = (animate) => animations.push(animate);
export const runAnimations = (frame) => animations.forEach((animate) => animate(frame));
