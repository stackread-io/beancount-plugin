# Pattern catalog

A pattern is a fixed combination of components that solves one frequent design problem (term of
`dev/design-standard.md`). Each pattern here is a general template: it names the structure, the base
in this repository, examples from other products and the rules. Start each design from a
pattern. If no pattern fits, record a new one here after the decision.

The workflow that uses this catalog: `.claude/skills/feature-design/SKILL.md`.

## Overview

| ID | Pattern | Use for | Base in the code | Seen in (examples) |
| --- | --- | --- | --- | --- |
| PT-0 | Function without a view | Logic, MCP tool, command | `plugin/mcp/beancount_mcp/server.py`, `plugin/commands/` | — |
| PT-1 | Overview page | Account, period, net worth | `src/report/Report.tsx`, `BalanceChart.tsx` | REF-A2 |
| PT-2 | Review list | Proposals, imports, matches | `propose_transactions`, `commit_proposal` | REF-A3, REF-Y2, REF-Y3 |
| PT-3 | Mapping form with preview | Columns of a CSV file | `plugin/mcp/beancount_importers/` | REF-A3, REF-Y1 |
| PT-4 | Planned items with status | Recurring payments, forecast | `src/report/ForecastTab.tsx` | REF-A4, REF-Y5 |
| PT-5 | Rule editor with matches | Categorisation rules | `plugin/mcp/beancount_mcp/rules.py` | REF-A6 |
| PT-6 | Check result and reconciliation | Data checks, balance against the bank | `assess_book`, `bean-check`, `balance` entries | REF-A5, REF-Y4 |

`src/…` paths are in `plugin/report-ui-prototype/` on branch `claude/wonderful-feynman-036dsc`.
The reference IDs are in [`references.md`](references.md). They show where an earlier run saw the
pattern. They are examples, not a model to copy.

## PT-0: Function without a view

- **Structure:** an MCP tool in `server.py`, a command in `plugin/commands/<name>.md` that calls
  it, and the chat answer that Claude writes from the result.
- **Rules:** the messages of the tool and the text of the command are UI text (class K1):
  `text`, `numbers`, `messages`. A tool that changes the book shows the change first and waits for a
  "yes" (server instructions, FL-6).
- **Typical decisions:** Who starts the function (command, scheduled task, other tool)? Does it
  change the book? Which summary does the chat answer give?

## PT-1: Overview page

- **Structure:** page header with title, period (FL-8) and one primary action (PG-1). Row 1: the
  chart that answers the primary goal, full width (B-3, B-4, D-27). Row 2: a card with tabs that
  holds the detail tables (PG-3). Metrics only if they answer a question of B-1 (AP-1, BU-5).
- **Base:** `Report.tsx` (one chart at full width, then one card with tabs; the chart follows the
  tab), `BalanceChart.tsx` (daily balance with forecast, overdraft limit, today), `YearGrid.tsx`.
- **Rules:** `charts`, `pages`, `numbers`, `flows` (empty state, loading).
- **Typical decisions:** primary goal (balance, spending, plan against actual), period and
  horizon, which tabs, metrics yes or no.

## PT-2: Review list

- **Structure:** a table of proposals with status (new, already in the book, skipped) and the
  reason (PG-11). Selection with a check box (TB-1). Bulk action "Buchungen übernehmen" as the
  primary button (TB-4, S-9). A summary line with the counts. After the action: a toast with the
  count and "Rückgängig machen" (ST-6, FL-1).
- **Base:** `propose_transactions` (proposal with duplicate key, `skipped_as_already_imported`),
  `commit_proposal`. In the chat today; a page would be class K3.
- **Rules:** `pages` (TB, PG), `flows` (FL-1, FL-6, ST-6), `numbers`, `messages`.
- **Typical decisions:** Which statuses? What is a duplicate (key, date tolerance)? Does a
  match with a manual entry keep the amount of the bank?

## PT-3: Mapping form with preview

- **Structure:** steps (FL-5): "Datei auswählen", "Spalten zuordnen", "Vorschau prüfen",
  "Buchungen übernehmen". In the mapping, one select field for each target field (date, payee,
  memo, amount or inflow and outflow), and the interpreted value of the first rows next to it
  (FL-7). Options for frequent problems. The preview is PT-2.
- **Base:** `plugin/mcp/beancount_importers/common.py` (CSV, OFX, QFX), `bank_austria.py`.
- **Rules:** `flows`, `help` (hint text H-16, syntax), `messages` (E-17, P-6 to P-8), `numbers`.
- **Typical decisions:** Does the mapping stay for the next import of the same bank? Which date
  formats? One amount column or two?

## PT-4: Planned items with status

- **Structure:** a list of upcoming payments in date order: date, payee, account, amount, status
  (due, overdue, paid, skipped) and the running balance. A control for the horizon. In the chart of
  PT-1: the forecast as a dashed line.
- **Base:** `ForecastTab.tsx`, `Schedule` in `src/data/types.ts`, `custom "schedule"` entries,
  research in `docs/research/plan-forecast-variance.md` (beanahead as model).
- **Rules:** `pages`, `status` (HS for the status), `numbers`, `charts`.
- **Typical decisions:** Tolerance for amount and date when a real transaction matches a planned
  one. Weekend shift. Who creates the schedules (by hand, proposal from history)? Research the
  values for each request; other products use different tolerances.

## PT-5: Rule editor with matches

- **Structure:** a list of rules (pattern, target account, stage). The editor has the conditions
  and the action, and under them the transactions that match now. Bulk action "Regel anwenden".
- **Base:** `rules.py` (`custom "rule"` entries), the tools `add_rule`, `list_rules`,
  `remove_rule`, `history.py` (proposal from history).
- **Rules:** `pages`, `flows` (FL-1 for "Regel löschen"), `help`, `messages`.
- **Typical decisions:** Order and priority of rules. Does the product create rules from the
  behavior of the end user?

## PT-6: Check result and reconciliation

- **Structure:** a list of findings by severity (HS-0 to HS-5): title, account, period, the
  value, and an action that repairs it. At the top, a summary with the count for each severity.
  For a reconciliation: the balance of the bank as input, the difference to the book, until the
  difference is 0.
- **Base:** `assess_book` (gaps, unusual entries), `bean-check`, `balance` entries in the book.
- **Rules:** `status`, `messages` (E-18 for a warning about a different part), `flows` (ST-1 for
  "no findings"), `pages`.
- **Typical decisions:** Which checks? How often, and who starts them (command, scheduled task)?
  Where does the result appear (chat, report)? Which severity for which finding?

## Examples: from a request to patterns

These examples show how a request leads to patterns and to the first question. They are not a
fixed list. Classify each request on its own (`classify.md`).

| Request of the developer | Class | Patterns | First question of the grilling |
| --- | --- | --- | --- |
| "Erstelle einen Import für eine neue Datenquelle" | K1 (new source in the chat) or K3 (import page) | PT-0, PT-3, PT-2 | A new source in the existing flow, or a new view? |
| "Erstelle eine Funktion, die regelmäßig Daten prüft" | K1 or K2 | PT-0, PT-6, PT-4 | Who starts the checks, and where does the result appear? |
| "Erstelle eine Übersicht eines Kontos" | K3, or K2 as a tab of the report | PT-1, PT-4 | Is the primary goal the balance, the upcoming payments or the spending? |
| "Füge eine Seite für die Kategorisierungsregeln hinzu" | K3 | PT-5, PT-2 | Does the end user edit rules, or only check the proposals of the rules? |
