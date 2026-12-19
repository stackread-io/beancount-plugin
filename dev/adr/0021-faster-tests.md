# ADR 0021: Faster tests, and Vitest only on Ubuntu

Status: accepted, 2026-12-18. Amends [ADR 0016](0016-ci-macos-only-for-main.md): Vitest no longer
runs on macOS. The rule "macOS only for `main`" of ADR 0016 stays for the job `python`.
Spec [#330](https://github.com/b0r1sp/beancount-plugin/issues/330).

## Context

The checks were too slow, and Vitest was flaky on macOS. Measured on 2026-12-18:

| Measurement | Value |
| --- | --- |
| Local `tools/check.sh`, cold, 4 CPU | 443 s: Vitest 251 s, pytest 150 s, other steps about 40 s |
| CI job `pytest (ubuntu-latest)`, last 100 runs | median 370 s, p90 497 s |
| CI job `pytest (macos-latest)`, last 100 runs | median 482 s, p90 617 s. 25 of 53 jobs failed or were cancelled |
| Growth of the Ubuntu job | 28 s on 2026-12-08, 374 s on 2026-12-18 |
| Runs that failed only on macOS | 29. All failures are in Vitest, mostly `Timeout calling "onTaskUpdate"` |
| Size | pytest: 41 files, 1,175 items. Vitest: 82 files, 1,480 tests |

The causes:

- Vitest rendered full EUI pages in jsdom 25. Its `getComputedStyle` is slow, and the `*ByRole`
  queries call it.
- pytest ran in one process. Each write to a test book starts `bean-check` and makes a git commit,
  about 800 times per run.
- `tools/check.sh` ran all steps one after the other. Two checks ran twice.
- The CI ran all steps in one job, also Vitest on macOS.

UI class: K0. The end user sees no change.

## Decision

The decisions of spec #330. The spec has no Q17.

1. **Q1. Targets.** Local `tools/check.sh` takes at most 2.5 min on 4 CPU. Each CI job takes at
   most 3 min. No step may grow again unnoticed.
2. **Q2. Scope.** Speed and the Vitest flakes. No audit of the test quality.
3. **Q3. Guardrail.** No test is deleted or made weaker to gain speed. The `TreeTable` and
   `Sparkline` tests compare computed values instead of raw CSS text, with the same rule. A check
   that runs twice may run once.
4. **Q4. Upgrades.** Only jsdom 25 → 31.3.0. Vitest 5 is a later, separate spec. No Vite 8, no
   TypeScript 7.
5. **Q5. macOS in CI.** macOS runs only the part `python` (pytest and docs site). Vitest runs on
   Ubuntu only. The rule "macOS only for `main`" of ADR 0016 stays.
6. **Q6. Delivery.** One spec with one ticket for each lever, through `develop`.
7. **Q7. pytest workers.** `pytest-xdist` is in the group `test`. `tools/check.sh` runs
   `pytest -n auto --dist worksteal`. There is no pytest config, so a plain `pytest` call stays on
   one process, and `-s` and `--pdb` work.
8. **Q8. `bean-check` in tests.** No change. The tests keep the real write path.
9. **Q9. More Vitest levers.** (a) Environment `node` for the `*.test.ts` files (Vitest
   `projects`). (b) An Emotion cache with `speedy: true` in tests, kept only at a gain of at least
   10 %. (c) `css.include` for the two chart CSS files instead of `css: true`. Rejected: Testing
   Library `defaultHidden: true` and `pointerEventsCheck: Never`, because they make tests weaker.
10. **Q10. Flakes.** First repair the "not wrapped in act(...)" warnings. Then 3 workers on CI,
    only after 20 green runs (Q20).
11. **Q11. CI structure.** Two jobs: `python` (Ubuntu, plus macOS for `main`) and `ui` (Ubuntu
    only). Each job runs `tools/check.sh --part python|ui`. `setup-node` has `cache: npm`. A
    `concurrency` group cancels a superseded run on each ref except `main`.
12. **Q12. Path filters.** None.
13. **Q13. Local parallel run.** Without `--part`, the parts `python` and `ui` run at the same
    time. Each part writes its own log, and `tools/check.sh` prints the logs in a fixed order.
    `--serial` keeps the old order. `-n auto` stays, because `-n 2` was not faster in the
    parallel mode.
14. **Q14. Checks that ran twice.** `tools/check.sh` no longer runs `check_ui_standard --all` and
    `gen_ui_types --check`: their tests run them. The pytest step leaves out
    `tests/test_docs_site.py` and `tests/test_issue_forms.py`: the docs step runs them.
15. **Q15. Guard against new growth.** `tools/check.sh` prints the seconds of each step and the 10
    slowest tests of pytest and of Vitest. No time limit fails a run.
16. **Q16. Only affected tests.** No. The full `tools/check.sh` runs before each commit.
17. **Q18. Docs.** This ADR. `dev/README.md`, section "Tests". The header of `tools/check.sh`.
18. **Q19. Proof.** Median of 10 CI runs on the spec branch: job `ui` and job `python` each at
    most 3 min. Local `tools/check.sh` at most 2.5 min on 4 CPU. Each ticket PR gives the seconds
    before and after, measured on the same machine.
19. **Q20. 3 Vitest workers.** The tickets keep 2 workers on CI. The coordinator raises the value
    to 3 in a separate small PR after 20 green CI runs with no `onTaskUpdate` error.
20. **Q21. Class.** K0.
21. **Q22. Tickets.** Five tickets: #331, #332, #333, #334 and #335.

## Alternatives

- **Vitest `--pool=threads --no-isolate`.** Rejected: 45 of 82 files failed, for a gain of 26 s.
- **happy-dom, `pool: 'vmThreads'`, `isolate: false`.** Out of scope of spec #330. Not tried.
- **Path filters in CI (`dorny/paths-filter`, `on.paths`).** Out of scope of spec #330 (Q12).
- **Larger runners or Vitest sharding.** Out of scope of spec #330.
- **Only the affected tests (`pytest-testmon`, `vitest --changed`).** Rejected (Q16).
- **Vitest on macOS with `continue-on-error`.** Rejected: the job still waits for a runner, and a
  failure shows a red cross.

## Consequences

Measured results of the tickets, each on the same machine before and after:

| Ticket | PR | Change | Before | After |
| --- | --- | --- | --- | --- |
| #331 | [#342](https://github.com/b0r1sp/beancount-plugin/pull/342) | jsdom 31.3.0 | Vitest 194.9 s | Vitest 102.9 s |
| #332 | [#349](https://github.com/b0r1sp/beancount-plugin/pull/349) | `tools/check.sh` parallel, with `--part` | 295 s | 159 s |
| #333 | [#346](https://github.com/b0r1sp/beancount-plugin/pull/346) | Environment `node`, `css.include` | Vitest median 90.66 s | Vitest median 83.09 s |
| #334 | [#345](https://github.com/b0r1sp/beancount-plugin/pull/345) | Repair of the act warnings | 86 act warnings, 4,429 lines of Vitest output | 0 act warnings, 613 lines |

- Ticket #333 removed the `speedy` Emotion cache: it gave only 0.5 %, less than the 10 % of Q9.
- The CI has two jobs, `python` and `ui`, that run at the same time. A ticket PR shows
  `python (ubuntu-latest)` and `ui`. A push to `main` and a pull request to `main` add
  `python (macos-latest)`.
- A problem that only macOS shows in Vitest no longer shows in CI. The developers on macOS find
  it with the local `tools/check.sh`.
- A second push to the same pull request or spec branch cancels the older run. A run on `main`
  always runs to its end.
- The job `ui` restores the npm cache. `npm ci` takes less time on the second run.
- Vitest keeps 2 workers on CI until the coordinator raises it (Q20).

## Addendum: spec #360

- Q5 of spec #360: in the part `ui` of `tools/check.sh`, the build and Vitest run at the same
  time, after the install. `--serial` keeps the old order. No second CI job. Ticket #362:
  `tools/check.sh --part ui` 138 s before, 113 s after, on 4 CPU.
- Q6 of spec #360: `tools/check.sh` runs `npm ci` again when the hash of
  `plugin/ui/package-lock.json` differs from the hash of the last `npm ci`.
- Q4 of spec #360 replaces Q20 of this ADR. Q20 asked for 20 green CI runs before 3 workers. Q4
  asks for 5 runs of the job `ui` with no `onTaskUpdate` error. Reason: Vitest no longer runs on
  macOS, and the act warnings are 0 (#334).
- Ticket #363 ran the job `ui` 5 times with 3 workers, on the part `ui` of Q5. No run had the
  error `Timeout calling "onTaskUpdate"` or a test timeout. The job took 401 s, 257 s, 412 s,
  302 s and 314 s: median 314 s. So Vitest uses 3 workers on CI.
- The job times have a large spread between runs. With 2 workers, on the same part `ui`, the job
  took 244 s and 291 s before the 5 runs, and 354 s and 404 s just after them: median 323 s.
  The medians are close: 314 s with 3 workers, 323 s with 2. The spread is larger than the
  difference. Each run with 3 workers took more than 200 s. The target of spec #360, a median
  of at most 180 s and no run over 200 s, is not met with 2 or 3 workers.

## Sources

- Spec #330 and tickets #331 to #335.
- Runs of `.github/workflows/tests.yml` from 2026-12-08 to 2026-12-18, read with
  `gh api repos/b0r1sp/beancount-plugin/actions/runs/<run_id>/jobs`.
