// The hash of the sources of the shipped page (spec #71, Q10 and Q30).
//
// The built page is in git: plugin/mcp/beancount_mcp/webui/. Its file `sources.sha256` holds the
// hash of the sources of its build. A different hash tells that the build is older than the sources.
//
// Usage, from any directory:
//   node plugin/ui/scripts/page-hash.mjs --write   write the hash file (`npm run build:page` does it)
//   node plugin/ui/scripts/page-hash.mjs --check   exit 1 when the hash file does not match
//
// The script uses only Node.js, no package: `tools/check.sh --page` runs it without node_modules.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = resolve(UI, '../mcp/beancount_mcp/webui');
const HASH_FILE = join(PAGE, 'sources.sha256');
// Paths in plugin/ui. Each file under them that git does not ignore is a source of the build.
const SOURCES = [
  'src', 'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  'scripts',
];
const BUILD_COMMAND = 'cd plugin/ui && npm ci && npm run build:page';

/** The source files: tracked files and new files, without the files that git ignores. */
function sourceFiles() {
  const out = execFileSync(
    'git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...SOURCES],
    { cwd: UI, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  // A file that the work tree deleted is still in the index: leave it out.
  return out.split('\0').filter((path) => path && existsSync(join(UI, path))).sort();
}

function sourcesHash() {
  const hash = createHash('sha256');
  for (const path of sourceFiles()) {
    // Git can check out a text file with CRLF on Windows. The hash must not change with it.
    const content = readFileSync(join(UI, path)).toString('latin1').replaceAll('\r\n', '\n');
    hash.update(`${path}\0${createHash('sha256').update(content, 'latin1').digest('hex')}\n`);
  }
  return hash.digest('hex');
}

const mode = process.argv[2];
if (mode === '--write') {
  if (!existsSync(join(PAGE, 'index.html'))) {
    console.error(`No index.html in ${PAGE}. Build the page: ${BUILD_COMMAND}`);
    process.exit(1);
  }
  writeFileSync(HASH_FILE, `${sourcesHash()}\n`);
  console.log(`Wrote ${HASH_FILE}`);
} else if (mode === '--check') {
  const stored = existsSync(HASH_FILE) ? readFileSync(HASH_FILE, 'utf8').trim() : '';
  if (!existsSync(join(PAGE, 'index.html')) || stored !== sourcesHash()) {
    console.error(
      'The shipped page (plugin/mcp/beancount_mcp/webui/) is older than its sources in plugin/ui/.\n'
      + `Build it again and commit the result: ${BUILD_COMMAND}`);
    process.exit(1);
  }
  console.log('The shipped page matches its sources.');
} else {
  console.error('Usage: node plugin/ui/scripts/page-hash.mjs --write | --check');
  process.exit(2);
}
