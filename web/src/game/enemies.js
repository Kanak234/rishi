// =============================================================================
// enemies.js — the Tamas army: 3 normal enemies, 3 bosses, projectiles, shockwaves.
// WHY: Fun combat needs enemies that *telegraph* attacks (wind-up pose + red
//      flash) so the player can read them and dodge, plus variety: fast ghosts,
//      armoured brutes, flying archers, and multi-phase bosses.
// WHAT: Enemy class (chase → windup → strike → recover), Boss subclasses with
//      attack patterns per phase, and simple projectile / shockwave objects.
// NEXT: game.js owns the lists (game.enemies, game.projectiles, game.waves)
//       and calls update() on each; damage flows to player.takeHit().
// =============================================================================
import * as THREE from 'three';
import { loadHeroModel, dressWithModel } from './glbHero.js';
import { makeCharacter, animate, LOOKS } from './characters.js';
import { ARENA } from './player.js';

// stats per type: hp, move speed, body radius, melee damage/range, wind-up time…
export const TYPES = {
  bhoot:   { name: 'Chhaya-bhoot',   hp: 34,  speed: 3.6, radius: 0.5, dmg: 9,  range: 1.4, windup: 0.5, recover: 0.6, orbs: 2, armor: 1 },
  rakshas: { name: 'Pashan-rakshas', hp: 120, speed: 2.1, radius: 0.9, dmg: 18, range: 2.2, windup: 0.85, recover: 1.0, orbs: 6, armor: 0.55, poise: true, aoe: 2.4 },
  pishach: { name: 'Vayu-pishach',   hp: 26,  speed: 3.4, radius: 0.5, dmg: 8,  range: 9,   windup: 0.6, recover: 1.6, orbs: 3, armor: 1, flying: true, ranged: true },
  // ---- v2 (Final Edition): stronger cousins for Acts II–IV. Same AI, tougher numbers. ----
  jalbhoot:   { name: 'Jal-bhoot',      hp: 46,  speed: 4.2, radius: 0.5, dmg: 11, range: 1.5, windup: 0.42, recover: 0.5, orbs: 3, armor: 1 },              // fast water ghost: punishes slow dodges
  agnipishach:{ name: 'Agni-pishach',   hp: 36,  speed: 3.6, radius: 0.5, dmg: 12, range: 10,  windup: 0.55, recover: 1.4, orbs: 4, armor: 1, flying: true, ranged: true }, // hits harder from range
  himrakshas: { name: 'Him-rakshas',    hp: 170, speed: 1.9, radius: 0.95, dmg: 22, range: 2.3, windup: 0.95, recover: 1.1, orbs: 8, armor: 0.45, poise: true, aoe: 2.8 }, // ice golem: needs heavy hits
};

// enemy types that get the sculpted asura body (see constructor)
const ASURA_BODIES = new Set(['rakshas', 'himrakshas', 'andhvir', 'shilaasur', 'tamasur', 'vanrakshas', 'grahanasur', 'jalakshas', 'marukaal', 'himdaitya', 'mahatamas']);

const tmp = new THREE.Vector3();

// ------------------------------------------------------------------ Enemy ----
export class Enemy {
  constructor(type, pos, game) {
    this.type = type;
    this.cfg = TYPES[type] || { hp: 1, speed: 0, radius: 1, dmg: 0, range: 0, windup: 1, recover: 1, orbs: 0, armor: 1 };
    const hpMul = game.diff.enemyHp * (game.hpScale || 1);
    this.maxHp = this.hp = Math.round(this.cfg.hp * hpMul);
    this.ch = makeCharacter(type);
    this.pos = this.ch.root.position.copy(pos);
    // v2: big two-legged demons (rakshas + every boss) wear the image→3D sculpted asura model,
    // tinted with their own colour. Ghosts and flying pishach keep their stylised bodies.
    if (ASURA_BODIES.has(type)) {
      const L = LOOKS[type];
      loadHeroModel('./models/asur.glb').then((m) => { if (!this.dead) dressWithModel(this.ch, m, { tint: L.cracks ?? L.eyes ?? L.skin }); }).catch(() => {});
    }
    this.vel = new THREE.Vector3();
    this.facing = 0;
    this.state = 'spawn'; this.stateT = 0; this.stateDur = 0.9;
    this.time = Math.random() * 10;
    this.cool = 0.5 + Math.random();     // time before first attack
    this.dead = false; this.remove = false;
    this.target = null;                  // optional: the aarti thali in defend missions
    this.ch.body.scale.multiplyScalar(0.01); // grows out of smoke while spawning
    game.fx.smokePuff(pos.clone().setY(1), 0x301040, 40);
  }

