// A Vite plugin for the shipped page (`npm run build:page`): it writes LICENSES.txt.
//
// The shipped page contains the code of npm packages. The file lists each package of the bundle
// with its version, its licence and the text of its licence notice. The licences ask for this
// text next to a copy of the code.
//
// The file is JavaScript: plugin/ui has no types of Node.js. pageLicenses.d.mts gives the type.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PACKAGE = /^(.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+))[\\/]/;
const NOTICE_FILE = /^(licen[sc]e|notice|copying)/i;
const RULE = '-'.repeat(78);

const text = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trim();

/** The notice files of a package: the files in its root, then the files of its folder `licenses`. */
function noticeFiles(directory) {
  const files = [];
  for (const name of readdirSync(directory).sort()) {
    if (!NOTICE_FILE.test(name)) continue;
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      files.push(...readdirSync(path).sort().map((file) => join(path, file)));
    } else {
      files.push(path);
    }
  }
  return files;
}

/** @returns {import('vite').Plugin} */
export function pageLicenses() {
  return {
    name: 'page-licenses',
    generateBundle(_options, bundle) {
      const packages = new Map(); // name → directory
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          const match = PACKAGE.exec(id.replace(/^\0/, ''));
          if (match) packages.set(match[2].replaceAll('\\', '/'), match[1]);
        }
      }
      const seen = new Map(); // text of a notice → the first package that has it
      const parts = [
        'Licences of the packages in this page\n\n'
        + 'The files in assets/ contain code of the npm packages below. `npm run build:page` in\n'
        + 'plugin/ui writes this file (plugin/ui/scripts/pageLicenses.mjs). Do not change it by hand.',
      ];
      for (const name of [...packages.keys()].sort()) {
        const directory = packages.get(name);
        const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
        const notices = existsSync(directory) ? noticeFiles(directory) : [];
        if (notices.length === 0) this.error(`The package ${name} has no licence file.`);
        const body = notices.map((path) => {
          const notice = text(path);
          const first = seen.get(notice);
          if (first !== undefined && first !== name) return `The same text as for ${first}.`;
          seen.set(notice, name);
          return notice;
        });
        parts.push(`${name} ${manifest.version}\nLicence: ${manifest.license}\n\n${body.join('\n\n')}`);
      }
      this.emitFile({
        type: 'asset', fileName: 'LICENSES.txt', source: `${parts.join(`\n\n${RULE}\n\n`)}\n`,
      });
    },
  };
}
