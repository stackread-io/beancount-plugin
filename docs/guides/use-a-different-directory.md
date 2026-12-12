# Use a different directory for the book

Keep the book in a directory that you select, for example in your documents, on a second disk or
in a directory that you synchronize. We recommend a directory that you can see in Finder or File
Explorer, for example `Documents/Beancount`. The default directory `~/.beancount/main` is hidden.

## Before you start

- Learn: [The book](../learn.md#the-book) and
  [Location of your data](../learn.md#location-of-your-data).
- The full path of the directory. To copy it, do the steps in
  [Copy the path of a file](import-a-bank-statement.md#copy-the-path-of-a-file) on the directory.

## Steps

Select the procedure that fits:

| Situation | Procedure |
| --- | --- |
| You create a new book | Type [`/beancount:init`](../reference/commands/init.md). Give the full path of the directory when Claude asks for it, for example `/Users/<you>/Documents/Beancount` or `C:\Users\<you>\Documents\Beancount`. |
| A book exists in the new directory | Type [`/beancount:location`](../reference/commands/location.md), a space, and paste the full path, for example `/beancount:location /Users/<you>/Documents/Beancount` or `/beancount:location D:\finance\books`. You can also ask Claude in your own words, for example "keep my book in D:\finance\books". |
| You want to move a book | Do the steps below. |
| You want the default directory again | Type [`/beancount:location default`](../reference/commands/location.md). |

To move a book:

1. Move the full directory of the book to the new location. Include the hidden directories in it.
   [Location of your data](../learn.md#location-of-your-data) tells how to show hidden directories.
2. Type [`/beancount:location`](../reference/commands/location.md), a space, and the new full
   path.

## Result

Claude shows the new directory and tells you whether a book exists there. The next command, for
example [`/beancount:status`](../reference/commands/status.md), uses the book in the new
directory.

Details for the curious: if the environment variable [`BEANCOUNT_BOOK`](../reference/environment.md#beancount_book) is set, it overrides the directory that you set. Claude tells you.
