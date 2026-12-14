// =============================================================================
// game.js — the conductor: scene loading, the game loop, mission director,
//           combat rules, camera, and the bridge between 3D world and UI.
// WHY: Every other file does ONE job (paint, cloud, player, enemies, fx, ui).
//      This file decides WHEN each runs and how they talk to each other.
// FLOW: main.js → new Game() → menu → startMission(i)
//       → loadScene(preset) [painter → pointcloud]
//       → Director runs mission steps → win/lose → shop → next mission
// =============================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { paintScene } from '../scene/painter.js';
import { buildCloud, Disturbances } from '../scene/pointcloud.js';
import { PRESETS, PHOTO_GROUND } from '../scene/presets.js';
import { photoToDepth, loadSceneArt } from '../scene/depthAI.js';
import { Player, ARENA } from './player.js';
import { Enemy, Boss, BOSSES, Projectile, Shockwave } from './enemies.js';
import { FX } from './fx.js';
import { MISSIONS, STORY_INTRO, ENDING, yatraWave } from './missions.js';
import { UI } from '../ui/ui.js';
import { Input } from '../core/input.js';
import { Audio } from '../core/audio.js';
import { Save } from '../core/save.js';

const QUALITY = { low: [480, 270], medium: [800, 450], high: [1120, 630] };
const DIFF = {
  easy:   { enemyHp: 0.75, dmgTaken: 0.6, enemySpeed: 0.9, windup: 1.25, tokens: 2, orbMul: 1 },
  normal: { enemyHp: 1.0,  dmgTaken: 1.0, enemySpeed: 1.0, windup: 1.0,  tokens: 3, orbMul: 1 },
  hard:   { enemyHp: 1.45, dmgTaken: 1.5, enemySpeed: 1.15, windup: 0.8, tokens: 4, orbMul: 1.6 },
};
// narrower lens = fighters look bigger against the painted world (Raji-like framing)
const CAM_FOV = 36, CAM_POS = new THREE.Vector3(0, 7, 19), CAM_LOOK = new THREE.Vector3(0, 1.2, -3);

