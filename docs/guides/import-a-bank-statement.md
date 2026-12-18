# Import a bank statement

Put the rows of a bank or card statement into the book as transactions. This guide applies to a
CSV, OFX or QFX file. For the Bank Austria "Umsatzliste", see
[Import a Bank Austria export](import-a-bank-austria-export.md).

## Before you start

- Learn: [Double-entry bookkeeping](../learn.md#double-entry-bookkeeping),
  [Proposal and preview](../learn.md#proposal-and-preview) and
  [Categorisation rules](../learn.md#categorisation-rules).
- A book. Create it with [`/beancount:onboarding`](../reference/commands/onboarding.md).
- The statement file on your computer. Save it from the website of your bank, for example in
  your `Downloads` folder.
- Claude proposes the account of the statement. Check it.

## Steps

1. Copy the path of the statement file (see [Copy the path of a file](#copy-the-path-of-a-file)).
2. Type [`/beancount:ingest`](../reference/commands/ingest.md), a space, and paste the path. Send
   the message:

   ```text
   /beancount:ingest /Users/<you>/Downloads/statement-2026-11.csv
   ```

3. Check the account of the statement that Claude proposes. Tell Claude if it is wrong.
4. Read the preview: the counts, the date range, the flagged rows and each payee with its
   proposed account.
5. Select an account for each payee without an account. Change each proposed account that is
   wrong.
6. Agree to the import. The plugin writes the transactions as one change.
7. Answer the question about rules. Agree if the same payees come again in the next statements.

## Result

Claude shows the id of the change, the number of new transactions and the number of skipped
rows. Rows that are already in the book are skipped. Thus, you can import an overlapping
statement.

[`/beancount:status`](../reference/commands/status.md) shows the new change in the list of recent
changes. If the import was wrong, see [Undo a change](undo-a-change.md).

## Copy the path of a file

The plugin needs the full path of a file or a folder: the folders and the name. Copy it from
Finder or File Explorer.

On macOS:

1. Open Finder and find the file.
2. Right-click the file.
3. Hold the Option key.
4. Select "Copy … as Pathname".

On Windows:

1. Open File Explorer and find the file.
2. Right-click the file. On Windows 11, select "Show more options" if you do not see the next
   item.
3. Select "Copy as path". The path has quotes around it. Delete the quote at the start and at
   the end.

Then paste the path into your message after the command and a space, for example after
`/beancount:ingest`.

Details for the curious: [`propose_transactions`](../reference/mcp-tools.md#propose_transactions)
and [`commit_proposal`](../reference/mcp-tools.md#commit_proposal).
