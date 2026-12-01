import test from 'node:test';
import assert from 'node:assert/strict';
import { v, add, sub, dot, cross, length, normalize, reflect, refract, fresnel, lerp } from '../src/vec.js';

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('basic arithmetic', () => {
  assert.deepEqual(add(v(1, 2, 3), v(4, 5, 6)), v(5, 7, 9));
  assert.deepEqual(sub(v(1, 2, 3), v(4, 5, 6)), v(-3, -3, -3));
  assert.equal(dot(v(1, 2, 3), v(4, -5, 6)), 12);
  assert.deepEqual(cross(v(1, 0, 0), v(0, 1, 0)), v(0, 0, 1));
  assert.ok(close(length(v(3, 4, 0)), 5));
  assert.ok(close(length(normalize(v(9, 0, 0))), 1));
  assert.deepEqual(lerp(v(0, 0, 0), v(10, 10, 10), 0.5), v(5, 5, 5));
});

test('reflect mirrors around the normal', () => {
  const d = normalize(v(1, -1, 0));
  const n = v(0, 1, 0);
  const r = reflect(d, n);
  assert.ok(close(r.x, d.x));
  assert.ok(close(r.y, -d.y));
});

test('refract bends toward the normal and goes null past the critical angle', () => {
  const d = normalize(v(1, -1, 0));
  const n = v(0, 1, 0);
  const r = refract(d, n, 1 / 1.5);
  assert.ok(r !== null);
  assert.ok(r.y < d.y, 'refracted ray should bend toward the normal');
  assert.ok(close(Math.hypot(r.x, r.y, r.z), 1));
  assert.equal(refract(d, n, 2.0), null);     // total internal reflection
});

test('fresnel grows toward grazing angles', () => {
  assert.ok(fresnel(1, 1.5) < fresnel(0.1, 1.5));
  assert.ok(fresnel(0, 1.5) > 0.9);
});
