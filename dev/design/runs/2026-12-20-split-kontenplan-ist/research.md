# Research: Split "Kontenplan" into the plan of the accounts and the page "IST"

Read on 2026-12-20. The code is `origin/main` at `a04a6a2`.

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| The chart and the entries of "IST" | `plugin/ui/src/konten/KontenplanPage.tsx`: the page header with `PeriodControl`, `TimeChart` (`kontenplanChart.ts`), `ListTable` with `entryListConfig` (`entryList.ts`), `EntryDetails` in `DetailFlyout`. | adapt | The parts exist. The new page keeps them and drops the tree column. |
| The difference between "IST" and "Journal" | `plugin/ui/src/konten/JournalPage.tsx`: `ListPage` with the same `entryListConfig`, the same columns, the same filters "Art" and "Status", the same search. No chart, no period, no account filter. The open row is in the path of the hash (`#konten/journal/t-014`). | open (Q2) | "IST" without an account filter and with the whole period shows the rows of "Journal". Two pages with the same list are a conflict with V-11. |
| The account filter: tooltip | `eui.elastic.co/docs/components/display/tooltip/`: "Put only plain text in tooltips." Interactive content goes into `EuiPopover`. | not possible | A tooltip has no control (H-6, CR-12). |
| The account filter: filter button with a popover | `plugin/ui/src/list/TableToolbar.tsx` lines 290 to 340: `EuiFilterGroup`, `EuiFilterButton` (`numFilters`, `hasActiveFilters`, `numActiveFilters`) as the `button` of an `EuiPopover` with a searchable `EuiSelectable`. The same on "Übersicht" (filter "Gruppe", `OverviewPage.tsx` line 477) and on "Ereignisse". The EUI page of the filter group recommends this structure. | reuse (variant A) | The pattern exists 3 times. `EuiSelectable` has `isGroupLabel`, `prepend` and `searchable`, and no levels: the tree becomes a list with an indent or with the path as text. |
| The account filter: the tree in a popover | `plugin/ui/src/tree/TreeTable.tsx`: one amount column, `selectedId` for one row, `rowHref` or `onSelect`. No check boxes, no selection of many rows. The EUI page of the popover: "keep tasks simple and narrowly focused", and no popover in a popover. | adapt (variant B) | The tree with balances fits the wish "as now". It needs a selection of many rows in `TreeTable`, if Q4 asks for it. |
| The account filter: the tree in a push flyout | `plugin/ui/src/list/SyntaxHelp.tsx`: a push flyout `size="s"`, `ownFocus={false}`, next to the list. The EUI page: a push flyout has no focus trap, and it is an overlay below the breakpoint `l`. | adapt (variant C) | The tree stays open next to the entries, as the two columns of today. The flyout of the details of an entry uses the same place: only one of them is open. |
| The account filter: combo box, tree view | EUI pages `combo-box/` (pills, groups, search) and `tree-view/` (no selection, no check box, one label). | not selected | The toolbar uses filter buttons, not a second field (PT-10). `EuiTreeView` has no selection (also REF-E13). |
| A filter as a clause of the search text | H-34, FL-9, `plugin/ui/src/list/querySyntax.ts`, `useQuerySearch.ts`. The search of the entries has the field `konto` from the column "Konto" (H-28). The column holds the short name of one account of the entry (`rowAccount()`), or "Mehrere Konten". | open (Q5, round 2) | A clause `konto:giro` matches the text of the column, not the tree: it does not find the entries below a parent, and 2 accounts can have the same short name. |
| The numbers of an account on "Kontenplan" | `ReportAccount` in `plugin/ui/src/api/types.gen.ts`: `account`, `type`, `open`, `close`, `balance`, `units`. `book.entries` has each entry of all years with its postings. | reuse | Balance, date of the opening, state: in the data. Number of bookings and date of the last booking: the UI counts them from `book.entries`. No change of `report_book`. |
| "Kontenplan" as a tree or a flat table | `TreeTable` (PT-17, N-5): one amount column, a count line, no search toolbar. TB-13 asks for the toolbar on each table of a page. `ListTable` (PT-10): columns, sort, search, 25 rows. | open (Q6) | A tree needs more columns and the toolbar in `TreeTable`. A flat table loses the hierarchy. |
| The flyout with the bookings of an account | `plugin/ui/src/detail/DetailFlyout.tsx`: push, `size="s"`, key facts, a field table, related sections. ADR 0019: "a list of transactions does not fit into the flyout of PT-8". TB-13 allows a sub-table in a flyout without the toolbar. | adapt | A short sub-table (the last bookings) fits. The full list is the page "IST" with the account as the filter. |
| A flyout from a flyout | EUI page of the flyout: "Session management Beta" (`session="start"`, `"inherit"`, back button, history). No place of `plugin/ui` opens a flyout from a flyout. REF-E13. | not selected | Beta. A row of the sub-table links to "IST", where the details open as today. |
| The old addresses | `plugin/ui/src/app/App.tsx`: `pagesWithSubPath` gives "Kontenplan" the rest of the hash. PG-15: an address without a page shows "Seite nicht gefunden". `#buchungen` shows it since spec #133. | adapt | `#konten/kontenplan/<account>` can stay correct: it opens "Kontenplan" with the flyout of this account (PG-3). |
| The name "IST" | Glossary: no term "Ist" for "Private" ("Ausgegeben", "Eingenommen"). "Ist-Kosten" is a term of "Projektmanager". The UI uses "Ist" only on a catalog page. L-3: sentence case, so not "IST". | open (round 2) | The name depends on Q2. |
| Other products: the account filter | Fava (`src/fava/help/filters.md`): a text input "account" beside "time" and "filter"; a name, a part of a name or a regular expression; filters combine with AND. Fava account page (REF-B4): the journal of an account includes its sub-accounts. Actual Budget (`/docs/transactions/filters`, `/docs/tour/accounts`): a button "Filter" opens a list of fields; each active filter shows with "×"; a search field over all fields. Actual and YNAB (REF-A11, REF-Y13): the accounts are a list in the sidebar, one account at a time. | adapt | Two models: a filter control above the list (Fava, Actual), or the list of accounts as navigation (Actual, YNAB, the page of today). The request selects the first model. |
| Docs that name the pages | `docs/learn.md` (lines 168, 328, 338 to 346), `docs/reference/commands/report.md`, `docs/reference/commands/ingest.md`, `docs/guides/see-the-key-figures-of-your-book.md`, `docs/reference/mcp-tools.md`. | adapt | The tickets name them. |

