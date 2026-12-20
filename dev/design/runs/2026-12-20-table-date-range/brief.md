# Brief: Select a date range next to the search field of each table

Run: `dev/design/runs/2026-12-20-table-date-range/`
Spec: `stackread/beancount-plugin#451`
Request of the developer (verbatim): "Datepicker beside search of table."

## Classification (step 1 of develop)

- UI class: K2
- Reason: question 2 of `classify.md`. The task adds a control to an existing view: a date
  control in the toolbar of a table. It adds no page, no view and no tab.
- Surfaces: report UI (the page "Haushaltsbuch", `plugin/ui/`)
- Logic part (PT-0): yes. The relation between the date control and the search text (H-34), and
  the state in the URL hash (PG-3).
- Lane: spec lane. K2 excludes the fast lane.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `pages`, `flows`, `implementation`, `components`; language `text`,
  `numbers`, `help`, `glossary`
- Candidate patterns:
  - PT-10 (list page): the toolbar of `ListTable` is the place of the new control.
  - PT-16 (grouped table for a period) and PT-13 (year grid): tables with the toolbar on a page
    that has a period control (FL-8) or a year.
  - PT-17 (tree table) and PT-18 (timeline of events): tables with the toolbar; check for a date.
  - PT-0 (function without a view): the logic part.

## Overlap with open specs (step 1 of develop)

| Spec | Shared area | State |
| --- | --- | --- |
| #458 (search from suggestions) | `TableToolbar.tsx`, `querySyntax.ts`, TB-13, PT-10, ADR 0247 | placeholder, decision of the developer open |
| #459 (split "Kontenplan", page "IST") | `TableToolbar.tsx`, PT-10; the page "IST" uses the toolbar | placeholder, decision of the developer open |
| #450 (help patterns of EUI) | PT-10, the place of "Suchsyntax anzeigen" in the toolbar | placeholder, decision of the developer open |
| #12 (multilanguage UI) | each new UI text | placeholder without a section "Touches" |
