# Language standard: Help content

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 6. Help content

Help content is text in the product that helps the user understand a concept or do a task.
[ADR 0450](../adr/0450-tooltip-at-each-term.md) records the decisions for the tooltip at a term,
the legend of definitions and the text line.

### General rules

- **H-1** Give the information that the user needs for the next step. Do not give all information
  at the start. Too much information causes confusion.
- **H-2** Show only the critical information directly. Let the user open other useful information
  with a simple control that the user knows.
- **H-3** Prevent errors and questions before they occur.

### Short definition: tooltip

- **H-4** Put a question-mark icon in the primary color directly after the term. Show the
  definition in a tooltip when the pointer is on the icon or the icon has the keyboard focus. You
  can use it in navigation, in titles and in text. This is the default for a column title.
  - The anchor of a tooltip is an element that the keyboard reaches.
  - The accessible name of the icon is "Erklärung zu (Begriff)", for example "Erklärung zu
    Sparquote" (A-2).
  - A sortable column title is different: EUI draws the icon inside the sort button, and the
    tooltip is on the button. The icon has no name of its own. The pointer on the column title or
    the focus on the sort button shows the definition.
- **H-4a** Do not use the HTML `title` attribute as a tooltip. Use `EuiToolTip`. The keyboard and
  a touch screen do not reach a `title` attribute.
- **H-4b** Give a definition to each term of a column title, a card title or a chart legend that
  is not a word of everyday language. A term that the subtitle of its card defines gets no second
  definition.
- **H-5** The tooltip text has fewer than 40 words (approximately two short sentences). If you
  need more words, use a popover (H-7).
- **H-6** Start the tooltip with the full term, then a colon, then the definition: "(Begriff):
  (Definition)". After the colon, an article starts in lowercase: "Budget: der Betrag, den du für
  eine Kategorie in einem Monat geplant hast." Each definition ends with a period, in a tooltip
  and in a legend (H-26). A definition is a sentence for L-12, also without a verb. Use sentence
  case. Write for beginners. Do not put links or other controls in a tooltip. A tooltip has no
  title, no footer and no action. Do not format the tooltip text: no bold text, no lists, no
  code.
- **H-6a** Do not put a definition into a title or a panel header. Incorrect: a title "Hosted
  deployments – search, monitoring, security" with a paragraph of definition under it. Correct: the
  title "Hosted deployments" and a question-mark icon with the definition in a tooltip. The rule
  covers only titles and panel headers. These two texts are allowed: one sentence of description
  under a page title, and the subtitle of a metric card (C-22).
- **H-6b** A callout holds a message (the E rules and the ST rules), never a definition.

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
  the full documentation. Exception: a help flyout without other actions can have no footer. Then
  its close button is only at the upper right. Reason: the developer accepted this conflict with
  EUI for the syntax reference (V31 of
  [ADR 0014](../adr/0014-budget-pages-grouped-period-table-and-forecast.md)). A push flyout of
  EUI (H-11) does not close on Escape. The component of the flyout must add this: Escape closes
  the flyout when the focus is in the flyout, on the control that opened it, or on no element.
  Escape in a different part of the page stays with that part. Example and test: `SyntaxHelp.tsx`
  and `SyntaxHelp.test.tsx` in `plugin/ui/src/list/`.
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
  footer, or only the close button at the upper right with the reason and the Escape key of H-15.

### Legend of definitions for an element whose titles take no icon

- **H-25** The tooltip at the term (H-4) is the default, also for each column title of a table.
  Use a legend of definitions only for an element whose titles take no icon, for example a row of
  metric cards ([PT-19](../design/patterns.md#pt-19-metric-grid)): the chart library draws the
  title of a card. The legend is a text link with a list icon in the primary color, near the
  upper-right corner of the element. The link opens a popover on a click. An element without a
  term to define (H-4b) has no link.
- **H-26** The link text has a verb and a noun: "Begriffe anzeigen" (CR-2). The popover title is
  the noun of the link: "Begriffe". The body is a definition list with one term per row: the term
  in bold text and the definition under it. The definition there has no term and no colon, and
  it starts with an uppercase letter: "Der Anteil des Überschusses an den Einnahmen." Write each
  acronym as it shows in the element, then its full form: "Largest contentful paint (LCP)".
- **H-27** Write one definition for each term and each meaning. A term with two meanings has two
  definitions, one for each place that shows the term. Each tooltip and each legend reads its
  definition from one module, `plugin/ui/src/help/terms.ts`, so that a term has the same
  definition on each page (V-11).

### Text line under a chart, a table, a grid or a tree

- **H-35** A fact of the data of one chart, table, grid or tree shows as one text line directly
  below the element: `EuiText` with `size="xs"` and `color="subdued"`. The line has 2 sentences
  at maximum. It holds only facts of the data: the period, the cut date, the meaning of a mark.
  Do not put a definition into it (H-4).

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
