// =============================================================================
// input.js — keyboard, mouse and gamepad → one set of named actions.
// WHY: game code should ask "was LIGHT ATTACK pressed?" not "was J or left-click
//      or the X button pressed?". This also makes key remapping easy later.
// WHAT: down(action) = held now, pressed(action) = went down this frame,
//       axis() = movement vector {x,z} (camera-relative: W = away from camera).
// NEXT: player.js reads these every frame; input.endFrame() clears "pressed".
// =============================================================================
const KEYS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], dodge: ['ShiftLeft', 'ShiftRight', 'KeyK'], light: ['KeyJ', 'Mouse0'], heavy: ['KeyL', 'Mouse2'],
  special: ['KeyQ', 'KeyU'], potion: ['KeyH'], interact: ['KeyE', 'KeyF'], pause: ['Escape', 'KeyP'],
};
// standard gamepad buttons: A=0 B=1 X=2 Y=3 LB=4 RB=5 LT=6 RT=7 start=9
const PAD = { jump: 0, dodge: 1, light: 2, heavy: 3, special: 5, potion: 4, interact: 7, pause: 9 };

export class Input {
  constructor(el) {
    this.held = new Set(); this.hit = new Set(); this.padPrev = {};
    addEventListener('keydown', (e) => { if (e.repeat) return; this.held.add(e.code); this.hit.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    el.addEventListener('mousedown', (e) => { const c = 'Mouse' + e.button; this.held.add(c); this.hit.add(c); });
    addEventListener('mouseup', (e) => this.held.delete('Mouse' + e.button));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('blur', () => this.held.clear()); // avoid "stuck" keys after alt-tab
  }
  pad() { const p = navigator.getGamepads ? navigator.getGamepads()[0] : null; return p && p.connected ? p : null; }
  down(a) {
    if (KEYS[a].some((k) => this.held.has(k))) return true;
    const p = this.pad(); return !!(p && PAD[a] !== undefined && p.buttons[PAD[a]]?.pressed);
  }
  pressed(a) {
    if (KEYS[a].some((k) => this.hit.has(k))) return true;
    const p = this.pad(); if (!p || PAD[a] === undefined) return false;
    const now = !!p.buttons[PAD[a]]?.pressed, was = this.padPrev[a];
    return now && !was;
  }
  axis() {
    let x = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
    let z = (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
    const p = this.pad();
    if (p && Math.hypot(p.axes[0], p.axes[1]) > 0.2) { x = p.axes[0]; z = p.axes[1]; }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    return { x, z };
  }
  endFrame() {
    this.hit.clear();
    const p = this.pad(); if (p) for (const a in PAD) this.padPrev[a] = !!p.buttons[PAD[a]]?.pressed;
  }
}
