---
name: develop
description: Development workflow for every change of this repository, before any code. Three phases after the AFK pattern - with the developer before (classify, design with feature-design or grilling, spec and tickets as GitHub issues, release, spec branch), away from keyboard, started in the turn of the release (each ticket in its own session, a cloud session or a local session in its own worktree, with checks, docs, automated review and a merge into the spec branch; a coordinator session archives the finished sessions and opens the spec PR), with the developer after (review of the diff, approval, merge to main). Use when a developer of this repository asks to create, build, add, change, fix, refactor, design or document something, in German or English, with any wording, for example "erstelle eine Funktion …", "erstelle eine Übersicht …", "baue eine Seite …", "füge … hinzu", "ändere …", "behebe …", "Fehler", "neue Ansicht", "neuer Bericht", "Dashboard", "Import", "Prüfung", "Abgleich", "Regel", "Meldung", "Refactoring", "create a function", "add a view", "build an overview", "fix a bug", "implement ticket 12", "setze Ticket 12 um".
---

# Develop

A reproducible workflow from a request to a merged change. It follows the AFK pattern ("away from
keyboard"): an agent that works alone picks a default for each open question and builds on it.
So the developer gives input **before** the run (grilling, spec, tickets) and **after** the run
(review of the diff), not during the run. Automatic checks and an automatic review replace the
attention of the developer during the run. The run ends in something to review: one spec PR from the
spec branch to `main`. The developer reviews it before it gets to `main`.

The diagram of the workflow is [`dev/workflow.html`](../../../dev/workflow.html)
([`dev/workflow.png`](../../../dev/workflow.png)).

Reply to the developer in the language of the developer's message, in the style of the replies in
`AGENTS.md`. Write issues, PRs, commits and code comments in English. Write UI text in German
(Austria). The audiences and their rules are in [`dev/language-standard.md`](../../../dev/language-standard.md#audiences).

## Terms

| Term | Meaning |
| --- | --- |
| Developer (Entwickler) | The person who writes the request, answers the questions, releases the tickets and merges. |
| End user (Endnutzer) | The person who uses the plugin: in the chat, in the report, in the workbook. |
| HITL | Human in the loop: the developer works with the agent in the same session. Phases A and C. |
| AFK | Away from keyboard: the agent works alone in its own session, a cloud session or a local session in its own worktree. Phase B. |
| Spec | A GitHub issue with the label `spec`. It holds the goal, the decisions and the list of tickets of one request. |
| Ticket | A sub-issue of a spec with the label `ticket`. It holds one vertical slice that fits into one session. |
| Release | The developer approves the tickets. The agent then adds the label `ready-for-agent`. |
| Spec branch | The branch `spec/<spec-n>-<slug>`. Each ticket of the spec gets merged into it. It goes to `main` only after the approval. |
| Coordinator | The session of phase A. In phase B it starts the ticket sessions, archives each finished session and opens the spec PR. |
| Spec PR | The PR from the spec branch to `main`. The developer reviews it in phase C. |
| Approval | An explicit message of the developer in the coordinator session, for example "approved". For a finding PR, the message is in the session of the finding fix. A GitHub review or comment is not an approval. |
| Check command | `tools/check.sh`. It runs all automatic checks. The CI runs the same command. |
| Finding | A problem that an agent sees beside the current work. A non-critical finding becomes an issue with the label `finding`. |
| Finding PR | The PR from `finding/<n>-<slug>` to `main` that fixes one `finding` issue. |

## Phase A: with the developer, before the run

### 1. Classify

For a request "fix finding #<n>", skip the phases. Follow
[`findings.md`](findings.md#fix-a-finding).

Search the open tickets for the request first. On a match, follow
[`spec.md`](spec.md#request-that-matches-an-open-ticket-step-1). Then read [`classify.md`](classify.md).
Set the UI class K0, K1, K2 or K3.

**Gate:** you told the developer the class and the reason, or the open spec that the request
matches.

### 2. Design or grill

- K1, K2, K3: start the skill [`feature-design`](../feature-design/SKILL.md) at its step 2. It
  loads the [design standard](../../../dev/design-standard.md) and the
  [language standard](../../../dev/language-standard.md), researches, plans, grills, prototypes,
  reviews and records an ADR.
- K0: read [`grilling.md`](grilling.md) and grill the developer about the change. The roots of
  the tree: the goal, the behaviour before and after, the affected modules, the tests that prove
  the change, the risks for the book data. For a docs-only change, the roots are the reader, the
  home and the question of the reader.

**Gate:** the developer confirms the shared understanding. For K1 to K3, the gate of step 8 of
`feature-design` is met.

### 3. Write the spec

Read [`spec.md`](spec.md). Write the spec with [`templates/spec.md`](templates/spec.md) and create
it as a GitHub issue with the label `spec`. Then rename this session
`Spec #<spec-n>: <title of the spec>`, without the prefix "Spec: ".

**Gate:** the spec issue exists. Each section of the template has content. The session has the
title `Spec #<spec-n>: <title of the spec>`, or the developer has it.

### 4. Slice into tickets

Read [`spec.md`](spec.md), section "Tickets". Slice the spec into vertical slices with
[`templates/ticket.md`](templates/ticket.md). Create each ticket as a sub-issue of the spec with the
label `ticket`. Show the developer the list: number, title, "blocked by".

**Gate:** each ticket has acceptance criteria, check commands, rules, docs and a start prompt.

### 5. Release the tickets

Check each open ticket of the spec against `origin/main`. Show the results. Then ask the
developer for the release of all open tickets of the spec. The release replaces a separate
approval of a plan. The developer closes each ticket that is not released, or moves it to a new
spec.

After the release, add the label `ready-for-agent` to each released ticket. Create the spec
branch from `origin/main` and push it. In the same turn, start one session for each ticket without
an open blocker, with the start prompt of the ticket. From now on, this session is the
coordinator. Use the first way that works: a cloud session, then a local session in its own
worktree, then the start prompts for the developer. The commands are in
[`spec.md`](spec.md#release-step-5).

**Gate:**

- Each open ticket of the spec has a result of the check against `origin/main`.
- The developer released all open tickets, or closed or moved each ticket that is not released.
- Each released ticket has the label `ready-for-agent`. The spec branch exists on GitHub. The
  spec lists it.
- In the turn of the release, each released ticket without an open blocker has a started session,
  or the developer has its start prompt and the reason why no session started.
- A brief or a start prompt "phase A only" does not stop phase B after the release. Only a
  message of the developer in this session stops it.

## Phase B: away from keyboard

Two kinds of session work in phase B. Each ticket session runs steps 6 to 10 for one ticket. The
coordinator runs steps 11 and 12 for the spec. Nobody asks the developer in phase B.

A ticket session reads [`afk.md`](afk.md) at its start. It has the rules for open questions, for
the loop of the checks, for a stop and for the merge of the ticket.

### 6. Build

Read the ticket, the spec and the documents that they name. Load the modules that the ticket
names. Write the code for `main` under production rules. Do not copy a prototype.

**Gate:** each acceptance criterion of the ticket has code and a test.

### 7. Check

Run `tools/check.sh` until it passes. Run the path of the end user once (`afk.md`).

**Gate:** `tools/check.sh` passes, or the failure is in the PR under "Open problems".

### 8. Update the docs

Start the skill [`write-docs`](../write-docs/SKILL.md). Update each document that the ticket names
under "End-user docs" and "Developer docs", and each document that the change makes wrong:
`README.md`, `plugin/README.md`, `docs/`, `dev/`, the skills, `AGENTS.md`, `CLAUDE.md`. Render the
PNG of each changed diagram again.

**Gate:** the PR lists each changed document, or "none" and the reason.

### 9. Review automatically

Send a sub-agent with a fresh context. It did not write the code. Give it the instruction in
[`afk.md`](afk.md#automated-review). Repair each finding for a "must" or "do not" rule.

**Gate:** no open finding for a "must" or "do not" rule.

### 10. Merge the ticket

Open a PR to the spec branch with [`templates/pr.md`](templates/pr.md). Squash-merge it only when
`tools/check.sh` passes and no finding for a "must" or "do not" rule is open. Close the ticket.
Send a message to the coordinator. The steps are in [`afk.md`](afk.md#merge-the-ticket-step-10).
Otherwise follow the stop rules of `afk.md`: no merge, label `blocked`.

**Gate:** the ticket PR is merged into the spec branch, the ticket is closed and the coordinator
has the message. Or the ticket has the label `blocked` and the coordinator has the message.

### 11. Coordinate the sessions

Read [`coordinate.md`](coordinate.md). For each message of a ticket session, each session event
(`<child-session-event>`, `<side-sessions-event>`), each message of the developer and each
check-in:
check the merge, archive the finished ticket session, start the sessions of the tickets that are
now unblocked. Repeat until each ticket of the spec is merged.

**Gate:** each ticket of the spec is closed and its PR is merged into the spec branch. Each ticket
session is archived.

### 12. Open the spec PR

Bring the spec branch up to date with `main`. Build the shipped page and commit it when it
changed. Run `tools/check.sh --page` and the path of the end user once. Open a ready PR from the spec branch to `main` with
[`templates/spec-pr.md`](templates/spec-pr.md). Tell the developer that the PR is ready for review
(`coordinate.md`).

**Gate:** the spec PR exists, `tools/check.sh --page` passes on the spec branch, and the developer
has the URL.

## Phase C: with the developer, after the run

### 13. Review the diff

The developer reads the diff of the spec PR, not only its description. The developer writes the
feedback as review comments. The coordinator repairs them on the spec branch, with steps 7 to 9
for each repair. It runs `tools/check.sh` again after each repair.

**Gate:** the developer writes the approval in the coordinator session.

### 14. Merge to main

After the approval, the coordinator merges the spec PR into `main` with a merge commit. The merge
closes the spec. The steps are in [`coordinate.md`](coordinate.md#merge-to-main-step-14).

**Gate:** the spec PR is merged, the spec is closed, and no session of the spec is open except the
coordinator.

## Findings

Sort each finding in each phase and each session: fix a critical finding in the current work,
file each other finding as a `finding` issue, list the numbers in the PR, section "Findings". The
criteria and the steps are in [`findings.md`](findings.md#sort-a-finding). A finding fix starts
only on a request of the developer ([`findings.md`](findings.md#fix-a-finding)).

## Rules for all steps

- Do not skip a gate. If a gate cannot be met, tell the developer why and ask. In phase B, follow
  the stop rules of `afk.md`.
- Find facts yourself. Ask the developer only for decisions.
- Name the rule identifier for each decision that a rule of the standards controls.
- Real book data stays local. Use the demo data and the anonymized fixtures in commits, issues
  and screenshots.
- Commit as `b0r1sp <b0r1sp@users.noreply.github.com>`, without agent lines (`AGENTS.md`).
- An agent merges only these kinds of PR: a ticket PR into its spec branch (step 10), the spec PR
  into `main` after the approval (step 14), a finding PR into `main` after the approval
  ([`findings.md`](findings.md#fix-a-finding)), and a release PR into `main` after the approval
  ([`dev/README.md`](../../../dev/README.md#make-a-release)). An agent never pushes to `main`
  directly.

## Mistakes that agents often make

- They build in phase A, before the release.
- They build a ticket in the coordinator session.
- They ask the developer a question during phase B and wait. Write the assumption into the PR.
- They merge the spec PR without the approval of the developer in the session, or they take a
  GitHub comment as the approval.
- They leave the ticket sessions open after the merge. The coordinator archives each one.
- They write a ticket that only one layer changes ("all models", then "all views").
- They report "all checks pass" without the output of `tools/check.sh`.
- They forget the docs, or they update `README.md` but not the diagram. Start `write-docs` in
  step 8.
- They review their own code instead of a sub-agent with a fresh context.
- They copy the prototype into `main`.
