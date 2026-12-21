# Plan: Split "Kontenplan" into the plan of the accounts and the page "IST"

Rough plan of step 4. The grilling of step 5 settles the rows with "open". The name "IST" is a
working name (Q2, round 2).

## 1. Goal

- End user: a person of the target group "Private" who keeps the book of a household.
- Time of the end user: a few minutes, some times each month, after an import or for a question
  about one account or one category.
- Primary goal of "IST": see how the money of one account or one category moved in a period,
  and find the entries behind it.
- Primary goal of "Kontenplan": see which accounts and categories the book has, with the state of
  each one.
- Secondary goals: open the entries of one account from "Kontenplan"; find one entry by a text.
- Confirmation: open (Q1).

## 2. Pattern and base

- Patterns: PT-12 (chart of "IST"), PT-10 (entries of "IST"), PT-17 or PT-10 ("Kontenplan",
  Q6), PT-8 (flyout of an account, details of an entry), PT-11 (menu).
- Base in the code:
  - `plugin/ui/src/konten/KontenplanPage.tsx` — adapt: its chart, its period control and its
    entries move to the page "IST".
  - `plugin/ui/src/konten/kontenplanChart.ts`, `entryList.ts`, `EntryDetails.tsx`,
    `plugin/ui/src/chart/TimeChart.tsx`, `plugin/ui/src/list/ListTable.tsx`,
    `plugin/ui/src/budget/PeriodControl.tsx` — reuse.
  - `plugin/ui/src/list/TableToolbar.tsx` — reuse the slot `controls`, or adapt for the account
    filter (Q3).
  - `plugin/ui/src/tree/TreeTable.tsx` — adapt: more number columns, the toolbar of TB-13, a row
    that opens a flyout (Q6).
  - `plugin/ui/src/detail/DetailFlyout.tsx` — adapt: a sub-table of bookings (Q7).
  - `plugin/ui/src/konten/JournalPage.tsx` — remove or keep (Q2).
  - `plugin/ui/src/app/menu.ts`, `plugin/ui/src/app/App.tsx` — adapt.
- Data source: `report_book` through `useBookData(REPORT_KEY, loadReportData)`. `book.accounts`
  and `book.entries` have each value. No change of the export.
- Logic part (PT-0): none in the MCP server. New pure functions in `plugin/ui/src/konten/`: the
  number of bookings and the date of the last booking of each account.

## 3. Layout

"IST" (working name), `#konten/<name>`, the first page of "Konten". Layout of B-1a: one wide
panel in each row.

1. Page header: the title, a description of one sentence, the period control at the right side
   (FL-8, PG-1).
2. The chart: `TimeChart`, full width (D-27). It follows the account filter and the period.
3. The entries: `ListTable` with the toolbar of TB-13. The toolbar has the search field, the
   account filter, the filters "Art" and "Status", "Spalten auswählen", then the count line.
   The account filter is one of the variants of section 8.
4. A row opens the details of its entry in `DetailFlyout` (PT-8), as today.

"Kontenplan", `#konten/kontenplan`.

1. Page header: the title and a description of one sentence. A period control: open (Q6).
2. The toolbar of TB-13 with the switch or filter for closed accounts, then the count line.
3. The table of the accounts and categories: a tree (PT-17) or a flat list (Q6). Columns: open
   (Q6). Candidates: "Konto", "Saldo", "Buchungen", "Letzte Buchung", "Eröffnet", the badge
   "Geschlossen".
4. A row opens the flyout of the account: the facts of the account, the last bookings as a
   sub-table, and a link to "IST" with the account as the filter (Q7).

## 4. UI text

Open until round 2 of the grilling: each text depends on the name of the page and on Q2, Q3 and
Q6. Texts that stay: "Kontenplan", "Alle Konten", "Geschlossene Konten anzeigen", "Geschlossen",
the texts of `entryListConfig`.

