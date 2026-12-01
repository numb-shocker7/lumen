import test from 'node:test';
import assert from 'node:assert/strict';
import { v, normalize } from '../src/vec.js';
import { buildBvh, intersectBvh, intersectBruteForce } from '../src/bvh.js';
import { makeRng } from '../src/rng.js';

function randomSpheres(n, seed = 1) {
  const rng = makeRng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      type: 'sphere',
      center: v(rng.range(-4, 4), rng.range(-2, 2), rng.range(-8, -2)),
      radius: rng.range(0.1, 0.9),
      material: { type: 'lambert', albedo: [0.8, 0.8, 0.8] },
    });
  }
  return out;
}

test('bvh agrees with brute force on 500 random rays', () => {
  const primitives = randomSpheres(120);
  const bvh = buildBvh(primitives);
  assert.ok(bvh.nodes.length > 1, 'expected a real tree');
  const rng = makeRng(99);
  let hits = 0;
  for (let i = 0; i < 500; i++) {
    const ray = {
      origin: v(rng.range(-2, 2), rng.range(-1, 1), 0),
      dir: normalize(v(rng.range(-0.6, 0.6), rng.range(-0.6, 0.6), -1)),
    };
    const a = intersectBvh(bvh, ray);
    const b = intersectBruteForce(primitives, ray);
    if (!a && !b) continue;
    assert.ok(a && b, `disagreement on ray ${i}`);
    assert.ok(Math.abs(a.t - b.t) < 1e-9, `distance mismatch on ray ${i}`);
    hits++;
  }
  assert.ok(hits > 100, 'expected the rays to actually hit something');
});

test('an empty scene never hits', () => {
  const bvh = buildBvh([]);
  assert.equal(intersectBvh(bvh, { origin: v(0, 0, 0), dir: v(0, 0, -1) }), null);
});
