# /beancount:undo

## What it does

`/beancount:undo` reverts a change from the git history of the book. The revert is a new commit:
the old change stays in the history, and you can see it.

## When to reach for it

Type `/beancount:undo [commit]`. Use this when an import or an entry was wrong. Without a commit
id, Claude shows the recent commits and asks which change to undo.

## Prerequisites

- A book with at least one change after its creation.

## The revert

1. Claude shows the recent commits.
2. You select a commit.
3. The plugin reverts the commit and checks the book with `bean-check`. If the book is not valid
   after the revert, the plugin cancels the revert. The book does not change.
4. Claude shows the new state of the book.

## It's working if

- Claude shows the id of the new commit.
- The history shows the new commit with the message `Revert "<message of the old commit>"`.
- [`/beancount:status`](status.md) shows the numbers without the reverted change.

## Where it fits

A command for any time, usually after a wrong [`/beancount:ingest`](ingest.md).

MCP tools: [`history`](../mcp-tools.md#history), [`revert`](../mcp-tools.md#revert),
[`book_status`](../mcp-tools.md#book_status).

Concept: [Beancount does the bookkeeping, not the LLM](../../README.md#beancount-does-the-bookkeeping-not-the-llm).
