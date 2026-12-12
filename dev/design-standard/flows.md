# Design standard: States, confirmations and flows

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

Sources: EUI component guidelines for empty prompt, skeleton, progress, toast, modal, steps and
super date picker (eui.elastic.co/docs/components, read December 2026); YNAB file-based import
and Actual Budget import (see [`dev/design/references.md`](../design/references.md)).

## 18. States: empty, loading and feedback

### Empty state

- **ST-1** Give each area that can be empty an empty state. The empty state tells what is the
  situation, why, and what the user can do. It has a title, a description of 1 or 2 sentences and,
  if possible, one action. Do not show only a sentence without an action.
- **ST-2** Select the content by the type of empty state:

  | Type | Example | Action |
  | --- | --- | --- |
  | First use | The book has no transactions yet. | "Kontoauszug importieren" |
  | No results | The filter removes all rows. | "Filter zurücksetzen" |
  | Error while loading | The book cannot be read. | Use the error banner (E-16) or the error page (E-15). |
  | No data for the period | No transactions in Jänner 2026. | A control to select a different period |
  | Action only in the chat | The book has no transactions, and the UI cannot write to the book. | No button. The description tells what the user does in the chat: "Importiere im Chat einen Kontoauszug." |

- **ST-3** If the whole page is empty, center the empty state vertically and horizontally. Do not
  repeat the text of the page header in the empty state. Use one primary action and one
  illustration per page at maximum. Use the vertical layout for 1 or 2 sentences.

### Loading and progress

- **ST-4** For content with a known shape (a table, a chart, a panel), show a skeleton while it
  loads. Give the skeleton an accessible label that tells what loads, for example
  "Buchungen werden geladen". Use one loading state for a group of skeletons. Use a spinner only in
  small areas.
- **ST-5** For a long operation with a known size, show a progress bar with a value and a text:
  "3 von 12 Dateien gelesen". For an operation with an unknown duration, show a progress bar
  without a value and a text with an ellipsis (L-8): "Kontoauszug wird gelesen…". If you know the
  duration, give a real range (V-15).

### Feedback after an action

- **ST-6** After an action that the user just did, show a toast. Tell the result with the object
  and the number: "42 Buchungen übernommen". Do not use "erfolgreich" (W-33). Write one line. Give
  one action at maximum, two only if necessary. Show one toast at a time. Use the success color
  for a completed action.
- **ST-7** Do not show a toast for an earlier action or when a page opens.
- **ST-8** Do not put validation errors only into a toast. They stay in the summary callout and
  at the fields (E-17).

## 19. Confirmations and flows

### Confirmation

- **FL-1** Before an action that deletes data (W-4) or that the user cannot undo in the product,
  ask for a confirmation in a confirmation dialog. If the user can undo the action (every change to
  the book is a git commit), prefer a toast with the action "Rückgängig machen" to a dialog.
- **FL-2** The dialog title is a question with context and fits on one line: "Diese Regel
  löschen?". Do not use "Sind Sie sicher?". Do not put values that the user entered, such as names
  without a length limit, into the title. Put them into the body.
- **FL-3** The body tells the consequence. It does not repeat the title. The primary button tells
  the action (V-10): "Regel löschen". For a destructive action, use the danger color. Always give
  a second button that ends the dialog without an action: "Abbrechen" as an empty button. Add a
  third button only for a frequent alternative.
- **FL-4** Use a dialog only for a short task with one decision. For a task with many steps or much
  input, use a form in the page.

### Flows with steps

- **FL-5** For a flow with steps on separate pages, show the steps with their status at the top.
  Start each step title with a verb: "Datei auswählen", "Spalten zuordnen", "Vorschau prüfen",
  "Buchungen übernehmen". Keep the data that the user entered when the user goes back.
- **FL-6** A flow that writes to the book shows a preview before it writes. The preview gives the
  number of new rows, of rows that are already in the book, and of skipped rows, each with its
  reason. Write only the rows that the user confirms. Show the values exactly as the source gives
  them, and show how the product reads them (for example the date).
- **FL-7** In a mapping of columns, show the interpreted value next to each field, so that the
  user sees an incorrect mapping before the import. Give options for frequent problems: "Vorzeichen
  umkehren", "Getrennte Spalten für Eingang und Ausgang", "Erste Zeile ist keine Überschrift".

### Periods and filters

- **FL-8** Give one control for the period of a page, in the page header. Show the selected period
  as text (C-31). Offer these ranges: "Dieser Monat", "Letzter Monat", "Dieses Jahr",
  "Letztes Jahr", "Letzte 12 Monate". If the control shows only a button, show the period
  elsewhere on the page.
  - For a forecast, offer the ranges "Nächste 3 Monate", "Nächste 6 Monate" and
    "Nächste 12 Monate". Write a no-break space between the number and the word (F-7).
  - If a period applies only to one panel, put its control into that panel, not into the page
    header. Write the period in the chart title of the panel (D-7). Keep the period of the page in
    the page header.
- **FL-9** Show the active filters near the content. Give the action "Filter zurücksetzen". Use
  "Apply" ("Anwenden") only for a filter in a popover (S-3).
