# Brief: Show the budget status only when the end user knows its budget

Run: `dev/design/runs/2026-12-20-budget-status-source/`
Request of the developer (verbatim): "Why do we show 'Über Budget' when there's no active plan?"
Spec: #453 (placeholder, labels `spec` and `idea`).

## Classification (step 1 of develop)

- UI class: K2, provisional. The grilling fixes it (Q6 of `plan.md`).
- Reason: question 2 of `classify.md`. The page "Budget › Übersicht" gets a text that tells the
  source of the budget, and its budget columns show or hide in a new case. Without the source
  text, the change is K1: only the existing callout "Kein Plan aktiv" shows in a new case.
- Surfaces: the page "Haushaltsbuch" (`plugin/ui/`): "Budget › Übersicht", "Forecast",
  "Jahresbericht", "Kennzahlen".
- Logic part (PT-0): yes. The tool `report_book` gives a budget that no plan wrote
  (`average_budget` in `plugin/mcp/beancount_mcp/reportbook.py`).

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes.
- Modules loaded: design `pages`, `flows`, `status`; language `text`, `numbers`, `messages`,
  `help`, `glossary`.
- Modules to load before the prototype or the build: design `implementation`, `components`.
- Candidate patterns: PT-16 (grouped table for a period: the page of this change), PT-0 (the
  logic of `report_book`), PT-13 (month grid of "Jahresbericht", if the rule applies there).
