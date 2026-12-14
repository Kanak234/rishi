// =============================================================================
// presets.js — the 24 story locations (8 hand-built + 16 v2 painted), described as data (no code logic).
// WHY: Keeping scenes as plain data means adding a new location = adding one
//      object here; painter.js already knows how to draw every "kind".
// WHAT: sky, ground, fog, lamps (warm glows) and layered cut-outs per scene.
//      Units are metres. The arena where you fight is z = -5..+5, so every
//      backdrop layer stands at z <= -8 (behind the fighters).
// NEXT: game.js picks a preset per mission → painter.paintScene(preset,...).
// =============================================================================
import { hex } from './painter.js';
import { rng } from './noise.js';

// moon direction helper: azimuth (left/right) and elevation in degrees
function moonDir(az, el) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
}

// a scatter of boulders, deterministic per seed
function boulderField(seed, n, x0, x1, rMin, rMax, yBase = 0) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const rad = rMin + (rMax - rMin) * r();
    out.push({ x: x0 + (x1 - x0) * r(), y: yBase + rad * (0.3 + 0.5 * r()), r: rad });
  }
  return out;
}

const deepak = (x, y, z, i = 1.2, r = 3.2) => ({ x, y, z, c: [1.0, 0.55, 0.18], i, r });

export const PRESETS = {
  // ---------------- 1. Damodar Gaon — village by the river on Navami night ----------------
  damodar: {
    name: 'Damodar Gaon', art: 'damodar',
    sky: { top: hex(0x0b0a24), bottom: hex(0x3a2550), stars: true, clouds: 0.35, cloudColor: hex(0x4b3a66),
      moon: { dir: moonDir(-25, 24), size: 0.045, color: hex(0xfff1c8) } },
    ground: { c1: hex(0x5a4030), c2: hex(0x2e2218), path: { w: 1.6, c: hex(0x806048) }, river: { z0: -19, z1: -34, color: hex(0x1d2a48) } },
    fog: { color: hex(0x2b2140), density: 0.018, max: 0.75 },
    lamps: [deepak(-12, 0.9, -9.2, 0.55, 2.4), deepak(-5, 0.9, -9.2, 0.55, 2.4), deepak(7.5, 0.9, -9.2, 0.55, 2.4), deepak(14, 0.9, -9.2, 0.55, 2.4), deepak(2, 0.4, -6.5, 0.9, 2.2)],
    layers: [
      { kind: 'huts', z: -10, wall: hex(0x8a4a2a), roof: hex(0x6b5a2a), items: [{ x: -12, w: 4.4, h: 3.2 }, { x: -5, w: 3.6, h: 2.8 }, { x: 7.5, w: 4.0, h: 3.0 }, { x: 14, w: 4.6, h: 3.4 }] },
      { kind: 'banyan', z: -15, x: 1.5, w: 9, h: 8.5, c: hex(0x1f3a24), trunk: hex(0x3a2a1e) },
      { kind: 'trees', z: -17, spacing: 3.2, density: 0.55, seed: 3, h: 7, c: hex(0x1b3020), trunk: hex(0x2a1f18) },
      { kind: 'trees', z: -38, spacing: 2.8, density: 0.8, seed: 9, h: 8, c: hex(0x14241e), trunk: hex(0x1a1614), light: 0.8 },
      { kind: 'hills', z: -75, base: 6, amp: 14, freq: 0.035, seed: 2, c1: hex(0x241c3a), c2: hex(0x16122a) },
    ],
    ambient: 'fireflies',
  },

  // ---------------- 2. Rajrappa — rocky confluence of Damodar & Bhairavi ----------------
  rajrappa: {
    name: 'Rajrappa — Sangam', art: 'rajrappa',
    sky: { top: hex(0x1a0b18), bottom: hex(0x8a3a2a), stars: true, clouds: 0.55, cloudColor: hex(0x5a2a30),
      moon: { dir: moonDir(30, 14), size: 0.05, color: hex(0xffc890) } },
    ground: { c1: hex(0x6a5a50), c2: hex(0x3a3030), river: { z0: -14, z1: -30, color: hex(0x2a2638) } },
    fog: { color: hex(0x3a1e26), density: 0.016, max: 0.7 },
    lamps: [deepak(-6, 2.2, -11), deepak(9, 1.5, -10)],
    layers: [
      { kind: 'boulders', z: -10, c: hex(0x6b5e58), items: boulderField(11, 9, -20, 20, 1.2, 3.2) },
      { kind: 'boulders', z: -32, c: hex(0x4d4040), items: boulderField(21, 12, -40, 40, 2.5, 6), light: 0.9 },
      { kind: 'trees', z: -44, spacing: 3.5, density: 0.7, seed: 5, h: 9, c: hex(0x1b2420), trunk: hex(0x1a1614), light: 0.8 },
      { kind: 'hills', z: -80, base: 10, amp: 18, freq: 0.03, seed: 7, c1: hex(0x3a1a26), c2: hex(0x200e18) },
    ],
    ambient: 'embers',
  },

  // ---------------- 3. Chhinnamastika temple courtyard (boss: Andhvir) ----------------
  rajrappa_temple: {
    name: 'Chhinnamastika ka Aangan', art: 'temple',
    sky: { top: hex(0x140818), bottom: hex(0x6a2028), stars: true, clouds: 0.5, cloudColor: hex(0x4a1a28),
      moon: { dir: moonDir(-35, 30), size: 0.06, color: hex(0xff9a70) } },
    ground: { c1: hex(0x7a6a5a), c2: hex(0x4a3c34), path: { w: 2.2, c: hex(0x9a8470) } },
    fog: { color: hex(0x301420), density: 0.015, max: 0.7 },
    lamps: [deepak(-3, 1, -12), deepak(3, 1, -12), deepak(0, 2.5, -13.5, 2, 3.5), deepak(-12, 1, -9), deepak(12, 1, -9)],
    layers: [
      { kind: 'columns', z: -9, x0: -16, x1: 16, count: 9, h: 4.5, w: 0.8, seed: 3, c: hex(0x8a7a68) },
      { kind: 'temple', z: -14, items: [{ x: 0, w: 9, h: 17, c: hex(0xc09880) }, { x: -12, w: 5, h: 9, c: hex(0xa88470) }, { x: 12, w: 5, h: 9, c: hex(0xa88470) }] },
      { kind: 'boulders', z: -30, c: hex(0x4a3a3a), items: boulderField(31, 10, -40, 40, 3, 7), light: 0.85 },
      { kind: 'hills', z: -80, base: 10, amp: 16, freq: 0.03, seed: 13, c1: hex(0x2e1220), c2: hex(0x1a0a14) },
    ],
    ambient: 'embers',
  },

  // ---------------- 4. Kashi — Deepon ki Seedhiyan (ghats full of lamps) ----------------
  kashi: {
    name: 'Kashi — Ghats', art: 'kashi',
    sky: { top: hex(0x070b22), bottom: hex(0x2a2a5a), stars: true, clouds: 0.25, cloudColor: hex(0x3a3a66),
      moon: { dir: moonDir(20, 35), size: 0.04, color: hex(0xfff6dc) } },
    ground: { c1: hex(0x8a7660), c2: hex(0x5a4a3c) },
    fog: { color: hex(0x1e1e3a), density: 0.014, max: 0.7 },
    lamps: Array.from({ length: 9 }, (_, i) => deepak(-16 + i * 4, 0.6 + (i % 3) * 0.8, -9.5, 1.1, 2.6)),
    layers: [
      { kind: 'ghats', z: -13, stepH: 3.6, stone: hex(0x9a8670), wallA: hex(0xc08a5a), wallB: hex(0x9a6a5a) },
      { kind: 'temple', z: -24, items: [{ x: -14, w: 6, h: 22, c: hex(0xd0a070) }, { x: 10, w: 7, h: 26, c: hex(0xe0b070) }] },
      { kind: 'hills', z: -85, base: 2, amp: 6, freq: 0.03, seed: 4, c1: hex(0x15183a), c2: hex(0x0d0f26) },
    ],
    ambient: 'lamps',
  },

  // ---------------- 5. Kashi — Ganga Aarti (defend the aarti) ----------------
  kashi_aarti: {
    name: 'Ganga Aarti', art: 'aarti',
    sky: { top: hex(0x0a0820), bottom: hex(0x4a2a4a), stars: true, clouds: 0.3, cloudColor: hex(0x3a2a50),
      moon: { dir: moonDir(-30, 28), size: 0.045, color: hex(0xfff0d0) } },
    ground: { c1: hex(0x8a7660), c2: hex(0x5a4a3c), river: { z0: -26, z1: -60, color: hex(0x1a2040) } },
    fog: { color: hex(0x241a36), density: 0.013, max: 0.7 },
    lamps: [deepak(0, 1.0, -3, 2.2, 3.5), ...Array.from({ length: 7 }, (_, i) => deepak(-15 + i * 5, 1.5, -10, 1.2, 3))],
    layers: [
      { kind: 'columns', z: -10, x0: -18, x1: 18, count: 7, h: 6, w: 0.5, seed: 99, c: hex(0xb08a60) },
      { kind: 'ghats', z: -14, stepH: 2.4, stone: hex(0x8a7660), wallA: hex(0xb07a50), wallB: hex(0x8a5a4a) },
      { kind: 'temple', z: -22, items: [{ x: 0, w: 8, h: 24, c: hex(0xe0b080) }] },
    ],
    ambient: 'lamps',
  },

  // ---------------- 6. Hampi — ruins of Vijayanagara (boss: Shilaasur) ----------------
  hampi: {
    name: 'Hampi — Vijayanagara', art: 'hampi',
    sky: { top: hex(0x10142a), bottom: hex(0x7a5a5a), stars: true, clouds: 0.45, cloudColor: hex(0x5a4a5a),
      moon: { dir: moonDir(35, 22), size: 0.05, color: hex(0xffe8c0) } },
    ground: { c1: hex(0x8a6a4a), c2: hex(0x5a4430), path: { w: 1.8, c: hex(0xa08060) } },
    fog: { color: hex(0x2e2630), density: 0.012, max: 0.7 },
    lamps: [deepak(-8, 1.2, -9), deepak(8, 1.2, -9)],
    layers: [
      { kind: 'columns', z: -9, x0: -15, x1: 15, count: 11, h: 5, w: 0.9, seed: 17, c: hex(0xa08868) },
      { kind: 'boulders', z: -18, c: hex(0x9a7458), items: boulderField(41, 8, -30, -8, 2, 4.5).concat(boulderField(42, 8, 8, 30, 2, 4.5)) },
      { kind: 'gopuram', z: -34, x: 0, w: 14, h: 30, c: hex(0xb89878) },
      { kind: 'boulders', z: -50, c: hex(0x6a5048), items: boulderField(51, 30, -70, 70, 4, 10), light: 0.85 },
    ],
    ambient: 'dust',
  },

  // ---------------- 7. Ellora — Kailasa caves ----------------
  ellora: {
    name: 'Ellora — Kailasa', art: 'ellora',
    sky: { top: hex(0x0c0c18), bottom: hex(0x3a3040), stars: true, clouds: 0.2, cloudColor: hex(0x3a3040),
      moon: { dir: moonDir(0, 40), size: 0.04, color: hex(0xf0f0ff) } },
    ground: { c1: hex(0x6a5a52), c2: hex(0x3e3430) },
    fog: { color: hex(0x1a1620), density: 0.02, max: 0.65 },
    lamps: [deepak(-12, 2, -9), deepak(-4, 2, -9), deepak(4, 2, -9), deepak(12, 2, -9)],
    layers: [
      { kind: 'cave', z: -10, h: 15, c: hex(0x7a6458), arches: [{ x: -12, w: 4, h: 4.5 }, { x: -4, w: 4.5, h: 5.5 }, { x: 4, w: 4.5, h: 5.5 }, { x: 12, w: 4, h: 4.5 }] },
    ],
    ambient: 'dust',
  },

  // ---------------- 8. Tamas-lok — beneath the Damodar (boss: Tamasur) ----------------
  tamaslok: {
    name: 'Tamas-lok', art: 'tamaslok',
    sky: { top: hex(0x050008), bottom: hex(0x4a0a2a), stars: false, clouds: 0.7, cloudColor: hex(0x2a0a20),
      moon: { dir: moonDir(0, 18), size: 0.08, color: hex(0xff3030) } },
    ground: { c1: hex(0x2a1a2a), c2: hex(0x120a14), river: { z0: -16, z1: -40, color: hex(0x200a30) } },
    fog: { color: hex(0x1a0618), density: 0.02, max: 0.8 },
    lamps: [{ x: 0, y: 3, z: -12, c: [0.6, 0.1, 0.9], i: 1.5, r: 6 }],
    layers: [
      { kind: 'spikes', z: -10, spacing: 3, h: 6, seed: 4, c: hex(0x24142e), glow: [1.0, 0.25, 0.6] },
      { kind: 'spikes', z: -30, spacing: 5, h: 16, seed: 8, c: hex(0x1a0c22), glow: [0.8, 0.2, 1.0], light: 0.9 },
      { kind: 'boulders', z: -45, c: hex(0x2a1430), items: boulderField(61, 10, -40, 40, 2, 5, 14), light: 0.9 },
    ],
    ambient: 'ash',
  },
};


