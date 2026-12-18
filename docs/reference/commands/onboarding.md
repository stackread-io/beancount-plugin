# /beancount:onboarding

## What it does

`/beancount:onboarding` leads you through the first steps with the plugin: a Testbuch with
example data, or your own book with a starter chart of accounts. At the end, it offers to open
the app "Haushaltsbuch" in the browser.

## When to reach for it

Type `/beancount:onboarding`. The command has no arguments. Use it once, when you start with the
plugin, or when you want a second book in a different folder. For a book that already exists in a
different folder, use [`/beancount:location`](location.md).

## Prerequisites

- The plugin is installed. See the [quick start](../../quick-start/claude-desktop.md).

## The route

Claude asks one question at a time. Claude asks in German (Austria) unless you write in a
different language.

1. Claude asks how you start. Select the route:

   | Route | What Claude does |
   | --- | --- |
   | „Eigene Umsatzlisten übernehmen“ | Claude creates your own book. See [Your own book](#your-own-book). |
   | „Testbuch ansehen“ | Claude creates a Testbuch. See [The Testbuch](#the-testbuch). |

2. Claude asks for the target group: „Kleinunternehmen“ or „Private“. Claude offers only the
   target groups that the route can serve. If only one target group fits, Claude does not ask
   and names the group.
3. Claude does the steps of the route.
4. Claude asks: „Möchtest du in der App weitermachen?“ Select „App im Browser öffnen“ to open the
   app "Haushaltsbuch" in the browser. If the browser does not open, Claude gives you an address
   to open. Select „Im Chat bleiben“ to stay in the chat. You can open the app later with
   [`/beancount:report`](report.md).

### The Testbuch

Today only „Kleinunternehmen“ has a Testbuch. Claude creates it at once in the folder
`~/.beancount/demo-small-business`, without a question. Claude names the folder and the number of
transactions. Every command uses the Testbuch next. Your own book does not change.

- For a different folder, write the folder to Claude after the answer.
- If a book is already in the folder, for example a Testbuch of an earlier start, Claude asks if
  it uses that book.

The steps to go back to your own book are in the guide
[Try the plugin with a Testbuch](../../guides/try-the-plugin-with-a-testbuch.md).

### Your own book

1. Claude proposes the current folder of the book, by default `~/.beancount/main`, a hidden
   folder. You can give a different folder, for example `~/Documents/Beancount`. See
   [Location of your data](../../learn.md#location-of-your-data). If a book already exists in the
   current folder, Claude uses it and does not create a new one.
2. Claude creates the book in euro, with the name of the target group: „Haushaltsbuch“ for
   „Private“, „Buchhaltung“ for „Kleinunternehmen“. If you gave a folder, the plugin saves it as
   the location of the book.
3. Claude proposes the starter chart of accounts of the target group, with German account names.
   You can remove or add accounts, or continue without the chart.

`/beancount:onboarding` does not overwrite files. If the folder already has files with the names of
the files of a book, Claude shows the names and asks for a different folder.

## It's working if

- With the Testbuch: Claude names the folder of the Testbuch and its number of transactions.
- With your own book: Claude names the number of accounts of the new book. The folder has the
  file `main.beancount` and a hidden `.git` folder. The `.git` folder holds the history.
- After „App im Browser öffnen“: the app "Haushaltsbuch" is open in the browser and shows the
  book.

## Where it fits

A setup that runs once. Next, import a statement with [`/beancount:ingest`](ingest.md). To see
the book in the browser later, use [`/beancount:report`](report.md). To change the folder later,
use [`/beancount:location`](location.md).

Details for the curious (MCP tools): [`book_location`](../mcp-tools.md#book_location),
[`create_demo_book`](../mcp-tools.md#create_demo_book),
[`set_book_location`](../mcp-tools.md#set_book_location),
[`create_book`](../mcp-tools.md#create_book), [`starter_chart`](../mcp-tools.md#starter_chart),
[`open_accounts`](../mcp-tools.md#open_accounts), [`book_status`](../mcp-tools.md#book_status),
[`open_ui`](../mcp-tools.md#open_ui).
