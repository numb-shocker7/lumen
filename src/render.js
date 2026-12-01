// Film accumulation and display transform.

export function createAccumulator(width, height) {
  return { width, height, samples: new Float32Array(width * height * 3), passes: 0 };
}

export function addSample(acc, x, y, rgb) {
  const i = (y * acc.width + x) * 3;
  acc.samples[i] += rgb.x;
  acc.samples[i + 1] += rgb.y;
  acc.samples[i + 2] += rgb.z;
}

// ACES filmic approximation (Narkowicz 2015), then sRGB transfer.
export function toneMap(x, exposure = 1) {
  const v = x * exposure;
  const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  const mapped = (v * (a * v + b)) / (v * (c * v + d) + e);
  return Math.max(0, Math.min(1, mapped));
}

export function toSrgb(x) {
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

export function resolve(acc, exposure, out) {
  const { width, height, samples, passes } = acc;
  const inv = passes > 0 ? 1 / passes : 0;
  for (let i = 0, p = 0; i < samples.length; i += 3, p += 4) {
    const r = toSrgb(toneMap(samples[i] * inv, exposure));
    const g = toSrgb(toneMap(samples[i + 1] * inv, exposure));
    const b = toSrgb(toneMap(samples[i + 2] * inv, exposure));
    out[p] = Math.round(r * 255);
    out[p + 1] = Math.round(g * 255);
    out[p + 2] = Math.round(b * 255);
    out[p + 3] = 255;
  }
  return out;
}