## EUI pages read (CR-15)

Paths under `https://eui.elastic.co/docs/`, read 2026-12-20.

| Component | Path | Props and items that the design uses |
| --- | --- | --- |
| `EuiFlyout` | `components/containers/flyout/` | `type="push"`, `size`, `ownFocus={false}`, `aria-labelledby`, `pushMinBreakpoint` (default `l`), `resizable`. "Push flyouts do not use a focus trap, do not close on Escape keypress". Sessions and child flyouts: beta. |
| `EuiFilterGroup`, `EuiFilterButton` | `components/navigation/buttons/filter-group/` | `numFilters`, `hasActiveFilters`, `numActiveFilters`, `isSelected` with `iconType="chevronSingleDown"`. Many values: a popover with a searchable `EuiSelectable`. |
| `EuiSelectable` | `components/forms/selection/selectable/` | `searchable`, `searchProps`, `singleSelection`, `isGroupLabel`, `prepend`, `append`, `height`. In a popover: a width on the element around the list. |
| `EuiPopover` | `components/containers/popover/` | `panelPaddingSize`, `EuiPopoverTitle`, `EuiPopoverFooter`. "A popover is temporary so keep tasks simple and narrowly focused." No popover in a popover. |
| `EuiToolTip` | `components/display/tooltip/` | Plain text only. |
| `EuiComboBox` | `components/forms/selection/combo-box/` | Not used. |
| `EuiTreeView` | `components/navigation/tree-view/` | Not used: no selection. |
| `EuiSearchBar` | `components/forms/search-and-filter/search-bar/` | Only `Query` (ADR 0009). Field clauses and `(a OR b)` groups. |

The pages of `TreeTable.tsx`, `ListTable.tsx`, `TimeChart.tsx` and `PeriodControl.tsx` are in the
header of each file. Read them again before the prototype.

## Sources that did not answer

- `docs.firefly-iii.org`: HTTP 403.
- `raw.githubusercontent.com/beancount/fava/main/frontend/src/header/FilterForm.svelte`: HTTP 404.
  The file has a different path today.

## New references

Added to `dev/design/references.md`:

- `raw.githubusercontent.com/beancount/fava/main/src/fava/help/filters.md`, read 2026-12-20: the
  account filter of Fava.
- `actualbudget.org/docs/transactions/filters` and `actualbudget.org/docs/tour/accounts`, read
  2026-12-20: the filter button and the active filters of the account register.
- `eui.elastic.co/docs/components/containers/flyout/`, `/popover/`, `/display/tooltip/`,
  `/navigation/buttons/filter-group/`, `/forms/selection/selectable/`, read 2026-12-20: the rules
  for a filter with many values and for a flyout from a flyout.
