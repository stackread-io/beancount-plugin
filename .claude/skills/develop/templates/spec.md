# Spec: <result for the end user>

Labels: `spec`. Language: English. No personal data, no real book data.

## Goal

<What is wrong or missing today. What is true for the end user after the change.>

## Classification

- UI class: K<0|1|2|3> — <reason from classify.md>
- Surfaces: <chat answer | tool message | Excel workbook | report UI | none>
- Release impact: <none | patch | minor | major> — <reason>. Before 1.0, "minor" is a new
  feature. The release proposes its version from this line (`dev/README.md`, section "Make a
  release").

## Design

- K1 to K3: ADR `dev/adr/<spec-n>-<slug>.md` (the spec number with 4 digits), prototype branch `proto/<YYYY-MM-DD>-<slug>`, run
  folder `dev/design/runs/<YYYY-MM-DD>-<slug>/`.
- K0: none.
- Modules of the standards: design <…>, language <…>.

## Decisions

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | <…> | <…> | <rule identifiers or "—"> |

## Scope

- <behaviour that the change adds or changes>

## Out of scope

- <behaviour that an AFK agent must not add, even when it sees a gap>

## Tickets

Filled in step 4. Tickets without an open blocker run in parallel.

- Spec branch: `spec/<spec-n>-<slug>`
- Coordinator session: <session ID, filled in step 5>

- [ ] #<n> <title> — blocked by: <#m | none>
