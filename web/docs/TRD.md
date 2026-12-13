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
