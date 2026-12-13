// =============================================================================
// painter.js — paints a "photo" of a scene AND its depth map, pixel by pixel.
//
// WHY: The core trick of this game is "one image + its depth = a 3D world".
//      For a real photo we get depth from an AI model (depthAI.js). For the
//      8 story scenes we can't ship copyrighted photos, so this file PAINTS an
//      original picture from simple layered shapes (huts, temples, hills...)
//      and records, for every pixel, how far away that pixel is (its depth).
//      The output is exactly what an AI depth model would give us for a photo:
//      a colour per pixel + a distance per pixel.
// WHAT: For every pixel we shoot a ray from the fixed game camera, find what
//      it hits (ground / a layer / the sky), compute its colour, add lamp glow
//      and fog, and store the 3D hit point.
// NEXT: pointcloud.js turns these arrays into a THREE.Points cloud.
// =============================================================================
import { fbm1, fbm2, noise2, hash, hash2 } from './noise.js';

// ---------- small colour helpers (colours are [r,g,b] in 0..1) ----------
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// =============================================================================
// LAYER SHAPES
// Each layer is a vertical "cardboard cut-out" standing at a fixed z distance.
// shape(L, x, y) returns a colour if the point (x,y) on that plane is solid,
// or null if the ray passes through (so it can hit something further away).
// =============================================================================
const SHAPES = {
  // Rolling hills / mountains — outline comes from 1D fractal noise.
  hills(L, x, y) {
    const h = L.base + L.amp * fbm1(x * L.freq + L.seed, 4);
    if (y > h || y < -1) return null;
    const t = clamp01(y / h);
    const tex = 0.85 + 0.3 * fbm2(x * 0.25, y * 0.25, 3);
    return mul(mix(L.c2, L.c1, t), tex);
  },

  // A row of trees: each grid cell may hold one tree (trunk + bumpy canopy).
  trees(L, x, y) {
    const cell = Math.floor(x / L.spacing);
    for (let c = cell - 1; c <= cell + 1; c++) {
      if (hash(c * 3.1 + L.seed) > L.density) continue;
      const cx = (c + 0.2 + 0.6 * hash(c * 7.7 + L.seed)) * L.spacing;
      const th = L.h * (0.7 + 0.6 * hash(c * 1.3 + L.seed));
      const dx = x - cx;
      // canopy: an ellipse whose edge is roughened by noise
      const cy = th * 0.7, rw = th * 0.38;
      const e = (dx * dx) / (rw * rw * 1.4) + ((y - cy) * (y - cy)) / (rw * rw);
      if (e < 1 + 0.5 * (fbm2(x * 1.7, y * 1.7, 3) - 0.5)) {
        const shade = 0.6 + 0.6 * clamp01((y - cy + rw) / (2 * rw)) * (0.7 + 0.5 * fbm2(x * 3, y * 3, 2));
        return mul(L.c, shade);
      }
      if (Math.abs(dx) < th * 0.035 + 0.05 && y < cy && y > -0.5) return mul(L.trunk, 0.8 + 0.3 * noise2(x * 8, y * 2));
    }
    return null;
  },

  // A single giant banyan (bargad) — wide canopy + hanging aerial roots.
  banyan(L, x, y) {
    const dx = x - L.x;
    const e = (dx * dx) / (L.w * L.w) + ((y - L.h) * (y - L.h)) / (L.w * L.w * 0.28);
    if (e < 1 + 0.45 * (fbm2(x * 0.9, y * 0.9, 4) - 0.5)) {
      return mul(L.c, 0.55 + 0.6 * clamp01((y - L.h + L.w * 0.5) / L.w) * (0.7 + 0.5 * fbm2(x * 2.5, y * 2.5, 2)));
    }
    if (Math.abs(dx) < L.w * 0.09 && y < L.h) return mul(L.trunk, 0.7 + 0.4 * noise2(x * 5, y * 0.8));
    // aerial roots: thin vertical strands under the canopy
    if (Math.abs(dx) < L.w * 0.85 && y < L.h - L.w * 0.25 && y > 0) {
      const strand = hash(Math.floor(x * 4.0) + 11.0);
      if (strand > 0.86 && y > L.h * (0.15 + 0.5 * hash(Math.floor(x * 4.0)))) return mul(L.trunk, 0.6);
    }
    return null;
  },

  // Mud huts with thatched roofs and Sohrai-style painted bands (Jharkhand art).
  huts(L, x, y) {
    for (const it of L.items) {
      const dx = x - it.x, hw = it.w / 2;
      // thatched roof: triangle wider than the wall
      if (y >= it.h * 0.85 && y < it.h * 1.65) {
        const s = (y - it.h * 0.85) / (it.h * 0.8);
        if (Math.abs(dx) < (hw + 0.5) * (1 - s)) return mul(L.roof, 0.75 + 0.4 * noise2(x * 6, y * 14));
      }
      if (Math.abs(dx) < hw && y < it.h * 0.9 && y > -0.5) {
        // door — dark inside with a warm glow from a lamp within
        if (Math.abs(dx) < it.w * 0.11 && y < it.h * 0.55) return [0.35, 0.16, 0.05];
        // Sohrai band: white zig-zag on red earth
        if (y > it.h * 0.25 && y < it.h * 0.42) {
          const z = Math.abs(((x * 2.2) % 1 + 1) % 1 - 0.5) * 2;
          if (Math.abs((y - it.h * 0.25) / (it.h * 0.17) - z) < 0.22) return [0.92, 0.88, 0.8];
          return [0.55, 0.16, 0.1];
        }
        return mul(L.wall, 0.8 + 0.3 * fbm2(x * 3, y * 3, 2));
      }
    }
    return null;
  },

  // Nagara-style temples: plinth, curved shikhara, amalaka, kalash, saffron flag.
  temple(L, x, y) {
    for (const it of L.items) {
      const dx = x - it.x, w = it.w, h = it.h, ax = Math.abs(dx);
      // flag on top
      if (dx > 0 && dx < w * 0.18 && y > h * 1.0 && y < h * 1.0 + w * 0.12 * (1 - dx / (w * 0.18))) return [1, 0.5, 0.1];
      if (ax < w * 0.012 + 0.02 && y > h * 0.95 && y < h * 1.1) return [0.3, 0.25, 0.2];
      // kalash (gold) and amalaka (ribbed disc)
      if (Math.hypot(dx, (y - h * 0.97) * 1.2) < w * 0.045) return [0.95, 0.75, 0.3];
      if (Math.hypot(dx * 0.6, (y - h * 0.91) * 1.6) < w * 0.06) return mul(it.c, 0.9 + 0.2 * Math.sin(dx * 40));
      // shikhara: curved tower narrowing to the top, with horizontal ribs
      if (y >= h * 0.3 && y < h * 0.9) {
        const s = (y - h * 0.3) / (h * 0.6);
        const half = w * 0.36 * (1 - Math.pow(s, 1.7)) + w * 0.05;
        if (ax < half) {
          const rib = 0.8 + 0.2 * Math.sin(y * (14 / h) * 6.28);
          const side = 0.75 + 0.35 * (1 - ax / half); // lighter in the centre = rounded look
          return mul(it.c, rib * side * (0.85 + 0.25 * noise2(x * 4, y * 4)));
        }
      }
      // mandapa / base with a glowing doorway
      const plinth = y < h * 0.06 ? w * 0.12 : 0;
      if (ax < w * 0.48 + plinth && y < h * 0.3 && y > -0.5) {
        if (ax < w * 0.08 && y < h * 0.2 && y > h * 0.04) return [1.0, 0.55, 0.18];
        const band = (y > h * 0.26 && y < h * 0.29) ? 1.2 : 1;
        return mul(it.c, band * (0.7 + 0.35 * fbm2(x * 2, y * 2, 2)));
      }
    }
    return null;
  },

  // South-Indian gopuram (Hampi): stacked tiers + barrel roof with horns.
  gopuram(L, x, y) {
    const dx = x - L.x, ax = Math.abs(dx), tiers = 7, th = L.h / (tiers + 1);
    if (y < 0 || y > L.h * 1.05) return null;
    const tier = Math.floor(y / th);
    if (tier < tiers) {
      const half = (L.w / 2) * (1 - tier * 0.1);
      if (ax < half) {
        const inTier = (y - tier * th) / th;
        const niche = Math.abs(Math.sin(dx * 3.2)) > 0.7 && inTier > 0.3 && inTier < 0.8 ? 0.6 : 1;
        if (tier === 0 && ax < L.w * 0.1 && inTier < 0.9) return [0.25, 0.12, 0.06];
        return mul(L.c, niche * (inTier > 0.85 ? 1.25 : 1) * (0.8 + 0.25 * fbm2(x * 3, y * 3, 2)));
      }
    } else {
      const half = (L.w / 2) * (1 - tiers * 0.1);
      if (ax < half && y < L.h * 0.97 + 0.4 * Math.cos((dx / half) * 1.57)) return mul(L.c, 1.1);
      if (ax > half * 0.8 && ax < half * 1.05 && y < L.h * 1.05) return mul(L.c, 0.9);
    }
    return null;
  },

  // Kashi ghats: stone steps at the bottom, a wall of old buildings behind.
  ghats(L, x, y) {
    if (y < 0) return null;
    if (y < L.stepH) {
      const step = Math.floor(y / 0.4);
      const c = step % 2 ? L.stone : mul(L.stone, 0.78);
      return mul(c, 0.85 + 0.25 * noise2(x * 2, step));
    }
    const cell = Math.floor(x / 4.5);
    const bw = 4.5, bx = x - cell * bw;
    const bh = L.stepH + 5 + 9 * hash(cell * 5.3 + 1);
    if (bx > 0.25 && bx < bw - 0.25 && y < bh) {
      // windows: some lit with warm lamp light
      const wx = Math.floor(bx / 0.9), wy = Math.floor((y - L.stepH) / 1.6);
      const fx = bx / 0.9 - wx, fy = (y - L.stepH) / 1.6 - wy;
      if (wy >= 0 && fx > 0.3 && fx < 0.7 && fy > 0.25 && fy < 0.75 && bx > 0.6 && bx < bw - 0.6) {
        return hash2(cell * 13 + wx, wy) > 0.55 ? [1.0, 0.72, 0.32] : [0.08, 0.06, 0.08];
      }
      const tint = hash(cell * 2.1) > 0.5 ? L.wallA : L.wallB;
      return mul(tint, 0.75 + 0.3 * fbm2(x, y, 2));
    }
    // small domes (chhatris) on some roofs
    const dcx = cell * bw + bw / 2;
    if (hash(cell * 9.9) > 0.5 && Math.hypot(x - dcx, (y - bh) * 1.3) < 1.1 && y >= bh) return mul(L.wallA, 1.1);
    return null;
  },

  // Round granite boulders (Hampi / Rajrappa) — noise-roughened circles.
  boulders(L, x, y) {
    let best = null, bestY = -1e9;
    for (const b of L.items) {
      const dx = x - b.x, dy = y - b.y;
      const r = b.r * (1 + 0.22 * (fbm2(x * 0.6 + b.x, y * 0.6, 3) - 0.5));
      if (dx * dx + dy * dy < r * r && b.y > bestY) {
        const light = 0.62 + 0.45 * clamp01((dy / b.r + 1) / 2) + 0.15 * clamp01(-dx / b.r);
        best = mul(L.c, light * (0.85 + 0.25 * noise2(x * 3, y * 3)));
        bestY = b.y;
      }
    }
    return best;
  },

  // Ruined pillared hall (mandapa): columns, some broken, with a lintel.
  columns(L, x, y) {
    if (y < 0) return null;
    const span = (L.x1 - L.x0) / (L.count - 1);
    const i = Math.round((x - L.x0) / span);
    if (i < 0 || i >= L.count) return null;
    const cx = L.x0 + i * span;
    const broken = hash(i * 4.4 + L.seed) < 0.35;
    const top = broken ? L.h * (0.35 + 0.4 * hash(i * 9.1 + L.seed)) : L.h;
    if (Math.abs(x - cx) < L.w / 2 && y < top) return mul(L.c, 0.75 + 0.3 * noise2(x * 5, y * 2) + (Math.abs(x - cx) < L.w * 0.15 ? 0.1 : 0));
    // lintel only between unbroken neighbours
    if (y > L.h && y < L.h + 0.7 && !broken && hash((i + 1) * 4.4 + L.seed) >= 0.35 && x > cx && x < cx + span) return mul(L.c, 0.85);
    return null;
  },

  // Ellora rock-cut cave wall with arched openings and carved pillars.
  cave(L, x, y) {
    const top = L.h + 3 * fbm1(x * 0.1 + 3, 3);
    if (y > top || y < -0.5) return null;
    for (const a of L.arches) {
      const dx = x - a.x;
      const inRect = Math.abs(dx) < a.w / 2 && y < a.h;
      const inTop = Math.hypot(dx, (y - a.h) * 1.4) < a.w / 2;
      if (inRect || inTop) {
        // carved pillars inside the opening
        const px = ((dx / (a.w / 4)) % 1 + 1) % 1;
        if (px < 0.18 && y < a.h) return mul(L.c, 0.7 + 0.2 * Math.sin(y * 6));
        return mix([0.03, 0.02, 0.03], [0.5, 0.25, 0.08], clamp01(1 - y / a.h) * 0.35);
      }
    }
    const relief = 0.75 + 0.35 * fbm2(x * 0.8, y * 0.8, 4) + 0.1 * Math.sin(y * 3);
    return mul(L.c, relief);
  },

  // Tamas-lok: black-violet spikes with glowing cracks.
  spikes(L, x, y) {
    const cell = Math.floor(x / L.spacing);
    let h = 0;
    for (let c = cell - 1; c <= cell + 1; c++) {
      const cx = (c + 0.5) * L.spacing, sh = L.h * (0.4 + hash(c * 3.7 + L.seed));
      const v = sh * (1 - Math.abs(x - cx) / (L.spacing * 0.9));
      if (v > h) h = v;
    }
    h += 1.5 * fbm1(x * 0.4 + L.seed, 3);
    if (y > h || y < -0.5) return null;
    const crack = Math.abs(fbm2(x * 0.7, y * 0.7, 4) - 0.5) < 0.012;
    if (crack) return L.glow;
    return mul(L.c, 0.6 + 0.6 * clamp01(y / (h + 0.01)) * (0.7 + 0.4 * noise2(x * 2, y * 2)));
  },
};

