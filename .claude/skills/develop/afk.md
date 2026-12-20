# Phase B: Build a ticket away from keyboard

You work alone. Nobody answers a question during this session. You merge your ticket into the
spec branch. The developer reads the result of all tickets later in the spec PR. Read this file
at the start of each AFK session.

The start prompt names the repository, the spec branch (`spec/<spec-n>-<slug>`), the ID of the
coordinator session and the ticket branch (`ticket/<n>-<ticket-slug>`). The facts of the
repository are in [`.claude/workflow/config.md`](../../workflow/config.md). Each command of the
REST API is in [`recipes.md`](recipes.md).

A ticket session finishes on the workflow version of its start. A new version on `main` does not
change the rules of a running ticket session.

## Start

If the session runs in a local worktree, not in a cloud container, read
[Local session](#local-session) before step 1.

1. Read the ticket and its comments (recipes "Read an issue", "Read the comments of an issue").
   Read the spec that it names, and each document that the ticket or the spec names.
2. Check the label `ready-for-agent` (recipe "Read the labels of an issue"). If the ticket does
   not have it, stop: comment "Not released." on the ticket and end the session.
3. Check each "blocked by" issue (recipe "Read the state of an issue"). If one is open, stop:
   comment on the ticket which blocker is open and end the session.
4. Always work on the ticket branch `ticket/<n>-<ticket-slug>` that the start prompt names. The
   name in the start prompt is the permission of the developer to use it instead of the branch of
   the harness. Branch names never contain "claude" ([`rules.md`](rules.md#branch-names)).
   1. Run `git fetch origin <spec branch> ticket/<n>-<ticket-slug>`. If the ticket branch is not
      on GitHub, run `git fetch origin <spec branch>` only.
   2. If `git log origin/<spec branch>..origin/ticket/<n>-<ticket-slug>` shows commits, continue
      on them: `git checkout -B ticket/<n>-<ticket-slug> origin/ticket/<n>-<ticket-slug>`.
   3. Otherwise start the branch from the spec branch:
      `git checkout -B ticket/<n>-<ticket-slug> origin/<spec branch>`.
5. Load the standards of the config and the modules that the ticket names. Read
   [`rules.md`](rules.md) and the `AGENTS.md` of the repository.

## Work-in-progress pushes

Push a work-in-progress commit at the end of steps 6, 7, 8 and 9:
`git push -u origin ticket/<n>-<ticket-slug>`. A commit message "WIP: <step>" is enough. The
squash-merge removes it from the history of the spec branch. The coordinator reads the time of
the last push. When it is older than 2 hours without a report, the coordinator asks the developer
whether to continue the ticket in a new session.

## Local session

This section applies when the session runs on the computer of the developer, in its own worktree.
It does not apply to a session in a cloud container. A local session has these facts:

- Run each `gh` command with the sandbox off. Inside the sandbox, `gh` can fail with
  "x509: OSStatus -26276".
- Allow the hosts that the config names under "Check command" when you run the check command.
- Keep the turn open while a check or a review runs. When the process of the session ends, a
  background task sends no notification, and the session stops for good. Run a long check in the
  foreground with a long timeout, or wait for the background result in the same turn.
- Send each message to the coordinator with the tool `SendMessage` (or
  `mcp__ccd_session_mgmt__send_message`) and the ID of the coordinator from the start prompt.
  This applies to the messages in [Open questions](#open-questions) and
  [Merge the ticket](#merge-the-ticket-step-10).
- When the session ends a turn, the app also wakes the coordinator. Send the message anyway: it
  gives the coordinator the result.

## Open questions

You cannot ask. When the ticket, the spec and the repository do not answer a question:

1. Select the most careful default: the smaller change, the existing pattern, the rule of the
   standards, the behaviour that does not change the data of a user.
2. Write the assumption into the PR, section "Assumptions": the question, your answer, the
   reason. One line each.
3. Continue.

Stop only in these three cases:

- The only solution breaks a "must" or "do not" rule of the standards of the config, of
  [`rules.md`](rules.md) or of the `AGENTS.md` of the repository.
- The change needs real user data, or it can change or delete data of a user without a preview
  and a confirmation.
- A security question is open: credentials, network access, code from an unknown source.

To stop:

1. Commit and push the work that you have.
2. Comment on the ticket: the question, the options, your recommendation, in the language of the
   developer's message (the start prompt), in the format of a round of the skill
   [`grilling`](../grilling/SKILL.md#rounds).
3. Add the label `blocked`. Remove the label `ready-for-agent`.
4. Open a draft PR to the spec branch with the question in "Open problems", if you have code to
   show. Do not merge it.
5. Send a message to the coordinator: the tool `send_message` (local: see
   [Local session](#local-session)), the ID of the coordinator,
   "Ticket #<n> blocked: <question in one line>. PR: <URL or none>." End the session.

## Findings

A problem beside the ticket is a finding. Sort it with the rule in
[`SKILL.md`](SKILL.md#findings). Fix a critical finding on the ticket branch. File each other
finding as an issue and list it in the PR under "Findings". Do not fix it in this ticket.

## Loop of the checks (step 7)

1. Run the check command of the config. The header of the check command lists its steps.
2. Read the first failure. The summary at the end names each failed step. Repair its cause, not
   the test. Before the merge, run the whole check command again.
3. Do not skip, delete or weaken a test to get a pass. Do not add an entry to a baseline or an
   exception list of a check, unless the ticket says so.
4. If the same failure comes back 3 times, stop the loop. Write the failure and the output into
   the PR, section "Open problems". Do not merge. Follow the stop rules above. A red check in a
   draft PR is better than a hidden one.

Then run the path of the end user once: run the changed command, tool or page with test data, or
follow the changed skill on paper. Write what you did and what you saw into the PR, section
"Checked path". Before each commit, run `git status --short --ignored`. Do not commit a generated
file of the config.

## Automated review

Start the skill [`review`](../review/SKILL.md) in the mode "diff" (step 9). Give it the ticket
and the spec. Act on its findings as the skill says.

## Merge the ticket (step 10)

1. Merge the tip of the spec branch: `git fetch origin <spec branch>`, then
   `git merge --no-edit origin/<spec branch>`. Repair each conflict. Run the loop of the checks
   again.
2. Push the branch: `git push -u origin ticket/<n>-<ticket-slug>`.
3. Write the body with [`templates/pr.md`](templates/pr.md). The body starts with
   `Closes #<ticket>`.
4. Open the PR to the spec branch, not as a draft (recipe "Open a PR", base: the spec branch).
5. Merge only when both conditions are true: the check command passes, and no "must" finding of
   the skill `review` is open. Otherwise follow the stop rules above.
6. Squash-merge (recipe "Squash-merge a PR"). If GitHub reports a conflict, do item 1 again and
   push. Then merge again.
7. Close the ticket (recipe "Close an issue"). GitHub closes an issue on a merge only into the
   default branch.
8. Remove the label `ready-for-agent` from the ticket. Comment the URL of the PR on the ticket.
9. Send a message to the coordinator: the tool `send_message` (local: see
   [Local session](#local-session)), the ID of the coordinator,
   "Ticket #<n> merged: PR <URL>." Add the facts that other tickets need: a name, an interface, a
   file path. Then end the session. The coordinator archives it.

Merge only into the spec branch. Do not merge into `main`. Do not push to `main`.
