# Plan: Tabs below the chart of "Übersicht", first the amounts of each month

State: rough plan (step 4 of `feature-design`). The grilling (step 5) is open. Each line with
"proposal" is a recommendation, not a decision.

## 1. Goal

- End user: a person of the target group "Private" who keeps the book of a household.
- Time of the end user: some minutes, some times in a month, after an import.
- Primary goal: see the amount of each category in each month of the period, and compare the
  months.
- Secondary goals: see the sum of each group and of the expenses in each month; keep the table of
  today with budget, booked amount, remaining amount and status of the period.

## 2. Pattern and base

- Pattern: PT-16 (grouped table for a period), with a grid of categories × months after PG-13
  and PT-13 in a tab.
- Base in the code:
  - `plugin/ui/src/budget/OverviewPage.tsx` (`BudgetLayout`) — adapt: tabs below the chart.
  - `plugin/ui/src/budget/GroupedPeriodTable.tsx` — adapt (proposal): month columns and a sum
    column. Alternative: `plugin/ui/src/grid/MonthGrid.tsx` — adapt to a list of months.
  - `plugin/ui/src/budget/overview.ts`, `search.ts` — adapt: the configuration of the month
    table, the tab in the hash.
  - `plugin/ui/src/budget/model.ts` — reuse: `PeriodRow.months`.
- Data source: the data layer of the page (`REPORT_KEY`, `loadReportData`), as today. No new MCP
  tool.

## 3. Layout

From top to bottom (proposal):

1. Page header with the period control (unchanged).
2. Callouts (unchanged).
3. Search and filter group (unchanged, V19 of ADR 0014: it controls the chart and each tab).
4. Chart panel `TimeChart` (unchanged).
5. Tabs: `EuiTabs size="m"`, 2 tabs. First tab: the amounts of each month. Second tab: the table
   of today.
6. Content of the tab in one panel:
   - Count line on the left, "Begriffe anzeigen" on the right (unchanged).
   - Month tab: a button group that selects the values; then one table with a sticky first
     column "Kategorie", one column for each month of the period, and a last column with the sum
     of the period. Group rows that collapse, with the sums of each month. Footer "Summe
     Ausgaben".
   - Second tab: the two tables of today.

## 4. UI text

Proposals. The grilling decides the labels.

| Element | Text (German) | Rule |
| --- | --- | --- |
| Tab 1 | "Monate" | L-3, L-12, PG-20 |
| Tab 2 | "Zeitraum" | L-3, L-12, PG-20 |
| Accessible name of the tabs | "Tabellen der Übersicht" | A-2 |
| Legend of the button group | "Werte der Tabelle" | V-11 (as "Jahresbericht") |
| Views of the button group | "Gebucht", "Budget", "Unterschied zum Budget" | glossary, V-11 |
| Column title of a month | "Jän." in one year; "Jän. 26" across years | F-9, PG-5 |
| Last column | "Summe" | PG-8 |
| Caption of the table | "Gebuchte Beträge nach Kategorie und Monat, Jänner–Dezember 2026" | D-7, F-10 |
| Empty state | unchanged: "Keine Buchungen in diesem Zeitraum", "Keine Kategorie gefunden" | ST-1, ST-2 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| PG-3, BU-6 | Tabs divide the content of one page. Medium size. The tab is in the hash. 2 tabs (maximum 6). |
| PG-20 | A tab is a label, not a heading. |
| PG-13, CR-9 | The grid shows all rows on one page, group rows with sums, a footer row, a sticky first column. |
| PG-4 to PG-7 | Amounts right, not cut, tabular numerals, widths in em, horizontal scroll. |
| PG-8 | Footer "Summe Ausgaben" (V3 of ADR 0014: no sum of income and expenses). |
| PG-23 | A month without a value has an empty cell. No dot and no dash. |
| PG-24, PG-25 | `responsiveBreakpoint={false}`. Check at 400, 600, 1200 and 2000 px. |
| TB-2 | The count line above the table on the left. |
| TB-13 | The search toolbar of the page applies to each tab. |
| FL-8 | One period control in the page header. The month columns are the months of that period. |
| F-3, F-5, F-9, F-13 | Positive amounts in an income or expense section, whole euros as the chart, short month names, `format.ts`. |
| A-11, A-12 | The button of a group row keeps its tooltip and `aria-expanded`. |
| CR-4 | A month over the budget has an icon with a text, if the table marks it. |
| CR-15, CR-16, IM-1, IM-2 | The EUI pages of section 10. Custom CSS only with a marker. |
| AP-1 | No metric row. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-6 | 2 tabs | 6 |
| BU-1 | unchanged chart: 5 series | 5 |
| BU-4 | 0 primary actions | 1 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| ADR 0014, alternative "Table B" | ADR 0014 rejected a table with columns for each month on this page. Spec #454 asks for it. | open: the new ADR replaces this part |
| PG-23 | The reference picture shows a dot in an empty cell. PG-23 forbids a dash; the cell is empty. | rule applies; open only if the developer wants the dot |
| PG-3 | PG-3 removes the search text on a change of the tab. Here both tabs have the same toolbar and the same fields: the text stays. | open |
| EUI tabs guideline | "Sync the selected tab with the URL" and `href` on one set of tabs for each page. The page has one set. | no conflict |
| gap | No rule gives a maximum number of month columns. | open |
| gap | The standards have no rule for a table whose columns are the months of a free period across years (PT-13 has one year). | open: PT-13 or PT-16 gets the rule |

