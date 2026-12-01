import test from 'node:test';
import assert from 'node:assert/strict';
import { v, normalize } from '../src/vec.js';
import { makeRng } from '../src/rng.js';
import { makeScene } from '../src/scene.js';
import { trace, cameraRay, skyRadiance } from '../src/tracer.js';
import { cosineHemisphere } from '../src/material.js';
import { toneMap, createAccumulator, addSample, resolve } from '../src/render.js';

const uniformSky = { horizon: [1, 1, 1], zenith: [1, 1, 1] };

test('cosine hemisphere samples stay above the surface and average to the normal', () => {
  const rng = makeRng(7);
  const n = v(0, 1, 0);
  let sum = v(0, 0, 0);
  const N = 20000;
  for (let i = 0; i < N; i++) {
    const d = cosineHemisphere(n, rng);
    assert.ok(d.y >= -1e-12, 'sample went below the horizon');
    sum = v(sum.x + d.x, sum.y + d.y, sum.z + d.z);
  }
  assert.ok(Math.abs(sum.x / N) < 0.02);
  assert.ok(Math.abs(sum.z / N) < 0.02);
  assert.ok(Math.abs(sum.y / N - 2 / 3) < 0.02, 'cosine-weighted mean should be 2/3');
});

test('white furnace: a perfectly white diffuse object under a uniform sky returns the sky', () => {
  const scene = makeScene({
    primitives: [{ type: 'sphere', center: v(0, 0, -3), radius: 1, material: { type: 'lambert', albedo: [1, 1, 1] } }],
    sky: uniformSky,
    camera: { lookFrom: v(0, 0, 0), lookAt: v(0, 0, -1), fov: 40, aspect: 1 },
  });
  const rng = makeRng(3);
  let total = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const ray = { origin: v(0, 0, 0), dir: normalize(v(rng.range(-0.2, 0.2), rng.range(-0.2, 0.2), -1)) };
    const rgb = trace(scene, ray, rng, 200);
    total += (rgb.x + rgb.y + rgb.z) / 3;
  }
  const mean = total / N;
  assert.ok(Math.abs(mean - 1) < 0.03, `furnace test drifted: ${mean}`);
});

test('a black object reflects nothing but the sky behind it', () => {
  const scene = makeScene({
    primitives: [{ type: 'sphere', center: v(0, 0, -3), radius: 1, material: { type: 'lambert', albedo: [0, 0, 0] } }],
    sky: uniformSky,
    camera: { lookFrom: v(0, 0, 0), lookAt: v(0, 0, -1), fov: 40, aspect: 1 },
  });
  const rng = makeRng(11);
  let total = 0;
  for (let i = 0; i < 200; i++) {
    const rgb = trace(scene, { origin: v(0, 0, 0), dir: v(0, 0, -1) }, rng, 20);
    total += rgb.x;
  }
  assert.ok(total / 200 < 1e-6);
});

test('emissive surfaces return their radiance', () => {
  const scene = makeScene({
    primitives: [{ type: 'sphere', center: v(0, 0, -3), radius: 1, material: { type: 'emissive', color: [1, 0.5, 0.25], strength: 4 } }],
    sky: { horizon: [0, 0, 0], zenith: [0, 0, 0] },
    camera: { lookFrom: v(0, 0, 0), lookAt: v(0, 0, -1), fov: 40, aspect: 1 },
  });
  const rgb = trace(scene, { origin: v(0, 0, 0), dir: v(0, 0, -1) }, makeRng(1), 8);
  assert.ok(Math.abs(rgb.x - 4) < 1e-9);
  assert.ok(Math.abs(rgb.y - 2) < 1e-9);
  assert.ok(Math.abs(rgb.z - 1) < 1e-9);
});

test('sky gradient interpolates and the sun disc is bright', () => {
  const sky = { horizon: [1, 0, 0], zenith: [0, 0, 1], sun: [1, 1, 1], sunDir: v(0, 1, 0), sunSize: 0.1, sunStrength: 5 };
  const down = skyRadiance(sky, v(0, -1, 0));
  assert.deepEqual([down.x, down.y, down.z], [1, 0, 0]);
  const up = skyRadiance(sky, v(0, 1, 0));
  assert.ok(up.z >= 1 && up.x >= 5);
});

test('camera ray points from the eye toward the target', () => {
  const camera = { lookFrom: v(0, 0, 2), lookAt: v(0, 0, -2), up: v(0, 1, 0), fov: 50, aspect: 1 };
  const centre = cameraRay(camera, 0.5, 0.5);
  assert.ok(Math.abs(centre.dir.z + 1) < 1e-9);
  const left = cameraRay(camera, 0.1, 0.5);
  assert.ok(left.dir.x < 0, 'left of centre should point left');
});

test('tone mapping is monotonic, bounded and reaches white', () => {
  let prev = -1;
  for (let x = 0; x < 40; x += 0.5) {
    const y = toneMap(x);
    assert.ok(y >= 0 && y <= 1);
    assert.ok(y >= prev);
    prev = y;
  }
  assert.ok(toneMap(50) > 0.95);
  assert.equal(toneMap(0), 0);
});

test('accumulator averages passes and fills alpha', () => {
  const acc = createAccumulator(2, 1);
  addSample(acc, 0, 0, { x: 1, y: 1, z: 1 });
  addSample(acc, 0, 0, { x: 1, y: 1, z: 1 });
  acc.passes = 2;
  addSample(acc, 1, 0, { x: 0, y: 0, z: 0 });
  const out = new Uint8ClampedArray(8);
  resolve(acc, 1, out);
  assert.equal(out[3], 255);
  assert.equal(out[7], 255);
  assert.ok(out[0] > 150, 'white pixel should be bright');
  assert.equal(out[4], 0, 'black pixel stays black');
});
