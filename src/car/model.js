/** The three-wheeler and its jackrabbit, drawn from the car's state. */
import * as THREE from 'three';
import { reducedMotion } from '../settings.js';
import {
  addGroup,
  addMesh,
  box,
  cone,
  cylinder,
  materials,
  onFrame,
  scene,
  sphere,
  torus,
} from '../world/scene.js';
import { terrainHeight, roadDistance } from '../world/terrain.js';
import { addDust } from './dust.js';
import { speedOf } from './car.js';
import { controls } from '../controls.js';

const { PI, min, random, sin } = Math;

const NITRO_FLAME = [0.4, 0.95, 0.9];

function buildBody(body) {
  const { bulb, cream, dark, pink, red, stone, teal } = materials;
  const part = (geometry, material, x, y, z, shadow = true) =>
    addMesh(geometry, material, { parent: body, at: [x, y, z], shadow });

  part(sphere(1, 18), teal, 0, 1.15, 1.1).scale.set(0.8, 0.55, 1.7); // nose
  part(box(2.1, 0.75, 2.1), teal, 0, 1.15, -1);
  for (const side of [-1, 1]) {
    const fin = part(cone(0.55, 2.6, 4), teal, side * 1.05, 1.9, -1.7);
    fin.rotation.x = -1.15;
    fin.scale.x = 0.35;
    part(sphere(0.2, 10), pink, side * 0.95, 1.35, -2.1, false); // tail light
    part(cylinder(0.17, 0.2, 2.4, 10), stone, side * 0.75, 0.75, -1.9).rotation.x = PI / 2;
    const mudguard = part(torus(0.88, 0.16, 6, 14, PI), red, side * 1.45, 0.8, -1.2);
    mudguard.rotation.y = PI / 2;
    mudguard.scale.z = 2.4;
  }
  part(box(1.5, 0.35, 1.1), red, 0, 1.6, -0.5); // seat
  part(box(1.5, 1.2, 0.3), red, 0, 2.1, -1.1).rotation.x = -0.2;
  part(cylinder(0.5, 0.5, 0.8, 14), cream, 0, 1.9, -1.8).rotation.z = PI / 2;
  part(sphere(0.3, 12), bulb, 0, 1.35, 2.7, false); // headlight
  part(cylinder(0.05, 0.05, 1.5, 6), dark, 0, 2, 1.1).rotation.z = PI / 2; // handlebars
}

function buildWheels(trike) {
  const spots = [
    [0, 2.1],
    [-1.45, -1.2],
    [1.45, -1.2],
  ];
  return spots.map(([x, z]) => {
    const hub = addGroup(x, 0.75, z, 0, trike); // turns to steer
    const wheel = addGroup(0, 0, 0, 0, hub); // rolls
    addMesh(torus(0.55, 0.24, 10, 20), materials.dark, { parent: wheel }).rotation.y = PI / 2;
    addMesh(cylinder(0.4, 0.4, 0.2, 5), materials.cream, { parent: wheel }).rotation.z = PI / 2;
    return { hub, wheel };
  });
}

