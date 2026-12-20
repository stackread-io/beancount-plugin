# ADR 0408: Switch to the package agent-dev-workflow

Status: accepted, 2026-12-20. Adds to
[ADR 0336](0336-workflow-review-parallel-specs-and-releases.md) (part 3 of its order, decisions
R2-Q1, R2-Q2, R3-Q4, R3-Q5, R3-Q6, R6-Q2). It changes one reason in "Alternatives" of ADR 0336:
the merge queue (Q10). It does not change the other decisions of ADR 0336.

## Context

This repository had its own copy of the workflow: the skills `develop`, `feature-design` and
`write-docs` in `.claude/skills/`. The package `stackread/agent-dev-workflow` now holds the
workflow, with 8 skills and 4 scripts. Two copies drift apart.

Spec #408 switches this repository to a read-only copy of the package, version 1.1.0. The
grilling was on 2026-12-19 and 2026-12-20. The decisions are in spec #408. This ADR records the
three decisions that ADR 0336 does not cover: Q2, Q10 and Q11.

## Decision

| # | Decision |
| --- | --- |
| Q2 | The package checks the content of its skills. `tests/test_design_docs.py` no longer checks a copied skill file: no test of router sizes, trigger words, step files, templates or the workflow diagram. `tools/check.sh`, part `python`, runs `node .claude/workflow/scripts/check.mjs`: it fails when a copied file differs from `.claude/workflow/checksums`. The tests of the files of this repository stay: `AGENTS.md`, `dev/README.md`, the standards, the ADRs, the relative links. They name the 8 skills. |
| Q10 | No merge queue now. The ruleset of `main` stays: a pull request, the 4 required checks and "up to date". The guard of step 14 of `develop` reviews the merge of `main` into the spec branch and covers the risk. |
| Q11 | The package holds the rules that its skills need in each repository: `.claude/skills/develop/rules.md` (branch names, merges, commits, issues and PRs, findings). A fact that differs between repositories is a key of `.claude/workflow/config.md`. `AGENTS.md` keeps only the rules of this repository. |

Other results of spec #408:

- `.claude/workflow/config.md` holds the facts of this repository. It is the only file of the copy
  that this repository changes.
- The rules of this repository that the package does not have go into their existing homes (Q5):
  - EUI CR-15 stays in `dev/design-standard.md`.
  - The rules for `docs/` go into `dev/README.md`, section "Rules of this repository for
    `docs/`".
  - The sandbox rule for the tests that open a port goes into `AGENTS.md`.
  - The Beancount tools for research go into `AGENTS.md`.
- `dev/workflow.html` and `dev/workflow.png` are gone (Q6). The README of the package is the home
  of the workflow.

## Alternatives

- **Keep the tests of the skill content in this repository.** Not selected: the tests check text
  that this repository must not change. A failure has no repair here, only a gap in the package.
- **A merge queue.** Not selected (Q10): see the decision. ADR 0336 gave a different reason ("no
  organization"). The repository is now in an organization, but the guard of step 14 is enough.
- **Keep the workflow rules in `AGENTS.md`.** Not selected (Q11): each repository that uses the
  package would write the same rules again, and they would drift from the skills.

## Consequences

- An update of the workflow is a fast-lane change with
  `bash .claude/workflow/scripts/update.sh v<version>` (`dev/README.md`, section "Update the
  workflow").
- A gap of the workflow is a `finding` issue in `stackread/agent-dev-workflow`.
- Spec #48 runs at the switch. Its coordinator treats the switch like a MAJOR version (Q7).

## Sources

- Spec #408 and its tickets #409, #410, #411.
- The package `stackread/agent-dev-workflow`, tag `v1.1.0`: `README.md`, `CHANGELOG.md`.
