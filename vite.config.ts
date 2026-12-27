import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  // Ścieżki względne, bo aplikacja wczytuje pliki z dysku.
  base: './',
  plugins: [preact()],
  build: { target: 'chrome130', chunkSizeWarningLimit: 1500 },
});
