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

   You can also write the goal in the app. Then Claude asks its questions on a draft of a plan,
   and you answer there: [Write the goal in the app](#write-the-goal-in-the-app).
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
   Confirm it. You can also approve the draft in the app:
   [Approve the plan in the app](#approve-the-plan-in-the-app).

## Write the goal in the app

The page "Haushaltsbuch" cannot start Claude. Each message that you write in the page waits
until you send one prepared message in the Claude desktop app.

1. Type [`/beancount:report`](../reference/commands/report.md) in the chat. The browser opens
   the page.
2. Select **Plan** > **Neuer Plan** in the menu.
3. Write the goal into the field **Ziel**. To start from an example, select one in
   **Beispiel (optional)** and change its text.
4. Select **Plan erstellen**. The page stores the goal on a new draft and opens the page of the
   draft. The draft has the state "Wartet auf Claude". Your browser asks if it can open the
   Claude desktop app: allow it.
5. The Claude desktop app shows a new chat with the prepared message. Send it. If the app did
   not open, select **Chat öffnen** on the draft. If that does not work, select
   **Nachricht kopieren** and paste the message into a chat of the Claude desktop app.
6. Go back to the page. After some seconds, the draft shows the question of Claude, with at
   most 3 numbered answers.
7. Select **Antwort 1 senden** for the first answer, or the button of a different answer. To
   answer in your own words, write into the field **Antwort** and select **Antwort senden**.
8. Send the prepared message again: do step 5 after each message that you write on the draft.
9. Repeat steps 6 to 8 until the draft has the state "Vorschlag liegt vor". To change the
   proposal, write into the field **Nachricht**, select **Nachricht senden** and do step 5.

The prepared message has the command [`/beancount:inbox`](../reference/commands/inbox.md). Its
page tells what Claude does with your messages.

## Approve the plan in the app

The page of a draft with the state "Vorschlag liegt vor" is the preview of the plan: the chart
and the tables show what the approval writes.

1. Open the page of the draft: select its name in the menu, below **Plan**.
2. Select **Plan freigeben**. The page "Aktiver Plan" opens and shows the message
   "Plan freigegeben". The draft is gone from the menu.
3. To take the approval back at once, select **Rückgängig machen** in the message.

The page **Plan** > **Aktiver Plan** shows the plan: the goal, the date of the approval, the
chart and the tables. To take the approval back later, select **Freigabe rückgängig machen**
on this page.

To delete a draft that you do not need, select **Entwurf löschen** on its page, then
**Entwurf löschen** in the dialog. Your budget does not change. A deleted draft does not come
back.

## Result

The proposal is a draft of a plan. A draft changes no report and no budget. You can keep more
than one draft.

After the approval, the plan is the budget of the book from the first day of the next month.
The book has one new change for the approval. **Freigabe rückgängig machen** on the page
"Aktiver Plan" takes it back. In the chat, [Undo a change](undo-a-change.md) tells how. An undo
does not bring the draft back.

Details for the curious (MCP tools): [`list_debts`](../reference/mcp-tools.md#list_debts),
[`set_debt_data`](../reference/mcp-tools.md#set_debt_data),
[`plan_debt_payoff`](../reference/mcp-tools.md#plan_debt_payoff) with the limits of the
calculation, [`save_plan_proposal`](../reference/mcp-tools.md#save_plan_proposal),
[`approve_plan`](../reference/mcp-tools.md#approve_plan),
[`active_plan`](../reference/mcp-tools.md#active_plan),
[`delete_plan_draft`](../reference/mcp-tools.md#delete_plan_draft).
