# /beancount:undo

## What it does

`/beancount:undo` takes back a change from the history of the book. The plugin adds a new change
that reverts the old one. The old change stays in the history, and you can see it.

## When to reach for it

Type `/beancount:undo [id]`. The id is the short code of a change, for example `3f2a9c1`. Use this when an import
or an entry was wrong. Without an id, Claude shows the recent changes and asks which change to
undo.

## Prerequisites

- A book with at least one change after its creation.

## The revert

1. Claude shows the recent changes.
2. You select a change.
3. The plugin reverts the change and checks the book with Beancount. If the book is not valid
   after the revert, the plugin cancels the revert. The book does not change.
4. Claude shows the new state of the book.

## It's working if

- Claude shows the id of the new change.
- The history shows the new change with the message `Revert "<message of the old change>"`.
- [`/beancount:status`](status.md) shows the numbers without the reverted change.

## Where it fits

A command for any time, usually after a wrong [`/beancount:ingest`](ingest.md).

Details for the curious (MCP tools): [`history`](../mcp-tools.md#history),
[`revert`](../mcp-tools.md#revert),
[`book_status`](../mcp-tools.md#book_status).

Concept: [Git history and undo](../../learn.md#git-history-and-undo).
