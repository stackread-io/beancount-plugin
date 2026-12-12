# Import a Bank Austria export

Put the rows of a Bank Austria "Umsatzliste" (`.xls`) into the book as transactions. The plugin
recognises the file by its content.

## Before you start

- Learn: [Proposal and preview](../learn.md#proposal-and-preview) and
  [Categorisation rules](../learn.md#categorisation-rules).
- A book. Create it with [`/beancount:init`](../reference/commands/init.md).
- The `.xls` file from Bank Austria on your computer.
- Claude proposes the account of the statement. Check it.

## Steps

1. Optional: tell Claude your IBAN, for example "My IBAN for the checking account is AT…". Claude
   shows you how to add it to the account in the book. Then the plugin can tell your own account
   from the other party of each payment.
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

Claude shows the number of the change, the number of new transactions and the number of skipped
rows. If the plugin cannot find your own IBAN, it stops the import. The book does not change. Then
tell Claude your IBAN (step 1) and import the file again.

Details for the curious: [`propose_transactions`](../reference/mcp-tools.md#propose_transactions), part "Bank Austria export".