function buildRabbit(body) {
  const { cream, dark, fur, pink, red } = materials;
  const torso = addMesh(sphere(0.6, 14), fur, { parent: body, at: [0, 2.35, -0.35] });
  torso.scale.set(0.85, 1.15, 0.85);
  const scarf = addMesh(cone(0.62, 0.5, 4), red, { parent: body, at: [0, 2.85, -0.2] });
  scarf.scale.y = -0.6;
  for (const side of [-0.5, 0.5]) {
    const arm = cylinder(0.11, 0.13, 1.2, 7);
    addMesh(arm, fur, { parent: body, at: [side, 2.35, 0.35] }).rotation.x = 1.1;
  }

  const head = addGroup(0, 3.15, -0.2, 0, body);
  const part = (geometry, material, x, y, z, shadow = true) =>
    addMesh(geometry, material, { parent: head, at: [x, y, z], shadow });
  part(sphere(0.42, 14), fur, 0, 0.2, 0.08).scale.z = 1.15;
  part(sphere(0.2, 10), cream, 0, 0.1, 0.5);
  part(sphere(0.07, 6), dark, 0, 0.16, 0.68, false);
  part(box(0.86, 0.2, 0.12), dark, 0, 0.34, 0.45, false); // goggles
  const ears = [-1, 1].map((side) => {
    part(cylinder(0.17, 0.17, 0.1, 14), pink, side * 0.21, 0.34, 0.5, false).rotation.x = PI / 2;
    const ear = addGroup(side * 0.2, 0.5, 0, 0, head);
    addMesh(sphere(0.5, 12), fur, { parent: ear, at: [0, 0.75, 0] }).scale.set(0.3, 1.7, 0.16);
    addMesh(sphere(0.4, 10), cream, { parent: ear, at: [0, 0.75, 0.05] }).scale.set(
      0.24,
      1.6,
      0.12,
    );
    return { ear, side };
  });
  return { head, ears };
}

export function buildCarModel() {
  const trike = addGroup(0, 0, 0);
  const body = addGroup(0, 0, 0, 0, trike);
  buildBody(body);
  const wheels = buildWheels(trike);
  const { head, ears } = buildRabbit(body);
  const headlamp = new THREE.SpotLight(0xfff0c8, 0, 95, 0.55, 0.6, 1);
  scene.add(headlamp, headlamp.target);

  const left = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const behind = new THREE.Vector3();

  function kickUpDust(car, dt, speed) {
    const { x, y, z } = car.position;
    const onLand = car.grounded && !car.bigZero && y < terrainHeight(x, z) + 1;
    if (onLand && (car.driftTime || speed > 22)) {
      const rolling = roadDistance(x, z) < 9 ? 0.08 : 0.45;
      if (random() < (car.driftTime ? 0.9 : rolling) * dt * 60) {
        behind.copy(car.position).addScaledVector(ahead, -1.8);
        addDust(behind, car.driftTime ? 2 : 1);
      }
    }
    if (controls.boost && car.nitro > 0) {
      behind.copy(car.position).addScaledVector(ahead, -3);
      addDust(behind, 1, { color: NITRO_FLAME, up: 1, spread: 1 });
    }
  }

  onFrame(({ dt, clock, night, car }) => {
    ahead.copy(car.forward);
    left.crossVectors(car.up, ahead).normalize();
    ahead.crossVectors(left, car.up).normalize();
    trike.quaternion.setFromRotationMatrix(basis.makeBasis(left, car.up, ahead));
    trike.position.copy(car.position);

    const speed = speedOf(car);
    const hurry = min(1, speed / 20);
    const rattle = car.grounded && !reducedMotion ? sin(clock * 47) * 0.018 * hurry : 0;
    body.position.y = car.bounce + rattle;
    body.rotation.z = car.steer * min(0.13, speed * 0.004);
    for (const { wheel } of wheels) wheel.rotation.x = car.wheelAngle;
    wheels[0].hub.rotation.y = car.steer * 0.45;
    head.rotation.y = car.steer * 0.4;
    head.rotation.z = -car.steer * 0.2;
    for (const { ear, side } of ears) {
      const flutter = reducedMotion ? 0 : sin(clock * 21 + side) * 0.05 * hurry;
      ear.rotation.x = -min(1.15, speed * 0.022) - car.bounce * 1.2 + flutter;
      ear.rotation.z = -side * (car.grounded ? 0.12 : 0.47);
    }

    kickUpDust(car, dt, speed);
    headlamp.intensity = night * 2.2;
    headlamp.position.copy(car.position).addScaledVector(car.up, 1.6).addScaledVector(ahead, 2.5);
    headlamp.target.position.copy(car.position).addScaledVector(ahead, 24);
  });
}
