// =============================================================================
// characters.js — builds every character from simple 3D shapes + animates them.
// WHY: We can't use copyrighted/paid 3D models, and downloading rigged models
//      adds licence risk. A "puppet" made of capsules and spheres is 100% our
//      own work, tiny in size, and easy to animate with code.
// WHAT: makeCharacter(type) → { root, parts, ... } and animate(ch, state, t)
//      which bends the puppet's joints for idle / run / attack / dodge etc.
// NEXT: player.js and enemies.js create characters here and call animate()
//      every frame with their current state.
// =============================================================================
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, flatShading: true, ...extra });

// limb(): a capsule hanging DOWN from its joint, so rotating the joint swings it.
function limb(r, len, m) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), m);
  mesh.position.y = -(len / 2 + r * 0.6);
  mesh.castShadow = true;
  return mesh;
}

// Look of each character type (colours, size, extras).
export const LOOKS = {
  rishi:     { scale: 1.0, skin: 0x8d5a3b, cloth: 0xff8c1a, top: 0xf2e6c8, hair: 0x111111, weapon: 'trishul' },
  bhoot:     { scale: 1.0, skin: 0x1a1024, cloth: 0x120a1a, top: 0x1a1024, eyes: 0xff2020, ghost: true, weapon: 'claws' },
  rakshas:   { scale: 1.45, skin: 0x6d6a66, cloth: 0x4a4440, top: 0x6d6a66, eyes: 0xff7a1a, horns: true, cracks: 0xff6a10, weapon: 'fists' },
  pishach:   { scale: 0.9, skin: 0x7a8a7a, cloth: 0x2a3a2a, top: 0x5a6a5a, eyes: 0x60ffb0, wings: true, weapon: 'bow' },
  andhvir:   { scale: 2.2, skin: 0x5a1a1a, cloth: 0x2a0a0a, top: 0x5a1a1a, eyes: 0x000000, blindfold: true, horns: true, weapon: 'club' },
  shilaasur: { scale: 2.6, skin: 0x6a6a64, cloth: 0x3a5a3a, top: 0x6a6a64, eyes: 0x40e0ff, horns: true, cracks: 0x40d0ff, weapon: 'fists' },
  // ---- v2 enemies ----
  jalbhoot:    { scale: 1.0, skin: 0x0a2a30, cloth: 0x06161a, top: 0x0a2a30, eyes: 0x30ffe0, ghost: true, weapon: 'claws' },
  agnipishach: { scale: 0.95, skin: 0x5a2a1a, cloth: 0x3a1408, top: 0x6a2a14, eyes: 0xffa020, wings: true, weapon: 'bow' },
  himrakshas:  { scale: 1.55, skin: 0xa8c0d0, cloth: 0x5a6a7a, top: 0xa8c0d0, eyes: 0x60d0ff, horns: true, cracks: 0x80e0ff, weapon: 'fists' },
  // ---- v2 bosses ----
  vanrakshas:  { scale: 2.5, skin: 0x3a4a2a, cloth: 0x2a3418, top: 0x4a5a30, eyes: 0x60ff60, horns: true, cracks: 0x60ff60, weapon: 'club' },
  grahanasur:  { scale: 2.3, skin: 0x1a1008, cloth: 0x0a0604, top: 0x2a1a0a, eyes: 0xff7020, horns: true, crown: true, cloak: true, weapon: 'orb' },
  jalakshas:   { scale: 2.3, skin: 0x0e3a3a, cloth: 0x062020, top: 0x145050, eyes: 0x30e0c0, horns: true, cloak: true, weapon: 'claws' },
  marukaal:    { scale: 2.7, skin: 0x8a6a3a, cloth: 0x5a3a1a, top: 0x9a7a4a, eyes: 0xffc040, horns: true, cracks: 0xffa020, weapon: 'club' },
  himdaitya:   { scale: 2.9, skin: 0xc8dcea, cloth: 0x6a7a8a, top: 0xc8dcea, eyes: 0x9ad8ff, horns: true, cracks: 0x9ad8ff, weapon: 'fists' },
  mahatamas:   { scale: 2.8, skin: 0x0a0014, cloth: 0x050008, top: 0x1a0628, eyes: 0xc040ff, horns: true, crown: true, cloak: true, cracks: 0xc040ff, weapon: 'orb' },
  tamasur:   { scale: 2.4, skin: 0x1a0a2a, cloth: 0x0a0010, top: 0x2a0a3a, eyes: 0xff30c0, horns: true, crown: true, cloak: true, weapon: 'orb' },
};

