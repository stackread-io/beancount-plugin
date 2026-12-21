# Plan: Build the search of a table from suggestions

State: rough plan (step 4 of `feature-design`). The grilling (step 5) has not started. Each
"proposed" item waits for a decision of the developer.

## 1. Goal

- End user: a person who reads a table of the page "Haushaltsbuch" and looks for some rows.
- Time of the end user: some seconds for each search, many times in a session.
- Primary goal: write a condition such as `empfänger:supermarkt` without the syntax reference.
- Secondary goals: learn the fields and the operators of this table during typing; edit the text
  after a selection.

## 2. Pattern and base

- Pattern: PT-10 (list page), part "toolbar". Logic part: PT-0.
- Base in the code:
  - `plugin/ui/src/list/TableToolbar.tsx` — adapt (the field gets the list of suggestions).
  - `plugin/ui/src/list/querySyntax.ts` (`scanQuery`, `queryFields`, `writeValue`) — adapt (the
    context of the cursor).
  - `plugin/ui/src/list/SyntaxHelp.tsx` (`syntaxExamples`) — reuse.
  - A new module for the suggestions — build new.
- Data source: the `SearchSchema` of the table and the rows that the table already holds. No MCP
  tool and no new request.

## 3. Layout

Proposed variant A. Rows from top to bottom:

1. The search field (`EuiFieldSearch` in `EuiFormRow`), as today.
2. Below the field, while the field has the focus: a panel with the width of the field
   (`EuiInputPopover`). It holds a list of at most 8 suggestions. Each row shows the text that a
   selection writes and a short description at the right.
