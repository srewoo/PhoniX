import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  publicDir: resolve(__dirname, '../../packages/audio/public'),
  plugins: [react()],
  build: { target: 'es2020', sourcemap: false },
});
