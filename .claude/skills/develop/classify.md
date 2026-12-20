# Step 1: Classify the UI impact

The UI class controls the path through the workflow `develop` and the modules of the standards
that you load. The standards and the surfaces of the end user are in
[`.claude/workflow/config.md`](../../workflow/config.md). Classify each change: also a fix, a
refactoring and a change of the docs.

When the config names no surface, each change is class K0.

## Surfaces

A surface is a place where the end user sees the product, for example a chat answer, a message
of a tool, an exported file or a page of an app. The config lists the surfaces of this repository
with their paths.

## Test

Answer the questions in this order. The first "yes" sets the class.

1. Does the task add a new page, a new view or a new top-level tab? → **K3**
2. Does the task add an element to an existing view: a panel, a chart, a table, a column, a
   control, a dialog, a step of a flow? → **K2**
3. Does the task change only text that the end user reads on a surface: a chat answer, a message,
   a title? → **K1**
4. None of these → **K0**

## Classes

| Class | Meaning | Step 2 of `develop` | Modules of the standards |
| --- | --- | --- | --- |
| K0 | No visible change. Example: a faster parser that keeps all messages. | Grilling (skill [`grilling`](../grilling/SKILL.md)). No design phase. | — |
| K1 | Only text changes. | `feature-design` steps 2–5, 7, 8. No prototype. | The text modules of the language standard |
| K2 | A new element in an existing view. | `feature-design` steps 2–8. Prototype in the existing page. | Text modules, and the design modules of the element |
| K3 | A new view or page. | `feature-design` steps 2–8. Prototype with up to 3 variants. | The modules of both standards for the page |

After step 2, a K0 or K1 change that fits into one session and touches no area of an open spec
takes the fast lane ([`SKILL.md`](SKILL.md#lanes)). Each other change continues with steps 3 to
14: spec, tickets, release, AFK run, spec PR, review, merge.

## A function with logic and UI

Many functions have logic without UI and a smaller UI part. Example: "a function that runs
regular data checks" has a scheduler and checks (no UI) and a result list (UI). Classify by the
largest visible part. Write the logic part as pattern PT-0 into the plan. Prototype the logic only
if a question about the logic is open (see `feature-design/prototype.md`, logic branch).

## Examples

These examples show how the test works. They are not a fixed list: classify each request on its
own. Ask the developer when the request does not tell which surface changes.

| Request of the developer | Class | Reason |
| --- | --- | --- |
| "Mach den Parser schneller" | K0 | Nothing visible changes. |
| "Korrigiere einen Tippfehler in README.md" | K0 | A docs-only change. The README is not a surface of the product. |
| "Verbessere die Fehlermeldungen des Imports" | K1 | Messages are UI text. |
| "Erstelle eine Funktion, die regelmäßig Daten prüft" | K1 or K2 | The checks are PT-0. The result is a chat answer (K1) or a panel (K2). |
| "Füge in der Tabelle eine Spalte für das Vorjahr hinzu" | K2 | A column in an existing view. |
| "Baue eine Seite für den Import mit Vorschau" | K3 | A new page with mapping, preview and confirmation. |
