# ADR 0359: Vitest 5, and the job ui on macOS again for main

Status: accepted, 2026-12-19. Amends [ADR 0021](0021-faster-tests.md): Q4 (Vitest 5 is a later,
separate spec), Q5 (Vitest on Ubuntu only), Q11 (the job `ui` on Ubuntu only) and the reason of
Q4 of spec #360 in its addendum (3 workers because Vitest no longer runs on macOS). The rule "macOS only for `main`" of
[ADR 0016](0016-ci-macos-only-for-main.md) now applies to both jobs.
Spec [#359](https://github.com/b0r1sp/beancount-plugin/issues/359).

## Context

The job `pytest (macos-latest)` failed on PR #317 (run 50309105170, attempts 1 and 3), although
each test passed. Vitest reported "Test Files 78 passed (78)" and "Tests 1320 passed (1320)".
Then it reported one unhandled error, `[vitest-worker]: Timeout calling "onTaskUpdate"`, and
exited with code 1. ADR 0021 then moved Vitest to Ubuntu only. So a problem that only macOS shows
in Vitest no longer shows in CI.

The cause is in Vitest 3.2.7, not in the tests:

- Each RPC call of a test worker to the main process has a fixed timeout of 60 s: the
  `DEFAULT_TIMEOUT` of `birpc`. No option of Vitest changes it. `testTimeout` does not control it.
- Slow synchronous code in the worker blocks the answer to `onTaskUpdate`. Here, this code is the
  render of EUI pages in jsdom on the slow macOS runner. The maintainers of Vitest give this cause
  in vitest-dev/vitest#8164. They connect the regression to vitest-dev/vitest#7700, which sends
  `onTaskUpdate` during the run.
- The maintainers did not link the RPC timeout to `testTimeout` (vitest-dev/vitest#8168): "rpc
  messaging has nothing to do with the test".
- Fewer workers do not remove the error. Our run 50309105170 had 2 workers (ADR 0016, Q4).
  vitest-dev/vitest#11082 reports the same for Vitest 3.2.7.
- Vitest 4 and later turn this timeout off on the worker side: `timeout: -1`
  (vitest-dev/vitest#8297, from `v4.0.0-beta.4`). We found no backport to Vitest 3.2.x.

UI class: K0. The end user sees no change.

## Decision

The decisions of spec #359. Q8 replaced Q1.

1. **Q1, Q8. Repair.** `plugin/ui` uses Vitest `^5.1.2`. No higher `testTimeout`, no patch of
   `node_modules`, no downgrade.
2. **Q2. Config.** Vitest 4 removed `test.poolOptions`. The Node flags of the workers (spec #268)
   are now `test.execArgv` in `plugin/ui/vite.config.ts`.
3. **Q3. Process.** One spec, one spec branch, one PR to `main`, no tickets, as in ADR 0016.
4. **Q4. Proof.** `tools/check.sh` passes. The job `ui (macos-latest)` of the spec PR passes
   twice: the first run and one re-run.
5. **Q5. Branch.** `spec/359-vitest-4-rpc-timeout`. The name stays after Q8, because the branch
   was already on GitHub.
6. **Q6. macOS in CI.** The job `ui` gets the matrix of the job `python`: Ubuntu for each run,
   macOS for a push to `main` and a pull request to `main`.
7. **Q7. Workers.** The step from 2 to 3 workers on CI stays with ADR 0021: Q20, replaced by Q4
   of spec #360. Ticket #363 made the step on Ubuntu before this spec reached `main`. Its reason
   "Vitest no longer runs on macOS" no longer holds. The job `ui` runs with 3 workers on macOS
   too, and the proof of Q4 ran with 3 workers.
8. **Q9. Popover tests.** Eight tests of `plugin/ui/src/frame/AppFrame.test.tsx` click an item
   or press Escape in a popover right after it opens. Each test now finds the popover with the
   helper `findStablePopover`. The helper waits until EuiPopover is stable: the panel has no
   `pointer-events: none`, and the focus is inside the popover. Each check of the tests stays.

## Alternatives

- **Vitest 4.1.12.** It has the same `timeout: -1` and passed all tests. Rejected (Q8): Vitest 5
  is the current version, and ADR 0021 Q4 already planned it.
- **A higher `testTimeout` or fewer workers.** Rejected: neither controls the RPC timeout.
- **A patch of the timeout in `node_modules` (`patch-package`).** Rejected: fragile on each update.
- **Vitest on Ubuntu only (ADR 0021, Q5).** Rejected: macOS problems of Vitest stay hidden.

## Consequences

- The job `ui` shows as `ui (ubuntu-latest)`. A push to `main` and a pull request to `main` add
  `ui (macos-latest)`. The rules
  of ADR 0016 for macOS runners apply to it: GitHub can cancel it when no runner is free.
- Vitest 5 needs Node.js `^22.12.0 || ^24.0.0 || >=26.0.0` and Vite `^6.4.0 || ^7.0.0 || ^8.0.0`. CI uses Node.js 22.
  Node.js 25 is not supported: npm gives a warning only.
- Vitest 5 sets `clearMocks: true` by default. Each test of `plugin/ui` passes with it.
- `npm install` of npm 10.9.9 failed on the change of the version with
  `Cannot read properties of null (reading 'edgesOut')`. npm 11 wrote the lock file. `npm ci` of
  npm 10.9.9 reads it.
- The lock file changes only Vitest and its own dependencies.
- The first run of `ui (macos-latest)` on Vitest 5 had no RPC timeout, but 2 of 1480 tests failed:
  after Escape, the focus stayed on the body. The re-run passed all 1480 tests. After the merge
  of `main`, one more test failed on macOS: a click on a menu item found `pointer-events: none`.
  The cause is in `@elastic/eui/es/components/popover/popover.js`. The panel has
  `pointer-events: none` until the next animation frame after the open. The focus trap and the
  return of the focus start only when the open is stable (`isOpenStable`). A test that acts
  before that point fails. In jsdom, the dialog exists before both points; on Linux,
  `findByRole` returns only after them, so the error occurs only on the slower macOS runner. Q9
  repairs the tests.

## Sources

- Run 50309105170 of `.github/workflows/tests.yml`, jobs 155182471499 and 155203249052, read with
  `gh api repos/b0r1sp/beancount-plugin/actions/jobs/<job>/logs` on 2026-12-18.
- vitest-dev/vitest issues #8164, #11082, #6479 and pull requests #7700, #8168, #8297, read on
  2026-12-18.
- `vitest/dist/chunks/rpc.*.js` of Vitest 3.2.7 (no timeout option, `birpc` default 60 s),
  4.1.12 and 5.1.2 (`timeout: -1`), read on 2026-12-19.
- Migration guide of Vitest 4 (`v4.vitest.dev/guide/migration`) and of Vitest 5
  (`vitest.dev/guide/migration`), read on 2026-12-19.