// =============================================================================
// SKY — gradient, stars, moon with halo, thin clouds.
// =============================================================================
function skyColor(S, dx, dy, dz) {
  const e = clamp01((dy + 0.08) / 0.55);
  let c = mix(S.bottom, S.top, Math.pow(e, 0.8));
  // stars: quantise the direction into tiny cells; a few cells are bright
  if (S.stars) {
    const sx = Math.floor(dx * 420), sy = Math.floor(dy * 420), sz = Math.floor(dz * 420);
    const h = hash(sx * 0.13 + sy * 7.31 + sz * 3.17);
    if (h > 0.9965 && dy > 0.05) c = mix(c, [1, 0.97, 0.9], 0.6 + 0.4 * hash(h * 99));
  }
  // moon disc + glow halo
  if (S.moon) {
    const m = S.moon;
    const dot = dx * m.dir[0] + dy * m.dir[1] + dz * m.dir[2];
    const ang = Math.acos(Math.min(1, dot));
    if (ang < m.size) {
      const crater = 0.85 + 0.15 * noise2(dx * 300, dy * 300);
      return mul(m.color, crater);
    }
    c = mix(c, m.color, Math.exp(-ang * ang / (m.size * m.size * 30)) * 0.55);
  }
  // clouds: soft noise bands in the upper sky
  if (S.clouds && dy > 0.02) {
    const u = dx / (dy + 0.15), v = dz / (dy + 0.15);
    const n = fbm2(u * 1.3 + 7, v * 1.3, 4);
    const k = clamp01((n - 0.55) * 3) * S.clouds;
    c = mix(c, S.cloudColor, k);
  }
  return c;
}

