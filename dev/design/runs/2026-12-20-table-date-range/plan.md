# Plan: Select a date range next to the search field of each table

Rough plan of step 4. The grilling of step 5 decides the items marked "open (Qn)".

## 1. Goal

- End user: a person of each target group who reads a list of dated entries of the book.
- Time of the end user: some seconds for each look, many times in a session.
- Primary goal: limit the entries of a table to a range of days without the search syntax.
- Secondary goals: see the active range near the table; remove it with one action; keep it on a
  reload.

## 2. Pattern and base

- Pattern: PT-10 (list page), part "Toolbar". PT-0 for the logic part.
- Base in the code:
  - `plugin/ui/src/list/TableToolbar.tsx` — adapt (a place for the date control).
  - `plugin/ui/src/list/querySyntax.ts` — build new (read and write the range of a date field).
  - `plugin/ui/src/list/types.ts` (`SearchSchema`) — adapt (name the date field of the control).
  - `plugin/ui/src/budget/PeriodControl.tsx`, `budget/period.ts` — reuse the shape and the words
    of the ranges.
  - `plugin/ui/src/format.ts` — build new (a range of days, F-10).
  - `plugin/ui/src/i18n.ts` — adapt (the tokens of each new EUI component).
- Data source: the rows of the table in memory. The range is a condition of the search text.

## 3. Layout

Proposal, open (Q2, Q3):

1. Toolbar row, from left to right: slot `controls`, search field with "Suchsyntax anzeigen",
   **date control**, filter buttons, "Filter zurücksetzen", "Spalten auswählen", slot `extra`.
2. The date control is a filter button with a calendar icon. Its label is "Datum", or the range
   as text when a range is set: "01.07.–31.12.2026".
3. The button opens a popover: title "Datum auswählen", the ranges of FL-8 as a list with a
   check icon at the selected one, then the fields "Erster Tag" and "Letzter Tag"
   (`EuiDatePickerRange`), then the action "Datum zurücksetzen".
4. A table without a date field of days shows no date control.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Button without a range | "Datum" | H-28, L-3 |
| Button with a range | "01.07.–31.12.2026"; one end: "ab 01.07.2026", "bis 31.12.2026" | F-8, F-10 |
| Accessible name of the button | "Datum auswählen, 01.07.–31.12.2026" | A-11, CR-2 |
| Popover title | "Datum auswählen" | H-8, CR-2 |
| Ranges | "Dieser Monat", "Letzter Monat", "Dieses Jahr", "Letztes Jahr", "Letzte 12 Monate" | FL-8, V-11 |
| Fields | "Erster Tag", "Letzter Tag" | V-11 (as "Erster Monat", "Letzter Monat") |
| Reset in the popover | "Datum zurücksetzen" | CR-2, FL-9 |
| Empty state after the filter | the existing empty state "no results" with "Filter zurücksetzen" | ST-2, FL-9 |
| Error of a typed date | the existing text of `querySyntax.ts` | H-32, E-12 to E-14 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| TB-13 | The date control is a filter of the data of the table, in the toolbar of PT-10. |
| H-34, FL-9 | The control changes only the date condition of the search text. A typed date condition marks the control. The clear button of the field removes the range. |
| H-30 | The control writes the dates as the view shows them: "07.12.2026". |
| PG-3 | The range is in the parameter `q` of the hash. No new parameter. |
| FL-8 | The page keeps its one period control in the page header. The date control is a filter of one table, not a period of the page. See section 7. |
| F-8, F-10 | Dates as "07.12.2026", a range with an en dash without spaces. |
| F-13 | One shared format function for a range of days in `format.ts`. |
| CR-1, L-1, F-9 | Each text of the calendar is German (Austria): "Jänner". |
| CR-4, A-10 | An active range shows as text on the button, not only as color. The selected range has a check icon. |
| CR-15, IM-1 | Section 10 names the EUI pages. The first ticket adds a row "Range of days" to section 21 of `components.md`. |
| CR-16, IM-2 | EUI components and props only. A width needs the marker of kind c. |
| PG-12, PG-14 | The keyboard reaches each part of the popover. Check in the four display modes. |
| PG-25 | Check the toolbar at 400, 600, 1200 and 2000 px. |
| ST-2 | "No results" keeps the action "Filter zurücksetzen". |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-11 (paragraphs in a popover) | 0 | 3 |
| BU-4 (primary buttons in a group) | 0 | 1 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| FL-8 "one control for the period of a page, in the page header" | "Konten › Kontenplan" has the period control in the header and an entry table with a date. A date control in its toolbar is a second control for time on one page. | open (Q5) |
| FL-8 "Do not use a date picker that selects a day" | The rule is for a page with amounts of a month. A list of entries has days. | open (Q3) |
| ADR 0014, REF-E12 | The ADR rejected `EuiDatePickerRange` and `EuiSuperDatePicker` for a period of months: the calendar selects days, and some texts are English. A range of days needs a calendar of days. The English texts stay a risk. | open (Q2), prototype |
| gap: `components.md` has no row for a range of days | The row "Period (FL-8)" says: read the pages of the date pickers and add a row. | none: the first ticket adds the row |
| gap: no helper owns a `>=` or `<=` clause | H-34 needs it for the control. | none: build new |
| gap: the glossary has no term for the range | The words come from FL-8 and `PeriodControl.tsx`. | none: reuse the words |
| Spec issue: "The EUI page of the super date picker shows it beside a search bar" | This run did not find such a page. | none: fact for the developer |

