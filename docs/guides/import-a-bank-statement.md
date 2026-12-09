# Import a bank statement

Put the rows of a bank or card statement into the book as transactions. This guide applies to a
CSV, OFX or QFX file. For the Bank Austria "Umsatzliste", see
[Import a Bank Austria export](import-a-bank-austria-export.md).

## Before you start

- Learn: [Double-entry bookkeeping](../learn.md#double-entry-bookkeeping),
  [Proposal and preview](../learn.md#proposal-and-preview) and
  [Categorisation rules](../learn.md#categorisation-rules).
- A book. Create it with [`/beancount:init`](../reference/commands/init.md).
- The statement file on your computer, and its full path.
- The account of the statement in the book, for example `Assets:Bank:Checking`.

## Steps

1. Type [`/beancount:ingest`](../reference/commands/ingest.md) with the full path of the file:

   ```text
   /beancount:ingest /Users/<you>/Downloads/statement-2026-11.csv
   ```

2. Give the account of the statement when Claude asks for it.
3. Read the preview: the counts, the date range, the flagged rows and each payee with its
   proposed account.
4. Select an account for each payee without an account. Change each proposed account that is
   wrong.
5. Agree to the import. The plugin writes the transactions as one commit.
6. Answer the question about rules. Agree if the same payees come again in the next statements.

## Result

Claude shows the commit id, the number of new transactions and the number of skipped rows. Rows
that are already in the book are skipped. Thus, you can import an overlapping statement.

[`/beancount:status`](../reference/commands/status.md) shows the new commit in the recent
changes. If the import was wrong, see [Undo a change](undo-a-change.md).

What the import does in detail:
[`propose_transactions`](../reference/mcp-tools.md#propose_transactions) and
[`commit_proposal`](../reference/mcp-tools.md#commit_proposal).
