# Brief: Build the search of a table from suggestions

Run: `dev/design/runs/2026-12-20-search-suggestions/`
Request of the developer (verbatim): "Provide a suggest dropdown for queries in the search, or
another native way to easily create queries." "Click in the search field: the cursor is after the
selected query, the query can be edited." Source: spec #458 (review of the page "Haushaltsbuch",
2026-12-20).

## Classification (step 1 of develop)

- UI class: K2
- Reason: the task adds a control (a list of suggestions) to an existing view, the search toolbar
  of each table (question 2 of `classify.md`).
- Surfaces: the page "Haushaltsbuch" (`plugin/ui/`)
- Logic part (PT-0): yes. A function gives the context of the cursor in the search text (field,
  operator or value) and the list of suggestions for it. It has no view.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `pages` (TB-13), `flows` (FL-9), `status` (N-5: no rule applies),
  `implementation` (IM-1, IM-2), `components` (rows "Search and filters of a list", "Syntax
  reference of a search field"); language `help` (H-16 to H-24, H-28 to H-34). Load before the
  UI text is final: `text`, `messages`, `glossary`.
- Candidate patterns: PT-10 (list page: the toolbar with the search syntax is its part). PT-0 for
  the logic part.
