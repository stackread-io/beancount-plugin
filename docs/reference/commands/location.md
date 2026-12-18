# /beancount:location

## What it does

`/beancount:location` shows the folder of the book, or sets a new folder. It does not move
or copy a book.

## When to reach for it

Type `/beancount:location [path | default]`, or ask Claude in your own words, for example "keep
my book in D:\finance\books". Use this when you want to see where the book is, or when you keep
the book in a different folder. To create a new book, use [`/beancount:onboarding`](onboarding.md).

| Argument | Result |
| --- | --- |
| None | Claude shows the folder, the source of the setting and whether a book exists there. |
| A full path, for example `/Users/<you>/Documents/books` or `D:\finance\books` | The plugin saves the folder. The plugin uses it from now on. |
| `default` | The plugin removes the saved folder. The book is again in `~/.beancount/main`. |

## The setting

The plugin saves the folder in `~/.beancount/config.json`. You do not have to restart the
application. Give the full path: the exact place of the folder on your computer, from the start
of the disk. A short path such as `books` is not accepted.

A setting on your computer, the environment variable
[`BEANCOUNT_BOOK`](../environment.md#beancount_book), can override the saved folder. If it
is set, Claude tells you.

## It's working if

- Claude shows the new folder and tells you whether a book exists there.
- A next command, for example [`/beancount:status`](status.md), shows the book in the new
  folder.
- The page "Einstellungen > Allgemein" of [`/beancount:report`](report.md) shows the folder, with
  the button "Pfad kopieren" and the source of the setting.

## Where it fits

A command for any time. [`/beancount:onboarding`](onboarding.md) sets the folder when it creates
a book. See [Use a different folder for the book](../../guides/use-a-different-directory.md).

Details for the curious (MCP tools): [`book_location`](../mcp-tools.md#book_location),
[`set_book_location`](../mcp-tools.md#set_book_location).