| Element | Text (German) | Rule |
| --- | --- | --- |
| Page title of the new page | open | L-3, V-11, glossary |
| Filter button of the accounts | "Konto" | H-28, T-1 |
| Link in the flyout of an account | open: verb and noun, for example "Alle Buchungen anzeigen" | CR-2, A-4 |
| Empty state of a filter without entries | "Keine Einträge gefunden" with "Filter zurücksetzen" | ST-2, FL-9 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| B-1, AP-1 | Each page answers its primary goal first: "IST" starts with the chart, not with metric tiles. |
| B-3, D-27 | The chart is at the top with the full width. |
| CR-7, D-7, BU-1 | The chart title tells the measure, the period and the split. 5 lines at maximum. |
| FL-8 | One period control in the page header of "IST". |
| TB-13, CR-9, PT-10 | The entries of "IST" and the table of "Kontenplan" have the search toolbar and the count line. |
| FL-9, H-34 | The active account filter shows near the content. The clear button of the search or "Filter zurücksetzen" removes it. |
| H-6, CR-12 | The account filter is not a tooltip: a tooltip has no control. |
| S-3 | A filter in a popover that needs a confirmation uses "Anwenden". A filter that applies at once has no button. |
| N-5, PT-17 | A tree of rows with amounts is a tree grid with one tab stop. |
| PG-3 | The hash keeps the period, the search text, the account filter and the open row. |
| PG-15 | An address without a page shows "Seite nicht gefunden". No silent change to a different page. |
| PG-4 to PG-7, PG-24, PG-25 | Amounts and counts right-aligned with tabular numerals; no mobile card view; check at 400, 600, 1200 and 2000 px. |
| PG-11, HS-7 | "Geschlossen" is a badge with a text. The token colors keep the exception of ADR 0019. |
| F-1 to F-3, F-8, F-12 | Amounts, dates and short account names through `format.ts`. |
| H-11, PT-8 | The flyout of an account is a push flyout. The list stays visible. |
| CR-10, ST-1, ST-2, ST-4 | Empty states and skeletons as on the page of today. |
| HS-10 | The pages keep the search, the filter and the open row when the book loads again. |
| V-11, L-1, L-3 | One term for one thing; German (Austria); sentence case. |
| CR-15, CR-16, IM-1, IM-2 | The EUI pages of section 10; props, not custom CSS. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-1 | 5 lines in the chart | 5 |
| BU-4 | 0 primary actions in each page header | 1 |
| BU-5 | 0 metrics | 4 |
| BU-6 | 0 tabs on the pages; the flyout of an account: open | 6 |
| BU-7 | 0 row actions | 2 |
| BU-11 | The popover of the account filter has no paragraphs | 3 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| H-6, CR-12, EUI tooltip page | The request names "a large tooltip". A tooltip holds only plain text. | open (Q3): a popover or a push flyout |
| L-3, L-4, glossary | "IST" in capital letters is not sentence case. The glossary of "Private" has no term "Ist". | open (round 2) |
| V-11 | "IST" and "Journal" show the same list of entries. | open (Q2) |
| ADR 0019 | ADR 0019 did not select a flyout for the details of an account: "a list of transactions does not fit into the flyout of PT-8". The request asks for this flyout. | open (Q7): a short sub-table and a link to the full list |
| TB-13 | A table in a flyout has no toolbar. | Allowed: the exception "sub-table" of TB-13. |
| gap | No rule for a filter that selects rows of a tree. PT-10 knows only filters with a flat list of values. | open (Q3, Q4) |
| gap | No rule for a flyout that opens from a flyout. EUI: beta. | open (Q7) |
| H-28, H-34 | The search field `konto` matches the text of the column "Konto", not the tree. | open (round 2) |
| EUI popover page | "keep tasks simple": a tree with balances in a popover is more than a simple task. | open (Q3) |

## 8. Prototype

- Needed: yes, UI (class K3).
- Branch: `proto/2026-12-20-split-kontenplan-ist`
- Variants of the account filter on "IST" (proposal, Q3):
  - A: a filter button "Konto" with a popover and a searchable `EuiSelectable`; the accounts as a
    list with the groups "Konten" and "Kategorien".
  - B: a filter button "Konto" with a popover that holds the tree of today with the balances.
  - C: a button "Konten auswählen" that opens the tree in a push flyout next to the entries.
- "Kontenplan" has one form in each variant, after Q6.

State of 2026-12-21: the developer asked for the prototype before the answers to round 1. The
prototype uses the recommendations of round 1 as assumptions. They are not decisions.

- Code: `plugin/ui/src/proto/` (`IstProtoPage.tsx`, `AccountFilter.tsx`,
  `KontenplanProtoPage.tsx`). Small prototype props in `TableToolbar.tsx` and `ListTable.tsx`
  (`filterControls`) and in `TreeTable.tsx` (`extraColumns`, `cells`). Two links in
  `app/menu.ts`.
