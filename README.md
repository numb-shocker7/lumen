# lumen

A progressive path tracer that runs in a browser tab. No libraries, no WebGL, no
build step: JavaScript, typed arrays and a worker pool.

![lumen](docs/screenshot.png)

## What is actually implemented

- **Path tracing.** Each pixel averages many camera rays. Every bounce is
  importance sampled: cosine-weighted for diffuse, a roughness lobe around the
  mirror direction for metal, and a Fresnel-weighted choice between reflection and
  refraction for glass.
- **A BVH, not a loop.** Primitives are sorted into a bounding volume hierarchy at
  build time; traversal is ordered and skips any node whose entry distance is
  already behind the closest hit. The tests check it against a brute-force scan on
  random rays.
- **Energy that holds up.** The `white furnace` test traces paths inside a
  perfectly white diffuse sphere under a uniform sky and asserts the answer is the
  sky's radiance, so a subtle sampling bug cannot hide behind a pretty picture.
- **Progressive and cancellable.** Work is split into 48x48 tiles, one sample per
  pass, distributed over `navigator.hardwareConcurrency` module workers. The film
  accumulates in float and is tone mapped with ACES after every completed pass.
- **Russian roulette** keeps long paths cheap without biasing the result.

## Run it

```bash
git clone <this repo>
cd lumen
python3 -m http.server 8080      # ES modules and workers need http(s)
# open http://localhost:8080
```

```bash
npm test      # 20 unit tests: geometry, BVH vs brute force, energy, tone mapping
```

## Architecture

```
src/vec.js       vector algebra, Fresnel, refraction
src/rng.js       xoshiro128** seeded PRNG
src/geom.js      ray/sphere, ray/triangle, ray/AABB
src/bvh.js       median-split BVH build and traversal
src/material.js  lambert, metal, dielectric, emissive + their samplers
src/tracer.js    iterative path tracing, sky model, camera rays
src/scene.js     three scenes as plain data, BVH attached at load
src/render.js    float film, ACES tone map, sRGB transfer
src/worker.js    tile renderer
src/main.js      worker pool, progressive loop, UI
```

Scenes are plain data, which is what lets them cross into workers without any
serialisation work.

## Licence

MIT
