# Brief: Give help and side information in the help patterns of EUI

Run: `dev/design/runs/2026-12-20-eui-help-patterns/`
Request of the developer (verbatim, from spec #450, section "Feedback of the developer"):

- "Follow https://eui.elastic.co/docs/patterns/help-content/, for example for the link "Begriffe
  anzeigen"."
- "Use tooltips: https://eui.elastic.co/docs/components/display/tooltip/."
- "Check the legends of the charts and the tables against the same pattern page, for example on
  the page "Jahresbericht"."
- "Check the standard, and find why the UI does not follow it."

## Classification (step 1 of develop)

- UI class: K2
- Reason: question 2 of `classify.md` is "yes". The change adds elements to existing views: a
  question-mark icon with a tooltip, and a legend of definitions for a table that has none.
- Surfaces: the page "Haushaltsbuch" in the browser (`plugin/ui/`).
- Logic part (PT-0): yes. New checks in `tools/check_ui_standard.py` for the help rules.
- Lane: spec lane. The change touches areas of the open placeholder specs #451, #453, #454, #457,
  #458 and #459.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `components` (rows of the help components), `pages` (TB-13, PG rules that
  name H rules), `charts` (D-17, D-36 to D-38), `status` (HS-3); language `help` (all), `glossary`
  (structure), `text`, `messages` (rules for callouts)
- Candidate patterns: PT-10 (list page: syntax reference), PT-12 (time chart: text line and color
  legend), PT-13 (year grid: legend of definitions), PT-16 (grouped table for a period: "Begriffe
  anzeigen"), PT-17 (tree table: text line), PT-19 (metric grid: terms without help)
