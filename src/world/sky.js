/** Sky, sun, fog and the slow change from day to night. */
import * as THREE from 'three';
import { lerp, smoothstep } from '../math.js';
import { addGroup, addMesh, box, materials, onFrame, scene, sphere } from './scene.js';

const { cos, max, sin } = Math;

const sunDirection = new THREE.Vector3();
const uniforms = { sun: { value: sunDirection }, night: { value: 0 } };

const vertexShader = `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const fragmentShader = `
  varying vec3 direction;
  uniform vec3 sun;
  uniform float night;
  float random(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
  void main() {
    vec3 n = normalize(direction);
    float height = n.y;
    float around = atan(n.x, n.z);
    vec3 day = mix(
      mix(vec3(0.96, 0.66, 0.44), vec3(0.95, 0.62, 0.56), smoothstep(0.0, 0.16, height)),
      vec3(0.24, 0.55, 0.66), smoothstep(0.1, 0.7, height));
    vec3 dark = mix(
      mix(vec3(0.72, 0.22, 0.40), vec3(0.30, 0.11, 0.32), smoothstep(0.0, 0.2, height)),
      vec3(0.09, 0.05, 0.19), smoothstep(0.12, 0.6, height));
    vec3 color = mix(day, dark, night);

    float cloud = sin(around * 4.0 + height * 30.0) * 0.5
      + sin(around * 9.0 - height * 55.0) * 0.3 + sin(around * 17.0 + height * 90.0) * 0.15;
    float cloudBand = smoothstep(0.03, 0.1, height) * (1.0 - smoothstep(0.16, 0.42, height));
    vec3 cloudColor = mix(vec3(1.0, 0.83, 0.66), vec3(0.85, 0.28, 0.42), night);
    color = mix(color, cloudColor, smoothstep(0.2, 0.75, cloud) * cloudBand * 0.7);

    float toSun = dot(n, sun);
    color += vec3(1.0, 0.5, 0.2) * pow(max(toSun, 0.0), 14.0) * 0.38 * (1.0 - night * 0.5);
    color = mix(color, vec3(1.0, 0.95, 0.76),
      smoothstep(0.9958, 0.9966, toSun) * smoothstep(-0.01, 0.01, height));

    vec2 cell = floor(vec2(around * 190.0, height * 190.0));
    color += step(0.9965, random(cell)) * night * smoothstep(0.12, 0.4, height);
    gl_FragColor = vec4(color, 1.0);
  }`;

const DAY = { fog: new THREE.Color(0xf2a673), ambient: new THREE.Color(0xffe0c4) };
const NIGHT = { fog: new THREE.Color(0x5c2348), ambient: new THREE.Color(0x9a86d8) };
const MENU_TIME = 0.42; // a late afternoon behind the start screen

let dome;
const ambient = new THREE.HemisphereLight(0xffe0c4, 0xa0506a, 0.7);
const sunlight = new THREE.DirectionalLight(0xffd9a0, 0.9);

function buildBuzzards() {
  const buzzards = Array.from({ length: 9 }, (_, i) => {
    const bird = addGroup(0, 0, 0);
    const wings = [-1, 1].map((side) => {
      const wing = addGroup(0, 0, 0, 0, bird);
      const at = [side * 1.3, 0, 0];
      addMesh(box(2.6, 0.12, 0.9), materials.dark, { parent: wing, at, shadow: false });
      return { wing, side };
    });
    return { bird, wings, radius: 50 + i * 18, height: 58 + (i % 4) * 8, offset: i * 2.1 };
  });
  onFrame(({ clock }) => {
    for (const { bird, wings, radius, height, offset } of buzzards) {
      const angle = clock * 0.13 + offset;
      bird.position.set(cos(angle) * radius + 120, height, sin(angle) * radius - 300);
      bird.rotation.y = -angle;
      const flap = 0.18 + sin(clock * 2 + offset) * 0.15;
      for (const { wing, side } of wings) wing.rotation.z = side * flap;
    }
  });
}

export function buildSky() {
  dome = addMesh(
    sphere(4600, 40),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader,
      fragmentShader,
    }),
    { shadow: false },
  );
  scene.add(ambient, sunlight, sunlight.target);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.bias = -0.0006;
  sunlight.shadow.normalBias = 0.3;
  const reach = 95; // shadows are drawn this far around the car
  Object.assign(sunlight.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 10,
    far: 460,
  });
  buildBuzzards();
}

/** Moves the sun. Returns how dark it is: 0 by day, 1 at night. */
export function updateDaylight({ clock, driving, carPosition }) {
  const time = driving ? 0.5 - 0.5 * cos(clock * 0.035) : MENU_TIME;
  const night = smoothstep(0.35, 1, time);
  uniforms.night.value = night;
  sunDirection.set(-0.62, lerp(0.4, -0.05, time), 0.72).normalize();

  scene.fog.color.copy(DAY.fog).lerp(NIGHT.fog, night);
  ambient.color.copy(DAY.ambient).lerp(NIGHT.ambient, night);
  ambient.intensity = lerp(0.72, 1.05, night);
  sunlight.intensity = lerp(0.9, 0.12, night);
  sunlight.target.position.copy(carPosition);
  sunlight.position.copy(sunDirection);
  sunlight.position.y = max(0.2, sunDirection.y); // keeps shadows from stretching for ever
  sunlight.position.normalize().multiplyScalar(220).add(carPosition);
  return night;
}

export const centreSkyOn = (position) => dome.position.copy(position);
