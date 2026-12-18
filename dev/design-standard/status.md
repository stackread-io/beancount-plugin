# Design standard: Health, severity and trees

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 14. Health and severity

Health tells the status of an object, good or bad. Severity tells an increasing level of risk.
Use the same six levels and colors for both, everywhere in the product.

| ID | Level | Name | Use | Color |
| --- | --- | --- | --- | --- |
| **HS-0** | 0 | Unknown | A value that you cannot assign to a level. It is not good and not bad. | Blue gray |
| **HS-1** | 1 | Good | Healthy objects and good results. | Green |
| **HS-2** | 2 | Neutral | Usual, acceptable states. The user must see them, but they must not attract attention. | Sky blue |
| **HS-3** | 3 | Warning | The first level of concern. The object needs attention. A warning status on an object gives an action that repairs it, or a text that tells where to repair it. Example: status badge "Notiz fehlt" (HS-9) with the tooltip "Notiz fehlt. Schreib die Notiz im Chat." | Yellow |
| **HS-4** | 4 | Risk | The middle level of risk. The problem can become worse. | Orange |
| **HS-5** | 5 | Danger | The highest level. The object needs attention immediately. | Red |

- **HS-6** You can use different words for the levels in a context. Keep the colors of the levels.
  Examples:

  | Level | Alerts and priority | Health and status | Severity of logs |
  | --- | --- | --- | --- |
  | Unknown | – | Unknown, no data | Other |
  | Good | – | Healthy | – |
  | Neutral | Low | – | Low |
  | Warning | Medium | Degrading | Warn |
  | Risk | High | – | Minor, major |
  | Danger | Critical | Violated | Critical |

- **HS-7** Do not use these colors for other meanings near a status. Use the severity colors of the
  theme, not your own values.
  - Recorded exception ([ADR 0019](../adr/0019-accounts-tree-journal-events.md)): the
    tokens of the account types in the tree of accounts keep their colors of the chart palette
    next to the status badge "Geschlossen". The token of a closed account is gray. The developer
    decided it. The icon and the shape of
    a token also tell the type (CR-4). A test computes a contrast of 3:1 for each token in each
    display mode (PG-12, PG-14). Do not use this exception for a different view.
- **HS-8** Do not use the severity colors of HS-0 to HS-5 for text. Their contrast on a light
  background is too low. For text in a status color, use the text tokens: `colors.textSubdued`,
  `.textSuccess`, `.textNeutral`, `.textWarning`, `.textRisk`, `.textDanger`. For a light status
  background, use `colors.backgroundBase*` (for example `backgroundBaseWarning`) or
  `colors.backgroundLight*`.
- **HS-9** Do not use the severity colors of HS-0 to HS-5 for a status dot or a status badge. In
  the light mode, 5 of the 6 colors have a contrast below 3:1 on a white table row (PG-12). Use
  them only for large areas, for example a chart.
  - Give the status dot the text token of the level (HS-8). It reaches 3:1 on the row in the light
    and the dark mode. In the light mode, the dot is a darker shade of the color of the level.
  - Give the status badge the named badge color of the level. HS-0 has no named color: use the
    gray `default` badge. The text of the badge reaches 4.5:1.
  - The dot and the badge must reach these contrasts in each display mode, also in the high
    contrast mode. A test computes them in each display mode (PG-14).
- **HS-10** A page that shows data which changes outside the page keeps its data current
  ([ADR 0011](../adr/0011-browser-ui-on-the-mcp-server.md), Q20, Q21). Example: Claude changes the
  book in the chat while the page is open.
  - Load the data again without a click when the source changes. Do not show a toast for this
    (ST-7).
  - Keep the search, the sort and the open row when the data loads again.
  - When the source gives no answer after the first load, keep the last data on the page. Show an
    error banner (E-16) that tells that the page shows the last data. Show the banner only while
    the page shows data.
  - When the first load fails, show an error page (E-15), not the banner.
- **HS-11** A workflow state tells where an object is in a process. It is not good and not
  bad. Show it as a status badge with a text (PG-11), at one of two levels:
  - HS-0 while the object waits or is in work. Examples: "Wartet auf Claude", "Claude
    antwortet", "Claude fragt".
  - HS-2 when a result is ready for the user. Example: "Vorschlag liegt vor".

  Do not use the primary color or the levels HS-1 and HS-3 to HS-5 for a workflow state. A
  problem of the object is a different status at the level of its severity, or a warning
  callout (E-20).

## 15. Trees and nested drag and drop

- **N-1** For simple lists, use the drag-and-drop components of the component library.
- **N-2** To move items between levels of a tree, use a drag-and-drop library that supports nested
  levels and good performance.
- **N-3** Build the tree from nested accordions. A tree of rows with amounts follows N-5. Use one tab stop for the tree and move the focus
  with the arrow keys (roving tab index), as in the usual tree view pattern.
- **N-5** A tree of rows with amounts is a table, not nested accordions (exception to N-3):
  the amounts need a column (PG-4, PG-7). Pattern:
  [PT-17](../design/patterns.md#pt-17-tree-table). The tree shows all rows on one page, as the
  grid of PG-13: an exception to TB-7 to TB-9 and CR-9. Give it the roles of the tree grid
  pattern of the WAI-ARIA Authoring Practices. Only a row gets the focus, not a cell. The arrow
  keys work as in the tree view pattern:
  - The table has `role="treegrid"` and an accessible name.
  - Each row has `aria-level`, from 1. A parent row has `aria-expanded`. A row without children
    does not have it.
  - The cell with the name is the row header.
  - The tree has one tab stop: the row that had the focus last, or the selected row, or the first
    row (roving tab index). The focus is visible on the row (PG-12).
  - Down arrow and Up arrow move the focus to the next and the previous visible row. Home and
    End move it to the first and the last visible row.
  - Right arrow opens a closed parent row. On an open parent row, it moves the focus to the
    first child row. Left arrow closes an open parent row. On each other row, it moves the focus
    to the parent row.
  - Enter does the action of the row, for example it selects the row. The selected row has
    `aria-current` and a second signal that is not a color (CR-4).
- **N-4** Do not copy mouse dragging to the keyboard. Give each item a "Move" action in a context
  menu. The menu opens from a button at the end of the item.