// =============================================================================
// v2 (Final Edition) — 16 new painted locations. Every one has Canva art in
// public/scenes/<art>.jpg + <art>-depth.png, so the procedural fields below are
// only a FALLBACK (used if the image fails to load): a sky colour, a ground
// colour, some lamps and one distant hill layer. Keeping them small on purpose.
// =============================================================================
function artPreset(name, art, { top, bottom, g1, g2, fog, moon = [0, 30], moonCol = 0xfff1c8, ambient = 'fireflies', lampCol = [1.0, 0.55, 0.18] }) {
  return {
    name, art,
    sky: { top: hex(top), bottom: hex(bottom), stars: true, clouds: 0.3, cloudColor: hex(bottom), moon: { dir: moonDir(moon[0], moon[1]), size: 0.045, color: hex(moonCol) } },
    ground: { c1: hex(g1), c2: hex(g2) },
    fog: { color: hex(fog), density: 0.016, max: 0.7 },
    lamps: [-10, -3, 4, 11].map((x) => ({ x, y: 0.9, z: -9.2, c: lampCol, i: 0.55, r: 2.4 })),
    layers: [{ kind: 'hills', z: -60, base: 5, amp: 12, freq: 0.04, seed: art.length, c1: hex(bottom), c2: hex(top) }],
    ambient,
  };
}

