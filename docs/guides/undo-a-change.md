# Undo a change

Undo a wrong import, a wrong entry or the approval of a plan. The book is again as before the
change.

## Before you start

- Learn: [Git history and undo](../learn.md#git-history-and-undo).
- A book with at least one change after its creation.

## Steps

1. Type [`/beancount:undo`](../reference/commands/undo.md) and send the message:

   ```text
   /beancount:undo
   ```

2. Read the list of recent changes that Claude shows. Find the change that you want to undo.
3. Tell Claude which change to undo, for example "undo the import of the November statement".
   Claude can also undo a change by its id, the short code that the list shows.

## Result

Claude shows the new change that undoes the old one, and the new state of the book.
[`/beancount:status`](../reference/commands/status.md) shows the numbers without the undone
change. The old change stays in the list of changes.

If the book is not valid after the undo, the plugin cancels the undo. The book does not change.

After the undo of an approval of a plan, the budget of the book is as before the approval: the
plan before it is active again, or the book has no plan. The undo does not bring the draft back.
The entry [`approve_plan`](../reference/mcp-tools.md#approve_plan) has the details.
