/** One sampled centreline drives both the visible ribbon and the guided ride. */
import * as THREE from 'three';
import { smoothstep } from '../../math.js';
import { UP, addMesh, addInstances, cylinder, materials, buildGeometry, matte } from '../scene.js';

export const LOOP_RADIUS = 40;
export const tracks = [];
export const casinoRoutes = [];
const { PI, sin, cos } = Math;

function ribbon(frames, a, b, material) {
  const vertices = [];
  const faces = [];
  for (const { point, left } of frames) {
    const i = vertices.length / 3;
    for (const offset of [a, b]) {
      vertices.push(...point.clone().addScaledVector(left, offset).toArray());
    }
    if (i) faces.push(i - 2, i, i - 1, i - 1, i, i + 1);
  }
  return addMesh(buildGeometry(vertices, faces), material, { shadow: false });
}

function track(name, points, color, light, mode = 'through', bank = () => 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  curve.arcLengthDivisions = 2000;
  const length = curve.getLength();
  // Round the joins between arcs. A sharp change of curvature jolts the chase
  // camera and can even fold the inside edge of a wide bend back on itself.
  const samples = curve.getSpacedPoints(Math.ceil(length));
  const path = samples.map((point, i) => {
    const radius = Math.min(8, i, samples.length - i - 1);
    const sum = point.clone();
    for (let j = 1; j <= radius; j++) sum.add(samples[i - j]).add(samples[i + j]);
    return sum.divideScalar(2 * radius + 1);
  });
  const frames = [];
  // Transport the lateral axis through vertical tangents, where world up is ambiguous.
  const lateral = new THREE.Vector3();
  for (let i = 0; i < path.length; i++) {
    const point = path[i];
    const forward = path[Math.min(i + 1, path.length - 1)]
      .clone()
      .sub(path[Math.max(0, i - 1)])
      .normalize();
    if (!i) lateral.crossVectors(UP, forward);
    lateral.addScaledVector(forward, -forward.dot(lateral)).normalize();
    const level = new THREE.Vector3().crossVectors(UP, forward);
    const correction = 0.14 * smoothstep(0.35, 0.95, level.dot(lateral));
    lateral.lerp(level.normalize(), correction).normalize();
    const left = lateral.clone().applyAxisAngle(forward, bank(point));
    frames.push({ point, forward, left });
  }
  const road = matte(color, { side: THREE.DoubleSide });
  const route = { name, frames, length, mode };
  ribbon(frames, -10, 10, road).userData.track = route;
  const trim = light.clone();
  trim.side = THREE.DoubleSide;
  for (const side of [-1, 1]) ribbon(frames, side * 10, side * 11, trim).userData.track = route;
  // Paired marks give the eye a speed reference even when the sky fills the frame.
  const marks = [];
  for (let i = 8; i < frames.length; i += 12) {
    const { point, forward, left } = frames[i];
    const up = forward.clone().cross(left);
    for (const side of [-1, 1]) {
      marks.push((mesh) => {
        mesh.position
          .copy(point)
          .addScaledVector(left, side * 8.5)
          .addScaledVector(up, 0.08);
        mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, forward));
      });
    }
  }
  addInstances(new THREE.BoxGeometry(1.3, 0.07, 0.65), light, marks, {
    shadow: false,
  }).userData.nonSolid = true;
  // Keep the space below inversions open. Only support elevated, upright spans.
  const pillars = [];
  for (let i = 34; i < frames.length; i += 38) {
    const { point, forward, left } = frames[i];
    if (point.y < 6 || Math.abs(forward.y) > 0.55 || forward.clone().cross(left).y < 0.8) continue;
    if (path.some((p) => p.y < point.y - 4 && Math.hypot(point.x - p.x, point.z - p.z) < 19)) {
      continue;
    }
    for (const side of [-1, 1]) {
      const top = point.clone().addScaledVector(left, side * 8);
      // The Eiffel run-up passes under both Caesars and Grand Canal.
      if (Math.abs(top.x + 125) < 13 && top.z > 1270 && top.z < 1520) continue;
      pillars.push((mesh) => {
        mesh.position.set(top.x, (top.y - 1) / 2 - 0.2, top.z);
        mesh.scale.y = top.y + 1;
      });
    }
  }
  if (pillars.length) addInstances(cylinder(0.65, 1.1, 1, 8), materials.stone, pillars);
  tracks.push(route);
  casinoRoutes.push({ path, color: light.color.getStyle() });
}

