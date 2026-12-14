// =============================================================================
// main.js — entry point. Checks WebGL support, then starts the game.
// NEXT: Game (game.js) takes over: menu → missions → loop.
// =============================================================================
import './style.css';
import { Game } from './game/game.js';

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (!webglOK()) {
  document.getElementById('nogl').hidden = false;
} else {
  if (matchMedia('(pointer: coarse)').matches && innerWidth < 900) document.getElementById('mobile').hidden = false;
  const game = new Game(document.getElementById('app'));
  window.__game = game; // handy for debugging in the browser console
  import('./game/characters.js').then((m) => (window.__animate = m.animate)); // debug: pose tests (test/hero.py)
  game.start();
}
