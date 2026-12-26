import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createResolutionScaler } from '../src/resolution.js';
import { fitView } from '../src/ui/view.js';

test('the start page shows the version in package.json', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.ok(readFileSync('index.html', 'utf8').includes(`>Version ${version}<`));
});

test('resizing redraws, so a paused game never goes black', () => {
  const calls = [];
  const renderer = { setSize: () => calls.push('resize'), render: () => calls.push('draw') };
  fitView(renderer, 800, 600);
  assert.deepEqual(calls, ['resize', 'draw']);
});

function play(update, frameSeconds, frames) {
  let ratio;
  for (let i = 0; i < frames; i++) ratio = update(frameSeconds);
  return ratio;
}

test('a steady 30 frames a second keeps full sharpness', () => {
  assert.equal(play(createResolutionScaler(1.5), 1 / 30, 2000), 1.5);
});

test('slow frames lower the sharpness, to a limit, and smooth ones restore it', () => {
  const update = createResolutionScaler(1.5);
  assert.equal(play(update, 0.05, 2000), 0.75);
  assert.equal(play(update, 1 / 60, 60_000), 1.5);
});

test('it waits longer each time the sharper picture proves too slow', () => {
  const update = createResolutionScaler(1);
  play(update, 0.05, 90);
  assert.ok(play(update, 1 / 60, 500) < 1);
  assert.equal(play(update, 1 / 60, 200), 1);
  play(update, 0.05, 90);
  assert.ok(play(update, 1 / 60, 1000) < 1);
});
