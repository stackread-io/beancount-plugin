# Step 1: Classify the UI impact

The UI class controls which steps run and which modules of the UI standard you load.

## Surfaces of this repository

The user sees the product on these surfaces:

| Surface | Where | Example |
| --- | --- | --- |
| Chat answer | The text that Claude writes after a command (`plugin/commands/*.md`) or after an MCP tool | Result of `/beancount:status` |
| Tool message | Strings that an MCP tool returns, mostly errors and summaries (`plugin/mcp/beancount_mcp/*.py`) | "The book has no transactions yet." |
| HTML report | `plugin/mcp/beancount_mcp/reporting.py`, `charts.py`, `theme.py` | `/beancount:report html` |
| Excel workbook | `reporting.py` | Sheet names, column titles |
| Report UI prototype | `plugin/report-ui-prototype/` (branch `claude/wonderful-feynman-036dsc`) | Tabs "Ausgaben", "Prognose" |

## Test

Answer the questions in this order. The first "yes" sets the class.

1. Does the task add a new page, a new view or a new top-level tab? → **K3**
2. Does the task add an element to an existing view: a panel, a chart, a table, a column, a
   control, a dialog, a step of a flow? → **K2**
3. Does the task change only text that the user reads: a chat answer, a tool message, a title in
   the report or the workbook? → **K1**
4. None of these → **K0**

## Classes

| Class | Meaning | Steps | Modules (in addition to the core) |
| --- | --- | --- | --- |
| K0 | No visible change. Example: a new parser inside `importing.py` that keeps all messages. | Stop. Follow `CLAUDE.md`. | — |
| K1 | Only text changes. | 1–5, 7–9. No prototype. | `text`, `numbers`, `errors` |
| K2 | A new element in an existing view. | 1–9. Prototype in the existing page (sub-shape A). | `text`, `numbers` and the modules of the element |
| K3 | A new view or page. | 1–9. Prototype with up to 3 variants. | The modules of the load matrix for the page |

## A function with logic and UI

Many functions have logic without UI and a smaller UI part. Example: "a function that runs
regular data checks" has a scheduler and checks (no UI) and a result list (UI). Classify by the
largest visible part. Write the logic part as pattern PT-0 into the plan. Prototype the logic only
if a question about the logic is open (see `prototype.md`, logic branch).

## Examples

| Request | Class | Reason |
| --- | --- | --- |
| "Erstelle eine Funktion für das Importieren von Daten" (a new bank format, same flow) | K1 | `/beancount:ingest` stays; only the messages and the summary change. |
| "Erstelle eine Funktion für das Importieren von Daten" (an import page) | K3 | A new page with mapping, preview and confirmation. |
| "Erstelle eine Funktion, die regelmäßige Daten-Checks ausführt" | K1 or K2 | The checks are PT-0. The result is a chat answer (K1) or a new panel in the report (K2). |
| "Erstelle eine Übersicht des Girokontos" | K3, or K2 as a tab of the report | A new view with chart, upcoming payments and transactions. |
