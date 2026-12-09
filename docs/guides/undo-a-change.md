# Undo a change

Revert a wrong import or a wrong entry. The book is again as before the change.

## Before you start

- Learn: [Git history and undo](../learn.md#git-history-and-undo).
- A book with at least one change after its creation.

## Steps

1. Type [`/beancount:undo`](../reference/commands/undo.md):

   ```text
   /beancount:undo
   ```

2. Read the recent commits that Claude shows. Find the change that you want to undo.
3. Select the commit. You can also give its id: [`/beancount:undo <commit id>`](../reference/commands/undo.md).

## Result

Claude shows the id of the new commit and the new state of the book.
[`/beancount:status`](../reference/commands/status.md) shows the numbers without the reverted
change. The old change stays in the history.

If the book is not valid after the revert, the plugin cancels the revert. The book does not
change.
