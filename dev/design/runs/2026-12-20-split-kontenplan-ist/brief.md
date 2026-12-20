# Brief: Split "Kontenplan" into the plan of the accounts and the page "IST"

Run: `dev/design/runs/2026-12-20-split-kontenplan-ist/`
Spec: #459 (placeholder spec, labels `spec` and `idea`).
Request of the developer (verbatim, from spec #459):

- "Kontenplan is a mixture of showing a plan and a useful filter mechanism. It should be
  separated into Kontenplan and IST."
- "Kontenplan shows all accounts together with some stats. A click on a row opens a flyout with
  the bookings."
- "IST is a separate page and the first within Konten, with the chart at the top and the
  filtering below, as now. The layout should follow the standard: search and filter above the
  content. The filtering should be integrated as a large tooltip or similar. Research something."

## Classification (step 1 of develop)

- UI class: K3
- Reason: question 1 of the test in `classify.md` is "yes". The task adds a new page ("IST") to
  the section "Konten" and changes the page "Kontenplan" to a new view.
- Surfaces: the page "Haushaltsbuch" in the browser (`plugin/ui/`), the end-user docs (`docs/`).
- Logic part (PT-0): open. The numbers of an account on "Kontenplan" can need new fields in the
  data of the page (`report_book`). Step 3 finds which fields exist.
- Lane: spec lane.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes.
- Modules loaded:
  - design: `pages`, `charts`, `flows`, `status`, `implementation`, `components`,
    `components-charts`;
  - language: `text`, `numbers`, `help`, `glossary`.
- Modules not loaded: `prevention`, `components-chat` (no input, no chat), `messages` (no new
  error message and no warning callout; load it when the design adds one), `beancount-voice`
  (class K3, no text of Claude).
- Candidate patterns:
  - PT-10 (list page): the entries of "IST" with the toolbar of TB-13, and a flat variant of
    "Kontenplan".
  - PT-12 (time chart): the chart at the top of "IST".
  - PT-17 (tree table): "Kontenplan" as a tree with more than one number column, and the tree
    inside the account filter.
  - PT-8 (detail flyout from a list): the flyout with the bookings of one account, and the
    details of one entry.
  - PT-11 (app frame): the order of the pages in the menu section "Konten".

## Overlaps with open specs (step 1 of develop)

| Spec | Shared area | Decision of the developer |
| --- | --- | --- |
| #452 (names in the account tree) | `TreeTable.tsx`, `KontenplanPage.tsx`, PT-17 | open |
| #456 (balance over time) | `accountTree.ts`, `kontenplanChart.ts`, `KontenplanPage.tsx`, the data of the page | open |
| #451 (date range next to the search field) | `TableToolbar.tsx`, `hashQuery.ts`, the period control, TB-13, FL-8, PT-10 | open |
| #458 (search from suggestions) | `TableToolbar.tsx`, `querySyntax.ts`, `useQuerySearch.ts`, TB-13, PT-10 | open |
| #450 (help patterns) | `dev/design/patterns.md` (PT-10, PT-12, PT-17) | open |
| #12 (multilanguage UI, placeholder) | each UI text, the glossary | open |
| #48 (Testbuch) | the glossary | open |
