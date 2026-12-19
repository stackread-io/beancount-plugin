# Design standard for prototypes and designs

This standard is mandatory. It applies to the design of every prototype and every view of this
repository: controls, layout, tables, charts, states, flows and error prevention. The text in a
view follows the [language standard](language-standard.md). Most tasks of UI class K2 and K3
need both standards (see
[`.claude/skills/develop/classify.md`](../.claude/skills/develop/classify.md)).

The reader is an agent (Claude, Codex or a similar tool) or a person. The text uses ASD-STE100
(Simplified Technical English).

The standard has two parts:

- **This file.** It has the rules for all design tasks: how to use the standard, the terms, the
  core rules, the anti-patterns, the budget and the load matrix. Always read all of this file.
- **The modules** in [`dev/design-standard/`](design-standard/). Each module has the full text of
  a group of rules. Load the modules that the load matrix names for the task.

## 0. How to use this standard

- Read this file before you design or change a view.
- Before you design, plan, build or review with an EUI component, read its page on
  `eui.elastic.co/docs` (CR-15). The page of each component is in section 21 of
  [`components.md`](design-standard/components.md), the page of each chart component in section 22
  of [`components-charts.md`](design-standard/components-charts.md), the page of each chat
  component in section 23 of [`components-chat.md`](design-standard/components-chat.md) (IM-1).
