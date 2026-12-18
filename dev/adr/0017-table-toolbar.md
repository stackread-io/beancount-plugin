# ADR 0017: One shared search toolbar for each table

Status: accepted, 2026-12-14

## Context

The developer asked that each table of the app has the toolbar of `#buchungen` (request of
2026-12-14). A first prototype gave the year grid a plain search field; the developer rejected
it. UI class K2.

## Decision

- `TableToolbar`, `useTableSearch` and the count line come out of `ListTable` (PT-10). A
  `SearchSchema<T>` holds the columns, the search fields, the filters, the status and the nouns.
  A `ListConfig<T>` is a `SearchSchema<T>`; `MonthGrid` builds its own.
- New rule TB-13: each table of a page or a tab has the toolbar. A sub-table in a flyout or an
  expanded row is an exception. `tools/check_ui_standard.py` checks it; the marker is
  `ui-standard-ignore: TB-13 sub-table: <reason>`. A table that an open issue changes gets a
  marker of the kind `pending` ([TB-13](../design-standard/pages.md#toolbar-of-each-table),
  ticket #248).
- The year grid (PT-13): the full syntax with `kategorie`, `gruppe`, `status` and the year
  columns; filters "Gruppe" and "Status"; "Spalten auswählen" for the year columns; group rows
  and "Summe" sum the matching rows; "5 von 14 Kategorien".
- The hash keeps `q=` next to the other parameters of a page. In the report, `q` stays on a
  change of year or view and drops on a change of tab (PG-3).

## Alternatives

- A plain search field in the grid (run `2026-12-14-year-grid-search`): rejected, it is a second
  kind of search.
- A grid mode of `ListTable`: rejected. `EuiBasicTable` has no group rows and pages cut the groups
  apart (PG-13, ADR 0007 Q3b).
- Tickets for the tables of open specs in this spec: rejected. Each open spec adopts TB-13 in its
  own phase B.

## Consequences

- `ListTable` keeps each behaviour and each test.
- A short field name (`searchName`) for a long column title is an accepted addition to H-28.
- The tables of specs #133 and #135 must follow TB-13 before they go to `main`. The tables of
  specs #132 and #134 came to `main` before TB-13. They have a marker of the kind `pending` until
  a follow-up ticket of spec #247 gives them the toolbar.

## Sources

- Prototype and run folder: branch `proto/2026-12-14-table-toolbar`, folder `dev/design/runs/2026-12-14-table-toolbar/`
- Earlier run: branch `proto/2026-12-14-year-grid-search` (commit `09322cc`)
- References: none
