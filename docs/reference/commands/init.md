# /beancount:init

## What it does

`/beancount:init` creates a local book and offers a starter chart of accounts. It asks you for
the directory of the book before it creates the book.

## When to reach for it

Type `/beancount:init [name] [currency]`. Use this once, when you start with the plugin, or when
you want a second book in a different directory. For a book that already exists in a different
directory, use [`/beancount:location`](location.md).

| Argument | Meaning | Default |
| --- | --- | --- |
| `name` | The name of the book. | Claude asks, else `My Books` |
| `currency` | The 3-letter operating currency, for example `EUR`. | `USD` |

## Prerequisites

- The plugin is installed. See the [quick start](../../quick-start/claude-desktop.md).
- git and uv are on your computer.

## The setup

1. The plugin shows where the book goes. If a book exists there, the command skips to step 4.
2. You give the directory. The default is `~/.beancount/main`. Any local directory works. See
   [Location of your data](../../learn.md#location-of-your-data).
3. The plugin creates the book: a git repository of `.beancount` files. If you gave a directory,
   the plugin saves it as the location of the book.
4. You select the language of the starter chart: `de-AT` (German names, Austrian terms) or `en`.
   Claude shows the accounts. You remove the accounts that you do not want. Then Claude opens
   the other accounts. You can decline the chart.

`/beancount:init` does not overwrite files. If the directory already has files with the names of
the files of a book, the command stops and shows the names.

## It's working if

- Claude shows the location, the currency and the number of accounts of the new book.
- The directory has the file `main.beancount` and a `.git` directory.

## Where it fits

A setup that runs once. Next, import a statement with [`/beancount:ingest`](ingest.md). To
change the directory later, use [`/beancount:location`](location.md).

MCP tools: [`book_location`](../mcp-tools.md#book_location),
[`create_book`](../mcp-tools.md#create_book), [`starter_chart`](../mcp-tools.md#starter_chart),
[`open_accounts`](../mcp-tools.md#open_accounts), [`book_status`](../mcp-tools.md#book_status).
