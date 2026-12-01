// xoshiro128** seeded from a single integer: fast, deterministic, and good
// enough for Monte Carlo sampling.
export function makeRng(seed) {
  let s0 = seed >>> 0 || 1;
  let s1 = (seed * 1812433253 + 1) >>> 0;
  let s2 = (seed * 69069 + 12345) >>> 0;
  let s3 = (seed ^ 0x9e3779b9) >>> 0;

  const rotl = (x, k) => ((x << k) | (x >>> (32 - k))) >>> 0;

  function next() {
    const result = (Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9)) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3;
    s2 ^= t;
    s3 = rotl(s3, 11);
    return result / 4294967296;
  }

  next.range = (min, max) => min + next() * (max - min);
  return next;
}
