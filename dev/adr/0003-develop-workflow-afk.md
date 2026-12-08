# ADR 0003: Development workflow after the AFK pattern, separate design and language standards

Status: accepted, 2026-12-08. Changes the paths of [ADR 0001](0001-design-workflow.md) and
[ADR 0002](0002-dev-folder-examples-amount-format.md).

## Context

The skill `feature-design` (ADR 0001) covered only the design of a visible change. It stopped for
changes without UI (class K0), and its step 9 "Build" said only "plan, approval, build". Nothing
described how a change goes from an approved design to `main`, who checks it, and when the docs
change.

The developer asked for a general development workflow that includes the design workflow and
follows the working pattern AFK ("away from keyboard") of the AI coding dictionary by Matt Pocock
(`aihero.dev/ai-coding-dictionary/afk`, source `github.com/mattpocock/dictionary-of-ai-coding`,
section 7 "Patterns of Work", read 2026-12-07). The pattern in short:

- An agent that works alone picks a default for each open question and builds on it.
- So the human gives input before the run (grilling, spec) and after the run (review of the diff),
  not during the run.
- Automatic checks and an automatic review replace the attention of the human during the run.
- The run ends in something to review, a PR, not a merged change. A sandbox makes the run safe.
- Handoff artifacts (a spec with tickets, one ticket for one session) carry the context to the
  next session.

The developer also asked for separate guidelines for design and for language and tone, a step for
the docs, and a diagram of the workflow for `dev/`.

## Decision

The decisions of the grilling on 2026-12-07 and 2026-12-08 (Q1 to Q15):

1. **Scope (Q1).** The workflow applies to each change: function, fix, refactoring, docs.
2. **Structure (Q2).** A new skill `.claude/skills/develop/` is the entry point. It calls
   `feature-design` as its step 2 for the UI classes K1 to K3. `classify.md` and the method of
   `grilling.md` moved from `feature-design` to `develop`. The step "Build" moved to `develop`.
3. **Phases (Q3).** A: with the developer, before the run (classify, design or grill, spec,
   tickets, release). B: away from keyboard (build, check, docs, automated review, draft PR).
   C: with the developer, after the run (review of the diff, merge). 12 steps with a gate each.
4. **Handoff artifacts (Q4).** The spec is a GitHub issue with the label `spec`. The tickets are
   its sub-issues with the label `ticket`. The label `ready-for-agent` marks a released ticket,
   `blocked` a ticket that stopped.
5. **Approval (Q5).** The release of the tickets in step 5 replaces the rule "Present a plan
   first. Build only after approval." in `CLAUDE.md`.
6. **Place of the run (Q6).** Each ticket runs in its own Claude Code cloud session, on its own
   branch. The container is the sandbox.
7. **Checks (Q7).** `tools/check.sh` runs the tests, `tools/check_ui_standard.py --all` and the
   build of the report UI, if it is on the branch. `--look <url>` adds `tools/ui_look.mjs`. The CI
   runs the same command.
8. **Open questions (Q8).** The agent selects the most careful default and writes it into the PR
   under "Assumptions". It stops only for a "must" or "do not" rule, for real book data, and for a
   security question.
9. **End of the run (Q9).** A sub-agent with a fresh context reviews the diff on three axes:
   spec, standards, docs. Then the agent opens a draft PR. Only the developer merges.
10. **Tickets (Q10).** Each ticket is a vertical slice for one session, with acceptance criteria,
    check commands, rules, docs, "blocked by" and a start prompt.
11. **Two standards (Q11).** `dev/ui-standard.md` is split into `dev/design-standard.md` (modules
    `pages`, `charts`, `flows`, `prevention`, `status`, `implementation`) and
    `dev/language-standard.md` (modules `text`, `numbers`, `messages`, `help`). The module
    `errors.md` is split: section 7 to `prevention.md`, section 8 to `messages.md`. The rule
    identifiers and the text of the rules did not change.
12. **Language for each audience (Q12).** `dev/language-standard.md` has a table of audiences:
    UI text in German (Austria), developer text in English with ASD-STE100, summaries in German
    with ASD-STE100. `CLAUDE.md` keeps the short rule for summaries.
13. **Docs (Q13).** Step 8 updates the docs in the same PR as the code. The automated review
    checks that docs and code agree.
14. **Diagram (Q14, Q15).** `dev/workflow.html` (diagram-design, swimlane) and `dev/workflow.png`.
    `tests/test_design_docs.py` fails when a step of `develop/SKILL.md` is missing in the diagram.

## Alternatives

- **Extend `feature-design`.** Not selected: a design workflow for K0 changes and for the merge
  would mix two subjects in one skill.
- **Spec and tickets as Markdown files in `dev/specs/`.** Not selected: they go stale after the
  build, and they have no state. Issues show the state and can start sessions later.
- **A separate ticket for the docs at the end of a spec.** Not selected: the docs of a merged
  ticket would be wrong until the last ticket.
- **A new command `/diagram-workflow`.** Not selected: the test keeps the diagram in sync.
- **Keep one UI standard.** Not selected: the developer asked for separate guidelines.

## Consequences

- The labels `spec`, `ticket`, `ready-for-agent` and `blocked` must exist on GitHub. The commands
  are in `.claude/skills/develop/spec.md`.
- The CI does not run `tools/ui_look.mjs`, because it needs a running page. A ticket for a page
  names the `--look` URL; the AFK session runs it.
- An AFK session opens a PR only because its start prompt asks for it. Keep the start prompt of the
  ticket template.
- `tools/check_ui_standard.py` and `tools/ui_standard_baseline.txt` keep their names. They check
  the text rules of both standards and the fixed colors (AP-15).
- ADR 0001 and ADR 0002 name `dev/ui-standard.md` and `dev/ui-standard/`. These paths are history;
  the current paths are in this ADR.
- The developer selects the permission mode of the AFK sessions. Without a mode without prompts,
  the session waits for an approval and is not AFK.

## Sources

- Matt Pocock, AI coding dictionary, entries "AFK", "Human-in-the-loop", "Automated check",
  "Automated review", "Human review", "Grilling", "Spec", "Ticket", "Sandbox":
  `github.com/mattpocock/dictionary-of-ai-coding`, read 2026-12-07.
- Skill `grilling` by Matt Pocock (MIT licence), in `.claude/skills/develop/grilling.md`.
- Diagram: `dev/workflow.html`, made with the skill `diagram-design`.
