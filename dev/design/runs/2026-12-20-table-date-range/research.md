# Research: Select a date range next to the search field of each table

Read on 2026-12-20. Code facts are from `origin/main` at `a04a6a2`.

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Where does the control go? | `plugin/ui/src/list/TableToolbar.tsx`: one `EuiFlexGroup` with `wrap`. Order: slot `controls` (left of the search), search field, `EuiFilterGroup`, "Filter zurücksetzen", "Spalten auswählen", slot `extra` (right end). No slot between the search field and the filters. Renderers: `list/ListTable.tsx:372`, `grid/MonthGrid.tsx:435`, `event/EventDetailPage.tsx:296`. | adapt | The toolbar is the shared part of each table (TB-13, ADR 0247). It needs one new place for the date control. |
| Which tables have a date? | Day (ISO day, column type `date`): "Konten › Journal" (`datum`), the entry table of "Konten › Kontenplan" (`datum`), "Einstellungen › Daueraufträge" (`nächstertermin`), "Jahresbericht › Forecast › Kommende Zahlungen" (`datum`). Month (column type `month`): "Jahresbericht › Unterschiede" (`monat`), the history of an event page. No date: "Regeln", "Variable Ausgaben laut Budget", the year grids "Ausgaben" and "Einnahmen", the tables of "Budget". | reuse | The column type of the `SearchSchema` tells which table has a date. "Each table" of the request is 4 tables with a day and 2 with a month. |
| Can the search text hold a range? | `plugin/ui/src/list/querySyntax.ts`: operators `>`, `>=`, `<`, `<=` on a field of kind `date`. Clauses at depth 0 combine with "and". `datum>=01.07.2026 datum<=31.12.2026` is valid today (test `querySyntax.test.ts:390`). | reuse | The range needs no new syntax (H-30, ADR 0009). |
| Can a control change the date condition? | `fieldMatches`, `selectedOptions`, `setFieldValues` (`querySyntax.ts:536–611`) own only the clauses `feld:wert` and `feld=wert`. No helper finds or replaces a `>=` or `<=` clause. `scanQuery` (l.254) gives each token with field, operator and position. | build new | A helper pair "read the range of a date field" and "write the range of a date field" on top of `scanQuery`, with the behaviour of H-34. |
| Where is the state? | `plugin/ui/src/list/hashQuery.ts`: the search text is the parameter `q` of the hash (PG-3). `ListPage`, `KontenplanPage`, `ReportView` and the budget pages keep it. | reuse | A range that is a clause of the search text needs no new hash parameter. |
| What is the period control? | `plugin/ui/src/budget/PeriodControl.tsx` and `budget/period.ts`: a button with the period as text, a popover with ranges (`actualRanges`: "Dieser Monat", "Letzter Monat", "Dieses Jahr", "Letztes Jahr", "Letzte 12 Monate") and the fields "Erster Monat" and "Letzter Monat". Whole months, hash `von` and `bis`. Pages: "Budget › Übersicht", "Budget › Forecast", "Konten › Kontenplan", "Berichte › Kennzahlen". On "Kontenplan" the period filters the tree, the chart and the rows of the entry table before the search (`KontenplanPage.tsx:256`). | adapt | The shape (button, popover, ranges, two fields) is the known shape of a period in this app. The date control can use the same shape with days. The page period stays (FL-8). |
| Which EUI date components exist? | `EuiDatePicker`, `EuiDatePickerRange`, `EuiSuperDatePicker` (EUI 124.0.0). None is used in `plugin/ui/src`. `moment` 2.31.0 and `@elastic/datemath` 5.0.3 are dependencies, with no import and no German locale. `plugin/ui/src/i18n.ts` has no token of a date component. | adapt | See "EUI pages". ADR 0014 rejected both components for a period of months (REF-E12). A range of days is a new case: row "Period (FL-8)" of `components.md` asks to read the pages and to add a row. |
| How do other products do it? | Fava: a text field "Time" of its own beside the filter field, typed (`2026`, `2026-07`, `2015-06-12`, ranges). Actual Budget: a button "Filter" with a date condition ("is between"); reports with live ranges ("This month", "Year to date") or two fixed dates. Kibana Discover: a time picker of its own at the query bar, with "Commonly used" ranges. | adapt | All three keep the date range in a control of its own, apart from the free text. Two of them offer fixed ranges. |
| Does a branch hold earlier work? | Remote branches: `main`, `screenshots/189-plan-pages`, `spec/425-harden-tools-page-ci`, `spec/48-testbuch-for-each-target-group`. | build new | No branch has a date control. |
| Does the UI checker have a rule? | `tools/check_ui_standard.py` has no check for a date component and no check for FL-8. | — | The review of step 7 checks FL-8 by hand. |

