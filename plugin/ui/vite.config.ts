/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { pageLicenses } from './scripts/pageLicenses.mjs';
import { testWorkerArgs } from './scripts/testWorkerArgs.mjs';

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

// The test workers start without Web Storage on Node 25 and later (scripts/testWorkerArgs.mjs).
const workerArgs = testWorkerArgs();

// The `*.test.ts` files that need a DOM: they stay on jsdom with the `*.test.tsx` files.
// - client.test.ts reads and writes `document.cookie` and `window.location.port`.
// - hashQuery.test.ts sets `window.location.hash` and reads `window.history`.
const DOM_LOGIC_TESTS = ['src/api/client.test.ts', 'src/list/hashQuery.test.ts'];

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
    globals: true,
    // Two projects (spec #330, ticket #333). The logic tests (`*.test.ts`) need no DOM, so they run
    // in the environment `node` and do not pay for the start of jsdom. The component tests
    // (`*.test.tsx`) and the files in DOM_LOGIC_TESTS run in jsdom with the DOM setup.
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: DOM_LOGIC_TESTS,
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx', ...DOM_LOGIC_TESTS],
          setupFiles: ['./src/test/setup.ts'],
        },
      },
    ],
    // Only src/chart/ChartStyles.tsx imports CSS: the text of the two CSS files of @elastic/charts
    // ("?inline"). A test reads this text (src/frame/display.test.tsx), so Vitest processes these two
    // files. Each other CSS file stays empty in the tests.
    css: { include: [/@elastic\/charts\/dist\/theme_only_(light|dark)\.css/] },
    // EUI pages render slowly in jsdom. On the macOS runner one page test took 5.1 s, so 5 s is too short.
    testTimeout: 20000,
    // Three workers on CI (ADR 0021, ticket #363). The limit of two came from the error
    // `Timeout calling "onTaskUpdate"` on the macOS runner. Vitest now runs only on Ubuntu, and
    // 5 runs with three workers had no such error.
    maxWorkers: loadEnv(mode, '.', 'CI').CI ? 3 : undefined,
    poolOptions: {
      forks: { execArgv: workerArgs },
      threads: { execArgv: workerArgs },
    },
  },
}));
