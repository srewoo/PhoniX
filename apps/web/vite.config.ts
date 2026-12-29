import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const PWA = resolve(__dirname, 'pwa');
const PUBLIC = resolve(__dirname, '../../packages/audio/public');
const ICONS = readdirSync(resolve(PWA, 'icons')).filter((f) => f.endsWith('.png'));
const hash = (text: string | Uint8Array): string => createHash('sha256').update(text).digest('hex').slice(0, 12);

/** Adds the web manifest and icons, and tells the service worker which files make up this build. */
const offline = (): Plugin => ({
  name: 'phonix-offline',
  generateBundle(_options, bundle) {
    this.emitFile({ type: 'asset', fileName: 'app.webmanifest', source: readFileSync(resolve(PWA, 'app.webmanifest')) });
    for (const icon of ICONS) this.emitFile({ type: 'asset', fileName: `icons/${icon}`, source: readFileSync(resolve(PWA, 'icons', icon)) });
    const worker = bundle['sw.js'];
    if (worker?.type !== 'chunk') throw new Error('The service worker was not built');
    if (worker.imports.length > 0) throw new Error('The service worker must be one file, but it imports a shared chunk');
    // .woff is only for browsers too old to run a service worker.
    const files = Object.keys(bundle).filter((f) => f !== 'sw.js' && !f.endsWith('.html') && !f.endsWith('.woff')).sort();
    // loudness.json holds a checksum of every clip, so a re-rendered clip starts a fresh cache.
    const clips = hash(readFileSync(resolve(PUBLIC, '../loudness.json')));
    const build = { version: hash(files.join() + readFileSync(resolve(__dirname, 'index.html'), 'utf8')), clips, files: files.map((f) => `./${f}`) };
    worker.code = `const __PHONIX_BUILD__ = ${JSON.stringify(build)};\n${worker.code}`;
  },
});

export default defineConfig({
  base: './',
  publicDir: PUBLIC,
  plugins: [react(), offline()],
  build: {
    target: 'es2020', sourcemap: false,
    rollupOptions: {
      input: { index: resolve(__dirname, 'index.html'), sw: resolve(__dirname, 'src/sw.ts') },
      output: { entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
