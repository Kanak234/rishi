<div align="center">

<img src="build/icon.png" width="96" alt="RISHI icon" />

# RISHI: The Tamas War — Jyoti Edition

**A Raji-style 2.5D Indian mythology action game where every world is one painting turned into a living 3D point cloud.**

`Three.js · WebGL shaders · Depth Anything V2 · Electron · Snap Store / Microsoft Store`

</div>

---

## The idea — "ek photo, ek duniya"

Building 3D levels normally needs weeks of modelling. RISHI skips that:

1. **One painting per level** (original art generated for this game).
2. **A depth map** of that painting (Depth Anything V2 — monocular depth AI).
3. Every pixel becomes a **3D point** placed at its depth → ~360k–700k points per scene.
4. A fixed, Raji-style camera sees it as a painting — but the fighters walk *inside* it, and the world **melts like smoke** (GLSL curl noise) when you slam the ground, cast the Jyoti Astra, or when a boss roars.

The same pipeline powers **"Apni Photo se Arena"**: pick any photo (your village, college, a temple) and the AI turns it into a battle arena in the browser — the photo never leaves your computer.

## Features

- **8 story missions** across Damodar Gaon → Rajrappa → Kashi → Hampi → Ellora → Tamas-lok
- **3 multi-phase bosses**: Andhvir (blind charger), Shilaasur (shockwaves, rock throws), Tamasur (teleports, homing orbs, void)
- **3 enemy types**: Chhaya-bhoot (fast), Pashan-rakshas (armoured, needs heavy hits), Vayu-pishach (flying archer)
- Combat: 3-hit trishul combo, charged heavy slam, dodge roll with i-frames, Jyoti Astra beam, healing amrit, hit-stop & screen shake
- Objectives: waves, light the deepaks, survive, defend the Ganga aarti, boss fights
- **Upgrades** with Jyoti orbs, ★ ratings, Easy / Normal / Hard
- **Tirtha Yatra** endless mode with high score, **Apni Photo** AI mode
- Shadow-puppet (Tholu Bommalata) story cutscenes, Sohrai-art frames, procedural Indian music (tanpura drone + dhol + bansuri)
- Keyboard, mouse and gamepad · fully offline (except the optional photo-AI model)

## Controls

| Action | Keyboard / Mouse | Gamepad |
|---|---|---|
| Move | W A S D / arrows | Left stick |
| Jump | Space | A |
| Dodge | Shift / K | B |
| Trishul combo | J / Left click | X |
| Heavy slam (hold) | L / Right click | Y |
| Jyoti Astra | Q | RB |
| Amrit (heal) | H | LB |
| Light a deepak (hold) | E | RT |
| Pause | Esc | Start |

## Run it

```bash
cd web && npm install && npm run dev        # play in the browser
npm run app                                 # desktop window (Electron)
npm run dist:snap                           # Linux Snap package  (needs snapcraft)
npm run dist:win                            # Windows MSIX/APPX     (run on Windows)
```

## How the code is organised

```
web/
├─ src/scene/   painter.js (image+depth → points), pointcloud.js (melt shader),
│               depthAI.js (Depth Anything in-browser), presets.js (8 locations), noise.js
├─ src/game/    game.js (loop + mission director), player.js, enemies.js (+bosses),
│               characters.js (procedural puppets), fx.js (particles), missions.js (story)
├─ src/core/    input.js, audio.js (procedural Web Audio), save.js
├─ src/ui/      ui.js (menus, HUD, cutscenes, shop)
├─ public/      scenes/ (art + depth), story/ (cutscenes), logo-mark.svg
├─ electron/    main.cjs (desktop wrapper for the stores)
└─ docs/        PRD, TRD, presentation script, store guide, privacy policy
```

## Credits

Game, story & code: **Kanak Prabhakar** · Three.js (MIT) · simplex-noise GLSL by Ashima Arts / Stefan Gustavson (MIT) · Depth Anything V2 Small (Apache-2.0) via Transformers.js (Apache-2.0) · scene & cutscene art generated for this project with Canva AI.

© 2026 Kanak Prabhakar · [kanakprabhakar.online](https://kanakprabhakar.online)
