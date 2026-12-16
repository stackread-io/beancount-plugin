# Steps 3 to 5: Spec, tickets and release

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
| Add a label | `gh api repos/OWNER/REPO/issues/<number>/labels -f 'labels[]=ready-for-agent'` |
| Remove a label | `gh api -X DELETE repos/OWNER/REPO/issues/<number>/labels/ready-for-agent` |
| Change the body | `gh api -X PATCH repos/OWNER/REPO/issues/<number> -F body=@<file>` |
| Write a comment | `gh api repos/OWNER/REPO/issues/<number>/comments -F body=@<file>` |
| Create the spec branch | `git fetch origin main && git push origin origin/main:refs/heads/spec/<spec number>-<slug>` |
| Close an issue | `gh api -X PATCH repos/OWNER/REPO/issues/<number> -f state=closed -f state_reason=completed` |

## Spec (step 3)

Use [`templates/spec.md`](templates/spec.md). Title: `Spec: <result for the end user>`.

- For K1 to K3, link the ADR and the run folder of `feature-design`. Copy the decisions of
  `plan.md` into the section "Decisions". The ticket must not depend on a file that only the
  throwaway branch has, unless the ticket names the branch and the path.
- For K0, write the decisions of the grilling into the section "Decisions".
- "Out of scope" is mandatory. An AFK agent that sees a gap builds it, if nothing says no.
- Name the spec branch in the section "Tickets": `spec/<spec number>-<slug>`. The slug is the
  title in lower case, with hyphens, at most 5 words.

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
   branch. The coordinator fills in its session ID when it starts the session.

After you created the tickets, write the list into the section "Tickets" of the spec.

## Release (step 5)

1. Show the developer the spec and the list of tickets: number, title, "blocked by".
2. Ask: "Gibst du die Tickets #a bis #z frei?" The answer of the developer is the release.
3. Add the label `ready-for-agent` to each released ticket.
4. Create the spec branch from `origin/main` and push it (table of commands).
5. Tell the developer which tickets wait for a blocker. The coordinator starts their sessions
   after the merge of the blocker (step 11).
6. In the same turn, become the coordinator: follow "Start of the coordinator" in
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
      for each ticket, with the spec branch filled in. Then the developer starts the sessions and
      archives them after the merge.

   On way 2 or 3, the coordinator tells the developer in the same turn which way it used and why
   (item 5 of "Start of the coordinator"). The developer selects a permission mode without prompts
   for these sessions.
