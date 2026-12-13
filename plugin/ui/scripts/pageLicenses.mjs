// A Vite plugin for the shipped page (`npm run build:page`): it writes LICENSES.txt.
//
// The shipped page contains the code of npm packages. The file lists each package of the bundle
// with its version, its licence and the text of its licence notice. The licences ask for this
// text next to a copy of the code.
//
// The file is JavaScript: plugin/ui has no types of Node.js. pageLicenses.d.mts gives the type.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PACKAGE = /^(.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+))[\\/]/;
const NOTICE_FILE = /^(licen[sc]e|notice|copying)/i;
const RULE = '-'.repeat(78);

const text = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trim();

/** The notice files of a package: the files in its root and the files of its folder `licenses`. */
function noticeFiles(directory) {
  const files = [];
  for (const name of readdirSync(directory).sort()) {
    if (!NOTICE_FILE.test(name)) continue;
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      files.push(...readdirSync(path).sort().map((file) => join(path, file))
        .filter((file) => statSync(file).isFile()));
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
      const directories = new Map(); // directory of a package → its name
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          const match = PACKAGE.exec(id.replace(/^\0/, ''));
          if (match) directories.set(match[1], match[2].replaceAll('\\', '/'));
        }
      }
      // One entry for each version: the bundle can have two versions of one package.
      const packages = new Map(); // "name version" → the package
      for (const [directory, name] of directories) {
        const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
        packages.set(`${name} ${manifest.version}`, { directory, licence: manifest.license });
      }
      const seen = new Map(); // text of a notice → the first package that has it
      const parts = [
        'Licences of the packages in this page\n\n'
        + 'The files in assets/ contain code of the npm packages below. `npm run build:page` in\n'
        + 'plugin/ui writes this file (plugin/ui/scripts/pageLicenses.mjs). Do not change it by hand.',
      ];
      for (const title of [...packages.keys()].sort()) {
        const { directory, licence } = packages.get(title);
        const notices = noticeFiles(directory);
        if (notices.length === 0) this.error(`The package ${title} has no licence file.`);
        const body = notices.map((path) => {
          const notice = text(path);
          const first = seen.get(notice);
          if (first !== undefined && first !== title) return `The same text as for ${first}.`;
          seen.set(notice, title);
          return notice;
        });
        parts.push(`${title}\nLicence: ${licence}\n\n${body.join('\n\n')}`);
      }
      this.emitFile({
        type: 'asset', fileName: 'LICENSES.txt', source: `${parts.join(`\n\n${RULE}\n\n`)}\n`,
      });
    },
  };
}