  get radius() { return this.cfg.radius; }
  setState(s, dur = 0) { this.state = s; this.stateT = 0; this.stateDur = dur; }

  damage(amount, kind, fromPos, game) {
    if (this.dead || this.state === 'spawn') return 0;
    let dmg = amount * (kind === 'heavy' || kind === 'special' ? 1 : this.cfg.armor);
    this.hp -= dmg; this.ch.flash = 1;
    // knockback + flinch (armoured "poise" enemies only flinch from heavy hits)
    tmp.subVectors(this.pos, fromPos).setY(0).normalize();
    const kb = kind === 'heavy' ? 7 : kind === 'special' ? 9 : 3;
    if (!this.cfg.poise || kind !== 'light') { this.vel.x += tmp.x * kb; this.vel.z += tmp.z * kb; if (!this.isBoss) this.setState('hit', 0.3); }
    if (this.hp <= 0) this.die(game);
    return dmg;
  }

  die(game) {
    this.dead = true; this.hp = 0; this.setState('dead', 1.1);
    game.onEnemyKilled(this);
  }

  // where this enemy wants to go / hit: the aarti (defend mode) or the player
  goal(game) { return this.target && this.target.hp > 0 ? this.target.pos : game.player.pos; }

  update(dt, game) {
    this.time += dt; this.stateT += dt;
    this.ch.flash = Math.max(0, this.ch.flash - dt * 5);
    const k = this.stateDur ? Math.min(1, this.stateT / this.stateDur) : 0;
    const P = game.player;
    const goal = this.goal(game);
    const toGoal = tmp.subVectors(goal, this.pos).setY(0);
    const dist = toGoal.length();
    let tvx = 0, tvz = 0, anim = 'idle';

    switch (this.state) {
      case 'spawn':
        this.ch.body.scale.setScalar(this.ch.scale * Math.max(0.01, k));
        anim = 'idle';
        if (k >= 1) { this.ch.body.scale.setScalar(this.ch.scale); this.setState('chase'); }
        break;
      case 'chase': {
        this.cool -= dt;
        const want = this.cfg.ranged ? 7.5 : this.cfg.range * 0.8;
        const dir = toGoal.clone().normalize();
        if (this.cfg.ranged) {
          // archers keep their distance and strafe sideways
          const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(Math.sin(this.time * 0.8) * 0.8);
          const approach = dist > want + 1.5 ? 1 : dist < want - 1.5 ? -1 : 0;
          tvx = (dir.x * approach + side.x) * this.cfg.speed; tvz = (dir.z * approach + side.z) * this.cfg.speed;
        } else if (dist > want) { tvx = dir.x * this.cfg.speed * game.diff.enemySpeed; tvz = dir.z * this.cfg.speed * game.diff.enemySpeed; }
        this.facing = Math.atan2(dir.x, dir.z);
        anim = this.cfg.flying ? 'fly' : Math.hypot(tvx, tvz) > 0.3 ? 'run' : 'idle';
        const inRange = dist < (this.cfg.ranged ? 11 : this.cfg.range + 0.3);
        // a token system: only a few enemies may attack at the same moment
        if (inRange && this.cool <= 0 && game.attackTokens > 0) { game.attackTokens--; this.tokened = true; this.setState('windup', this.cfg.windup * game.diff.windup); game.audio.sfx('growl'); }
        break;
      }
      case 'windup':
        anim = 'windup'; this.ch.flash = Math.max(this.ch.flash, 0.25 + 0.25 * Math.sin(this.time * 30)); // red-ish blink = "dodge now!"
        this.facing = Math.atan2(toGoal.x, toGoal.z);
        if (k >= 1) { this.setState('strike', 0.35); this.struck = false; }
        break;
      case 'strike':
        anim = this.cfg.ranged ? 'cast' : 'strike';
        if (!this.struck && k > 0.3) { this.struck = true; this.doAttack(game); }
        if (!this.cfg.ranged && k < 0.4) { const f = this.forward(); tvx = f.x * 5; tvz = f.z * 5; }
        if (k >= 1) { this.setState('recover', this.cfg.recover); this.releaseToken(game); }
        break;
      case 'recover':
        anim = this.cfg.flying ? 'fly' : 'idle';
        if (k >= 1) { this.cool = 0.6 + Math.random() * 1.4; this.setState('chase'); }
        break;
      case 'hit':
        anim = 'hit';
        if (k >= 1) { this.releaseToken(game); this.setState('chase'); this.cool = Math.max(this.cool, 0.4); }
        break;
      case 'dead':
        anim = 'dead';
        if (k >= 0.55 && !this.dissolved) { this.dissolved = true; game.fx.dissolve(this.ch.root, 900 * this.ch.scale); game.disturb.add(this.pos.clone().setY(1), 0.9, 3 * this.ch.scale, 1.2); }
        if (k >= 0.6) this.ch.root.visible = false;
        if (k >= 1) this.remove = true;
        break;
    }
    if (this.state !== 'dead' && this.state !== 'hit') this.releaseIfStuck(game);

    // physics: approach target velocity, separation from other enemies, arena walls
    const acc = Math.min(1, dt * 8);
    this.vel.x += (tvx - this.vel.x) * acc; this.vel.z += (tvz - this.vel.z) * acc;
    for (const o of game.enemies) {
      if (o === this || o.dead) continue;
      const dx = this.pos.x - o.pos.x, dz = this.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = this.radius + o.radius;
      if (d < min && d > 0.001) { this.pos.x += (dx / d) * (min - d) * 0.5; this.pos.z += (dz / d) * (min - d) * 0.5; }
    }
    // don't walk through the player either
    const pdx = this.pos.x - P.pos.x, pdz = this.pos.z - P.pos.z, pd = Math.hypot(pdx, pdz), pmin = this.radius + 0.4;
    if (pd < pmin && pd > 0.001 && !this.cfg.flying) { this.pos.x += (pdx / pd) * (pmin - pd); this.pos.z += (pdz / pd) * (pmin - pd); }
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, ARENA.minX - 1, ARENA.maxX + 1);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, ARENA.minZ - 1, ARENA.maxZ + 0.5);
    this.pos.y = this.cfg.flying && this.state !== 'dead' ? 2.2 + Math.sin(this.time * 2) * 0.3 : Math.max(0, this.pos.y - dt * 6);
    this.ch.root.rotation.y = this.facing;
    this.ch.shadow.position.y = 0.03 - this.pos.y;
    animate(this.ch, anim, this.time, k, 1);
  }

  forward() { return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)); }
  releaseToken(game) { if (this.tokened) { this.tokened = false; game.attackTokens++; } }
  releaseIfStuck() { /* tokens are always returned on recover/hit/death */ }

  doAttack(game) {
    const c = this.cfg;
    if (c.ranged) {
      // wind arrow aimed slightly ahead of where the player is running
      const from = this.pos.clone().setY(this.pos.y + 1.3);
      const aim = game.player.pos.clone().addScaledVector(game.player.vel, 0.35).setY(1.1);
      game.spawnProjectile({ from, to: aim, speed: 10, dmg: c.dmg, radius: 0.35, color: 0x80ffc0, owner: 'enemy' });
      game.audio.sfx('arrow');
      return;
    }
    if (c.aoe) { // ground slam: hits everything around + shakes the world
      game.shake(0.5); game.audio.sfx('slam');
      game.disturb.add(this.pos.clone(), 1.4, c.aoe + 1.5, 0.9);
      game.fx.ring(this.pos.clone(), c.aoe, 0xff7a1a);
      game.hitArea(this.pos, c.aoe, c.dmg, this);
      return;
    }
    // normal melee: hit the player or the aarti if in front and in range
    const goal = this.goal(game);
    if (goal.distanceTo(this.pos) < c.range + 0.5) {
      if (this.target && this.target.hp > 0 && goal === this.target.pos) game.damageAarti(c.dmg);
      else game.player.takeHit(c.dmg, this.pos, game);
    }
    game.audio.sfx('claw');
  }
}

