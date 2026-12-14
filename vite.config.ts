import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: [
      '@jsquash/avif',
      '@jsquash/jpeg',
      '@jsquash/jxl',
      '@jsquash/oxipng',
      '@jsquash/png',
      '@jsquash/qoi',
      '@jsquash/webp',
      '@imagemagick/magick-wasm',
    ],
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'es2022',
  },
});
