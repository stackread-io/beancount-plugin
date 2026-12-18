---
name: debt-plan
description: Steps for a plan that pays off debts by a date, with the numbers of the Beancount book - which questions to ask the user, which tools calculate and store the plan, what the answer tells. Use when the user states a goal about debts, a credit or loan ("Kredit"), a credit card ("Kreditkarte") or wants to be free of debt ("schuldenfrei"), in the chat or in a task of `/beancount:inbox`. Read it also for a plan with a different goal, for example to save an amount: it tells what to answer.
---

# Lead a plan to pay off debts

The user wants to pay all debts of the book by a date. You ask the user the questions that the
plan needs, a tool calculates the plan, and a second tool stores it as a draft. The draft changes
no budget. Only an approval of the user makes it the budget of the book.

## Rules

- **The tools calculate.** Take each amount, each month and each sum from the result of a tool.
  Do not add, multiply or estimate an amount yourself. Use the text that a tool gives where one
  exists: the `text` of a debt in `list_debts`, the `message` of each result. Only a value
  without a text gets its format from you: `1234.50` becomes "1.234,50 €", `2027-01` becomes
  "Jänner 2027", `6.0` becomes "6,0 %".
- **One question for each message.** Give at most 3 numbered answers. Put the answer that you
  recommend first and write "(empfohlen)" after it. The user can always answer in own words.
- **Do not ask what you know.** Read the messages of the user first. Do not ask for a fact that
  a message already gives.
- **Write text on the page in German (Austria), in the "du" form.** Write "Jänner". Put a no-break
  space before "€" and "%". The proposal is an exception to the budget BU-12 of the skill
  `beancount-voice`. A question and a message follow BU-12.
