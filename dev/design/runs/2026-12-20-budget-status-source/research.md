# Research: Show the budget status only when the end user knows its budget

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| How does a book get budget values without an active plan? | `plugin/mcp/beancount_mcp/reportbook.py`, `export()`: when a year has no `custom "plan"` entry, `average_budget()` gives each category 12 times the monthly average of the year before. The tool adds the note "The budget is the monthly average of (year)." The note goes only to the agent (`Export.notes`). `ReportBook` has no field for it, so the page cannot know it. Commits 3d826e2 (#106) and c506ac7 (#176). `docs/reference/mcp-tools.md` line 1341 documents it. | adapt | This is the probable cause of the status without a plan. The local book of the developer is not in the cloud session: the developer confirms it with the note of `report_book`. |
| Which other ways give budget values without an active plan? | `approval.py`: `active_plan` needs a `plan-goal` entry. `plan` entries that a person wrote by hand count as budget without a `plan-goal` entry. The months before the first month of a new plan keep their `plan` entries (`_kept_lines`). `revert` of the approval removes all entries of that approval. | reuse | These entries are in the book. ADR 0014, V5: "the budget entries of the book for that month, whichever plan wrote them". |
| What does "Übersicht" do without budget values? | `plugin/ui/src/budget/OverviewPage.tsx`, `OverviewView`: `withBudget` false gives only the booked amounts, no status, no toggles, and the callout "Kein Plan aktiv" or "Dein Plan gilt ab (Monat)" (ticket #206, V5, V20, V23). | reuse | The state exists and has tests. With the average budget, a book with a year before never reaches it. |
| Which pages read the same budget values? | `plugin/ui/src/budget/model.ts` (`hasBudgetEntries`, `statusOf`), `budget/forecast.ts`; "Jahresbericht": `report/model.ts`, `report/monthGrid.ts` (mark "over budget"), `report/differences.ts`, `report/monthChart.ts` (budget line), `report/forecast.ts`; "Kennzahlen": `kennzahlen/keyFigures.ts` line 402. | adapt | One rule for each page (V-11). "Jahresbericht" already has the state without a budget (`withBudget`, `tabHasBudget`). |
| Can the end user end or delete a plan? | Only the undo of the approval: `/beancount:undo <commit>` (`revert`). A new approval replaces the plan from its first month. No tool ends a plan early. | reuse | No change is necessary for the goal of #453. |
| Which text tells the source of a budget? | "Forecast": block "Grundlage: dein aktiver Plan" (`PlanBasis`, V26). "Übersicht": the term "Budget" in "Begriffe anzeigen" says "Der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht." | adapt | The block and the link "Aktiven Plan ansehen" are the base for a source text in "Übersicht". |
| How do other products show a budget that the user did not set? | `dev/design/references.md`: REF-A2 (Actual, tracking budget: only amounts that the user budgeted), REF-A8 (Actual: a template fills a category only after the user applies it), REF-F2 (Firefly III: a budget amount belongs to the period for which the user set it), REF-V1 (Fava: only `custom "budget"` entries of the book). | reuse | No product of the catalog invents a budget from past amounts and shows a status against it. No new external source was necessary. |

## EUI pages (CR-15)

The design uses only components that the page has today: `EuiCallOut`, `EuiLink`, `EuiText`,
`EuiDescriptionList`. `OverviewPage.tsx` lists their pages (read December 2026). Read the pages
again before the prototype or the build, when the grilling fixed the elements.

## New references

None.
