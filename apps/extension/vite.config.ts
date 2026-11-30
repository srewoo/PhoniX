import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const emitManifest = (): Plugin => ({
  name: 'emit-manifest',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.json', source: readFileSync(resolve(__dirname, 'manifest.json'), 'utf8') });
    for (const size of [16, 48, 128]) {
      this.emitFile({ type: 'asset', fileName: `icons/${size}.png`, source: readFileSync(resolve(__dirname, `icons/${size}.png`)) });
    }
  },
});

export default defineConfig({
  base: './',
  publicDir: resolve(__dirname, '../../packages/audio/public'),
  plugins: [react(), emitManifest()],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: { app: resolve(__dirname, 'app.html'), sw: resolve(__dirname, 'src/sw.ts') },
      output: { entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
