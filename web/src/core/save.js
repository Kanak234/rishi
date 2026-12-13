// =============================================================================
// save.js — progress + settings in localStorage (safely).
// WHY: missions unlock one by one and upgrades cost Jyoti orbs, so progress
//      must survive closing the game. localStorage can be blocked (private mode,
//      some store sandboxes), so every access is wrapped in try/catch and the
//      game keeps working in memory if saving fails.
// NEXT: game.js reads save.data at start and calls save.write() after missions.
// =============================================================================
const KEY = 'rishi-web-save-v1';
const DEFAULT = {
  unlocked: 1,                       // how many story missions are open
  orbs: 0,                           // Jyoti orbs (currency for upgrades)
  upgrades: { hp: 0, dmg: 0, energy: 0, potion: 0 },
  best: { yatra: 0 },                // endless mode high score
  stars: {},                         // mission index → best grade
  settings: { quality: 'medium', master: 0.8, music: 0.5, sfx: 0.8, shake: true, fps: false, difficulty: 'normal' },
};

export class Save {
  constructor() {
    this.data = structuredClone(DEFAULT);
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); this.data = { ...this.data, ...d, upgrades: { ...this.data.upgrades, ...d.upgrades }, settings: { ...this.data.settings, ...d.settings }, best: { ...this.data.best, ...d.best } }; }
    } catch (e) { console.warn('Save unavailable, progress will not persist', e); }
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* ignore — in-memory only */ } }
  reset() { const s = this.data.settings; this.data = structuredClone(DEFAULT); this.data.settings = s; this.write(); }
}
