import * as THREE from 'three';
import { castleTurn, circusLoop, palacePipe, venetianReturn, casinoRoutes } from './tracks.js';
import { sidestep } from '../../math.js';
import { ROAD_PROFILE, addRibbon, roadColor, roadMaterial } from '../ground.js';
import { EIFFEL_TOWER } from './eiffelTower.js';
import { addBuilding, addRamp } from '../parts.js';
import { addMesh, box, cone, cylinder, materials, neon, sphere } from '../scene.js';
import { textTexture } from '../signs.js';
import { PLAIN } from '../terrain.js';
import { hotelWalls } from './boulevard.js';

const { PI } = Math;
const { cream, gold, dark, red, pink, aqua, bulb, stone, wood } = materials;

function sign(name, x, y, z, light) {
  const face = neon(0xffffff, {
    map: textTexture({
      width: 1024,
      height: 256,
      background: '#321833',
      ink: '#fff2ce',
      lines: [{ text: name, size: 148, y: 128, maxWidth: 940 }],
    }),
  });
  addMesh(box(2, 13, 52), light, { at: [x, y, z] });
  addMesh(new THREE.PlaneGeometry(50, 11), face, {
    at: [x - Math.sign(x) * 1.1, y, z],
  }).rotation.y = (-Math.sign(x) * PI) / 2;
}

function castle() {
  const z = 1043;
  castleTurn(gold);
  for (const side of [-1, 1]) {
    addBuilding(-115, z + side * 46, 74, 48, 34, hotelWalls.sand);
    for (const [x, h, color] of [
      [-73, 39, red],
      [-146, 65, aqua],
    ]) {
      const centre = z + side * 37;
      addBuilding(x, centre, 22, h, 22, cream);
      addMesh(cylinder(16, 16, 4, 8), stone, { at: [x, h, centre] });
      addMesh(cone(17, 29, 8), color, { at: [x, h + 16, centre] });
      addMesh(sphere(1.6), gold, { at: [x, h + 31, centre] });
    }
  }
  addBuilding(-73, z, 12, 10, 54, cream, 23);
  for (let i = -3; i <= 3; i++) addMesh(box(12, 4, 3), cream, { at: [-73, 35, z + i * 5] });
  sign('EXCALIBUR', -66, 28, z, gold);
}

// Leave a straight, open arcade through all three palace buildings.
function arcade(x, z, width, height, depth, wall) {
  const ceiling = 19;
  const centre = EIFFEL_TOWER.x;
  addBuilding(x, z, width, height + PLAIN - ceiling, depth, wall, ceiling);
  for (const side of [-1, 1]) {
    const outside = x + (side * width) / 2;
    const inside = centre + side * 12;
    addBuilding(
      (outside + inside) / 2,
      z,
      Math.abs(outside - inside),
      ceiling - PLAIN,
      depth,
      stone,
    );
    addMesh(box(0.4, 0.4, depth), gold, { at: [inside, ceiling - 1, z] });
  }
}

function towerApproach() {
  const { x, z } = EIFFEL_TOWER;
  const path = [];
  for (let i = 0; i < 9; i++) path.push({ x: -19 - i * 7, z: 1255 });
  for (let i = 0; i <= 12; i++) {
    const angle = (i * PI) / 24;
    path.push({ x: x + 42 * (1 - Math.sin(angle)), z: 1297 - 42 * Math.cos(angle) });
  }
  for (let at = 1305; at < z - 60; at += 8) path.push({ x, z: at });
  path.push({ x, z: z - 60 });
  addRibbon(
    path,
    ROAD_PROFILE,
    (point, yaw, offset, column, segment) => {
      const p = sidestep(point, yaw, offset * 9);
      return [p.x, PLAIN + 0.06, p.z, roadColor(column, segment)];
    },
    roadMaterial,
  ).castShadow = false;
  casinoRoutes.push({ path, color: '#fff3c4' });
  sign('EIFFEL RAMP', -56, 12, 1255, gold);
  for (const side of [-1, 1]) {
    addMesh(cylinder(0.5, 0.5, 14), dark, { at: [-56, 6, 1255 + side * 23] });
  }
}

function palace() {
  const z = 1385;
  palacePipe(aqua);
  towerApproach();
  for (const side of [-1, 1]) {
    const wing = z + side * 84;
    arcade(-128, wing, 56, 68, 38, hotelWalls.gold);
    addBuilding(-93, wing, 18, 5, 42, stone);
    for (let i = -2; i <= 2; i++) {
      const at = wing + i * 8;
      addMesh(cylinder(2, 2.6, 34), cream, { at: [-91, 21, at] });
      addMesh(cylinder(3.4, 3.4, 2), gold, { at: [-91, 37, at] });
    }
    addBuilding(-92, wing, 20, 5, 44, cream, 38);
    const roof = addMesh(cone(30, 12, 4), stone, { at: [-92, 49, wing] });
    roof.rotation.y = PI / 4;
  }
  arcade(-114, z, 64, 62, 10, hotelWalls.sand);
  sign('CAESARS PALACE', -80, 55, z, gold);
}

