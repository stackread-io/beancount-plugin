# Import a Bank Austria export

Put the rows of a Bank Austria "Umsatzliste" (`.xls`) into the book as transactions. The plugin
recognises the file by its content.

## Before you start

- Learn: [Proposal and preview](../learn.md#proposal-and-preview) and
  [Categorisation rules](../learn.md#categorisation-rules).
- A book. Create it with [`/beancount:onboarding`](../reference/commands/onboarding.md).
- The `.xls` file from Bank Austria on your computer.
- Claude proposes the account of the statement. Check it.

## Steps

1. Keep the file name that Bank Austria gives the file. The plugin finds your own IBAN in the
   file name or in the bookings. Then it can tell your own account from the other party of each
   payment.
2. Copy the path of the `.xls` file. The steps are in
   [Copy the path of a file](import-a-bank-statement.md#copy-the-path-of-a-file).
3. Type [`/beancount:ingest`](../reference/commands/ingest.md), a space, and paste the path. Send
   the message:

   ```text
   /beancount:ingest /Users/<you>/Downloads/Umsatzliste.xls
   ```

4. Check the account of the statement that Claude proposes. Tell Claude if it is wrong.
5. Read the preview. Ask Claude which IBAN of yours the plugin found, and where it found it.
6. Select an account for each payee without an account. Change each proposed account that is
   wrong.
7. Agree to the import. Then answer the question about rules.

## Result

Claude shows the id of the change, the number of new transactions and the number of skipped
rows. If the plugin cannot find your own IBAN, it stops the import. The book does not change. Then
give the file its name from Bank Austria again (step 1) and import it again, or ask Claude for help.

Details for the curious:
[`propose_transactions`](../reference/mcp-tools.md#propose_transactions), part "Bank Austria
export".
