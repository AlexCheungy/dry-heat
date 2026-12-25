/** Text over the game: speed, nitro, air time and short messages. */
import { speedOf } from '../car/car.js';
import { describeTrick } from '../car/tricks.js';
import { load, save } from '../settings.js';
import { terrainHeight } from '../world/terrain.js';
import { drawMinimap } from './minimap.js';
import { playTrickChime } from './sound.js';

const { max, round } = Math;

const byId = (id) => document.getElementById(id);
const airTime = byId('airtime');
const nitroBar = byId('nitro').firstElementChild;
const note = byId('note');
const record = byId('record');
const speed = byId('speed');
const trickText = byId('trick');
const unitButton = byId('unit');

const PER_METRE_PER_SECOND = { mph: 2.237, 'km/h': 3.6 };
const MESSAGE_SECONDS = 1.8;

let messageTime = 0;
let longestJump = Number(load('air')) || 0;
let unit = load('unit') === 'km/h' ? 'km/h' : 'mph';
unitButton.textContent = unit;

export function showMessage(text) {
  note.textContent = text;
  note.style.opacity = 1;
  messageTime = MESSAGE_SECONDS;
}

export function showPaused(paused) {
  note.textContent = paused ? 'Paused' : '';
  note.style.opacity = paused ? 1 : 0;
}

export function toggleUnit() {
  unit = unit === 'mph' ? 'km/h' : 'mph';
  unitButton.textContent = unit;
  save('unit', unit);
}

export function showLanding({ airTime: seconds, trick, clean }) {
  if (seconds > longestJump) {
    longestJump = seconds;
    save('air', seconds);
  }
  const praise = trick.score && clean ? 'Clean ' : '';
  const name = trick.text ? `${praise}${trick.text}, ` : '';
  showMessage(`${name}${seconds.toFixed(1)} s`);
  if (trick.score) playTrickChime();
}

export function updateHud(car, dt) {
  speed.textContent = round(speedOf(car) * PER_METRE_PER_SECOND[unit]);
  nitroBar.style.width = `${car.nitro * 100}%`;
  messageTime -= dt;
  if (messageTime < 0) note.style.opacity = 0;

  if (car.airTime > 0.35) {
    const { x, y, z } = car.position;
    const height = round(max(0, y - terrainHeight(x, z)));
    airTime.textContent = `${car.airTime.toFixed(1)} s`;
    trickText.textContent = describeTrick(car).text || `${height} m up`;
  } else {
    trickText.textContent = 'Last jump';
  }
  record.textContent = longestJump
    ? `Longest ${longestJump.toFixed(1)} s`
    : 'Find something to jump off';
  drawMinimap(car);
}
