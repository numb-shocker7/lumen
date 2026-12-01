// Small, allocation-friendly 3-vector helpers. Vectors are {x, y, z} objects:
// readable at the call site and fast enough for a CPU path tracer.

export const v = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b) => v(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, b) => v(a.x * b.x, a.y * b.y, a.z * b.z);
export const scale = (a, s) => v(a.x * s, a.y * s, a.z * s);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const length = (a) => Math.sqrt(dot(a, a));
export const normalize = (a) => {
  const l = length(a);
  return l === 0 ? v() : scale(a, 1 / l);
};
export const neg = (a) => v(-a.x, -a.y, -a.z);
export const reflect = (d, n) => sub(d, scale(n, 2 * dot(d, n)));
export const lerp = (a, b, t) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);

// Schlick's approximation of the Fresnel reflectance.
export function fresnel(cosTheta, ior) {
  const r0 = Math.pow((1 - ior) / (1 + ior), 2);
  const m = Math.max(0, Math.min(1, 1 - cosTheta));
  return r0 + (1 - r0) * Math.pow(m, 5);
}

// Refract `d` (unit) through a surface with normal `n` (unit, facing against d).
export function refract(d, n, eta) {
  const cosI = -dot(d, n);
  const sin2T = eta * eta * (1 - cosI * cosI);
  if (sin2T > 1) return null;
  const cosT = Math.sqrt(1 - sin2T);
  return add(scale(d, eta), scale(n, eta * cosI - cosT));
}
