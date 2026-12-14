// =============================================================================
// fx.js — particle effects: dissolve, smoke, sparks, healing, rings, ambience.
// WHY: The game's identity is "everything is made of light-points". When an
//      enemy dies it doesn't just vanish — its body breaks into thousands of
//      glowing points that swirl away, matching the point-cloud world.
// WHAT: one big pooled THREE.Points buffer (CPU-simulated, additive glow) that
//      every effect writes into, plus short-lived ring meshes.
// NEXT: game.js calls fx.update(dt) each frame; enemies/player call fx.* helpers.
// =============================================================================
import * as THREE from 'three';

// PERF: 12k is enough for 3 bosses dissolving at once; the whole buffer used to be re-uploaded every frame
const MAX = 12000;

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);      // seconds left (0 = free slot)
    this.maxLife = new Float32Array(MAX);
    this.base = new Float32Array(MAX * 3);  // original colour (fades from this)
    this.drag = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.cursor = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.rings = [];
    this.ambient = null;
    this.time = 0;
  }

  // emit(): reserve one particle slot (ring buffer — oldest gets overwritten)
  emit(x, y, z, vx, vy, vz, r, g, b, life, drag = 1.5, grav = 0) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % MAX;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.base[i * 3] = r; this.base[i * 3 + 1] = g; this.base[i * 3 + 2] = b;
    this.life[i] = this.maxLife[i] = life; this.drag[i] = drag; this.grav[i] = grav;
  }

  // dissolve(): turn a character's body into rising swirling points
  dissolve(root, count = 800) {
    const samples = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.visible) return;
      const p = o.geometry.attributes.position; if (!p) return;
      const c = o.material.color || new THREE.Color(1, 1, 1);
      samples.push({ o, p, c });
    });
    if (!samples.length) return;
    const v = new THREE.Vector3();
    for (let n = 0; n < count; n++) {
      const s = samples[(Math.random() * samples.length) | 0];
      v.fromBufferAttribute(s.p, (Math.random() * s.p.count) | 0).applyMatrix4(s.o.matrixWorld);
      const boost = 1.6; // brighten so the dissolve glows
      this.emit(v.x, v.y, v.z, (Math.random() - 0.5) * 1.5, 1 + Math.random() * 2.5, (Math.random() - 0.5) * 1.5,
        Math.min(1, s.c.r * boost + 0.15), Math.min(1, s.c.g * boost + 0.08), Math.min(1, s.c.b * boost + 0.2), 1.2 + Math.random() * 1.2, 0.8, -0.6);
    }
  }

  sparks(p, hex, n = 20) {
    const c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = 3 + Math.random() * 5, r = Math.sqrt(1 - u * u);
      this.emit(p.x, p.y, p.z, Math.cos(a) * r * s, u * s + 2, Math.sin(a) * r * s, c.r, c.g, c.b, 0.3 + Math.random() * 0.4, 3, 12);
    }
  }

  smokePuff(p, hex, n = 40) {
    const c = new THREE.Color(hex);
    for (let i = 0; i < n; i++) this.emit(p.x + (Math.random() - 0.5), p.y + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5), (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, c.r + 0.3, c.g + 0.1, c.b + 0.4, 0.8 + Math.random() * 0.6, 1.2, -1);
  }

  heal(p) { for (let i = 0; i < 80; i++) { const a = Math.random() * 6.28, r = 0.6; this.emit(p.x + Math.cos(a) * r, p.y + Math.random() * 0.3, p.z + Math.sin(a) * r, 0, 1.5 + Math.random() * 2, 0, 0.4, 1, 0.5, 1, 0.5); } }

  // flame of a deepak (called every frame for lit lamps)
  flame(p, strong = 1) {
    if (Math.random() > 0.6 * strong) return;
    this.emit(p.x + (Math.random() - 0.5) * 0.08, p.y, p.z + (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.2, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.2, 1, 0.55 + Math.random() * 0.3, 0.15, 0.35 + Math.random() * 0.3, 1, -0.5);
  }

  // expanding flat ring on the ground (slams, sweeps)
  ring(p, radius, hex) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, Math.max(0.06, p.y * 0 + 0.06), p.z);
    this.scene.add(m); this.rings.push({ m, t: 0, R: radius });
  }

  // ambient motes for each scene (fireflies, embers, ash, dust, floating lamps)
  setAmbient(kind) { this.ambient = kind; }
  ambientTick() {
    const A = this.ambient; if (!A) return;
    const x = (Math.random() - 0.5) * 34, z = -10 + Math.random() * 16;
    if (A === 'fireflies' && Math.random() < 0.35) this.emit(x, 0.5 + Math.random() * 3, z, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 0, 0.7, 1, 0.3, 3 + Math.random() * 3, 0.2);
    if (A === 'embers' && Math.random() < 0.5) this.emit(x, 0.2, z, (Math.random() - 0.5) * 0.5, 0.8 + Math.random(), 0, 1, 0.4, 0.1, 3, 0.3, -0.1);
    if (A === 'ash' && Math.random() < 0.6) this.emit(x, 9, z, (Math.random() - 0.5) * 0.6, -0.6, 0, 0.6, 0.15, 0.55, 8, 0.1);
    if (A === 'dust' && Math.random() < 0.3) this.emit(x, Math.random() * 5, z, 0.4, 0.05, 0, 0.35, 0.3, 0.25, 6, 0.1);
    if (A === 'lamps' && Math.random() < 0.15) this.emit(x, 0.3, -9 + Math.random() * 3, 0, 0.35, 0, 1, 0.6, 0.2, 7, 0.1);
  }

  update(dt) {
    this.time += dt; this.ambientTick();
    let lo = MAX, hi = -1;                 // PERF: track which slots changed → upload only that slice
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) { if (this.col[i * 3] !== 0) { this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; this.pos[i * 3 + 1] = -999; if (i < lo) lo = i; if (i > hi) hi = i; } continue; }
      if (i < lo) lo = i; if (i > hi) hi = i;
      this.life[i] -= dt;
      const j = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      // curl-ish swirl so dissolving bodies look like smoke, not confetti
      const sw = Math.sin(this.pos[j + 1] * 2.1 + this.time * 2 + i) * 0.8;
      this.vel[j] = (this.vel[j] + sw * dt) * d;
      this.vel[j + 1] = (this.vel[j + 1] - this.grav[i] * dt) * d;
      this.vel[j + 2] = (this.vel[j + 2] + Math.cos(this.pos[j] * 1.7 + this.time) * 0.8 * dt) * d;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      const f = Math.min(1, this.life[i] / this.maxLife[i] * 1.5);
      this.col[j] = this.base[j] * f; this.col[j + 1] = this.base[j + 1] * f; this.col[j + 2] = this.base[j + 2] * f;
    }
    if (hi >= lo) for (const a of [this.points.geometry.attributes.position, this.points.geometry.attributes.color]) {
      a.clearUpdateRanges(); a.addUpdateRange(lo * 3, (hi - lo + 1) * 3); a.needsUpdate = true;
    }
    this.rings = this.rings.filter((r) => {
      r.t += dt; const k = r.t / 0.45;
      r.m.scale.setScalar(0.3 + r.R * k); r.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; }
      return true;
    });
  }

  clear() { this.life.fill(0); for (const r of this.rings) this.scene.remove(r.m); this.rings = []; }
}
