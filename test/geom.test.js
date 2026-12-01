import test from 'node:test';
import assert from 'node:assert/strict';
import { v, normalize } from '../src/vec.js';
import { intersectSphere, intersectTriangle, intersectAabb } from '../src/geom.js';

test('ray hits a sphere at the expected distance', () => {
  const ray = { origin: v(0, 0, 0), dir: v(0, 0, -1) };
  const hit = intersectSphere(ray, { center: v(0, 0, -5), radius: 1 });
  assert.ok(hit);
  assert.ok(Math.abs(hit.t - 4) < 1e-12);
  assert.ok(Math.abs(hit.normal.z - 1) < 1e-12);
});

test('ray misses a sphere', () => {
  const ray = { origin: v(0, 0, 0), dir: v(0, 0, -1) };
  assert.equal(intersectSphere(ray, { center: v(3, 0, -5), radius: 1 }), null);
});

test('ray from inside a sphere exits at the far wall', () => {
  const ray = { origin: v(0, 0, -5), dir: v(0, 0, 1) };
  const hit = intersectSphere(ray, { center: v(0, 0, -5), radius: 1 });
  assert.ok(hit);
  assert.ok(Math.abs(hit.t - 1) < 1e-12);
});

test('triangle hit uses barycentrics', () => {
  const tri = { v0: v(-1, -1, -3), v1: v(1, -1, -3), v2: v(0, 1, -3) };
  const hit = intersectTriangle({ origin: v(0, 0, 0), dir: v(0, 0, -1) }, tri);
  assert.ok(hit);
  assert.ok(Math.abs(hit.t - 3) < 1e-12);
  assert.equal(intersectTriangle({ origin: v(5, 0, 0), dir: v(0, 0, -1) }, tri), null);
});

test('triangle normal always faces the ray', () => {
  const tri = { v0: v(-1, -1, -3), v1: v(1, -1, -3), v2: v(0, 1, -3) };
  const front = intersectTriangle({ origin: v(0, 0, 0), dir: v(0, 0, -1) }, tri);
  const back = intersectTriangle({ origin: v(0, 0, -6), dir: normalize(v(0, 0, 1)) }, tri);
  assert.ok(front.normal.z > 0);
  assert.ok(back.normal.z < 0);
});

test('aabb slab test', () => {
  const box = { min: v(-1, -1, -3), max: v(1, 1, -1) };
  const hit = intersectAabb({ origin: v(0, 0, 0), dir: v(0, 0, -1) }, box, 1e-4, Infinity);
  assert.ok(hit !== null && Math.abs(hit - 1) < 1e-12);
  assert.equal(intersectAabb({ origin: v(0, 3, 0), dir: v(0, 0, -1) }, box, 1e-4, Infinity), null);
});
