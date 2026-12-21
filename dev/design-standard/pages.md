# Design standard: Dashboards, buttons, tables and pages

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 11. Dashboards and report pages

A dashboard shows the most important information for one or more goals on one screen. The user
must understand it with one look.

### Before you design

- **B-1** Answer these four questions:
  1. Who uses the page? This tells how much you must explain in titles, chart types and help.
  2. How much time does the user have? Design for fast and clear reading. Do not make it
     complex.
  3. What is the primary goal, and what are the secondary goals? This tells which charts are
     primary and the sequence from primary to secondary.
  4. Which chart type shows the answer most directly? See section 10.

### Layout

- **B-1a** Start from one of four layouts. Each layout has a top row with large panels and lower
  rows with smaller, lower panels:
  1. Large left side: a wide panel on the left, a narrow panel on the right, in each row.
  2. Large right side: a narrow panel on the left, a wide panel on the right, in each row.
  3. Balanced: two panels of equal width in each row.
  4. Monitoring: four panels of equal width in each row.
- **B-2** Put related charts near each other. Charts that show the same data or have a related
  meaning must be next to each other.
- **B-3** Put the most important charts at the top. They give a short summary. Add more detail
  lower on the page.
- **B-4** You can put a large chart in the center of the page as the main point of attention.
- **B-5** Divide the page into rows. Each row is a section of related charts. Go from summary at
  the top to detail at the bottom.
- **B-5a** A typical order: a row of metrics at the top, a large chart with the detail of the same
  data under it.
- **B-6** Put space between panels. Space shows which elements belong together. Each panel has its
  own border and a light shadow. Do not divide one large panel into parts with lines.

### Color on a page

- **B-7** Use the palettes of the component library. They are tested for contrast.
- **B-8** To show a specific behavior, use a neutral color for all other elements and an accent
  color for the important elements (D-23).

### Numbers on a page

- **B-9** Use the minimum number of decimal places (D-16). Use tables for exact numbers.
- **B-10** Remove labels that repeat on many panels (D-9).

## 12. Buttons and save actions

- **S-1** Use a save button to create an object that the user can edit or delete later, and to
  change settings.
- **S-2** Use "Save" as the verb. Do not use "Update", "Create" or "Apply" for a save action.
- **S-3** Use "Apply" only for a change that is temporary and does not save data. Example: a filter
  in a popover. Put the "Apply" button in the lower-right corner of the popover.
- **S-4** Put the noun in the label: "Save dashboard", not "Save" (V-10).
- **S-5** The save button is the primary button: filled, in the primary color. It is the most
  visible action of the view.
- **S-6** Do not use the success color (green) for a save button. Do not use a secondary button
  (tint without fill) for the main action.
- **S-7** Use the same size as the other buttons of the group and as the form fields: medium for
  usual forms, small for compressed forms. Do not make the save button larger or smaller than the
  buttons next to it.
- **S-8** Do not put an icon on a save button. Icons such as a disk or a check mark do not have a
  clear meaning. Exception: an inline edit control that has no space for a label.
- **S-9** Order of buttons in a group, from left to right: other actions as empty buttons,
  secondary actions as secondary buttons, the primary button at the right end. Use one primary
  button for each group. Example: "Cancel" (empty button), "Save rule" (primary button).
- **S-10** A button that opens a form to create an object has the label "Create (object)" and can
  have a plus icon. The form has the title "Create a (object)". The primary button "Save
  (object)" is in the lower-right corner of the form.

## 13. Tables

### Count and selection

- **TB-1** Put the first column with check boxes for selection at the left side. Put the row
  actions (a "more actions" icon button) at the right end of each row.
- **TB-2** If no row is selected, show only the count above the table on the left side. Format:
  "Showing 1–10 of 45". Do not put other controls there. Put controls for columns and table style
  in a different location.
