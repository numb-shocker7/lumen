// One worker per core; each message renders a single tile at a single sample
// index, so the main thread can keep the film progressive and cancellable.

import { makeScene, SCENES } from './scene.js';
import { trace, cameraRay } from './tracer.js';
import { makeRng } from './rng.js';

self.onmessage = (event) => {
  const { sceneName, width, height, tile, sample, seed, maxDepth } = event.data;
  const spec = SCENES[sceneName]();
  const scene = makeScene(spec);
  scene.camera.aspect = width / height;

  const { x0, y0, x1, y1 } = tile;
  const w = x1 - x0;
  const h = y1 - y0;
  const out = new Float32Array(w * h * 3);
  const rng = makeRng(seed + sample * 7919 + x0 * 131 + y0 * 17);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const u = (x + rng()) / width;
      const v = (y + rng()) / height;
      const ray = cameraRay(scene.camera, u, v);
      const rgb = trace(scene, ray, rng, maxDepth);
      const i = ((y - y0) * w + (x - x0)) * 3;
      out[i] = rgb.x;
      out[i + 1] = rgb.y;
      out[i + 2] = rgb.z;
    }
  }

  self.postMessage({ tile, sample, buffer: out }, [out.buffer]);
};
