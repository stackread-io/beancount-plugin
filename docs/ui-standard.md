# UI standard for prototypes and designs

This standard is mandatory. It applies to every element of every prototype and every design in
this repository: text, controls, messages, help, tables, charts and page layout. It also applies
to the text that a command or an MCP tool of the plugin shows to the user (UI class K1, see
[`.claude/skills/feature-design/classify.md`](../.claude/skills/feature-design/classify.md)).

The reader is an agent (Claude, Codex or a similar tool) or a person. The text uses ASD-STE100
(Simplified Technical English).

The standard has two parts:

- **This file.** It has the rules for all tasks: how to use the standard, the terms, the core
  rules, the anti-patterns, the budget and the load matrix. Always read all of this file.
- **The modules** in [`docs/ui-standard/`](ui-standard/). Each module has the full text of a group
  of rules. Load the modules that the load matrix names for the task.

## 0. How to use this standard

- Read this file before you write or change a UI element.
- Load the modules that the [load matrix](#load-matrix) names for the task. In the plan, list the
  modules that you loaded.
- Apply each rule that is applicable to the element.
- Each rule has an identifier, for example `T-3`. Give the identifier when you refer to a rule in
  a plan, a review or a commit message.
- "Must" and "do not" are mandatory. "Prefer" is the default: do not use the alternative without
  a reason.
- If a rule is in conflict with an explicit instruction from the user, obey the user. Record the
  conflict in the plan.
- The full text of a rule in a module is the reference. A core rule in this file is a short form.
  If the two do not agree, the module is correct. Report the difference.
- Run `python3 tools/check_ui_standard.py <files>` on each changed UI file. Each finding gives the
  rule and the repair.

### Terms

| Term | Meaning in this standard |
| --- | --- |
| UI text | All text that the user can see or hear in the product. This includes labels, titles, messages, help, alt text and accessible names. |
| Label | The short text on or next to a control: a button, a tab, a field, a menu item. |
| Title | The heading of a page, a section, a panel, a dialog, a message or a chart. |
| Description | One or more full sentences under a title or a label. |
| Control | An element that the user can operate: a button, a link, a field, a tab, a switch. |
| Series | One set of values in a chart, with one name in the legend. |
| Panel | A box on a page that holds one chart, one table or one group of content. |
| Callout | A box in the page content that shows a message. |
| Toast | A short message that shows at the edge of the screen for some time. |
| Empty state | The content that shows when an area has no data. It has a title, a description and, if possible, an action. |
| Tooltip | Text that shows when the pointer is on an element or the element has focus. It has no controls. |
| Popover | A small box that opens when the user clicks a control. It closes when the user clicks outside it. |
| Flyout | A panel that opens at the side of the page. It can hold long content. |
| Primary button | The filled button for the main action of a view. |
| Secondary button | A button with a light tint and no fill. |
| Empty button | A button with text only: no fill, no tint and no border. |
| Pattern | A fixed combination of components that solves one frequent design problem. A pattern sets the components, the layout, the flow and the text. |


## Core rules

These are the ultimate requirements. They apply to every task, also when you load no module.

| ID | Core rule | Full text |
| --- | --- | --- |
| **CR-1** | All UI text is German (Austria), in sentence case: "Jänner", "Konto anlegen". Do not mix languages. | L-1, L-3 |
| **CR-2** | A button or an action has a verb and a noun: "Regel speichern". Do not use "OK", a verb alone or "Neu anlegen". | V-10, W-3, W-34 |
| **CR-3** | Do not use the words of W-22 to W-34, Latin abbreviations or exclamation marks. Do not write "erfolgreich", "bitte", "einfach". | W-22 to W-34, L-9, L-20 |
| **CR-4** | Do not use color as the only signal. Add text, an icon or a sign. | A-10, PG-11 |
| **CR-5** | An error message tells the problem, the cause if it helps, and what the user can do. Select the error pattern by the type of error. | E-1 to E-4, E-12 to E-14 |
| **CR-6** | Write amounts as "1.234,56 €", negative values with "−" (U+2212), dates as "07.12.2026". Use one shared format function. | F-1, F-2, F-8, F-13 |
| **CR-7** | A chart uses the theme of the chart library. Its title tells the measure, the unit, the period and the split. | D-2, D-7 |
| **CR-8** | One primary button for each group of buttons, at the right end. The save button is "(Objekt) speichern", filled, in the primary color, without an icon. | S-2 to S-9 |
| **CR-9** | A table shows the count, 25 rows by default, and right-aligned amounts. | TB-2, TB-7, PG-4 |
| **CR-10** | Each area that can be empty has an empty state with an action. Content that loads shows a skeleton or a progress bar. | ST-1, ST-4, ST-5 |
| **CR-11** | A flow that writes to the book shows a preview first. Before an action that the user cannot undo, ask for a confirmation. | FL-1, FL-6 |
| **CR-12** | A tooltip has fewer than 40 words. Do not put a definition into a title. | H-5, H-6a |
| **CR-13** | Status colors come from the theme. Text in a status color uses the text tokens. | HS-7, HS-8 |
| **CR-14** | Each chart has an accessible name and a description. Text has a contrast of 4.5:1. The keyboard reaches each control. | D-31, D-33, PG-12 |

## Anti-patterns

These patterns show that the standard was not applied. Each one is a finding in a review.

| ID | Anti-pattern | Instead | Rule |
| --- | --- | --- | --- |
| **AP-1** | Each page starts with a row of identical metric tiles. | Answer the questions of B-1 first. Start with the chart that answers the primary goal. | B-1, B-3 |
| **AP-2** | Red and green are the only signal for plus and minus. | A sign and a text, and color as a second signal. | A-10, F-3 |
| **AP-3** | A pie chart with more than 6 categories of expenses. | Horizontal bars, sorted by value. | C-10, C-7, C-8 |
| **AP-4** | Stacked areas for categories over months. | Stacked bars, or one line for each important category. | C-2a, C-5 |
| **AP-5** | "OK", "Absenden", "Erfolgreich gespeichert!" | "Regel speichern"; toast "Regel gespeichert". | W-33, W-34, L-9 |
| **AP-6** | The account path as label: "Expenses:Food:Groceries". | The short name: "Lebensmittel". | F-12 |
| **AP-7** | Two formats of amounts on one page: "€ 1.234" and "1.234 €". | One shared format function. | F-1, F-13, V-11 |
| **AP-8** | A toast with a list of validation errors. | A summary callout and errors at the fields. | ST-8, E-17 |
| **AP-9** | English text or title case in the German UI: "Total Balance", "Neue Buchung Anlegen". | "Saldo", "Buchung anlegen". | L-1, L-3 |
| **AP-10** | A dialog "Sind Sie sicher?". | A question with context: "Diese Regel löschen?". | FL-2 |
| **AP-11** | A definition in the panel header. | A short title and a question-mark icon with a tooltip. | H-6a |
| **AP-12** | A second primary button in the same group. | One primary button; the others as secondary or empty buttons. | S-9 |
| **AP-13** | A pulled-out or three-dimensional pie slice. | A flat chart in the order of C-14. | C-15 |
| **AP-14** | An empty page with only a sentence. | An empty state with title, description and action. | ST-1 |
| **AP-15** | Colors, fonts or spacing written as fixed values in a component. | Tokens of the theme. | D-2, B-7, HS-7 |

## Budget

The budget limits the complexity of one view. If a view needs more, divide it into an overview
and a detail view.

| ID | Element | Maximum | Rule |
| --- | --- | --- | --- |
| **BU-1** | Series in one chart, without groups | 5 | D-26 |
| **BU-2** | Slices in a pie or donut chart | 6 | C-10 |
| **BU-3** | Values in a sparkline | 12, one series | C-19 |
| **BU-4** | Primary buttons in a group of buttons, primary actions in the page header | 1 | S-9, PG-1 |
| **BU-5** | Metrics in one row | 4 | B-1a |
| **BU-6** | Tabs in one group | 6 | PG-3 |
| **BU-7** | Visible actions in a table row | 2 | PG-10 |
| **BU-8** | Actions in a toast | 2, usually 1 | ST-6 |
| **BU-9** | Words in a tooltip | 39 | H-5 |
| **BU-10** | Lines of hint text under a field | 2 | H-17 |
| **BU-11** | Paragraphs in a popover | 3 | H-9 |

## Load matrix

Always read this file. Then load the modules that the task needs. The UI classes K0 to K3 are in
[`classify.md`](../.claude/skills/feature-design/classify.md).

| Module | Sections | Rules | Load for |
| --- | --- | --- | --- |
| [`text.md`](ui-standard/text.md) | 1 to 5 | V, T, L, W, A | Each task of class K1, K2 or K3 |
| [`numbers.md`](ui-standard/numbers.md) | 17 | F | Amounts, numbers, dates, account names. Also class K1. |
| [`errors.md`](ui-standard/errors.md) | 7, 8 | P, E | Input, import, checks, each error message |
| [`help.md`](ui-standard/help.md) | 6 | H | Forms, new terms, settings, syntax |
| [`flows.md`](ui-standard/flows.md) | 18, 19 | ST, FL | Empty states, loading, toasts, confirmations, flows with steps, periods, filters |
| [`charts.md`](ui-standard/charts.md) | 9, 10 | D, C | Each chart, metric or sparkline |
| [`pages.md`](ui-standard/pages.md) | 11, 12, 13, 20 | B, S, TB, PG | Class K3, each table, each button group, each page header |
| [`status.md`](ui-standard/status.md) | 14, 15 | HS, N | Status, health, severity, checks, trees |
| [`implementation.md`](ui-standard/implementation.md) | 16 | — | Each prototype and each code change in the UI |

Typical combinations:

| Task | Modules |
| --- | --- |
| A message of a command or an MCP tool (K1) | `text`, `numbers`, `errors` |
| A new import flow | `text`, `numbers`, `errors`, `help`, `flows`, `pages`, `implementation` |
| A result list of data checks | `text`, `numbers`, `errors`, `flows`, `pages`, `status`, `implementation` |
| An overview page of an account | `text`, `numbers`, `charts`, `pages`, `flows`, `implementation` |
