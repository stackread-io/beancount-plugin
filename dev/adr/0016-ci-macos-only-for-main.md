# ADR 0016: CI on macOS only for main, and no second run for a branch with a PR

Status: accepted, 2026-12-16. Changes the consequence about the CI in
[ADR 0006](0006-spec-branch-and-coordinator.md#consequences): the CI no longer runs on each push.
Spec [#265](https://github.com/b0r1sp/beancount-plugin/issues/265).
Amended by [ADR 0021](0021-faster-tests.md): Vitest no longer runs on macOS. The job `pytest` is
now two jobs, `python` and `ui`.

## Context

The job `pytest (macos-latest)` of `.github/workflows/tests.yml` ended as `cancelled` or `failure`
on many runs, also on `main`. The job `pytest (ubuntu-latest)` passed. The logs show two causes:

1. **No macOS runner.** 12 of 40 macOS jobs (2026-12-15) did not start: 0 steps, no runner, and
   GitHub cancelled them after about 15 minutes. The annotation of each job: "The job was not
   acquired by Runner of type hosted even after multiple attempts". These jobs come when many
   sessions push at the same time. Each push to a branch with an open PR started two runs
   (`push` and `pull_request`), so two macOS jobs.
2. **Vitest RPC timeout.** In runs 49333584490 and 49490868052, all vitest files passed on macOS.
   Then vitest stopped with `[vitest-worker]: Timeout calling "onTaskUpdate"` and exit code 1.
   Vitest takes about 350 s on macOS and about 155 s on Ubuntu.

UI class: K0. The change is to the CI only.

## Decision

- Q1: One spec issue and one PR to `main` from one session. The PR is the spec PR. No tickets.
- Q2: macOS runs only for a push to `main` and for a pull request to `main`. Ubuntu runs for each
  run.
- Q3: A push starts a run only on `main` and on `spec/**`. Other branches run through their pull
  request. The coordinator opens the spec PR late (step 12 of `develop`), so a push to a spec
  branch still starts a run.
- Q4: Vitest uses at most 2 workers on CI (`maxWorkers` in `plugin/ui/vite.config.ts`).
- Q5: The job stops after 30 minutes (`timeout-minutes`).

## Alternatives

- macOS for each pull request, with `continue-on-error`: the job still waits for a runner, and
  a cancelled job still shows a red cross.
- A different macOS runner (Intel): GitHub removes the Intel images, and the queue is not shorter.
- A `concurrency` group with `cancel-in-progress`: it does not remove the second run of the same
  commit, because `push` and `pull_request` have different refs.

## Consequences

- A ticket PR and a push to a spec branch run on Ubuntu only. A problem that only macOS shows
  appears first in the spec PR.
- A push to a branch without a pull request (other than `main` and `spec/**`) starts no run. The
  ticket session runs `tools/check.sh` itself (ADR 0006).
- Vitest runs slower on CI with 2 workers. The local run does not change.

## Sources

- Runs of `.github/workflows/tests.yml` on 2026-12-14 and 2026-12-15, read with
  `gh run view <id> --log` and `gh api repos/b0r1sp/beancount-plugin/check-runs/<job>/annotations`.
