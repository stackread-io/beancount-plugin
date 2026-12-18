# /beancount:ingest

## What it does

`/beancount:ingest` imports a statement, a receipt or a text description into the book as
balanced transactions. The plugin reads a statement file itself: the rows do not go through
Claude, and Claude does not type an amount.

## When to reach for it

Type `/beancount:ingest <file or text>`, or give Claude a statement or a receipt. Use this for
each new statement, receipt or payment that you want in the book. Without an argument, Claude
asks what to import.

| Input | Path |
| --- | --- |
| CSV, OFX, QFX, Bank Austria "Umsatzliste" (`.xls`) | The statement import |
| Photo or PDF of a receipt | The receipt import |
| PDF statement, QIF, JSON, text such as "I paid 54.20 EUR for groceries" | Claude writes the transactions and shows them first |

## Prerequisites

- A book. Create it with [`/beancount:onboarding`](onboarding.md).
- For a statement: the full path of the file, that is, its exact place on your computer. See
  [Copy the path of a file](../../guides/import-a-bank-statement.md#copy-the-path-of-a-file). Claude
  proposes the account of the statement, for example `Assets:Bank:Giro`.

## The statement import

1. The plugin reads the file and makes a proposal. The proposal does not change the book. It
   shows the counts, the date range, the column mapping, the flagged rows and each payee one
   time.
2. Each payee has a proposed account and its source: `rule`, `history`, `ambiguous` or `none`.
   You check the accounts and select an account for the other payees.
3. After you agree, the plugin writes the proposal as one change. Rows that are already in the
   book are skipped.
4. Claude asks one time whether to keep your accounts as rules for the next imports.

If the statement has an IBAN column, the plugin identifies each payee by the IBAN of the
counterparty, not by the name.

## The receipt import

1. The plugin keeps the photo or the PDF file as evidence, outside the book.
2. Claude reads the receipt. The plugin does no OCR.
3. The plugin makes a proposed entry. A value that Claude is not sure of is flagged, not filled
   in.
4. Claude shows you the entry and asks about each flagged value. Then the plugin writes it.

## Common questions

**Does the import copy the statement file into the book?**

No. The plugin reads the file in place, from its full path. Since version 0.3.0, the file stays
where it is. See the [changelog](../../changelog.md).

## It's working if

- Claude shows the id of the change, the number of new transactions and the number of skipped
  rows.
- [`/beancount:status`](status.md) shows the new change in the recent changes.
- Rows that the file could not settle have the flag `!`. The page of
  [`/beancount:report`](report.md) shows them as "Offen" in its list "Journal". The Excel
  workbook lists them on the sheet To check.

## Where it fits

A step of a chain: [`/beancount:onboarding`](onboarding.md) once, then `/beancount:ingest` for each
statement, then [`/beancount:report`](report.md) or [`/beancount:assess`](assess.md) to see the
numbers. To undo an import, use [`/beancount:undo`](undo.md).

Details for the curious (MCP tools):
[`propose_transactions`](../mcp-tools.md#propose_transactions),
[`commit_proposal`](../mcp-tools.md#commit_proposal),
[`stage_receipt`](../mcp-tools.md#stage_receipt),
[`propose_receipt_transaction`](../mcp-tools.md#propose_receipt_transaction).

Concepts: [Beancount does the bookkeeping, not the LLM](../../learn.md#beancount-does-the-bookkeeping-not-the-llm),
[Proposal and preview](../../learn.md#proposal-and-preview).
