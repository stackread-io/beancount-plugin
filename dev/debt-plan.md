# Arithmetic of a debt plan

This page explains how the plugin calculates the goal "pay off debts by a date" and where the
limits of the calculation are. The decisions are in
[ADR 0013](adr/0013-plan-from-a-chat-with-claude.md), section "Calculation" (spec #134, Q10, Q14,
Q19). The inputs and the fields of the result are in the entry
[`plan_debt_payoff`](../docs/reference/mcp-tools.md#plan_debt_payoff).

## Modules

| Module | Content | Access to the book |
| --- | --- | --- |
| `plugin/mcp/beancount_mcp/debt_plan.py` | The pure functions `complete_months`, `usual_month`, `simulate` and `plan_debt_payoff`, and the Pydantic models of the result (`DebtPlan`). | None. It imports no module of the package and reads no file. A test checks its imports. |
| `plugin/mcp/beancount_mcp/debt_plan_book.py` | `plan_payoff`: it reads the debts (`debts.list_debts`) and the booked amounts, checks the input of the tool and calls the pure functions. `usual`: the usual month alone, for the tool `usual_month` and the page of a draft. | Reads. It writes nothing. |
| `plugin/mcp/beancount_mcp/server.py` | The MCP tools `plan_debt_payoff` and `usual_month`. | Through `debt_plan_book`. |

`plans.read_book` uses `usual_month` and `complete_months` for the income of a usual month.
So a plan of `plan_debt_payoff` passes the check of `save_plan_proposal`.

## Usual month

1. The months are the last 3 complete months before today. A month before the first
   transaction of the book is not a month of the average.
2. A category is an account with a kind:
   - `income`: each posting to an `Income` account, with the opposite sign.
   - `expense`: each posting to an `Expenses` account.
   - `debt`: each posting above 0 to the account of a debt. This is a payment.
   - `saving`: each posting to an account that the caller names in `saving_accounts`. A month
     counts with its deposits minus its withdrawals.
   - A transaction with an `Equity` posting, for example an opening balance, is no payment
     to a debt and no deposit to a saving account.
3. The amount of a category is the sum of its bookings divided by the number of months,
   rounded half up to the cent. An amount below 0 becomes 0.
4. A category with a booking in each month is in `categories` and in the sums. A category with
   a booking in some months is in `not_each_month` and in no sum (Q19).
5. `income` is the sum of the `income` categories. `expenses` is the sum of all other categories.

Only postings in the operating currency of the book count.

## Payment of a month

1. The capacity is the largest payment that the usual month allows: the `debt` categories, plus
   `surplus_share` percent of the surplus (`income` minus `expenses`), plus `saving_share`
   percent of the `saving` categories, plus `variable_share` percent of the categories in
   `variable_accounts`. Each part is rounded down to the cent.
2. A surplus below 0 lowers the capacity by its full amount. So the amounts of a plan month
   outside `Income` are never more than `income`.
3. The earliest month is the month that the capacity reaches. A goal before it is not
   reachable: then the plan aims at the earliest month.
4. The payment is the smallest amount that reaches the month of step 3 or the wanted month,
   whichever is later. The amounts on trial are the sum of the minimum payments rounded up to
   10, then each next step of 10, and the capacity as the last one. A binary search finds the
   payment, because a larger payment never needs more months.
5. The extra amount (`payment` minus the `debt` categories) comes from the surplus first, then
   from the saving amount, then from the variable expenses. A cut of a source is split over its
   accounts in proportion to their amounts, exact to the cent.

## Simulation of the debts

`simulate` does these steps for each month, in cents:

1. The interest of a debt is its balance × interest rate / 12, rounded half up to the cent.
   The balance grows by the interest.
2. Each debt gets its minimum payment, or its balance if that is less.
3. The rest of the payment goes to the first debt of the order that still owes an amount.
   The payment of a paid debt goes to the next debt, so the payment of a month stays the same
   until the last month.

The order `highest_rate` sorts by the interest rate (highest first), then by the balance
(smallest first), then by the account name. The order `smallest_balance` sorts by the balance
(smallest first), then by the interest rate (highest first), then by the account name.

Each value is rounded one time, where it is calculated. So the sum of the payments of a debt is
its balance plus its interest, to the cent. The tests check this for each plan.

## Limits

- The balance of a debt is the balance of today, not the balance at the first month of the plan.
- The plan does not count a new purchase on a debt account, for example on a credit card.
- An expense that was paid with a credit card is in its `Expenses` category, and the payment to
  the card is in the `debt` category. So the expenses of the usual month count this money two
  times, and the surplus is smaller than in the bank account.
- Interest that the book has as an expense category stays in the plan as that category. The
  simulation adds the interest of the debt again. The plan is then more careful than necessary.
- The interest is a simple interest of a month: no day count, no fees, no change of the rate.
- A plan has 600 months at maximum. The tool refuses a plan that needs more.
- All amounts are in the operating currency of the book. The tool refuses a debt in a
  different currency.
- The amounts of the other categories stay the same in each month of the plan. A category that
  is "not each month" is not in the plan.
