// =============================================================================
// audio.js — all sound is generated live with the Web Audio API (no files).
// WHY: no copyright risk, zero download size, and sounds can react to the game
//      (music gets drums during fights and goes darker in boss phases).
// WHAT: sfx(name) one-shot effects built from oscillators + filtered noise;
//       music: a tanpura-like drone (Sa–Pa) + dhol pattern + a flute melody line.
// NEXT: player/enemies/game call audio.sfx(); game.js sets audio.intensity.
// =============================================================================
export class Audio {
  constructor() { this.ctx = null; this.vol = { master: 0.8, music: 0.5, sfx: 0.8 }; this.intensity = 0; this.root = 146.83; /* D3 = "Sa" */ }

  // browsers only allow audio after a click/keypress → called from the menu
  init() {
    if (this.ctx) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      // a short echo gives everything a temple-courtyard feel
      const delay = this.ctx.createDelay(); delay.delayTime.value = 0.23;
      const fb = this.ctx.createGain(); fb.gain.value = 0.28;
      delay.connect(fb); fb.connect(delay); delay.connect(this.master); this.sfxBus.connect(delay);
      this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolume();
      this.startMusic();
    } catch (e) { console.warn('Audio unavailable', e); this.ctx = null; }
  }
  applyVolume() { if (!this.ctx) return; this.master.gain.value = this.vol.master; this.musicBus.gain.value = this.vol.music * 0.5; this.sfxBus.gain.value = this.vol.sfx; }

  // helpers -------------------------------------------------------------
  tone(freq, dur, type = 'sine', gain = 0.3, slide = 0, bus = this.sfxBus, when = 0) {
    const t = this.ctx.currentTime + when, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, freq = 1000, q = 1, gain = 0.3, type = 'bandpass', bus = this.sfxBus, when = 0, sweep = 1) {
    const t = this.ctx.currentTime + when, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.05);
  }

  sfx(name) {
    if (!this.ctx) return;
    const R = Math.random;
    switch (name) {
      case 'swing': this.noise(0.16, 2200 + R() * 600, 2, 0.35, 'bandpass', undefined, 0, 0.4); break;
      case 'swing2': this.noise(0.28, 1600, 1.5, 0.45, 'bandpass', undefined, 0, 0.3); this.tone(220, 0.25, 'triangle', 0.1, 0.5); break;
      case 'whoosh': this.noise(0.3, 800, 1, 0.3, 'bandpass', undefined, 0, 3); break;
      case 'jump': this.tone(300, 0.12, 'triangle', 0.12, 1.8); break;
      case 'land': this.noise(0.12, 300, 1, 0.3, 'lowpass'); break;
      case 'hit': this.noise(0.1, 900 + R() * 400, 1, 0.5, 'bandpass'); this.tone(110 + R() * 40, 0.12, 'square', 0.12, 0.5); break;
      case 'heavyhit': this.noise(0.25, 400, 1, 0.7, 'lowpass'); this.tone(70, 0.35, 'sine', 0.5, 0.5); break;
      case 'hurt': this.tone(180, 0.2, 'sawtooth', 0.15, 0.6); this.noise(0.15, 600, 1, 0.3); break;
      case 'heal': [0, 0.08, 0.16].forEach((w, i) => this.tone(this.root * 4 * [1, 1.25, 1.5][i], 0.4, 'sine', 0.15, 1, undefined, w)); break;
      case 'growl': this.tone(70 + R() * 30, 0.4, 'sawtooth', 0.08, 0.7); break;
      case 'roar': this.tone(55, 0.9, 'sawtooth', 0.25, 0.6); this.noise(0.8, 300, 0.8, 0.3, 'lowpass'); break;
      case 'slam': this.tone(45, 0.6, 'sine', 0.8, 0.5); this.noise(0.5, 200, 0.7, 0.7, 'lowpass'); break;
      case 'claw': this.noise(0.12, 3000, 3, 0.25); break;
      case 'arrow': this.noise(0.25, 2500, 4, 0.2, 'bandpass', undefined, 0, 0.5); break;
      case 'throw': this.noise(0.4, 500, 1, 0.3, 'lowpass', undefined, 0, 0.5); break;
      case 'blink': this.tone(900, 0.3, 'sine', 0.15, 0.2); this.noise(0.3, 1200, 2, 0.2); break;
      case 'orb': this.tone(400, 0.5, 'triangle', 0.15, 0.4); break;
      case 'jyoti': this.tone(this.root * 2, 0.6, 'sawtooth', 0.2, 4); this.noise(0.5, 1500, 1, 0.3, 'bandpass', undefined, 0, 3); break;
      case 'deepak': [0, 0.1, 0.2, 0.3].forEach((w, i) => this.tone(this.root * 2 * [1, 1.125, 1.25, 1.5][i], 0.6, 'sine', 0.18, 1, undefined, w)); break;
      case 'bell': this.tone(this.root * 6, 1.5, 'sine', 0.2); this.tone(this.root * 6 * 2.76, 1.0, 'sine', 0.06); break;
      case 'kill': this.tone(this.root * 3, 0.15, 'triangle', 0.08, 1.5); break;
      case 'ui': this.tone(this.root * 4, 0.08, 'triangle', 0.1); break;
      case 'victory': [0, 0.15, 0.3, 0.5].forEach((w, i) => this.tone(this.root * 2 * [1, 1.25, 1.5, 2][i], 0.8, 'triangle', 0.2, 1, undefined, w)); break;
      case 'defeat': [0, 0.3, 0.6].forEach((w, i) => this.tone(this.root * [1, 0.94, 0.75][i], 0.9, 'sawtooth', 0.12, 1, undefined, w)); break;
    }
  }

  // MUSIC: a scheduler that queues the next beat slightly ahead of time
  startMusic() {
    const c = this.ctx; this.beat = 0; this.nextT = c.currentTime + 0.1;
    // drone: two detuned sawtooths through a low-pass = tanpura-ish hum
    this.drone = [1, 1.5, 2].map((m, i) => {
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = this.root * m / 2 * (1 + (i - 1) * 0.002);
      f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0.05;
      o.connect(f); f.connect(g); g.connect(this.musicBus); o.start(); return { o, f, g };
    });
    const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]; // Sa Re Ga Pa Dha Sa'
    this.timer = setInterval(() => {
      if (!this.ctx) return;
      while (this.nextT < c.currentTime + 0.2) {
        const b = this.beat % 16, t = this.nextT - c.currentTime, I = this.intensity;
        // dhol: bass on 1 and 7, slap on 5, 13 — only when fighting
        if (I > 0.2) {
          if (b === 0 || b === 6 || b === 10) this.tone(65, 0.25, 'sine', 0.35 * I, 0.5, this.musicBus, t);
          if (b === 4 || b === 12) this.noise(0.1, 2000, 1, 0.2 * I, 'highpass', this.musicBus, t);
          if (I > 0.7 && b % 2 === 1) this.noise(0.05, 6000, 1, 0.06 * I, 'highpass', this.musicBus, t);
        }
        // bansuri-like melody: a gentle random walk over the scale
        if (b % 4 === 0 && Math.random() < 0.6) {
          this.mi = Math.max(0, Math.min(scale.length - 1, (this.mi ?? 2) + Math.floor(Math.random() * 3) - 1));
          const dark = this.dark ? 0.94 : 1; // flatten notes in Tamas-lok
          this.tone(this.root * 2 * scale[this.mi] * dark, 0.9, 'sine', 0.07, 1, this.musicBus, t);
        }
        this.beat++; this.nextT += 60 / (90 + this.intensity * 40) / 4;
      }
    }, 50);
  }
  setMood(dark) { this.dark = dark; if (this.drone) this.drone.forEach((d) => (d.f.frequency.value = dark ? 300 : 500)); }
}
