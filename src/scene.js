// Scenes are plain data (arrays and numbers) so they can be posted to workers.
// makeScene() attaches a BVH-backed intersect function to a spec.

import { v } from './vec.js';
import { lambert, metal, dielectric, emissive } from './material.js';
import { buildBvh, intersectBvh } from './bvh.js';

const tri = (a, b, c, material) => ({ type: 'triangle', v0: a, v1: b, v2: c, material });
const sphere = (center, radius, material) => ({ type: 'sphere', center, radius, material });

function quad(a, b, c, d, material) {
  return [tri(a, b, c, material), tri(a, c, d, material)];
}

function box(min, max, material) {
  const p = (x, y, z) => v(x, y, z);
  const { x: x0, y: y0, z: z0 } = min;
  const { x: x1, y: y1, z: z1 } = max;
  return [
    ...quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), material), // front
    ...quad(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), material), // back
    ...quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), material), // left
    ...quad(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), material), // right
    ...quad(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), material), // top
    ...quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), material), // bottom
  ];
}

function cornell() {
  const white = lambert([0.73, 0.73, 0.71]);
  const red = lambert([0.65, 0.06, 0.05]);
  const green = lambert([0.14, 0.45, 0.09]);
  const light = emissive([1, 0.93, 0.82], 14);

  const primitives = [
    ...quad(v(-1, 0, -2), v(1, 0, -2), v(1, 0, 2), v(-1, 0, 2), white),       // floor
    ...quad(v(-1, 2, 2), v(1, 2, 2), v(1, 2, -2), v(-1, 2, -2), white),       // ceiling
    ...quad(v(-1, 0, -2), v(-1, 0, 2), v(-1, 2, 2), v(-1, 2, -2), red),       // left
    ...quad(v(1, 0, 2), v(1, 0, -2), v(1, 2, -2), v(1, 2, 2), green),         // right
    ...quad(v(-1, 0, -2), v(1, 0, -2), v(1, 2, -2), v(-1, 2, -2), white),     // back
    ...quad(v(-0.32, 1.985, -0.9), v(0.32, 1.985, -0.9), v(0.32, 1.985, -0.1), v(-0.32, 1.985, -0.1), light),
    sphere(v(-0.38, 0.42, -0.35), 0.42, metal([0.95, 0.93, 0.88], 0.02)),
    sphere(v(0.4, 0.3, 0.45), 0.3, dielectric(1.52)),
    ...box(v(0.05, 0, -1.35), v(0.75, 0.7, -0.75), lambert([0.55, 0.5, 0.35])),
  ];

  return {
    primitives,
    sky: { horizon: [0, 0, 0], zenith: [0, 0, 0] },
    camera: { lookFrom: v(0, 1.05, 3.1), lookAt: v(0, 1, -0.4), fov: 38, aspect: 1 },
    exposure: 0.85,
  };
}

function spheres() {
  const primitives = [
    ...quad(v(-30, 0, -30), v(30, 0, -30), v(30, 0, 30), v(-30, 0, 30), lambert([0.42, 0.42, 0.44])),
  ];
  const palette = [
    [0.9, 0.25, 0.22], [0.95, 0.7, 0.2], [0.25, 0.6, 0.9],
    [0.3, 0.75, 0.45], [0.8, 0.4, 0.85], [0.95, 0.95, 0.95],
  ];
  let i = 0;
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = 0; gz < 2; gz++) {
      const r = 0.28 + 0.06 * ((gx + gz + 4) % 3);
      const material = i % 4 === 0
        ? metal(palette[i % palette.length], 0.02)
        : i % 5 === 0 ? dielectric(1.5) : lambert(palette[i % palette.length]);
      primitives.push(sphere(v(gx * 1.05, r, -1.4 - gz * 1.15), r, material));
      i++;
    }
  }
  primitives.push(sphere(v(0, 2.4, -1.6), 0.55, emissive([1, 0.82, 0.55], 3.5)));

  return {
    primitives,
    sky: {
      horizon: [0.72, 0.78, 0.9], zenith: [0.15, 0.3, 0.62],
      sun: [1, 0.95, 0.85], sunDir: v(-0.45, 0.55, 0.7), sunSize: 0.06, sunStrength: 12,
    },
    camera: { lookFrom: v(0.2, 1.35, 4.6), lookAt: v(0, 0.65, -1.2), fov: 42, aspect: 4 / 3 },
    exposure: 0.9,
  };
}

function sunset() {
  const water = metal([0.35, 0.4, 0.5], 0.06);
  const primitives = [
    ...quad(v(-40, 0, -40), v(40, 0, -40), v(40, 0, 40), v(-40, 0, 40), water),
    sphere(v(1.6, 0.75, -3.2), 0.75, dielectric(1.6)),
    sphere(v(-2.4, 0.6, -2.2), 0.6, metal([0.98, 0.85, 0.45], 0.08)),
    sphere(v(-0.6, 0.35, -1.1), 0.35, lambert([0.7, 0.35, 0.22])),
    sphere(v(0, 1.15, -14), 1.05, emissive([1, 0.55, 0.25], 26)),
  ];
  return {
    primitives,
    sky: {
      horizon: [0.98, 0.55, 0.35], zenith: [0.09, 0.12, 0.3],
      sun: [1, 0.6, 0.3], sunDir: v(0, 0.12, -1), sunSize: 0.03, sunStrength: 4,
    },
    camera: { lookFrom: v(0, 1.15, 4.2), lookAt: v(0, 0.9, -4), fov: 48, aspect: 16 / 9 },
    exposure: 1.05,
  };
}

export const SCENES = { cornell, spheres, sunset };

export function makeScene(spec) {
  const bvh = buildBvh(spec.primitives);
  return {
    sky: spec.sky,
    camera: spec.camera,
    exposure: spec.exposure ?? 1,
    primitives: spec.primitives,
    intersect: (ray) => intersectBvh(bvh, ray),
  };
}