function circus() {
  const z = 2020;
  circusLoop(pink);
  for (const side of [-1, 1]) {
    const wing = z + side * 49;
    addBuilding(134, wing, 42, 62, 46, hotelWalls.plum);
    addBuilding(91, wing, 44, 25, 44, red);
    for (let i = 0; i < 16; i++) {
      const panel = new THREE.ConeGeometry(32, 33, 3, 1, true, (i * PI) / 8, PI / 8);
      addMesh(panel, i % 2 ? cream : red, { at: [91, 40.5, wing] });
    }
    addMesh(sphere(2.4), gold, { at: [91, 57, wing] });
  }
  sign('CIRCUS CIRCUS', 67, 22, z - 38, pink);
}

function rooftopRun() {
  const x = -288;
  const roofs = [
    ['MGM GRAND', 1134, 1226, 42, hotelWalls.teal, aqua],
    ['FLAMINGO', 1244, 1336, 42, hotelWalls.plum, pink],
    ['VENETIAN', 1354, 1450, 42, hotelWalls.gold, gold],
  ];
  for (const [name, start, end, top, wall, light] of roofs) {
    const z = (start + end) / 2;
    addBuilding(x, z, 62, top - PLAIN - 0.35, end - start, wall);
    addBuilding(x, z, 62, 0.4, end - start, dark, top - 0.35);
    sign(name, x + 32, top - 10, z, light);
    const title = textTexture({
      width: 1024,
      height: 256,
      background: '#321833',
      ink: '#fff2ce',
      lines: [{ text: name, size: 150, y: 128, maxWidth: 940 }],
    });
    // Put the next destination above the landing so it stays visible over the lip.
    addBuilding(x, start + 19, 44, 10, 2, light, top + 12);
    const panel = addMesh(new THREE.PlaneGeometry(42, 9), neon(0xffffff, { map: title }), {
      at: [x, top + 17, start + 17.9],
    });
    panel.rotation.y = PI;
    addMesh(panel.geometry, panel.material, { at: [x, top + 17, start + 20.1] });
    for (const side of [-1, 1]) {
      addMesh(box(1, 0.15, end - start), light, { at: [x + side * 17, top + 0.1, z] });
      const towerX = x + side * 26;
      if (name === 'MGM GRAND') {
        for (let i = 0; i < 3; i++) {
          addBuilding(
            towerX,
            z + i * 6,
            10 - i * 2,
            12,
            65 - i * 14,
            hotelWalls.teal,
            top + i * 12,
          );
        }
        addMesh(box(7, 1, 38), gold, { at: [towerX, top + 36, z + 12] });
      } else if (name === 'FLAMINGO') {
        addBuilding(towerX, z, 9, 21, 66, hotelWalls.plum, top);
        for (let i = 0; i < 4; i++) {
          addMesh(box(10, 0.6, 67), pink, { at: [towerX, top + 5 + i * 5, z] });
        }
        for (let i = 0; i < 5; i++) {
          const fan = addMesh(box(1, 22, 2), i % 2 ? pink : bulb, {
            at: [towerX, top + 26, z + (i - 2) * 5],
          });
          fan.rotation.x = (i - 2) * 0.34;
        }
      } else {
        for (const dz of [-28, 28]) {
          addBuilding(towerX, z + dz, 10, 32, 10, cream, top);
          addMesh(cone(9, 16, 4), materials.teal, { at: [towerX, top + 40, z + dz] }).rotation.y =
            PI / 4;
          addMesh(sphere(1.3), gold, { at: [towerX, top + 48, z + dz] });
        }
      }
    }
    for (const dz of [-12, -5, 5, 12]) {
      for (const side of [-1, 1]) {
        const arrow = addMesh(box(6, 0.08, 0.8), light, {
          at: [x + side * 2.4, top + 0.13, z + dz],
        });
        arrow.userData.nonSolid = true; // roof markings
        arrow.rotation.y = Math.sign(dz) * side * 0.55;
      }
    }
    // Outward-facing lips let the same gap work in both directions.
    for (const direction of [-1, 1]) {
      if (direction === 1 && end === 1450) continue;
      addRamp({
        x,
        z: direction > 0 ? end - 10 : start + 10,
        width: 32,
        yaw: direction > 0 ? 0 : PI,
        length: 20,
        startY: top + 0.05,
        endY: top + 0.73,
        material: wood,
      });
    }
  }
  casinoRoutes.push({
    path: [
      { x, z: 1114 },
      { x, z: 1450 },
    ],
    color: '#ffd23f',
  });
}

export function buildCasinos() {
  castle();
  palace();
  circus();
  rooftopRun();
  venetianReturn(aqua);
}
