# Demo script (≈3 min)

1. **Painter + depth → point cloud** (`src/scene/painter.js`, `pointcloud.js`) — I built a pipeline that turns ONE painting and its AI depth map into ~400k 3D points seen through the game camera. *Why:* no 3D modelling needed per level. (~2 h)
2. **Melt shader** (`pointcloud.js`) — then curl-noise in GLSL so the world dissolves like smoke near hits and bosses. *Why:* makes the point-cloud look a feature, not a limitation. (~1 h)
3. **Rishi + combat** (`player.js`, `characters.js`) — then a code-built puppet hero with combo, heavy slam, dodge i-frames and Jyoti Astra. *Why:* own assets, no licence issues. (~2 h)
4. **Enemies & bosses** (`enemies.js`) — then 3 enemy types with readable wind-ups and 3 three-phase bosses. *Why:* variety and fair difficulty. (~2 h)
5. **Missions & director** (`missions.js`, `game.js`) — then 8 missions with waves, deepaks, survival and aarti defence. *Why:* a real game loop, not a demo. (~1.5 h)
6. **UI, audio, store packaging** (`ui.js`, `audio.js`, `electron/main.cjs`) — then menus, cutscenes, procedural music and Snap/MS Store builds. (~1.5 h)
7. **Apni Photo** (`depthAI.js`) — finally any photo becomes an arena using Depth Anything V2 in the browser.

**Main limitation:** the camera must stay nearly fixed — a single image has no "back side", so free rotation would show holes. Content is ~1 hour on Normal (more on Hard + endless), not yet 4–5 hours.