// =============================================================================
// GROUND — textured earth/stone, a walking path, optional river with moon shimmer.
// =============================================================================
function groundColor(G, x, z, moonX) {
  if (G.river && z < G.river.z0 && z > G.river.z1) {
    const ripple = noise2(x * 0.8, z * 3.5);
    let c = mul(G.river.color, 0.8 + 0.3 * ripple);
    // moon reflection: bright streak in line with the moon
    const streak = Math.exp(-Math.pow((x - moonX) / 3.5, 2)) * (ripple > 0.55 ? 1 : 0.25);
    return mix(c, [0.95, 0.9, 0.75], streak * 0.7);
  }
  const t = fbm2(x * 0.35, z * 0.35, 4);
  let c = mix(G.c2, G.c1, t);
  if (G.path && Math.abs(x + 1.5 * Math.sin(z * 0.15)) < G.path.w) c = mix(c, G.path.c, 0.7);
  // small pebbles / grass flecks for a photographic texture
  const fleck = hash2(Math.floor(x * 9), Math.floor(z * 9));
  if (fleck > 0.93) c = mul(c, 1.35);
  else if (fleck < 0.05) c = mul(c, 0.6);
  return c;
}

// =============================================================================
// paintScene(): the main function.
//   preset — scene description from presets.js
//   cam    — {pos:[x,y,z], right, up, fwd, tanHalf, aspect} (the fixed game camera)
//   W,H    — how many points across / down (quality setting)
//   photo  — optional {colors, depth} from a real photo (depthAI.js)
// Returns Float32Array positions, Uint8Array colors (RGB 0..255).
// =============================================================================
export function paintScene(preset, cam, W, H, photo = null) {
  const N = W * H;
  const pos = new Float32Array(N * 3);
  const col = new Uint8Array(N * 3);
  const [cx, cy, cz] = cam.pos;
  const S = preset.sky, G = preset.ground, F = preset.fog;
  const layers = (preset.layers || []).slice().sort((a, b) => b.z - a.z); // nearest first
  const lamps = preset.lamps || [];
  const moonX = S.moon ? cx + (S.moon.dir[0] / Math.max(0.05, -S.moon.dir[2])) * 40 : 0;
  const SKY_Z = -150;

  let k = 0;
  for (let j = 0; j < H; j++) {
    // ndc y goes +1 (top) to -1 (bottom); a little random jitter hides the grid pattern
    for (let i = 0; i < W; i++, k++) {
      const nx = ((i + 0.5 + (hash2(i, j) - 0.5) * 0.6) / W) * 2 - 1;
      const ny = 1 - ((j + 0.5 + (hash2(j, i) - 0.5) * 0.6) / H) * 2;
      // ray direction through this pixel
      let dx = cam.fwd[0] + cam.right[0] * nx * cam.tanHalf * cam.aspect + cam.up[0] * ny * cam.tanHalf;
      let dy = cam.fwd[1] + cam.right[1] * nx * cam.tanHalf * cam.aspect + cam.up[1] * ny * cam.tanHalf;
      let dz = cam.fwd[2] + cam.right[2] * nx * cam.tanHalf * cam.aspect + cam.up[2] * ny * cam.tanHalf;
      const len = Math.hypot(dx, dy, dz); dx /= len; dy /= len; dz /= len;

      // 1) ground hit distance (plane y = 0)
      let tGround = Infinity;
      if (dy < -1e-4) {
        const t = -cy / dy;
        if (cz + dz * t > (G.farZ ?? -95)) tGround = t;
      }
      let t = Infinity, c = null, isSky = false, isPhoto = false;

      if (photo && photo.depth) {
        // ---- PHOTO MODE: keep the game arena ground, use the photo beyond it ----
        const pd = photo.depth[k];            // 0 = far, 1 = near (AI output)
        const tPhoto = photo.tNear + (photo.tFar - photo.tNear) * Math.pow(1 - pd, 1.4);
        const gz = cz + dz * tGround;
        if (tGround < Infinity && gz > -7) {
          // the fighting arena always lies on the flat ground plane (y = 0) so feet touch it;
          // story art keeps its own painted ground colour, a user photo gets a procedural floor
          t = tGround;
          c = photo.imageGround ? [photo.colors[k * 3] / 255, photo.colors[k * 3 + 1] / 255, photo.colors[k * 3 + 2] / 255] : groundColor(G, cx + dx * t, gz, moonX);
          isPhoto = !!photo.imageGround;
        }
        else {
          // photo points must sit BEHIND the arena (z < -7) so they never cover the fighters
          const tBehind = dz < 0 ? (-7 - cz) / dz : tPhoto;
          t = pd < 0.03 ? 160 : Math.max(tPhoto, tBehind); // near-zero depth = sky → push it far away
          c = [photo.colors[k * 3] / 255, photo.colors[k * 3 + 1] / 255, photo.colors[k * 3 + 2] / 255];
          isPhoto = true;
        }
      } else {
        // 2) layers, nearest first — the first solid one in front of the ground wins
        for (const L of layers) {
          if (dz >= 0) break;
          const tl = (L.z - cz) / dz;
          if (tl <= 0 || tl > tGround) continue;
          const hc = SHAPES[L.kind](L, cx + dx * tl, cy + dy * tl);
          if (hc) { t = tl; c = mul(hc, L.light ?? 1); break; }
        }
        // 3) otherwise the ground, 4) otherwise the sky (placed on a far backdrop plane)
        if (!c && tGround < Infinity) { t = tGround; c = groundColor(G, cx + dx * t, cz + dz * t, moonX); }
        if (!c) { t = dz < 0 ? (SKY_Z - cz) / dz : 150; c = skyColor(S, dx, dy, dz); isSky = true; }
      }

      const px = cx + dx * t, py = cy + dy * t, pz = cz + dz * t;

      // 5) warm lamp glow (deepaks, doorways) lights up nearby surfaces
      if (!isSky && !isPhoto) { // photo/art pixels already contain their own lighting
        for (const lp of lamps) {
          const d2 = (px - lp.x) ** 2 + (py - lp.y) ** 2 + (pz - lp.z) ** 2;
          const g = Math.exp(-d2 / (lp.r * lp.r)) * lp.i * 0.6; // 0.6 = global exposure so glows never wash out
          if (g > 0.003) c = [c[0] + lp.c[0] * g, c[1] + lp.c[1] * g, c[2] + lp.c[2] * g];
        }
        // 6) atmospheric fog — far things fade into the night air
        const f = 1 - Math.exp(-t * F.density);
        c = mix(c, F.color, f * F.max);
      }
      // 7) photographic vignette + grain
      const vig = isPhoto ? 1 : 1 - 0.35 * (nx * nx * 0.6 + ny * ny * 0.4);
      const grain = 1 + (hash2(i * 1.7, j * 3.1) - 0.5) * 0.08;
      pos[k * 3] = px; pos[k * 3 + 1] = py; pos[k * 3 + 2] = pz;
      col[k * 3] = Math.min(255, c[0] * vig * grain * 255);
      col[k * 3 + 1] = Math.min(255, c[1] * vig * grain * 255);
      col[k * 3 + 2] = Math.min(255, c[2] * vig * grain * 255);
    }
  }
  return { positions: pos, colors: col, count: N };
}
