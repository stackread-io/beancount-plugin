# Steps 1 and 3 to 5: Matching tickets, spec, tickets and release

The spec and the tickets are the handoff to the AFK sessions. Each AFK session starts with an
empty context. It knows only the ticket, the spec, the documents that they name, and the
repository. Write them so that an agent that was not in phase A can build the ticket without a
question.

The repository is public. Issues are public. Write no personal data and no real book data into an
issue: no names, no IBANs, no amounts from a real book.

## Commands

Only `gh api` (REST) works in the cloud sessions. `OWNER/REPO` is `b0r1sp/beancount-plugin`.
Write the body into a file in the scratchpad first. `-F body=@<file>` reads the file.

| Action | Command |
| --- | --- |
| Create the labels (once) | `gh api repos/OWNER/REPO/labels -f name=spec -f color=5319e7`, the same for `ticket` (`0e8a16`), `ready-for-agent` (`fbca04`), `blocked` (`d93f0b`) |
| Create an issue | `gh api repos/OWNER/REPO/issues -f title='<title>' -F body=@<file> -f 'labels[]=ticket'` |
| Get the id of an issue | `gh api repos/OWNER/REPO/issues/<number> --jq .id` |
| Add a sub-issue to the spec | `gh api repos/OWNER/REPO/issues/<spec number>/sub_issues -F sub_issue_id=<id of the ticket>` |
| Move a ticket to a different spec | `gh api repos/OWNER/REPO/issues/<new spec number>/sub_issues -F sub_issue_id=<id of the ticket> -F replace_parent=true` |
| Add a label | `gh api repos/OWNER/REPO/issues/<number>/labels -f 'labels[]=ready-for-agent'` |
| Remove a label | `gh api -X DELETE repos/OWNER/REPO/issues/<number>/labels/ready-for-agent` |
| Change the body | `gh api -X PATCH repos/OWNER/REPO/issues/<number> -F body=@<file>` |
| Write a comment | `gh api repos/OWNER/REPO/issues/<number>/comments -F body=@<file>` |
| Create the spec branch | `git fetch origin main && git push origin origin/main:refs/heads/spec/<spec number>-<slug>` |
| Close an issue | `gh api -X PATCH repos/OWNER/REPO/issues/<number> -f state=closed -f state_reason=completed` |
| Close an issue as not planned | `gh api -X PATCH repos/OWNER/REPO/issues/<number> -f state=closed -f state_reason=not_planned` |
| Search the open tickets | `gh api -X GET search/issues -f q='repo:OWNER/REPO is:issue is:open label:finding,spec,ticket <terms>'` |
| Get the creation date of a spec | `gh api repos/OWNER/REPO/issues/<spec number> --jq .created_at` |
| Find the commits on `main` for a ticket | `git fetch origin main`, then `git log --oneline --since=<created_at of the spec> origin/main -- <paths of the ticket>` |

## Request that matches an open ticket (step 1)

