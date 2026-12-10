---
name: develop
description: Development workflow for every change of this repository, before any code. Three phases after the AFK pattern - with the developer before (classify, design with feature-design or grilling, spec and tickets as GitHub issues, release), away from keyboard (each ticket in its own cloud session with checks, docs, automated review and a draft PR), with the developer after (review of the diff, merge). Use when a developer of this repository asks to create, build, add, change, fix, refactor, design or document something, in German or English, with any wording, for example "erstelle eine Funktion …", "erstelle eine Übersicht …", "baue eine Seite …", "füge … hinzu", "ändere …", "behebe …", "Fehler", "neue Ansicht", "neuer Bericht", "Dashboard", "Import", "Prüfung", "Abgleich", "Regel", "Meldung", "Refactoring", "create a function", "add a view", "build an overview", "fix a bug", "implement ticket 12", "setze Ticket 12 um".
---

# Develop

A reproducible workflow from a request to a merged change. It follows the AFK pattern ("away from
keyboard"): an agent that works alone picks a default for each open question and builds on it.
So the developer gives input **before** the run (grilling, spec, tickets) and **after** the run
(review of the diff), not during the run. Automatic checks and an automatic review replace the
attention of the developer during the run. The run ends in something to review: a draft PR, not a
merged change.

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
| AFK | Away from keyboard: the agent works alone in a cloud session. Phase B. |
| Spec | A GitHub issue with the label `spec`. It holds the goal, the decisions and the list of tickets of one request. |
| Ticket | A sub-issue of a spec with the label `ticket`. It holds one vertical slice that fits into one session. |
| Release | The developer approves the tickets. The agent then adds the label `ready-for-agent`. |
| Check command | `tools/check.sh`. It runs all automatic checks. The CI runs the same command. |

## Phase A: with the developer, before the run

### 1. Classify

Read [`classify.md`](classify.md). Set the UI class K0, K1, K2 or K3.

**Gate:** you told the developer the class and the reason.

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
it as a GitHub issue with the label `spec`.

**Gate:** the spec issue exists. Each section of the template has content.

### 4. Slice into tickets

Read [`spec.md`](spec.md), section "Tickets". Slice the spec into vertical slices with
[`templates/ticket.md`](templates/ticket.md). Create each ticket as a sub-issue of the spec with the
label `ticket`. Show the developer the list: number, title, "blocked by".

**Gate:** each ticket has acceptance criteria, check commands, rules, docs and a start prompt.

### 5. Release the tickets

Ask the developer for the release. The release replaces a separate approval of a plan. After the
release, add the label `ready-for-agent` to each ticket. Start one cloud session for each ticket
without an open blocker, with the start prompt of the ticket (tool `create_session`, if
available). If no tool can start a session, give the developer the start prompts.

**Gate:** the developer released the tickets. Each released ticket has the label
`ready-for-agent`.

## Phase B: away from keyboard, one session for each ticket

Read [`afk.md`](afk.md) at the start of the session. It has the rules for open questions, for the
loop of the checks and for a stop.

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

### 10. Open a draft PR

Open a draft PR to `main` with [`templates/pr.md`](templates/pr.md). Do not merge.

**Gate:** the draft PR exists and closes the ticket on merge.

## Phase C: with the developer, after the run

### 11. Review the diff

The developer reads the diff, not only the description of the PR. The developer writes the
feedback as review comments. An agent repairs them on the same branch, in the same session or in a
new session with the prompt "Arbeite die Review-Kommentare von PR #<n> ein".

**Gate:** the developer approves the PR.

### 12. Merge and close

The developer marks the PR as ready and merges it. The merge closes the ticket. The last ticket of
a spec closes the spec. The developer starts the sessions of the tickets that are now unblocked
(step 5).

**Gate:** the ticket is closed. When all tickets are closed, the spec is closed.

## Rules for all steps

- Do not skip a gate. If a gate cannot be met, tell the developer why and ask. In phase B, follow
  the stop rules of `afk.md`.
- Find facts yourself. Ask the developer only for decisions.
- Name the rule identifier for each decision that a rule of the standards controls.
- Real book data stays local. Use the demo data and the anonymized fixtures in commits, issues
  and screenshots.
- Commit as `b0r1sp <b0r1sp@users.noreply.github.com>`, without agent lines (`AGENTS.md`).
- An agent never merges and never pushes to `main`.

## Mistakes that agents often make

- They build in phase A, before the release.
- They ask the developer a question during phase B and wait. Write the assumption into the PR.
- They write a ticket that only one layer changes ("all models", then "all views").
- They report "all checks pass" without the output of `tools/check.sh`.
- They forget the docs, or they update `README.md` but not the diagram. Start `write-docs` in
  step 8.
- They review their own code instead of a sub-agent with a fresh context.
- They copy the prototype into `main`.
