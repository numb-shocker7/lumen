// Material models and their importance sampling. Materials are plain data so a
// scene can be posted to a worker without any structure cloning problems.

import { v, add, dot, neg, normalize, reflect, refract, fresnel, scale } from './vec.js';

// Orthonormal basis around `n` (Duff et al. 2017, branchless).
export function basis(n) {
  const sign = n.z >= 0 ? 1 : -1;
  const a = -1 / (sign + n.z);
  const b = n.x * n.y * a;
  return {
    t: v(1 + sign * n.x * n.x * a, sign * b, -sign * n.x),
    bt: v(b, sign + n.y * n.y * a, -n.y),
  };
}

// Cosine-weighted hemisphere sample: it matches the lambertian BRDF exactly, so
// the throughput of a diffuse bounce is just the albedo.
export function cosineHemisphere(n, rng) {
  const r1 = rng();
  const r2 = rng();
  const r = Math.sqrt(r1);
  const phi = 2 * Math.PI * r2;
  const { t, bt } = basis(n);
  return normalize(add(add(scale(t, r * Math.cos(phi)), scale(bt, r * Math.sin(phi))), scale(n, Math.sqrt(Math.max(0, 1 - r1)))));
}

export function scatter(material, ray, hit, rng) {
  const p = add(ray.origin, scale(ray.dir, hit.t));
  const n = hit.normal;
  const cosTheta = dot(neg(ray.dir), n);

  switch (material.type) {
    case 'lambert': {
      const dir = cosineHemisphere(n, rng);
      const a = material.albedo;
      return { dir, weight: v(a[0], a[1], a[2]), origin: add(p, scale(n, 1e-3)), specular: false };
    }
    case 'metal': {
      const roughness = material.roughness ?? 0;
      let dir = reflect(ray.dir, n);
      if (roughness > 0) {
        dir = normalize(add(dir, scale(cosineHemisphere(n, rng), roughness)));
        if (dot(dir, n) <= 0) return null;
      }
      const a = material.albedo;
      return { dir, weight: v(a[0], a[1], a[2]), origin: add(p, scale(n, 1e-3)), specular: true };
    }
    case 'dielectric': {
      const ior = material.ior ?? 1.5;
      const nn = cosTheta > 0 ? n : neg(n);
      const eta = cosTheta > 0 ? 1 / ior : ior;
      const cosI = Math.abs(dot(ray.dir, nn));
      const kr = fresnel(cosI, ior);
      const dir = rng() < kr ? reflect(ray.dir, nn) : (refract(ray.dir, nn, eta) ?? reflect(ray.dir, nn));
      return { dir: normalize(dir), weight: v(1, 1, 1), origin: add(p, scale(nn, 1e-3)), specular: true };
    }
    case 'emissive':
      return null;
    default:
      throw new Error('unknown material type: ' + material.type);
  }
}

export const lambert = (albedo) => ({ type: 'lambert', albedo });
export const metal = (albedo, roughness = 0) => ({ type: 'metal', albedo, roughness });
export const dielectric = (ior = 1.5) => ({ type: 'dielectric', ior });
export const emissive = (color, strength = 1) => ({ type: 'emissive', color, strength });
