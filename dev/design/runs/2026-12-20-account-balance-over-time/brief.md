# Brief: Show the correct balance of each account over time

Run: `dev/design/runs/2026-12-20-account-balance-over-time/`
Request of the developer (verbatim): "Check whether the calculation of the real Saldo is correct.
Saldo means the total, not the specific bookings." (spec #456)

## Classification (step 1 of develop)

- UI class: K1
- Reason: the chart of "Konten › Kontenplan" keeps its place and its type. The change adds no
  page and no element. It changes the calculation of the values and the text of the chart
  (title, description, text line below the plot). Question 3 of `classify.md` gives "yes".
- Surfaces: report UI (page "Haushaltsbuch", `plugin/ui/`)
- Logic part (PT-0): yes. The balance of each account at the end of each month, with the
  positions of securities. The server calculates it with Beancount (proposal, Q3 of the plan).

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `charts`; language `text`, `numbers`, `glossary`. Not loaded:
  `beancount-voice` (the change writes no chat answer).
- Candidate patterns: PT-12 (time chart: the chart of the page), PT-17 (tree table: the column
  "Saldo" shows the same value), PT-0 (logic).