- **TB-3** Do not show the button for bulk actions if no row is selected. A bulk-action button
  without a selection makes the toolbar full and less clear.
- **TB-4** If some rows are selected, replace the count with a small secondary button in the
  primary color with a down arrow: "2 selected". The button opens the bulk actions.
- **TB-5** If the user selects all rows of the page with the check box in the header, show a link
  next to the button to select the rows of all pages: "25 selected", "Select all 482".
- **TB-6** If all rows of all pages are selected, show the text "All 482 selected" and a link
  "Clear selection" next to the button.

### Pagination of basic tables

These rules apply to basic tables, for example tables of objects that the user manages. Large
data grids can have different needs.

- **TB-7** Show 25 rows by default.
- **TB-8** Give these options: 10, 25, 50 and 100 rows. You can add "Show all rows" as the last
  option if the number of rows is small enough.
- **TB-9** Put the control "Rows per page: 25" under the table on the left side. Put the page
  numbers with the previous and next arrows under the table on the right side.
- **TB-10** Save the number of rows that the user selects. Use it again on the next pages and on
  the next visit.
- **TB-11** Let the user change the default number and the list of options in the settings.
- **TB-12** Do not use infinite scrolling in basic tables. It causes problems of performance and
  use.

### Toolbar of each table

- **TB-13** Give each table of a page or of a tab the toolbar of
  [PT-10](../design/patterns.md#pt-10-list-page). The toolbar has these parts:
  - the search field with the search syntax (H-28 to H-34),
  - the button "Suchsyntax anzeigen" under the field (H-21),
  - the filters of the data of the table,
  - the reset of the filters: "Filter zurücksetzen", or the clear button of the field (FL-9),
  - the count line (TB-2),
  - "Spalten auswählen", when the user can hide a column.

  Use `ListTable`. For a table without `ListTable`, use `TableToolbar` with `useTableSearch`.
  Exception: a sub-table in a flyout or in an expanded row, for example the postings of one
  transaction. `tools/check_ui_standard.py` reports a file that renders `EuiTable` or
  `EuiBasicTable` and imports neither `ListTable` nor `TableToolbar`. Write the marker in a
  comment on the line of the table:
  - a sub-table: `ui-standard-ignore: TB-13 sub-table: <reason>`,
  - a table that an open issue changes: `ui-standard-ignore: TB-13 pending: #<issue> <reason>`.
    That issue removes the marker.

## 20. Pages, navigation and table layout

Sources: EUI component guidelines for page template, page header, breadcrumbs, tabs, basic table,
table layout, health and badge (eui.elastic.co/docs/components, read December 2026).

### Page

- **PG-1** Build each page from the page template of the prototype: a page header with the title,
  an optional description of one sentence and the actions on the right side, then the content.
  The page header has one primary action at maximum.
  - Exception: a page that is fully empty shows only `EuiPageTemplate.EmptyPrompt`, without a
    page header (ST-3).
- **PG-2** Do not show a row of breadcrumbs. The page title and the current link of the side
  menu tell the user the place ([PT-11](../design/patterns.md#pt-11-app-frame)). A sub-page has a
  link back to its parent page above its title: "Zurück zu (Seite)".
- **PG-15** An address that matches no page shows the empty state "Seite nicht gefunden" with
  one action that opens an existing page (ST-1). Do not show an empty page, and do not open a
  different page without a message.
- **PG-3** Use tabs to divide the content of one page. Tabs do not change the main navigation.
  Keep the selected tab in the URL hash, so that a reload shows the same tab. Use the
  medium size. Use the small size only in popovers and small panels.
  - Also keep in the URL hash the selected view of a button group that replaces the content of a
    tab, and the period of a panel (FL-8).
  - Also keep in the URL hash the search text of the table of a page or a tab: the parameter `q`
    next to the other parameters of the page, for example `?jahr=2025&q=kategorie%3Aauto`. Keep
    the search text for a change of the year, of the view and of the open row. Remove it for a
    change of the tab and for a change to a view whose table has other search fields.
  - Show a count in a tab label as text in brackets: "Unterschiede (12)". Use one form of the
    count for the whole product.

### Headings

The scale of headings for EUI 124 with the theme Borealis. Decision:
[ADR 0236](../adr/0236-heading-scale.md). Core rule: CR-17.

| Kind of heading | Level | `EuiTitle` size | Font size |
| --- | --- | --- | --- |
| Page title (`EuiPageTemplate.Header`, `pageTitle`) | `h1` | `l` (fixed by EUI) | 30 px |
| Section heading on a page | `h2` | `m`; `EuiSpacer size="xxl"` above, `size="m"` below; no extra space above the first section under the page header | 24 px |
| Panel or chart title (D-6a) | `h2` on a page without section headings, `h3` under a section heading | `xs`, bold | 16 px |
| Sub-heading in a panel | one level under the panel title | `xxs`, bold | 14 px |
| Flyout title (`EuiFlyoutHeader`) | `h2` | `m` in a flyout `size="m"` or `"l"`; `s` in a flyout `size="s"` | 24 px / 20 px |
| Sub-heading in a flyout | `h3` | `xxs`, bold | 14 px |
| Empty state of a full page (`EuiPageTemplate.EmptyPrompt`) | `h2` | `titleSize` default `m` | 24 px |
| Empty state in a section, a panel, a grid or a tab (`EuiEmptyPrompt`) | one level under the heading above it | `titleSize="xs"` | 16 px |
| Tab label (`EuiTabs`) | not a heading; the first heading in a tab is `h2` | `size="m"` (PG-3) | EUI |
| Title of a metric tile (`@elastic/charts`) | `h2` (library) | set by the library | library |
| Popover title, modal title | EUI | EUI | EUI |

Body text stays `EuiText size="s"` (14 px).

- **PG-16** Use the scale of headings of this section for each heading of a view. Use only the
  sizes of `EuiTitle` and the `titleSize` of `EuiEmptyPrompt`. Do not set a font size on a heading
  (AP-15, AP-16, IM-2).
- **PG-17** Each level of the scale is visibly larger than the level under it. A heading is never
  larger than the heading of its container. Example: the title of an empty state in a panel is not
  larger than the panel title.
- **PG-18** The heading levels follow the structure of the page and skip no level. Each page has
  one `h1`: the title of the page header. A panel under a section heading has an `h3` title.
- **PG-19** Put `EuiSpacer size="xxl"` above a section heading and `size="m"` under it. Do not add
  space above the first section directly under the page header. `EuiTitle` has no margin.
- **PG-20** A tab is a label, not a heading. The first heading in the content of a tab is `h2`, or
  `h3` when the tabs are inside a section.
- **PG-21** A shared component with a title gets its heading level from the caller, as
  `titleLevel` of `TimeChart`. Do not fix the level in the component.
- **PG-22** A title that a library or EUI renders keeps its style: the tile title of the metric of
  `@elastic/charts` (always `h2`, size from the tile), `EuiPopoverTitle`, the title of
  `EuiModal` and `EuiConfirmModal`. Record a wrong level as a conflict with D-32 in the plan.

`tools/check_ui_standard.py` finds a wrong size of `EuiTitle` (PG-16) and an `EuiEmptyPrompt`
without `titleSize` (PG-17). It does not check the order of the heading levels.

### Table layout

- **PG-4** Align the content of a column by its type:

  | Content | Alignment |
  | --- | --- |
  | Text | Left |
  | Numbers and amounts | Right |
  | Icons and check marks | Center |
  | Actions | Right. The actions column is the last column and stays visible on scroll. |

- **PG-5** Do not wrap or cut amounts, numbers, dates and short codes. Keep column titles short and
  do not cut them. A column title with a special term has a question-mark icon with the definition
  in a tooltip directly after the title (H-4, H-4b). For text of the user:
  - Let text of the user wrap. Cut it only after 4 lines.
  - Do not cut long text that identifies a row, for example a name or a payee, before line 4.
  - Give each column of user text a maximum width (PG-6).
- **PG-6** Give each column a width that fits its content. Let a wide table scroll horizontally. Do
  not compress columns until they cannot be read. Set the width by the kind of column:

  | Kind of column | Example | Width props |
  | --- | --- | --- |
  | Fixed size | Icon, switch, plot | `width`, `minWidth` and `maxWidth` with the same value |
  | Known set of values | Status badge | `minWidth` fits the longest value |
  | User content | Text, payee, narration | `width`, `minWidth` and `maxWidth`, from the longest probable value |

  A text column takes its width in `em`. A fixed element, for example a sparkline, takes its width
  in `px`. The column title is never cut: its `minWidth` fits the whole title.
- **PG-7** Use digits of equal width (tabular numerals) in columns with amounts, so that the digits
  and the decimal places line up.
- **PG-8** Add a footer row "Summe" for amount columns if the total has a meaning.
- **PG-23** An entry without an amount has an empty amount cell, for example a balance check or
  a note in a list of entries. Do not show "0,00 €" and do not show a dash: an amount of zero is
  a value. The column that tells the type of the entry gives the reason.
- **PG-24** Each data table sets `responsiveBreakpoint={false}`. It has no mobile card view. There
  is no exception, also not for a table with 3 columns or fewer. `tools/check_ui_standard.py`
  reports each `EuiBasicTable`, `EuiInMemoryTable` and `EuiTable` without
  `responsiveBreakpoint={false}`.
- **PG-25** Check each new or changed table at these widths of the window:
  - 400 px,
  - 600 px, or with a push flyout open, for example the syntax help,
  - 1200 px,
  - 2000 px.

  At each width, a table that is wider than the window scrolls horizontally. No column is
  compressed until it cannot be read (PG-6).
- **PG-9** Sort transactions by date, the newest first. Sort planned items, for example upcoming
  payments, by date, the soonest first. Sort categories by value, the largest first (C-7), if they
  have no natural order.
- **PG-10** Show 2 row actions at maximum. Put more actions into the "more actions" menu. When the
  user selects rows, the row actions are not available. Use the bulk actions (TB-4).
- **PG-13** A grid of categories × periods (for example categories × months) shows all rows on
  one page, without pagination. This is an exception to TB-7 to TB-9 and CR-9: pagination cuts
  the groups apart. The grid has these parts:
  - the search toolbar above the grid (TB-13), with "Spalten auswählen" for the year columns
    only,
  - a count line above the grid: "24 Kategorien"; during a search "5 von 14 Kategorien", without
    a range,
  - a group row with the sum of each group,
  - a footer row "Summe" (PG-8),
  - a first column that stays visible on horizontal scroll,
  - amounts right-aligned with digits of equal width (PG-4, PG-7).

### Status and accessibility

- **PG-11** Show the status of an object with a colored dot or a badge and a text (A-10, HS-0 to
  HS-5). Do not show color alone.
- **PG-12** Text has a contrast of 4.5:1 at minimum. Controls and the marks that carry a meaning
  have a contrast of 3:1 at minimum (WCAG 2.1 AA). The user can reach each control with the
  keyboard, and the focus is visible. A dialog keeps the focus inside it and gives the focus back
  when it closes. These limits apply in each display mode (PG-14).
- **PG-14** The app has four display modes: the light mode and the dark mode, each with and
  without the high contrast mode. Each view must be correct in each display mode: each chart,
  each status color and each custom style.
  - Use only tokens of the theme (AP-15). A fixed color value is correct in one display mode
    only.
  - A test computes the contrast of each status color in each display mode (HS-9).
  - Look at each new or changed view in each of the four display modes before the review.