export function makeCharacter(type) {
  const L = LOOKS[type];
  const s = L.scale;
  const root = new THREE.Group();          // moves around the world
  const body = new THREE.Group();          // gets scaled + tilted for dodge/death
  body.scale.setScalar(s);
  root.add(body);
  const extra = L.ghost ? { transparent: true, opacity: 0.88, emissive: 0x200830, emissiveIntensity: 0.6 } : {};
  const mSkin = mat(L.skin, extra), mCloth = mat(L.cloth, extra), mTop = mat(L.top, extra);
  const mEye = new THREE.MeshBasicMaterial({ color: L.eyes ?? 0x000000 });
  const ch_extra = {};

  const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
  // torso + dhoti/skirt
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.38, 3, 8), mTop);
  torso.position.y = 0.32; torso.scale.set(1.15, 1, 0.8); hips.add(torso);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.42, 8), mCloth);
  skirt.position.y = -0.12; hips.add(skirt);
  const chest = new THREE.Group(); chest.position.y = 0.52; hips.add(chest);
  // head with hair / horns / crown / blindfold
  const head = new THREE.Group(); head.position.y = 0.28; chest.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mSkin));
  if (L.hair) { const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), mat(L.hair)); bun.position.set(0, 0.17, -0.04); head.add(bun);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(L.hair)); hair.position.y = 0.01; head.add(hair);
    const tilak = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.01), new THREE.MeshBasicMaterial({ color: 0xd01010 })); tilak.position.set(0, 0.06, 0.158); head.add(tilak); }
  if (L.eyes !== undefined && !L.blindfold) for (const ex of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), mEye); mEye.color.multiplyScalar(L.eyes ? 2.5 : 1); e.position.set(ex, 0.03, 0.14); head.add(e); }
  if (L.blindfold) { const bf = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 4, 12), mat(0xdddddd)); bf.position.y = 0.03; bf.rotation.x = Math.PI / 2; head.add(bf); }
  if (L.horns) for (const hx of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 6), mat(0xe8dcc0)); h.position.set(hx * 0.11, 0.17, 0); h.rotation.z = -hx * 0.5; head.add(h); }
  if (L.crown) for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18, 4), new THREE.MeshBasicMaterial({ color: 0xff30c0 })); c.position.set((i - 2) * 0.06, 0.2, 0.06); head.add(c); }
  if (L.cloak) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.5, 10, 1, true), mat(0x0a0010, { side: THREE.DoubleSide })); cl.position.set(0, -0.55, -0.08); chest.add(cl); }
  if (L.cracks) { const cr = new THREE.Mesh(new THREE.CapsuleGeometry(0.205, 0.3, 2, 6), new THREE.MeshBasicMaterial({ color: L.cracks, wireframe: true })); cr.position.y = 0.32; cr.scale.set(1.16, 1, 0.82); hips.add(cr); }
  // costume details for realism: gold armlets, waist sash, sacred thread, chest guard
  if (type === 'rishi') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4a23a, metalness: 0.9, roughness: 0.28 });
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.035, 6, 16), mat(0xb01818)); sash.rotation.x = Math.PI / 2; sash.position.y = 0.08; hips.add(sash);
    const thread = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.008, 4, 20), mat(0xf0e8d0)); thread.rotation.set(Math.PI / 2, 0.6, 0); thread.position.y = 0.36; hips.add(thread);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.16, 10, 1, true), gold); guard.position.y = 0.5; guard.scale.set(1.12, 1, 0.82); hips.add(guard);
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.75), mat(0xe8742a, { side: THREE.DoubleSide })); cape.position.set(0, 0.02, -0.17); cape.rotation.x = 0.12; chest.add(cape);
    ch_extra.gold = gold;
  }
  // arms: shoulder → upper arm → elbow → forearm → hand
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * 0.27, 0.12, 0); chest.add(sh);
    sh.add(limb(0.065, 0.24, mSkin));
    const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
    el.add(limb(0.055, 0.22, mSkin));
    const hand = new THREE.Group(); hand.position.y = -0.33; el.add(hand);
    hand.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), mSkin));
    if (ch_extra.gold) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 5, 12), ch_extra.gold); band.rotation.x = Math.PI / 2; band.position.y = -0.12; sh.add(band); }
    return { sh, el, hand };
  };
  const aL = arm(-1), aR = arm(1);
  // legs (ghosts get a smoky tail instead)
  let lL = null, lR = null;
  if (L.ghost) {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8), mCloth); tail.rotation.x = Math.PI; tail.position.y = -0.55; hips.add(tail);
  } else {
    const leg = (side) => {
      const hip = new THREE.Group(); hip.position.set(side * 0.11, -0.05, 0); hips.add(hip);
      hip.add(limb(0.08, 0.3, side ? mSkin : mSkin));
      const kn = new THREE.Group(); kn.position.y = -0.43; hip.add(kn);
      kn.add(limb(0.065, 0.3, mSkin));
      return { hip, kn };
    };
    lL = leg(-1); lR = leg(1);
  }
  // wings for the flying Vayu-pishach
  let wings = null;
  if (L.wings) {
    const wm = mat(0x1a201a, { side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    wings = [-1, 1].map((sd) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), wm); w.position.set(sd * 0.5, 0.15, -0.12); w.geometry.translate(sd * 0.0, 0, 0); chest.add(w); return w; });
  }
  // weapon in the right hand
  const weapon = new THREE.Group(); aR.hand.add(weapon);
  if (L.weapon === 'trishul') {
    const gold = new THREE.MeshStandardMaterial({ color: 0xffc040, metalness: 0.8, roughness: 0.3, emissive: 0x402000 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), gold); shaft.position.y = -0.2; weapon.add(shaft);
    for (const px of [-0.1, 0, 0.1]) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.025, px ? 0.22 : 0.3, 5), gold); p.position.set(px, -1.1 - (px ? 0 : 0.04), 0); p.rotation.x = Math.PI; weapon.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.03), gold); bar.position.y = -0.98; weapon.add(bar);
    weapon.rotation.x = Math.PI / 2; // trishul points forward from the fist
  } else if (L.weapon === 'club') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.05, 1.1, 7), mat(0x3a2414)); c.position.y = -0.4; weapon.add(c); weapon.rotation.x = Math.PI / 2.2;
  } else if (L.weapon === 'orb') {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff30c0 })); weapon.add(o);
  } else if (L.weapon === 'claws') {
    for (const cx of [-0.03, 0, 0.03]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.14, 4), new THREE.MeshBasicMaterial({ color: 0xc0a0ff })); c.position.set(cx, -0.08, 0.02); c.rotation.x = Math.PI; weapon.add(c); }
  } else if (L.weapon === 'bow') {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 4, 12, Math.PI), mat(0x3a2a1a)); b.rotation.z = Math.PI / 2; weapon.add(b);
  }
  // soft blob shadow (point clouds can't receive real shadows)
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45 * s, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03; root.add(shadow);

  body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // collect every material so we can flash characters white/red when hit
  const mats = [];
  body.traverse((o) => { if (o.material && o.material.emissive && !mats.includes(o.material)) { o.material.userData.baseE = o.material.emissive.getHex(); mats.push(o.material); } });
  return { type, root, body, hips, chest, head, aL, aR, lL, lR, wings, weapon, shadow, mats, scale: s, flash: 0 };
}

