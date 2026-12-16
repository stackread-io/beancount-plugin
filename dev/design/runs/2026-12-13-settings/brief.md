# Brief: Settings shows the book, the rules and the schedules

Run: `dev/design/runs/2026-12-13-settings/`
Spec: #136. Branch of the run: `proto/2026-12-13-settings` (throwaway).
Request of the developer (verbatim, from the journey of 2026-12-12, step 8, as spec #136 records
it): "Settings > General: the name of the book, its location, the user, …. Settings > Rules: the
rules of the book. Settings > Schedules: the schedules of the book."

## Classification (step 1 of develop)

- UI class: K3
- Reason: question 1 of `classify.md`: two new pages ("Allgemein", "Daueraufträge") and one
  moved page ("Regeln").
- Surfaces: report UI (`plugin/ui/`).
- Logic part (PT-0): yes. The status of a schedule (next date, paid or not), the name and the
  facts of the book for "Allgemein", the data of the rules. No write action (spec #71, Q7).

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes.
- Modules loaded: design `pages`, `flows`, `prevention`, `status`, `implementation`; language
  `text`, `numbers`, `messages`, `help`, `glossary`. Not loaded: `charts` (no chart, metric or
  sparkline in the design).
- Also read: `dev/design/patterns.md`, `dev/design/references.md`,
  `dev/adr/0010-app-frame-one-header-five-sections.md`, spec #131 (tickets #140, #142), spec #71
  (decisions Q7, Q8, Q24 to Q26), spec #37, spec #132.
- Candidate patterns:
  - PT-11 (app frame): the three pages are links of the section "Einstellungen". Base, no change.
  - PT-10 (list page): the lists "Regeln" and "Daueraufträge".
  - PT-5 (rule editor with matches): only the list part. The editor writes: out of scope.
  - PT-4 (planned items with status): the list "Daueraufträge" with a status.
  - PT-8 (detail flyout from a list): candidate for the details of a rule or a schedule.
  - PT-0 (function without a view): the data of each page.
  - No pattern for "Allgemein": a page of facts of one object. Candidate for a new pattern.
