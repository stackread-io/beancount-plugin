# plugin/ui: reusable EUI components

This package holds one reusable React component for each of the patterns PT-7 to PT-11
([`dev/design/patterns.md`](../../dev/design/patterns.md)). Each component applies the
[design standard](../../dev/design-standard.md) and the
[language standard](../../dev/language-standard.md) once. A catalog page shows each component with
demo data. The decisions are in spec #41 and
[ADR 0005](../../dev/adr/0005-eui-component-library.md).

The end user does not see this package yet. It has no real book data.

## Commands

Run these commands in `plugin/ui/`:

| Command | Result |
| --- | --- |
| `npm ci` | Installs the dependencies from `package-lock.json`. |
| `npm run dev` | Starts the catalog page on <http://localhost:5173/#rahmen>. The lists are on `#buchungen` and `#regeln`, the grouped table with trend on `#trend`. `#details` opens the details of the newest transaction. |
| `npm test` | Runs the unit tests (Vitest, Testing Library). |
| `npm run build` | Runs the type check, then builds the catalog page into `dist/`. |

`tools/check.sh` runs `npm run build` and `npm test` in step 3
([Tests](../../dev/README.md#tests)). `tools/check_ui_standard.py --all` checks the text of
`src/**/*.ts` and `src/**/*.tsx`.

## Contents

| Path | Content |
| --- | --- |
| `src/frame/AppFrame.tsx` | `AppFrame` (PT-11): two header rows, breadcrumbs, side menu. |
| `src/frame/menu.ts` | Types of the menu configuration (`MenuConfig`, `MenuGroup`, `MenuLink`, `Crumb`, `PageLink`) and `menuLinks()`. |
| `src/list/ListTable.tsx` | `ListTable` (PT-10): toolbar, count line, table, pagination, empty states, row and bulk actions, expandable rows. A tab uses it without a page header. |
| `src/list/ListPage.tsx` | `ListPage` (PT-10): page header with the buttons in the order of S-9, optional metric row, `ListTable`. It keeps the search text in the URL hash ([Search text in the URL](#search-text-in-the-url)). |
| `src/list/types.ts` | Types of the list configuration (`ListConfig`, `ListColumn`, `ItemAction`, `BulkAction`, `HeaderActions`, `ActionResult`, `Confirmation`). |
| `src/list/columns.tsx` | The EUI column for each column type: alignment, width in `em`, tabular numerals, format function, status (one mapping of the status colors: `SEVERITY_TOKEN` for the dot, `SEVERITY_BADGE_COLOR` for the badge), sparkline, change, the link of a row that opens its details. |
| `src/list/querySyntax.ts` | The search syntax `feld:wert` of `ListTable` ([ADR 0006](../../dev/adr/0006-list-query-syntax.md)): the fields from the columns, the parse with `EuiSearchBar.Query`, the German error messages, the evaluation, and the clause of a filter button. |
| `src/list/SyntaxHelp.tsx` | `SyntaxHelp`: the reference of the search syntax of one list in a push flyout (H-21, H-22, H-24), and `syntaxExamples()`. The link "Suchsyntax anzeigen" under the search field of `ListTable` opens it. |
| `src/list/hashQuery.ts` | The search text in the URL hash: `splitHashQuery()`, `joinHashQuery()`, `readHashQuery()`, `writeHashQuery()`, `keepHashQuery()`. |
| `src/list/pageSize.ts` | 25 rows, the options 10, 25, 50, 100 and the number of rows in `localStorage` (TB-7 to TB-10). |
| `src/list/useResultToast.tsx` | The toast after an action, with "Rückgängig machen" (ST-6, FL-1). |
| `src/trend/GroupedTrendTable.tsx` | `GroupedTrendTable` (PT-7): a configuration of `ListTable` with one row for each group, a sparkline, the change and an expanded row with the newest 5 entries. |
| `src/trend/Sparkline.tsx` | `Sparkline` (PT-7): one series of 12 values or fewer, without axes, labels, tooltips and legend (C-18 to C-20). |
| `src/trend/ChangeIndicator.tsx` | `ChangeIndicator` (PT-7): the change with an arrow icon and the text of `formatChangeOrNew()`. |
| `src/detail/DetailFlyout.tsx` | `DetailFlyout` (PT-8): push flyout with title, date, header actions, tabs, key facts, reason sentence with value tokens, field table, related sections, one primary action in the footer. |
| `src/event/EventDetailPage.tsx` | `EventDetailPage` (PT-9): title sentence, status badge, one primary action, tabs, facts, chart panel, history panel. |
| `src/event/ThresholdChart.tsx` | `ThresholdChart` (PT-9): actual and plan over time, a band above the threshold and a marker. |
| `src/format.ts` | Shared format functions for amounts, whole amounts, counts, count ranges, changes, changes or "Neu", dates, long dates, months and ranges of months (F-13), and `dayTimestamp()` for the x values of a time chart. |
| `src/i18n.ts` | German texts for the English defaults of EUI (CR-1). |
| `src/catalog/` | The catalog page. It follows `location.hash`. `catalogPages` in `Catalog.tsx` maps each hash to its page. The part of the hash after `/` goes to the page as `subPath`, for example the tab in `#ereignis/plan`. The router ignores the part after `?`. |
| `src/demo/` | Demo data, the demo menu, the list configurations "Buchungen" and "Regeln" and the grouped table "Ausgaben nach Empfänger" of the catalog page. |
| `src/catalog/BuchungDetails.tsx` | The demo details of one transaction in `DetailFlyout`. The hash keeps the open row and its tab: `#buchungen/b-60/verlauf`. |
| `src/test/setup.ts` | Setup of the unit tests: DOM matchers, cleanup, `matchMedia` and `ResizeObserver` for jsdom. |
| `src/test/renderWithEui.tsx` | Renders a component with `EuiProvider` and the German texts of `src/i18n.ts`. |
| `src/test/chartSize.ts` | `stubChartSize()`: gives a chart a size in jsdom, so that it renders its accessible elements. |

## Use AppFrame

1. Wrap the app in `EuiProvider` and in `EuiContext` with `i18n={{ mapping: euiI18nMapping }}`
   (see `src/main.tsx`).
2. Write the menu as a `MenuConfig` object. A group title labels the group and is not a link.
3. Give `AppFrame` the menu, the hash of the current page, the home hash and the breadcrumbs. The
   last breadcrumb is the current page. `AppFrame` removes its link (PG-2).
4. Put `EuiPageTemplate.Header` and `EuiPageTemplate.Section` elements into `AppFrame` as children.

## Add a list for a new data type

A list is a configuration of `ListPage` or `ListTable` (PT-10). Do not write a new table
component. Examples: `src/demo/buchungen.ts` and `src/demo/regeln.ts`.

1. Write the type of one item. Give it a field with a unique id.
2. Write a `ListConfig` object for the type (`src/list/types.ts`):
   1. `title`, an optional `description` of one sentence (PG-1), and `itemId`.
   2. `texts`: singular and plural for the count line, the accessible name of the search field
      (`searchPlaceholder`), and the two empty states (ST-1, ST-2). The plural also names the
      skeleton, "Buchungen werden geladen" (ST-4), and the title of the syntax reference,
      "Suchsyntax der Buchungen". The placeholder of the search field is the first example of the
      syntax reference (H-20b).
   3. `columns`: one entry for each field with a column type. Give `widthEm` to `text` and
      `tags` columns. Give `ariaLabel` and `ariaDescription` to a `sparkline` column (D-31, D-33). Set `visible: false` for a
      column that "Spalten auswählen" shows on request. The search syntax takes its field names
      from the columns: the title "Empfänger" gives the field `empfänger` (H-28). A `text`,
      `status`, `tags`, `number`, `amount` or `date` column is a field, also when it is hidden. A
      list needs no other configuration for the search syntax. Give each column its own title:
      of two columns with the same title, only the first is a field.
   4. `searchFields`, `filters` and `status` (each status value with a text and a severity, HS-0 to
      HS-5). A word without a field searches the `searchFields`. A filter button writes the clause
      of its field into the search text. A filter without a column is a field with the name of its
      `label`. The search reads the text of a status, not its value.
   5. `defaultSort`: transactions by date, the newest first (PG-9).
   6. `rowActions`: verb and noun for each label (CR-2). The first 2 actions show in the row; more
      go into "…" (PG-10).
   7. `bulkActions` for the selected rows (TB-4). Without bulk actions, the table has no check
      boxes.
   8. `headerActions`: `empty`, `secondary` and one `primary` (CR-8, S-9, BU-4).
   9. `expandedRow`: optional. It gives each row the button "Zeile aufklappen" and returns the
      content of the expanded row.
3. For a change that the book can undo, return `{ message, undo }` from the action: the toast shows
   "Rückgängig machen" (FL-1, ST-6). For an action that cannot be undone, add `confirm` with a
   question as title, one sentence with the consequence and the label of the danger button
   (FL-2, FL-3).
4. Add `metrics` only if a metric answers the primary goal of the page (B-1). Give 4 metrics at
   maximum (BU-5). Write the reason in the plan.
5. Put `ListPage` into `AppFrame`. Inside a tab, use `ListTable`.
6. For details of a row, set `linkField` and see [Use DetailFlyout](#use-detailflyout).
7. Do not set the number of rows. `ListTable` shows 25 rows and saves the choice of the user
   (CR-9, TB-7 to TB-10).

## Search text in the URL

`ListPage` keeps the search text of its list in the URL hash, after the path of the page (PG-3,
[ADR 0006](../../dev/adr/0006-list-query-syntax.md)):

| Hash | Meaning |
| --- | --- |
| `#buchungen?q=betrag%3E100` | The page `#buchungen` with the search text `betrag>100`. |
| `#buchungen/b-60?q=status%3Aoffen` | The same page with the open row `b-60` and the search text `status:offen`. |
| `#buchungen` | The page without a search. |

- When the page opens, the search field shows the text of `?q=` and the table shows its result.
- Each change of the search text writes `?q=` with `history.replaceState`. The browser history
  gets no entry for each key. An empty search text removes `?q=`.
- `ListPage` follows the `hashchange` event: a link or the "back" button of the browser sets the
  search text.
- A page that writes its own path into the hash uses `keepHashQuery(path)`, so that `?q=` stays.
  Example: `BuchungenPage` in `src/catalog/ListDemoPage.tsx`.
- A router reads the page from `splitHashQuery(hash).path`. Example: `splitHash()` in
  `src/catalog/Catalog.tsx`.

`ListTable` alone does not read the URL: a page can have two tables. Give it `query` and
`onQueryChange` to keep its search text in a different place. Without them, `ListTable` keeps the
search text itself.

## Syntax reference of a list

The link "Suchsyntax anzeigen" under the search field opens `SyntaxHelp`, a push flyout with the
title "Suchsyntax der Buchungen". A list needs no configuration for it:

- The fields come from `queryFields()`, each with its type and the formats of its values.
- The examples come from `syntaxExamples()`: 3 at maximum, built from the fields and the first
  item of the list. The example of a text field and the example of a number find the first item.
- The focus goes to the title when the flyout opens. Escape closes the flyout when the focus is in
  the flyout, on the link or on no element. The close icon and "Suchsyntax schließen" in the footer
  also close it. The focus goes back to the link.
- One flyout shows next to the list. The flyout closes when the details of a row open
  (`openItemId`). Give `onCloseItem` together with `onOpenItem`: the link closes the details
  before it opens the flyout.

## Use DetailFlyout

`DetailFlyout` (PT-8) shows the details of one row next to the list. The list stays visible and
usable (`type="push"`, H-11). Example: `BuchungenPage` in `src/catalog/ListDemoPage.tsx` and
`src/catalog/BuchungDetails.tsx`.

1. Set `linkField` in the `ListConfig`: the text column whose value is the link of the row, for
   example the payee.
2. Give `ListPage` (or `ListTable`) `onOpenItem`, `openItemId`, `onCloseItem` and `renderDetails`. `renderDetails`
   gets the function that shows a result in the toast of the page (ST-6).
3. Render `DetailFlyout` in `renderDetails` for the open row. Give it `itemId`, `title`, the date
   as `subtitle` and `onClose`.
4. Give `returnFocusTo={() => findItemLink(id)}` (`src/list/columns.tsx`), so that the focus goes
   back to the link of the row after the flyout closes (PG-12).
5. Fill `overview`: `status`, at most 3 more `keyFacts` (BU-5), `reason` with value tokens
   (`{ value }`), `fields` and `related` sections. Format each value with `src/format.ts` (F-13).
6. Give more tabs in `tabs`: 6 tabs at maximum, "Übersicht" included (BU-6). Keep the selected tab
   in the hash with `selectedTabId` and `onTabChange`, for example `#buchungen/b-60/verlauf`
   (PG-3).
7. Give one `primaryAction` with verb and noun (CR-2). It is at the right end of the footer (S-9).

The focus goes to the title when the flyout opens. Escape closes the flyout when the focus is in
the flyout or on no element. Escape in the list, for example in a filter popover, stays with the
list. Below the breakpoint `l` of EUI, the flyout covers the list, and EUI closes it on each Escape.
`DetailFlyout` calls `onClose` once for one Escape.

## Use GroupedTrendTable

`GroupedTrendTable` (PT-7) shows one row for each group, for example the expenses of each payee.
Example: `src/demo/empfaenger.ts` and `src/catalog/TrendPage.tsx`.

1. Import the CSS file of `@elastic/charts` for the color mode, as step 1 of
   [Use EventDetailPage and ThresholdChart](#use-eventdetailpage-and-thresholdchart) tells.
2. Compute the groups outside the component: a `TrendGroup` for each group with `value`, `trend`
   (12 values or fewer, the oldest first), `change` in percent and `entries`. Give `change: null`
   for a group without a value in the last period: the table shows "Neu".
3. Write a `GroupedTrendConfig`: the column titles, the column titles of the expanded row, the
   texts of `ListTable`, `trendLabel` and `trendDescription`. `trendLabel` gives the accessible
   name of each sparkline with the group and the period (D-31). `trendDescription` gives its main
   values in one sentence (D-33).
4. Tell the period of the values in the page description (D-7).
5. Do not sort the groups. The table sorts by value, the largest first (PG-9, C-7). It drops each
   group without entries and shows the empty state when no group is left (ST-1).

`Sparkline` throws an error for more than 12 values (C-19, BU-3). A `sparkline` column throws an
error without `ariaLabel` or `ariaDescription`.

## Use EventDetailPage and ThresholdChart

1. Import the CSS file of `@elastic/charts` for the color mode once in the app:
   `dist/theme_only_light.css` or `dist/theme_only_dark.css`. Without it, the chart stays empty.
   The catalog page has only the light mode (see `src/main.tsx`).
2. Format each value with `src/format.ts` before you give it to the page (F-13). Use
   `formatWholeAmount()` in the title, the facts and the chart (F-5).
3. Give `EventDetailPage` 3 facts at maximum. The page adds the status as the fourth fact (BU-5).
4. Give `tabHref` a function that puts the tab into the hash, so a reload shows the same tab
   (PG-3).
5. Give `ThresholdChart` a title with the measure, the unit and the period (D-7), a description
   with the main message (D-33) and a text that explains the band without color (CR-4, D-36).

## Add a component

1. Read the EUI page of each component that you use (CR-15, IM-1). The pages are in section 16 of
   [`implementation.md`](../../dev/design-standard/implementation.md).
2. Start the file with a comment that names the EUI pages and the rules that it applies.
3. Import only React, `@elastic/eui` and `@elastic/charts`. Do not import an app framework.
4. Format each value with a function of `src/format.ts`. Do not format inside a component (F-13).
5. Use only theme tokens for colors, fonts and spacing (AP-15, B-7).
6. Add the EUI tokens that the component renders to `src/i18n.ts`. The tokens are in
   `node_modules/@elastic/eui/i18ntokens.json`.
7. Add a test next to the file: `<Name>.test.tsx`.
8. Add a page to `src/catalog/`, its hash to `catalogPages` in `src/catalog/Catalog.tsx` and its
   link to `src/demo/menu.ts`.
9. Run `python3 tools/check_ui_standard.py <files>` and `tools/check.sh`.