// =================================================================== Bosses ==
// Each boss = big Enemy + a list of attack patterns that change by phase
// (phase 1 > 66% hp, phase 2 > 33%, phase 3 below). Patterns are chosen at
// random from the current phase's list, after a cooldown.
export const BOSSES = {
  andhvir:   { name: 'Andhvir — Andhkaar ka Senapati', hp: 650, speed: 2.6, radius: 1.3, armor: 0.9 },
  shilaasur: { name: 'Shilaasur — Pashan Samrat',       hp: 950, speed: 1.9, radius: 1.5, armor: 0.7 },
  tamasur:   { name: 'Tamasur — Tamas ka Raja',          hp: 1300, speed: 2.8, radius: 1.3, armor: 0.85 },
  // ---- v2 bosses: each is a shard of Tamasur's broken crown that took a body ----
  vanrakshas:{ name: 'Vanrakshas — Van ka Bhatka Rakshak', hp: 1100, speed: 2.4, radius: 1.4, armor: 0.75 },
  grahanasur:{ name: 'Grahanasur — Grahan ka Asur',       hp: 1250, speed: 2.9, radius: 1.3, armor: 0.85 },
  jalakshas: { name: 'Jalakshas — Daldal ka Asur',        hp: 1350, speed: 3.0, radius: 1.3, armor: 0.8 },
  marukaal:  { name: 'Marukaal — Ret ka Kaal',            hp: 1450, speed: 2.2, radius: 1.5, armor: 0.7 },
  himdaitya: { name: 'Himdaitya — Barf ka Daitya',        hp: 1600, speed: 2.0, radius: 1.6, armor: 0.6 },
  mahatamas: { name: 'Mahatamas — Tamasur ka Asli Roop',  hp: 2400, speed: 3.0, radius: 1.4, armor: 0.8 },
};

