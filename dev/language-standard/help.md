# Language standard: Help content

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 6. Help content

Help content is text in the product that helps the user understand a concept or do a task.

### General rules

- **H-1** Give the information that the user needs for the next step. Do not give all information
  at the start. Too much information causes confusion.
- **H-2** Show only the critical information directly. Let the user open other useful information
  with a simple control that the user knows.
- **H-3** Prevent errors and questions before they occur.

### Short definition: tooltip

- **H-4** Put a question-mark icon in the primary color directly after the term. Show the
  definition in a tooltip when the pointer is on the icon. You can use it in navigation, in
  titles and in text.
- **H-5** The tooltip text has fewer than 40 words (approximately two short sentences). If you
  need more words, use a popover (H-7).
- **H-6** Start the tooltip with the full term. Use sentence case and full punctuation. Write for
  beginners. Do not put links or other controls in a tooltip. A tooltip has no title, no footer
  and no action. Do not format the tooltip text: no bold text, no lists, no code.
- **H-6a** Do not put a definition into a title or a panel header. Incorrect: a title "Hosted
  deployments – search, monitoring, security" with a paragraph of definition under it. Correct: the
  title "Hosted deployments" and a question-mark icon with the definition in a tooltip.

### Concept for one setting or group: popover

- **H-7** Put an information icon in the primary color directly after the setting. Open a popover
  when the user clicks the icon. Close it when the user clicks outside it.
- **H-8** The popover has a title. The title tells what the user will read. It uses sentence case
  and no period.
- **H-9** The popover body has two or three short paragraphs at maximum. If the content is longer,
  use a flyout (H-10). You can format keywords, code, input examples and links. You can add images.
  Use sentence case and full punctuation. Write for beginners.
- **H-10** The popover footer is optional. Use it for an action.
- **H-10a** Keep the different types of help apart. A definition, a recommendation for use, a
  consequence and a warning are different types. Do not put them together in one block of text.
- **H-10b** Keep the most critical information visible. Example: a check box "Extended
  maintenance" has the hint text "All nodes go into maintenance mode and the **service becomes
  unavailable** while the changes are in progress." Show the critical part of the consequence in
  bold text. Put the recommendation for use ("When should I use this?") in a popover behind an
  information icon after the label.
- **H-10c** Do not add a description to a label with a dash. Incorrect: "Extended maintenance —
  All nodes go into maintenance mode." Correct: the label "Extended maintenance" and the
  description as hint text under it.
- **H-10d** A popover title can be the question that the user asks. Example: "When should I use
  this?".

### Concept for a full page or app: flyout

- **H-11** Use a flyout. If possible, push the page content to the side. Do not cover the page.
- **H-12** Put the control that opens the flyout where the user can see it and where it belongs to
  the content. For a full app, use the help button in the header. For a large section, use a link
  or a button near the top of the section.
- **H-13** The flyout title starts with an action verb. It uses sentence case and no period.
- **H-14** The flyout body is short and easy to scan. It is not the full documentation. You can
  format keywords, code and examples. You can add images. Use sentence case and full punctuation.
  Write for all levels of users.
- **H-15** The flyout footer has a "Close" button. If necessary, add a second button that opens
  the full documentation. A help flyout without other actions can have no footer: then its close
  button is only at the upper right, and Escape closes it.
- **H-15a** Give help in the product. Do not only send the user to external documentation. A
  flyout next to the work area keeps the help and the task on the same screen. The flyout body can
  have subheadings, short paragraphs and code examples.

### Fields and settings

All mechanisms in this section are optional.

- **H-16** Hint text shows under a field. Use it for: the syntax, the format, the range or the
  number of values, how to enter more than one value, and important results of a change.
- **H-17** Hint text has two lines at maximum. If you need more, there is a problem in the design,
  or you must use a syntax reference (H-21).
- **H-18** Do not put important help in a placeholder. The placeholder disappears when the user
  starts to enter text. Use a placeholder for an input example. Exception: in search fields and
  filter fields, the placeholder tells what the user can search for.
- **H-19** A default value is not a placeholder. Put the default value into the field. It must
  not look like a placeholder.
- **H-20** For more context about a field, put a tooltip (H-4) or a popover (H-7) next to the
  label. Example: "When do I use this?".
- **H-20a** Do not give each field a placeholder and a hint text by default. Use them only where
  they help.
