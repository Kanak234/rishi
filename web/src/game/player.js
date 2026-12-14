// =============================================================================
// player.js — Rishi: movement, trishul combo, heavy slam, dodge, Jyoti Astra.
// WHY: The player is the only thing the user directly controls, so all "game
//      feel" lives here: responsive movement, combos that chain, dodge with
//      invincibility frames, and a charged slam that literally melts the world.
// WHAT: a small state machine:
//      idle/run/air → attack1 → attack2 → attack3 (combo)
//                   → charge → heavy (hold & release heavy button)
//                   → dodge (i-frames) / cast (special) / hit / dead
// NEXT: game.js calls player.update(dt, game) every frame; hits are sent to
//       game.damageEnemy(), and enemies call player.takeHit().
// =============================================================================
import * as THREE from 'three';
import { makeCharacter, animate } from './characters.js';
import { loadHeroModel, dressWithModel } from './glbHero.js';

export const ARENA = { minX: -7.5, maxX: 7.5, minZ: -3.5, maxZ: 4 }; // fighting area in metres

const ATTACKS = {
  attack:  { dur: 0.36, hitFrom: 0.35, hitTo: 0.6, dmg: 11, range: 1.9, arc: 1.2, lunge: 3.5 },
  attack2: { dur: 0.36, hitFrom: 0.3, hitTo: 0.55, dmg: 13, range: 1.9, arc: 1.4, lunge: 3.5 },
  attack3: { dur: 0.5, hitFrom: 0.2, hitTo: 0.75, dmg: 20, range: 2.3, arc: Math.PI, lunge: 5 },
};