- Load the modules that the [load matrix](#load-matrix) names for the task. In the plan, list the
  modules that you loaded.
- Apply each rule that is applicable to the element.
- Each rule has an identifier, for example `S-9`. Give the identifier when you refer to a rule in
  a plan, a review or a commit message. The identifiers are unique across the design standard and
  the language standard. The prefix `IM` is for the rules of the implementation (section 16).
- "Must" and "do not" are mandatory. "Prefer" is the default: do not use the alternative without
  a reason.
- If a rule is in conflict with an explicit instruction from the developer, obey the developer.
  Record the conflict in the plan.
- The full text of a rule in a module is the reference. A core rule in this file is a short form.
  If the two do not agree, the module is correct. Report the difference.
- Run `python3 tools/check_ui_standard.py <files>` on each changed UI file. Each finding gives the
  rule and the repair.

### Terms

The terms for text (UI text, label, title, description) are in the
[language standard](language-standard.md#terms).

| Term | Meaning in this standard |
| --- | --- |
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

These are the ultimate requirements for design. They apply to every design task, also when you
load no module. The core rules for text (CR-1, CR-2, CR-3, CR-5, CR-6, CR-12) are in the
[language standard](language-standard.md#core-rules).

| ID | Core rule | Full text |
| --- | --- | --- |
| **CR-4** | Do not use color as the only signal. Add text, an icon or a sign. | A-10, PG-11 |
| **CR-7** | A chart uses the theme of the chart library. Its title tells the measure, the unit, the period and the split. | D-2, D-7 |
| **CR-8** | One primary button for each group of buttons, at the right end. The save button is "(Objekt) speichern", filled, in the primary color, without an icon. | S-2 to S-9 |
| **CR-9** | A table shows the count, 25 rows by default, and right-aligned amounts. A grid of categories × periods shows all rows (PG-13). Each table of a page or a tab has the search toolbar. | TB-2, TB-7, TB-13, PG-4, PG-13 |
| **CR-10** | Each area that can be empty has an empty state with an action. If only the chat can do the action, the description tells what to do in the chat. Content that loads shows a skeleton or a progress bar. | ST-1, ST-2, ST-4, ST-5, HS-10 |
| **CR-11** | A flow that writes to the book shows a preview first. Before an action that the user cannot undo, ask for a confirmation. | FL-1, FL-6, FL-10 |
| **CR-13** | Status colors come from the theme. Text in a status color uses the text tokens. | HS-7, HS-8, HS-9 |
| **CR-14** | Each chart has an accessible name and a description. Text has a contrast of 4.5:1 in each display mode. The keyboard reaches each control. | D-31, D-33, PG-12, PG-14 |
| **CR-15** | Read the EUI page of each component before you design, plan, build or review with it. Use the props of its examples. | IM-1 |
| **CR-16** | Use EUI and Elastic Charts components, props and utility classes for layout, spacing, font and color. Write custom CSS only for a recorded exception. | IM-2 |
| **CR-17** | Headings use one scale: page 30 px, section 24 px, panel 16 px, sub-heading 14 px. A heading is never larger than the heading of its container. | PG-16 to PG-22 |

## Anti-patterns

These patterns show that the standard was not applied. Each one is a finding in a review. The
anti-patterns for text (AP-5, AP-6, AP-7, AP-9, AP-11) are in the
[language standard](language-standard.md#anti-patterns).

| ID | Anti-pattern | Instead | Rule |
| --- | --- | --- | --- |
| **AP-1** | Each page starts with a row of identical metric tiles. | Answer the questions of B-1 first. Start with the chart that answers the primary goal. | B-1, B-3 |
| **AP-2** | Red and green are the only signal for plus and minus. | A sign and a text, and color as a second signal. | A-10, F-3 |
| **AP-3** | A pie chart with more than 6 categories of expenses. | Horizontal bars, sorted by value. | C-10, C-7, C-8 |
| **AP-4** | Stacked areas for categories over months. | Stacked bars, or one line for each important category. | C-2a, C-5 |
| **AP-8** | A toast with a list of validation errors. | A summary callout and errors at the fields. | ST-8, E-17 |
| **AP-10** | A dialog "Sind Sie sicher?". | A question with context: "Diese Regel löschen?". | FL-2 |
| **AP-12** | A second primary button in the same group. | One primary button; the others as secondary or empty buttons. | S-9 |
| **AP-13** | A pulled-out or three-dimensional pie slice. | A flat chart in the order of C-14. | C-15 |
| **AP-14** | An empty page with only a sentence. | An empty state with title, description and action. | ST-1 |
| **AP-15** | Colors, fonts or spacing written as fixed values in a component. | Tokens of the theme. | D-2, B-7, HS-7 |
| **AP-16** | An inline `style`, an emotion `css` prop or a CSS grid for layout, spacing, font or color, without a marker. | The EUI component and its prop, or an EUI utility class. A recorded exception (IM-2). | IM-2, CR-16 |

## Budget

The budget limits the complexity of one view. If a view needs more, divide it into an overview
and a detail view. The budget for text (BU-9 to BU-11) is in the
[language standard](language-standard.md#budget).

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

## Load matrix

Always read this file. Then load the modules that the task needs. The UI classes K0 to K3 are in
[`classify.md`](../.claude/skills/develop/classify.md). Load the modules of the language standard
from its own load matrix.

| Module | Sections | Rules | Load for |
| --- | --- | --- | --- |
| [`pages.md`](design-standard/pages.md) | 11, 12, 13, 20 | B, S, TB, PG | Class K3, each table, each button group, each page header, each heading |
| [`charts.md`](design-standard/charts.md) | 9, 10 | D, C | Each chart, metric or sparkline |
| [`flows.md`](design-standard/flows.md) | 18, 19 | ST, FL | Empty states, loading, toasts, confirmations, flows with steps, periods, filters |
| [`prevention.md`](design-standard/prevention.md) | 7 | P | Input, import, forms, checks |
| [`status.md`](design-standard/status.md) | 14, 15 | HS, N | Status, health, severity, checks, data that changes outside the page, trees |
| [`implementation.md`](design-standard/implementation.md) | 16 | IM | Each prototype and each code change in the UI |
| [`components.md`](design-standard/components.md) | 21 | none | Each prototype and each code change in the UI |
| [`components-charts.md`](design-standard/components-charts.md) | 22 | none | Each chart, metric or sparkline in a prototype or in the code of the UI |
| [`components-chat.md`](design-standard/components-chat.md) | 23 | none | Each chat with Claude (PT-14) in a prototype or in the code of the UI |

Typical combinations (modules of the language standard in brackets):

| Task | Modules |
| --- | --- |
| A message of a command or an MCP tool (K1) | none (`text`, `numbers`, `messages`) |
| A new import flow | `prevention`, `flows`, `pages`, `implementation`, `components` (`text`, `numbers`, `messages`, `help`) |
| A result list of data checks | `prevention`, `flows`, `pages`, `status`, `implementation`, `components` (`text`, `numbers`, `messages`) |
| An overview page of an account | `charts`, `pages`, `flows`, `implementation`, `components`, `components-charts` (`text`, `numbers`) |