// ring/shockwave colour per boss (matches its eye/crack glow)
const BOSS_FX = { shilaasur: 0x40d0ff, vanrakshas: 0x60ff60, grahanasur: 0xff7020, jalakshas: 0x30e0c0, marukaal: 0xffc040, himdaitya: 0x9ad8ff, mahatamas: 0xc040ff };

export class Boss extends Enemy {
  constructor(kind, pos, game) {
    super(kind, pos, game);
    this.isBoss = true; this.kind = kind;
    const B = BOSSES[kind];
    this.cfg = { ...this.cfg, ...B, dmg: 0, range: 2.5, orbs: 40, poise: true };
    this.maxHp = this.hp = Math.round(B.hp * game.diff.enemyHp);
    this.phase = 1; this.cool = 2; this.pattern = null;
    this.stateDur = 1.6; // dramatic slow spawn
  }

  get radius() { return this.cfg.radius; }

  damage(amount, kind, fromPos, game) {
    const d = super.damage(amount, kind, fromPos, game);
    const frac = this.hp / this.maxHp;
    const newPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (newPhase > this.phase && !this.dead) { this.phase = newPhase; game.onBossPhase(this); }
    return d;
  }

  patterns() {
    const P = {
      andhvir: [['charge', 'slam', 'sweep'], ['charge', 'slam', 'summon', 'sweep'], ['charge2', 'slam', 'summon', 'charge']],
      shilaasur: [['rock', 'quake', 'sweep'], ['rock3', 'quake', 'summon', 'sweep'], ['rock3', 'quake2', 'summon', 'quake']],
      tamasur: [['blink', 'orbs', 'sweep'], ['blink', 'orbs2', 'summon', 'blink'], ['blink', 'orbs2', 'void', 'summon', 'orbs2']],
      // v2: new mixes of the SAME attack patterns → new fights without new animation code
      vanrakshas: [['charge', 'rock', 'sweep'], ['charge', 'rock3', 'summon', 'slam'], ['charge2', 'rock3', 'quake', 'summon']],
      grahanasur: [['orbs', 'blink', 'slam'], ['orbs2', 'blink', 'summon', 'sweep'], ['orbs2', 'void', 'blink', 'charge2']],
      jalakshas:  [['blink', 'charge', 'sweep'], ['blink', 'charge2', 'orbs', 'summon'], ['blink', 'charge2', 'orbs2', 'summon', 'sweep']],
      marukaal:   [['quake', 'sweep', 'rock'], ['quake2', 'rock3', 'summon', 'sweep'], ['quake2', 'rock3', 'charge2', 'summon']],
      himdaitya:  [['slam', 'rock', 'charge'], ['quake', 'rock3', 'summon', 'slam'], ['quake2', 'rock3', 'charge2', 'summon', 'slam']],
      mahatamas:  [['blink', 'orbs2', 'charge', 'quake'], ['blink', 'orbs2', 'rock3', 'summon', 'sweep'], ['void', 'blink', 'orbs2', 'quake2', 'charge2', 'summon']],
    };
    return P[this.kind][this.phase - 1];
  }

