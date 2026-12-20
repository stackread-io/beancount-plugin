# Research: Tabs below the chart of "Übersicht", first the amounts of each month

Branches of `origin` on 2026-12-20: `main`, `spec/48-testbuch-for-each-target-group`,
`spec/425-harden-tools-page-ci`, `screenshots/189-plan-pages`. None changes `plugin/ui/src/budget/`
or `plugin/ui/src/grid/`.

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Which data does the month tab read? | `plugin/ui/src/budget/model.ts`: `PeriodRow.months` has `budget` and `booked` with cents for each month of the period. `periodRows()` fills it. `forecastRows()` in `forecast.ts` uses the same row type. | reuse | No new data source. The page shows only the sums today. |
| Which component shows categories × months? | `plugin/ui/src/grid/MonthGrid.tsx` (PT-13): fixed to the 12 months of one year (`config.year`, `MonthGridRow.months` with 12 cells), year columns, group rows with sums, footer "Summe", sticky first column, its own search toolbar (`TableToolbar`). The group rows do not collapse. | adapt, or build new | The period of "Übersicht" is any range of whole months, also across years. The page has its own toolbar above the chart (V19 of ADR 0014). Decision of the grilling. |
| Which component shows groups that collapse? | `plugin/ui/src/budget/GroupedPeriodTable.tsx` (PT-16): a list of amount columns from the configuration, group rows that collapse, sticky first column with an edge, footer, status column. Width of an amount column: 14em. | adapt | A list of month columns fits its configuration. It needs a narrow width for a month column and an optional sum column. |
| How do other pages show tabs? | `plugin/ui/src/report/ReportPage.tsx`: `EuiTabs size="m" bottomBorder={false}`, `EuiTab` with `href`, the tab is a path segment of the hash (`#bericht/<tab>/<view>?jahr=…&q=…`). `plugin/ui/src/plan/ProposalView.tsx`: 3 tabs below a chart, `EuiTabs size="m"` with `aria-label`, `href` from `hashOf(tab, year)`. | reuse | PG-3, row "Tabs (PG-3)" of `components.md`. |
| Where is the state of the page? | `OverviewPage.tsx`, `useViewState`: `?von=&bis=&q=&zu=` in the hash, `search.ts` (`parseViewState`, `viewQuery`, `periodViewQuery`). | adapt | The tab is one more part of the hash. |
| Did a decision reject this table before? | ADR 0014, section "Alternatives": "Table B: columns for each month and for the period, as in the reference of the developer (REF-A9). 12 months give 39 columns. The page 'Jahresbericht' already has a grid of months." | — | The request of spec #454 changes this decision. The new ADR records it. One value for each month gives 12 columns, not 39. |
| What does "Jahresbericht" show? | `plugin/ui/src/report/YearGridTab.tsx`: tabs "Ausgaben" and "Einnahmen", each a `MonthGrid` of one year with a button group "Werte der Tabelle" (booked, "Budget", difference) and year columns. | — | Overlap of content with the month tab. Decision of the grilling. |
| What do other products do? | REF-A9 (Actual Budget): the budget table has "Budgeted", "Spent", "Balance" for each month; the screen width limits the number of months. REF-Y15 (YNAB): one month in the plan table; no view compares many months. | — | Catalog entries of 2026-12-13. No new external source was needed. |

## EUI pages read (CR-15), 2026-12-20

- `EuiTabs`, `EuiTab` — `components/containers/tabs/`. Props: `size` (default `m`), `bottomBorder`
  (default true), `expand`; `EuiTab`: `href`, `isSelected`, `disabled`, `prepend`, `append`,
  `onClick`. Guidelines: use tabs to organize in-page content; do not use tabs to update global
  navigation; sync the selected tab with the URL; use `href` for primary page content; apply
  `href` to only one set of tabs on a page. "In general you should always use the default (medium)
  size." The large size is for the page header. The example code did not load in the fetch.
- `EuiPageHeader` — `components/layout/page-header/`. The prop `tabs` shows large tabs in the
  page header and forces a bottom border. The page gives no rule when to use them.
- `EuiTable` (custom) — `components/tables/custom/`. `sticky` on a cell only in the first or the
  last column (beta). `scrollableInline` only with `tableLayout="auto"`. With `sticky` and no
  background: set `--euiTableCellStickyBackgroundColor`.
- Table layout guidelines — `components/tables/layout-guidelines/`. `scrollableInline` and
  `tableLayout="auto"` on each table; `responsiveBreakpoint={false}`; right-align numbers; do not
  wrap or cut amounts; column titles short and not cut; test at 400, 600, 1200 and 2000 px.

## New references

None. The EUI pages are in the tables of `dev/design-standard/components.md` already.
