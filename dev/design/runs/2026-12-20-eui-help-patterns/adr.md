# ADR 0450: A tooltip at each term, one source for each definition

Status: accepted, 2026-12-21

## Context

The developer reviewed the page "Haushaltsbuch" on 2026-12-20 and did not see the help patterns
of EUI: a link "Begriffe anzeigen", a button "Suchsyntax anzeigen", callouts and text lines give
help in different ways. Spec #450 asks that each help element follows one pattern of the EUI page
"Help content" (`patterns/help-content/`), and that the end user finds help of one type always at
the same place. The UI class is K2: the change adds help elements to existing views.

The research found these facts (run folder, `research.md`):

- H-1 to H-27 of `dev/language-standard/help.md` cover all 8 mechanisms of the EUI page. 3
  sentences differ.
- The link "Begriffe anzeigen" is the EUI mechanism "Legends for graphs and tables". Its text
  deviates: 2 link texts and 3 definitions of "Budget".
- About 30 terms have no help. 3 columns have a tooltip.
- No check and no load matrix makes a design of a table, a chart or a metric read the help rules.

The design answered one question with a prototype: does a table with special terms get one legend
of definitions (variant A) or a tooltip at each column title (variant B)?

## Decision

The developer selected variant B (Q4).

1. **Tooltip at each term.** Each column title with a special term has a question-mark icon in
   the primary color directly after the term, with the definition in a tooltip (H-4 to H-6). The
   column option `help` of `plugin/ui/src/list/columns.tsx` is the one helper. The links
   "Begriffe" and "Begriffe anzeigen" of the year grid and of the pages "Übersicht" and "Forecast"
   go away (Q11).
2. **Legend only where a title takes no icon.** A row of metric cards (PT-19) keeps the link
   "Begriffe anzeigen" with a popover at the upper right of the row (H-25, H-26, Q10). A card is a
   chart of `@elastic/charts`: its title takes no icon.
3. **One source.** The module `plugin/ui/src/help/terms.ts` holds one German definition for each
   term. Each tooltip and each legend reads it. The glossary links to it (Q5, V-11).
4. **Text line.** A fact of the data of one chart, table or tree shows as one line directly below
   the element: `EuiText size="xs" color="subdued"`, at most 2 sentences (Q6).
5. **Callouts** do not change. A callout holds no definition (Q7).
6. **The standard changes** (Q2, Q3, Q8, and the consequence of Q4):
   - H-25 to H-27: the tooltip at the term is the default. The legend of definitions is for an
     element whose titles take no icon. H-27 does not forbid tooltips at column titles.
   - New rules: a tooltip has an anchor that the keyboard reaches; no HTML `title` attribute as a
     tooltip.
   - H-6a covers titles and panel headers. One sentence of description under a page title and the
     subtitle of a metric card (C-22) are allowed.
   - H-15 and H-24 keep the exception "no footer" (ADR 0014). The sentence about Escape follows
     the behaviour of a push flyout.
7. **Prevention** (Q9): the load matrix loads `help` for each table, chart and metric with a term.
   PT-1, PT-4, PT-9, PT-12, PT-17 and PT-19 name the module. `tools/check_ui_standard.py` gets 4
   checks: a tooltip of 40 words or more, a `title` attribute, a help icon outside the shared
   helper, a hint text of more than 2 sentences.

## Alternatives

- **Variant A:** the link "Begriffe anzeigen" for a table with 2 or more terms, a tooltip for a
  single term. It follows H-27 as it was and works on each page. The developer did not select it:
  the feedback of the review asks for tooltips at the terms.
- **A tooltip in a metric card:** not possible without a custom card. The metric API of
  `@elastic/charts` draws the title.
- **Only the standard and a list of findings:** not selected (Q1). The spec repairs each page.

## Consequences

- The build writes the code again. It does not copy the prototype.
- The developer accepted a conflict with H-27 as it was before this ADR. The first ticket changes
  the rule.
- A header row can have 3 question-mark icons beside the sort icons (tab "Unterschiede"). The
  developer saw this in `b-unterschiede.png`.
- The EUI tooltip page says: use `EuiIconTip` "as a last resort". The decision does not follow
  this sentence. The standard does not take it over (Q3).
- This spec owns `help.md` and the help components. The specs #451, #453, #454, #457, #458 and
  #459 proceed and use them (Q9).
- The gap in `.claude/skills/feature-design/review.md` (no H rule in the checklist) belongs to the
  package `stackread/agent-dev-workflow`. This repository does not change that file.

## Sources

- Prototype and run folder: branch `proto/2026-12-20-eui-help-patterns`,
  folder `dev/design/runs/2026-12-20-eui-help-patterns/`
- References: the EUI pages `patterns/help-content/`, `components/display/tooltip/` and
  `components/containers/flyout/`, read on 2026-12-20. The first ticket adds them to
  `dev/design/references.md`.
