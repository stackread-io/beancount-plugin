// Print the 10 slowest tests of a Vitest run.
//
// tools/check.sh runs Vitest with `--reporter=json --outputFile=<file>` and then this script:
//   node tools/vitest_slowest.mjs <file> [count]
// Vitest 3.2 has no list of the slowest tests. The JSON report has the time of each test.
// The script never fails the check: a missing or broken report gives a note and exit code 0.

import { readFileSync } from 'node:fs';
import { relative } from 'node:path';

const [file, countArg] = process.argv.slice(2);
const count = Number(countArg) || 10;

let report;
try {
  report = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.log(`No list of the slowest Vitest tests: cannot read ${file} (${error.message}).`);
  process.exit(0);
}

const tests = [];
for (const suite of report.testResults ?? []) {
  const path = relative(process.cwd(), suite.name ?? '');
  for (const test of suite.assertionResults ?? []) {
    tests.push({ seconds: (test.duration ?? 0) / 1000, name: `${path} > ${test.fullName ?? test.title}` });
  }
}
tests.sort((a, b) => b.seconds - a.seconds);

console.log(`Slowest ${Math.min(count, tests.length)} of ${tests.length} Vitest tests:`);
for (const test of tests.slice(0, count)) {
  console.log(`${test.seconds.toFixed(2).padStart(8)}s ${test.name}`);
}