3. The footer of the panel: the control that opens the syntax reference (place: Q8, spec #450).
4. The error line of the field (H-32), the filters and the count line, as today.

Steps of the list:

1. Empty field or the start of a word: the fields of this table, then the free text search.
2. After a field name: the operators of the kind of the field.
3. After an operator: the values of the field from the data of the table, or the format of the
   value for an amount and a date.

Variant B: a button "Bedingung hinzufügen" opens a popover with three selects (field, operator,
value). It writes the clause into the text. `EuiExpression` shows each clause as a button.
Variant C: no new control; the filters of `EuiSearchBar`. ADR 0009 rejected it.

## 4. UI text

Draft. The modules `text`, `messages` and `glossary` are loaded before this table is final.

| Element | Text (German) | Rule |
| --- | --- | --- |
| Accessible name of the list | "Vorschläge für die Suche" | A-11, CR-1 |
| Group title: fields | "Felder" | L-3 |
| Group title: operators | "Vergleich" | L-3 |
| Group title: values | "Werte" | L-3 |
| Description of `:` | "enthält" | H-29 |
| Description of `=` | "ist genau" | H-29 |
| Description of `>` `>=` `<` `<=` | "größer als", "mindestens", "kleiner als", "höchstens" | H-29 |
| Format row for an amount | "Betrag, zum Beispiel 12,50" | H-30, F-1 |
| Format row for a date | "Datum, zum Beispiel 07.12.2026" | H-30, F-8 |
| Footer | "Suchsyntax anzeigen" | H-21, H-34 |
| Placeholder | the first example of the syntax reference, as today | H-18, H-20b |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| H-28 | A suggestion of a field is the field name of the column title or its `searchName`. |
| H-29 | The suggestions show the signs and `ODER`. |
| H-30 | A value is written as the view shows it. |
| H-31 | A word without a field still searches all text fields. No selection is necessary. |
| H-32, H-33 | The error line and the last valid result stay. The panel does not cover the error text: decision Q7. |
| H-34 | The text stays the single source. A selection changes only the part at the cursor. The filter buttons stay. |
| H-21 | The syntax reference stays reachable from the field. Its place: Q8. |
| H-2 | The suggestions show the fields first. The full reference stays behind a control. |
| FL-9 | A clause from a suggestion marks its filter button, as a typed clause. |
| TB-13 | Each table with `TableToolbar` gets the same control. |
| CR-14, PG-12 | The keyboard reaches each suggestion: Down, Up, Enter, Escape, Tab. Roles of the combobox pattern. |
| CR-15, IM-1 | The EUI pages are in section 10. |
| CR-16, IM-2 | `EuiInputPopover` and `EuiSelectable` or EUI list parts. No custom CSS. |
| CR-1 | Each text of the list is German. |
| P-2, P-6 | The search works without the list; each accepted form of a name stays. (Module `prevention`: load before the build.) |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-10 | 0 lines of hint text under the field | 2 |
| Rows in the list | 8 visible, then scroll (proposed, no rule) | gap |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| Gap | The standards have no rule for suggestions in a field: the parts, the keys, the number of rows, the text of a row. | Open (Q2 to Q6). The first ticket adds the rule. |
| Gap | EUI has no suggestion component (`EuiSuggest` removed in 89.0.0). The list needs own key handlers and ARIA attributes. | Open (Q2). |
| H-21, TB-13 | They require the button "Suchsyntax anzeigen" under the field. A link in the footer of the panel changes both rules. Spec #450 decides the help patterns. | Open (Q8). |
| H-32 | The panel opens below the field, where the error line is. | Open (Q7). |
| ADR 0009 | It rejected a help popover because it covers the search field. The panel of the suggestions opens below the field and does not cover it. | No conflict. The new ADR records it. |
| Row "Search and filters of a list" of `components.md` | It names `EuiFieldSearch` without a popover. | The first ticket changes the row. |

## 8. Prototype

- Needed: yes, UI. The keys, the focus and the place of the cursor need a test in the browser.
- Branch: `proto/2026-12-20-search-suggestions`
- Variants: A: suggestions below the field. B: a popover that builds one condition. The developer
  can drop B in the grilling.
- Built on 2026-12-20: variant A only, in `TableToolbar` of each table. Files:
  `plugin/ui/src/list/SuggestField.tsx`, `plugin/ui/src/list/suggestions.ts`. The developer asked
  for the prototype before the answers to round 1 of the grilling. The prototype uses the
  recommendations of round 1 as assumptions. They are not decisions.
- URL: `http://localhost:5173/#konten/journal` after `npm run dev` in `plugin/ui`.
- Check: `npm run typecheck` passes. One run in Chromium on `#konten/journal`: fields, operators,
  values, Down, Enter, Escape and a click on a row work; the focus stays in the field; the cursor
  is after the selected text; the console has no error and no warning. The UI checker has no
  finding.
- Changed on 2026-12-21 after the feedback of the developer ("styling for the different
  query-types", "may be even a tree in the suggest"):
  - Each row has an `EuiToken` for its type: `tokenString`, `tokenNumber` and `tokenDate` for a
    field, `tokenOperator` for an operator, `tokenKeyword` for a value. The description of the
    row tells the type too (CR-4).
  - Variant A is the flat list for the step at the cursor: `?variant=A` or no parameter.
  - Variant B is new: `?variant=B`. An `EuiTreeView` (`display="compressed"`,
    `showExpansionArrows`) shows each field with its operators and, for a text field, its 5 most
    frequent values. Typing filters the fields; one field left opens. Down moves the focus from
    the field into the tree; the tree has the keys of EUI. A click on a value writes
    `feld:wert`. This variant replaces the popover with three selects of section 3.
  - Check: `npm run typecheck` passes; one run of each variant in Chromium passes without an
    error or a warning in the console; the UI checker has no finding.
  - Difference for the keyboard: in variant A the focus stays in the field (combobox pattern).
    In variant B the focus leaves the field, and typing needs the way back.
- Defects that the look found (questions for round 2):
  - Variant B: the tokens of size `xs` are small; the EUI page recommends this size in a
    compressed tree. The `EuiPanel` around the tree shows a second border in the panel.
  - The panel covers the button "Suchsyntax anzeigen" and the error line while the field has the
    focus (H-21, H-32).
  - The table shows "Keine Einträge gefunden" during the steps of a condition: the text
    `beschreibung` without an operator is a free text search (H-31).
  - A number field offers `:` with the text "enthält".
  - Escape empties the field when the list is closed. The field of today does the same.

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| — | none yet | — | — |

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiFieldSearch` | `components/forms/search-and-filter/search/` | `value`, `onChange`, `isClearable`, `isInvalid`, `fullWidth`, `inputRef`, `placeholder`, `aria-label` | none read yet |
| `EuiInputPopover` | `components/containers/popover/` | `input`, `isOpen`, `closePopover`, `disableFocusTrap`, `fullWidth`, `panelMinWidth`, `closeOnScroll` | "consumers should provide specific key event handlers" |
| `EuiSelectable` | `components/forms/selection/selectable/` | `options`, `singleSelection`, `searchable`, `isPreFiltered`, `renderOption`, `listProps` | none read yet |
| `EuiFormRow` | `components/forms/layouts/row/` | `isInvalid`, `error`, `fullWidth` | as today |
| `EuiExpression` | `components/forms/search-and-filter/expression/` | `description`, `value`, `onClick` (variant B only) | none read yet |
