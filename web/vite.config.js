// base './' → the built game works from any folder, a static host, or inside Electron (file://)
import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200, target: 'es2020' } });
