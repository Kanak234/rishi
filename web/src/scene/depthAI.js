// =============================================================================
// depthAI.js — "Apni Photo" mode: any photo → depth map → 3D battle arena.
// WHY: This is the real research idea behind the game: a single ordinary photo
//      (your village, your college, a temple you visited) can become a playable
//      3D world without any 3D modelling, using a monocular depth-estimation AI.
// WHAT: 1) resize the photo to the point-cloud resolution
//       2) run Depth Anything V2 (small) in the browser via Transformers.js
//          (WebGPU if the laptop supports it, otherwise WebAssembly)
//       3) if the model can't load (offline / blocked), fall back to a simple
//          "lower = nearer" depth guess so the mode still works
// NEXT: returns {colors, depth} → painter.paintScene(..., photo) builds the cloud.
// =============================================================================

const MODEL_ID = 'onnx-community/depth-anything-v2-small';
const LIB_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.1.2';
let pipePromise = null; // load the model only once per session

// readPixels(): draws the image into a W×H canvas and returns its RGB bytes.
function readPixels(img, W, H) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  // "cover" fit so the photo fills the whole screen without stretching
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  const data = ctx.getImageData(0, 0, W, H).data;
  const rgb = new Uint8Array(W * H * 3);
  for (let i = 0, k = 0; i < data.length; i += 4, k += 3) { rgb[k] = data[i]; rgb[k + 1] = data[i + 1]; rgb[k + 2] = data[i + 2]; }
  return { rgb, canvas: cv };
}

// fallbackDepth(): no AI available → assume top of photo is far, bottom is near,
// and brighter sky-like pixels are far. Crude, but keeps the feature usable.
function fallbackDepth(rgb, W, H) {
  const d = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    const lum = (rgb[k * 3] + rgb[k * 3 + 1] + rgb[k * 3 + 2]) / 765;
    const blueish = rgb[k * 3 + 2] > rgb[k * 3] + 20 && j < H * 0.5 ? 0.25 : 0;
    d[k] = Math.max(0, Math.min(1, (j / H) * 0.9 - blueish - lum * 0.05));
  }
  return d;
}

// photoToDepth(): main entry. onStatus(text) updates the loading screen.
export async function photoToDepth(file, W, H, onStatus = () => {}) {
  const img = await new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Image could not be read'));
    im.src = URL.createObjectURL(file);
  });
  const { rgb, canvas } = readPixels(img, W, H);
  let depth = null, usedAI = false;
  try {
    onStatus('AI depth model load ho raha hai (pehli baar ~25 MB download)…');
    if (!pipePromise) {
      // WebGPU first (fast); many laptops expose navigator.gpu but no usable adapter → retry on WASM
      pipePromise = import(/* @vite-ignore */ LIB_URL).then((T) =>
        (navigator.gpu ? T.pipeline('depth-estimation', MODEL_ID, { device: 'webgpu' }) : Promise.reject(new Error('no webgpu')))
          .catch(() => T.pipeline('depth-estimation', MODEL_ID, { device: 'wasm' })));
    }
    const pipe = await pipePromise;
    onStatus('Photo se depth nikal rahe hain…');
    const out = await pipe(canvas.toDataURL('image/jpeg', 0.92));
    // out.depth is a RawImage (1 channel, 0..255, bright = near); resample to W×H
    const dm = out.depth;
    depth = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const sx = Math.min(dm.width - 1, Math.floor((i / W) * dm.width));
      const sy = Math.min(dm.height - 1, Math.floor((j / H) * dm.height));
      depth[j * W + i] = dm.data[sy * dm.width + sx] / 255;
    }
    usedAI = true;
  } catch (e) {
    console.warn('[depthAI] model unavailable, using fallback depth:', e);
    pipePromise = null;
    onStatus('AI model nahi mila — simple depth use ho raha hai');
    depth = fallbackDepth(rgb, W, H);
  }
  URL.revokeObjectURL(img.src);
  return { colors: rgb, depth, usedAI, tNear: 24, tFar: 95 };
}

// =============================================================================
// loadSceneArt(): story scenes = a painted image + its pre-computed depth map,
// both shipped inside the game (public/scenes/). No AI runs at play time, so
// the game works fully offline.
// NEXT: painter.paintScene(preset, cam, W, H, art) builds the point cloud.
// =============================================================================
const loadImg = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('missing ' + url)); im.src = url; });

export async function loadSceneArt(artUrl, depthUrl, W, H) {
  const img = await loadImg(artUrl);
  const { rgb } = readPixels(img, W, H);
  let depth;
  try {
    const dimg = await loadImg(depthUrl);
    const { rgb: d } = readPixels(dimg, W, H);
    depth = new Float32Array(W * H);
    let lo = 255, hi = 0;
    for (let k = 0; k < W * H; k++) { const v = d[k * 3]; if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let k = 0; k < W * H; k++) depth[k] = (d[k * 3] - lo) / Math.max(1, hi - lo); // normalise 0..1 (1 = near)
  } catch (e) {
    console.warn('[art] depth map missing, using fallback', e);
    depth = fallbackDepth(rgb, W, H);
  }
  return { colors: rgb, depth, usedAI: true, tNear: 24, tFar: 95, imageGround: true };
}
