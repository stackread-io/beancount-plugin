# ADR 0378: Findings go to one list and get fixed beside the main work

Status: accepted, 2026-12-19. Adds rules to
[ADR 0336](0336-workflow-review-parallel-specs-and-releases.md). It does not change it.

## Context

Before spec #378, each finding that an agent saw during a spec became a full spec or got fixed in
the work where it showed. There was no light path between the two. The effects on 2026-12-18 and
2026-12-19:

- Four new specs for small findings in one day: #359, #360, #366, #370.
- Item 1 of spec #360 was repaired at the same time in the spec PR #356. Two sessions did the same
  work.
- The goal of the workflow review (spec #336) drifted to side issues.

The change is class K0. The decisions are in spec #378, from the grilling of 2026-12-19.

## Decision

1. **Path to `main` (Q1).** A finding fix uses the branch `finding/<n>-<slug>`, one PR to `main`,
   the approval of the developer in the session and a squash-merge. It is the third kind of PR to
   `main`, next to the spec PR and the release PR.
2. **Triage (Q2).** A finding is critical in three cases: it blocks the merge or the release of
   the current goal; `main` is red; it can lose book data or harm security. A critical finding is
   fixed in the current work. Each other finding becomes an issue with the label `finding`.
3. **Start and size (Q3).** Only the developer starts a finding fix. Each fix runs in its own
   session. A finding that needs more than one session, a design decision, or UI class K2 or K3
   becomes a spec.
4. **Duplicates (Q4).** Before an agent files a finding or opens a spec, it searches the open
   issues with the labels `finding`, `spec` and `ticket`, and comments on a match.
5. **Form (Q5).** A finding has the body of `.claude/skills/develop/templates/finding.md`. Each PR
   template has a section "Findings".
6. **Check (Q9).** `tests/test_design_docs.py` checks the template, the section "Findings" of the
   PR templates and the branch name in `AGENTS.md`.

The steps were in `.claude/skills/develop/findings.md`. Since spec #408, the package
`agent-dev-workflow` holds them: section [Findings](../../.claude/skills/develop/SKILL.md#findings)
of `develop`.

## Alternatives

- **A spec for each finding.** Not selected: it caused the four small specs of one day.
- **A full fast lane for each small change.** Not selected for this spec: the fast lane is part 2
  of the workflow review (Q2 of spec #336). Only `finding` issues use the new path.
- **Agents start a finding fix on their own.** Not selected: the main work drifts again.

## Consequences

- `AGENTS.md` names the branch `finding/<n>-<slug>`, the triage rule and the duplicate search.
- The release procedure in `dev/README.md` lists the finding PRs, because a squash commit is not
  a merge commit.
- The running specs #119, #359, #360, #366 and #370 finish on the old rules.

## Sources

- Spec #378, ticket #379.