## EUI pages (CR-15)

Paths under `https://eui.elastic.co/docs/`.

| Component | Path | Facts for the design |
| --- | --- | --- |
| `EuiDatePickerRange` | `components/forms/date-and-time/date-picker-range/` | Two `EuiDatePicker` as `startDateControl` and `endDateControl`. Props: `fullWidth`, `compressed`, `isInvalid`, `readOnly`, `disabled`, `inline`, `shadow`, `iconType`, `append`, `prepend`. Guideline: set `minDate` and `maxDate` from the two dates. Rule of the page: for relative time, suggested ranges or refresh, use `EuiSuperDatePicker`. No ranges of its own. |
| `EuiDatePicker` | `components/forms/date-and-time/date-picker/` | `selected` and `onChange` use moment objects. Date only is the default. Props: `dateFormat`, `locale`, `minDate`, `maxDate`, `inline`, `shadow`, `popoverPlacement`, `showMonthDropdown`, `showYearDropdown`. No month-only prop. A fork of react-datepicker 2.0.0. Do: a short label, help text outside the field. Don't: a placeholder as the label. |
| `EuiSuperDatePicker` | `components/forms/date-and-time/super-date-picker/` | `start` and `end` are datemath strings. Props: `onTimeChange`, `showUpdateButton`, `isQuickSelectOnly`, `commonlyUsedRanges`, `customQuickSelectPanels`, `dateFormat`, `timeFormat`, `locale`, `width`, `compressed`. No refresh UI without `onRefreshChange`. No prop turns off the tabs "Relative" and "Now" or the time of day (source `date_popover_content.tsx`). With `isQuickSelectOnly`: show the period in another place. |
| `EuiFilterGroup`, `EuiFilterButton` | `components/forms/search-and-filter/filter-group/` | A filter button with `EuiPopover` is the documented base of a custom filter. `isSelected` with a down icon sets `aria-expanded`. `hasActiveFilters` marks an active filter. |
| `EuiSearchBar` | `components/forms/search-and-filter/search-bar/` | Dates are typed conditions with `>`, `>=`, `<`, `<=`. No date filter type. `toolsLeft` and `toolsRight` put tools beside the bar. The page shows no date picker. |
| i18n | `utilities/i18n/` | EUI ships no translation. The app gives the German texts with `EuiContext`. Tokens: `euiTimeOptions.*`, `euiDatePopoverContent.*`. A moment locale needs an import, for example `moment/locale/de`. |

Not found: an EUI pattern page that shows a super date picker beside a search bar. The spec issue
names such a page. The search of this run did not find it.

## New references

The first ticket adds these entries to `dev/design/references.md`.

- `https://eui.elastic.co/docs/components/forms/date-and-time/super-date-picker/` and the source
  `packages/eui/src/components/date_picker/super_date_picker/date_popover/date_popover_content.tsx`,
  read 2026-12-20: no prop turns off the tabs "Relative" and "Now" or the time of day. The values
  are datemath strings.
- `https://eui.elastic.co/docs/components/forms/date-and-time/date-picker-range/`, read
  2026-12-20: date only by default, no ranges of its own. The page sends a design with suggested
  ranges to the super date picker.
- `https://raw.githubusercontent.com/beancount/fava/main/src/fava/help/filters.md`, read
  2026-12-20: Fava has a typed field "Time" of its own, apart from the filter field.
- `https://actualbudget.org/docs/transactions/filters/` and
  `https://actualbudget.org/docs/reports/custom-reports`, read 2026-12-20: a date condition in a
  filter button; reports with live ranges or two fixed dates.
- `https://www.elastic.co/docs/explore-analyze/query-filter/filtering`, read 2026-12-20: Kibana
  has a time picker of its own with "Commonly used" ranges.
- Blocked host: `docs.firefly-iii.org` (HTTP 403).
