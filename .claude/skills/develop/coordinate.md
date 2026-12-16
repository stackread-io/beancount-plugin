# Steps 11 to 14: Coordinate the sessions, open the spec PR, merge to main

The coordinator is the session of phase A. After the release (step 5), it does not build code. It
keeps the ticket sessions moving, archives each finished session, opens the spec PR and merges it
into `main` after the approval of the developer. The decisions are in
[ADR 0006](../../../dev/adr/0006-spec-branch-and-coordinator.md) and
[ADR 0008](../../../dev/adr/0008-coordinator-limits-idle-waits-old-specs.md).

`OWNER/REPO` is `b0r1sp/beancount-plugin`. `<spec branch>` is `spec/<spec-n>-<slug>`.

## Start of the coordinator (end of step 5)

1. Get the ID of this session: the tool `get_session` without `session_id`.
2. Write into the spec, section "Tickets": the spec branch and the ID of the coordinator.
3. For each released ticket without an open blocker, start a session (see
   [Start a ticket session](#start-a-ticket-session)).
4. Schedule the first check-in: the tool `send_later`, 60 minutes, message
   "Check-in of spec #<spec-n>: run step 11 of develop (coordinate.md)."
5. Tell the developer: the spec branch, the started sessions, the tickets that wait for a blocker.
   Then end the turn. Do not wait in the turn.

## Start a ticket session

1. Take the start prompt of the ticket. Fill in the spec branch and the ID of the coordinator.
2. Call `create_session` with:
   - `source_url`: `https://github.com/OWNER/REPO`
   - `source_revision`: `<spec branch>`
   - `prompt`: the filled-in start prompt
   - `title`: `Ticket #<n>: <title of the ticket>`
   If only `start_session` is available (local session in the desktop app), call it with
   `initiation: "user_asked"`, `use_worktree: true`, `source_branch: <spec branch>` and
   `permission_mode: "auto"`. The mode `auto` lets the session work without prompts. The allow
   rules in `.claude/settings.json` cover the dev server and the merges.
3. Comment the ID of the new session on the ticket.

## Coordinate (step 11)

Run these steps for each message of a ticket session, for each `<child-session-event>` and for
each check-in.

1. List the tickets of the spec: `gh api repos/OWNER/REPO/issues/<spec-n>/sub_issues --jq '.[] | [.number, .state, (.labels | map(.name) | join(","))] | @tsv'`.
2. For each ticket that a ticket session reports as merged:
   1. Check the PR: `gh api repos/OWNER/REPO/pulls/<pr> --jq '[.merged, .base.ref] | @tsv'`. It
      must show `true` and the spec branch.
   2. Check that the ticket is closed.
   3. Archive the ticket session: the tool `archive_session` with its ID.
3. For each ticket session that stopped, read its state with `get_session`:
   1. A stop at a usage or spend limit: `status_detail` or
      `external_metadata.rate_limit_info` names a limit. The reset time is in `resetsAt`. After
      the reset time, send the session one message "Setze fort" with `send_message`. If the reset
      time is in the future, schedule a check-in at the reset time with `send_later`. Send the
      message on that check-in. Tell the developer only when the same session stops at a limit
      again.
   2. Any other stop, for example a report "blocked", `status_bucket` `failed`, or idle without a
      report: do not archive the session. The developer answers in it. Tell the developer the
      ticket, the question and the URL of the session. After the developer answered and the
      ticket PR is merged, archive the session as in item 2.
4. For each ticket session that did not report: read its state with `get_session`. If the session
   is idle and its ticket PR is merged, do item 2. If it is idle without a merge or a `blocked`
   label, do item 3.
5. For each ticket merged in this turn, find the facts that a running ticket session of this spec
   needs. Examples: a name, an interface, a file path. Send these facts to that session with
   `send_message`. Name the merged ticket and its PR.
6. Start a session for each released ticket that has no session yet and whose "blocked by" issues
   are all closed ([Start a ticket session](#start-a-ticket-session)).
7. If a ticket of the spec is still open, decide on the next check-in. A ticket session "runs"
   when `get_session` shows `status_bucket` `working`.
   - A ticket session runs: on a check-in turn, schedule the next check-in with `send_later`, 60
     minutes.
   - No ticket session runs, and each open ticket waits for the developer (label `blocked`, or not
     released): schedule no check-in. Tell the developer what each open ticket waits for. The next
     message of the developer starts step 11 again.

   Then end the turn.
8. If each ticket is closed and merged, go to step 12.

Archive only a session of this spec that this coordinator started. Do not archive the coordinator.

## Spec from before ADR 0006

A spec that started under [ADR 0003](../../../dev/adr/0003-develop-workflow-afk.md) has no spec
branch. Its merged tickets went to `main` as draft PRs. Its open tickets have the old start prompt.
Continue such a spec with these steps:

1. Create the spec branch from `origin/main` and push it. The command is in
   [`spec.md`](spec.md#commands), "Create the spec branch".
2. Run steps 1 to 5 of [Start of the coordinator](#start-of-the-coordinator-end-of-step-5). Use the
   start prompt of [`templates/ticket.md`](templates/ticket.md), not the start prompt of the ticket.
3. Continue with step 11. The merged tickets stay on `main`. The spec PR holds only the open
   tickets.

## Open the spec PR (step 12)

1. Bring the spec branch up to date:
   `git fetch origin main <spec branch> && git checkout <spec branch> && git merge --no-edit origin/main`.
   If git reports a conflict, repair it, run step 7 to 9 of `develop` for the repair, and commit.
   A conflict in `plugin/mcp/beancount_mcp/webui/` needs no repair by hand: take one side, for
   example `git checkout --theirs -- plugin/mcp/beancount_mcp/webui && git add plugin/mcp/beancount_mcp/webui`.
   Item 2 builds the page again.
2. Build the shipped page: `(cd plugin/ui && npm ci && npm run build:page)`. If
   `git status --short plugin/mcp/beancount_mcp/webui` shows a change, commit the directory:
   "Build the shipped page". The facts are in
   [`plugin/ui/README.md`](../../../plugin/ui/README.md#the-shipped-page).
3. Run `tools/check.sh --page` until it passes (loop of the checks in [`afk.md`](afk.md)). Run the
   path of the end user of each ticket once. Push: `git push origin <spec branch>`.
4. Write the body with [`templates/spec-pr.md`](templates/spec-pr.md). Collect the assumptions,
   the review findings and the open problems of each ticket PR.
5. Open the PR, not as a draft:
   `gh api repos/OWNER/REPO/pulls -f title='<title of the spec>' -f head=<spec branch> -f base=main -F body=@<file>`.
6. Comment the URL of the PR on the spec.
7. Tell the developer, in the language of the developer: the URL, the list of tickets, the open
   problems, and that the approval is a message in this session, for example "approved".

## Review (step 13)

1. Read the review comments of the developer: `gh api repos/OWNER/REPO/pulls/<n>/comments` and
   `gh api repos/OWNER/REPO/pulls/<n>/reviews`.
2. Repair each comment on the spec branch. Run steps 7 to 9 of `develop` for each repair.
   After a repair in `plugin/ui/`, build the shipped page again (step 12, item 2).
3. Push. Answer each comment with what you changed.
4. Tell the developer in this session that the repairs are on the spec PR.

A review comment is feedback, not the approval. Only a message of the developer in this session
is the approval.

## Merge to main (step 14)

1. Check that the developer wrote the approval in this session after the last push.
2. Check the PR: `gh api repos/OWNER/REPO/pulls/<n> --jq '[.mergeable, .mergeable_state] | @tsv'`.
   If it is not mergeable, or a check of the CI fails, repair the cause (step 13) and ask for the
   approval again.
3. Merge with a merge commit:
   `gh api -X PUT repos/OWNER/REPO/pulls/<n>/merge -f merge_method=merge`. The merge commit keeps
   one commit for each ticket on `main`. GitHub deletes the spec branch.
4. Check that the spec is closed. If not, close it:
   `gh api -X PATCH repos/OWNER/REPO/issues/<spec-n> -f state=closed -f state_reason=completed`.
5. Archive each ticket session of the spec that is still open.
6. Tell the developer: the merge commit, the closed spec, the archived sessions.
