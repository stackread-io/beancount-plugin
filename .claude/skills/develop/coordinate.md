# Steps 11 to 14: Coordinate the sessions, open the spec PR, merge to main

The coordinator is the session of phase A. After the release (step 5), it keeps the ticket
sessions moving, archives each finished session, opens the spec PR and merges it into `main` after
the approval of the developer. The decisions are in
[ADR 0006](../../../dev/adr/0006-spec-branch-and-coordinator.md),
[ADR 0008](../../../dev/adr/0008-coordinator-limits-idle-waits-old-specs.md),
[ADR 0017](../../../dev/adr/0017-local-ticket-sessions-and-phase-b-in-release-turn.md) and
[ADR 0020](../../../dev/adr/0020-release-whole-spec-and-fresh-tickets.md).

The coordinator never builds a ticket. There is no exception. If ways 1 and 2 of
[Start a ticket session](#start-a-ticket-session) fail, use way 3.

`OWNER/REPO` is `b0r1sp/beancount-plugin`. `<spec branch>` is `spec/<spec-n>-<slug>`.

## Tools

The coordinator runs in a cloud session or in the Claude desktop app. Use the tool of the
environment where it runs. Use only the tools of this table. "—" means: the environment has no
tool for the action.

| Action | Cloud session | Claude desktop app |
| --- | --- | --- |
| Get the ID of this session | `get_session` without `session_id` | `mcp__ccd_session_mgmt__get_session` with `session_id` "self" |
| Rename this session | `set_session_title` with the ID from `get_session` without `session_id` | — |
| Find out whether a cloud session can start | — | `mcp__ccd_session__list_start_targets` (field `cloud.available`) |
| Start a ticket session | `create_session` | `mcp__ccd_session__start_session` |
| Read the state of a session | `get_session` (`status_bucket`, `status_detail`) | `mcp__ccd_session_mgmt__get_session` (`state`) |
| List the sessions of this spec | — | `mcp__ccd_session_mgmt__list_sessions` with `linked` true |
| Send a message to a session | `send_message` | `SendMessage` with `to` = the session ID, or `mcp__ccd_session_mgmt__send_message` |
| Archive a session | `archive_session` | `mcp__ccd_session_mgmt__archive_session` |
| Schedule a check-in | `send_later` | — (step 11 starts on each session event, item 7) |

## Start of the coordinator (end of step 5)

Run these items in the turn of the release.

1. Get the ID of this session ([Tools](#tools)).
2. Write into the spec, section "Tickets": the spec branch and the ID of the coordinator.
3. For each released ticket without an open blocker, start a session (see
   [Start a ticket session](#start-a-ticket-session)).
4. In a cloud session, schedule the first check-in: the tool `send_later`, 60 minutes, message
   "Check-in of spec #<spec-n>: run step 11 of develop (coordinate.md)." In the Claude desktop
   app, schedule no check-in. A local ticket session wakes the coordinator with a
   `<side-sessions-event>` when it ends a turn.
5. Tell the developer: the spec branch, the started sessions, the tickets that wait for a blocker.
   On way 2 or 3 of [Start a ticket session](#start-a-ticket-session), also tell:
   - what you started: local sessions in their own worktrees, or no session;
   - the reason, for example `cloud.available: false` with the reason `not_on_screen`;
   - the consequence: a local session stops when the computer sleeps or the app closes;
   - on way 3, why ways 1 and 2 failed.

   Then end the turn. Do not wait in the turn.

## Start a ticket session

Take the start prompt of the ticket. Fill in the ticket number `<n>` and the ID of the
coordinator. The author of the ticket wrote the spec branch and `<ticket-slug>`. If the start
prompt has no line `Ticket-Branch`, add it with a slug from the title of the ticket (rule for
branch names in `AGENTS.md`). Then use the first way that works.

**Way 1: cloud session.**

1. Read the schema of `create_session`. Use the parameter that it offers for the branch of the
   session. If it has no such parameter, leave `outcome_branch` out. The start prompt names the
   branch.
2. Call `create_session` with:
   - `source_url`: `https://github.com/OWNER/REPO`
   - `source_revision`: `<spec branch>`
   - `outcome_branch`: `ticket/<n>-<ticket-slug>`
   - `prompt`: the filled-in start prompt
   - `title`: `Ticket #<n>: <title of the ticket>`
3. Comment the ID of the new session on the ticket.

In the Claude desktop app, way 1 is `mcp__ccd_session__start_session` with `context` "fresh",
`target` "cloud", `title` and the filled-in start prompt as `prompt`. Read the schema of the tool
first. If it has a parameter for the branch of the new session, set it to
`ticket/<n>-<ticket-slug>`. If not, the start prompt names the branch.

**Way 2: local session in its own worktree.** Use it when no cloud session starts, for example
when `mcp__ccd_session__list_start_targets` shows `cloud.available: false`, with any reason.

1. Set the local spec branch to the pushed one:
   `git fetch origin <spec branch> && git branch -f <spec branch> origin/<spec branch>`.
2. Call `mcp__ccd_session__start_session` with:
   - `initiation`: "user_asked"
   - `context`: "fresh"
   - `use_worktree`: true
   - `source_branch`: `<spec branch>`
   - `title`: `Ticket #<n>: <title of the ticket>`
   - `name`: `ticket-<n>`
   - `prompt`: the filled-in start prompt, and a pointer to the section
     [Local session](afk.md#local-session) of `afk.md`
   - `background`: the goal of the spec in one or two sentences
   - `permission_mode`: "auto"

   Read the schema of the tool first. `source_branch` is the base of the worktree, not the branch
   of the session. If the tool has a parameter for the branch of the new session, set it to
   `ticket/<n>-<ticket-slug>`. If not, the start prompt names the branch.

   The mode `auto` lets the session work without prompts. The allow rules in
   `.claude/settings.json` cover the dev server and the merges.
3. Comment the ID of the new session on the ticket, and the reason why no cloud session started.

**Way 3: start prompts.** Use it only when ways 1 and 2 fail. Give the developer the start prompts
([`spec.md`](spec.md#release-step-5), item 7).

## Coordinate (step 11)

Run these steps for each message of a ticket session, for each `<child-session-event>`, for each
`<side-sessions-event>`, for each message of the developer and for each check-in. Use the tools of
the environment ([Tools](#tools)).

1. List the tickets of the spec: `gh api repos/OWNER/REPO/issues/<spec-n>/sub_issues --jq '.[] | [.number, .state, (.labels | map(.name) | join(","))] | @tsv'`.
2. For each ticket that a ticket session reports as merged:
   1. Check the PR: `gh api repos/OWNER/REPO/pulls/<pr> --jq '[.merged, .base.ref] | @tsv'`. It
      must show `true` and the spec branch.
   2. Check that the ticket is closed.
   3. Archive the ticket session: the tool `archive_session` with its ID.
3. For each ticket session that stopped, read its state with `get_session`. The fields below
   are the fields of the cloud sessions. In the Claude desktop app, a stop shows as `state`
   `failed`, `needs_input`, or `idle` without a report. It is a stop at a limit only when the
   last message of the session names a usage or spend limit.
   1. A stop at a usage or spend limit: `status_detail` or
      `external_metadata.rate_limit_info` names a limit. The reset time is in `resetsAt`. After
      the reset time, send the session one message "Setze fort" with `send_message`. If the reset
      time is in the future, schedule a check-in at the reset time with `send_later`. Send the
      message on that check-in. In the Claude desktop app, send the message on the first run of
      step 11 after the reset time. Tell the developer only when the same session stops at a
      limit again.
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
   when `get_session` shows `status_bucket` `working` (cloud) or `state` `working` (Claude
   desktop app).
   - In the Claude desktop app: schedule no check-in. The next `<side-sessions-event>` or the next
     message of the developer starts step 11 again.
   - A ticket session runs: on a check-in turn, schedule the next check-in with `send_later`, 60
     minutes.
   - No ticket session runs, and each open ticket waits for the developer (label `blocked`):
     schedule no check-in. Tell the developer what each open ticket waits for. The next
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
   Then run `uv run --project plugin --group test pytest tests/test_design_docs.py -q`. If it
   reports a duplicate ADR number, PT number or REF identifier, renumber the identifier of this
   spec. The rules for the new number are in [`developer.md`](../write-docs/developer.md#adrs).
   Change each link and each mention of it. Commit "Renumber <identifier> after the merge of main".
2. Build the shipped page: `(cd plugin/ui && npm ci && npm run build:page)`. If
   `git status --short plugin/mcp/beancount_mcp/webui` shows a change, commit the directory:
   "Build the shipped page". The facts are in
   [`plugin/ui/README.md`](../../../plugin/ui/README.md#the-shipped-page).
3. Run `tools/check.sh --page` until it passes (loop of the checks in [`afk.md`](afk.md)). Run the
   path of the end user of each ticket once. Push: `git push origin <spec branch>`.
4. Write the body with [`templates/spec-pr.md`](templates/spec-pr.md). Collect the assumptions,
   the review findings, the findings and the open problems of each ticket PR. Add the findings
   that this coordinator filed ([`findings.md`](findings.md)).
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
