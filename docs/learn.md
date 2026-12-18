# Learn

The concepts of the plugin, in learning order. Each section starts with a problem and gives the
concept that solves it. Read the sections in order: a section uses only the concepts before it.

For the steps of one task, see the [Guides](README.md#guides). For each command, see the
[Reference](README.md#reference).

## What the plugin does for you

You want to know where your money goes. A bank app shows one account at a time. A spreadsheet
needs hours of typing each month, and one wrong formula changes each total. A chat with an AI is
fast, but an AI can invent a number or change an amount.

The AI in your chat with Claude is an **LLM** (large language model): the AI model of Claude. It
reads and writes text. It does not calculate reliably.

The plugin gives you a book of all your accounts, and you keep it in a chat with Claude:

- You import a bank statement or a receipt, or you write a payment in your own words.
- Claude selects the accounts. You check each proposal before it goes into the book.
- [Beancount](https://github.com/beancount/beancount), a free bookkeeping program, checks each
  entry and calculates each number. The LLM calculates nothing.
- The book is a set of text files on your computer. Each change is in a history, and you can
  undo it.

The next sections explain each of these parts.

## Double-entry bookkeeping

You paid 54.20 EUR for groceries. If you write only "groceries −54.20", nothing tells you which
account paid. If you write the payment on two lists by hand, the two lists can disagree.

The plugin uses **double-entry bookkeeping**. Each amount goes into an **account**, for example
`Assets:Bank:Checking` or `Expenses:Food:Groceries`. A **transaction** moves money between
accounts. Its parts (the **postings**) add up to zero. Thus, each euro that leaves one account
arrives in a different account. A transaction that does not add up to zero is an error.

The groceries payment is one transaction with two postings:

```beancount
2026-11-14 * "BILLA" "Groceries"
  Expenses:Food:Groceries    54.20 EUR
  Assets:Bank:Checking      -54.20 EUR
```

You do not type these lines. Claude proposes them, and you check them.

The accounts have five kinds. The first part of the name gives the kind:

| Kind | Holds | Example |
| --- | --- | --- |
| `Assets` | What you have | `Assets:Bank:Checking` |
| `Liabilities` | What you owe | `Liabilities:CreditCard` |
| `Income` | Where money comes from | `Income:Salary:Regular` |
| `Expenses` | Where money goes | `Expenses:Food:Groceries` |
| `Equity` | The start values of the [book](#the-book) | `Equity:Opening-Balances` |

The list of accounts is the **chart of accounts**. An account must be open before a transaction
can use it. [`/beancount:onboarding`](reference/commands/onboarding.md) offers a starter chart of
accounts for your target group, with German (Austria) account names.

<details>
<summary>More about the notation</summary>

This notation is the text format of Beancount. A `*` after the date marks a settled
transaction. A `!` marks a transaction that you must check (see
[Proposal and preview](#proposal-and-preview)). The first text is the payee, the second text is
the description. The Beancount site has an
[introduction to journal entries](https://beancount.io/blog/2025/09/02/journal-entries-in-beancount).

</details>

Next: [the book](#the-book) keeps these transactions.

## The book

You want your numbers in one place, readable without a special program, and not on a server of
a different company. A server is a computer on the internet that keeps data for many people.

The **book** is a folder of plain text files on your computer. The files have the extension
`.beancount`. The file `main.beancount` is the start file. It includes the other files. You can
open each file in a text editor. You select the folder of the book.

The plugin also keeps a history of the book with **git**. git is a free format that saves each
version of a set of files. The plugin reads and writes this format itself: you do not install
the git program. Thus, the book has a [history](#git-history-and-undo).

You create the book with [`/beancount:onboarding`](reference/commands/onboarding.md):

```text
/beancount:onboarding
```

The plugin creates the folder with `main.beancount` and the files that it includes. It also
creates a hidden folder `.git`. This folder holds the history.

Next: [Beancount checks](#beancount-does-the-bookkeeping-not-the-llm) each change of the book.
The [location of your data](#location-of-your-data) tells where the book is.

## Beancount does the bookkeeping, not the LLM

An LLM can calculate a wrong total, or change a digit of an amount when it copies a row. In a
book, one wrong number makes each total after it wrong.

**Beancount and the plugin process all transactions by fixed rules.** The same input always
gives the same result. The LLM does not do these steps:

- **Check.** Beancount checks each change before the plugin saves it. If a transaction does not
  add up to zero, or if an account is not open, the plugin rejects the change. The book does not
  change.
- **Calculation.** Balances, totals, currency conversions and reports come from Beancount. The
  LLM does not calculate a number.
- **Statement import.** The plugin reads the statement files of your bank itself. The rows do not
  go through the LLM. Thus, the LLM cannot change an amount or a date.
- **History.** The plugin saves each accepted change in the history. You can see each change and
  [undo it](#git-history-and-undo).

For example, Claude proposes a payment to the account `Expenses:Food:Groceries`, but this
account is not open. The plugin rejects the payment. The book does not change. Claude shows you
the message "REJECTED — ledger left unchanged." and the reason from Beancount.

Next: if the LLM does not calculate, [what does it do](#the-role-of-the-llm-a-translator)?

## The role of the LLM: a translator

Beancount needs exact entries in its own format. You want to write "I paid 54.20 EUR for
groceries", or give a bank statement as it is.

Claude is a translator between you and the plugin. The plugin has a set of functions, for example
"read a statement" or "add a transaction". Claude calls these functions for you. Such a function
is an **MCP tool**: a function of the plugin that Claude calls. MCP (Model Context Protocol) is
the standard way for Claude to talk to a plugin.

1. Claude reads your request, for example "I paid 54.20 EUR for groceries" or a bank statement.
2. Claude changes the request into a call to an MCP tool.
3. Beancount and the plugin do the work and send back a result.
4. Claude changes the result into words for you.

Claude also selects the accounts, for example `Expenses:Food:Groceries`. For a text description
or a receipt, Claude writes the proposed entry. Beancount then checks the entry. Claude cannot
save an entry that Beancount rejects.

The plugin does not send data to a server. The book stays on your computer. Claude sees only the
data that it reads for you, for example a statement summary or the answer to a question.

The [README](https://github.com/b0r1sp/beancount-plugin#readme) shows this flow in the architecture image.

Next: before Claude writes an entry, you see a
[proposal](#proposal-and-preview).

## Proposal and preview

Claude can select a wrong account, or read a wrong date on a receipt. You want to see each entry
before it goes into the book.

The plugin first makes a **proposal**. A proposal does not change the book. Claude shows you the
proposal: this is the **preview**. Only after you agree does the plugin write the entries.

- For a statement, the plugin makes a summary: the counts, the date range, the rows to check and
  each payee one time. After you agree, the plugin writes all rows as one change.
- For a receipt, the plugin makes the proposed entry. A value that Claude is not sure of is
  **flagged**, not filled in. Claude asks you about it.
- For the interest rate and the minimum payment of a debt, the plugin shows the account entry
  before and after the change. See [`set_debt_data`](reference/mcp-tools.md#set_debt_data).

A transaction that you must still check has the flag `!` in place of `*`.
[The page in the browser](#the-page-in-the-browser) shows it as "Offen" in its list "Journal".
[Fava](#fava) shows it as pending.

For example, you type [`/beancount:ingest`](reference/commands/ingest.md) with a statement of 42
rows. Claude shows: 42 rows, 1 to 30 November, 2 flagged rows, 11 payees with their proposed
accounts. You change one account. Then the plugin writes the 42 transactions as one change.

Next: [categorisation rules](#categorisation-rules) make the proposed accounts better with each
import.

## Categorisation rules

Each month, the same payees are on your statement: the supermarket, the power company, the rent.
You do not want to select the same account for them each month.

A **categorisation rule** puts the rows of one counterparty on one account. The counterparty is
the person or company on the other side of a payment. A rule compares the IBAN (the bank account
number) of the counterparty, the name of the payee or the booking text. The plugin keeps the
rules in the file `rules.beancount` of the book.

If no rule applies, the plugin looks at the **earlier transactions** of the book: the account
that you used for the same counterparty before. The summary of an import shows the source of each
proposed account. An account that you select in the preview has priority over the rules and the
earlier transactions.

For example, you select `Expenses:Food:Groceries` for the payee BILLA in the preview. Claude asks
whether to keep your accounts as rules. You agree. On the next import, BILLA has the proposed
account `Expenses:Food:Groceries`, with the source `rule`.

You can also ask Claude in your own words, for example "show my rules", "remove the rule for
BILLA" or "put each payment to PAYPAL Spotify on `Expenses:Communication:Subscriptions`".

Next: each new rule is a change of the book, and [the history records it](#git-history-and-undo).

<details markdown="1">
<summary>Details for the curious</summary>

The kinds of rules and their priority are in the section "Advanced: how the plugin works", entry
[`add_rule`](reference/mcp-tools.md#add_rule).

</details>

## Git history and undo

You imported the wrong statement, or into the wrong account. You want the book as it was before,
without a search for each wrong line.

git saves each change of the book in the history: an import, an entry, a new account, a rule.
Such a saved change is a **commit**. Each change has an id (a short code such as `3f2a9c1`), a
date and a message. To **undo** a change, the plugin **reverts** it: it adds a new change that
takes the old change back. The old change stays in the history, and you can see it.

For example, you type [`/beancount:undo`](reference/commands/undo.md). Claude shows the recent
changes. You select the import of yesterday. The plugin takes it back, and
[`/beancount:status`](reference/commands/status.md) shows the numbers without the import.

The steps are in the guide [Undo a change](guides/undo-a-change.md).

The history is no backup: it is in the same folder as the book. To make a backup, copy the folder
of the book to a second disk. You can also keep the book in a folder that iCloud Drive, OneDrive
or Dropbox copies. Include the hidden `.git` folder: it holds the history. See
[how to show hidden folders](#location-of-your-data).

Next: the plugin needs a program on your computer. See
[where the plugin works](#where-the-plugin-works).

## Where the plugin works

You want to know if the plugin works in your Claude app.

The part of the plugin that does the work runs on your computer. The Claude desktop app starts
it. Thus, the plugin works in these places:

- Cowork in the Claude desktop app, on your computer.
- The **Code** tab of the Claude desktop app.
- The Claude app on your phone, through Dispatch (not tested). The desktop app on your computer does the
  work. See [Use the plugin from your phone](guides/use-the-plugin-from-your-phone.md).

The plugin also shows the book in the browser of the same computer. See
[The page in the browser](#the-page-in-the-browser).

The plugin is tested only in the Claude desktop app. The steps to install it are in the
[quick start](quick-start/claude-desktop.md).

Next: [what the plugin installs](#what-the-plugin-installs) on your computer.

## What the plugin installs

You do not want a change to the programs that are already on your computer.

The plugin keeps its own copy of Beancount and of the programs that Beancount needs, in its own
folder. It does not change other programs on your computer. If Beancount is already on your
computer, the plugin does not use it and does not change it. The two copies can read the same
book.

<details>
<summary>Details for the curious</summary>

- On the first start, uv installs Beancount (`beancount`, with `bean-check`), `beanquery`
  (`bean-query`), `openpyxl`, `mcp`, `uvicorn`, `starlette` and `dulwich`. The versions are in
  `plugin/pyproject.toml`.
- `dulwich` keeps the history of the book in the hidden `.git` folder. A git program on your
  computer can read the same history.
- uv puts these packages in a private virtual environment in the plugin folder
  (`plugin/.venv`). It does not change the Python installation of your computer.
- The book is plain Beancount text. Thus, a Beancount that you already use can read it.
- `uvx fava` gets [Fava](#fava) separately.

</details>

Next: [where your data is](#location-of-your-data).

## Location of your data

You want to know which files the plugin writes, and where, for example for a backup.

| Data | Location |
|---|---|
| The book (a folder of `.beancount` files with its history) | With „Eigene Umsatzlisten übernehmen“ of [`/beancount:onboarding`](reference/commands/onboarding.md): the folder of your bank files. Else the default: `~/.beancount/main`. On Windows: `C:\Users\<you>\.beancount\main`. You can select a different folder: see the guide [Use a different folder for the book](guides/use-a-different-directory.md). |
| Excel workbooks of [`/beancount:report excel`](reference/commands/report.md) | `<book>/reports/`. The history does not save these files (`*.xlsx`). |
| Statements and import proposals before the import | `<book>/.git/beancount-imports/`. The history does not save these files. |
| The approved plan (the budget) | `<book>/plan.beancount`. The history saves this file. See [`approve_plan`](reference/mcp-tools.md#approve_plan). |
| Drafts of a plan | `<book>/.plugin/plans/`, one file for each draft. The history does not save these files. |
| A copy of each approved proposal, for the chart of the page "Aktiver Plan" | `<book>/.plugin/approved/`, one file for each approval. The history does not save these files. |
| Tasks for Claude: the messages that you wrote on a draft | `<book>/.plugin/tasks/`, one file for each task. The history does not save these files. |
| A Testbuch | Default: `~/.beancount/demo-<target group>`, for example `~/.beancount/demo-small-business`. See the guide [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md). |
| Your bank files after a sort | `<book>/Umsatzlisten/<account>/<year>/` and `<book>/Belege/`. The history does not save these files. See [`sort_files`](reference/mcp-tools.md#sort_files). |
| The record of a sort (each move, for the undo) | `<book>/sortierung.json`. The history saves this file. See [`undo_sort`](reference/mcp-tools.md#undo_sort). |
| The saved folder of the book and your name | `~/.beancount/config.json` |
| Receipt photos and PDF files | `~/.beancount/receipts/`. These files are outside the book. Thus, they do not make the history large. |

`~` is your home folder, for example `/Users/<you>` on macOS. A folder with a name that starts
with a dot, such as `.beancount` or `.git`, is **hidden**. Finder and Explorer do not show it.
To show hidden folders:

| System | Step |
| --- | --- |
| macOS Finder | Press Cmd+Shift+. (dot). Press it again to hide them. |
| Windows Explorer | Select **View** > **Show** > **Hidden items**. |

Keep the book in a visible folder, for example `Documents/Beancount`. Then you find the book
easily, and a backup of your documents includes it.

The command [`/beancount:location`](reference/commands/location.md) shows the folder of the
book.

Next: [the page in the browser](#the-page-in-the-browser) shows the book.

## The page in the browser

A chat answer shows one number at a time. Sometimes you want to see the year at a glance: the
expenses of each month, the budget, the list of all transactions.

The plugin has a second entry point to the book: the page "Haushaltsbuch" in your browser. The
chat and the page are equal. They read the same book with the same tools, and you can use them
side by side.

The page opens with "Übersicht": your categories by group, each with its budget, the spent amount
and the remaining amount of the running year. Without a budget, it shows only the spent amount.
Select the period next to the title to show other months, for example "Letztes Jahr".

A line chart above the tables shows the spent amount of each month, with one line for each group.
Search the categories with the search syntax of the list "Journal", for example `gruppe:variabel`,
or press the filter "Über Budget". The chart then shows the categories of the result. If your last
booking is older than today, a note at the top tells how many days ago it was. Then import a bank
statement in the chat.

The section "Berichte" starts with the page "Kennzahlen": a line chart of your income and your
expenses for each complete month of a period, and cards with the key figures of the period and
of the running month, and an outlook. See
[See the key figures of your book](guides/see-the-key-figures-of-your-book.md).

The page also has the report "Jahresbericht", the accounts with their balances "Kontenplan", the
list of all entries "Journal", the events "Ereignisse", the list "Regeln", the page "Allgemein"
with the facts of the book, the list "Daueraufträge" and, in the section "Plan", the page "Neuer
Plan", one page for each draft of a plan and the page "Aktiver Plan". When you approve a plan, the
page "Forecast" in the section "Budget" shows your categories with the amounts of this plan after
your last booking, up to the end of the plan. Without an active plan, it leads you to "Plan
erstellen".

"Kontenplan" has the same period control as "Übersicht". The period applies to the entries and to the sums of
the categories. An account always shows its balance on the day of your last booking. A line chart
above the accounts shows the balance of each account at the end of each month, or the amount of
each category in each month.

Type [`/beancount:report`](reference/commands/report.md) in the chat. The browser opens the page
with your book. When you change the book in the chat, the page shows the change after some
seconds.

The page reads the book. It changes the book in 2 cases only: you approve a draft of a plan, or
you take an approval back. Each other change of the book goes through the chat. On
"Neuer Plan" and on a draft of a plan, you can write a message for Claude: the message is not in
the book, and Claude answers it after you send a prepared message in the chat
([`/beancount:inbox`](reference/commands/inbox.md)). The page comes from
the plugin on your computer. Only your computer can open it, and it works while the Claude
desktop app runs.

Next: [Fava](#fava) is a different program that shows the book in a browser.

## Fava

The page in the browser shows the budget overview, the report and two lists. Sometimes you want to browse all accounts,
and click from a total to its entries.

[Fava](https://beancount.github.io/fava/) is a web interface for Beancount. It reads the book and
shows it in your browser. Fava is not part of the plugin, but it reads the same files.

The steps are in the guide [Examine the book in Fava](guides/examine-the-book-in-fava.md).
