// Unidirectional path tracer: iterative rather than recursive, with Russian
// roulette after a few bounces so long paths stay cheap.

import { add, mul, scale, dot, v } from './vec.js';
import { scatter } from './material.js';

export function skyRadiance(sky, dir) {
  if (!sky) return v(0, 0, 0);
  const t = Math.max(0, Math.min(1, dir.y * 0.5 + 0.5));
  let color = [
    sky.horizon[0] + (sky.zenith[0] - sky.horizon[0]) * t,
    sky.horizon[1] + (sky.zenith[1] - sky.horizon[1]) * t,
    sky.horizon[2] + (sky.zenith[2] - sky.horizon[2]) * t,
  ];
  if (sky.sun && sky.sunDir) {
    const sun = sky.sunDir;
    const len = Math.hypot(sun.x, sun.y, sun.z) || 1;
    const cosAngle = (dir.x * sun.x + dir.y * sun.y + dir.z * sun.z) / len;
    if (cosAngle > Math.cos(sky.sunSize ?? 0.02)) {
      const k = sky.sunStrength ?? 8;
      color = [color[0] + sky.sun[0] * k, color[1] + sky.sun[1] * k, color[2] + sky.sun[2] * k];
    }
  }
  return v(color[0], color[1], color[2]);
}

export function trace(scene, ray, rng, maxDepth = 12) {
  let radiance = v(0, 0, 0);
  let throughput = v(1, 1, 1);
  let current = ray;

  for (let depth = 0; depth < maxDepth; depth++) {
    const hit = scene.intersect(current);
    if (!hit) {
      radiance = add(radiance, mul(throughput, skyRadiance(scene.sky, current.dir)));
      break;
    }

    const material = hit.primitive.material;
    if (material.type === 'emissive') {
      radiance = add(radiance, v(
        throughput.x * material.color[0] * material.strength,
        throughput.y * material.color[1] * material.strength,
        throughput.z * material.color[2] * material.strength,
      ));
      break;
    }

    const bounced = scatter(material, current, hit, rng);
    if (!bounced) break;

    throughput = mul(throughput, bounced.weight);
    const len = Math.hypot(bounced.dir.x, bounced.dir.y, bounced.dir.z);
    if (!(len > 0)) break;
    current = {
      origin: bounced.origin,
      dir: v(bounced.dir.x / len, bounced.dir.y / len, bounced.dir.z / len),
    };

    // Russian roulette: unbiased, and it cuts the cost of long paths. A black
    // surface leaves no throughput, so it terminates instead of dividing by 0.
    if (depth > 2) {
      const q = Math.min(0.95, Math.max(throughput.x, throughput.y, throughput.z));
      if (!(q > 0) || rng() >= q) break;
      throughput = scale(throughput, 1 / q);
    }
  }

  return radiance;
}

// Camera ray for a normalised film position (u, v in [0,1)), v pointing down.
export function cameraRay(camera, u, w) {
  const from = camera.lookFrom;
  const target = camera.lookAt;
  const fl = Math.hypot(target.x - from.x, target.y - from.y, target.z - from.z) || 1;
  const forward = v((target.x - from.x) / fl, (target.y - from.y) / fl, (target.z - from.z) / fl);
  const worldUp = camera.up ?? v(0, 1, 0);

  let right = v(
    forward.y * worldUp.z - forward.z * worldUp.y,
    forward.z * worldUp.x - forward.x * worldUp.z,
    forward.x * worldUp.y - forward.y * worldUp.x,
  );
  const rl = Math.hypot(right.x, right.y, right.z) || 1;
  right = v(right.x / rl, right.y / rl, right.z / rl);

  const up = v(
    right.y * forward.z - right.z * forward.y,
    right.z * forward.x - right.x * forward.z,
    right.x * forward.y - right.y * forward.x,
  );

  const halfH = Math.tan(((camera.fov ?? 45) * Math.PI) / 360);
  const halfW = halfH * (camera.aspect ?? 1);
  const x = (2 * u - 1) * halfW;
  const y = (1 - 2 * w) * halfH;
  const dir = v(
    forward.x + right.x * x + up.x * y,
    forward.y + right.y * x + up.y * y,
    forward.z + right.z * x + up.z * y,
  );
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  return { origin: from, dir: v(dir.x / dl, dir.y / dl, dir.z / dl) };
}
