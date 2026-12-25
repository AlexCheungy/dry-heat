/** All sound is synthesised here: the engine, thuds, chimes and a small improvised band. */
import { clamp } from '../math.js';

const { floor, min, random } = Math;

const VOLUME = 0.5;

let audio;
let output;
let engine; // { oscillator, filter, volume }
let muted = false;

/** Browsers only allow sound to start from a click or key press. */
export function startSound() {
  if (audio) {
    audio.resume();
    return;
  }
  try {
    audio = new AudioContext();
  } catch {
    return; // no sound on this device: every function below then does nothing
  }
  output = audio.createGain();
  output.gain.value = muted ? 0 : VOLUME;
  output.connect(audio.destination);

  const oscillator = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const volume = audio.createGain();
  oscillator.type = 'sawtooth';
  filter.frequency.value = 300;
  volume.gain.value = 0;
  oscillator.connect(filter).connect(volume).connect(output);
  oscillator.start();
  engine = { oscillator, filter, volume };
  nextNote = audio.currentTime + 0.1;
}

export function pauseSound(paused) {
  if (!audio) return;
  if (paused) audio.suspend();
  else audio.resume();
}

/** Switches the sound on or off. Returns true when muted. */
export function toggleMute() {
  muted = !muted;
  if (output) output.gain.value = muted ? 0 : VOLUME;
  return muted;
}

function playTone(pitch, start, length, volume, { type = 'triangle', slideTo } = {}) {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(pitch, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(volume, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(envelope).connect(output);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

const midiPitch = (note) => 440 * 2 ** ((note - 69) / 12);

export function playThud(speed) {
  if (!audio) return;
  playTone(110, audio.currentTime, 0.22, min(0.5, speed * 0.025), { type: 'sine', slideTo: 38 });
}

export function playTrickChime() {
  if (!audio) return;
  [76, 79, 83].forEach((note, i) => {
    playTone(midiPitch(note), audio.currentTime + i * 0.08, 0.4, 0.16);
  });
}

// A desert lounge trio that improvises: walking bass, brushes and vibraphone.
const BASS_BARS = [
  [40, 43, 47, 49],
  [45, 48, 52, 50],
  [40, 47, 43, 42],
  [47, 45, 42, 39],
];
const VIBES_SCALE = [64, 67, 69, 71, 74, 76, 79];
let nextNote = 0;
let beat = 0;
let vibesStep = 3;

function playBeat(time) {
  const inBar = beat % 8;
  const onBeat = inBar % 2 === 0;
  const isBackbeat = inBar % 4 === 2;
  if (onBeat) {
    const bar = BASS_BARS[floor(beat / 8) % BASS_BARS.length];
    playTone(midiPitch(bar[inBar / 2]), time, 0.34, 0.26);
  }
  if (isBackbeat || !onBeat) playTone(6200, time, 0.04, 0.018, { type: 'square' });
  if (isBackbeat) playTone(210, time, 0.08, 0.07, { type: 'square', slideTo: 90 });
  if (random() < (onBeat ? 0.35 : 0.5)) {
    vibesStep = clamp(vibesStep + floor(random() * 5) - 2, 0, VIBES_SCALE.length - 1);
    const note = VIBES_SCALE[vibesStep];
    playTone(midiPitch(note), time, 0.8, 0.08, { type: 'sine' });
    playTone(midiPitch(note + 12), time, 0.3, 0.02, { type: 'sine' });
  }
  return onBeat ? 0.25 : 0.14; // swing: long, short
}

/** Call every frame: queues the next notes and matches the engine to the car. */
export function updateSound({ speed, boosting, accelerating }) {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  while (nextNote < now + 0.15) {
    nextNote += playBeat(nextNote);
    beat++;
  }
  engine.oscillator.frequency.setTargetAtTime(38 + speed * 1.7 + (boosting ? 22 : 0), now, 0.06);
  engine.filter.frequency.setTargetAtTime(220 + speed * 14, now, 0.08);
  engine.volume.gain.setTargetAtTime(accelerating ? 0.15 : 0.1, now, 0.1);
}
