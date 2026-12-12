# ADR 0008: Coordinator after a limit, without idle check-ins, for old specs, with shared facts

Status: accepted, 2026-12-12. Adds rules to the coordinator of
[ADR 0006](0006-spec-branch-and-coordinator.md).

## Context

The run of spec #48 showed four gaps of the coordinator of ADR 0006. Two ticket sessions stopped at
a spend limit, and a message "continue" after the reset started both again. The open tickets of
spec #48 waited for the developer for days, and a check-in each 60 minutes would have been an
empty turn each time. Spec #48 started under ADR 0003, and ADR 0006 has no rule for it. Two
tickets that ran in parallel needed the same account names. The decisions are in spec #110. The
change is class K0.

## Decision

The rules are in [`coordinate.md`](../../.claude/skills/develop/coordinate.md).

1. **W1. Stop at a limit.** A ticket session that stops at a usage or spend limit gets one message
   "Setze fort" after the reset time. Only a second stop at a limit goes to the developer.
2. **W2. No idle check-ins.** When no ticket session runs and each open ticket waits for the
   developer, the coordinator schedules no check-in. The next message of the developer starts
   step 11 again.
3. **W3. Spec from before ADR 0006.** The coordinator creates the spec branch for the open tickets
   and starts their sessions with the start prompt of `templates/ticket.md`. The merged tickets
   stay on `main`.
4. **W4. Shared facts.** The coordinator sends a running ticket session the facts of a merged
   ticket of the same spec: names, interfaces, file paths.
5. **Q42. Spec #48 under ADR 0006.** The open tickets of spec #48 (#54, #55, and the work for the
   target group project manager, without a ticket number yet) run with the spec branch and a
   coordinator. The merged tickets stay on `main`.
6. **Q43. Gaps W1 to W4.** One K0 change repairs them: `coordinate.md` and this ADR.

## Alternatives

- **A section "Additions" in ADR 0006.** Not selected: an accepted ADR does not change
  (`.claude/skills/write-docs/developer.md`). Ticket #111 first wrote the section there; the
  coordinator moved it into this ADR.
- **The developer resumes a session after a limit.** Not selected: the cause is not a question,
  and one message after the reset is enough.

## Consequences

- A coordinator that has nothing to do ends its turn without a check-in. The developer starts it
  again with a message in the coordinator session.
- A spec from before ADR 0006 gets a spec branch only for its open tickets. Its spec PR holds only
  these tickets.

## Sources

- Spec #110, ticket #111, PR #117.
- Run of spec #48: sessions of tickets #50 and #53 on 2026-12-10 and 2026-12-11.
