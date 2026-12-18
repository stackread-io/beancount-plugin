# ADR 0009: Search syntax feld:wert in the base list

Status: accepted, 2026-12-12

## Context

The developer first asked for a query mode with BQL (Beancount Query Language) for advanced users.
The developer then made the scope smaller: the search of the base list `ListTable` (PT-10) must
work like the advanced search of Jira (JQL), with the syntax of `EuiSearchBar` and the form
`feld:wert`. The spec is issue #81. BQL, a new page, an MCP tool and a code editor are out of
scope. The connection of the UI to the book is a separate spec (#71). UI class: K2, because the
change extends an existing component that all lists use.

## Decision

1. The search field of `ListTable` takes a query in the form `feld:wert` with the operators `:`,
   `=`, `>`, `>=`, `<`, `<=`, `-` (not), `ODER` (also `OR`) in parentheses, and free text. Free
   text searches the `searchFields` of the list configuration.
2. The parser and the evaluation come from `EuiSearchBar.Query` (`Query.parse` with a strict
   schema, `Query.execute`). The field is an `EuiFieldSearch` in an `EuiFormRow`, not the
   `EuiSearchBar` component (P1): the grammar of `EuiSearchBar` rejects German amounts and dates,
   so the app prepares the text before the parse.
3. The field names are the column titles in lowercase (`empfänger`). The ASCII form (`empfaenger`)
   also works (Q3, review R8).
4. German values: amounts `12,50` and `1.234,56`, the sign of the column (`betrag<-50`, F-3), dates
   `01.01.2026`, months `11.2026` and years `2026` (F-8, P-8).
5. Errors are German messages in the "du" form under the field, connected with
   `aria-describedby` and announced by a live region. The table keeps the last valid result; the
   count line says so (E-12 to E-17, FL-9).
6. The filter buttons stay (P2). A click changes only the clause of its field in the query text;
   a typed clause marks the button (FL-9, review R3).
7. The link "Suchsyntax anzeigen" under the field (H-21) opens a pushed flyout with the fields,
   their formats, the operators and 3 examples from the data of the list (H-11, H-22, H-24,
   review R15).
8. The query is in the URL hash as `?q=` (`#buchungen?q=…`), so a search can be shared and kept
   after a reload.

## Alternatives

- BQL with a code editor and a query page: not selected. The developer made the scope smaller.
- The `EuiSearchBar` component as is: not selected (P1). It cannot take German amounts and dates,
  a field name with an umlaut becomes free text, and its errors are English.
- `EuiSearchBarFilters` in place of the own filter buttons: not selected (P2). It does not show the
  count of the options (`numFilters`).
- A help popover: not selected (review R15). It covers the search field.
- Autocomplete, saved filters and sorting in the query: out of scope.

## Consequences

- The build writes the code again on `main` (phase B of `develop`); it does not copy the prototype.
- [`dev/language-standard/help.md`](../language-standard/help.md) gets rules for a search syntax
  (H-28 to H-34); [PT-10](../design/patterns.md#pt-10-list-page) gets the search syntax.
- The developer confirmed two changes of the review with the release (2026-12-12): `ODER` in
  place of `OR` (R7), and field names with umlauts (R8).
- A push flyout has no focus trap and no dialog role. The build moves the focus to the title,
  closes on Escape and gives the focus back to the link.
- With the flyout open, the toolbar wraps. The build checks the toolbar (TB-2).
- Spec #81 and ticket #83 planned this ADR as `0006-list-query-syntax.md`. `main` took the numbers
  0006 to 0008 during the build. This ADR has the next free number, 0009.
- The lists of the page "Bericht" use the search syntax too. A whole amount and a signed amount
  are number fields; a month column is a date field.

## Sources

- Prototype and run folder: branch `proto/2026-12-11-list-query-syntax`, folder
  `dev/design/runs/2026-12-11-list-query-syntax/`. The folder is not on `main`. Read a file with
  `git show origin/proto/2026-12-11-list-query-syntax:<path>`.
- References, read 2026-12-11. Their notes are in `research.md` of the run folder, as REF-E9 to
  REF-E11, REF-F1 and REF-F2:
  - Search bar with a query syntax: `eui.elastic.co/docs/components/forms/search-and-filter/search-bar/`
  - Query DSL: `elastic.co/docs/explore-analyze/query-filter/languages/querydsl`
  - Tool editor for a query with parameters: Kibana Agent Builder, a screenshot from the developer
  - Query page of Fava: `github.com/beancount/fava`, `frontend/src/reports/query/`
  - BQL and beanquery: `beancount.github.io/docs/beancount_query_language/`,
    `github.com/beancount/beanquery`
- Connection of the UI to the book: issue #71
- The component library of `plugin/ui`: [ADR 0041](0041-eui-component-library.md)