export class Player {
  constructor(upgrades = {}) {
    this.ch = makeCharacter('rishi');
    this.pos = this.ch.root.position;
    // v2: swap the capsule body for the image→3D sculpted model (public/models/rishi.glb).
    // If it fails to load (old PC, missing file) the capsule hero simply stays — game still works.
    loadHeroModel('./models/rishi.glb').then((m) => dressWithModel(this.ch, m)).catch((e) => console.warn('[hero] GLB not used:', e.message));
    this.vel = new THREE.Vector3();
    this.facing = 0;                     // y-rotation in radians
    this.state = 'idle'; this.stateT = 0; this.stateDur = 0;
    this.queued = null;                  // next combo step pressed during an attack
    this.hitSet = new Set();             // enemies already hit by the current swing
    this.chargeT = 0;
    this.iframes = 0; this.dodgeCd = 0;
    this.onGround = true;
    // stats (upgrades bought with Jyoti orbs raise these)
    this.maxHp = 100 + (upgrades.hp || 0) * 20;
    this.hp = this.maxHp;
    this.dmgMul = 1 + (upgrades.dmg || 0) * 0.15;
    this.energyRegen = 4 + (upgrades.energy || 0) * 2;
    this.energy = 50;
    this.potions = 2 + (upgrades.potion || 0);
    this.interacting = false;            // holding E near a deepak
    this.time = 0;
    this.dead = false;
  }

  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; if (s.startsWith('attack')) this.hitSet.clear(); }

  // forward direction the character faces (used for attacks and the special)
  forward() { return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); }

  update(dt, game) {
    const inp = game.input;
    this.time += dt; this.stateT += dt;
    this.iframes = Math.max(0, this.iframes - dt);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.ch.flash = Math.max(0, this.ch.flash - dt * 4);
    this.energy = Math.min(100, this.energy + this.energyRegen * dt);
    const k = this.stateDur ? Math.min(1, this.stateT / this.stateDur) : 0;

    if (this.dead) { animate(this.ch, 'dead', this.time, Math.min(1, this.stateT)); return; }

    const move = inp.axis();              // {x, z} from WASD / stick, length ≤ 1
    const busy = ['attack', 'attack2', 'attack3', 'heavy', 'dodge', 'cast', 'hit'].includes(this.state);
    const speed = 6.5;

    // ---------- start new actions from input ----------
    if (!busy || (this.state.startsWith('attack') && k > 0.45)) {
      if (inp.pressed('dodge') && this.dodgeCd <= 0) {
        if (move.x || move.z) this.facing = Math.atan2(move.x, move.z);
        this.setState('dodge', 0.45); this.iframes = 0.42; this.dodgeCd = 0.25; game.audio.sfx('whoosh');
      } else if (inp.pressed('light')) {
        const next = this.state === 'attack' ? 'attack2' : this.state === 'attack2' ? 'attack3' : 'attack';
        if (this.state.startsWith('attack') && k < 1) this.queued = next; else this.startAttack(next, move, game);
      } else if (inp.pressed('special') && this.energy >= 50 && !busy) {
        this.energy -= 50; this.setState('cast', 0.45); game.castJyoti(this);
      } else if (inp.pressed('potion') && this.potions > 0 && this.hp < this.maxHp && !busy) {
        this.potions--; this.hp = Math.min(this.maxHp, this.hp + 45); game.fx.heal(this.pos); game.audio.sfx('heal');
      } else if (inp.down('heavy') && !busy && this.onGround && this.state !== 'charge') {
        this.setState('charge'); this.chargeT = 0;
      } else if (inp.pressed('jump') && this.onGround && !busy) {
        this.vel.y = 7.5; this.onGround = false; game.audio.sfx('jump');
      }
    }
    // combo queue: chain the next swing as soon as the current one ends
    if (this.state.startsWith('attack') && k >= 1) {
      if (this.queued) { const q = this.queued; this.queued = null; this.startAttack(q, move, game); }
      else this.setState('idle');
    }
    // heavy attack: charge while held, slam on release (or at max charge)
    if (this.state === 'charge') {
      this.chargeT = Math.min(1.2, this.chargeT + dt);
      if (!inp.down('heavy') || this.chargeT >= 1.2) { this.heavyCharge = this.chargeT; this.setState('heavy', 0.55); this.slammed = false; }
    }
    if (this.state === 'heavy' && !this.slammed && k > 0.3) { this.slammed = true; game.playerSlam(this, this.heavyCharge); }
    if (['dodge', 'cast', 'hit', 'heavy'].includes(this.state) && k >= 1) this.setState('idle');

    // ---------- movement ----------
    let tvx = 0, tvz = 0;
    if (this.state === 'dodge') {
      const f = this.forward(); tvx = f.x * 13 * (1 - k * 0.5); tvz = f.z * 13 * (1 - k * 0.5);
    } else if (this.state.startsWith('attack')) {
      const A = ATTACKS[this.state], f = this.forward(), lunge = k < 0.4 ? A.lunge : 0;
      tvx = f.x * lunge; tvz = f.z * lunge;
    } else if (!['charge', 'heavy', 'cast', 'hit'].includes(this.state)) {
      tvx = move.x * speed; tvz = move.z * speed;
      if (move.x || move.z) {
        const target = Math.atan2(move.x, move.z);
        let d = target - this.facing; d = Math.atan2(Math.sin(d), Math.cos(d));
        this.facing += d * Math.min(1, dt * 14);
      }
    } else if (this.state === 'hit') { tvx = this.vel.x * 0.9; tvz = this.vel.z * 0.9; }
    const accel = this.onGround ? 18 : 6;
    this.vel.x += (tvx - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (tvz - this.vel.z) * Math.min(1, dt * accel);
    this.vel.y -= 22 * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) { if (!this.onGround && this.vel.y < -6) game.audio.sfx('land'); this.pos.y = 0; this.vel.y = 0; this.onGround = true; }
    // stay inside the arena
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, ARENA.minX, ARENA.maxX);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, ARENA.minZ, ARENA.maxZ);
    this.ch.root.rotation.y = this.facing;

    // ---------- attack hit window ----------
    if (this.state.startsWith('attack')) {
      const A = ATTACKS[this.state];
      if (k >= A.hitFrom && k <= A.hitTo) game.meleeSweep(this, A.range, A.arc, A.dmg * this.dmgMul, this.hitSet, this.state === 'attack3' ? 'heavy' : 'light');
    }
    this.interacting = inp.down('interact') && !busy;

    // ---------- pick an animation ----------
    const sp = Math.hypot(this.vel.x, this.vel.z);
    let anim = this.state, ak = k;
    if (this.state === 'idle') anim = !this.onGround ? 'air' : sp > 0.6 ? 'run' : 'idle';
    if (this.interacting) anim = 'cast';
    animate(this.ch, anim, this.time, ak, Math.min(1, sp / speed));
    this.ch.shadow.position.y = 0.03 - this.pos.y; // shadow stays on the ground while jumping
    this.ch.shadow.scale.setScalar(1 / (1 + this.pos.y * 0.4));
  }

  startAttack(kind, move, game) {
    if (move.x || move.z) this.facing = Math.atan2(move.x, move.z);
    else { const e = game.nearestEnemy(this.pos, 4); if (e) this.facing = Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z); }
    this.setState(kind, ATTACKS[kind].dur);
    game.audio.sfx(kind === 'attack3' ? 'swing2' : 'swing');
  }

  // called by enemies / projectiles / shockwaves
  takeHit(dmg, fromPos, game) {
    if (this.dead || this.iframes > 0) return false;
    this.hp -= dmg * game.diff.dmgTaken;
    this.ch.flash = 1;
    const away = new THREE.Vector3().subVectors(this.pos, fromPos).setY(0).normalize();
    this.vel.x = away.x * 7; this.vel.z = away.z * 7;
    this.iframes = 0.5;
    if (this.state !== 'charge' && this.state !== 'heavy') this.setState('hit', 0.3);
    game.audio.sfx('hurt'); game.shake(0.35); game.fx.sparks(this.pos.clone().setY(1.2), 0xff4040, 18);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.setState('dead'); game.onPlayerDeath(); }
    return true;
  }
}
