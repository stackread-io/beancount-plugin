# Import a receipt

Put a receipt into the book as a transaction, from a photo or a PDF file.

## Before you start

- Learn: [The role of the LLM: a translator](../learn.md#the-role-of-the-llm-a-translator) and
  [Proposal and preview](../learn.md#proposal-and-preview).
- A book. Create it with [`/beancount:onboarding`](../reference/commands/onboarding.md).
- A photo (JPEG, PNG, WebP, HEIC, HEIF) or a PDF file of the receipt.

## Steps

1. Give Claude the receipt in one of two ways:
   - Attach the photo to your message and type
     [`/beancount:ingest`](../reference/commands/ingest.md).
   - Copy the path of the file (see
     [Copy the path of a file](import-a-bank-statement.md#copy-the-path-of-a-file)). Type
     `/beancount:ingest`, a space, and paste the path:

     ```text
     /beancount:ingest /Users/<you>/Pictures/receipt.jpg
     ```

2. If Claude asks which account paid, tell it in your own words, for example "my credit card".
   Check the account that Claude proposes.
3. Read the proposed entry. Give the correct value for each flagged value.
4. Agree to the entry. The plugin writes it.

## Result

The book has one new transaction. The plugin keeps the file as evidence outside the book (see
[Location of your data](../learn.md#location-of-your-data)).

Details for the curious: [`stage_receipt`](../reference/mcp-tools.md#stage_receipt) and
[`propose_receipt_transaction`](../reference/mcp-tools.md#propose_receipt_transaction).
