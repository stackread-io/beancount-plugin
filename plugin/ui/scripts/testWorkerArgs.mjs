// The Node flags of the vitest workers (`test.poolOptions` in vite.config.ts).
//
// Node 25 and later turn on Web Storage by default. Its global `localStorage` breaks
// `window.localStorage` of jsdom in the unit tests. So the test workers start without Web Storage.
// A Node version without the flag does not start a worker with it, so the flag is added only when
// Node knows it.
//
// The file is JavaScript: plugin/ui has no types of Node.js. testWorkerArgs.d.mts gives the type.
const WEBSTORAGE_OFF = '--no-experimental-webstorage';

export function testWorkerArgs() {
  return process.allowedNodeEnvironmentFlags.has(WEBSTORAGE_OFF) ? [WEBSTORAGE_OFF] : [];
}
