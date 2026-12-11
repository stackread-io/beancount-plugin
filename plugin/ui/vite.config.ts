/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // EUI and its icons make one large chunk. The catalog page is a local page, so the size is accepted.
  build: { chunkSizeWarningLimit: 2000 },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // EUI pages render slowly in jsdom. On the macOS runner one page test took 5.1 s, so 5 s is too short.
    testTimeout: 20000,
  },
});
