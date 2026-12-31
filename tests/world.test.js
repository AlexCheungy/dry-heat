import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSignClear, roadsideSigns } from '../src/world/signs.js';
import { canyonDepth, terrainSlope } from '../src/world/terrain.js';
import './helpers.js';

test('the red rock is never too steep to climb', () => {
  for (let x = -690; x < 700; x += 10) {
    for (let z = -690; z < 700; z += 10) {
      const onOpenGround = canyonDepth(x, z) < 0.1 && Math.hypot(x, z) < 780;
      if (onOpenGround) assert.ok(terrainSlope(x, z) <= 0.9, `wall at ${x}, ${z}`);
    }
  }
});

test('nothing cuts through a roadside sign', () => {
  assert.equal(roadsideSigns.length, 5);
  for (const sign of roadsideSigns) assert.ok(isSignClear(sign));
});

test('the casino towers stand on the Strip as solid buildings', async () => {
  const { buildings } = await import('../src/world/colliders.js');
  for (const [x, z] of [
    [420, 1000],
    [430, 1400],
    [425, 1810],
  ]) {
    assert.ok(
      buildings.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ),
      `no casino at ${x}, ${z}`,
    );
  }
});
