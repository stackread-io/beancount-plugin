# Import a Bank Austria export

Put the rows of a Bank Austria "Umsatzliste" (`.xls`) into the book as transactions. The plugin
recognises the file by its content.

## Before you start

- Learn: [Proposal and preview](../learn.md#proposal-and-preview) and
  [Categorisation rules](../learn.md#categorisation-rules).
- A book. Create it with [`/beancount:init`](../reference/commands/init.md).
- The `.xls` file from Bank Austria on your computer, and its full path.
- The account of the statement in the book, for example `Assets:Bank:Checking`.

## Steps

1. Optional: add your IBAN as `iban:` metadata to the `open` entry of the account. This is the
   best source of your own IBAN for the plugin. The format is in the entry of
   [`propose_transactions`](../reference/mcp-tools.md#propose_transactions), part "Bank Austria
   export".
2. Type [`/beancount:ingest`](../reference/commands/ingest.md) with the full path of the file:

   ```text
   /beancount:ingest /Users/<you>/Downloads/Umsatzliste.xls
   ```

3. Give the account of the statement when Claude asks for it.
4. Read the preview. Check the own IBAN that the plugin found, and where it found it.
5. Select an account for each payee without an account. Change each proposed account that is
   wrong.
6. Agree to the import. Then answer the question about rules.

## Result

Claude shows the commit id, the number of new transactions and the number of skipped rows. Each
transaction has the IBAN of the counterparty as `counterparty-iban` metadata.

If the plugin cannot find your own IBAN, it stops the import. The book does not change. Add the
IBAN as in step 1, then start again.
