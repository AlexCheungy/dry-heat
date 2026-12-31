/** Starts the game and runs the frame loop. */
import * as THREE from 'three';
import { car, carEvents, placeAtStart, returnToRoad, speedOf } from './car/car.js';
import { PHYSICS_STEP } from './car/constants.js';
import { addDust, buildDust } from './car/dust.js';
import { buildCarModel } from './car/model.js';
import { stepCar } from './car/physics.js';
import { controls, releaseAll } from './controls.js';
import { createResolutionScaler } from './resolution.js';
import { camera, snapCamera, updateCamera } from './ui/camera.js';
import { createCarView } from './ui/carView.js';
import { showLanding, showMessage, showPaused, toggleUnit, updateHud } from './ui/hud.js';
import { connectInput } from './ui/input.js';
import { buildMinimap } from './ui/minimap.js';
import { pauseSound, playThud, startSound, toggleMute, updateSound } from './ui/sound.js';
import { draw, fitView } from './ui/view.js';
import { moveDustDevils } from './world/dustDevils.js';
import { buildWorld } from './world/index.js';
import { runAnimations } from './world/scene.js';
import { repaintWhenFontsLoad } from './world/signs.js';
import { centreSkyOn, updateDaylight } from './world/sky.js';
import { updateFountains } from './world/strip/fountainLake.js';

const byId = (id) => document.getElementById(id);

const LONGEST_FRAME = 0.05; // after a hiccup the game slows down rather than jumping ahead

let driving = false; // false while the menu shows
let paused = false;
let clock = 0;
let lastTime = 0;
let unspentTime = 0; // frame time not yet used by a physics step

const renderer = new THREE.WebGLRenderer({ canvas: byId('view'), antialias: true });
const sharpest = Math.min(devicePixelRatio, 1.75);
renderer.setPixelRatio(sharpest);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const nextPixelRatio = createResolutionScaler(sharpest);

const fitWindow = () => fitView(renderer, innerWidth, innerHeight);

const carView = createCarView(car);

function advancePhysics(dt) {
  unspentTime += dt;
  while (unspentTime >= PHYSICS_STEP) {
    carView.capture();
    stepCar(PHYSICS_STEP);
    unspentTime -= PHYSICS_STEP;
  }
}

function runFrame(time) {
  requestAnimationFrame(runFrame);
  const dt = Math.min(LONGEST_FRAME, (time - lastTime) / 1000);
  lastTime = time;
  if (paused) return;
  clock += dt;

  const ratio = nextPixelRatio(dt);
  if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);

  moveDustDevils(clock);
  if (driving) {
    advancePhysics(dt);
    if (updateFountains(dt, clock, car.position)) showMessage('Fountain show');
    updateHud(car, dt);
  }
  const view = driving ? carView.sample(unspentTime / PHYSICS_STEP) : car;
  const night = updateDaylight({ clock, driving, carPosition: view.position });
  runAnimations({ dt, clock, night, car: view });
  updateCamera({ dt, clock, car: view, driving });
  centreSkyOn(camera.position);
  updateSound({
    speed: speedOf(car),
    boosting: controls.boost && car.nitro > 0,
    accelerating: controls.gas,
  });
  draw(renderer);
}

function startDriving() {
  driving = true;
  clock = 0;
  car.nitro = 0.6;
  placeAtStart();
  carView.capture();
  snapCamera();
  byId('menu').hidden = true;
  byId('hud').hidden = false;
  startSound();
  document.activeElement?.blur(); // so that Space drifts instead of pressing the button
}

function togglePause() {
  if (!driving) return;
  paused = !paused;
  releaseAll();
  pauseSound(paused);
  showPaused(paused);
}

function reset() {
  if (!driving || paused) return;
  returnToRoad();
  carView.capture();
  snapCamera();
}

function switchMute() {
  const muted = toggleMute();
  byId('mute').textContent = muted ? 'Sound off' : 'Sound on';
  byId('mute').setAttribute('aria-pressed', muted);
}

function connectButtons() {
  const onClick = (id, action) => {
    byId(id).addEventListener('click', () => {
      action();
      byId(id).blur();
    });
  };
  onClick('drive', startDriving);
  onClick('mute', switchMute);
  onClick('unit', toggleUnit);
  onClick('reset', reset);
}

buildWorld();
buildCarModel();
buildDust();
buildMinimap();
repaintWhenFontsLoad();

Object.assign(carEvents, {
  message: showMessage,
  thud: playThud,
  dust: (count, options) => addDust(car.position, count, options),
  landed: showLanding,
});
connectInput({
  isDriving: () => driving,
  isPaused: () => paused,
  togglePause,
  reset,
  toggleMute: switchMute,
  toggleUnit,
});
connectButtons();

placeAtStart();
addEventListener('resize', fitWindow);
fitWindow();
requestAnimationFrame(runFrame);
byId('drive').disabled = false;
byId('drive').textContent = 'Drive';