At step 1, before the classification, search the open tickets with the words of the request
(table of commands, "Search the open tickets"). The search also finds the open specs and the
open `finding` issues. Sort a review finding with [`findings.md`](findings.md#sort-a-finding).

- **No match:** continue with step 1.
- **Match with a `finding` issue:** write a comment on it. If the developer asks for the fix,
  follow [`findings.md`](findings.md#fix-a-finding).
- **Match, and the spec names a coordinator session that is not archived:** do not take the spec.
  Tell the developer the spec and the coordinator session. That coordinator owns the spec. Check
  the state with `get_session` ([Tools](coordinate.md#tools)).
- **Match, and the spec has no coordinator session, or it is archived:** this session takes the
  spec as its phase A session. Rename this session as in [Spec](#spec-step-3). Run the check
  against `origin/main` for all tickets of the spec ([Release](#release-step-5), item 1). Then ask
  for the release of the whole spec.

On a match, the request can also ask for something new. Then write a new spec for the new part.
Link the old spec in its section "Goal".

## Spec (step 3)

Use [`templates/spec.md`](templates/spec.md). Title: `Spec: <result for the end user>`.

- For K1 to K3, link the ADR and the run folder of `feature-design`. Copy the decisions of
  `plan.md` into the section "Decisions". The ticket must not depend on a file that only the
  throwaway branch has, unless the ticket names the branch and the path.
- For K0, write the decisions of the grilling into the section "Decisions".
- "Out of scope" is mandatory. An AFK agent that sees a gap builds it, if nothing says no.
- Name the spec branch in the section "Tickets": `spec/<spec number>-<slug>`. The slug is made
  from the title. It follows the rule for branch names in `AGENTS.md`.

A spec with one ticket is a normal spec. Use it for a K0 or K1 change that fits into one session.
A section of the template can then be one line, or "none" with the reason. There is no separate
fast path: the spec, the ticket, the release and the spec PR stay. Only a `finding` issue takes a
shorter path ([`findings.md`](findings.md#fix-a-finding)).

At the end of step 3, rename this session `Spec #<spec-n>: <title of the spec>`. Remove the
prefix "Spec: " of the issue title. Example: `Spec #322: Release whole specs with current tickets`.
Use the tool "Rename this session" ([Tools](coordinate.md#tools)). If the environment has no
tool, tell the developer the title. The ticket sessions keep the title
`Ticket #<n>: <title of the ticket>`.

## Tickets (step 4)

Use [`templates/ticket.md`](templates/ticket.md). Title: `<verb> <result>`, for example
`Show the balance chart on the account page`.

Rules for the slices:

1. **Vertical.** Each ticket goes through all layers that it needs (MCP tool, logic, report, text,
   tests) and gives a result that the developer can see or test. Do not slice by layer.
2. **One session.** Each ticket fits into one session. A diff of more than about 400 changed lines
   or more than 10 files is a sign that the ticket is too large.
3. **Testable.** Each acceptance criterion can be checked by a test or by a command. Write
   "Given … when … then …" when it helps.
4. **Explicit blockers.** "Blocked by #n" when the ticket needs the code of a different ticket, or
   when two tickets change the same file. Tickets without an open blocker run in parallel.
5. **The first ticket** of a K1 to K3 spec adds the ADR to `dev/adr/` (from the throwaway branch).
6. **Docs.** Each ticket names the end-user docs and the developer docs that change, or "none"
   and the reason ([`write-docs`](../write-docs/SKILL.md)).
7. **Rules.** Each ticket names the modules of the standards to load and the rule identifiers
   that apply. Copy them from `plan.md`.
8. **Start prompt.** Each ticket ends with the start prompt of its AFK session. It names the spec
   branch and the ticket branch `ticket/<n>-<ticket-slug>`. You write the ticket slug from the
   title of the ticket (rule for branch names in `AGENTS.md`). The coordinator fills in `<n>` and
   its session ID when it starts the session.

After you created the tickets, write the list into the section "Tickets" of the spec.

## Release (step 5)

The release covers all open tickets of the spec. A spec can wait for days. Its tickets then can
describe an old `main`. So check each ticket at each release.

1. Check each open ticket of the spec against `origin/main` (table of commands):
   1. List the tickets of the spec (command in item 1 of
      [step 11](coordinate.md#coordinate-step-11)). Get the creation date of the spec.
   2. For each open ticket, find the commits on `main` since that date that touch the files of
      the ticket. The files are in its sections "Acceptance criteria" and "Docs".
   3. Read each commit. Set one result for the ticket:
      - **current:** no commit changes what the ticket assumes.
      - **updated:** change the body of the ticket. Write a comment with the change.
      - **closed as done:** a commit did the ticket. Write a comment with the commit. Close the
        ticket as completed.
      - **closed as obsolete:** a commit made the ticket wrong or unnecessary. Write a comment with
        the reason. Close the ticket as not planned.
   4. If an update changes a decision of the spec, run step 2 again for that decision. Update the
      table "Decisions" of the spec.
2. Show the developer the spec, the results of item 1, and the list of the open tickets: number,
   title, "blocked by".
3. Ask: "Gibst du die Tickets #a bis #z frei?" Name all open tickets of the spec. The answer of
   the developer is the release. The developer decides now for each ticket that is not released:
   - close it: comment the reason. Then close it as not planned.
   - move it to a new spec: create the new spec. Move the ticket there (table of commands). Remove
     the ticket from the section "Tickets" of this spec.

   After the release, each open ticket of the spec is released.
4. Add the label `ready-for-agent` to each released ticket.
5. Create the spec branch from `origin/main` and push it (table of commands).
6. Tell the developer which tickets wait for a blocker. The coordinator starts their sessions
   after the merge of the blocker (step 11).
7. In the same turn, become the coordinator: follow "Start of the coordinator" in
   [`coordinate.md`](coordinate.md#start-of-the-coordinator-end-of-step-5). Do not end the turn
   between the release and the start of the ticket sessions (gate of step 5 in
   [`SKILL.md`](SKILL.md#5-release-the-tickets)). The coordinator starts one session for each
   released ticket without an open blocker, on the spec branch. It uses the first way that works
   ([commands](coordinate.md#start-a-ticket-session)):
   1. A cloud session. The container of the cloud session is the sandbox.
   2. A local session in its own worktree, when no cloud session starts. Example:
      `mcp__ccd_session__list_start_targets` shows `cloud.available: false`, with any reason, for
      example `not_on_screen`.
   3. The start prompts for the developer, only when ways 1 and 2 fail: a list with one code block
      for each ticket, with the spec branch and the ticket branch `ticket/<n>-<ticket-slug>`
      filled in. Then the developer starts the sessions and archives them after the merge.

   On way 2 or 3, the coordinator tells the developer in the same turn which way it used and why
   (item 5 of "Start of the coordinator"). The developer selects a permission mode without prompts
   for these sessions.