export function circusLoop(light) {
  const points = [
    [34, -0.9, 2020],
    [62, 1, 2020],
    [140, 15, 2020],
    [178, 16, 2020],
  ];
  for (let i = 0; i <= 32; i++) {
    const t = (i * PI) / 16;
    points.push([
      206 + LOOP_RADIUS * sin(t),
      16 + LOOP_RADIUS * (1 - cos(t)),
      2020 + (24 * (t - sin(t))) / (2 * PI),
    ]);
  }
  points.push([245, 16, 2044], [279, 16, 2044]);
  for (let i = 1; i <= 16; i++) {
    const t = (i * PI) / 16;
    points.push([279 + 62 * sin(t), 16, 1982 + 62 * cos(t)]);
  }
  points.push([200, 15, 1920], [105, 6, 1920], [60, 0.5, 1920], [34, -0.9, 1920]);
  track(
    'Circus Circus • Big Top Loop',
    points,
    0x432341,
    light,
    'through',
    (p) => -0.42 * Math.min(1, Math.max(0, (p.x - 250) / 32)),
  );
}

export function palacePipe(light) {
  // Each approach curls over a lip. Both walls share a semicircular trough.
  const points = [
    [-34, -0.9, 1350],
    [-75, 9, 1350],
    [-142, 39, 1350],
    [-165, 48, 1341],
    [-188, 54, 1326],
    [-207, 61, 1325],
    [-214, 58, 1342],
    [-214, 46, 1350],
  ];
  for (let i = 0; i <= 24; i++) {
    const t = (i * PI) / 24;
    points.push([-214, 40 - 38.5 * sin(t), 1388.5 - 38.5 * cos(t)]);
  }
  points.push(
    [-214, 46, 1427],
    [-214, 58, 1435],
    [-207, 61, 1452],
    [-188, 54, 1451],
    [-165, 48, 1436],
    [-142, 39, 1427],
    [-75, 9, 1427],
    [-34, -0.9, 1427],
  );
  track('Caesars • Marble Halfpipe', points, 0xb07253, light);
}

export function castleTurn(light) {
  track(
    'Excalibur • Rooftop Run',
    [
      [-34, -0.9, 1043],
      [-62, 4, 1043],
      [-135, 30, 1043],
      [-166, 38, 1042],
      [-210, 42, 1017],
      [-248, 42, 1012],
      [-268, 42, 1017],
      [-283, 42, 1032],
      [-288, 44, 1052],
      [-288, 44.2, 1068],
      [-288, 42.55, 1090],
      [-288, 42.17, 1098],
      [-288, 42.45, 1106],
      [-288, 42.73, 1114],
    ],
    0x975336,
    light,
    'launch',
    (p) => -0.38 * Math.max(0, Math.min(1, (-p.x - 202) / 32, (1050 - p.z) / 23)),
  );
}

export function venetianReturn(light) {
  track(
    'Venetian • Grand Canal',
    [
      [-288, 42.06, 1449],
      [-288, 42.07, 1453],
      [-288, 42.1, 1460],
      [-281, 42, 1480],
      [-262, 41, 1499],
      [-237, 40, 1506],
      [-176, 35, 1506],
      [-112, 16, 1506],
      [-64, 2, 1506],
      [-34, -0.9, 1506],
    ],
    0x236773,
    light,
    'return',
    (p) => -0.36 * Math.max(0, Math.min(1, (p.z - 1450) / 24, (-p.x - 210) / 32)),
  );
}
