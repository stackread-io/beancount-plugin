# Research: Build the search of a table from suggestions

All facts were read on 2026-12-20. Paths of the code are under `plugin/ui/src/list/`.

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Which issue is "#381" of the feedback? | Issue #381 is "Roadmap: workflow review, parts 1 to 3". It has no text about a search. | — | Open question for the developer (Q1). |
| Does EUI have a suggestion component? | `EuiSuggest` was deprecated in EUI 88.0.0 and removed in 89.0.0. The changelog names `EuiSelectable` or `EuiComboBox` (`packages/eui/changelogs/CHANGELOG_2023.md` of `github.com/elastic/eui`). `plugin/ui` uses EUI 124.0.0 (`package-lock.json`). | build new | No native component. |
| Which EUI part attaches a panel to a field? | `EuiInputPopover`, section "Popover attached to input element" of `components/containers/popover/`. Props: `input`, `isOpen`, `closePopover`, `disableFocusTrap`, `panelMinWidth`, `fullWidth`, `closeOnScroll`, `anchorPosition`. It handles only the Tab key. The page says: "consumers should provide specific key event handlers". No use in `plugin/ui/src` yet. | reuse | The panel has the width of the field and keeps the focus in the field. |
| Can `EuiSelectable` be the list? | `components/forms/selection/selectable/`. Its arrow keys and `aria-activedescendant` work only with its own search field or its listbox. No public prop sets the active option from outside. `children(list, search)` gives the search field to the caller. | adapt or build new | Open: the field of `EuiSelectable` (`searchable`, `isPreFiltered`) as the `input` of `EuiInputPopover`, or an own list with `role="listbox"`. The prototype decides. |
| Can `EuiComboBox` build a query? | `components/forms/selection/combo-box/`. It selects options and shows them as pills, or one plain text with `singleSelection={{ asPlainText: true }}`. It does not complete a part of a longer text. | not used | The text must stay editable (H-34, feedback). |
| Does `EuiSearchBar` give suggestions? | `components/forms/search-and-filter/search-bar/`. It has `filters`, `box.incremental`, `box.schema` and a static `hint`. The page names no suggestions. ADR 0009 rejected the component (German amounts and dates, umlauts, English errors). | not used | ADR 0009 stays. |
| Can `EuiExpression` build a condition? | `components/forms/search-and-filter/expression/`. It shows a description and a value. "you can pass it an `onClick` function that will convert it to a button". The page shows no popover with form controls. | alternative B | A second way to write a condition next to the text needs a sync in both directions, as the filter buttons (FL-9). |
| How does Kibana give suggestions for KQL? | Its own `SuggestionsComponent` (`src/platform/plugins/shared/kql/public/components/typeahead/` of `github.com/elastic/kibana`), not an EUI component. The input has `aria-autocomplete="list"`, `aria-controls`, `aria-activedescendant`; the wrapper has `role="combobox"` and `aria-expanded`; the list has `role="listbox"`. | adapt the behaviour | The same task for a similar syntax. Check the licence before any reuse of code: none is planned. |
| Which keys and roles does a field with suggestions need? | WAI-ARIA APG, combobox pattern (`w3.org/WAI/ARIA/apg/patterns/combobox/`): focus stays in the field; Down and Up move the active option; Enter accepts; Escape closes; `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-autocomplete="list"`. | reuse | CR-14, PG-12. |
| Where is the cursor context? | `scanQuery(text, fields)` in `querySyntax.ts` returns tokens with `start` and `end` for each clause, also after an error. A clause has `name`, `field`, `operator`, `values`. It has no offsets for the name, the operator and the value inside the clause. | adapt | The scanner gets the offsets of the parts, or a new function reads the text before the cursor. |
| Where are the fields and the operators? | `queryFields(schema)` gives each field with its kind: `string` (operators `:` `=`), `number` and `date` (all six operators). Field names: `fieldName(title)` or `searchName` (H-28). | reuse | One source for the parser, the reference and the suggestions. |
| Where are the values? | The schema lists no values. `filterValues` in `TableToolbar.tsx` gives the status values or the distinct values of `items[field]`, only for the fields of a filter. `writeValue` in `querySyntax.ts` writes a value in lowercase and with quotes when it needs them. `syntaxExamples` in `SyntaxHelp.tsx` builds examples from the data. | adapt | Values for a text field without a filter need a decision (Q5). |
| How is the field built today? | `EuiFieldSearch` in `EuiFormRow`, controlled, no ref to the input, no `incremental`. The error shows after 700 ms (`useQuerySearch.ts`). `SyntaxHelpButton` is under the field. | adapt | The field needs a ref for the cursor (`inputRef`). |
| Which tables get the change? | Each `TableToolbar`: `ListTable` (Regeln, Daueraufträge, Journal, the entries of Kontenplan, Unterschiede, Forecast, the trend table), `EventDetailPage`, `MonthGrid` with `search`. Own toolbar, not `TableToolbar`: `budget/OverviewPage.tsx` (TB-13 pending). | adapt | One change in `TableToolbar` reaches each table with the toolbar. |
| Does an earlier decision exclude it? | ADR 0009, "Alternatives": "Autocomplete, saved filters and sorting in the query: out of scope" of spec #81. ADR 0009 rejected a help popover because it covers the search field. | — | Not a rule against it. The panel of the suggestions opens below the field. |

## EUI pages read (CR-15)

Paths are under `https://eui.elastic.co/docs/`. A sub-agent fetched the pages and the source
files of `github.com/elastic/eui`. The collapsed example code of the pages was not visible. The
build reads each page again (IM-1).

| Component | Page | Props and items that the design uses |
| --- | --- | --- |
| `EuiInputPopover` | `components/containers/popover/`, section "Popover attached to input element" | `input`, `isOpen`, `closePopover`, `disableFocusTrap`, `fullWidth`, `panelMinWidth`, `closeOnScroll` |
| `EuiSelectable` | `components/forms/selection/selectable/` | `options`, `singleSelection`, `searchable`, `isPreFiltered`, `renderOption`, `listProps`, `EuiSelectableMessage` |
| `EuiFieldSearch` | `components/forms/search-and-filter/search/` | `value`, `onChange`, `isClearable`, `isInvalid`, `fullWidth`, `inputRef` |
| `EuiComboBox` | `components/forms/selection/combo-box/` | not used |
| `EuiSearchBar` | `components/forms/search-and-filter/search-bar/` | not used as a component (`Query` stays, ADR 0009) |
| `EuiExpression` | `components/forms/search-and-filter/expression/` | `description`, `value`, `onClick`, only in alternative B |

## New references

The first ticket adds these entries to `dev/design/references.md` with free identifiers. Other
open specs add entries at the same time.

- `raw.githubusercontent.com/elastic/eui/main/packages/eui/changelogs/CHANGELOG_2023.md`, read
  2026-12-20: `EuiSuggest` deprecated in 88.0.0, removed in 89.0.0; use `EuiSelectable` or
  `EuiComboBox`.
- `eui.elastic.co/docs/components/containers/popover/`, read 2026-12-20: `EuiInputPopover`
  attaches a panel to a form element; the caller writes the key handlers.
- `github.com/elastic/kibana`, `src/platform/plugins/shared/kql/public/components/` (
  `query_string_input/`, `typeahead/`), read 2026-12-20: the KQL field of Kibana has its own
  list of suggestions with the roles of the combobox pattern.
- `w3.org/WAI/ARIA/apg/patterns/combobox/`, read 2026-12-20: roles and keys of an editable field
  with a list of suggestions.
