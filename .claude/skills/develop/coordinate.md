# Steps 11 to 14: Coordinate the sessions, open the spec PR, merge to main

The coordinator is the session of phase A. After the release (step 5), it keeps the ticket
sessions moving, archives each finished session, opens the spec PR and merges it into `main` after
the approval of the developer. The decisions are in spec #1 of `b0r1sp/agent-dev-workflow`, which
takes them from spec `b0r1sp/beancount-plugin#336`.

The coordinator never builds a ticket. There is no exception. If ways 1 and 2 of
[Start a ticket session](#start-a-ticket-session) fail, use way 3.

`OWNER/REPO` is the value "Owner/repo" of [`.claude/workflow/config.md`](../../workflow/config.md).
`<spec branch>` is `spec/<spec-n>-<slug>`. Each command of the REST API is in
[`recipes.md`](recipes.md). At step 11, the script `scripts/frontier.mjs` (package) or
`.claude/workflow/scripts/frontier.mjs` (repository that uses the package) decides the next
actions, and the coordinator executes them. The header of the script describes its input and its
output.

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
| Schedule a check-in | `send_later` | — (step 11 starts on each session event, item 6) |

## Start of the coordinator (end of step 5)

Run these items in the turn of the release. After a handoff, the fresh coordinator runs them
([`spec.md`](spec.md#handoff-to-a-fresh-coordinator)).

1. Get the ID of this session ([Tools](#tools)).
2. Write into the spec, section "Tickets": the spec branch and the ID of the coordinator (recipe
   "Change the body").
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
prompt has no line `Ticket-Branch`, add it with a slug from the title of the ticket
([rule for branch names](rules.md#branch-names)). Then use the first way that works.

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

1. Set the local spec branch to the pushed one: `git fetch origin <spec branch>`, then
   `git branch -f <spec branch> origin/<spec branch>`.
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
3. Comment the ID of the new session on the ticket, and the reason why no cloud session started.

**Way 3: start prompts.** Use it only when ways 1 and 2 fail. Give the developer a list with one
code block for each ticket, with the spec branch and the ticket branch filled in. Then the
developer starts the sessions and archives them after the merge.

## Coordinate (step 11)

Run these steps for each message of a ticket session, for each `<child-session-event>`, for each
`<side-sessions-event>`, for each message of the developer and for each check-in. Use the tools of
the environment ([Tools](#tools)).

1. Read the state of each ticket session of this spec that this coordinator started, with
   `get_session`. Write the states as a JSON array into a file in the scratchpad. The header of
   the script lists the fields. Put in the value of `status_bucket` or `state` as it is. Set
   `report` for each report of a session, and `asked` after you asked the developer about it.
2. Run the script in the repository. In the package repository, run
   `node scripts/frontier.mjs <spec-n> < <file>`. In a repository that uses the package, run
   `node .claude/workflow/scripts/frontier.mjs <spec-n> < <file>`. The variable
   `CLAUDE_CODE_REMOTE` of the harness selects the cloud rules or the desktop rules. The script
   reads the tickets, the blockers, the PRs and the branches. It starts and archives nothing.
3. Execute each action of the output, in its order. Each action has a `reason`. Then do items 4
   to 6.
   - `start`: start a session with the `title`, the `prompt` and the `branch` of the action
     ([Start a ticket session](#start-a-ticket-session)).
   - `archive`: archive the session `session_id` (tool "Archive a session" of [Tools](#tools)).
     The script checked that the PR is merged into the spec branch and that the ticket is closed.
   - `archive_by_hand`: the session runs in the other environment. Tell the developer to archive
     it, with its ID and the reason.
   - `ask_developer`: ask the developer whether to continue the ticket in a new session. Do not
     start a second session for the ticket without the answer. On a yes, archive the old
     session. The next run of the script gives `start` for the ticket.
   - `open_spec_pr`: go to step 12.
   - `wait`: nothing to start. The reason tells what each open ticket waits for.
4. For each ticket session that stopped, read its state with `get_session`. The fields below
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
      ticket PR is merged, the next run of the script gives `archive` for the session.
5. For each ticket merged in this turn, find the facts that a running ticket session of this spec
   needs. Examples: a name, an interface, a file path. Send these facts to that session with
   `send_message`. Name the merged ticket and its PR.
6. If the output has no `open_spec_pr`, decide on the next check-in with the field
   `check_in_minutes` of the output.
   - A number: a ticket session runs or starts in the cloud. Schedule the next check-in with
     `send_later`, after that number of minutes. Do this on a check-in turn, or when no check-in
     is scheduled.
   - `null` in the Claude desktop app: schedule no check-in. The next `<side-sessions-event>` or
     the next message of the developer starts step 11 again.
   - `null` in a cloud session: no ticket session runs. Tell the developer the reasons of the
     actions `wait` and `ask_developer`. The next message of the developer starts step 11 again.

   Then end the turn.

Archive only a session of this spec that this coordinator started. Do not archive the coordinator.

## A "landed" message of another spec

Another coordinator sends "landed" after its step 14 ([Broadcast](#merge-to-main-step-14)). At
the next turn:

1. Merge `origin/main` into the spec branch: `git fetch origin main <spec branch>`,
   `git checkout <spec branch>`, `git merge --no-edit origin/main`. Repair each conflict.
2. Run the check command of the config. Push the spec branch.
3. Send the changed areas and interfaces to each running ticket session of this spec.

## Version of the workflow

The spec records the workflow version at the release of its tickets (line "Workflow version",
step 5). When the file of the config key "Workflow version" on `main` differs from it, compare
the two versions with semver:

- **PATCH** (only the third number changed): no action.
- **MINOR** (the second number changed): the new rules apply from the next phase of the spec. A
  running phase finishes on the old rules.
- **MAJOR** (the first number changed): merge `origin/main` into the spec branch, start the skill
  `develop` again, and tell the developer the version and the migration steps of the changelog of
  the package repository (config key "Package repository").

Ticket sessions finish on their start version in each case.

## Open the spec PR (step 12)

1. Bring the spec branch up to date: `git fetch origin main <spec branch>`,
   `git checkout <spec branch>`, `git merge --no-edit origin/main`. If git reports a conflict,
   repair it, run steps 7 to 9 of `develop` for the repair, and commit. A conflict in a generated
   file of the config needs no repair by hand: take one side. The version release builds it again.
2. If the check reports a duplicate identifier after the merge (for example an ADR number),
   renumber the identifier of this spec. Change each link and each mention of it. Commit
   "Renumber <identifier> after the merge of main".
3. Do not commit a generated file of the config (R3-Q6 of spec #1). The check builds it only to
   compare.
4. Run the check command on the spec branch until it passes (loop of the checks in
   [`afk.md`](afk.md#loop-of-the-checks-step-7)). Run the path of the end user of each ticket
   once. Push: `git push origin <spec branch>`. Write down the commit of `origin/main` that you
   merged. Step 14 compares it.
5. Write the body with [`templates/spec-pr.md`](templates/spec-pr.md). Collect the assumptions,
   the review findings, the findings and the open problems of each ticket PR.
6. Open the PR, not as a draft (recipe "Open a PR", base `main`).
7. Comment the URL of the PR on the spec.
8. Tell the developer, in the language of the developer: the URL, the list of tickets, the open
   problems, and that the approval is a message in this session, for example "approved".

## Review (step 13)

1. Read the review comments of the developer (recipe "Read the review comments of a PR").
2. Repair each comment on the spec branch. Run steps 7 to 9 of `develop` for each repair.
3. Push. Answer each comment with what you changed (recipe "Answer a review comment").
4. Tell the developer in this session that the repairs are on the spec PR.

A review comment is feedback, not the approval. Only a message of the developer in this session
is the approval.

## Merge to main (step 14)

1. Check that the developer wrote the approval in this session after the last push.
2. **Guard.** Run `git fetch origin main`. If `origin/main` is not the commit of item 4 of step 12:
   1. Merge `origin/main` into the spec branch again.
   2. Run the check command again.
   3. Start the skill [`review`](../review/SKILL.md) in the mode "lost changes" with the merge
      commit. Repair each lost change. Run the check command again.
   4. Push. A merge without a conflict keeps the approval. After a conflict that you resolved by
      hand, show the developer the resolution and ask for the approval again.
3. Check the PR (recipe "Read the merge state of a PR") and its CI (recipe "Read the CI checks of
   a PR"). If it is not mergeable, or a check fails, repair the cause (step 13) and ask for the
   approval again.
4. Merge with a merge commit (recipe "Merge a PR with a merge commit"). The merge commit keeps
   one commit for each ticket on `main`. GitHub deletes the spec branch.
5. Check that the spec is closed. If not, close it (recipe "Close an issue").
6. Delete the prototype branch `proto/*` of the spec, after its ADR and run folder are on `main`
   (recipe "Delete a branch on GitHub"). The ADR links to the merge commit.
7. **Broadcast.** List the open specs (recipe "List the open specs"). For each open spec with a
   spec branch, write a comment "landed: spec #<spec-n>, merge commit <sha>. Changed areas:
   <areas>. Changed interfaces: <interfaces or none>." Send the same text to its coordinator
   session with `send_message`.
8. Archive each ticket session of the spec that is still open.
9. Tell the developer: the merge commit, the closed spec, the deleted branches, the broadcast,
   the archived sessions.
