# Import a receipt

Put a receipt into the book as a transaction, from a photo or a PDF file.

## Before you start

- Learn: [The role of the LLM: a translator](../learn.md#the-role-of-the-llm-a-translator) and
  [Proposal and preview](../learn.md#proposal-and-preview).
- A book. Create it with [`/beancount:init`](../reference/commands/init.md).
- A photo (JPEG, PNG, WebP, HEIC, HEIF) or a PDF file of the receipt.

## Steps

1. Type [`/beancount:ingest`](../reference/commands/ingest.md) with the full path of the file,
   or attach the photo to your message:

   ```text
   /beancount:ingest /Users/<you>/Pictures/receipt.jpg
   ```

2. Tell Claude which account paid, for example `Liabilities:CreditCard`, if Claude asks.
3. Read the proposed entry. Give the correct value for each flagged value.
4. Agree to the entry. The plugin writes it.

## Result

The book has one new transaction. The plugin keeps the file as evidence outside the book, in
`~/.beancount/receipts/` (see [Location of your data](../learn.md#location-of-your-data)).

What the import does in detail: [`stage_receipt`](../reference/mcp-tools.md#stage_receipt) and
[`propose_receipt_transaction`](../reference/mcp-tools.md#propose_receipt_transaction).
