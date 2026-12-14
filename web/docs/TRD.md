# TRD — RISHI web edition

## Stack
Three.js r170 (WebGL2) · vanilla ES modules · Vite 5 · Web Audio API · Electron 33 + electron-builder 25 (snap, AppImage, appx) · Transformers.js 3 + Depth Anything V2 Small (only for Apni Photo, loaded from CDN on demand).

## Architecture
```
main.js → Game (game.js)
   ├─ loadScene(preset) → [art+depth PNG | procedural painter] → painter.paintScene → pointcloud.buildCloud
   ├─ loop: input → player → enemies/bosses → projectiles/shockwaves → director → fx → camera → render
   ├─ Director: mission steps (wave/deepak/survive/defend/boss/tutorial/hint)
   └─ UI (HTML overlay) ← callbacks
```

## Key decisions (ADR-lite)
1. **Point cloud, not mesh, for environments.** A depth map → mesh stretches badly at depth edges; points hide that and enable the melt effect. Cost: ~0.4–0.7 M points, fine on any discrete/integrated GPU at fixed size.
2. **Re-project through the real game camera.** Each pixel is unprojected along the camera ray to its depth, so at the resting camera the cloud looks exactly like the painting; the bottom half (the arena) is snapped onto the y=0 plane so feet touch the ground.
3. **Curl-noise melt in the vertex shader** only for points inside a disturbance radius (branch skips noise for the rest) → cheap.
4. **Procedural characters** (capsule puppets) → zero licence risk, tiny download.
5. **Procedural audio** → no asset licences, music reacts to combat intensity.
6. **Pre-computed depth for story scenes** → game is offline-first; AI runs only in Apni Photo mode.
7. **app:// protocol in Electron** → ES module loading works identically to the web build.

## Performance budget
Low 480×270 (130k pts) · Medium 800×450 (360k) · High 1120×630 (706k). Hit-stop and particles use a single pooled 24k-point buffer.

## Security / privacy
No backend, no accounts, no analytics. Electron: contextIsolation, sandbox, no nodeIntegration, app:// handler refuses paths outside dist/. Photos for Apni Photo stay local (decoded in a canvas).

## Testing
`web/../test` scripts (Playwright, headless Chrome + SwiftShader): menu render, scene screenshots, combat smoke test, full 8-mission director run, Electron launch via CDP.

## Performance (v1.1.1)
Problem: players reported < 30 FPS. Measured in headless Chrome (software GL, worst case):
v1.1.0 = 5–6 FPS → v1.1.1 = 9–14 FPS at the same scene; on a real GPU the same cuts give far more headroom.

| Change | Why it helps |
|---|---|
| Render scale ≤ 1× (was up to 1.5×) | 1.5× DPR = 2.25× more pixels to fill |
| Square opaque points (no `discard`) | `discard` disables early-Z, so every hidden point got shaded |
| Bloom at half resolution | blur looks identical, ~75% less GPU work |
| PCF shadows, 1024 map (was PCFSoft 2048) | 4× fewer texels, ~4× fewer samples |
| FX pool 12k + partial buffer upload | was re-uploading 24k particles every frame |
| AutoScaler (`autoScale()` in game.js) | < 50 FPS for 2 s → lower res → no bloom → no shadows; steps back up with headroom |
| Software-GL detection (`detectGPU()`) | SwiftShader/llvmpipe → start in lightest mode at once |
| Electron `ignore-gpu-blocklist` | stops Chromium from silently using CPU rendering on Linux laptops |

Point size = canvasH/H × 1.9 / √scale — measured with test/holes.py so the ground has no black gaps at any scale.
Turn on Settings → FPS counter to see FPS and current render scale %.

## Image → 3D characters (v2.0) — src/game/glbHero.js
1. Character image generated in Canva (A-pose, plain background).
2. TRELLIS (trellis-community/TRELLIS Space, MIT) → textured GLB (~20k vertices).
3. `loadHeroModel()` normalises it to the puppet height (1.9 m, feet at y=0).
4. `dressWithModel()` puts the puppet in a bind pose (arms opened by ARM_A = 0.38 rad = the model's A-pose),
   adds one THREE.Bone under each joint group (hips, chest, head, shoulders, elbows, hips, knees),
   and computes skin weights per vertex = inverse 4th power of the distance to each limb segment (top 4).
   Weights are computed once per model and the skinned geometry is shared by every character → spawning is cheap.
5. `animate()` keeps driving the same joint groups; for GLB characters it adds ±ARM_A to the shoulders so the mesh
   only moves by the animation delta. The capsule meshes are hidden; weapon + blob shadow stay.
If a GLB fails to load, the capsule character stays (game still works).
