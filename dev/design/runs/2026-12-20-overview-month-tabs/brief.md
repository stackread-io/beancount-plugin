# Brief: Tabs below the chart of "Übersicht", first the amounts of each month

Run: `dev/design/runs/2026-12-20-overview-month-tabs/`
Request of the developer (verbatim): "Below the chart, add tabs. See the picture: the first view
has the data of each month." (spec #454)

## Classification (step 1 of develop)

- UI class: K2
- Reason: question 1 of `classify.md` is "no": the tabs divide the content of one existing page
  (PG-3) and are not a top-level tab of the app. Question 2 is "yes": the change adds a control
  (tabs) and a table to the existing view "Budget › Übersicht".
- Surfaces: report UI (the page "Haushaltsbuch", `plugin/ui/`)
- Logic part (PT-0): yes, small. The rows of the model have the amounts of each month already
  (`PeriodRow.months` in `plugin/ui/src/budget/model.ts`). New: the sums of each month for a group
  and for the footer.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `pages`, `flows`, `implementation`, `components`; language `text`,
  `numbers`, `glossary`. `help` only H-25 to H-27 through PT-13 and PT-16 (the link "Begriffe
  anzeigen" exists already). `charts` not loaded: the plan does not change the chart. Load it if
  the grilling decides that the chart changes with the tab.
- Candidate patterns:
  - PT-16 (grouped table for a period): the page of today. The tabs go into its structure.
  - PT-13 (year grid): the grid of categories × months, base `MonthGrid`. PG-13 has its rules.
  - PT-12 (time chart): the chart above the tabs. It stays.
