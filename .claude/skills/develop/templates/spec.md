# Spec: <result for the end user>

Labels: `spec`. Language: English. No personal data, no real user data.

Workflow version: <content of the file of the config key "Workflow version", filled in at the
release of the tickets (step 5)>

## Goal

<What is wrong or missing today. What is true for the end user after the change.>

## Classification

- UI class: K<0|1|2|3> — <reason from classify.md>
- Surfaces: <surfaces of the config that change | none>
- Release impact: <none | patch | minor | major> — <reason>

## Design

- K1 to K3: ADR `<spec-n>-<slug>.md` (the spec number with 4 digits) in the ADR folder of the
  config, prototype branch `proto/<YYYY-MM-DD>-<slug>`, run folder `<YYYY-MM-DD>-<slug>/` in the
  run folder of the config.
- K0: none.
- Modules of the standards of the config: <…>

## Touches

- <area: a folder, a file of shared rules, an interface or a behaviour>

Overlap with open specs:

- <spec #m: shared area — serialize | contract owner | proceed (decision of the developer)> | none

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