- URLs: `http://localhost:5173/?variant=A#konten/ist-prototyp`, `?variant=B`, `?variant=C`, and
  `http://localhost:5173/#konten/kontenplan-prototyp`.
- Assumptions: the end user can select many rows, and a parent row selects the rows below it
  (Q4). The hash keeps the accounts in the parameter `konto`. "Kontenplan" is a tree with the
  columns "Saldo", "Buchungen", "Letzte Buchung" and "Eröffnet", without a period control (Q5).
  The flyout of an account shows the last 10 bookings and the link "Alle Buchungen anzeigen"
  (Q6). "Journal" and the page "Kontenplan" of today stay in the menu of the prototype.
- Check: `tsc --noEmit` passes. `python3 tools/check_ui_standard.py` on the 8 changed files: 0
  findings. Each variant renders without a console error at 1440 px. Screenshots:
  `screenshots/`. `tools/ui_look.mjs` did not start in the cloud session (the Chromium of the
  pinned Playwright is not installed): a script with the Playwright of the session took the
  screenshots.
- Defects that the look found:
  - A: the first render of the list was higher than the window. Repaired: the list has a fixed
    height.
  - B and C: the check icon stood above the token. Repaired.
  - A: a closed account shows in the list with a gray token and no badge. Open.
  - B: the popover opens up and covers the chart and the period control. Open.
  - B and C: the check icon is the only signal of a selected row for a screen reader user only
    through its title; the row has no `aria-selected`. Open.
  - Accounts and categories together give no chart: the page shows a text. Open.
  - C: with the flyout open, the page header wraps at 1440 px. Open.
  - "Kontenplan": a plain search field, not the toolbar of TB-13. Open.
- Not checked: the 4 display modes (PG-14), the widths 400, 600 and 2000 px (PG-25), the
  keyboard.

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | Primary goals of the two pages | open | B-1 |
| Q2 | Does "IST" replace "Journal"? | open | V-11 |
| Q3 | Variants of the account filter for the prototype | open | H-6, FL-9, REF-E18 |
| Q4 | One account or many; does a parent select the rows below it? | open | gap, REF-B4, REF-B6 |
| Q5 | Form and columns of "Kontenplan"; period | open | PT-17, N-5, TB-13, FL-8 |
| Q6 | Content of the flyout of an account; no flyout from a flyout | open | PT-8, ADR 0019, REF-E18 |
| Q7 | The address `#konten/kontenplan/<account>` | open | PG-3, PG-15 |
| Q8 | Overlaps with #450, #451, #452, #456, #458 | open | `spec.md` of `develop` |

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`. Read 2026-12-20; details in `research.md`.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiFilterGroup`, `EuiFilterButton` | `components/navigation/buttons/filter-group/` | `numFilters`, `hasActiveFilters`, `numActiveFilters`, `isSelected`, `iconType="chevronSingleDown"` | Many values: a popover with a searchable `EuiSelectable`. |
| `EuiSelectable` | `components/forms/selection/selectable/` | `searchable`, `searchProps`, `options` with `isGroupLabel`, `prepend`, `checked`; `height` | In a popover, set a width on the element around the list. |
| `EuiPopover` | `components/containers/popover/` | `button`, `isOpen`, `closePopover`, `panelPaddingSize="none"`, `anchorPosition` | A simple task. No popover in a popover. A click controls it. |
| `EuiFlyout` | `components/containers/flyout/` | `type="push"`, `size`, `ownFocus={false}`, `aria-labelledby`, `resizable` | A push flyout has no focus trap. Sessions are beta: not used. |
| `EuiToolTip` | `components/display/tooltip/` | not used for the filter | Plain text only. |
| Custom `EuiTable` of `TreeTable` | `components/tables/custom/`, `components/tables/layout-guidelines/` | as `TreeTable.tsx` | Read again before the prototype. |
| `EuiBasicTable` of `ListTable` | `components/tables/basic/` | as `ListTable.tsx` | Read again before the prototype. |
| Elastic Charts of `TimeChart` | `dataviz/` pages in the header of `TimeChart.tsx` | as `TimeChart.tsx` | Read again before the prototype. |
