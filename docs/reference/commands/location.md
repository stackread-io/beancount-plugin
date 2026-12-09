# /beancount:location

## What it does

`/beancount:location` shows the directory of the book, or sets a new directory. It does not move
or copy a book.

## When to reach for it

Type `/beancount:location [path | default]`, or ask Claude in your own words, for example "keep
my book in D:\finance\books". Use this when you want to see where the book is, or when you keep
the book in a different directory. To create a new book, use [`/beancount:init`](init.md).

| Argument | Result |
| --- | --- |
| None | Claude shows the directory, the source of the setting and whether a book exists there. |
| A full path, for example `/Users/<you>/Documents/books` or `D:\finance\books` | The plugin saves the directory. All tools use it from the next call. |
| `default` | The plugin removes the saved directory. The book is again in `~/.beancount/main`. |

## The setting

The plugin saves the directory in `~/.beancount/config.json`. You do not have to restart the
application. A relative path is not accepted: give the full path.

The environment variable [`BEANCOUNT_BOOK`](../environment.md#beancount_book) overrides the
saved directory. If it is set, Claude tells you.

## It's working if

- Claude shows the new directory and tells you whether a book exists there.
- A next command, for example [`/beancount:status`](status.md), shows the book in the new
  directory.

## Where it fits

A command for any time. [`/beancount:init`](init.md) sets the directory when it creates a book.
See [Use a different directory for the book](../../guides/use-a-different-directory.md).

MCP tools: [`book_location`](../mcp-tools.md#book_location),
[`set_book_location`](../mcp-tools.md#set_book_location).