- **H-20b** A placeholder shows an example of a value, not an instruction. Correct:
  "/var/log/application.*". Incorrect: "Enter text and then press Enter".
- **H-20c** Hint text must add information. Do not repeat the label. Incorrect: label "Tag
  (optional)", hint text "An optional tag for your processor".

### Syntax reference

- **H-21** Put a documentation icon in the primary color directly next to or under the field. If
  possible, add link text. When the user clicks it, open a flyout (pushed) or a popover.
- **H-22** The title tells the scope of the reference. Structure the body for scanning, with
  sections or pages. Format code and input examples so that the user can find and copy them.
  Use sentence case and full punctuation.
- **H-23** For many functions, add navigation and a search field or a filter. Layout for a large
  reference: a search field and a list of sections on the left side, the content on the right
  side. Open it from an icon button directly at the field.
- **H-24** A popover closes when the user clicks outside it. A flyout has a "Close" button in the
  footer, or only the close button at the upper right (H-15).

### Legend of definitions for a chart or a table

- **H-25** If a chart or a table uses acronyms or special terms, add a text link with a list icon
  in the primary color. Put the link near the upper-right corner of the chart or the section. In
  a table with the search toolbar (TB-13), the link is the last element at the right end of the
  toolbar. Open a popover when the user clicks the link.
- **H-26** The popover title uses the same words as the link text. The body is a definition list
  or a table with one term per row. Write each acronym as it shows in the chart, then its full
  form. Example: link "Definitions", popover title "Definitions", item "Largest contentful paint
  (LCP)" in bold text and the definition under it.
- **H-27** Put all related definitions of a chart or a table in one location. Do not distribute
  them over many tooltips.

### Search syntax in a search field

These rules apply to a search field that reads conditions in the form `feld:wert`, for example
`empfänger:supermarkt betrag<-50`. The base is the search field of `ListTable`
([PT-10](../design/patterns.md#pt-10-list-page), [ADR 0009](../adr/0009-list-query-syntax.md)).

- **H-28** Take the name of each field from the title of its column, in lowercase, without spaces:
  "Empfänger" gives `empfänger`. Do not invent a second name for a column (V-11). Accept any case
  and the form without umlauts: `Empfänger`, `empfaenger` (P-6). Two cases have a different name:
  - A long column title gets a short field name: one word of the title, for example `erwartet`
    for "Erwartet bis Jahresende" and `unterschied` for "Unterschied zum Budget" (`searchName` of
    the column). The syntax reference shows the field name and the full column title.
  - A field of a filter without a column takes its name from the label of the filter, for
    example `gruppe` for the filter "Gruppe" and `status` for the filter "Status".
- **H-29** Use German keywords. Show `ODER`, and also accept `OR` (CR-1). The operators are signs:
  `:` contains, `=` is exactly, `>`, `>=`, `<`, `<=`, `-` before a condition for "not", `( )` for
  a group.
- **H-30** Accept a value as the view shows it: an amount as "1.234,56" or "12,50", a date as
  "07.12.2026", a month as "11.2026", a year as "2026" (F-1, F-8). Also accept a decimal point and
  an ISO date (P-6). An amount has the sign of its column: `betrag<-50` finds the expenses below
  −50 € (F-3).
- **H-31** Keep the simple search. A word without a field searches as before the syntax (P-2).
- **H-32** Show an error of the syntax directly under the field, in the error style of E-17, steps
  3 and 4. One field needs no summary callout. Do not use a tooltip or a toast (AP-8). The text
  tells the problem and the repair with an example for this list (E-12 to E-14). Show the error
  after a pause of 700 ms, not at each key. Connect the text to the field with `aria-describedby`,
  and announce it with a live region.
- **H-33** During an error, keep the result of the last search without an error. Tell it in the
  count line: "1–3 von 3 Buchungen, Ergebnis der letzten gültigen Suche" (FL-9, TB-2).
- **H-34** Keep the text as the user typed it. A control that changes the search, for example a
  filter button, changes only the condition of its field: `status:offen`,
  `status:(offen ODER neu)`. A typed condition marks the control (FL-9). Give the button
  "Suchsyntax anzeigen" under the field (H-21). Its reference lists the fields of this list with
  type and format, the operators and examples from the data of the list (H-22).