// =============================================================================
// animate(): poses the puppet. `t` = time in seconds, `k` = progress 0..1 of
// one-shot actions (attack/dodge/death), `amt` = blend (e.g. run speed 0..1).
// =============================================================================
// animate(): public entry. A GLB-dressed hero (glbHero.js) was bound with its arms in an A-pose,
// so we open the shoulders by the same angle after posing → the mesh deforms only by the animation.
export function animate(ch, state, t, k = 0, amt = 1) {
  animatePuppet(ch, state, t, k, amt);
  if (ch.glb) { ch.aL.sh.rotation.z -= 0.38; ch.aR.sh.rotation.z += 0.38; }
}

function animatePuppet(ch, state, t, k = 0, amt = 1) {
  const { hips, chest, head, aL, aR, lL, lR, body, wings } = ch;
  // reset to neutral each frame, then add the pose
  body.rotation.set(0, 0, 0); body.position.y = 0;
  hips.rotation.set(0, 0, 0); chest.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
  for (const a of [aL, aR]) { a.sh.rotation.set(0, 0, 0); a.el.rotation.set(0, 0, 0); }
  if (lL) for (const l of [lL, lR]) { l.hip.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
  aL.sh.rotation.z = 0.15; aR.sh.rotation.z = -0.15;
  const breathe = Math.sin(t * 2.2) * 0.03;
  if (wings) { const f = Math.sin(t * 14) * 0.7; wings[0].rotation.y = f; wings[1].rotation.y = -f; }

  switch (state) {
    case 'idle':
      chest.rotation.x = breathe; aL.el.rotation.x = -0.25; aR.el.rotation.x = -0.4; aR.sh.rotation.x = -0.3;
      break;
    case 'run': {
      const p = t * 11, sw = Math.sin(p) * 0.9 * amt;
      if (lL) { lL.hip.rotation.x = sw; lR.hip.rotation.x = -sw; lL.kn.rotation.x = Math.max(0, -Math.sin(p)) * 1.2 * amt + 0.1; lR.kn.rotation.x = Math.max(0, Math.sin(p)) * 1.2 * amt + 0.1; }
      aL.sh.rotation.x = -sw * 0.8; aR.sh.rotation.x = sw * 0.5 - 0.3; aL.el.rotation.x = -0.6; aR.el.rotation.x = -0.7;
      hips.rotation.x = 0.15 * amt; body.position.y = Math.abs(Math.sin(p)) * 0.06 * amt;
      break;
    }
    case 'air':
      if (lL) { lL.hip.rotation.x = -0.9; lL.kn.rotation.x = 1.3; lR.hip.rotation.x = -0.4; lR.kn.rotation.x = 0.9; }
      aL.sh.rotation.z = 0.9; aR.sh.rotation.x = -1.2;
      break;
    case 'attack': { // fast diagonal slash: wind up (k<0.35) then strike
      const w = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65;
      const strike = k < 0.35 ? 0 : Math.min(1, (k - 0.35) / 0.2);
      aR.sh.rotation.x = -2.4 * w + 0.8 * strike * (1 - w);
      aR.sh.rotation.z = -0.4 - 0.6 * strike;
      chest.rotation.y = 0.6 * w - 0.7 * strike * (1 - w);
      hips.rotation.x = 0.25 * strike;
      if (lL) { lL.hip.rotation.x = -0.5; lR.hip.rotation.x = 0.4; lR.kn.rotation.x = 0.4; }
      break;
    }
    case 'attack2': { // reverse slash from the other side
      const w = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7;
      aR.sh.rotation.x = -1.6; aR.sh.rotation.z = -1.4 * w + 0.6 * (1 - w);
      chest.rotation.y = -0.7 * w + 0.6 * (1 - w);
      if (lL) { lR.hip.rotation.x = -0.5; lL.hip.rotation.x = 0.4; }
      break;
    }
    case 'attack3': { // spinning thrust
      body.rotation.y = k * Math.PI * 2;
      aR.sh.rotation.x = -1.5; aR.el.rotation.x = 0; aL.sh.rotation.z = 1.2;
      if (lL) { lL.hip.rotation.x = -0.6; lR.hip.rotation.x = 0.5; }
      break;
    }
    case 'charge': // heavy attack held: trishul raised overhead, shaking
      aR.sh.rotation.x = -3.0 + Math.sin(t * 40) * 0.05; aL.sh.rotation.x = -2.8; chest.rotation.x = -0.25;
      if (lL) { lL.kn.rotation.x = 0.5; lR.kn.rotation.x = 0.5; lL.hip.rotation.x = -0.4; lR.hip.rotation.x = -0.4; }
      body.position.y = -0.08;
      break;
    case 'heavy': { // overhead slam
      const down = Math.min(1, k / 0.3);
      aR.sh.rotation.x = -3.0 + 3.6 * down; aL.sh.rotation.x = -2.8 + 3.2 * down; chest.rotation.x = 0.5 * down;
      if (lL) { lL.hip.rotation.x = -0.7 * down; lL.kn.rotation.x = 0.9 * down; lR.kn.rotation.x = 0.6 * down; }
      body.position.y = -0.15 * down;
      break;
    }
    case 'cast': // Jyoti Astra: both hands push forward
      aL.sh.rotation.x = -1.5; aR.sh.rotation.x = -1.5; aL.sh.rotation.z = -0.1; aR.sh.rotation.z = 0.1; chest.rotation.x = -0.1;
      break;
    case 'dodge': // forward roll
      body.rotation.x = k * Math.PI * 2; body.position.y = Math.sin(k * Math.PI) * 0.35 - 0.3 * Math.sin(k * Math.PI);
      if (lL) { lL.hip.rotation.x = -1.5; lR.hip.rotation.x = -1.5; lL.kn.rotation.x = 2; lR.kn.rotation.x = 2; }
      aL.sh.rotation.x = -1.2; aR.sh.rotation.x = -1.2;
      break;
    case 'hit':
      chest.rotation.x = -0.5 * (1 - k); head.rotation.x = -0.4 * (1 - k); aL.sh.rotation.z = 0.8; aR.sh.rotation.z = -0.8;
      break;
    case 'windup': // enemy telegraph: lean back, arms up (tells the player "dodge now!")
      aR.sh.rotation.x = -2.6 * k; aL.sh.rotation.x = -2.2 * k; chest.rotation.x = -0.35 * k;
      break;
    case 'strike':
      aR.sh.rotation.x = -2.6 + 3.2 * Math.min(1, k * 3); aL.sh.rotation.x = -2.2 + 2.6 * Math.min(1, k * 3); chest.rotation.x = 0.4 * Math.min(1, k * 3);
      break;
    case 'fly':
      if (lL) { lL.hip.rotation.x = 0.3; lR.hip.rotation.x = 0.2; lL.kn.rotation.x = 0.6; lR.kn.rotation.x = 0.7; }
      aL.sh.rotation.z = 0.6; aR.sh.rotation.x = -1.4; body.position.y = Math.sin(t * 3) * 0.12;
      break;
    case 'dead':
      body.rotation.x = -Math.PI / 2 * Math.min(1, k * 1.5); body.position.y = 0.15 * Math.min(1, k * 1.5);
      aL.sh.rotation.z = 1.4; aR.sh.rotation.z = -1.4;
      break;
  }
  // hit flash: briefly make every material glow
  if (ch.flash > 0) for (const m of ch.mats) { m.emissive.setRGB(ch.flash, ch.flash * 0.9, ch.flash * 0.8); }
  else for (const m of ch.mats) m.emissive.setHex(m.userData.baseE);
}
