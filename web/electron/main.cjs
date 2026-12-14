// =============================================================================
// electron/main.cjs — desktop wrapper so the web game ships as a real app on
// Snap Store (Linux) and Microsoft Store (Windows).
// WHY: stores want an installable app, not a website. Electron bundles Chromium,
//      so the game runs identically on every PC, fully offline (except the
//      optional "Apni Photo" AI model download).
// WHAT: serves the built game (dist/) through a private app:// protocol (module
//       scripts don't load reliably from file://), opens a fullscreen-able window.
// NEXT: `npm run app` to test, `npm run dist:snap` / `npm run dist:win` to package.
// =============================================================================
const { app, BrowserWindow, protocol, net, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

// PERF (v1.1.1): Chromium keeps a "GPU blocklist" — on many Linux laptops (AMD iGPU, Nouveau,
// snap confinement) it silently disables WebGL acceleration and the game renders on the CPU
// (SwiftShader) at <20 FPS. These switches tell it to use the real GPU anyway.
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops with 2 GPUs: prefer the dedicated one (Windows/macOS)

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
    backgroundColor: '#0b0a24', title: 'RISHI: The Tamas War',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);              // no File/Edit menu in a game
  win.loadURL('app://game/index.html');
  // F11 toggles fullscreen like most PC games
  win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  // window.close() from the in-game "Exit" button quits the app
  win.on('closed', () => app.quit());
}

app.whenReady().then(() => {
  const root = path.join(__dirname, '..', 'dist');
  // app://game/<file> → dist/<file>, refusing anything outside dist/
  protocol.handle('app', (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '');
    const file = path.normalize(path.join(root, rel || 'index.html'));
    if (!file.startsWith(root)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
