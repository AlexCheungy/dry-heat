import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { car } from '../src/car/car.js';
import { controls, press, release, releaseAll } from '../src/controls.js';
import { connectInput } from '../src/ui/input.js';

const page = new EventTarget();
globalThis.addEventListener = page.addEventListener.bind(page);
document.addEventListener = () => {};
const touchButton = (action) => Object.assign(new EventTarget(), { dataset: { action } });
const [gasButton, brakeButton, nitroButton] = ['gas', 'brake', 'boost'].map(touchButton);
document.querySelectorAll = () => [gasButton, brakeButton, nitroButton];

const game = { driving: true, paused: false, log: [] };
connectInput({
  isDriving: () => game.driving,
  isPaused: () => game.paused,
  togglePause: () => game.log.push('pause'),
  reset: () => game.log.push('reset'),
  toggleMute: () => game.log.push('mute'),
  toggleUnit: () => game.log.push('unit'),
});

function key(type, code, extra = {}) {
  page.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, ...extra }));
}

beforeEach(() => {
  releaseAll();
  car.airTime = 0;
  Object.assign(game, { driving: true, paused: false, log: [] });
});

test('two keys for one action: it stays on until both are up', () => {
  key('keydown', 'KeyW');
  key('keydown', 'ArrowUp');
  key('keyup', 'ArrowUp');
  assert.equal(controls.gas, true);
  key('keyup', 'KeyW');
  assert.equal(controls.gas, false);
});

test('gas held from the ground does not dive, but pressing it in the air does', () => {
  key('keydown', 'KeyW');
  car.airTime = 1;
  key('keydown', 'KeyW', { repeat: true });
  assert.equal(controls.dive, false);
  key('keyup', 'KeyW');
  key('keydown', 'KeyW');
  assert.equal(controls.dive, true);
});

test('the Gas button dives when tapped in the air, not when held from the ground', () => {
  gasButton.dispatchEvent(new Event('pointerdown'));
  car.airTime = 1;
  assert.equal(controls.gas, true);
  assert.equal(controls.dive, false);
  gasButton.dispatchEvent(new Event('pointerup'));
  gasButton.dispatchEvent(new Event('pointerdown'));
  assert.equal(controls.dive, true);
  gasButton.dispatchEvent(new Event('pointerup'));
  assert.equal(controls.gas || controls.dive, false);
});

test('the Brake button also slides, and lets go of both', () => {
  brakeButton.dispatchEvent(new Event('pointerdown'));
  assert.equal(controls.brake && controls.slide, true);
  brakeButton.dispatchEvent(new Event('pointerup'));
  assert.equal(controls.brake || controls.slide, false);
});

test('the Nitro button also holds the gas, without diving in the air', () => {
  car.airTime = 1;
  gasButton.dispatchEvent(new Event('pointerdown'));
  controls.dive = false;
  nitroButton.dispatchEvent(new Event('pointerdown'));
  assert.deepEqual([controls.boost, controls.gas, controls.dive], [true, true, false]);
  gasButton.dispatchEvent(new Event('pointerup'));
  assert.equal(controls.gas, true);
  nitroButton.dispatchEvent(new Event('pointerup'));
  assert.equal(controls.boost || controls.gas, false);
});

test('holding a touch button does not open the copy menu', () => {
  for (const hold of ['touchstart', 'contextmenu']) {
    const event = new Event(hold, { cancelable: true });
    gasButton.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
  }
});

test('after landing, diving needs a new press', () => {
  press('touch dive', 'dive');
  controls.dive = false; // what the physics does on landing
  press('KeyA', 'left');
  assert.equal(controls.dive, false);
  release('touch dive');
  press('touch dive', 'dive');
  assert.equal(controls.dive, true);
});

test('driving keys do nothing in the menu or while paused', () => {
  game.driving = false;
  key('keydown', 'KeyW');
  Object.assign(game, { driving: true, paused: true });
  key('keydown', 'KeyW');
  assert.equal(controls.gas, false);
});

test('command keys fire once, and leave browser shortcuts alone', () => {
  key('keydown', 'KeyR');
  key('keydown', 'KeyR', { repeat: true });
  key('keydown', 'KeyR', { ctrlKey: true });
  assert.deepEqual(game.log, ['reset']);
});

test('losing focus lets go of everything', () => {
  key('keydown', 'KeyW');
  key('blur');
  assert.equal(controls.gas, false);
});