export const PRESETS_V2 = {
  // ---- Act II: Jharkhand ki Jyoti ----
  hundru:     artPreset('Hundru Jharna', 'hundru', { top: 0x08142a, bottom: 0x1e3a50, g1: 0x3a3a40, g2: 0x1e1e24, fog: 0x1a2a3a }),
  betla:      artPreset('Betla ka Qila', 'betla', { top: 0x06140e, bottom: 0x1a3a2a, g1: 0x4a3a2a, g2: 0x2a2018, fog: 0x14261e }),
  netarhat:   artPreset('Netarhat', 'netarhat', { top: 0x2a0a20, bottom: 0xa0401a, g1: 0x6a4a2a, g2: 0x3a2a18, fog: 0x4a2030, moon: [20, 8], moonCol: 0xff8040, ambient: 'embers' }),
  parasnath:  artPreset('Parasnath Parvat', 'parasnath', { top: 0x0a0c24, bottom: 0x3a4060, g1: 0x8a8a8a, g2: 0x4a4a50, fog: 0x30344a, ambient: 'dust' }),
  maluti:     artPreset('Maluti ke Mandir', 'maluti', { top: 0x100818, bottom: 0x4a1a20, g1: 0x7a4a2a, g2: 0x3a2214, fog: 0x2a1418 }),
  deoghar:    artPreset('Deoghar Dham', 'deoghar', { top: 0x0e0818, bottom: 0x4a2a20, g1: 0x7a6a5a, g2: 0x3a3028, fog: 0x2a1e1a, ambient: 'lamps' }),
  // ---- Act III: Bharat Yatra ----
  konark:     artPreset('Konark', 'konark', { top: 0x050508, bottom: 0x40141a, g1: 0x7a6248, g2: 0x3a2e22, fog: 0x2a1414, moonCol: 0xff6020, ambient: 'embers' }),
  chilika:    artPreset('Chilika Jheel', 'chilika', { top: 0x081428, bottom: 0x2a4060, g1: 0x8a7a5a, g2: 0x4a4030, fog: 0x2a3a4a, ambient: 'lamps' }),
  sundarbans: artPreset('Sundarban', 'sundarbans', { top: 0x04100c, bottom: 0x1a3a2a, g1: 0x3a3020, g2: 0x1e1810, fog: 0x1a3a2a, lampCol: [0.6, 1.0, 0.5] }),
  rann:       artPreset('Rann of Kutch', 'rann', { top: 0x0a0e2a, bottom: 0x3a4a7a, g1: 0xd0d0d8, g2: 0x9090a0, fog: 0x4a5070, moon: [0, 25], ambient: 'dust' }),
  jaisalmer:  artPreset('Jaisalmer Qila', 'jaisalmer', { top: 0x0a0c20, bottom: 0x6a4a2a, g1: 0xb08a50, g2: 0x6a4e2a, fog: 0x4a3420, ambient: 'dust' }),
  madurai:    artPreset('Madurai', 'madurai', { top: 0x0c0818, bottom: 0x4a2a1a, g1: 0x7a6a5a, g2: 0x3a3028, fog: 0x2a1e1a, ambient: 'lamps' }),
  kedarnath:  artPreset('Himalaya Dham', 'kedarnath', { top: 0x060c1e, bottom: 0x3a4a6a, g1: 0xd8e0ea, g2: 0x8a96a8, fog: 0x5a6a80, moonCol: 0xe0f0ff, ambient: 'ash', lampCol: [1.0, 0.7, 0.3] }),
  // ---- Act IV: Antim Jyoti ----
  ladakh:     artPreset('Ladakh ka Darra', 'ladakh', { top: 0x08040e, bottom: 0x3a1a4a, g1: 0x6a5a4a, g2: 0x3a3028, fog: 0x2a1a30, moonCol: 0xc060ff, ambient: 'ash' }),
  tamasgarbh: artPreset('Tamas-garbh', 'tamasgarbh', { top: 0x030006, bottom: 0x2a0a3a, g1: 0x1a1020, g2: 0x0a060e, fog: 0x14081a, moonCol: 0xa040ff, ambient: 'ash', lampCol: [0.6, 0.2, 1.0] }),
  suryoday:   artPreset('Damodar — Suryoday', 'suryoday', { top: 0x3a4a7a, bottom: 0xffb060, g1: 0x6a4a30, g2: 0x3a2a1a, fog: 0x8a6a5a, moon: [10, 6], moonCol: 0xffd080, ambient: 'fireflies' }),
};
Object.assign(PRESETS, PRESETS_V2); // one table: game.js and Tirtha Yatra see all 24 locations

// plain ground used under a player's own photo in "Apni Photo" mode
export const PHOTO_GROUND = {
  name: 'Apni Photo',
  sky: { top: hex(0x0b0a24), bottom: hex(0x3a2550), stars: true },
  ground: { c1: hex(0x5a4a3a), c2: hex(0x30261e), path: { w: 1.6, c: hex(0x806048) } },
  fog: { color: hex(0x222033), density: 0.004, max: 0.5 },
  lamps: [],
  layers: [],
  ambient: 'fireflies',
};
