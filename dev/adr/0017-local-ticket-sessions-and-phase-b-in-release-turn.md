# ADR 0017: Local ticket sessions and phase B in the turn of the release

Status: accepted, 2026-12-16. Adds rules to the release and the coordinator of
[ADR 0006](0006-spec-branch-and-coordinator.md). It does not change ADR 0006 or
[ADR 0008](0008-coordinator-limits-idle-waits-old-specs.md).

## Context

The run of spec #247 on 2026-12-15 showed that the session of phase A can stop after the release
(step 5 of `develop`). The developer had to write "status" and then "run as afk". The causes:

1. The gate of step 5 did not say "in the same turn". A brief "phase A only" made the session
   stop.
2. When no tool started a cloud session, `spec.md` gave the developer the start prompts. That is a
   stop. The docs did not name a local session in its own worktree as the fallback.
3. `coordinate.md` named only the tools of the cloud sessions. The Claude desktop app has other
   tools, and it has no `send_later`.
4. A local ticket session did not know the facts of the local sandbox.

The decisions are in spec #267. The change is class K0.

## Decision

1. **Q3. Same turn.** The session that gets the release starts the ticket sessions in the same
   turn. A brief or a start prompt "phase A only" does not stop this. Only a message of the
   developer in the session does. AFK means: the agent works alone in its own session, a cloud
   session or a local session in its own worktree.
2. **Q4. Fallback order.** 1. a cloud session; 2. a local session in its own worktree when no
   cloud session starts, for example `cloud.available: false` with any reason; 3. the start
   prompts for the developer only when both fail. The commands are in
   [`coordinate.md`](../../.claude/skills/develop/coordinate.md#start-a-ticket-session).
3. **Q4a. Notice.** On way 2 or 3, the coordinator tells the developer in the same turn what it
   started, the reason and the consequence. A local session stops when the computer sleeps or the
   app closes.
4. **Q5. Tools.** `coordinate.md` has a table with the tool of the cloud sessions and the tool of
   the Claude desktop app for each action. Agents use only tools of the table.
5. **Q6. No local check-in.** A local ticket session wakes the coordinator with a
   `<side-sessions-event>` when it ends a turn. Locally, the coordinator schedules no check-in.
   Step 11 runs on each `<side-sessions-event>` and each message of the developer. W2 of
   ADR 0008 stays.
6. **Q7. Local facts.** The facts of the local sandbox have their home in the section "Local
   session" of [`afk.md`](../../.claude/skills/develop/afk.md). `coordinate.md` links to it.
7. **Q8. Mistake.** `AGENTS.md` names the mistake "Stopping after the release instead of starting
   phase B in the same turn." `dev/workflow.html` stays: arrow "c" from Release to Build is
   correct.

## Alternatives

- **Start prompts as the only fallback.** Not selected: the developer must act, and phase B does
  not start in the turn of the release.
- **Local sessions first.** Not selected: a cloud session continues when the computer sleeps. A
  local session does not.
- **A local check-in with a scheduled task.** Not selected: the `<side-sessions-event>` wakes the
  coordinator already, and an idle check-in is an empty turn (W2 of ADR 0008).

## Consequences

- Phase B starts in the turn of the release, also when no cloud session starts.
- Local ticket sessions need the computer and the app to stay on. The notice tells the developer.
- A local coordinator does no step 11 between two events. It depends on the
  `<side-sessions-event>` of each ticket session.

## Sources

- Spec #267, tickets #269 and #270.
- Run of spec #247 on 2026-12-15.
