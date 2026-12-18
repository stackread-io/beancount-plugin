# /beancount:report

## What it does

`/beancount:report` opens the page "Haushaltsbuch" with your book in the browser of your
computer. With the argument `excel`, it makes an Excel workbook instead. The balance sheet and the
income statement are only in the Excel workbook, not on the page.

## When to reach for it

Type `/beancount:report` to open the page, or `/beancount:report excel [as-of] [period-start]`
to make the workbook. Use the page to browse the book. Use the workbook when you want a document
of the numbers to print or keep. For a short answer in the chat, use
[`/beancount:status`](status.md).

| Argument | Meaning | Default |
| --- | --- | --- |
| `excel` (or `xlsx`) | Make the Excel workbook. | Not set: open the page |
| `as-of` | Workbook only: the date of the balance sheet, `YYYY-MM-DD` | Today |
| `period-start` | Workbook only: the first day of the income statement, `YYYY-MM-DD` | 1 January of the year of `as-of` |

## Prerequisites

- A book with transactions. Import them with [`/beancount:ingest`](ingest.md).
- For the page: a browser on the computer that runs the Claude desktop app.

## The page

The page has the budget overview "Übersicht", the key figures "Kennzahlen", the report
"Jahresbericht", the accounts with their balances "Kontenplan", the list of all entries
"Journal", the events "Ereignisse", the list "Regeln", the page "Allgemein" and the list
"Daueraufträge" of your book. See
[The page in the browser](../../learn.md#the-page-in-the-browser).

- The page reads the book. To change the book, use the chat. In the section "Plan", you can
  write a message for Claude, approve a draft and undo the approval: see
  [The page in the browser](../../learn.md#the-page-in-the-browser).
- The page shows a change of the book after some seconds. You do not load it again.
- The page works while the Claude desktop app runs. After that, it shows the message
  "Die Verbindung zum Buch ist unterbrochen". Then type `/beancount:report` again.
- If the browser does not open, Claude gives you an address to open. The address works one time,
  for 10 minutes, on your computer only.

## The workbook

The workbook has four sheets: Balance sheet, Income statement, Transactions and To check. To
check has the entries with the flag `!`.

The plugin writes the file to `<book>/reports/`. See
[Location of your data](../../learn.md#location-of-your-data).

The income statement covers the period only, by default the year to date. The balance sheet is
cumulative. It shows the profit of the earlier years as an Equity row "Retained earnings
(before <period start>)". An amount without a price in the currency of the book is listed as
"not converted". It is in no total.

## Common questions

**Where is the HTML report?**

The plugin does not make an HTML file any more. `/beancount:report` opens the page in the browser
instead. For the balance sheet and the income statement, type `/beancount:report excel`. An HTML
file that you made before stays in `<book>/reports/`.

## It's working if

- The page: the browser shows the page "Haushaltsbuch", and Claude writes "Die Seite ist im
  Browser offen" with the name of your book.
- The workbook: Claude shows the path of the file, for example
  `<book>/reports/report-latest.xlsx`, and gives the net worth and the net income of the period.
- The net worth in the workbook is the same as in [`/beancount:status`](status.md).

## Where it fits

A command for any time, usually after [`/beancount:ingest`](ingest.md). For the trends and the
unusual entries, use [`/beancount:assess`](assess.md).

Details for the curious (MCP tools): [`book_status`](../mcp-tools.md#book_status),
[`open_ui`](../mcp-tools.md#open_ui), [`generate_report`](../mcp-tools.md#generate_report).

Concept: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm).
