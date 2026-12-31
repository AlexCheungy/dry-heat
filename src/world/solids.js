/** World-space triangles for solid scenery. A padded grid keeps each physics step local. */
import * as THREE from 'three';

const cells = new Map();
const tops = new Map();
const SIZE = 8;
const PAD = 1.6;
const cell = (value) => Math.floor(value / SIZE);
const key = (x, y, z) => x + 512 * (z + 512 * y);
const triangle = new THREE.Triangle();
const nearest = new THREE.Vector3();
const delta = new THREE.Vector3();

function indexGeometry(mesh, matrix) {
  const { index, attributes } = mesh.geometry;
  const vertices = attributes.position;
  const points = new Float32Array(vertices.count * 3);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    vertex
      .fromBufferAttribute(vertices, i)
      .applyMatrix4(matrix)
      .toArray(points, 3 * i);
  }
  // Moving signs rotate about their parent. Index their complete reach, then
  // transform the actual triangles only when the car is in a nearby cell.
  const motion = mesh.userData.motionRadius;
  const pivot = motion ? new THREE.Vector3().setFromMatrixPosition(mesh.parent.matrixWorld) : null;
  const count = index ? index.count : vertices.count;
  const normal = new THREE.Vector3();
  for (let i = 0; i < count; i += 3) {
    const a = 3 * (index ? index.getX(i) : i);
    const b = 3 * (index ? index.getX(i + 1) : i + 1);
    const c = 3 * (index ? index.getX(i + 2) : i + 2);
    triangle.a.fromArray(points, a);
    triangle.b.fromArray(points, b);
    triangle.c.fromArray(points, c);
    triangle.getNormal(normal);
    if (normal.lengthSq() < 0.5) continue;
    const face = {
      highway: mesh.userData.highway,
      points,
      a,
      b,
      c,
      track: mesh.userData.track,
      segment: Math.floor(i / 6),
      x0: Math.min(points[a], points[b], points[c]) - PAD,
      x1: Math.max(points[a], points[b], points[c]) + PAD,
      y0: Math.min(points[a + 1], points[b + 1], points[c + 1]) - PAD,
      y1: Math.max(points[a + 1], points[b + 1], points[c + 1]) + PAD,
      z0: Math.min(points[a + 2], points[b + 2], points[c + 2]) - PAD,
      z1: Math.max(points[a + 2], points[b + 2], points[c + 2]) + PAD,
    };
    if (motion) {
      face.moving = mesh;
      face.x0 = pivot.x - motion - PAD;
      face.x1 = pivot.x + motion + PAD;
      face.y0 = pivot.y - motion - PAD;
      face.y1 = pivot.y + motion + PAD;
      face.z0 = pivot.z - motion - PAD;
      face.z1 = pivot.z + motion + PAD;
    }
    for (let x = cell(face.x0); x <= cell(face.x1); x++) {
      for (let z = cell(face.z0); z <= cell(face.z1); z++) {
        for (let y = cell(face.y0); y <= cell(face.y1); y++) {
          const id = key(x, y, z);
          if (!cells.has(id)) cells.set(id, []);
          cells.get(id).push(face);
          if (normal.y > 0.99999 && !face.track && !face.highway && !motion) {
            if (!tops.has(id)) tops.set(id, []);
            tops.get(id).push(face);
          }
        }
      }
    }
  }
}

export function indexSolids(roots) {
  cells.clear();
  tops.clear();
  const matrix = new THREE.Matrix4();
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((mesh) => {
      if (!mesh.isMesh || mesh.userData.nonSolid) return;
      if (!mesh.isInstancedMesh) {
        indexGeometry(mesh, mesh.matrixWorld);
        return;
      }
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        indexGeometry(mesh, matrix.premultiply(mesh.matrixWorld));
      }
    });
  }
}

// Flat tops of props without a dedicated roof collider can support the wheels too.
export function propHeight(x, z, y, height) {
  const list = tops.get(key(cell(x), cell(y), cell(z)));
  if (!list) return height;
  for (const { points, a, b, c } of list) {
    const top = points[a + 1];
    if (top <= height || top > y + 0.35 || top < y - 1.5) continue;
    triangle.a.fromArray(points, a);
    triangle.b.fromArray(points, b);
    triangle.c.fromArray(points, c);
    if (triangle.containsPoint(nearest.set(x, top, z))) height = top;
  }
  return height;
}

const contact = { point: new THREE.Vector3(), normal: new THREE.Vector3() };

/** Closest approaching surface, from either side. Ignore the running surface at the tyres. */
export function meshContact(centre, velocity, radius, ignoreTrack = null) {
  const { x, y, z } = centre;
  const faces = cells.get(key(cell(x), cell(y), cell(z)));
  if (!faces) return null;
  let best = radius * radius;
  let found = false;
  for (const face of faces) {
    if (ignoreTrack && face.track === ignoreTrack) continue;
    if (x < face.x0 || x > face.x1 || y < face.y0 || y > face.y1 || z < face.z0 || z > face.z1) {
      continue;
    }
    if (face.moving) {
      const { geometry, matrixWorld } = face.moving;
      const vertices = geometry.attributes.position;
      triangle.a.fromBufferAttribute(vertices, face.a / 3).applyMatrix4(matrixWorld);
      triangle.b.fromBufferAttribute(vertices, face.b / 3).applyMatrix4(matrixWorld);
      triangle.c.fromBufferAttribute(vertices, face.c / 3).applyMatrix4(matrixWorld);
    } else {
      triangle.a.fromArray(face.points, face.a);
      triangle.b.fromArray(face.points, face.b);
      triangle.c.fromArray(face.points, face.c);
    }
    triangle.closestPointToPoint(centre, nearest);
    delta.subVectors(centre, nearest);
    const squared = delta.lengthSq();
    if (squared >= best || squared < 1e-10 || delta.dot(velocity) >= -1e-6) continue;
    // The tyre solver handles road paint and small steps at the contact patch.
    if (!face.track && delta.y > radius - 0.36) continue;
    best = squared;
    found = true;
    contact.point.copy(nearest);
    contact.normal.copy(delta).normalize();
    contact.face = face;
  }
  return found ? contact : null;
}
