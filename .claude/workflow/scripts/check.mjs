#!/usr/bin/env node
// The copy check of a repository that uses the package agent-dev-workflow (R3-Q4 of spec #1).
//
// update.sh copies the skills and the scripts of the package into the repository and writes the
// SHA-256 checksum of each copied file into .claude/workflow/checksums. The copy is read-only: a
// repository changes only .claude/workflow/config.md. This check fails when a copied file is
// missing or differs from its checksum, and names the file. A repository runs it in its check
// command. This script uses no npm dependency.
//
// Usage: node .claude/workflow/scripts/check.mjs [--root <dir>]
// Without --root, the root is the folder three levels above this script (the repository).
// It prints one line "-- copy: pass|FAIL" and exits 1 when the check fails.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CHECKSUMS_FILE = '.claude/workflow/checksums';

// Returns the SHA-256 checksum of a file as a hex string.
export function checksum(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

// Reads the lines "<sha256>  <path>" of a checksums file (the format of sha256sum). Ignores
// empty lines and lines that start with "#".
export function parseChecksums(text) {
  const entries = [];
  const errors = [];
  text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .forEach((line, index) => {
      if (line.trim() === '' || line.startsWith('#')) return;
      const match = /^([0-9a-f]{64}) [ *](.+)$/.exec(line);
      if (match) entries.push({ hash: match[1], path: match[2] });
      else errors.push(`${CHECKSUMS_FILE}:${index + 1}: not "<sha256>  <path>"`);
    });
  return { entries, errors };
}

// The check: each file of the checksums file exists and has its checksum.
export function checkCopy(root) {
  const errors = [];
  const file = join(root, CHECKSUMS_FILE);
  if (!existsSync(file)) {
    errors.push(`${CHECKSUMS_FILE}: missing. Run update.sh to write the copy and the checksums.`);
    return { errors };
  }
  const parsed = parseChecksums(readFileSync(file, 'utf8'));
  errors.push(...parsed.errors);
  if (parsed.entries.length === 0) {
    errors.push(`${CHECKSUMS_FILE}: no checksums. Run update.sh to write the copy and the checksums.`);
  }
  for (const { hash, path } of parsed.entries) {
    const copied = join(root, path);
    if (!existsSync(copied)) {
      errors.push(`${path}: missing. update.sh copied it.`);
    } else if (checksum(copied) !== hash) {
      errors.push(
        `${path}: differs from its checksum. Do not change a copied file: change only .claude/workflow/config.md, and give a gap of the package to the skill retro. Run update.sh to restore the copy.`,
      );
    }
  }
  return { errors };
}

export function run(root, log = console.log) {
  let errors;
  try {
    ({ errors } = checkCopy(root));
  } catch (error) {
    errors = [`the check stopped: ${error.message}`];
  }
  for (const error of errors) log(`   error: ${error}`);
  log(`-- copy: ${errors.length === 0 ? 'pass' : 'FAIL'}`);
  return errors.length === 0 ? 0 : 1;
}

function main(argv) {
  // The script is in .claude/workflow/scripts/ of the repository.
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && argv[i + 1] !== undefined) {
      i += 1;
      root = resolve(argv[i]);
    } else {
      console.error(`Unknown argument "${argv[i]}". Usage: check.mjs [--root <dir>]`);
      return 2;
    }
  }
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    console.error(`Root "${root}" is not a folder`);
    return 2;
  }
  return run(root);
}

// Compare the real paths: a path through a symlink (for example /tmp on macOS) must also run main.
function isEntryPoint() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntryPoint()) {
  process.exitCode = main(process.argv.slice(2));
}