## 8. Prototype

- Needed: yes, UI (class K2), unless the developer decides against it.
- Branch: `proto/2026-12-20-overview-month-tabs`
- Built on 2026-12-20 on the request of the developer, before the answers to round 1 of the
  grilling. The prototype uses the recommendations of round 1 as working assumptions. They are
  not decisions.
- Variants:
  - A (`/?variant=A#budget/uebersicht`): one table with month columns and group rows that
    collapse. A button group selects the value: "Gebucht", "Budget", "Unterschied zum Budget".
  - B (`/?variant=B#budget/uebersicht`): the same table without the button group. Each cell has
    the booked amount and, under it, the budget.
  - C (`MonthGrid` as on "Jahresbericht") is not built: `MonthGrid` shows only one year.
- Code: `plugin/ui/src/budget/MonthTablePrototype.tsx` and the marked parts of
  `OverviewPage.tsx`. The tab is in the hash as `?tab=zeitraum`. "Forecast" has no tabs in the
  prototype.
- Round 2 of the prototype (2026-12-21), feedback of the developer: "search field above table.
  filters beside etc", with a reference to spec #451. The toolbar (search field, "Suchsyntax
  anzeigen", filter group) moved from above the chart into the panel of the tabs, below the tabs
  and above the table. The search still controls the chart. This is a conflict with V19 of
  ADR 0014 (the search is above the chart, because it controls the chart and the tables). The
  date picker of spec #451 is not in the prototype.
- Pictures with the demo data: `screenshots/variante-a-monate.png`,
  `screenshots/variante-b-monate.png`, `screenshots/tab-zeitraum.png`.
- Check: the dev server showed both variants without a console error. The UI checker reports 0
  findings. Look at 1440 px and 600 px: the table scrolls in its panel, the page does not. The
  screenshot tool `tools/ui_look.mjs` did not start in the cloud session (the Chromium of its
  Playwright version is not installed); a script with the installed Chromium made the pictures.
- Defects that the look found:
  - Variant B: a cell with a budget and no booked amount showed the budget alone, in the middle
    of the cell. Repaired: the first line stays empty.
  - The column "Summe" of a row is the rounded sum of the period (the value of the tab
    "Zeitraum"). The rounded months of a row can add to 1 € more or less. Open for the grilling.
  - The view "Gebucht" is not a term of income and expenses in the glossary of "Übersicht"
    ("Ausgegeben", "Eingenommen"). Open for the grilling.
  - The text line "Budget und Status zählen nur die Monate mit Budget" shows on both tabs. The
    month tab has no status. Open for the grilling.

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| — | UI class | K2 (`classify.md`, question 2) | — |

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`. Read on 2026-12-20.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiTabs`, `EuiTab` | `components/containers/tabs/` | `size="m"`, `aria-label`; `href`, `isSelected` | Use tabs for in-page content. Do not change the global navigation. Sync the selected tab with the URL. Use `href` for primary page content. `href` on one set of tabs for each page. |
| `EuiTable` (custom) | `components/tables/custom/` | `tableLayout="auto"`, `scrollableInline`, `responsiveBreakpoint={false}`; `sticky={{ side: 'start' }}` on the first column; `mobileOptions.header`; `setScopeRow` | `sticky` only on the first or the last column. `scrollableInline` only with `tableLayout="auto"`. |
| Table layout | `components/tables/layout-guidelines/` | `align="right"`, `width`, `minWidth`, `maxWidth`, `eui-textNoWrap`, `eui-textNumber` | Do: size columns to fit their content; right-align numbers. Don't: leave too little space; left-align numbers. Do not wrap or cut amounts. Column titles are short and not cut. |
| `EuiButtonGroup` | `components/navigation/buttons/group/` | children API: `variant="selection"`, `type="single"`, `legend`, `idSelected`, `onChange` (as `YearGridTab.tsx`; read the page again before the prototype) | — |
| `EuiPanel`, `EuiFlexGroup`, `EuiText` | as `OverviewPage.tsx` names them | unchanged | — |
