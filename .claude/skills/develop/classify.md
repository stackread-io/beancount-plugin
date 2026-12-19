# Step 1: Classify the UI impact

The UI class controls the path through the workflow `develop` and the modules of the
[design standard](../../../dev/design-standard.md) and the
[language standard](../../../dev/language-standard.md) that you load. Classify each change: also a
fix, a refactoring and a change of the docs.

## Surfaces of this repository

The end user sees the product on these surfaces:

| Surface | Where | Example |
| --- | --- | --- |
| Chat answer | The text that Claude writes after a command (`plugin/commands/*.md`) or after an MCP tool | Result of `/beancount:status` |
| Tool message | Strings that an MCP tool returns, mostly errors and summaries (`plugin/mcp/beancount_mcp/*.py`) | "The book has no transactions yet." |
| Excel workbook | `plugin/mcp/beancount_mcp/reporting.py`, `theme.py` | `/beancount:report excel`: sheet names, column titles |
| Report UI | `plugin/ui/`: the app "Haushaltsbuch" with the page "Jahresbericht" (ADR [0073](../../../dev/adr/0073-report-in-plugin-ui.md)). The tool `open_ui` serves it to the browser of the end user (`/beancount:report`, ADR [0011](../../../dev/adr/0011-browser-ui-on-the-mcp-server.md)). | Tabs "Ausgaben", "Prognose" |

## Test

Answer the questions in this order. The first "yes" sets the class.

1. Does the task add a new page, a new view or a new top-level tab? → **K3**
2. Does the task add an element to an existing view: a panel, a chart, a table, a column, a
   control, a dialog, a step of a flow? → **K2**
3. Does the task change only text that the end user reads: a chat answer, a tool message, a title
   in the report or the workbook? → **K1**
4. None of these → **K0**

## Classes

| Class | Meaning | Step 2 of `develop` | Modules (in addition to the two cores) |
| --- | --- | --- | --- |
| K0 | No visible change. Example: a new parser inside `importing.py` that keeps all messages. | Grilling (`grilling.md`). No design phase. | — |
| K1 | Only text changes. | `feature-design` steps 2–5, 7, 8. No prototype. | Language: `text`, `numbers`, `messages` |
| K2 | A new element in an existing view. | `feature-design` steps 2–8. Prototype in the existing page (sub-shape A). | Language: `text`, `numbers`. Design: the modules of the element |
| K3 | A new view or page. | `feature-design` steps 2–8. Prototype with up to 3 variants. | The modules of both load matrices for the page |

After step 2, each class continues with steps 3 to 14 of `develop`: spec, tickets, release, AFK
run, spec PR, review, merge.

## A function with logic and UI

Many functions have logic without UI and a smaller UI part. Example: "a function that runs
regular data checks" has a scheduler and checks (no UI) and a result list (UI). Classify by the
largest visible part. Write the logic part as pattern PT-0 into the plan. Prototype the logic only
if a question about the logic is open (see `feature-design/prototype.md`, logic branch).

## Examples

These examples show how the test works. They are not a fixed list: classify each request on its
own. The same wording can give different classes; ask the developer when the request does not
tell which surface changes.

| Request of the developer | Class | Reason |
| --- | --- | --- |
| "Mach den Parser für Kontoauszüge schneller" | K0 | Nothing visible changes. |
| "Erstelle einen Importer für eine neue Bank" (same flow) | K1 | `/beancount:ingest` stays; only the messages and the summary change. |
| "Verbessere die Fehlermeldungen von `add_transactions`" | K1 | Tool messages are UI text. |
| "Erstelle eine Funktion, die regelmäßig Daten prüft" | K1 or K2 | The checks are PT-0. The result is a chat answer (K1) or a panel in the report (K2). |
| "Füge in der Ausgabentabelle eine Spalte für das Vorjahr hinzu" | K2 | A column in an existing view. |
| "Erstelle eine Übersicht eines Kontos" | K3, or K2 as a tab of the report | A new view with chart, upcoming payments and transactions. |
| "Baue eine Seite für den Import mit Vorschau" | K3 | A new page with mapping, preview and confirmation. |