export class Game {
  constructor(container) {
    // ---------- renderer / scene / camera ----------
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    // PERF (v1.1.1): render scale — 1.0 = one canvas pixel per screen pixel. Earlier we used up to 1.5×
    // (2.25× more pixels to fill) which killed laptops. The point-cloud is "pixel art" anyway, so we
    // render at ≤1× and let the AutoScaler (see frame()) drop it further if FPS falls below target.
    this.renderScale = Math.min(devicePixelRatio, 1);
    this.renderer.setPixelRatio(this.renderScale);
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAM_FOV, innerWidth / innerHeight, 0.1, 400);
    this.camera.position.copy(CAM_POS); this.camera.lookAt(CAM_LOOK);
    // lights only affect the characters (the point cloud already has baked colour)
    this.hemi = new THREE.HemisphereLight(0x8a7aff, 0x2a1a10, 1.1); this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xffe0c0, 1.6); this.moon.position.set(-6, 12, 4); this.scene.add(this.moon);
    this.rim = new THREE.DirectionalLight(0xff8040, 0.9); this.rim.position.set(4, 3, -8); this.scene.add(this.rim);
    this.lampLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xff9030, 0, 7, 1.6); this.scene.add(l); return l; });
    // ---------- realism: real-time shadows on an invisible "shadow catcher" floor ----------
    // WHY: the point-cloud ground can't receive shadows, so a transparent plane that ONLY
    // draws shadows sits on y=0; characters cast soft moon shadows onto the painted ground.
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; // PERF: PCFSoft = 4× more shadow samples per pixel
    this.moon.castShadow = true; this.moon.shadow.mapSize.set(1024, 1024); // PERF: 1024 is plenty for 15 m arena
    Object.assign(this.moon.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 50 });
    this.moon.shadow.bias = -0.0005; this.moon.shadow.radius = 4;
    this.moon.target.position.set(0, 0, 0); this.scene.add(this.moon.target);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShadowMaterial({ opacity: 0.55 }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.012; catcher.receiveShadow = true; this.scene.add(catcher);
    // ---------- cinematic look: filmic tone mapping + bloom so flames, eyes and Jyoti glow ----------
    this.renderer.toneMapping = THREE.NoToneMapping; // keep the painted art's colours exact
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.45, 0.82);
    // PERF: bloom is a blur — nobody can tell if it is computed at half size, but the GPU saves ~75%.
    // composer.setSize() calls bloom.setSize(fullW, fullH), so we wrap it to always halve.
    const bloomSetSize = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w, h) => bloomSetSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    // ---------- systems ----------
    this.save = new Save();
    this.input = new Input(this.renderer.domElement);
    this.audio = new Audio();
    this.fx = new FX(this.scene);
    this.disturb = new Disturbances();
    this.ui = new UI(this.actions());
    this.clock = new THREE.Clock();
    this.mode = 'menu';           // menu | play | paused | result
    this.enemies = []; this.projectiles = []; this.waves = []; this.deepaks = []; this.persist = [];
    this.attackTokens = 3; this.hitStop = 0; this.shakeAmt = 0; this.timeScale = 1;
    this.fpsAvg = 60; this.cloud = null; this.player = null;
    // ---------- PERF: AutoScaler state ----------
    // WHY: one fixed setting can't fit every PC (RTX desktop vs AMD iGPU laptop vs software GL).
    // WHAT: frame() counts real frames per second; if the game stays below 50 FPS it steps the
    //       render scale down, then turns off bloom, then shadows. If it has headroom it steps back up.
    this.perf = { frames: 0, acc: 0, lowFor: 0, highFor: 0, level: 0 };
    this.gpuName = this.detectGPU();
    this.applySettings();
    addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play') this.pause(); });
    this.ui.hudVisible(false);
  }

  // ======================================================================
  // UI actions (buttons call these by name)
  // ======================================================================
  actions() {
    return {
      sfx: (n) => { this.audio.init(); this.audio.sfx(n); },
      continue: () => this.startMission(Math.min(this.save.data.unlocked, MISSIONS.length) - 1, true),
      missions: () => { this.back = 'menu'; this.ui.missions(this.save.data, MISSIONS); },
      startMission: (v) => this.startMission(+v, true),
      yatra: () => this.startYatra(),
      photo: () => { this.back = 'menu'; this.ui.photoPicker(); },
      photoChosen: (f) => this.startPhoto(f),
      shop: () => { this.backFromShop = this.mode === 'result' ? 'result' : 'menu'; this.ui.shop(this.save.data, this.cost); },
      buy: (k) => this.buy(k),
      settings: () => { this.backFromSettings = this.mode; this.ui.settings(this.save.data.settings); },
      set: (v) => { const [k, raw] = v.split(':'); this.save.data.settings[k] = raw === 'true' ? true : raw === 'false' ? false : raw; this.save.write(); this.applySettings(); this.ui.settings(this.save.data.settings); },
      volume: (k, val) => { this.save.data.settings[k] = val; this.save.write(); this.applySettings(); },
      controls: () => this.ui.controls(),
      credits: () => this.ui.credits(),
      back: () => this.goBack(),
      resume: () => this.resume(),
      restart: () => this.restart(),
      toMenu: () => this.toMenu(),
      next: () => this.nextAfterResult(),
      quit: () => { try { window.close(); } catch (e) { /* browsers may block */ } this.ui.toast('Window band karne ke liye Alt+F4 / tab band karein'); },
    };
  }
  goBack() {
    if (this.mode === 'paused') return this.ui.pause();
    if (this.mode === 'result' && this.lastResult) return this.ui.result(...this.lastResult);
    this.ui.menu(this.save.data);
  }
  cost = (key, lvl) => [30, 60, 110, 180, 260][lvl] ?? 9999;
  buy(k) {
    const S = this.save.data, c = this.cost(k, S.upgrades[k]);
    if (S.orbs >= c && S.upgrades[k] < 5) { S.orbs -= c; S.upgrades[k]++; this.save.write(); this.audio.sfx('heal'); }
    this.ui.shop(S, this.cost);
  }
  applySettings() {
    const s = this.save.data.settings;
    this.audio.vol = { master: s.master, music: s.music, sfx: s.sfx }; this.audio.applyVolume();
    this.diff = DIFF[s.difficulty] || DIFF.normal;
    this.applyGraphics();
  }

  // detectGPU(): read which GPU the browser/Electron is actually using.
  // WHY: on Linux, Electron/snap sometimes falls back to SOFTWARE rendering (SwiftShader / llvmpipe)
  //      = the CPU draws every pixel → 5–15 FPS. If we see that, start in the lightest mode at once.
  detectGPU() {
    try {
      const gl = this.renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
      console.info('[perf] GPU:', name);
      if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) {
        this.softwareGL = true;
        this.renderScale = 0.6; this.perf.level = 3;  // straight to: low res, no bloom, no shadows
        if (this.save.data.settings.quality !== 'low') { this.save.data.settings.quality = 'low'; this.save.write(); }
        setTimeout(() => this.ui.toast('GPU nahi mila (software rendering) — halki graphics chalu ki', 5000), 1500);
      }
      return name;
    } catch { return 'unknown'; }
  }

  // applyGraphics(): turn the current perf level + quality setting into renderer switches.
  //   level 0: full   · level 1: lower res   · level 2: + no bloom   · level 3: + no shadows
  //   quality "low" always means no bloom + no shadows (old/weak PCs)
  applyGraphics() {
    const low = this.save.data.settings.quality === 'low';
    const lvl = this.perf.level;
    this.bloom.enabled = !low && lvl < 2;
    const shadows = !low && lvl < 3;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows; this.moon.castShadow = shadows;
      // materials compiled with/without shadow code must recompile after the switch
      this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    }
    this.renderer.setPixelRatio(this.renderScale);
    this.resize();
  }

  // autoScale(): called every frame with real dt. Measures FPS over 1-second windows.
  autoScale(rawDt) {
    const P = this.perf; P.frames++; P.acc += rawDt;
    if (P.acc < 1) return;
    const fps = P.frames / P.acc; P.frames = 0; P.acc = 0; this.fpsReal = fps;
    if (this.mode !== 'play') { P.lowFor = P.highFor = 0; return; }   // only judge during real gameplay
    if (fps < 50) { P.lowFor++; P.highFor = 0; } else if (fps > 58) { P.highFor++; P.lowFor = 0; } else { P.lowFor = P.highFor = 0; }
    if (P.lowFor >= 2) {                       // 2 seconds below 50 FPS → go lighter
      P.lowFor = 0;
      if (this.renderScale > 0.62) { this.renderScale = Math.max(0.6, +(this.renderScale - 0.1).toFixed(2)); P.level = Math.max(P.level, 1); }
      else if (P.level < 3) P.level++;
      this.applyGraphics();
      console.info(`[perf] ${fps.toFixed(0)} FPS → scale ${this.renderScale}, level ${P.level}`);
    } else if (P.highFor >= 8) {               // 8 seconds of headroom → try a bit sharper again
      P.highFor = 0;
      const maxScale = this.softwareGL ? 0.6 : Math.min(devicePixelRatio, 1);
      if (P.level >= 2 && !this.softwareGL) P.level--;
      else if (this.renderScale < maxScale) this.renderScale = Math.min(maxScale, +(this.renderScale + 0.1).toFixed(2));
      else return;
      this.applyGraphics();
    }
  }

  // ======================================================================
  // SCENE LOADING: preset (or photo) → painter → point cloud
  // ======================================================================
  cameraRig() {
    // painting camera = the fixed game camera, slightly wider so parallax never shows edges
    const cam = this.camera.clone(); cam.position.copy(CAM_POS); cam.lookAt(CAM_LOOK); cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    const aspect = Math.max(innerWidth / innerHeight, 16 / 9) * 1.12;
    return { pos: [CAM_POS.x, CAM_POS.y, CAM_POS.z], right: [e[0], e[1], e[2]], up: [e[4], e[5], e[6]], fwd: [-e[8], -e[9], -e[10]], tanHalf: Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2)) * 1.1, aspect };
  }

  async loadScene(preset, photo = null) {
    this.ui.loading(true, `${preset.name} ban raha hai…`);
    await new Promise((r) => setTimeout(r, 30)); // let the loading screen paint first
    if (this.cloud) { this.scene.remove(this.cloud); this.cloud.geometry.dispose(); this.cloud.material.dispose(); this.cloud = null; }
    const [W, H] = QUALITY[this.save.data.settings.quality] || QUALITY.medium;
    const t0 = performance.now();
    // story scenes with painted art: load image + depth map from public/scenes/
    if (!photo && preset.art) {
      try { photo = await loadSceneArt(`./scenes/${preset.art}.jpg`, `./scenes/${preset.art}-depth.png`, W, H); }
      catch (e) { console.warn('[scene] art missing, falling back to procedural painter', e); photo = null; }
    }
    const data = paintScene(preset, this.cameraRig(), W, H, photo);
    this.cloud = buildCloud(data, this.pixelSize(H));
    this.cloudH = H;
    this.scene.add(this.cloud);
    this.preset = preset;
    this.scene.background = new THREE.Color().setRGB(...preset.sky.top, THREE.SRGBColorSpace);
    this.fx.setAmbient(preset.ambient);
    this.audio.setMood(preset === PRESETS.tamaslok);
    this.pointCount = data.count;
    console.info(`[scene] ${preset.name}: ${data.count.toLocaleString()} points in ${(performance.now() - t0).toFixed(0)} ms`);
    // scene "forms" out of smoke
    this.dissolveT = 1; this.ui.loading(false);
  }
  // one painted pixel covers (canvasH·1.1/H) screen px; ×1.9 overlap: ground points near the camera are spread wider than 1 px, so squares need this much to leave no black gaps
  // Measured (holes.py): at render scale < 1 the points need a bit more overlap, so the factor grows as 1/√scale
  // (scale 1 → 1.9, 0.7 → 2.27, 0.6 → 2.45) — this keeps the ground gap-free at every AutoScaler step.
  pixelSize(H) { return (this.renderer.domElement.height / H) * 1.9 / Math.sqrt(Math.min(1, this.renderScale || 1)); }
  resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight); this.composer.setSize(innerWidth, innerHeight);
    if (this.cloud) this.cloud.material.uniforms.uPix.value = this.pixelSize(this.cloudH);
  }

  // ======================================================================
  // MODES
  // ======================================================================
  async showMenu() {
    this.mode = 'menu'; this.ui.hudVisible(false);
    if (!this.cloud || this.preset !== PRESETS.damodar) await this.loadScene(PRESETS.damodar);
    this.clearWorld();
    this.ui.menu(this.save.data);
  }
  toMenu() { this.audio.intensity = 0; this.lastResult = null; this.showMenu(); }

  clearWorld() {
    for (const e of this.enemies) this.scene.remove(e.ch.root);
    for (const p of this.projectiles) p.kill ? this.scene.remove(p.mesh) : 0;
    for (const w of this.waves) this.scene.remove(w.mesh);
    for (const d of this.deepaks) this.scene.remove(d.mesh);
    if (this.aarti) this.scene.remove(this.aarti.mesh);
    if (this.player) this.scene.remove(this.player.ch.root);
    this.enemies = []; this.projectiles = []; this.waves = []; this.deepaks = []; this.persist = [];
    this.aarti = null; this.player = null; this.boss = null; this.fx.clear();
    this.lampLights.forEach((l) => (l.intensity = 0));
  }

  async startMission(i, withStory) {
    this.audio.init();
    this.missionIndex = i; this.yatra = false; this.photoMode = false;
    const M = MISSIONS[i];
    const go = async () => {
      await this.loadScene(PRESETS[M.scene]);
      this.beginRun(M.steps.slice(), `${M.id}. ${M.title}`, M.place);
    };
    const slides = (i === 0 ? STORY_INTRO : []).concat(M.story ? [{ img: `scenes/${PRESETS[M.scene].art}.jpg`, ...M.story }] : []);
    this.mode = 'story';
    if (withStory && slides.length) this.ui.story(slides, go); else go();
  }

  async startYatra(preset = null) {
    this.audio.init(); this.ui.hide();
    this.yatra = true; this.photoMode = !!preset; this.yatraN = 0; this.score = 0;
    if (!preset) { const keys = Object.keys(PRESETS); preset = PRESETS[keys[Math.floor(Math.random() * keys.length)]]; }
    await this.loadScene(preset, this.photoData || null);
    this.beginRun([yatraWave(0)], 'Tirtha Yatra', preset.name);
  }

  async startPhoto(file) {
    this.audio.init(); this.ui.hide();
    this.ui.loading(true, 'Photo padh rahe hain…');
    try {
      const [W, H] = QUALITY[this.save.data.settings.quality] || QUALITY.medium;
      this.photoData = await photoToDepth(file, W, H, (t) => this.ui.loading(true, t));
      if (!this.photoData.usedAI) this.ui.toast('AI model load nahi hua (internet?) — simple depth use hui');
      await this.startYatra(PHOTO_GROUND);
    } catch (e) {
      console.error(e); this.ui.loading(false); this.ui.toast('Photo load nahi hui: ' + e.message); this.ui.photoPicker();
    }
    this.photoData = null;
  }

  beginRun(steps, title, place) {
    this.clearWorld();
    this.ui.hide();
    this.player = new Player(this.save.data.upgrades);
    this.player.pos.set(0, 0, 3);
    this.scene.add(this.player.ch.root);
    this.steps = steps; this.stepIdx = -1; this.step = null;
    this.runStats = { time: 0, dmgTaken: 0, kills: 0, orbs: 0 };
    this.attackTokens = this.diff.tokens;
    this.hpScale = 1;
    this.mode = 'play'; this.ui.hudVisible(true);
    this.ui.banner(title, place);
    this.audio.intensity = 0.3;
    this.nextStep();
  }

  restart() {
    this.ui.hide();
    if (this.yatra) return this.photoMode ? this.toMenu() : this.startYatra();
    this.startMission(this.missionIndex, false);
  }
  pause() { if (this.mode !== 'play') return; this.mode = 'paused'; this.ui.pause(); }
  resume() { if (this.mode !== 'paused') return; this.ui.hide(); this.mode = 'play'; this.clock.getDelta(); }

  // ======================================================================
  // DIRECTOR — runs the objective steps of the current mission
  // ======================================================================
  nextStep() {
    this.stepIdx++;
    if (this.yatra && this.stepIdx >= this.steps.length) {
      this.yatraN++; this.score += 100 * this.yatraN; this.hpScale = 1 + this.yatraN * 0.06;
      this.steps.push(yatraWave(this.yatraN));
      this.ui.banner(`Lehar ${this.yatraN + 1}`, `Score ${this.score}`);
    }
    if (this.stepIdx >= this.steps.length) return this.missionComplete();
    const s = (this.step = { ...this.steps[this.stepIdx], t: 0, spawned: 0, spawnT: 0, queue: [] });
    switch (s.type) {
      case 'hint': this.ui.toast(s.text, 5200); s.done = true; break;
      case 'tutorial': s.stage = 0; s.moved = 0; s.swings = 0; this.player.energy = 100; break;
      case 'wave':
        for (const [type, n] of s.enemies) for (let i = 0; i < n; i++) s.queue.push(type);
        s.queue.sort(() => Math.random() - 0.5);
        this.audio.intensity = 0.7; break;
      case 'deepak': this.placeDeepaks(s.count); this.audio.intensity = 0.6; break;
      case 'survive': this.audio.intensity = 0.8; break;
      case 'defend': this.placeAarti(s.aartiHp); this.audio.intensity = 0.85; break;
      case 'boss': {
        this.audio.intensity = 1;
        const b = new Boss(s.boss, new THREE.Vector3(0, 0, -2.5), this);
        this.enemies.push(b); this.scene.add(b.ch.root); this.boss = b;
        this.ui.banner(BOSSES[s.boss].name.split(' — ')[0], BOSSES[s.boss].name.split(' — ')[1]);
        this.shake(0.8); this.disturb.add(b.pos.clone().setY(2), 2.5, 9, 2.5); this.audio.sfx('roar');
        break;
      }
    }
  }

  objectiveText() {
    const s = this.step; if (!s) return '';
    const alive = this.enemies.filter((e) => !e.dead).length;
    switch (s.type) {
      case 'tutorial': return ['Chalo: W A S D', 'Koodo: Space', 'Dodge karo: Shift', 'Trishul se vaar: J ya Left-click (3 baar = combo)', 'Heavy vaar: L / Right-click dabaye rakho, phir chhodo', 'Jyoti Astra: Q (50 energy)'][s.stage] || '';
      case 'wave': return `${s.label} — ${alive + s.queue.length} baaki`;
      case 'deepak': { const lit = this.deepaks.filter((d) => d.lit).length; return `${s.label}: ${lit}/${s.count}`; }
      case 'survive': return `${s.label}: ${Math.max(0, Math.ceil(s.time - s.t))}s`;
      case 'defend': return `${s.label}: ${Math.max(0, Math.ceil(s.time - s.t))}s`;
      case 'boss': return this.boss && !this.boss.dead ? 'Boss ko haraao!' : '';
      default: return '';
    }
  }

  updateDirector(dt) {
    const s = this.step; if (!s) return;
    s.t += dt;
    const alive = this.enemies.filter((e) => !e.dead).length;
    const stream = (pool, every, maxAlive) => {
      s.spawnT -= dt;
      if (s.spawnT <= 0 && alive < maxAlive) { s.spawnT = every; this.spawnEnemy(pool[Math.floor(Math.random() * pool.length)]); }
    };
    switch (s.type) {
      case 'hint': if (s.t > 0.5) this.nextStep(); break;
      case 'tutorial': {
        const P = this.player, I = this.input;
        if (s.stage === 0) { s.moved += Math.hypot(P.vel.x, P.vel.z) * dt; if (s.moved > 5) this.tutNext(s); }
        else if (s.stage === 1 && !P.onGround) this.tutNext(s);
        else if (s.stage === 2 && P.state === 'dodge') this.tutNext(s);
        else if (s.stage === 3) { if (P.state === 'attack3') this.tutNext(s); }
        else if (s.stage === 4 && P.state === 'heavy') this.tutNext(s);
        else if (s.stage === 5 && P.state === 'cast') this.tutNext(s);
        else if (s.stage >= 6) this.nextStep();
        if (s.stage === 5 && P.energy < 50) P.energy = 100;
        void I; break;
      }
      case 'wave':
        s.spawnT -= dt;
        if (s.queue.length && s.spawnT <= 0 && alive < 7) { s.spawnT = 0.7; this.spawnEnemy(s.queue.shift()); }
        if (!s.queue.length && alive === 0 && s.t > 1) this.nextStep();
        break;
      case 'deepak': {
        if (this.deepaks.some((d) => !d.lit)) stream(s.pool, s.every, s.maxAlive);
        else if (alive === 0) { this.clearDeepakMeshes(false); this.nextStep(); }
        else if (!s.cleanup) { s.cleanup = true; this.ui.toast('Saare deepak jal gaye! Bache hue dushman haraao.'); }
        break;
      }
      case 'survive':
        if (s.t < s.time) stream(s.pool, s.every, s.maxAlive);
        else if (!s.purged) { s.purged = true; this.jyotiWave(); }
        else if (alive === 0) this.nextStep();
        break;
      case 'defend':
        if (s.t < s.time) stream(s.pool, s.every, s.maxAlive);
        else if (!s.purged) { s.purged = true; this.jyotiWave(); this.ui.toast('Aarti poori hui! 🔔'); this.audio.sfx('bell'); }
        else if (alive === 0) { this.scene.remove(this.aarti.mesh); this.aarti = null; this.nextStep(); }
        if (this.aarti && this.aarti.hp <= 0 && !s.failed) { s.failed = true; this.missionFailed('Aarti ki jyoti bujh gayi…'); }
        break;
      case 'boss':
        if (this.boss && this.boss.dead && !s.won) { s.won = true; s.wonT = s.t; this.jyotiWave(); this.audio.intensity = 0.2; }
        if (s.won && s.t - s.wonT > 2.5 && alive === 0) { this.boss = null; this.nextStep(); }
        break;
    }
  }
  tutNext(s) { s.stage++; this.audio.sfx('deepak'); this.fx.sparks(this.player.pos.clone().setY(1.5), 0xffc040, 25); }

  // a wave of light that dissolves every remaining enemy (end of survive/defend/boss)
  jyotiWave() {
    this.disturb.add(this.player.pos.clone().setY(1), 2.5, 14, 1.5);
    this.fx.ring(this.player.pos.clone(), 14, 0xffd060);
    for (const e of this.enemies) if (!e.dead) { e.hp = 0; e.die(this); }
    this.audio.sfx('jyoti');
  }

  // ---------------- deepaks (lamps to light) ----------------
  placeDeepaks(n) {
    this.clearDeepakMeshes(true);
    const spots = [];
    for (let i = 0; i < n; i++) {
      const x = -6 + (12 * (i + 0.5)) / n + (Math.random() - 0.5) * 1.5, z = -2.5 + Math.random() * 5.5;
      spots.push(new THREE.Vector3(x, 0, z));
    }
    for (const p of spots) {
      const g = new THREE.Group();
      const clay = new THREE.MeshStandardMaterial({ color: 0x8a4020, roughness: 0.9, flatShading: true });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.45, 8), clay); base.position.y = 0.22; g.add(base);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), clay); bowl.rotation.x = Math.PI; bowl.position.y = 0.5; g.add(bowl);
      const ringM = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.35, 32), new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
      ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; g.add(ringM);
      g.position.copy(p); this.scene.add(g);
      this.deepaks.push({ pos: p, mesh: g, ring: ringM, lit: false, progress: 0 });
    }
  }
  clearDeepakMeshes(all) { for (const d of this.deepaks) if (all || !d.lit) this.scene.remove(d.mesh); if (all) this.deepaks = []; }
  updateDeepaks(dt) {
    let li = 0;
    for (const d of this.deepaks) {
      if (d.lit) {
        this.fx.flame(d.pos.clone().setY(0.62), 1.5);
        if (li < this.lampLights.length) { const L = this.lampLights[li++]; L.position.copy(d.pos).setY(1.2); L.intensity = 6 + Math.sin(this.time * 13 + li) * 1.2; }
        continue;
      }
      const near = d.pos.distanceTo(this.player.pos) < 1.6;
      if (near && this.player.interacting) {
        d.progress += dt / 1.5;
        if (Math.random() < 0.5) this.fx.flame(d.pos.clone().setY(0.6), 0.6);
        if (d.progress >= 1) {
          d.lit = true; this.audio.sfx('deepak'); this.fx.sparks(d.pos.clone().setY(0.8), 0xffb040, 40);
          this.disturb.add(d.pos.clone().setY(0.5), 1.2, 4, 1.4);
          this.persist.push({ x: d.pos.x, y: 0.5, z: d.pos.z, s: 0.25, r: 2.5 }); // gentle permanent shimmer = the lamp's glow
          d.ring.visible = false; this.player.energy = Math.min(100, this.player.energy + 25);
        }
      } else d.progress = Math.max(0, d.progress - dt * 0.5);
      d.ring.material.opacity = 0.3 + 0.3 * Math.sin(this.time * 4) + d.progress * 0.4;
      d.ring.scale.setScalar(1 - d.progress * 0.5);
    }
  }
  deepakPrompt() {
    if (!this.player) return '';
    for (const d of this.deepaks) if (!d.lit && d.pos.distanceTo(this.player.pos) < 1.6) return d.progress > 0 ? `Deepak jal raha hai… ${Math.round(d.progress * 100)}%` : 'E dabaye rakho — deepak jalao';
    return '';
  }

  // ---------------- aarti (defend objective) ----------------
  placeAarti(hp) {
    const g = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({ color: 0xd0a040, metalness: 0.8, roughness: 0.35 });
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.4, 1.1, 10), brass); stand.position.y = 0.55; g.add(stand);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.6, 0.08, 20), brass); plate.position.y = 1.15; g.add(plate);
    g.position.set(0, 0, -2.5); this.scene.add(g);
    this.aarti = { mesh: g, pos: g.position, hp, max: hp };
    this.persist.push({ x: 0, y: 1, z: -2.5, s: 0.35, r: 3 });
  }
  damageAarti(d) { if (!this.aarti) return; this.aarti.hp = Math.max(0, this.aarti.hp - d * this.diff.dmgTaken); this.fx.sparks(this.aarti.pos.clone().setY(1.2), 0xff6020, 12); }

  // ======================================================================
  // COMBAT HELPERS (called by player.js / enemies.js)
  // ======================================================================
  spawnEnemy(type) {
    // spawn at the back or the sides, away from the player
    let p;
    for (let tries = 0; tries < 8; tries++) {
      const side = Math.random();
      p = side < 0.5 ? new THREE.Vector3((Math.random() - 0.5) * 14, 0, ARENA.minZ + Math.random()) : new THREE.Vector3(side < 0.75 ? ARENA.minX : ARENA.maxX, 0, (Math.random() - 0.5) * 8);
      if (p.distanceTo(this.player.pos) > 5) break;
    }
    const e = new Enemy(type, p, this);
    if (this.aarti && Math.random() < 0.5 && type !== 'pishach') e.target = this.aarti;
    this.enemies.push(e); this.scene.add(e.ch.root);
    this.disturb.add(p.clone().setY(1), 1.1, 3, 1);
    return e;
  }
  nearestEnemy(pos, maxD) {
    let best = null, bd = maxD;
    for (const e of this.enemies) { if (e.dead || e.state === 'spawn') continue; const d = e.pos.distanceTo(pos); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  meleeSweep(P, range, arc, dmg, hitSet, kind) {
    const f = P.forward();
    for (const e of this.enemies) {
      if (e.dead || hitSet.has(e) || e.state === 'spawn') continue;
      const to = e.pos.clone().sub(P.pos).setY(0); const d = to.length();
      if (d > range + e.radius) continue;
      if (Math.abs(e.pos.y - P.pos.y) > 2.2 + (e.cfg.flying ? 0.6 : 0)) continue; // flying enemies need a jump (or are low enough)
      const ang = Math.acos(THREE.MathUtils.clamp(to.normalize().dot(f), -1, 1));
      if (ang > arc / 2 && d > e.radius + 0.4) continue;
      hitSet.add(e);
      this.damageEnemy(e, dmg, kind, P.pos);
    }
  }
  damageEnemy(e, dmg, kind, fromPos) {
    const d = e.damage(dmg, kind, fromPos, this);
    if (!d) return;
    this.player.energy = Math.min(100, this.player.energy + (kind === 'light' ? 4 : 7));
    this.hitStop = kind === 'light' ? 0.045 : 0.09;
    this.audio.sfx(kind === 'light' ? 'hit' : 'heavyhit');
    const hp = e.pos.clone().setY(e.pos.y + 1.2 * e.ch.scale);
    this.fx.sparks(hp, kind === 'special' ? 0xffd060 : 0xffa040, kind === 'light' ? 12 : 26);
    this.disturb.add(hp, 0.5, 1.8, 0.4);
    this.float(hp, Math.round(d), kind !== 'light' ? 'big' : '');
    if (kind !== 'light') this.shake(0.25);
  }
  playerSlam(P, charge) {
    const R = 2.3 + charge * 1.4, dmg = (24 + 28 * charge) * P.dmgMul;
    const c = P.pos.clone().add(P.forward().multiplyScalar(0.8));
    for (const e of this.enemies) if (!e.dead && e.state !== 'spawn' && e.pos.distanceTo(c) < R + e.radius && e.pos.y < 3) this.damageEnemy(e, dmg, 'heavy', c);
    this.fx.ring(c, R, 0xffc040); this.fx.sparks(c.clone().setY(0.3), 0xffc040, 50);
    this.disturb.add(c, 1.6 + charge, R + 2.5, 1.0);
    this.shake(0.35 + charge * 0.4); this.audio.sfx('slam');
  }
  castJyoti(P) {
    const f = P.forward();
    this.spawnProjectile({ from: P.pos.clone().setY(1.3).addScaledVector(f, 0.8), to: P.pos.clone().setY(1.3).addScaledVector(f, 30), speed: 20, dmg: 48 * P.dmgMul, radius: 0.55, color: 0xffd060, owner: 'player' });
    this.audio.sfx('jyoti'); this.shake(0.2);
  }
  spawnProjectile(o) { this.projectiles.push(new Projectile(o, this.scene)); }
  spawnShockwave(c, rings, color) { this.waves.push(new Shockwave(c, rings, color, this.scene)); }
  hitArea(c, R, dmg, src) {
    if (this.player.pos.distanceTo(c) < R + 0.3 && this.player.pos.y < 1.5) this.player.takeHit(dmg, c, this);
    if (this.aarti && src && this.aarti.pos.distanceTo(c) < R) this.damageAarti(dmg);
  }
  onEnemyKilled(e) {
    this.runStats.kills++;
    const orbs = Math.round((e.cfg.orbs || 1) * this.diff.orbMul);
    this.runStats.orbs += orbs;
    if (this.yatra) this.score += e.isBoss ? 1000 : 25;
    this.float(e.pos.clone().setY(2.2 * e.ch.scale), '+' + orbs + ' ◉', 'orb');
    this.audio.sfx('kill');
    e.releaseToken(this);
  }
  onBossPhase(b) {
    this.ui.banner(`Charan ${b.phase}`, b.phase === 3 ? 'Krodh!' : 'Boss aur tez ho gaya');
    this.shake(0.8); this.disturb.add(b.pos.clone().setY(2), 2.5, 10, 1.6); this.audio.sfx('roar');
    if ((b.kind === 'tamasur' || b.kind === 'mahatamas') && b.phase === 3) this.voidPulse(3);
  }
  voidPulse(sec) { this.voidT = sec; }
  onPlayerDeath() {
    this.audio.sfx('defeat'); this.audio.intensity = 0;
    setTimeout(() => this.missionFailed(this.yatra ? `Yatra samaapt — Score ${this.score}` : 'Rishi gir gaya…'), 1600);
  }
  missionFailed(msg) {
    if (this.mode !== 'play') return;
    this.mode = 'result'; this.ui.hudVisible(false);
    this.save.data.orbs += Math.floor(this.runStats.orbs / 2); // keep half the orbs so a loss still helps
    if (this.yatra && this.score > (this.save.data.best.yatra || 0)) { this.save.data.best.yatra = this.score; msg += ' · Naya record!'; }
    this.save.write();
    this.lastResult = [false, msg, [`Haare hue dushman: ${this.runStats.kills}`, `Jyoti mili: ${Math.floor(this.runStats.orbs / 2)} (aadhi)`, this.yatra ? `Best score: ${this.save.data.best.yatra}` : 'Tip: dushman jab chamke (laal) tab dodge karo!']];
    this.ui.result(...this.lastResult);
  }
  missionComplete() {
    if (this.mode !== 'play') return;
    const S = this.save.data, M = MISSIONS[this.missionIndex];
    this.mode = 'result'; this.ui.hudVisible(false); this.audio.sfx('victory'); this.audio.intensity = 0.1;
    const hpFrac = this.player.hp / this.player.maxHp;
    const stars = hpFrac > 0.7 ? 3 : hpFrac > 0.35 ? 2 : 1;
    const bonus = 40 + this.missionIndex * 15;
    S.orbs += this.runStats.orbs + bonus;
    S.stars[this.missionIndex] = Math.max(S.stars[this.missionIndex] || 0, stars);
    S.unlocked = Math.max(S.unlocked, Math.min(MISSIONS.length, this.missionIndex + 2));
    this.save.write();
    const mins = Math.floor(this.runStats.time / 60), secs = Math.round(this.runStats.time % 60);
    this.lastResult = [true, `${M.title} — Vijay! ${'★'.repeat(stars)}`, [M.outro, `Samay: ${mins}m ${secs}s · Dushman: ${this.runStats.kills}`, `Jyoti mili: ${this.runStats.orbs} + ${bonus} bonus`],
      this.missionIndex === MISSIONS.length - 1 ? 'Ant dekho' : 'Agla Mission'];
    this.ui.result(...this.lastResult);
  }
  nextAfterResult() {
    this.lastResult = null;
    if (this.missionIndex === MISSIONS.length - 1) return this.ui.story(ENDING, () => this.toMenu());
    this.startMission(this.missionIndex + 1, true);
  }

  // feedback helpers
  shake(a) { if (this.save.data.settings.shake) this.shakeAmt = Math.max(this.shakeAmt, a); }
  toast(t) { this.ui.toast(t); }
  float(pos, text, cls) {
    const v = pos.clone().project(this.camera);
    this.ui.floatText((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, text, cls);
  }

  // ======================================================================
  // MAIN LOOP
  // ======================================================================
  frame() {
    const rawDt = this.clock.getDelta();
    this.autoScale(rawDt);                         // PERF: adapt resolution/effects to this PC
    let dt = Math.min(0.05, rawDt);
    this.time = (this.time || 0) + dt;
    this.fpsAvg += (1 / Math.max(dt, 0.001) - this.fpsAvg) * 0.05;
    if (this.input.pressed('pause')) { if (this.mode === 'play') this.pause(); else if (this.mode === 'paused') this.resume(); }

    if (this.cloud) {
      const U = this.cloud.material.uniforms;
      U.uTime.value = this.time;
      // scene forming / void pulse use the global dissolve uniform
      if (this.dissolveT > 0) this.dissolveT = Math.max(0, this.dissolveT - dt * 1.2);
      if (this.voidT > 0) this.voidT -= dt;
      const voidAmt = this.voidT > 0 ? 0.35 : 0;
      U.uDissolve.value += (Math.max(this.dissolveT * this.dissolveT, voidAmt) - U.uDissolve.value) * Math.min(1, dt * 6);
      const persist = this.player ? this.persist.concat([{ x: this.player.pos.x, y: 0.2, z: this.player.pos.z, s: 0.18, r: 1.2 }]) : this.persist;
      this.disturb.update(dt, this.cloud.material, persist);
    }

    if (this.mode === 'play') {
      this.runStats.time += dt;
      // hit-stop: freeze action for a few milliseconds on impact → hits feel heavy
      let simDt = dt;
      if (this.hitStop > 0) { this.hitStop -= dt; simDt = dt * 0.08; }
      this.player.update(simDt, this);
      for (const e of this.enemies) e.update(simDt, this);
      this.enemies = this.enemies.filter((e) => { if (e.remove) { this.scene.remove(e.ch.root); return false; } return true; });
      for (const p of this.projectiles) p.update(simDt, this);
      this.projectiles = this.projectiles.filter((p) => !p.dead);
      for (const w of this.waves) w.update(simDt, this);
      this.waves = this.waves.filter((w) => !w.dead);
      this.updateDeepaks(simDt);
      if (this.aarti) this.fx.flame(this.aarti.pos.clone().setY(1.25), 2);
      this.updateDirector(simDt);
      const B = this.boss && !this.boss.dead ? { hp: this.boss.hp, maxHp: this.boss.maxHp, name: BOSSES[this.boss.kind].name.split(' — ')[0], phase: this.boss.phase } : null;
      this.ui.hud(this.player, {
        orbs: this.save.data.orbs + this.runStats.orbs, objective: (this.yatra ? `Score ${this.score} · ` : '') + this.objectiveText(),
        boss: B, aarti: this.aarti, showFps: this.save.data.settings.fps, fps: Math.round(this.fpsReal || this.fpsAvg), points: `${(this.pointCount / 1000).toFixed(0)}k pts · ${Math.round(this.renderScale * 100)}%`,
        prompt: this.deepakPrompt(),
      });
    }
    this.fx.update(this.mode === 'paused' ? 0 : dt);

    // camera: fixed angle + gentle parallax toward the player + shake
    const px = this.player ? this.player.pos.x : Math.sin(this.time * 0.15) * 4;
    const pz = this.player ? this.player.pos.z : 0;
    this.camera.position.set(CAM_POS.x + px * 0.14, CAM_POS.y, CAM_POS.z + pz * 0.08);
    if (this.shakeAmt > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt * 0.6;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt * 0.6;
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2.2);
    }
    this.camera.lookAt(CAM_LOOK.x + px * 0.3, CAM_LOOK.y, CAM_LOOK.z);
    this.composer.render();
    this.input.endFrame();
  }

  start() {
    const loop = () => { requestAnimationFrame(loop); try { this.frame(); } catch (e) { console.error(e); } };
    loop();
    this.showMenu();
  }
}
