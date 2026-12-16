/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { pageLicenses } from './scripts/pageLicenses.mjs';

// The directory of the shipped page: package data of beancount_mcp (spec #71, Q10).
const PAGE_DIR = '../mcp/beancount_mcp/webui';

// `vite build --mode page` builds the shipped page (`npm run build:page`). Git holds its files,
// so a new build must change the same files, and the directory must have few files:
// - only index.html, not the catalog page,
// - file names without a hash,
// - one chunk for the icons of EUI. EUI loads each icon with a dynamic import: without this
//   rule, each of the more than 500 icons is its own file.
// The build also writes LICENSES.txt: the licence notices of the packages in the bundle.
const pageBuild = {
  // The chunk of the app has 3.6 MB. The page is a local page, so the size is accepted.
  chunkSizeWarningLimit: 4000,
  outDir: PAGE_DIR,
  emptyOutDir: true,
  rollupOptions: {
    input: { index: 'index.html' },
    output: {
      entryFileNames: 'assets/[name].js',
      chunkFileNames: 'assets/[name].js',
      assetFileNames: 'assets/[name][extname]',
      manualChunks: (id: string) =>
        id.includes('/@elastic/eui/es/components/icon/assets/') ? 'icons' : undefined,
    },
  },
};

// Node 25 and later turn on Web Storage by default. Its global `localStorage` breaks `window.localStorage`
// of jsdom in the unit tests. So the test workers start without Web Storage.
// A Node version without the flag does not start a worker with it, so the flag is added only when
// Node knows it.
const WEBSTORAGE_OFF = '--no-experimental-webstorage';
const workerArgs = process.allowedNodeEnvironmentFlags.has(WEBSTORAGE_OFF) ? [WEBSTORAGE_OFF] : [];

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'page' ? [pageLicenses()] : [])],
  build: {
    // EUI and its icons make one large chunk. Both pages are local pages, so the size is accepted.
    chunkSizeWarningLimit: 2000,
    // Two pages: the app "Haushaltsbuch" (index.html) and the catalog of the components (katalog.html).
    rollupOptions: {
      input: { index: 'index.html', katalog: 'katalog.html' },
    },
    ...(mode === 'page' ? pageBuild : {}),
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // A test reads the text of the CSS files of @elastic/charts (src/chart/ChartStyles.tsx).
    css: true,
    // EUI pages render slowly in jsdom. On the macOS runner one page test took 5.1 s, so 5 s is too short.
    testTimeout: 20000,
    // On the macOS runner, more workers keep the main process too busy: after the last test, vitest
    // failed with `Timeout calling "onTaskUpdate"`. Two workers on CI.
    maxWorkers: loadEnv(mode, '.', 'CI').CI ? 2 : undefined,
    poolOptions: {
      forks: { execArgv: workerArgs },
      threads: { execArgv: workerArgs },
    },
  },
}));
