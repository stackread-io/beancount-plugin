# ADR 0014: Budget pages with a grouped table for a period and a forecast against the active plan

Status: accepted, 2026-12-13

Ticket #201 of spec #132 copied this file from the run folder (`adr.md`, see "Sources"). The
number in the run folder was 0011. The number 0014 is free on `main` and on each open spec branch.

## Context

Spec #132 asks for two pages in the section "Budget" of the app frame (ADR 0010, PT-11). The UI
class is K3. The first request: a control for a date range, a table with the search of spec #81,
grouped by category group, and a forecast with the same search and a filter for the kind of
account. The baseline of the forecast is the plan that the end user approves (spec #134).

The design had to answer these questions:

- Which table shows groups that collapse? EUI has no row grouping.
- Which control selects the period, and how does a budget per month count for the period?
- What is the forecast, and how does it relate to the overview?
- What do the pages show without an approved plan, before the first plan month, and with data
  that are older than today?

During the run, spec #134 finished its design. It fixed how a plan is stored: an approval writes
`custom "plan" <account> "YYYY-MM" <amount>` entries from the first month of the plan (the month
after the approval) to the month of the goal, and one `custom` entry for the goal. The tool
`active_plan` returns the goal, the dates and the amounts, or "none".

## Decision

"Budget" is the main view of the app. The logo link opens "Budget › Übersicht" (Q1, Q12, Q19).
The two pages are one view in two modes: "Forecast" is the clone of "Übersicht" with a future
part (V10, V11).

### Parts that both pages have

From top to bottom:

1. **Page header.** The title, the sentence "Gebucht bis (date)", and the period control on the
   right side. No primary action: the end user changes a budget in the chat (Q7, ST-2).
2. **Period control.** A button that shows the period as text and opens a popover with ranges and
   the fields "Erster Monat" and "Letzter Monat". Whole months only (Q3, V2).
3. **Search and filters.** The search of spec #81 (`querySyntax.ts`). Below the field, the button
   "Suchsyntax anzeigen" with a documentation icon. Next to the field, one filter group: the
   toggles "Über Budget (5)" and "Ohne Budget" and the menu "Gruppe" with many values. Each filter
   writes one clause into the search text, for example `status:"über budget"` or
   `gruppe:(fixkosten ODER variabel)`. A count shows no "(0)". The toolbar has no button "Filter
   zurücksetzen": the clear button of the search field removes the text and each filter. The
   search is above the chart and the table, because it controls both (V16, V19, V28 to V30).
   The help flyout of the search syntax can be resized and has no footer; its close button is at
   the upper right (V31). This change is in `SyntaxHelp` and `ListTable` of spec #81.
4. **Chart.** A line chart (`TimeChart`, PT-12) of the amounts of each month. Without a search:
   one line for each group ("Einnahmen", "Fixkosten", "Variabel", "Sparen und Kredit"). With a
   search or a filter: one line for each category of the result, 5 at maximum. No budget lines.
   No chart for a period of 1 month (V7 to V9, BU-1).
5. **Table.** A custom `EuiTable` on the model of `MonthGrid` (PT-13): a group row with a button
   that collapses the group, the count and the sums; all rows on one page; a count line "18
   Kategorien in 4 Gruppen"; the link "Begriffe anzeigen". Income and expenses are two tables in
   one panel. The expense table has the footer "Summe Ausgaben" (V1, V3, PG-13, PG-8).
6. **Status.** An expense category over its budget shows a yellow badge with a warning icon, the
   text "Über Budget" and a tooltip that tells the next step. A category without a budget shows
   "Ohne Budget". A group row shows the count of its
   categories over the budget. No warning callout at the top of the page (V15, HS-3, CR-4).

The period, the query and the collapsed groups are in the URL hash:
`#budget/uebersicht?von=2026-01&bis=2026-12&q=…&zu=…` (PG-3).

### Übersicht

- The actual state up to the last booked day (Q1, Q11).
- Ranges: the 5 ranges of FL-8. The period ends in the running month at the latest. The running
  month counts with its full budget (Q11, V4).
- Columns: "Budget", "Ausgegeben", "Übrig", "Status". Income: "Budget", "Eingenommen",
  "Unterschied zum Budget". "Übrig" has no "+" (R9).
- The budget of a month is the budget entries of the book for that month, whichever plan wrote
  them. A period without budget entries shows only the booked amounts. If a plan starts later, a
  callout tells "Dein Plan gilt ab (Monat)". Without a plan, a callout tells "Kein Plan aktiv"
  with the link "Plan erstellen" (V5, V20, V23).

### Forecast

- The name of the page is "Forecast", also in the German UI. The word replaces "Prognose"
  everywhere: glossary, menu, page title, UI text, the tab of the page "Jahresbericht". The
  address is `#budget/forecast` (V25, V27).
- The page needs an active plan. Without it, the page shows only an empty state "Kein Plan aktiv"
  with the action "Plan erstellen" (Q1a, V23).
- Directly below the page header, a block "Grundlage: dein aktiver Plan": the goal, the date of
  the approval, the months of the plan, the start of the forecast, and the link "Aktiven Plan
  ansehen" (V26).
- Ranges: "Bis Jahresende", "Nächste 12 Monate", "Bis Planende (Monat)". The forecast ends at the
  last month of the plan (V21).
- A month before the running month has the booked amount. From the running month on, a month has
  the amount of the plan, and its part of a line is dashed with its own name in the legend
  (D-37). If the running month has no budget entries, the expected part starts at the first plan
  month (V22).
- Columns: "Budget", "Gebucht", "Forecast", "Status" (V32: the developer replaced "Erwartet").
  "Forecast" is the booked amount plus the
  plan for the remaining months. The status compares only the months that have budget entries.
- The page has no accounts. The filter for the kind of account and the forecast of the balances
  go to spec #133 (V17, V18).

### Old data

If the date of today is later than the last booked day, both pages show an information callout:
"Letzte Buchung vor 6 Tagen", "Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell."
No button until spec #71 lets the browser start an action (Q16).

## Alternatives

- **Table B: columns for each month and for the period**, as in the reference of the developer
  (REF-A9). 12 months give 39 columns. The page "Jahresbericht" already has a grid of months.
- **Table C: a `ListTable` with one row for each group.** The search finds only groups.
- **`EuiDatePickerRange`.** EUI 124 has no calendar of months: the end user selects a day. The
  texts of the calendar were English in the prototype.
- **`EuiSuperDatePicker`.** It selects days and times. Its popover has English texts with about 120
  tokens.
- **A range of days with a budget per day** (Fava, REF-V1). The developer selected whole months.
- **`EuiExpression`** in place of the help of the search syntax. It builds one expression from
  clickable parts and is no help reference. As a query builder it would replace the free text of
  spec #81.
- **A forecast of the balances of the accounts** with a filter for the kind of account, a warning
  callout and a list of upcoming payments. The developer removed it from this page.
- **The budget of the book as the baseline without an approval**, and a plan that applies to each
  later year. Spec #134 gives a plan a first and a last month.

## Consequences

- A new pattern goes into `dev/design/patterns.md`: a grouped table for a period with group rows
  that collapse, with its chart and search. It is
  [PT-16](../design/patterns.md#pt-16-grouped-table-for-a-period).
- Glossary: "Forecast" replaces "Prognose"; a new row "Übrig" (budget minus spent, no "+"); a new
  row "Ohne Budget" (V30).
- The IM-1 row "Period (FL-8)" gets the popover control for whole months. FL-8 gets the ranges of
  a forecast against a plan.
- `StatusValue` of `ListTable` gets an optional icon, so that a warning badge has the same look in
  each table.
- `APP_HOME` changes to `#budget/uebersicht`. The two entries of `plannedPages` go. The menu
  label and the hash of the second page change.
- Order of the build: the tickets of "Übersicht" need only `main`. The ticket that reads the
  active plan waits for ticket #186 of spec #134 and reuses `active_plan` (V24).
- Spec #134 repairs two defects of `TimeChart` that this design also has: a contrast of 3:1 for
  each line and the year on a month axis.
- Accepted conflicts with the standards and the first spec text:
  - "Forecast" in the German UI: CR-1, L-1, AP-9 and the glossary (V25, V27).
  - A badge in the row instead of a warning callout: E-20 (V15).
  - A popover with month fields instead of a date picker: D1 of the spec, IM-1 (V2).
  - Two tables instead of one, and a footer for the expenses only: Q5, PG-13 (V3).
  - "Übrig" without "+": F-4 (R9).
  - No button "Filter zurücksetzen" in the toolbar: FL-9 (V28). The action stays in the empty
    state "Keine Kategorie gefunden".
  - No close button in the footer of the help flyout: H-15, H-24 (V31).
  - No filter for the kind of account: D4 and R9 of the spec (V17).
- The build writes the code again with tests. It does not copy the prototype.

## Sources

- Prototype and run folder: branch `proto/2026-12-13-budget`, folder
  `dev/design/runs/2026-12-13-budget/` (`brief.md`, `research.md`, `plan.md`, `review.md`,
  `screenshots/`). `plan.md`, section 9, has each decision with its number.
- Spec #134 and its run folder `dev/design/runs/2026-12-13-plan-with-claude/` on branch
  `proto/2026-12-13-plan-with-claude`.
- References: REF-A2, REF-A9, REF-Y15, REF-F2, REF-V1, REF-E3, REF-E12 of
  `dev/design/references.md`.
