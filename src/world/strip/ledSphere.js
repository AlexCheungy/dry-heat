/** The big LED sphere: four ramps run up onto its crown. */
import * as THREE from 'three';
import { surfaces } from '../colliders.js';
import { addRamp } from '../parts.js';
import { addMesh, materials, onFrame, sphere } from '../scene.js';

const { PI, cos, sin, sqrt } = Math;

export const LED_SPHERE = { x: -190, y: 17, z: 1180, radius: 62 };

const vertexShader = `
  varying vec3 direction;
  void main() {
    direction = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Three patterns take turns: lava, a candy twist, and rings.
const fragmentShader = `
  varying vec3 direction;
  uniform float time, night;
  void main() {
    vec3 n = normalize(direction);
    float around = atan(n.x, n.z);
    float height = n.y;
    float turn = mod(time * 0.12, 3.0);
    float blend = smoothstep(0.85, 1.0, fract(turn));

    float flow = sin(around * 3.0 + sin(height * 7.0 + time) * 1.6 + time * 0.5)
      + sin(height * 11.0 - time * 0.9 + sin(around * 4.0) * 1.3);
    vec3 lava = mix(vec3(0.55, 0.05, 0.06), vec3(1.0, 0.55, 0.16), smoothstep(-1.2, 1.6, flow));

    float stripe = sin(around * 8.0 + height * 14.0 - time * 2.0);
    vec3 twist = mix(vec3(0.07, 0.62, 0.6), vec3(1.0, 0.3, 0.55), smoothstep(-0.25, 0.25, stripe));

    float fromCentre = acos(clamp(dot(n, normalize(vec3(0.75, 0.3, -0.6))), -1.0, 1.0));
    float ring = sin(fromCentre * 16.0 - time * 2.6);
    vec3 rings = mix(vec3(0.2, 0.1, 0.5), vec3(1.0, 0.83, 0.3), smoothstep(-0.2, 0.3, ring));

    vec3 color = turn < 1.0 ? mix(lava, twist, blend)
      : turn < 2.0 ? mix(twist, rings, blend)
      : mix(rings, lava, blend);
    vec2 pixel = fract(vec2(around * 70.0 / 6.2832 * 2.0, height * 46.0)) - 0.5;
    color *= 0.72 + 0.28 * smoothstep(0.5, 0.2, length(pixel));
    gl_FragColor = vec4(color * mix(0.8, 1.12, night), 1.0);
  }`;

export function buildLedSphere() {
  const { x, y, z, radius } = LED_SPHERE;
  const uniforms = { time: { value: 0 }, night: { value: 0 } };
  addMesh(
    sphere(radius, 64),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
    { at: [x, y, z] },
  );
  onFrame(({ clock, night }) => {
    uniforms.time.value = clock;
    uniforms.night.value = night;
  });

  const crown = radius * 0.9; // the part flat enough to drive on
  surfaces.push({
    x,
    z,
    reach: crown,
    height: (dx, dz) => {
      const squared = dx * dx + dz * dz;
      return squared < crown ** 2 ? y + sqrt(radius * radius - squared) : -99;
    },
  });

  // Each ramp meets the sphere at 70% of its radius, at the same slope as the sphere there.
  const meetDistance = radius * 0.7;
  const meetHeight = y + sqrt(radius * radius - meetDistance * meetDistance);
  const slope = meetDistance / (meetHeight - y);
  const footDistance = meetDistance + (meetHeight + 1.1) / slope;
  const middle = (meetDistance + footDistance) / 2 - 0.6;
  for (let i = 0; i < 4; i++) {
    const yaw = (i * PI) / 2;
    addRamp({
      x: x - sin(yaw) * middle,
      z: z - cos(yaw) * middle,
      yaw,
      width: 15,
      length: footDistance - meetDistance + 1.2,
      startY: -1.1,
      endY: meetHeight + 0.5 * slope,
      material: materials.stone,
    });
  }
}
