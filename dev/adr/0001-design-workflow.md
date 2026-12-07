# ADR 0001: Design workflow with a split UI standard and checks in CI

Status: accepted, 2026-12-07. Paths and examples changed by
[ADR 0002](0002-dev-folder-examples-amount-format.md).

## Context

Requests such as "erstelle eine Funktion für das Importieren von Daten", "erstelle eine Funktion,
die regelmäßige Daten-Checks ausführt" or "erstelle eine Übersicht des Girokontos" must lead to
designs that follow `dev/ui-standard.md`. The standard had 16 sections in one file of about
56,000 bytes. An agent read it only in parts or not at all. Nothing checked the result.

The developer asked for a reproducible workflow with research of existing solutions, a rough
plan, questions to the developer (the skill `grilling` by Matt Pocock, adapted), quick prototypes
on throwaway branches, and a standard that a run cannot ignore.

The repository `cathrynlavery/diagram-design` solves the same problem for diagrams
([references](../design/references.md), REF-D1 to REF-D4). This decision takes its mechanisms.

## Decision

Proposal "B+": a project skill, a split standard, and checks that block in CI.

1. **Skill** `.claude/skills/feature-design/` with 9 steps and a gate after each step: classify,
   load the context, research, rough plan, grill, prototype, review, record, build. The
   description holds the trigger words in German and English. `CLAUDE.md` names the skill.
2. **UI classes** K0 (no visible change) to K3 (new page). The class selects the modules to load
   and decides whether a prototype is necessary (`classify.md`).
3. **Split standard.** `dev/ui-standard.md` is the core: core rules CR-1 to CR-14, anti-patterns
   AP-1 to AP-15, a budget BU-1 to BU-11 and the load matrix. 9 modules in `dev/ui-standard/`
   hold the full rules. The text of sections 1 to 16 moved without change.
4. **New sections** after a comparison with the EUI documentation (content, patterns, dataviz,
   components): 17 numbers and dates (F), 18 states (ST), 19 flows (FL), 20 page layout and
   tables (PG), and HS-8.
5. **Format of amounts** (F-1, F-2, F-3): "1.234,56 €", the minus sign "−" (U+2212) for negative
   values, expenses as positive values in a view of expenses only.
6. **Scope of the standard** (class K1): chat answers and messages of the MCP tools are UI text.
   The modules `text`, `errors` and `numbers` apply.
7. **Run folders.** Brief, research, plan and review of a run stay on the throwaway branch
   `proto/<YYYY-MM-DD>-<slug>`, which starts from `claude/wonderful-feynman-036dsc` (the report UI
   prototype). Only the ADR of a run goes to `main`.
8. **Checks.**
   - `tools/check_ui_standard.py` finds text patterns that break a rule. Each message names the
     rule and the repair. `tools/ui_standard_baseline.txt` holds the known findings of the
     prototype branch; new and changed lines must have no findings.
   - `tools/ui_look.mjs` renders a page at scale 1 and reports console errors, overflow, cut
     text and controls without a name. The agent then opens the PNG and names at least one
     defect, 2 rounds at maximum.
   - `tests/test_design_docs.py` keeps rule identifiers, links, the load matrix, the trigger words,
     the size limits and `CLAUDE.md` in sync.
   - Each check has a test with cases that must fire and cases that must not fire
     (`tests/test_check_ui_standard.py`, `tests/test_ui_look.py`). The workflow
     `.github/workflows/tests.yml` runs all tests and blocks a merge on a failure.

## Alternatives

- **A: only a longer `CLAUDE.md`.** No split, no checks. Not selected: the agent reads the
  standard only in parts, and nothing finds a violation.
- **B: skill and split standard without CI.** Not selected: a run that skips the review is not
  found.
- **A hook before each edit of a UI file.** Not built. The checks in CI find the same findings,
  and a hook runs only on a computer where it is installed.
- **Format "€ 1.234,56"** (the output of `Intl.NumberFormat('de-AT')`, used by the prototype
  today). Not selected: the developer selected "1.234,56 €".

## Consequences

- The prototype on `claude/wonderful-feynman-036dsc` uses `Intl.NumberFormat('de-AT')` in
  `src/format.ts` and `src/pages/KitchenSink.tsx` (F-14) and fixed colors in `src/chartTheme.ts`
  (AP-15). These 14 findings are in the baseline. Repair them in the next change of these files,
  then remove the entries.
- The HTML report of `plugin/mcp/beancount_mcp/reporting.py` is in English. This breaks CR-1 and
  L-1. The checker cannot find it, because the text rules look for words, not for the language.
  A run for the report must decide the language.
- The budget values BU-1 to BU-11 are first values. BU-5 (4 metrics in a row) and BU-6 (6 tabs)
  have no source; change them with a new ADR when a design needs it.
- In the discussion of the format, the statement "the prototype does not use '€ 1.234,56'" was
  wrong. The prototype shows "€ 1.234" through `Intl.NumberFormat('de-AT')`. The decision for
  "1.234,56 €" stays; the prototype must change.

## Sources

- Research: `dev/design/references.md` (REF-A1 to REF-A6, REF-Y1 to REF-Y7, REF-E1, REF-E2,
  REF-D1 to REF-D4), `dev/design/patterns.md` (PT-0 to PT-6).
- Skill `grilling` by Matt Pocock (MIT licence), copied and adapted in
  `.claude/skills/feature-design/grilling.md`.
