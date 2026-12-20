# Steps 1 and 3 to 5, fast lane: matching issues, spec, tickets, release

The spec and the tickets are the handoff to the AFK sessions. Each AFK session starts with an
empty context. It knows only the ticket, the spec, the documents that they name, and the
repository. Write them so that an agent that was not in phase A can build the ticket without a
question.

Issues can be public. Write no personal data and no real user data into an issue.

Each command is in [`recipes.md`](recipes.md). This file names the recipe in quotes.

## Request that matches an open issue (step 1)

At step 1, before the classification, search the open issues with the labels `finding`, `spec`
and `ticket` with the words of the request (recipe "Search for duplicates"). A review finding is a
request too.

- **No match:** continue with step 1.
- **Match with a `finding`:** tell the developer the finding. Only the developer starts its fix
  ("fix finding #n"). Then follow [Fast lane and finding fix](#fast-lane-and-finding-fix).
- **Match with a ticket, and the spec names a coordinator session that is not archived:** do not
  take the spec. Tell the developer the spec and the coordinator session. That coordinator owns
  the spec. Check the state with `get_session` ([Tools](coordinate.md#tools)).
- **Match with a ticket, and the spec has no coordinator session, or it is archived:** this
  session takes the spec as its phase A session. Rename this session as in
  [Spec](#spec-step-3). Run the check against `origin/main` for all tickets of the spec
  ([Release](#release-step-5), item 1). Then ask for the release of the whole spec.

On a match, the request can also ask for something new. Then write a new spec for the new part.
Link the old issue in its section "Goal".

## Overlap with open specs (steps 1 and 5)

1. List the open specs (recipe "List the open specs"). Read the section "Touches" of each.
2. Compare the areas with the areas of this change. An area is a folder, a file of shared rules,
   an interface or a behaviour, not a single line.
3. For each overlap, the developer decides:
   - **serialize:** this spec waits until the other spec is merged. Default for the same
     behaviour.
   - **contract owner:** one spec owns the shared interface. The other spec uses it as it is.
   - **proceed:** both specs run. Default when both only add to a shared file.
4. Write each overlap and the decision into the section "Touches" of the spec.

At step 1, an overlap also excludes the fast lane.

## Spec (step 3)

Use [`templates/spec.md`](templates/spec.md). Title: `Spec: <result for the end user>`.

- For K1 to K3, link the ADR and the run folder of `feature-design`. Copy the decisions of
  `plan.md` into the section "Decisions". The ticket must not depend on a file that only the
  prototype branch has, unless the ticket names the branch and the path.
- For K0, write the decisions of the grilling into the section "Decisions".
- "Touches" is mandatory: the areas that the spec changes ([Overlap](#overlap-with-open-specs-steps-1-and-5)).
- Leave the line "Workflow version" open. Step 5 fills it in.
- "Out of scope" is mandatory. An AFK agent that sees a gap builds it, if nothing says no.
- Name the spec branch in the section "Tickets": `spec/<spec-n>-<slug>`. The slug is made from
  the title. It follows the [rule for branch names](rules.md#branch-names).

Create the issue with the label `spec` (recipe "Create an issue"). A spec with one ticket is a
normal spec. Use the fast lane only when its conditions are true ([`SKILL.md`](SKILL.md#lanes)).

At the end of step 3, rename this session `Spec #<spec-n>: <title of the spec>`. Remove the
prefix "Spec: " of the issue title. Example: `Spec #322: Release whole specs with current tickets`.
Use the tool "Rename this session" ([Tools](coordinate.md#tools)). If the environment has no
tool, tell the developer the title. The ticket sessions keep the title
`Ticket #<n>: <title of the ticket>`.

## Tickets (step 4)

Use [`templates/ticket.md`](templates/ticket.md). Title: `<verb> <result>`, for example
`Show the balance chart on the account page`. Create each ticket (recipe "Create an issue") and
add it to the spec (recipes "Get the id of an issue", "Add a sub-issue to the spec").

Rules for the slices:

1. **Vertical.** Each ticket goes through all layers that it needs and gives a result that the
   developer can see or test. Do not slice by layer.
2. **One session.** Each ticket fits into one session. A diff of more than about 400 changed lines
   or more than 10 files is a sign that the ticket is too large.
3. **Testable.** Each acceptance criterion can be checked by a test or by a command. Write
   "Given … when … then …" when it helps.
4. **Explicit blockers.** "Blocked by #n" when the ticket needs the code of a different ticket, or
   when two tickets change the same file. Tickets without an open blocker run in parallel.
5. **The first ticket** of a K1 to K3 spec adds the ADR (from the prototype branch).
6. **Docs.** Each ticket names the end-user docs and the developer docs that change, or "none"
   and the reason ([`write-docs`](../write-docs/SKILL.md)).
7. **Rules.** Each ticket names the modules of the standards of the config to load and the rule
   identifiers that apply. Copy them from `plan.md`.
8. **Start prompt.** Each ticket ends with the start prompt of its AFK session. It names the
   repository, the spec branch and the ticket branch `ticket/<n>-<ticket-slug>`. You write the
   ticket slug from the title of the ticket. The coordinator fills in `<n>` and its session ID
   when it starts the session.

After you created the tickets, write the list into the section "Tickets" of the spec (recipe
"Change the body").

## Release (step 5)

The release covers all open tickets of the spec. A spec can wait for days. Its tickets then can
describe an old `main`. So check each ticket at each release.

1. Check each open ticket of the spec against `origin/main`:
   1. List the tickets of the spec (recipe "List the tickets of a spec"). Get the creation date of
      the spec (recipe "Get the creation date of an issue").
   2. For each open ticket, find the commits on `main` since that date that touch the files of
      the ticket (recipe "Find the commits on `main` for a ticket"). The files are in its
      sections "Acceptance criteria" and "Docs".
   3. Read each commit. Set one result for the ticket:
      - **current:** no commit changes what the ticket assumes.
      - **updated:** change the body of the ticket. Write a comment with the change.
      - **closed as done:** a commit did the ticket. Write a comment with the commit. Close the
        ticket as completed.
      - **closed as obsolete:** a commit made the ticket wrong or unnecessary. Write a comment with
        the reason. Close the ticket as not planned.
   4. If an update changes a decision of the spec, run step 2 again for that decision. Update the
      table "Decisions" of the spec.
2. Compare "Touches" with the open specs again ([Overlap](#overlap-with-open-specs-steps-1-and-5)).
   Another spec can have started since step 1.
3. Show the developer the spec, the results of items 1 and 2, and the list of the open tickets:
   number, title, "blocked by".
4. Ask: "Gibst du die Tickets #a bis #z frei?" Name all open tickets of the spec. The answer of
   the developer is the release. The developer decides now for each ticket that is not released:
   - close it: comment the reason. Then close it as not planned.
   - move it to a new spec: create the new spec. Move the ticket there (recipe "Move a ticket to a
     different spec"). Remove the ticket from the section "Tickets" of this spec.
5. Add the label `ready-for-agent` to each released ticket (recipe "Add a label"). Write the
   content of the file of the config key "Workflow version" on `origin/main` into the line
   "Workflow version" of the spec (recipe "Change the body").
6. Create the spec branch from `origin/main` and push it (recipe "Create a branch from `main`").
7. Tell the developer which tickets wait for a blocker. The coordinator starts their sessions
   after the merge of the blocker (step 11).
8. In the same turn, become the coordinator: follow "Start of the coordinator" in
   [`coordinate.md`](coordinate.md#start-of-the-coordinator-end-of-step-5). Do not end the turn
   between the release and the start of the ticket sessions.

### Handoff to a fresh coordinator

A session can hand a released spec to a fresh coordinator session, for example when it is the
coordinator of a different spec (`b0r1sp/beancount-plugin#384`, the origin of this rule). Then:

1. The handing session creates the spec branch, records the release in the brief of the new
   session, and starts the fresh coordinator. It starts no ticket session.
2. The fresh coordinator starts the ticket sessions itself
   ([Start of the coordinator](coordinate.md#start-of-the-coordinator-end-of-step-5)). So each
   ticket session nests under its coordinator in the session list.

## Fast lane and finding fix

The fast lane is for a K0 or K1 change that fits into one session and touches no area of an open
spec. The finding fix is for a `finding` issue that the developer starts. One session does all
steps. Checks and automated review stay.

1. **Ticket.** Fast lane: write one ticket with [`templates/ticket.md`](templates/ticket.md),
   without a spec and without a start prompt. Create it with the label `ticket`. Finding fix: the
   `finding` issue is the ticket. If it is larger than one session, needs a design decision, or is
   K2 or K3, write a spec instead.
2. **Approval of the ticket.** Show the developer the ticket. The developer approves it.
3. **Branch.** `ticket/<n>-<slug>` or `finding/<n>-<slug>`, from `origin/main` (recipe "Create a
   branch from `main`"). Then `git fetch origin <branch>` and
   `git checkout -B <branch> origin/<branch>`.
4. **Build.** Steps 6 to 9 of `develop`, with the rules of [`afk.md`](afk.md) for the loop of
   the checks and the automated review. You can ask the developer, because the developer is in
   the session.
5. **PR.** Merge `origin/main` into the branch and run the checks again. Open the PR to `main`
   with [`templates/pr.md`](templates/pr.md) (recipe "Open a PR"). The body starts with
   `Closes #<n>`. Give the developer the URL.
6. **Merge.** Wait for the approval in the session. Check that the CI passes (recipe "Read the CI
   checks of a PR"). Squash-merge (recipe "Squash-merge a PR"). GitHub closes the issue.
