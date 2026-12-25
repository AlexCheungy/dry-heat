/** Turns keys and touch buttons into car controls and game commands. */
import { car } from '../car/car.js';
import { controls, press, release, releaseAll } from '../controls.js';
import { isTouch } from '../settings.js';

const DRIVING_KEYS = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'drift',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
};

/** On touch screens the gas is always on, except while braking. */
export function updateAutoGas(driving) {
  if (!isTouch) return;
  if (driving && !controls.brake) press('auto', 'gas');
  else release('auto');
}

/**
 * `game` provides isDriving, isPaused, togglePause, reset, toggleMute and toggleUnit.
 */
export function connectInput(game) {
  const commands = {
    KeyP: game.togglePause,
    KeyR: game.reset,
    KeyM: game.toggleMute,
    KeyU: game.toggleUnit,
  };

  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = DRIVING_KEYS[event.code];
    if (action && game.isDriving()) {
      event.preventDefault();
      if (event.repeat || game.isPaused()) return;
      press(event.code, action);
      // Gas pressed again in the air means dive.
      if (action === 'gas' && car.airTime > 0.1) press(`${event.code} dive`, 'dive');
    }
    if (!event.repeat) commands[event.code]?.();
  });
  addEventListener('keyup', (event) => {
    release(event.code);
    release(`${event.code} dive`);
  });
  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !game.isPaused()) game.togglePause();
  });

  for (const button of document.querySelectorAll('#touch [data-action]')) {
    const { action } = button.dataset;
    const source = `touch ${action}`;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (game.isPaused()) game.togglePause();
      press(source, action);
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
      button.addEventListener(end, () => release(source));
    }
  }
}
