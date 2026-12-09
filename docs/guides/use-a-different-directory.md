# Use a different directory for the book

Keep the book in a directory that you select, for example in your documents, on a second disk or
in a folder that you synchronize. The default directory `~/.beancount/main` is only a
recommendation.

## Before you start

- Learn: [The book](../learn.md#the-book) and
  [Location of your data](../learn.md#location-of-your-data).
- The full path of the directory. A relative path is not accepted.

## Steps

Select the procedure that fits:

| Situation | Procedure |
| --- | --- |
| You create a new book | Type [`/beancount:init`](../reference/commands/init.md). Give the full path of the directory when Claude asks for it. |
| A book exists in the new directory | Type [`/beancount:location`](../reference/commands/location.md) with the full path, for example [`/beancount:location /Users/<you>/Documents/books`](../reference/commands/location.md) or [`/beancount:location D:\finance\books`](../reference/commands/location.md). You can also ask Claude in your own words, for example "keep my book in D:\finance\books". |
| You want to move a book | Do the steps below. |
| You want the default directory again | Type [`/beancount:location default`](../reference/commands/location.md). |

To move a book:

1. Move the full directory of the book to the new location. Include the hidden `.git`
   directory.
2. Type [`/beancount:location`](../reference/commands/location.md) with the new full path.

## Result

Claude shows the new directory and tells you whether a book exists there. The next command, for
example [`/beancount:status`](../reference/commands/status.md), uses the book in the new
directory.

If the environment variable [`BEANCOUNT_BOOK`](../reference/environment.md#beancount_book) is
set, it overrides the directory that you set. Claude tells you.
