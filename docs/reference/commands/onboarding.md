# /beancount:onboarding

## What it does

`/beancount:onboarding` leads you through the first steps with the plugin: from a folder of
your bank files to a sorted folder and your own book with the transactions, or a Testbuch with
example data. At the end, it offers to open the app "Haushaltsbuch" in the browser. No file of
yours moves before your yes.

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

„Kleinunternehmen“ and „Private“ each have a Testbuch. Claude creates the Testbuch of the target
group at once in the folder `~/.beancount/demo-<target group>`, without a question:
`~/.beancount/demo-small-business` or `~/.beancount/demo-private`. Claude names the folder and the
number of transactions. Every command uses the Testbuch next. Your own book does not change.

- For a different folder, write the folder to Claude after the answer.
- If a book is already in the folder, for example a Testbuch of an earlier start, Claude asks if
  it uses that book.

The steps to go back to your own book are in the guide
[Try the plugin with a Testbuch](../../guides/try-the-plugin-with-a-testbuch.md).

### Your own book

You need a folder with the files that you downloaded from your bank: Umsatzlisten (CSV, OFX or
QFX files, or the Bank Austria export), and also PDF files and images, for example receipts and
bills. The book goes into the same folder.

1. Claude asks for the folder of your files. Copy the folder in Finder or Explorer, for example
   `/Users/<you>/Documents/Bank`.
2. Claude reads the folder and its sub-folders and tells what it found: the Umsatzlisten with
   their account and period, the PDF files, the images and the other files. Nothing changes yet.
3. Claude proposes a short name for each account, for example „Girokonto“ or „Kreditkarte“. You
   can give other names. The name is the folder of the account and its name in the book.
4. Claude shows how it sorts the files and asks for your yes:

   | Files | New folder |
   | --- | --- |
   | Umsatzlisten | `Umsatzlisten/<account>/<year>/`, the year of the last row |
   | PDF files and images | `Belege/` |
   | Other files and the files in sub-folders | They stay where they are. |

   No file gets a new name. The plugin overwrites no file and deletes no file. If a file already
   exists at a new place, the plugin moves no file. Select „Dateien lassen, wo sie sind“ to keep
   all files where they are.
5. Claude creates the book in the folder, in euro, with the name of the target group:
   „Haushaltsbuch“ for „Private“, „Buchhaltung“ for „Kleinunternehmen“. If the folder already has
   a book, Claude uses it. Then Claude sorts the files after your yes.
6. Claude proposes the starter chart of accounts of the target group, with German account names
   and your accounts. You can remove or add accounts, or continue without the chart.
7. For each account, Claude shows one preview: the files, the period, the new transactions, the
   transactions that are already in the book, and the skipped rows with the reason. After your
   yes, Claude takes over the transactions. They come in without a category. You give the
   categories later in the app or in the chat.
8. Claude tells the number of transactions in the book. Take over the PDF files and images
   later with [`/beancount:ingest`](ingest.md).

If the folder has no file, Claude asks: give a different folder, create the book without
Umsatzlisten, or look at the Testbuch.

### Undo the sort

Write „Mach das Sortieren rückgängig“, or use [`/beancount:undo`](undo.md). The plugin moves the
files of the last sort back. The transactions stay in the book.

## It's working if

- With the Testbuch: Claude names the folder of the Testbuch and its number of transactions.
- With your own book: the folder of your files has the file `main.beancount` and a hidden
  `.git` folder. The `.git` folder holds the history. After the sort, the folder has the folders
  of the sort, for example `Umsatzlisten` and `Belege`, and the file `sortierung.json`.
- After the import: Claude names the number of transactions in the book and their period.
- After „App im Browser öffnen“: the app "Haushaltsbuch" is open in the browser and shows the
  book.

## Where it fits

A setup that runs once. Next, take over the PDF files, the images and new Umsatzlisten with
[`/beancount:ingest`](ingest.md). To see
the book in the browser later, use [`/beancount:report`](report.md). To change the folder later,
use [`/beancount:location`](location.md).

Details for the curious (MCP tools): [`book_location`](../mcp-tools.md#book_location),
[`create_demo_book`](../mcp-tools.md#create_demo_book),
[`set_book_location`](../mcp-tools.md#set_book_location),
[`create_book`](../mcp-tools.md#create_book), [`starter_chart`](../mcp-tools.md#starter_chart),
[`open_accounts`](../mcp-tools.md#open_accounts), [`book_status`](../mcp-tools.md#book_status),
[`open_ui`](../mcp-tools.md#open_ui), [`scan_folder`](../mcp-tools.md#scan_folder),
[`propose_sort`](../mcp-tools.md#propose_sort), [`sort_files`](../mcp-tools.md#sort_files),
[`undo_sort`](../mcp-tools.md#undo_sort),
[`propose_transactions`](../mcp-tools.md#propose_transactions),
[`commit_proposal`](../mcp-tools.md#commit_proposal).
