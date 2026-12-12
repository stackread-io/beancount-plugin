# /beancount:assess

## What it does

`/beancount:assess` examines the book and reports the run rate, the categories, the changes,
the unusual entries and the gaps in the data. If the data is not sufficient for a number, the
report says which data is missing. It does not give an estimate.

## When to reach for it

Type `/beancount:assess [focus]`, for example `/beancount:assess groceries`. Use this when you
want to know what the numbers show over several months. For the current numbers, use
[`/beancount:status`](status.md).

## Prerequisites

- A book with transactions of at least one complete month.
- "What changed" needs 2 complete months. The run rate needs 3 complete months.

## The report

| Part | Content |
| --- | --- |
| Window | The first and the last date of the data. Each finding is about this window. |
| Where the money went | The largest categories, with their shares. |
| What changed | The categories that changed most between the last two complete months. |
| Run rate | The average of the complete months, if the data is sufficient. |
| Worth a look | Postings that are large for their account. Such a posting is not an error. |
| Gaps | Missing data, for example transactions without a category. |

Only complete months go into an average. The current month is a separate line.

## It's working if

- The report starts with the window of the data.
- A number that the data cannot support is not shown. The report names the missing data.

## Where it fits

A check for any time, after some months of [`/beancount:ingest`](ingest.md). Repair a gap with
`/beancount:ingest`, then run `/beancount:assess` again.

Details for the curious (MCP tools): [`assess_book`](../mcp-tools.md#assess_book).

Concept: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm).
