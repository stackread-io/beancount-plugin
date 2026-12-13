/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // EUI and its icons make one large chunk. Both pages are local pages, so the size is accepted.
    chunkSizeWarningLimit: 2000,
    // Two pages: the app "Haushaltsbuch" (index.html) and the catalog of the components (katalog.html).
    rollupOptions: {
      input: { index: 'index.html', katalog: 'katalog.html' },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // A test reads the text of the CSS files of @elastic/charts (src/chart/ChartStyles.tsx).
    css: true,
    // EUI pages render slowly in jsdom. On the macOS runner one page test took 5.1 s, so 5 s is too short.
    testTimeout: 20000,
  },
});
