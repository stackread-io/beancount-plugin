# Record a payment in your own words

Put a payment into the book from a sentence, without a statement or a receipt.

## Before you start

- Learn: [The role of the LLM: a translator](../learn.md#the-role-of-the-llm-a-translator) and
  [Proposal and preview](../learn.md#proposal-and-preview).
- A book. Create it with [`/beancount:onboarding`](../reference/commands/onboarding.md).

## Steps

1. Type [`/beancount:ingest`](../reference/commands/ingest.md), a space, and the payment in your
   own words. Send the message:

   ```text
   /beancount:ingest I paid 54.20 EUR for groceries at BILLA today with my debit card
   ```

2. Read the transaction that Claude shows. Check the date, the amount and the two accounts.
3. Agree to the transaction, or tell Claude what to change.

## Result

The book has one new transaction. If an account is not open, Claude asks you before it opens the
account. Beancount checks the transaction before the plugin writes it.

Details for the curious: [`add_transactions`](../reference/mcp-tools.md#add_transactions).
