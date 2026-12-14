# Create a plan to pay off debts

Get a plan that pays your debts by a month, with the numbers of your book. Then make the plan
the budget of the book.

The plan is arithmetic on the numbers of your book. It is not financial advice. Claude gives no
advice on credit products, refinancing offers, investments or taxes.

## Before you start

- Learn: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)
  and [Proposal and preview](../learn.md#proposal-and-preview).
- A book in which each debt has an account below `Liabilities` with its balance of today.
- At least one complete month of income and expenses in the book. The plan uses the average of
  the last 3 complete months.
- For each debt: the interest rate of a year and the minimum payment of a month. They are on the
  statement or in the contract of the debt.

## Steps

1. Tell Claude the goal in your own words, with or without a date:

   ```text
   Ich will in 2 Jahren schuldenfrei sein.
   ```

   You can also write the goal on a draft of a plan in the app. Then Claude asks its questions
   on the draft, and you answer there. Type
   [`/beancount:inbox`](../reference/commands/inbox.md) in the chat after each message that you
   write on the draft.
2. If the book does not have the interest rate or the minimum payment of a debt, Claude asks for
   them. Give the two values. Claude shows a preview. Confirm it, and Claude writes the values
   into the book.
3. Answer the questions of Claude. Claude asks one question in each message and gives at most 3
   numbered answers. The answer that Claude recommends is first. Answer with the number or in
   your own words. The questions are:
    - Are the debts of the book all debts that you want to pay?
    - Where can extra money come from: the surplus of a month, the amount that you save, or
      expenses that you can lower?
    - Does the plan leave money for expenses that do not come each month, for example a holiday?
    - By which month do you want to pay the debts? Claude asks this only if your goal has no
      date.
4. Read the proposal. It tells the payment of a month, the month of the goal, the extra amount
   and its sources, the debt that the plan pays first, and the interest until the goal. If the
   numbers do not reach your month, the proposal tells the earliest month and is the plan for
   that month.
5. To change the proposal, tell Claude what to change, for example a later month or a different
   source of extra money. Claude calculates again.
6. To make the plan the budget of the book, tell Claude to approve it. Claude shows a preview.
   Confirm it.

## Result

The proposal is a draft of a plan. A draft changes no report and no budget. You can keep more
than one draft.

After the approval, the plan is the budget of the book from the first day of the next month.
The book has one new change for the approval.
[Undo a change](undo-a-change.md) tells how to take it back.

Details for the curious (MCP tools): [`list_debts`](../reference/mcp-tools.md#list_debts),
[`set_debt_data`](../reference/mcp-tools.md#set_debt_data),
[`plan_debt_payoff`](../reference/mcp-tools.md#plan_debt_payoff) with the limits of the
calculation, [`save_plan_proposal`](../reference/mcp-tools.md#save_plan_proposal),
[`approve_plan`](../reference/mcp-tools.md#approve_plan).
