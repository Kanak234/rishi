// =============================================================================
// noise.js — tiny deterministic noise helpers used by the scene painter.
// WHY: the "photo" scenes are generated procedurally, and the same mission must
//      look the same every time, so we need seeded (repeatable) randomness.
// WHAT: hash → value noise (1D/2D) → fBm (layered noise for hills, rocks, texture).
// NEXT: painter.js calls these for every pixel it paints.
// =============================================================================

// hash(): turns any number into a pseudo-random value in [0,1).
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// hash2(): same idea for 2D integer grid points.
export function hash2(x, y) {
  return hash(x * 57.0 + y * 131.0);
}

// smooth(): smoothstep curve so noise has no hard corners between grid cells.
const smooth = (t) => t * t * (3 - 2 * t);

// noise1(): 1D value noise — used for hill outlines and skyline heights.
export function noise1(x) {
  const i = Math.floor(x), f = x - i;
  return hash(i) + (hash(i + 1) - hash(i)) * smooth(f);
}

// noise2(): 2D value noise — used for ground/rock texture and clouds.
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// fbm1()/fbm2(): several octaves of noise added together = natural-looking shapes.
export function fbm1(x, oct = 4) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * noise1(x * f); f *= 2.03; amp *= 0.5; }
  return v;
}
export function fbm2(x, y, oct = 4) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * noise2(x * f, y * f); f *= 2.03; amp *= 0.5; }
  return v;
}

// mulberry32(): seeded random generator for placing objects (huts, trees, rocks).
export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