  update(dt, game) {
    if (this.state === 'spawn' || this.state === 'dead') return super.update(dt, game);
    this.time += dt; this.stateT += dt;
    this.ch.flash = Math.max(0, this.ch.flash - dt * 5);
    const P = game.player, k = this.stateDur ? Math.min(1, this.stateT / this.stateDur) : 0;
    const to = tmp.subVectors(P.pos, this.pos).setY(0), dist = to.length(), dir = to.clone().normalize();
    let tvx = 0, tvz = 0, anim = 'idle';
    const rage = 1 + (this.phase - 1) * 0.2;

    if (this.state === 'chase' || this.state === 'hit') {
      this.cool -= dt * rage;
      this.facing = Math.atan2(dir.x, dir.z);
      if (dist > 3) { tvx = dir.x * this.cfg.speed * rage; tvz = dir.z * this.cfg.speed * rage; anim = 'run'; }
      if (this.cool <= 0) {
        const list = this.patterns();
        this.pattern = list[Math.floor(Math.random() * list.length)];
        if (this.pattern === 'sweep' && dist > 4.5) this.pattern = list[0];
        this.setState('windup', this.pattern.startsWith('charge') ? 0.9 : this.pattern === 'blink' ? 0.5 : 1.0);
        game.audio.sfx('roar');
      }
    } else if (this.state === 'windup') {
      anim = 'windup'; this.ch.flash = Math.max(this.ch.flash, 0.3 + 0.3 * Math.sin(this.time * 25));
      if (!this.pattern.startsWith('charge')) this.facing = Math.atan2(dir.x, dir.z);
      else this.facing += (Math.atan2(dir.x, dir.z) - this.facing) * Math.min(1, dt * 3); // lock aim slowly → dodgeable
      if (k >= 1) this.execute(game);
    } else if (this.state === 'charging') {
      // Andhvir's blind charge: runs straight until it hits the player or a wall
      anim = 'run'; const f = this.forward(); tvx = f.x * 15; tvz = f.z * 15;
      if (!this.chargeHit && this.pos.distanceTo(P.pos) < this.radius + 0.7) { this.chargeHit = true; P.takeHit(22, this.pos, game); }
      const hitWall = this.pos.x <= ARENA.minX - 0.5 || this.pos.x >= ARENA.maxX + 0.5 || this.pos.z <= ARENA.minZ - 0.5 || this.pos.z >= ARENA.maxZ;
      if (k >= 1 || hitWall) {
        if (hitWall) { game.shake(0.6); game.audio.sfx('slam'); game.disturb.add(this.pos.clone().setY(1), 1.5, 4, 1); this.setState('stunned', 1.6); game.toast('Andhvir deewar se takraya — abhi maaro!'); }
        else if (this.chargesLeft > 0) { this.chargesLeft--; this.facing = Math.atan2(dir.x, dir.z); this.setState('windup', 0.45); this.pattern = 'charge'; }
        else this.setState('recover', 0.8);
      }
    } else if (this.state === 'stunned') {
      anim = 'hit'; if (k >= 1) this.setState('recover', 0.3);
    } else if (this.state === 'strike') {
      anim = 'strike'; if (k >= 1) this.setState('recover', 0.9 / rage);
    } else if (this.state === 'recover') {
      anim = 'idle'; if (k >= 1) { this.cool = (2.2 - this.phase * 0.35) * (0.7 + Math.random() * 0.6); this.setState('chase'); }
    }
    const acc = Math.min(1, dt * 6);
    this.vel.x += (tvx - this.vel.x) * acc; this.vel.z += (tvz - this.vel.z) * acc;
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, ARENA.minX - 0.5, ARENA.maxX + 0.5);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, ARENA.minZ - 0.5, ARENA.maxZ);
    // push the player out of the boss body
    const pdx = P.pos.x - this.pos.x, pdz = P.pos.z - this.pos.z, pd = Math.hypot(pdx, pdz), pmin = this.radius + 0.4;
    if (pd < pmin && pd > 0.001 && P.pos.y < 1) { P.pos.x = this.pos.x + (pdx / pd) * pmin; P.pos.z = this.pos.z + (pdz / pd) * pmin; }
    this.ch.root.rotation.y = this.facing;
    animate(this.ch, anim, this.time, k, 1);
  }

  // the actual attack after the wind-up telegraph
  execute(game) {
    const P = game.player, p = this.pattern;
    const toP = P.pos.clone().sub(this.pos).setY(0);
    switch (p) {
      case 'charge': case 'charge2':
        this.chargeHit = false; this.chargesLeft = p === 'charge2' ? 2 : 0;
        this.setState('charging', 1.1); game.audio.sfx('whoosh'); return;
      case 'slam': case 'quake': case 'quake2': {
        game.shake(0.7); game.audio.sfx('slam');
        game.hitArea(this.pos, 3.2, 20, this);
        game.disturb.add(this.pos.clone(), 2, 6, 1.2);
        game.fx.ring(this.pos.clone(), 3.2, (BOSS_FX[this.kind] || 0xff5020));
        // expanding shockwave ring — jump or dodge through it!
        if (p !== 'slam' || this.phase >= 2) game.spawnShockwave(this.pos.clone(), p === 'quake2' ? 2 : 1, (BOSS_FX[this.kind] || 0xff5020));
        break;
      }
      case 'sweep':
        if (toP.length() < 4.2) P.takeHit(18, this.pos, game);
        game.fx.ring(this.pos.clone().setY(1), 4, 0xffffff); game.audio.sfx('swing2');
        break;
      case 'rock': case 'rock3': {
        const n = p === 'rock3' ? 3 : 1;
        for (let i = 0; i < n; i++) {
          const spread = (i - (n - 1) / 2) * 2.5;
          const side = new THREE.Vector3(-toP.z, 0, toP.x).normalize().multiplyScalar(spread);
          game.spawnProjectile({ from: this.pos.clone().setY(4), to: P.pos.clone().add(side), speed: 9, dmg: 20, radius: 0.8, color: 0x8a8070, owner: 'enemy', arc: true, big: true });
        }
        game.audio.sfx('throw');
        break;
      }
      case 'blink': {
        // Tamasur vanishes into smoke and appears behind the player, then slashes
        game.fx.smokePuff(this.pos.clone().setY(1.5), 0x400040, 60);
        game.disturb.add(this.pos.clone().setY(1), 1.2, 3, 0.8);
        const behind = P.forward().multiplyScalar(-2.2);
        this.pos.set(THREE.MathUtils.clamp(P.pos.x + behind.x, ARENA.minX, ARENA.maxX), 0, THREE.MathUtils.clamp(P.pos.z + behind.z, ARENA.minZ, ARENA.maxZ));
        game.fx.smokePuff(this.pos.clone().setY(1.5), 0x400040, 60);
        this.facing = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
        this.pattern = 'sweep'; this.setState('windup', 0.55); game.audio.sfx('blink');
        return;
      }
      case 'orbs': case 'orbs2': {
        const n = p === 'orbs2' ? 8 : 5;
        for (let i = 0; i < n; i++) {
          const a = this.facing + (i - (n - 1) / 2) * 0.28;
          const to = this.pos.clone().add(new THREE.Vector3(Math.sin(a) * 20, 1, Math.cos(a) * 20));
          game.spawnProjectile({ from: this.pos.clone().setY(2.5), to, speed: 7, dmg: 12, radius: 0.45, color: 0xff30c0, owner: 'enemy', homing: p === 'orbs2' ? 0.8 : 0.3 });
        }
        game.audio.sfx('orb');
        break;
      }
      case 'summon': {
        const POOLS = { andhvir: ['bhoot'], shilaasur: ['rakshas', 'bhoot'], vanrakshas: ['bhoot', 'rakshas'], grahanasur: ['agnipishach', 'bhoot'],
          jalakshas: ['jalbhoot', 'jalbhoot'], marukaal: ['rakshas', 'agnipishach'], himdaitya: ['himrakshas', 'jalbhoot'], mahatamas: ['jalbhoot', 'agnipishach', 'himrakshas'] };
        const pool = POOLS[this.kind] || ['bhoot', 'pishach', 'rakshas'];
        const n = this.kind === 'tamasur' || this.kind === 'mahatamas' ? 3 : 2;
        for (let i = 0; i < n; i++) game.spawnEnemy(pool[Math.floor(Math.random() * pool.length)]);
        game.toast(`${BOSSES[this.kind].name.split(' —')[0]} ne sena bulayi!`);
        break;
      }
      case 'void':
        // the whole world melts into darkness for a few seconds while orbs rain
        game.voidPulse(4);
        for (let i = 0; i < 6; i++) setTimeout(() => !this.dead && game.spawnProjectile({ from: new THREE.Vector3((Math.random() - 0.5) * 20, 9, (Math.random() - 0.5) * 8), to: game.player.pos.clone(), speed: 8, dmg: 10, radius: 0.5, color: 0xa020ff, owner: 'enemy' }), i * 350);
        break;
    }
    this.setState('strike', 0.5);
  }
}

