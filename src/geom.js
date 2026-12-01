// Ray/primitive intersection tests. Each returns { t, normal } for the nearest
// positive hit inside [tMin, tMax], or null.
import { v, sub, add, dot, cross, scale, normalize } from './vec.js';

export function intersectSphere(ray, sphere, tMin = 1e-4, tMax = Infinity) {
  const oc = sub(ray.origin, sphere.center);
  const a = dot(ray.dir, ray.dir);
  const halfB = dot(oc, ray.dir);
  const c = dot(oc, oc) - sphere.radius * sphere.radius;
  const disc = halfB * halfB - a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  let t = (-halfB - sqrtD) / a;
  if (t < tMin || t > tMax) {
    t = (-halfB + sqrtD) / a;
    if (t < tMin || t > tMax) return null;
  }
  const p = add(ray.origin, scale(ray.dir, t));
  return { t, normal: normalize(sub(p, sphere.center)) };
}

// Moller-Trumbore, double sided.
export function intersectTriangle(ray, tri, tMin = 1e-4, tMax = Infinity) {
  const e1 = sub(tri.v1, tri.v0);
  const e2 = sub(tri.v2, tri.v0);
  const pvec = cross(ray.dir, e2);
  const det = dot(e1, pvec);
  if (Math.abs(det) < 1e-12) return null;
  const invDet = 1 / det;
  const tvec = sub(ray.origin, tri.v0);
  const u = dot(tvec, pvec) * invDet;
  if (u < 0 || u > 1) return null;
  const qvec = cross(tvec, e1);
  const vv = dot(ray.dir, qvec) * invDet;
  if (vv < 0 || u + vv > 1) return null;
  const t = dot(e2, qvec) * invDet;
  if (t < tMin || t > tMax) return null;
  let n = normalize(cross(e1, e2));
  if (dot(n, ray.dir) > 0) n = scale(n, -1);
  return { t, normal: n };
}

export function intersectAabb(ray, box, tMin, tMax) {
  let t0 = tMin;
  let t1 = tMax;
  const o = [ray.origin.x, ray.origin.y, ray.origin.z];
  const d = [ray.dir.x, ray.dir.y, ray.dir.z];
  const lo = [box.min.x, box.min.y, box.min.z];
  const hi = [box.max.x, box.max.y, box.max.z];
  for (let i = 0; i < 3; i++) {
    const inv = 1 / d[i];
    let near = (lo[i] - o[i]) * inv;
    let far = (hi[i] - o[i]) * inv;
    if (inv < 0) { const tmp = near; near = far; far = tmp; }
    if (near > t0) t0 = near;
    if (far < t1) t1 = far;
    if (t1 <= t0) return null;
  }
  return t0;
}

export function boundsOf(primitive) {
  if (primitive.type === 'sphere') {
    const r = primitive.radius;
    const c = primitive.center;
    return { min: v(c.x - r, c.y - r, c.z - r), max: v(c.x + r, c.y + r, c.z + r) };
  }
  const pts = [primitive.v0, primitive.v1, primitive.v2];
  return {
    min: v(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.min(...pts.map((p) => p.z))),
    max: v(Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.z))),
  };
}

export function unionBounds(a, b) {
  if (!a) return b;
  if (!b) return a;
  return {
    min: v(Math.min(a.min.x, b.min.x), Math.min(a.min.y, b.min.y), Math.min(a.min.z, b.min.z)),
    max: v(Math.max(a.max.x, b.max.x), Math.max(a.max.y, b.max.y), Math.max(a.max.z, b.max.z)),
  };
}

export function intersectPrimitive(ray, primitive, tMin, tMax) {
  return primitive.type === 'sphere'
    ? intersectSphere(ray, primitive, tMin, tMax)
    : intersectTriangle(ray, primitive, tMin, tMax);
}

export { v, add, sub, scale, dot, normalize };