## 8. Prototype

- Needed: yes, UI. The question is the component and its place in the toolbar.
- Branch: `proto/2026-12-20-table-date-range`
- Variants, open (Q2):
  - A: a filter button with a popover: ranges and `EuiDatePickerRange`.
  - B: `EuiDatePickerRange` inline in the toolbar, without ranges.
  - C: `EuiSuperDatePicker` with German tokens and the ranges of FL-8.
- Page of the prototype: "Konten › Journal" with the demo data. The control shows in each table
  with a column "Datum" of days: also the entry table of "Kontenplan" and "Kommende Zahlungen".
- Files: `plugin/ui/src/list/dateRange.ts` (logic), `plugin/ui/src/list/DateRangeProto.tsx`
  (variants and switch bar), `plugin/ui/src/list/TableToolbar.tsx` (the place in the toolbar).
- URLs: `http://localhost:5173/?variant=A#konten/journal`, `?variant=B`, `?variant=C`.

Results of the check on 2026-12-20 (Chromium, 1440 px, 600 px, 400 px):

- Each variant writes `datum>=01.11.2026 datum<=30.11.2026` into the search text. The hash keeps
  it in `q`. A typed condition marks the control in each variant.
- The calendar is German with the import `moment/dist/locale/de-at`: "März", "Mo" to "So", the
  week starts on Monday. The import `moment/locale/de-at` does not work with Vite: the calendar
  stays English. This removes the reason "English texts" of ADR 0014 for `EuiDatePicker`.
- No variant gives a horizontal overflow of the page at 400 px and 600 px.
- A: the button shows "Datum" or the range "01.03.–15.03.2026". Defect: the calendar opens as a
  second layer over the popover and is wider than it. Defect: the ranges use the last day of the
  rows as the running day; the build takes `today` of the book.
- B: the two fields use about 400 px of the toolbar at 1440 px. "Spalten auswählen" wraps to a
  second row when a range is set. No ranges.
- B, detailed check on 2026-12-21:
  - The control is 400 px wide at each width from 600 px. At 1440 px the search field shrinks
    to 320 px, and to 338 px with a range. At 400 px the control has its own row of 352 px.
  - With a range, "Spalten auswählen" wraps to a second row at 1440 px and at 1200 px. On
    "Kontenplan" the filter buttons wrap too.
  - One end alone works: `datum>=05.12.2026`, `datum<=30.11.2026`. A typed `datum:03.2026` shows
    "01.03.2026" and "31.03.2026" in the fields. Other text of the search stays.
  - The clear button of the search field empties the two fields.
  - Defect: the placeholders "01.01.2026" and "31.12.2026" look like a set range (H-19). On
    "Kontenplan" they do not agree with the period of the page.
  - Defect: a wrong text in a field ("abc") stays in the field without a message (E-17).
  - Defect: the fields have no visible label.
- Each variant (the calendar of `EuiDatePicker`): these accessible names are English and have no
  i18n token in EUI 124: "Press the down key to open a popover containing a calendar." (it
  replaces the `aria-label` of the field), "Previous Month", "Button. Open the month selector.
  Dezember is currently selected.". This is a conflict with CR-1 and PG-12.
- C: the fields cut the dates at 1440 px ("01.01.20…"). The popover keeps the tabs "Relativ" and
  "Jetzt", a list of times of day ("00:00", "00:30") and the quick select "Letzte 15 Minutes".
  Without a range it shows the first and the last day of the rows as if a range was set. The
  ranges use the day of the browser, not the last day of the book.
- Open: one request of variant A gives HTTP 404 in the dev server. The cause is not found. An
  icon request is probable (see finding #444).

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | open | | |

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`. Read on 2026-12-20.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiDatePickerRange` | `components/forms/date-and-time/date-picker-range/` | `startDateControl`, `endDateControl`, `compressed`, `isInvalid` | Set `minDate` and `maxDate` from the two dates. For suggested ranges the page names `EuiSuperDatePicker`: variant A puts the ranges into its own list, record as a difference. |
| `EuiDatePicker` | `components/forms/date-and-time/date-picker/` | `selected`, `onChange`, `dateFormat="DD.MM.YYYY"`, `locale`, `minDate`, `maxDate`, `startDate`, `endDate` | Do: a short label. Don't: a placeholder as the label. |
| `EuiSuperDatePicker` (variant C) | `components/forms/date-and-time/super-date-picker/` | `start`, `end`, `onTimeChange`, `showUpdateButton={false}`, `commonlyUsedRanges`, `dateFormat`, `locale`, `width`, `compressed` | With `isQuickSelectOnly`, show the period in another place. Parse `end` with `roundUp: true`. |
| `EuiFilterGroup`, `EuiFilterButton` | `components/forms/search-and-filter/filter-group/` | `hasActiveFilters`, `isSelected`, `iconType`, `iconSide` | A filter button with `EuiPopover` is the base of a custom filter. |
| `EuiPopover`, `EuiPopoverTitle` | `components/containers/popover/` | as `PeriodControl.tsx` | — |
| `EuiListGroup`, `EuiListGroupItem` | `components/display/list-group/` | as `PeriodControl.tsx` | — |
| `EuiFormRow` | `components/forms/layouts/row/` | `display="center"`, `label` | Each element beside the search field sits in a row with `display="center"`. |
| `EuiContext` (i18n) | `utilities/i18n/` | `i18n={{ mapping }}` | The app gives each German text. |