// ============================================================== Projectiles ==
export class Projectile {
  constructor(o, scene) {
    this.o = o;
    this.pos = o.from.clone();
    const dir = o.to.clone().sub(o.from);
    if (o.arc) {
      // lobbed rock: solve a simple ballistic arc that lands on the target
      const flat = Math.hypot(dir.x, dir.z), T = Math.max(0.6, flat / o.speed);
      this.vel = new THREE.Vector3(dir.x / T, (dir.y + 0.5 * 18 * T * T) / T, dir.z / T);
    } else this.vel = dir.normalize().multiplyScalar(o.speed);
    this.life = 5; this.dead = false;
    const geo = o.big ? new THREE.DodecahedronGeometry(o.radius, 0) : new THREE.SphereGeometry(o.radius, 10, 8);
    const mat = o.big ? new THREE.MeshStandardMaterial({ color: o.color, flatShading: true, roughness: 0.9 }) : new THREE.MeshBasicMaterial({ color: o.color });
    this.mesh = new THREE.Mesh(geo, mat);
    if (!o.big) { const glow = new THREE.Mesh(new THREE.SphereGeometry(o.radius * 1.9, 10, 8), new THREE.MeshBasicMaterial({ color: o.color, transparent: true, opacity: 0.25, depthWrite: false })); this.mesh.add(glow); }
    this.mesh.position.copy(this.pos); scene.add(this.mesh);
    this.hitSet = new Set();
  }
  update(dt, game) {
    const o = this.o;
    if (o.homing && o.owner === 'enemy') {
      const want = game.player.pos.clone().setY(1).sub(this.pos).normalize().multiplyScalar(o.speed);
      this.vel.lerp(want, Math.min(1, dt * o.homing));
    }
    if (o.arc) this.vel.y -= 18 * dt;
    this.pos.addScaledVector(this.vel, dt);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.x += dt * 5; this.mesh.rotation.y += dt * 3;
    this.life -= dt;
    if (o.owner === 'enemy') {
      const P = game.player;
      if (this.pos.distanceTo(P.pos.clone().setY(1)) < o.radius + 0.5) { P.takeHit(o.dmg, this.pos, game); this.kill(game); return; }
    } else {
      // player's Jyoti Astra: pierces through every enemy in its path
      for (const e of game.enemies) {
        if (e.dead || this.hitSet.has(e)) continue;
        if (this.pos.distanceTo(e.pos.clone().setY(1)) < o.radius + e.radius + 0.4) { this.hitSet.add(e); game.damageEnemy(e, o.dmg, 'special', this.pos); }
      }
      game.disturb.add(this.pos, 0.5, 2.2, 0.35);
    }
    if (this.pos.y <= 0.2 || this.life <= 0 || Math.abs(this.pos.x) > 30 || this.pos.z > 15 || this.pos.z < -30) {
      if (o.arc && this.pos.y <= 0.2) { game.hitArea(this.pos, 1.8, o.dmg, null); game.fx.ring(this.pos.clone(), 1.8, 0xc0b090); game.shake(0.3); game.audio.sfx('slam'); game.disturb.add(this.pos.clone(), 1, 3, 0.8); }
      this.kill(game);
    }
  }
  kill(game) { this.dead = true; game.scene.remove(this.mesh); game.fx.sparks(this.pos, this.o.color, 14); }
}

// ================================================================ Shockwave ==
// an expanding ring along the ground; damages the player when the ring's edge
// passes under them — unless they are in the air (jump) or dodging.
export class Shockwave {
  constructor(center, rings, color, scene) {
    this.c = center; this.r = 0.5; this.speed = 7; this.max = 14; this.dead = false; this.hit = false;
    this.rings = rings; this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.copy(center).setY(0.08); scene.add(this.mesh);
  }
  update(dt, game) {
    this.r += this.speed * dt;
    this.mesh.scale.setScalar(this.r); this.mesh.material.opacity = 0.85 * (1 - this.r / this.max);
    const P = game.player, d = Math.hypot(P.pos.x - this.c.x, P.pos.z - this.c.z);
    if (!this.hit && Math.abs(d - this.r) < 0.45 && P.pos.y < 0.35) { this.hit = true; P.takeHit(14, this.c, game); }
    game.disturb.add(new THREE.Vector3(this.c.x + this.r, 0, this.c.z), 0.3, 1.5, 0.1);
    if (this.r >= this.max) {
      if (--this.rings > 0) { this.r = 0.5; this.hit = false; }
      else { this.dead = true; game.scene.remove(this.mesh); }
    }
  }
}