- **The plan is arithmetic on the book. It is not financial advice.** Each proposal tells this
  limit in one sentence. Do not recommend a credit product, a refinancing offer, a bank, an
  investment or a tax decision. [Limit of the plan](#limit-of-the-plan) has the answer for
  these questions.

## Two ways to work

Find out first how the user works. The steps are the same. The place of a question is different.

| | The user works on the page | The user works in the chat |
| --- | --- | --- |
| You know it because | The command `/beancount:inbox` gave you a task with a `draft_id`. | The user wrote the goal in the chat. |
| The facts that you have | The chat of the draft: `get_plan_draft`. It has the goal, your earlier questions and the answers of the user. | The conversation. |
| A question | Call `ask_plan_question` with the `draft_id`, the question as `text` and the answers as `answers`. Write no number into an answer: the page numbers the answers. Then stop. Go back to the command: it calls `complete_claude_task`. The answer of the user comes as a new task. | Write the question as a chat answer, with a numbered list. Wait for the answer. |
| A message that is not a question, for example "the book has no debt" or the answer of [Limit of the plan](#limit-of-the-plan) | Call `ask_plan_question` with the `draft_id`, the message as `text` and no `answers`. Then stop, as after a question. A task without a message of yours on the draft cannot be completed. | Write the message as a chat answer. |
| The proposal | `save_plan_proposal` with the `draft_id` of the task. | `save_plan_proposal` with an empty `draft_id` and a `name`, for example "Schuldenfrei bis Dezember 2028". |

On the page, each task continues the work at the first step that has no answer yet. Read the
chat of the draft, find that step, and do only this step.

## Steps

### 1. Check the goal

The goal is about debts when the user wants to pay off a debt, a credit or a credit card, or wants
to be free of debt. For each other goal, for example to save an amount, follow
[A goal that is not about debts](#a-goal-that-is-not-about-debts) and stop here.

**Done when:** you know that the goal is about debts.

### 2. Read the debts and complete their data

Call `list_debts`. A plan needs the interest rate and the minimum payment of each debt.

- The book has no debt: tell the user that the book has no account with a debt, and that a debt
  must be in the book before a plan is possible. Stop.
- A debt has a value in `missing`: ask the user for the values of this debt. Ask for one debt in
  one message. This question has no numbered answers, because the user must give numbers:

  ```text
  Für die Kreditkarte fehlen im Haushaltsbuch der Zinssatz und die Mindestrate. Wie hoch sind der Zinssatz pro Jahr und die Mindestrate pro Monat? Beide Werte stehen auf der Abrechnung.
  ```

- The user gave the values: call `set_debt_data` with `account`, `interest_rate` and
  `minimum_payment`. This first call shows a preview and writes nothing. Show the user the
  `message` of the preview and ask:

  ```text
  Vorschau für Kreditkarte, noch nichts geschrieben: Zinssatz 12,0 % pro Jahr (bisher: fehlt), Mindestrate 50,00 € pro Monat (bisher: fehlt). Soll ich die Werte ins Haushaltsbuch schreiben?

  1. Werte speichern (empfohlen)
  2. Werte ändern
  ```

- The user answered "Werte speichern": call `set_debt_data` again with only the `proposal_id`
  of the preview. On the page, the preview is from an earlier task. If you do not have its
  `proposal_id`, make the first call again with the values of the chat, check that its `message`
  has the values that the user confirmed, and then make the second call.

This is the only step that changes the book. It never writes without the "yes" of the user.

**Done when:** `list_debts` returns an empty `missing` for each debt.

### 3. Ask which debts the plan pays

The tool plans all debts of the book. So the question is whether the list is complete. Name
each debt with the `text` of its balance:

```text
Im Haushaltsbuch stehen 2 Schulden: Kredit mit 6.000,00 € und Kreditkarte mit 1.800,00 €. Sind das alle Schulden, die du abzahlen willst?

1. Ja, mit diesen Schulden planen (empfohlen)
2. Nein, eine Schuld fehlt
```

- A debt is missing: the user must record it in the book first, with its account and its balance.
  Offer to do this in the chat with the skill `beancount-accounting`. Then start again at step 2.
- The user wants a plan without one of the debts: tell the user that the plan always pays all
  debts of the book, and ask if the plan can go on with all of them.

**Done when:** the user confirmed the list of debts.

### 4. Find the saving accounts and read the usual month

1. Call `list_accounts`. Select the accounts below `Assets` that the user saves to, for example
   "Sparkonto" or "Bausparer". These are the saving accounts. Give them as `saving_accounts` in
   **each** call of `plan_debt_payoff`, also when the plan does not use the saving amount.
   Without them, the tool counts the money that the user saves as free money.
2. Find the month of the goal in the messages of the user. Count a period such as "in 2 Jahren"
   from the current month: in December 2026, the goal is `2028-12`. If no message gives a date,
   use the month after the current month for the calls of steps 4 to 6. Step 7 asks for the date.
3. Call `plan_debt_payoff` with this `goal_month`, the `saving_accounts` and `surplus_share=100`.
   This call only reads the usual month for the questions: do not store its plan and do not
   tell its payment. Keep `usual_month` of the result.

**Done when:** you have the saving accounts and `usual_month`.

### 5. Ask where extra money can come from

The plan can take extra money from 3 sources. Each source is off until the user allows it.
Take the amounts for the question from `usual_month` (`income`, `expenses` and the
`categories`).

- The surplus: the income minus the expenses of a usual month.
- The saving amount: the deposits to the saving accounts.
- The variable expenses: categories that the user can lower, for example food, leisure, clothes.
  Rent, insurance and other fixed costs are not variable. Use only an account that is in
  `usual_month.categories` with the kind `expense`.

Name the saving accounts and the variable categories in the question, so that the user can
correct them. Tell what the usual month and the surplus are:

```text
Woher darf zusätzliches Geld für die Schulden kommen? Im Durchschnitt der letzten 3 Monate hast du 2.800,00 € eingenommen und 2.000,00 € ausgegeben. Der Rest ist dein Überschuss. Du sparst pro Monat 200,00 € auf das Sparkonto. Variable Ausgaben sind bei dir Lebensmittel mit 440,00 € und Freizeit mit 210,00 €.

1. Nur aus dem Überschuss (empfohlen)
2. Aus dem Überschuss und bis zur Hälfte vom Sparbetrag
3. Aus dem Überschuss, bis zur Hälfte vom Sparbetrag und bis zu 10 % der variablen Ausgaben
```

| Answer | Parameters of `plan_debt_payoff` |
| --- | --- |
| 1 | `surplus_share` from step 6 |
| 2 | Answer 1, and `saving_share=50` |
| 3 | Answer 2, and `variable_share=10` with the `variable_accounts` that the question named |
| Own words | The shares and the accounts that the user names. A share is a whole number from 0 to 100. |

A share is an upper limit. The tool uses the smallest payment that reaches the goal, and it
takes the surplus first, then the saving amount, then the variable expenses.

**Done when:** you know each source that the user allows, with its accounts.

### 6. Ask about payments that do not come each month

`usual_month.not_each_month` lists the categories with a booked amount in some months of the
average and not in each one, for example a holiday or a yearly insurance. They are in no sum and
not in the plan. The user still must pay them, and the money comes from the surplus.

- No category of the kind `expense` is in the list, or the user does not allow the surplus: do
  not ask. Use `surplus_share=100` if the user allows the surplus.
- Otherwise ask. Name each category of the list:

  ```text
  Diese Ausgaben kommen bei dir nicht jeden Monat: Urlaub. Sie sind nicht im Plan. Soll der Plan dafür Geld frei lassen?

  1. Ja, die Hälfte vom Überschuss bleibt frei (empfohlen)
  2. Nein, der Plan nimmt den ganzen Überschuss
  ```

  Answer 1 is `surplus_share=50`. Answer 2 is `surplus_share=100`.

**Done when:** you have the value of `surplus_share`.

### 7. Ask for the date, if no message gives one

If a message of the user gives the date, do not ask.

Otherwise let the tool find the earliest month. Call `plan_debt_payoff` with the month after the
current month as `goal_month` and with the shares and the accounts of steps 4 to 6. The
`goal_month` of the result is the earliest month that the allowed amounts reach. If the tool
refuses the call, go to the refusals of step 8. Ask with this month and with the month one year
later:

```text
Bis wann willst du schuldenfrei sein? Mit den Beträgen, die du erlaubt hast, ist Februar 2028 der früheste Monat. Du kannst auch einen anderen Monat schreiben.

1. Bis Februar 2028: so früh wie möglich, das kostet am wenigsten Zinsen (empfohlen)
2. Bis Februar 2029: ein Jahr später, mit einer kleineren Rate pro Monat
```

**Done when:** you have the month of the goal in the form `YYYY-MM`.

### 8. Calculate the plan

Call `plan_debt_payoff` with the `goal_month`, the shares and the accounts of steps 4 to 7. Keep
the `order` at `highest_rate`: this order costs the least interest. Use `smallest_balance` only
if the user asks to pay the smallest debt first.

- The tool refuses the call: read its message. Repair the input, or tell the user the fact of the
  message.
- The tool refuses the call because the minimum payments are more than the usual month allows:
  the allowed sources are too small. Tell the user the numbers of the message and ask, as in
  step 5, which further source the plan can use. If the user already allows the whole surplus
  and does not allow more, no plan is possible with these numbers. Tell the user this fact, and
  tell that a state-approved debt counselling service ("staatlich anerkannte Schuldenberatung")
  helps free of charge. Stop.
- `reachable` is `false`: the allowed amounts do not reach the month that the user wanted. The
  result is the plan for the earliest possible month. Store this plan. The answer tells the
  earliest month and which source can make the plan faster.

**Done when:** you have a result with `amounts`.

### 9. Store the proposal

Call `save_plan_proposal`:

- `proposal.goal_kind`: `schulden`.
- `proposal.goal_text`: the first message of the user, word for word.
- `proposal.first_month`, `proposal.goal_month`, `proposal.reachable`, `proposal.amounts`,
  `proposal.wanted_month`, `proposal.payment`, `proposal.interest_total`, `proposal.debts`: the
  values of the result of step 8, without a change. The page of the draft shows the chart of
  the debts from `debts`.
- `answer`: the answer text. See below.

The answer text tells these facts, in this order. Each number is from the result of step 8. Start from the `message` of the result:
it has the facts 1, 2, 3 and 5 in the right format: whole euros, as the page of the draft shows
them. Do not copy an amount with cents from a different field into the text. Write plain sentences without Markdown: the
page shows the text as it is.

1. The payment of a month (`payment`) and the month of the goal (`goal_month`). If `reachable`
   is `false`: first the month that is not reachable (`wanted_month`), then the earliest month.
2. The first month of the plan (`first_month`).
3. The extra amount (`extra`) and its `sources`.
4. Which debt the plan pays first (the first item of `debts`) and why: the highest interest
   rate, or the smallest balance.
5. The interest until the goal (`interest_total`).
6. The categories of `not_each_month`: they are not in the plan.
7. The limit of the plan, in one sentence.

A goal that the plan reaches:

```text
Mit 350 € pro Monat bist du im Dezember 2028 schuldenfrei. Der Plan gilt ab Jänner 2027. Das sind 150 € mehr als in einem üblichen Monat, der Betrag kommt aus dem Überschuss. Zuerst zahlt der Plan die Kreditkarte ab, weil sie mit 12,0 % den höchsten Zinssatz hat. Danach geht ihre Rate an den Kredit. Zinsen bis zum Ziel: 544 €. Urlaub und Bonus sind nicht im Plan, weil sie nicht jeden Monat kommen. Der Plan rechnet mit den Zahlen deines Haushaltsbuchs. Er ist keine Finanzberatung. Prüf die Beträge vor der Freigabe.
```

A goal that the plan does not reach:

```text
Bis März 2027 ist das Ziel mit den erlaubten Beträgen nicht erreichbar. Der früheste Monat ist August 2027, mit 1.000 € pro Monat. Der Plan gilt ab Jänner 2027. Das sind 800 € mehr als in einem üblichen Monat, der Betrag kommt aus dem Überschuss. Zuerst zahlt der Plan die Kreditkarte ab, weil sie mit 12,0 % den höchsten Zinssatz hat. Danach geht ihre Rate an den Kredit. Zinsen bis zum Ziel: 191 €. Schneller geht es nur, wenn der Plan auch den Sparbetrag oder variable Ausgaben nehmen darf. Schreib mir, wenn du das willst. Der Plan rechnet mit den Zahlen deines Haushaltsbuchs. Er ist keine Finanzberatung. Prüf die Beträge vor der Freigabe.
```

If `save_plan_proposal` refuses the proposal, read its message, repair the cause with a new call
of `plan_debt_payoff`, and store again. Do not change an amount by hand.

**Done when:** `save_plan_proposal` returned its message with the name of the draft and its
identifier ("Kennung"). The identifier is the `draft_id` of the draft.

### 10. Hand the proposal to the user

- On the page: go back to the command `/beancount:inbox`. The user reads the proposal on the
  page of the draft and approves it there.
- In the chat: show the answer text. Tell the user that the proposal is a draft and changes no
  budget. If the user wants the plan as the budget, call `approve_plan` with the `draft_id` of step 9. The
  first call returns a preview. Show its `message`, wait for the "yes" of the user, and call
  `approve_plan` again with the `preview_id`.

The user changes a proposal with a new message, for example a later date or a different source.
Then go back to the step of that fact, calculate again with step 8 and store the new proposal on the same
draft.

**Done when:** the user has the proposal, and the book has only the changes that the user
confirmed.

## Limit of the plan

The plan is arithmetic on the numbers of the book. It is not financial advice. The limits of the
arithmetic, for example that the plan counts no new purchase on a credit card, are in the entry
of `plan_debt_payoff`. Tell the user a limit when a question of the user touches it.

Do not answer a question about a credit product, a refinancing offer of a named bank, an
investment or a tax. Use this answer:

```text
Dazu gebe ich keine Empfehlung. Ich rechne mit den Zahlen deines Haushaltsbuchs, das ist keine Finanzberatung. Für Kreditangebote, eine Umschuldung, Geldanlage und Steuern frag eine unabhängige Beratungsstelle. Wenn du neue Zahlen hast, zum Beispiel einen neuen Zinssatz, rechne ich den Plan damit neu.
```

A new rate or a new minimum payment that the user brings is data of a debt: store it with step 2
and calculate again.

## A goal that is not about debts

The plugin has a guided plan only for debts. Tell the user this first: in the chat as a chat
answer, on the page as the first sentences of the answer text of the proposal.

```text
Einen geführten Plan gibt es im Plugin nur für Schulden. Für dein Ziel mache ich einen Vorschlag ohne diese Führung. Die Beträge kommen aus deinem Haushaltsbuch.
```

Then make a proposal without the steps above, through the same tools:

1. Read the numbers of the book with `run_query` or `balances`. Do not estimate a number.
2. Ask what you must know, with the rules for a question at the top of this file.
3. Store the proposal with `save_plan_proposal`. Its `goal_kind` is one German word for the
   goal, for example `sparen`. The tool checks each account and the sum of each month.
4. Tell the limit of the plan in the answer text, as in step 9.

Write each answer to the user with the rules of the skill `beancount-voice`.
