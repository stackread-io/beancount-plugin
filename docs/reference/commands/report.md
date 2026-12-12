# /beancount:report

## What it does

`/beancount:report` makes an HTML report, an Excel workbook or the two from the book. The income
statement covers the period only, by default the year to date. The balance sheet is cumulative.

## When to reach for it

Type `/beancount:report [html | excel | both] [as-of] [period-start]`. Use this when you want a
document of the numbers to read, print or keep. For a short answer in the chat, use
[`/beancount:status`](status.md).

| Argument | Meaning | Default |
| --- | --- | --- |
| Format | `html`, `excel` (or `xlsx`) or `both` | `both` |
| `as-of` | The date of the balance sheet, `YYYY-MM-DD` | Today |
| `period-start` | The first day of the income statement, `YYYY-MM-DD` | 1 January of the year of `as-of` |

## Prerequisites

- A book with transactions. Import them with [`/beancount:ingest`](ingest.md).

## The report

| Format | Content |
| --- | --- |
| HTML | One page: balance sheet, income statement and transactions. The file has no external parts. |
| Excel | Four sheets: Balance sheet, Income statement, Transactions and To check. To check has the entries with the flag `!`. |

The plugin writes the files to `<book>/reports/`. See
[Location of your data](../../learn.md#location-of-your-data).

The balance sheet shows the profit of the earlier years as an Equity row "Retained earnings
(before <period start>)". An amount without a price in the currency of the book is listed as
"not converted". It is in no total.

## It's working if

- Claude shows the path of each file, for example `<book>/reports/report-latest.html`.
- Claude gives the net worth and the net income of the period.
- The net worth in the report is the same as in [`/beancount:status`](status.md).

## Where it fits

A command for any time, usually after [`/beancount:ingest`](ingest.md). For the trends and the
unusual entries, use [`/beancount:assess`](assess.md).

Details for the curious (MCP tools): [`book_status`](../mcp-tools.md#book_status),
[`generate_report`](../mcp-tools.md#generate_report).

Concept: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm).
