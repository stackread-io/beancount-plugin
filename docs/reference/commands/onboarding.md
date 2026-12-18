# /beancount:onboarding

## What it does

`/beancount:onboarding` creates a local book and offers a starter chart of accounts. It asks you for
the folder of the book before it creates the book.

## When to reach for it

Type `/beancount:onboarding [name] [currency]`. Use this once, when you start with the plugin, or
when you want a second book in a different folder. For a book that already exists in a different
folder, use [`/beancount:location`](location.md).

| Argument | Meaning | Default |
| --- | --- | --- |
| `name` | The name of the book. | Claude asks, else `My Books` |
| `currency` | The 3-letter operating currency, for example `EUR`. | `USD` |

## Prerequisites

- The plugin is installed. See the [quick start](../../quick-start/claude-desktop.md).
- uv is on your computer.

## The setup

1. The plugin shows where the book goes. If a book exists there, the command skips to step 4.
2. You give the folder. The default is `~/.beancount/main`, a hidden folder. Any local
   folder works, for example `Documents/Beancount`. See
   [Location of your data](../../learn.md#location-of-your-data).
3. The plugin creates the book: a folder of `.beancount` files with a history. If you gave a
   folder, the plugin saves it as the location of the book.
4. You select the language of the starter chart: German (Austria), code `de-AT`, with German
   account names and Austrian terms, or English, code `en`.
   Claude shows the accounts. You remove the accounts that you do not want. Then Claude opens
   the other accounts. You can decline the chart.

`/beancount:onboarding` does not overwrite files. If the folder already has files with the names of
the files of a book, the command stops and shows the names.

## It's working if

- Claude shows the location, the currency and the number of accounts of the new book.
- The folder has the file `main.beancount` and a hidden `.git` folder. The `.git`
  folder holds the history.

## Where it fits

A setup that runs once. Next, import a statement with [`/beancount:ingest`](ingest.md). To see
the book in the browser, use [`/beancount:report`](report.md). To change the folder later, use
[`/beancount:location`](location.md).

Details for the curious (MCP tools): [`book_location`](../mcp-tools.md#book_location),
[`create_book`](../mcp-tools.md#create_book), [`starter_chart`](../mcp-tools.md#starter_chart),
[`open_accounts`](../mcp-tools.md#open_accounts), [`book_status`](../mcp-tools.md#book_status).
