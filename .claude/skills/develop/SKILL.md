---
name: develop
description: Development workflow for each change of this repository, before any code. Phase A with the developer (classify, grill or design, spec and tickets as GitHub issues, release), phase B away from keyboard (one session for each ticket, checks, docs, automated review, merge into the spec branch), phase C with the developer (review of the spec PR, approval, merge to main). Small changes take the fast lane. Use it in these cases. New request - a developer asks to create, build, add, change, fix, refactor, design or document something, in German or English, for example "erstelle", "baue", "füge hinzu", "ändere", "behebe", "fix a bug", "add a view", or "fix finding 12". Ticket session - a start prompt says "Setze Ticket #n um" or "implement ticket n". Coordinator - a message of a ticket session, a session event or a check-in of a spec. Resume - a session resumes or compacts on a branch spec/*, ticket/* or finding/*.
---

# Develop

A workflow from a request to a merged change, after the AFK pattern ("away from keyboard"). The
developer gives input before the run (grilling, spec, tickets) and after the run (review of the
diff). Automatic checks and an automatic review replace the developer during the run.

Read the facts of this repository in [`.claude/workflow/config.md`](../../workflow/config.md):
owner/repo, check command, labels, standards, surfaces, generated files, docs. Each command of
the GitHub REST API is in [`recipes.md`](recipes.md). Reply to the developer in the language of the
developer's message, with the rules of [`rules.md`](rules.md). Write issues, PRs and commits in
English.

Name each branch with the [rule for branch names](rules.md#branch-names).

## Lanes

Select the lane at step 1.

- **Fast lane:** a K0 or K1 change that fits into one session and touches no area of an open
  spec. Steps 1, 2, F1 to F4.
- **Finding fix:** the developer says "fix finding #n". Steps F1 to F4 with the `finding` issue.
- **Spec lane:** each other change. Steps 1 to 14.

## Phase A: with the developer, before the run

### 1. Classify

Read [`sweep`](../sweep/SKILL.md#short-report) and run its short report. Do not start it as a
skill. Show the short report. Act on nothing.
Search the open issues with the labels `finding`, `spec` and `ticket` for the request (recipe
"Search for duplicates"). On a match, follow [`spec.md`](spec.md#request-that-matches-an-open-issue-step-1).
Read [`classify.md`](classify.md). Set the class K0 to K3. Compare the areas of the change with
the section "Touches" of each open spec. Select the lane.

**Gate:** the developer has the short report, the class, the reason, the lane, and each match or
overlap.

### 2. Grill or design

- K1, K2, K3: start the skill [`feature-design`](../feature-design/SKILL.md) at its step 2.
- K0: start the skill [`grilling`](../grilling/SKILL.md).

**Gate:** the developer confirms the shared understanding. For K1 to K3, the gate of step 8 of
`feature-design` is met.

### 3. Write the spec

Write the spec with [`templates/spec.md`](templates/spec.md). Create it with the label `spec`
([`spec.md`](spec.md#spec-step-3)). Rename this session `Spec #<spec-n>: <title>`.

**Gate:** the spec issue exists and each section has content. The section "Touches" lists the
areas. The session has its title.

### 4. Slice into tickets

Slice the spec into vertical slices with [`templates/ticket.md`](templates/ticket.md)
([`spec.md`](spec.md#tickets-step-4)). Create each ticket as a sub-issue with the label `ticket`.
Show the developer: number, title, "blocked by".

**Gate:** each ticket has acceptance criteria, checks, rules, docs and a start prompt.

### 5. Release the tickets

The details are in [`spec.md`](spec.md#release-step-5) and
[`coordinate.md`](coordinate.md#start-of-the-coordinator-end-of-step-5).

1. Check each open ticket against `origin/main`.
2. Compare "Touches" with each open spec. For each overlap, the developer decides: serialize,
   contract owner, or proceed.
3. Ask for the release of all open tickets.
4. Add `ready-for-agent`. Write the workflow version (file of the config key "Workflow version")
   into the spec.
5. Create and push the spec branch.
6. In the same turn, start one session for each ticket without an open blocker. This session is
   now the coordinator.

**Gate:**

- Each open ticket has a result of the check against `origin/main`. Each overlap has a decision
  of the developer in the spec.
- The developer released all open tickets, or closed or moved each other ticket.
- Each released ticket has `ready-for-agent`. The spec has the line "Workflow version". The spec
  branch exists and the spec names it.
- In the turn of the release, each released ticket without an open blocker has a started
  session, or the developer has its start prompt and the reason. After a handoff, the fresh
  coordinator starts the sessions, not this session.

## Phase B: away from keyboard

Each ticket session runs steps 6 to 10 and reads [`afk.md`](afk.md) at its start. The coordinator
runs steps 11 and 12. Nobody asks the developer in phase B.

### 6. Build

Read the ticket, the spec and the documents that they name. Write the code under production
rules. Do not copy a prototype. Push a work-in-progress commit at the end of steps 6 to 9.

**Gate:** each acceptance criterion has code and a test, or a command that shows it. The branch
is pushed.

### 7. Check

Run the check command of the config until it passes ([`afk.md`](afk.md#loop-of-the-checks-step-7)).
Run the path of the end user once.

**Gate:** the check command passes, or the failure is in the PR under "Open problems".

### 8. Update the docs

Start the skill [`write-docs`](../write-docs/SKILL.md). Update each document that the ticket
names and each document that the change makes wrong. Add an entry to the changelog of the config.

**Gate:** the PR lists each changed document, or "none" and the reason.

### 9. Review automatically

Start the skill [`review`](../review/SKILL.md) in the mode "diff"
([`afk.md`](afk.md#automated-review)). Repair each "must" finding.

**Gate:** no open "must" finding. The PR lists each review finding under "Review findings".

### 10. Merge the ticket

Merge the tip of the spec branch into the ticket branch. Run the check command again. Open a PR
to the spec branch with [`templates/pr.md`](templates/pr.md). Squash-merge it. Close the ticket.
Send a message to the coordinator ([`afk.md`](afk.md#merge-the-ticket-step-10)).

**Gate:** the PR lists each filed `finding` issue under "Findings", or "none". The PR is merged
into the spec branch, the ticket is closed, the coordinator has the message. Or the ticket has
`blocked` and the coordinator has the message.

### 11. Coordinate the sessions

Run step 11 on each message of a ticket session, session event, message of the developer and
check-in ([`coordinate.md`](coordinate.md#coordinate-step-11)):

1. Run `scripts/frontier.mjs` (package) or `.claude/workflow/scripts/frontier.mjs` (repository
   that uses the package) with the states of the sessions.
2. Execute its actions: start, archive, ask the developer, open the spec PR, or wait.
3. Handle the stopped sessions and schedule the next check-in.

**Gate:** each ticket is closed and merged into the spec branch. Each ticket session is archived.

### 12. Open the spec PR

Merge `origin/main` into the spec branch. Do not commit a generated file of the config. Run the
check command on the spec branch. Open a ready PR to `main` with
[`templates/spec-pr.md`](templates/spec-pr.md) ([`coordinate.md`](coordinate.md#open-the-spec-pr-step-12)).

**Gate:** the spec PR exists and lists the `finding` issues of all tickets under "Findings", or
"none". The check command passes on the spec branch. The developer has the URL.

## Phase C: with the developer, after the run

### 13. Review the diff

The developer reads the diff and writes review comments. The coordinator repairs them on the spec
branch with steps 7 to 9 ([`coordinate.md`](coordinate.md#review-step-13)).

**Gate:** the developer writes the approval in the coordinator session.

### 14. Merge to main

The details are in [`coordinate.md`](coordinate.md#merge-to-main-step-14).

1. Guard: when `main` moved since step 12, merge `origin/main` again. Run the check command
   again. The skill [`review`](../review/SKILL.md) in the mode "lost changes" checks the merge
   commit.
2. Merge the spec PR with a merge commit.
3. Delete the `proto/*` branch of the spec.
4. Broadcast: comment "landed" on each other open spec with a spec branch. Tell its coordinator.

**Gate:** the guard passed. After a conflict resolved by hand, the developer approved again. The
spec PR is merged, the spec is closed, the broadcast is sent, and only the coordinator is open.

## Fast lane and finding fix

One session does all steps. There is no spec branch and no coordinator. The details are in
[`spec.md`](spec.md#fast-lane-and-finding-fix).

### F1. Write the ticket

Fast lane: after steps 1 and 2, write one ticket with [`templates/ticket.md`](templates/ticket.md),
without a spec, and create it with the label `ticket`. Finding fix: the `finding` issue is the
ticket. The developer approves the ticket.

**Gate:** the issue exists with acceptance criteria, and the developer approved it.

### F2. Build on a branch from main

Create `ticket/<n>-<slug>` (fast lane) or `finding/<n>-<slug>` (finding fix) from `origin/main`.
Run steps 6 to 9.

**Gate:** the gates of steps 6 to 9.

### F3. Open the PR to main

Merge `origin/main` into the branch. Run the check command again. Open a PR to `main` with
[`templates/pr.md`](templates/pr.md). Give the developer the URL.

**Gate:** the PR exists and lists each filed `finding` issue under "Findings", or "none". The
check command passes. The developer has the URL.

### F4. Merge after the approval

After the approval of the developer in the session, squash-merge the PR and close the issue.

**Gate:** the approval is a message in this session, after the last push. The PR is merged.

## Rules for all steps

- Do not skip a gate. If a gate cannot be met, tell the developer why and ask. In phase B, follow
  the stop rules of `afk.md`.
- Find facts yourself. Ask the developer only for decisions.
- A finding is a problem beside the task. Fix a critical finding in the current work. File each
  other finding with [`templates/finding.md`](templates/finding.md) and continue
  ([Findings](#findings)).
- An agent merges into `main` only a spec PR, a fast-lane PR, a finding PR or a release PR, and
  only after the approval of the developer in the session. A GitHub comment is not an approval.

<!-- end of core: the text above fits into 5,000 tokens. scripts/check.sh checks it. -->

## Terms

| Term | Meaning |
| --- | --- |
| Developer | The person who writes the request, answers the questions, releases the tickets and merges. |
| End user | The person who uses the product of the repository. The config names the surfaces. |
| HITL | Human in the loop: the developer works with the agent in the same session. Phases A and C. |
| AFK | Away from keyboard: the agent works alone in its own session, a cloud session or a local session in its own worktree. Phase B. |
| Spec | A GitHub issue with the label `spec`: the goal, the decisions and the tickets of one request. |
| Ticket | An issue with the label `ticket`: one vertical slice that fits into one session. |
| Finding | An issue with the label `finding`: a problem beside the main work. |
| Review finding | A result of the skill `review` (steps 9 and 14) or of the developer (step 13). It is not an issue. |
| Release | The developer approves the tickets. The agent then adds the label `ready-for-agent`. A version of the product is a "version release" (skill [`release`](../release/SKILL.md)). |
| Spec branch | `spec/<spec-n>-<slug>`. Each ticket of the spec merges into it. It goes to `main` only after the approval. |
| Coordinator | The session of phase A. In phase B it starts the ticket sessions, archives them and opens the spec PR. |
| Approval | An explicit message of the developer in the session, for example "approved". |
| Check command | The value in the config. The CI runs the same command. |
| Workflow version | The version of the package in the file of the config key "Workflow version" at the release of the tickets of a spec (step 5). |

## Findings

The decisions of spec `b0r1sp/beancount-plugin#378`, the origin of this section.

- **Critical:** the finding blocks the merge or the release of the current goal, `main` is red,
  or the finding can lose data or harm security. Fix it in the current work, on the current
  branch.
- **Other:** search for duplicates first (recipe "Search for duplicates"). On a match, write a
  comment on that issue. Otherwise create an issue with the label `finding` and the body of
  [`templates/finding.md`](templates/finding.md). List the number in the PR under "Findings".
  Continue the main work.
- **Start:** only the developer starts a finding fix, for example "fix finding #n". It runs in its
  own session, also in parallel to a spec, on `finding/<n>-<slug>`.
- **Size:** a finding that needs more than one session, a design decision, or class K2 or K3
  becomes a spec.

## Resume

After a resume or a compaction, find the facts first. In a repository that uses the package, the
`SessionStart` hook runs `.claude/workflow/scripts/session-facts.sh`. The hook adds the lines of
the script to the context. The package itself has no hook: run `bash scripts/session-facts.sh`.
Without the lines, run the script yourself. The section "Hook for resume" of the README of the
package `agent-dev-workflow` describes the hook and the script.

Go through the table from the top. Do each action whose fact is true. An action that ends the
session ends the list.

| Fact | Action |
| --- | --- |
| `fact not available: <reason>` | Find the fact with `git` or a recipe of [`recipes.md`](recipes.md). Do not guess it. |
| `uncommitted files` or `unpushed commits` above 0, or `the branch is not on origin` | Commit and push the work as a work-in-progress commit first. |
| `PR of ticket/…`: merged | Do the rest of step 10 (close, label, message), then end the session. |
| `ticket #<n>`: label `blocked` | The ticket waits for the developer. Do not continue it. End the session. |
| `commits against origin/spec/…`: behind above 0, on `ticket/*` | Merge the spec branch before you continue: `git merge --no-edit origin/<spec branch>`. Run the check command. |
| `commits against origin/main`: behind above 0, on `finding/*` or a fast-lane `ticket/*` | Merge `origin/main` before step F3. |
| `ticket #<n>` or `finding #<n>`: open | Continue at the first step whose gate is not met. |
| Branch `spec/*`, this session is the coordinator | Run step 11. |
| `PR of spec/…`: open | Continue at step 13. |
| `workflow version`: different | Coordinator: follow [`coordinate.md`](coordinate.md#version-of-the-workflow). A ticket session finishes on its start version ([`afk.md`](afk.md)). |

## Mistakes that agents often make

The check command tests the rules that a check can test: the size of the core part, the REST
commands only in `recipes.md`, the sections of the templates, the config. These mistakes need attention:

- They build in phase A, before the release, or they build a ticket in the coordinator session.
- They ask the developer a question during phase B and wait. Write the assumption into the PR.
- They take a GitHub comment as the approval.
- They leave the ticket sessions open after the merge. The coordinator archives each one.
- They write a ticket that changes only one layer ("all models", then "all views").
- They report "all checks pass" without the output of the check command.
- They review their own code instead of starting the skill `review`.
- They copy the prototype into `main`.
- They fix a finding that is not critical in the current work, or start a finding fix on their
  own.
