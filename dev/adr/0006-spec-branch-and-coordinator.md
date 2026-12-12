# ADR 0006: Spec branch, coordinator session and merge to main after approval

Status: accepted, 2026-12-11. Changes decision 9 (Q9) and decision 3 (Q3) of
[ADR 0003](0003-develop-workflow-afk.md).

## Context

In ADR 0003, each ticket ended in a draft PR to `main`, and only the developer merged. The
developer reviewed and merged each ticket alone, and started the sessions of the unblocked
tickets. The finished cloud sessions stayed open.

The developer asked for two changes on 2026-12-11:

1. After the release of a spec, the agents build all tickets and merge them into one branch of the
   spec. The developer reviews when all tickets are done. After the approval, the agent merges
   into `main`.
2. The agents archive each Claude session after its ticket is done.

UI class: K0. The change is to the workflow `develop` only.

## Decision

The decisions of the grilling on 2026-12-11 (Q1 to Q7):

1. **Spec branch (Q1).** At the release (step 5), the session of phase A creates
   `spec/<spec-n>-<slug>` from `origin/main` and pushes it.
2. **Ticket merge (Q2).** Each ticket session opens a ready PR to the spec branch and
   squash-merges it. It merges only when `tools/check.sh` passes and no finding for a "must" or
   "do not" rule is open. Otherwise it stops with the label `blocked`.
3. **Coordinator (Q3).** The session of phase A becomes the coordinator. Each ticket session sends
   it a message at the end (`send_message`). The coordinator checks the merge, archives the ticket
   session and starts the sessions of the unblocked tickets. A check-in each 60 minutes
   (`send_later`) finds a session that did not report.
4. **Archive (Q4).** The coordinator archives a ticket session after the merge of its ticket PR.
   A blocked session stays open until the developer answers in it. The coordinator stays open for
   the review.
5. **Spec PR (Q5).** When each ticket is merged, the coordinator brings the spec branch up to date
   with `main`, runs `tools/check.sh` and opens a ready PR to `main`. The coordinator repairs the
   review comments on the spec branch.
6. **Approval and merge (Q6).** The approval is a message of the developer in the coordinator
   session. GitHub does not let the author of a PR approve it, and the agents use the GitHub
   account of the developer. A GitHub comment is not an approval. After the approval, the
   coordinator merges with a merge commit, so that `main` keeps one commit for each ticket.
7. **This change (Q7).** This change is built in one session, without a spec issue, and ends in a
   draft PR that the developer merges. The rules of ADR 0003 apply until that merge.

The workflow has 14 steps now. Phase B has steps 6 to 10 (ticket session) and steps 11 and 12
(coordinator). Phase C has step 13 (review) and step 14 (merge to main).

## Alternatives

- **Each ticket session starts the next session and archives the previous one.** Not selected: a
  chain breaks when one session fails, and nobody sees the whole spec.
- **A draft PR to `main` for each ticket, as in ADR 0003.** Not selected: the developer asked for
  one review for each spec.
- **Approval as a GitHub review.** Not possible: the author of a PR cannot approve it.
- **Squash merge of the spec PR.** Not selected: one commit for a full spec hides the tickets in
  the history of `main`.

## Consequences

- An agent merges into `main`. The rule "only the developer merges" of ADR 0003 no longer applies.
  The rule "never push to `main` directly" stays.
- The coordinator session must stay open until step 14. If the developer closes it, a new session
  continues with `coordinate.md` and the spec number.
- The CI (`.github/workflows/tests.yml`) runs on each push and each PR, also on a PR to a spec
  branch. The ticket session runs `tools/check.sh` itself before the merge, so that the merge does
  not wait for the CI.
- GitHub closes an issue on a merge only into the default branch. The ticket session closes its
  ticket itself.
- The repository deletes the head branch after a merge (`delete_branch_on_merge`). This deletes
  the ticket branches and, after step 14, the spec branch.

## Additions, 2026-12-12

Spec #110 closes four gaps of the coordinator. They came up in the run of spec #48. The rules
are in [`coordinate.md`](../../.claude/skills/develop/coordinate.md).

- **W1. Stop at a limit.** A ticket session that stops at a usage or spend limit gets one message
  "Setze fort" after the reset time. Only a second stop at a limit goes to the developer.
- **W2. No idle check-ins.** When no ticket session runs and each open ticket waits for the
  developer, the coordinator schedules no check-in. The next message of the developer starts
  step 11 again.
- **W3. Spec from before ADR 0006.** The coordinator creates the spec branch for the open tickets
  and starts their sessions with the start prompt of `templates/ticket.md`. The merged tickets
  stay on `main`.
- **W4. Shared facts.** The coordinator sends a running ticket session the facts of a merged
  ticket of the same spec: names, interfaces, file paths.

Decisions of spec #110:

- **Q42. Spec #48 under ADR 0006.** The open tickets of spec #48 (#54, #55, and the work for the target group
  project manager, without a ticket number yet) run
  with the spec branch and a coordinator. The merged tickets stay on `main`.
- **Q43. Gaps W1 to W4.** One K0 change repairs them: `coordinate.md` and this ADR.

## Sources

- The tools `create_session`, `send_message`, `send_later`, `get_session` and `archive_session`
  of the Claude Code cloud sessions, read 2026-12-11.
- GitHub REST API, merge a pull request (`PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge`).
