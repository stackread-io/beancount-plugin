# Learn

The concepts of the plugin, in learning order. Each section starts with a problem and gives the
concept that solves it. Read the sections in order: a section uses only the concepts before it.

For the steps of one task, see the [Guides](README.md#guides). For each command, MCP tool and
environment variable, see the [Reference](README.md#reference).

## What the plugin does for you

You want to know where your money goes. A bank app shows one account at a time. A spreadsheet
needs hours of typing each month, and one wrong formula changes each total. A chat with an LLM is
fast, but an LLM can invent a number or change an amount.

The plugin gives you a book of all your accounts, and you keep it in a chat with Claude:

- You import a bank statement or a receipt, or you write a payment in your own words.
- Claude selects the accounts. You check each proposal before it goes into the book.
- [Beancount](https://github.com/beancount/beancount), an open-source bookkeeping program,
  checks each entry and calculates each number. The LLM calculates nothing.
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

The accounts have five kinds. The first part of the name gives the kind:

| Kind | Holds | Example |
| --- | --- | --- |
| `Assets` | What you have | `Assets:Bank:Checking` |
| `Liabilities` | What you owe | `Liabilities:CreditCard` |
| `Income` | Where money comes from | `Income:Salary:Regular` |
| `Expenses` | Where money goes | `Expenses:Food:Groceries` |
| `Equity` | The start values of the [book](#the-book) | `Equity:Opening-Balances` |

The list of accounts is the **chart of accounts**. An account must be open before a transaction
can use it. [`/beancount:init`](reference/commands/init.md) offers a starter chart of accounts
in German (Austria) or English. The MCP tool [`starter_chart`](reference/mcp-tools.md#starter_chart)
makes it.

<details>
<summary>More about the notation</summary>

This notation is the text format of Beancount. A `*` after the date marks a settled
transaction. A `!` marks a transaction that you must check (see
[Proposal and preview](#proposal-and-preview)). The first text is the payee, the second text is
the description. The Beancount site has an
[introduction to journal entries](https://beancount.io/de/blog/2025/09/02/journal-entries-in-beancount).

</details>

Next: [the book](#the-book) keeps these transactions.

## The book

You want your numbers in one place, readable without a special program, and not on a server of
a different company.

The **book** is a Beancount ledger: a directory of plain text files with the extension
`.beancount`. The file `main.beancount` is the start file. It includes the other files. You can
open each file in a text editor. The book is on your computer, in a directory that you select.

The book is also a git repository. git is a program that records each version of a set of files.
Thus, the book has a [history](#git-history-and-undo).

You create the book with [`/beancount:init`](reference/commands/init.md):

```text
/beancount:init Household EUR
```

The plugin creates the directory with `main.beancount`, the files that it includes, and a
`.git` directory.

Next: [Beancount checks](#beancount-does-the-bookkeeping-not-the-llm) each change of the book.
The [location of your data](#location-of-your-data) tells where the book is.

## Beancount does the bookkeeping, not the LLM

An LLM can calculate a wrong total, or change a digit of an amount when it copies a row. In a
book, one wrong number makes each total after it wrong.

**Beancount and the code of the plugin process all transactions deterministically.** The same
input always gives the same result. The LLM does not do these steps:

- **Validation.** `bean-check` examines each change before the server records it. If a
  transaction does not balance, or if an account is not open, the server rejects the change. The
  book does not change.
- **Calculation.** Balances, totals, currency conversions and reports come from Beancount
  (`bean-query`). The LLM does not calculate a number.
- **Statement import.** The plugin reads CSV, OFX, QFX and Bank Austria `.xls` statements with
  its own parser. The rows do not go through the LLM. Thus, the LLM cannot change an amount or a
  date.
- **History.** git records each accepted change. You can see each change and
  [undo it](#git-history-and-undo).

For example, a transaction with a posting to the account `Expenses:Food:Groceries` before you
open this account is rejected. The book does not change. The tool
[`add_transactions`](reference/mcp-tools.md#add_transactions) returns "REJECTED — ledger left
unchanged." and the error of `bean-check`.

Next: if the LLM does not calculate, [what does it do](#the-role-of-the-llm-a-translator)?

## The role of the LLM: a translator

Beancount needs exact entries in its own syntax. You want to write "I paid 54.20 EUR for
groceries", or give a bank statement as it is.

Claude is a translator between you and the MCP tools of the plugin. An MCP tool is a function
that Claude can call. The [MCP tools](reference/mcp-tools.md) are in the Reference.

1. Claude reads your request, for example "I paid 54.20 EUR for groceries" or a bank statement.
2. Claude changes the request into a call to an MCP tool.
3. Beancount and the plugin do the work and send back a result.
4. Claude changes the result into words for you.

Claude also selects the accounts (for example `Expenses:Food:Groceries`). For a text
description or a receipt, Claude writes the proposed entry. Beancount then checks the entry.
Claude cannot record an entry that Beancount rejects.

The plugin does not send data to a server. The book stays on your computer. Claude sees only the
data that it reads for you, for example a statement summary or a query result.

The [README](https://github.com/b0r1sp/beancount-plugin#readme) shows this flow in the architecture image.

Next: before Claude writes an entry, you see a
[proposal](#proposal-and-preview).

## Proposal and preview

Claude can select a wrong account, or read a wrong date on a receipt. You want to see each entry
before it goes into the book.

The plugin first makes a **proposal**. A proposal does not change the book. Claude shows you the
proposal: this is the **preview**. Only after you agree does the plugin write the entries. The
plugin tells Claude to show you each proposal before the server writes it.

- For a statement, [`propose_transactions`](reference/mcp-tools.md#propose_transactions) makes a
  summary: the counts, the date range, the flagged rows and each payee one time. After you agree,
  [`commit_proposal`](reference/mcp-tools.md#commit_proposal) writes it.
- For a receipt,
  [`propose_receipt_transaction`](reference/mcp-tools.md#propose_receipt_transaction) makes the
  proposed entry. A value that Claude is not sure of is **flagged**, not filled in.

A transaction that you must still check has the flag `!` in place of `*`. The report and
[Fava](#fava) show it as pending.

For example, you type [`/beancount:ingest`](reference/commands/ingest.md) with a statement of 42
rows. Claude shows: 42 rows, 1 to 30 November, 2 flagged rows, 11 payees with their proposed
accounts. You change one account. Then the plugin writes the 42 transactions as one change.

Next: [categorisation rules](#categorisation-rules) make the proposed accounts better with each
import.

## Categorisation rules

Each month, the same payees are on your statement: the supermarket, the power company, the rent.
You do not want to select the same account for them each month.

A **categorisation rule** puts the rows of one counterparty on one account. A rule compares the
IBAN of the counterparty, the name of the payee or the booking text. The rules are Beancount
entries in the file `rules.beancount` of the book.

If no rule applies, the plugin looks at the **earlier transactions** of the book (source
`history`): the account that you used for the same counterparty before. The summary of an import shows the source of each proposed
account. An account that you select in the preview has priority over the rules and the earlier transactions.

For example, you select `Expenses:Food:Groceries` for the payee BILLA in the preview. Claude asks
whether to keep your accounts as rules. You agree. On the next import, BILLA has the proposed
account `Expenses:Food:Groceries`, with the source `rule`.

You can also ask Claude in your own words, for example "show my rules" or "put each payment to
PAYPAL Spotify on `Expenses:Communication:Subscriptions`". The kinds of rules and their priority are in the
entry of [`add_rule`](reference/mcp-tools.md#add_rule). The sources of a proposed account are in
the entry of [`propose_transactions`](reference/mcp-tools.md#propose_transactions).
[`list_rules`](reference/mcp-tools.md#list_rules) and
[`remove_rule`](reference/mcp-tools.md#remove_rule) show and remove rules.

Next: each new rule is a change of the book, and [git records it](#git-history-and-undo).

## Git history and undo

You imported the wrong statement, or into the wrong account. You want the book as it was before,
without a search for each wrong line.

Each change of the book is one **commit** in the git history: an import, an entry, a new
account, a rule. A commit has an id, a date and a message. To **undo** a change, the plugin
reverts its commit. The revert is a new commit. The old change stays in the history, and you can
see it.

For example, you type [`/beancount:undo`](reference/commands/undo.md). Claude shows the recent
commits. You select the import of yesterday. The plugin reverts it, and
[`/beancount:status`](reference/commands/status.md) shows the numbers without the import.

The steps are in the guide [Undo a change](guides/undo-a-change.md). The MCP tools are
[`history`](reference/mcp-tools.md#history) and [`revert`](reference/mcp-tools.md#revert).

The book is a git repository of text files. To make a backup, push the repository to a remote.

Next: the plugin needs a program on your computer. See
[where the plugin works](#where-the-plugin-works).

## Where the plugin works

You want to use the plugin in the Claude application that you have.

The MCP server of the plugin runs on your computer. Thus, the plugin works in these applications:

- The Claude desktop app: Cowork and the **Code** tab. Use this application if you are a user.
  See the [quick start for the desktop app](quick-start/claude-desktop.md).
- Claude Code in a terminal or an IDE. Use this application if you are a developer. See the
  [quick start for Claude Code](quick-start/claude-code.md).

The plugin does not work in a chat on claude.ai or in a cloud session. These applications cannot
start a program on your computer.

Next: [what the plugin installs](#what-the-plugin-installs) on your computer.

## What the plugin installs

You do not want a second Python installation, or a change to a Beancount that you already use.

- On the first start, uv installs Beancount (`beancount`, with `bean-check`), `beanquery`
  (`bean-query`), `openpyxl` and `mcp`. The versions are in `plugin/pyproject.toml`.
- uv puts these packages in a private virtual environment in the plugin directory
  (`plugin/.venv`). It does not change the Python installation of your computer.
- If Beancount is already on your computer, the plugin does not use it and does not change it.
  The book is plain Beancount text. Thus, the two versions can read the same book.
- `uvx fava` gets [Fava](#fava) separately.

Next: [where your data is](#location-of-your-data).

## Location of your data

You want to know which files the plugin writes, and where, for example for a backup.

| Data | Location |
|---|---|
| The book (a git repository of `.beancount` files) | Default: `~/.beancount/main`. On Windows: `C:\Users\<you>\.beancount\main`. You can select a different directory: see the guide [Use a different directory for the book](guides/use-a-different-directory.md). |
| Reports | `<book>/reports/`. Git ignores the report files (`*.html`, `*.xlsx`). |
| Statements and import proposals before the import | `<book>/.git/beancount-imports/`. Git does not commit these files. |
| The saved directory of the book | `~/.beancount/config.json` |
| Receipt photos and PDF files | `~/.beancount/receipts/<sha256>`. These files are outside the book. Thus, they do not make the git history large. |

The command [`/beancount:location`](reference/commands/location.md) shows the directory of the
book.

Next: [Fava](#fava) shows the book in a browser.

## Fava

A chat answer shows one number at a time. Sometimes you want to browse all accounts and
transactions, and click from a total to its entries.

[Fava](https://beancount.github.io/fava/) is a web interface for Beancount. It reads the book and
shows it in your browser. Fava is not part of the plugin, but it reads the same files.

The steps are in the guide [Examine the book in Fava](guides/examine-the-book-in-fava.md).
