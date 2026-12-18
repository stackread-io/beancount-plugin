# ADR 0020: Release whole specs with current tickets

Status: accepted, 2026-12-18. Adds rules to the release and the coordinator of
[ADR 0006](0006-spec-branch-and-coordinator.md),
[ADR 0008](0008-coordinator-limits-idle-waits-old-specs.md) and
[ADR 0017](0017-local-ticket-sessions-and-phase-b-in-release-turn.md). It does not change them.

## Context

The coordinator of spec #119 found five gaps (G1 to G5) in the workflow `develop`:

1. **G1.** A release could cover only some tickets of a spec. The gate of step 11 then never
   closed.
2. **G2.** A spec can wait for days without a release. Its tickets then describe an old `main`.
   Example: a ticket of #119 asks for a bar, but spec #272 made the month charts lines.
3. **G3.** A request or a review finding can match an open ticket. No rule told the agent what to
   do.
4. **G4.** A coordinator built a ticket itself, against the rule of `coordinate.md`.
5. **G5.** Nothing said that a spec with one ticket is allowed and can be short.

Also, the session of phase A had no title that starts with the spec number. The decisions are in
spec #322. The change is class K0.

## Decision

1. **Q1. Homes.** The release rules and the rule for a matching request have their home in
   [`spec.md`](../../.claude/skills/develop/spec.md). The no-build rule, the wait state of step 11
   and the rename tool have their home in
   [`coordinate.md`](../../.claude/skills/develop/coordinate.md). `SKILL.md` has short rules in
   steps 1, 3 and 5 and one mistake. `dev/workflow.html` changes only in its step list.
2. **Q2. Whole spec (G1).** Step 5 releases all open tickets of the spec. The developer decides at
   the release for each ticket that is not released. It is closed as not planned, with a comment,
   or it moves to a new spec. The only wait state of step 11 is the label `blocked`.
3. **Q3. Current tickets (G2).** At each release, before the question, the agent checks each open
   ticket against `origin/main`. It reads the commits since the creation of the spec that touch
   the files of the ticket. The result for each ticket is one of: current; updated (body changed,
   comment with the change); closed as done (comment with the commit); closed as obsolete (not
   planned). If an update changes a decision of the spec, step 2 runs again for that decision. The
   agent shows the results before it asks for the release. There is no threshold in days.
4. **Q4. Matching request (G3).** At step 1, the agent searches the open tickets. A match can
   belong to a spec with a coordinator session that is not archived. Then the agent does not take
   the spec. It tells the developer the spec and the coordinator. Otherwise the session takes the
   spec as its phase A session. It runs the check of Q3 for all tickets of the spec. Then it asks
   for the release of the whole spec. A request that also asks for something new becomes a new
   spec with a link to the old spec.
5. **Q5. No build in the coordinator (G4).** The coordinator never builds a ticket. There is no
   exception. If ways 1 and 2 fail, it uses way 3: the start prompts for the developer.
   `SKILL.md` names the mistake "They build a ticket in the coordinator session."
6. **Q6. One-ticket spec (G5).** There is no separate fast path. A spec with one ticket is a
   normal spec, allowed for a K0 or K1 change. A section of the template can be one line, or
   "none" with the reason.
7. **Q7. Session names.** At the end of step 3, the phase A session renames itself
   `Spec #<spec-n>: <title of the spec>`, without the prefix "Spec: " of the issue title. The
   ticket sessions keep `Ticket #<n>: <title of the ticket>`. A cloud session renames itself with
   `set_session_title`. The Claude desktop app has no tool: the agent tells the developer the
   title.
8. **Q8. Slices.** Spec #322 has one ticket for all changes. It is the one-ticket spec of Q6.

## Alternatives

- **Partial release with a wait state "not released".** Not selected: the gate of step 11 never
  closes, and the coordinator waits without an end.
- **A check of the tickets only after a number of days.** Not selected: one commit on `main` can
  make a ticket wrong on the same day. The check is cheap.
- **A separate fast path without a spec for small changes.** Not selected: a second path is a
  second set of rules. A one-ticket spec is short enough.
- **The coordinator builds a ticket when no session starts.** Not selected: the coordinator then
  reviews its own code, and the context of phase A mixes with the build. Way 3 gives the
  developer the start prompts.

## Consequences

- A release takes longer by the check of the tickets. The ticket sessions start on current
  tickets.
- Each spec ends with all tickets merged, closed as done, or closed as not planned.
- A second session does not take a spec while the spec names a coordinator session that is not
  archived.
- The developer finds the coordinator by the spec number at the start of the session title.

## Sources

- Spec #322, ticket #323.
- The comments of spec #119.
