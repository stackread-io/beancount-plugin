# Phase B: Build a ticket away from keyboard

You work alone. Nobody answers a question during this session. You merge your ticket into the
spec branch. The developer reads the result of all tickets later in the spec PR. Read this file
at the start of each AFK session.

The start prompt names the spec branch (`spec/<spec-n>-<slug>`), the ID of the coordinator
session and the ticket branch (`ticket/<n>-<ticket-slug>`).

## Start

If the session runs in a local worktree, not in a cloud container, read
[Local session](#local-session) before step 1.

1. Read the ticket: `gh api repos/b0r1sp/beancount-plugin/issues/<n> --jq .body`. Read the spec
   that it names, and each document that the ticket or the spec names.
2. Check the label `ready-for-agent`. If the ticket does not have it, stop: comment "Not
   released." on the ticket and end the session.
3. Check each "blocked by" issue: `gh api repos/b0r1sp/beancount-plugin/issues/<m> --jq .state`.
   If one is open, stop: comment on the ticket which blocker is open and end the session.
4. Always work on the ticket branch `ticket/<n>-<ticket-slug>` that the start prompt names. The
   name in the start prompt is the permission of the developer to use it instead of the branch of
   the harness. Branch names never contain "claude" (`AGENTS.md`).
   1. Run `git fetch origin <spec branch> ticket/<n>-<ticket-slug>`. If the ticket branch is not
      on GitHub, run `git fetch origin <spec branch>` only.
   2. If `git log origin/<spec branch>..origin/ticket/<n>-<ticket-slug>` shows commits, continue
      on them: `git checkout -B ticket/<n>-<ticket-slug> origin/ticket/<n>-<ticket-slug>`.
   3. Otherwise start the branch from the spec branch:
      `git checkout -B ticket/<n>-<ticket-slug> origin/<spec branch>`.
5. Load the modules of the standards that the ticket names. Read `AGENTS.md`.
6. Read each EUI page that the ticket names under "EUI pages" (CR-15, IM-1). Read the page of
   each other EUI component before you use it.

## Local session

This section applies when the session runs on the computer of the developer, in its own worktree.
It does not apply to a session in a cloud container. A local session has these facts:

- Run each `gh` command with the sandbox off. Inside the sandbox, `gh` fails with
  "x509: OSStatus -26276".
- `tools/check.sh` can run `npm ci` in `plugin/ui`
  ([Tests](../../../dev/README.md#tests)). `npm ci` needs the host `registry.npmjs.org`. Allow
  this host when you run `tools/check.sh`.
- The Python steps of `tools/check.sh` run `uv`. `uv` needs the hosts `pypi.org` and
  `files.pythonhosted.org`. Allow these hosts when you run `tools/check.sh`.
- `tests/test_webui.py` and `tests/test_shipped_page.py` open a local port. Inside the sandbox,
  they fail with "PermissionError: [Errno 1] Operation not permitted". Run them with the sandbox
  off.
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
   standards, the behaviour that does not change the book.
2. Write the assumption into the PR, section "Assumptions": the question, your answer, the
   reason. One line each.
3. Continue.

Stop only in these three cases:

- The only solution breaks a "must" or "do not" rule of the design standard, the language
  standard or `AGENTS.md`.
- The change needs real book data, or it can change or delete data in a book of a user without
  a preview and a confirmation (FL-1, FL-6).
- A security question is open: credentials, network access, code from an unknown source.

To stop:

1. Commit and push the work that you have.
2. Comment on the ticket: the question, the options, your recommendation, in the language of the
   developer's message (the start prompt), in the format of `grilling.md`.
3. Add the label `blocked`. Remove the label `ready-for-agent`.
4. Open a draft PR to the spec branch with the question in "Open problems", if you have code to
   show. Do not merge it.
5. Send a message to the coordinator: the tool `send_message` (local: see
   [Local session](#local-session)), the ID of the coordinator,
   "Ticket #<n> blocked: <question in one line>. PR: <URL or none>." End the session.

## Loop of the checks (step 7)

1. Run `tools/check.sh`. It runs the steps in its header, in the parts `python` and `ui` at the
   same time. Add `--look <url>` for a change of a page in `plugin/ui`.
2. Read the first failure. The summary at the end names each failed step. Repair its cause, not
   the test. To repeat only one part, run `tools/check.sh --part python` or
   `tools/check.sh --part ui`. Before the merge, run `tools/check.sh` again.
3. Do not skip, delete or weaken a test to get a pass. Do not add an entry to
   `tools/ui_standard_baseline.txt`.
4. If the same failure comes back 3 times, stop the loop. Write the failure and the output into
   the PR, section "Open problems". Do not merge. Follow the stop rules above. A red check in a
   draft PR is better than a hidden one.

Then run the path of the end user once: call the changed MCP tool or command with the demo data or
a fixture, or open the changed page. Write what you did and what you saw into the PR, section
"Checked path". Before each commit, run `git status --short --ignored` (`AGENTS.md`).

## Automated review

Send a sub-agent with a fresh context (step 9). Give it these inputs:

- the ticket and the spec (number and text),
- the diff: `git diff origin/<spec branch>...HEAD`,
- the paths of `dev/design-standard.md`, `dev/language-standard.md`, the modules of the ticket,
  `AGENTS.md` and `.claude/skills/write-docs/review.md`,
- this instruction:

> Review this diff on three axes. Spec: does the diff do each acceptance criterion of the ticket,
> and nothing that "Out of scope" excludes? Standards: does the diff break a rule of the design
> standard, the language standard or AGENTS.md? Does the code use each EUI component as its page
> on eui.elastic.co/docs shows (CR-15)? Docs: go through each item of
> .claude/skills/write-docs/review.md for each changed document and for each document that the
> change makes wrong. For each finding, give the file and
> line, the axis, the rule identifier if there is one, what is wrong and the repair. Report only
> findings that you can show in the diff.

Repair each finding for an acceptance criterion and for a "must" or "do not" rule. Run the loop of
the checks again. Write the other findings into the PR, section "Review findings", with "repaired"
or the reason why not. Sort each of these other findings that you do not repair, as in
[Findings](#findings): it can be a `finding` issue.

## Findings

You see a problem beside the ticket: a flaky test, a wrong line in a different document, a gap in
a procedure. Sort it with [`findings.md`](findings.md#sort-a-finding).

1. Critical: fix it on the ticket branch.
2. Not critical: [file it](findings.md#file-a-finding). Do not fix it on the ticket branch.
   Continue the ticket.
3. List the number of each filed or commented issue in the PR, section "Findings". Write "none"
   when you found nothing.

A finding is not an open question. Do not stop the session for a finding, except for the stop
cases above.

## Merge the ticket (step 10)

1. Push the branch: `git push -u origin ticket/<n>-<ticket-slug>`.
2. Write the body with [`templates/pr.md`](templates/pr.md). The body starts with
   `Closes #<ticket>`.
3. Open the PR to the spec branch, not as a draft:
   `gh api repos/b0r1sp/beancount-plugin/pulls -f title='<title of the ticket>' -f head=ticket/<n>-<ticket-slug> -f base=<spec branch> -F body=@<file>`.
4. Merge only when both conditions are true: `tools/check.sh` passes, and no finding for an
   acceptance criterion or for a "must" or "do not" rule is open. Otherwise follow the stop rules
   above.
5. Squash-merge:
   `gh api -X PUT repos/b0r1sp/beancount-plugin/pulls/<pr>/merge -f merge_method=squash`.
   If GitHub reports a conflict, merge `origin/<spec branch>` into your branch, run the loop of the
   checks again and push. Then merge again.
6. Close the ticket. GitHub closes an issue on a merge only into `main`:
   `gh api -X PATCH repos/b0r1sp/beancount-plugin/issues/<n> -f state=closed -f state_reason=completed`.
7. Remove the label `ready-for-agent` from the ticket. Comment the URL of the PR on the ticket.
8. Send a message to the coordinator: the tool `send_message` (local: see
   [Local session](#local-session)), the ID of the coordinator,
   "Ticket #<n> merged: PR <URL>." Then end the session. The coordinator archives it.

Merge only into the spec branch. Do not merge into `main`. Do not push to `main`.
