# MCP tools

The MCP server of the plugin has 50 tools. Claude calls them for you. You select a command or
ask in your own words. You do not call a tool yourself.

Each tool that changes the book first checks the result with `bean-check`. If the check fails,
the book does not change. If it passes, git records the change as a commit. Concept:
[Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm).

While Claude runs a task of the page "Haushaltsbuch", the tools that change the book refuse. See
[`start_claude_task`](#start_claude_task).

## Overview

| Area | Tool | Changes the book |
| --- | --- | --- |
| Book | [`book_location`](#book_location) | No |
| Book | [`set_book_location`](#set_book_location) | No. It changes `~/.beancount/config.json`. |
| Book | [`create_book`](#create_book) | Yes: it creates the book |
| Book | [`create_demo_book`](#create_demo_book) | No. It creates a Testbuch in its own directory and changes `~/.beancount/config.json`. |
| Book | [`book_status`](#book_status) | No |
| Book | [`starter_chart`](#starter_chart) | No |
| Book | [`set_user_name`](#set_user_name) | No. It changes `~/.beancount/config.json`. |
| Folder of files | [`scan_folder`](#scan_folder) | No. It only reads a folder of your files. |
| Folder of files | [`propose_sort`](#propose_sort) | No. It only reads a folder of your files. |
| Folder of files | [`sort_files`](#sort_files) | Yes: it commits `sortierung.json`. It moves files of your folder. |
| Folder of files | [`undo_sort`](#undo_sort) | Yes: it commits `sortierung.json` or its removal. It moves files of your folder back. |
| Write | [`add_transactions`](#add_transactions) | Yes |
| Write | [`open_accounts`](#open_accounts) | Yes |
| Write | [`add_directives`](#add_directives) | Yes |
| Read | [`list_accounts`](#list_accounts) | No |
| Read | [`get_ledger`](#get_ledger) | No |
| Read | [`run_query`](#run_query) | No |
| Read | [`list_transactions`](#list_transactions) | No |
| Read | [`balances`](#balances) | No |
| Read | [`account_balances`](#account_balances) | No |
| Read | [`assess_book`](#assess_book) | No |
| Statement import | [`propose_transactions`](#propose_transactions) | No |
| Statement import | [`commit_proposal`](#commit_proposal) | Yes |
| Rules | [`list_rules`](#list_rules) | No |
| Rules | [`add_rule`](#add_rule) | Yes |
| Rules | [`remove_rule`](#remove_rule) | Yes |
| Debts | [`list_debts`](#list_debts) | No |
| Debts | [`set_debt_data`](#set_debt_data) | The first call: no. The second call: yes. |
| Debts | [`plan_debt_payoff`](#plan_debt_payoff) | No |
| Debts | [`usual_month`](#usual_month) | No |
| Plan drafts | [`list_plan_drafts`](#list_plan_drafts) | No |
| Plan drafts | [`get_plan_draft`](#get_plan_draft) | No |
| Plan drafts | [`save_plan_proposal`](#save_plan_proposal) | No. It writes a draft to `<book>/.plugin/plans/`. A book without the ignore rule for `.plugin/` gets one commit that adds the rule. |
| Plan drafts | [`delete_plan_draft`](#delete_plan_draft) | No. It deletes a draft in `<book>/.plugin/plans/`. |
| Tasks for Claude | [`request_claude_task`](#request_claude_task) | No. It writes a task to `<book>/.plugin/tasks/` and a message to a draft. A book without the ignore rule for `.plugin/` gets one commit that adds the rule. |
| Tasks for Claude | [`list_claude_tasks`](#list_claude_tasks) | No |
| Tasks for Claude | [`start_claude_task`](#start_claude_task) | No. It changes a task and its draft in `<book>/.plugin/`. |
| Tasks for Claude | [`ask_plan_question`](#ask_plan_question) | No. It changes a draft in `<book>/.plugin/plans/`. |
| Tasks for Claude | [`complete_claude_task`](#complete_claude_task) | No. It changes a task in `<book>/.plugin/tasks/`. |
| Tasks for Claude | [`working_state_version`](#working_state_version) | No |
| Plan | [`approve_plan`](#approve_plan) | The first call: no. The second call: yes. |
| Plan | [`active_plan`](#active_plan) | No |
| Receipt import | [`stage_receipt`](#stage_receipt) | No. It stores the file outside the book. |
| Receipt import | [`propose_receipt_transaction`](#propose_receipt_transaction) | No |
| Report | [`generate_report`](#generate_report) | No. It writes a file to `<book>/reports/`. |
| History | [`history`](#history) | No |
| History | [`revert`](#revert) | Yes |
| Browser page | [`open_ui`](#open_ui) | No |
| Browser page | [`book_version`](#book_version) | No |
| Browser page | [`book_info`](#book_info) | No |
| Browser page | [`list_schedules`](#list_schedules) | No |
| Browser page | [`report_book`](#report_book) | No |

Each tool except `book_location`, `set_book_location`, `create_book`, `create_demo_book`,
`book_status`, `starter_chart`, `set_user_name`, `scan_folder`, `propose_sort`, `book_version`
and `working_state_version` needs a book. Without a book, the tool stops with the message
"No book at <directory>. Create one with `create_book` (or the /beancount:onboarding command)."

### Prompt and resource

The server also has a prompt `bookkeeping` and a resource `bookkeeping`. They have the same
text: the bookkeeping rules for each MCP client. Some clients show the prompt, other clients
attach the resource.

## `book_location`

Shows the directory of the book, the source of the setting and whether a book exists there.

No parameters.

The source is one of: the environment variable [`BEANCOUNT_BOOK`](environment.md#beancount_book),
the saved setting of [`set_book_location`](#set_book_location), or the default
`~/.beancount/main`.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `set_book_location`

Saves the directory of the book in `~/.beancount/config.json`. Each tool uses it from the next
call. It does not move or copy a book.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `path` | The full path of a directory. `~` is expanded. The directory does not have to exist. An empty value removes the setting: the book is again in `~/.beancount/main`. | Required |

Returns the new directory and whether a book exists there. Errors: the path is not a full path;
the path is a file. If [`BEANCOUNT_BOOK`](environment.md#beancount_book) is set, the result warns
that the variable overrides the setting.

Concept: [Location of your data](../learn.md#location-of-your-data). Guide:
[Use a different directory for the book](../guides/use-a-different-directory.md)

## `create_book`

Creates a new, empty book: a git repository with `main.beancount` and the other files of a book.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `name` | The name of the book, on one line. It can have letters, digits, spaces and signs such as `&` or `-`. It cannot have a quotation mark (`"`), a backslash (`\`), a line break, a tab or another control character. | `My Books` |
| `currency` | The operating currency. | `USD` |
| `path` | The full path of a directory for the book. If given, the tool also saves it as the location, as [`set_book_location`](#set_book_location) does. | The current location |

Returns the name, the currency, the directory and the commit. Errors:

- The name has a character that it cannot have. The tool creates no directory and no file.
- A book already exists in the directory.
- The directory has files with the names of the files of a book. The tool names them and
  overwrites nothing.
- The currency is not a currency code.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `create_demo_book`

Creates a Testbuch: a book with realistic example data of a target group, in its own directory.
It saves the directory as the location, as [`set_book_location`](#set_book_location) does. Your
own book does not change.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `target_group` | The target group of the Testbuch. Today only `small-business` (Kleinunternehmen) has one. | Required |
| `path` | The full path of a new or empty directory. It must not be inside your book, and your book must not be inside it. | `~/.beancount/demo-<target_group>` |

The tool moves all dates by whole months. The last transaction is then in the last full month
before today. A day that the month does not have becomes the last day of the month: 31 January
becomes 28 February. The tool makes one commit.

Returns the directory, the commit, the number of transactions and the first and the last month.
Errors:

- The target group has no Testbuch. The message names the target groups that have one.
- A book already exists in the directory. The message names the command
  [`/beancount:location`](commands/location.md) to open it.
- The directory is inside your book, or your book is inside the directory.
- You cannot write to the directory.
- The directory is not empty.
- The path is not a full path, or the path is a file.

If [`BEANCOUNT_BOOK`](environment.md#beancount_book) is set, the result warns that the variable
overrides the location.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `book_status`

Summarises the book: name, currency, directory, number of accounts, net worth, net income of the
year to date and the last five commits.

No parameters.

Without a book, it returns "No book yet at <directory>".

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `starter_chart`

Returns a starter chart of accounts as `open` entries. It writes nothing. Accounts that are
already open in the book are left out.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `target_group` | `small-business`: a chart for an Einnahmen-Ausgaben-Rechnung with the Kleinunternehmerregelung, with German names. It has no Vorsteuer account, only an account for the reverse charge. `private`: the household chart `de-AT`. When you set it, `language` has no effect. | Empty: the household chart of `language` |
| `language` | The household chart without a target group: `de-AT` (German names, Austrian terms) or `en`. | `de-AT` |
| `currency` | The currency of the book. Bank, card and loan accounts use only this currency. Category accounts accept each currency. | `EUR` |

Errors: an unknown language, an unknown target group, or a target group without a chart. The target group
`project-manager` has no chart yet. The message names the target groups that have a chart.

Claude shows the chart, you remove what you do not want, and [`open_accounts`](#open_accounts)
opens the rest.

Concept: [Double-entry bookkeeping](../learn.md#double-entry-bookkeeping)

## `set_user_name`

Saves your name in `~/.beancount/config.json`, outside the book. Claude calls it when you tell
your name in the chat, for example "Nenn mich Alex". The name stays on your computer. No commit
records it.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `name` | Your name. Spaces at the start and at the end are removed. More than one space between words becomes one space. An empty value removes the saved name. | Required |

The saved book location does not change. The page "Haushaltsbuch" shows the name on the page
"Einstellungen > Allgemein" and in the user menu. Without a name, the page "Allgemein" shows
"Kein Name" and the user menu shows "Benutzer".

Concept: [The page in the browser](../learn.md#the-page-in-the-browser)

## `scan_folder`

Reads a folder of downloaded files on your computer and tells what is in it: bank exports, PDF
files, images and other files. It writes nothing. It does not move or rename a file. It needs no
book.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `path` | The full path of the folder, for example `/Users/<you>/Documents/Bank`. `~` is expanded. | Required |

The tool reads the folder and its sub-folders in name order (capital and small letters are
equal), at most 500 files. It does not read hidden files, hidden folders or symbolic links. If
the folder has a book, the tool does not list the files of the book: `main.beancount`, the files
that it includes, `.gitignore` and `sortierung.json`.

Each file has one kind:

| Kind | Meaning |
| --- | --- |
| `statement` | A bank export that [`propose_transactions`](#propose_transactions) reads: CSV, OFX, QFX or a Bank Austria export. The result gives the IBAN of the account, if the file name, the first lines or a column of the own account name it, the first and the last date and the number of rows. |
| `pdf` | A PDF file. The tool does not read its content. |
| `image` | A photo or a scan. The tool does not read its content. |
| `other` | Each other file, with the reason. Example: a table without a date and an amount in one row. |

Returns the folder, the files with their kind, whether the file is directly in the folder, the
number of files of each kind, the number of skipped hidden entries, and whether the folder has a
book. Statements without an IBAN come in groups: files with the same columns and the same file
name pattern, for example `kreditkarte-2025-11.csv` and `kreditkarte-2025-12.csv`. Each group
has an `id` (`grp_…`). The `id` is the same in each scan of the same files. With more
than 500 files, the result says that the tool stopped after 500 files.

Errors: the path is empty or not a full path; no folder is at the path; the path is a file; the
path is your home folder; the path is the root of a drive.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `propose_sort`

Plans the sort of the files directly in a folder. It writes nothing. It does not move or rename a
file. It needs no book.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `path` | The full path of the folder, as for [`scan_folder`](#scan_folder). | Required |
| `account_names` | The short name of each account that you confirmed. The key is the IBAN of the account or the id of a group of statements without an IBAN (`grp_…`). Example: `{"AT611904300234573201": "Girokonto"}`. The name is the name of the folder of the account. | None |

The tool reads the folder with [`scan_folder`](#scan_folder) and plans a move for each file
directly in the folder:

| Kind | Target |
| --- | --- |
| `statement` | `Umsatzlisten/<name of the account>/<year of the last row>/` |
| `pdf`, `image` | `Belege/` |
| `other` | No move. The file stays. |

No file gets a new name. A file in a sub-folder stays. A statement without a name in
`account_names` stays.

Returns the folder, a `proposal_id`, each move (the old and the new place of the file), the new
folders, the files that stay with the reason, and whether the folder has a book. `problems`
lists each target where a file or folder exists already, each target of two files, and each
part of a target that is a file. While a problem is open, [`sort_files`](#sort_files) does not
start.

Errors: the errors of [`scan_folder`](#scan_folder); an account name that cannot be a folder
name, for example a name with `/` or `:`; two names for one account.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `sort_files`

Moves the files of a proposal of [`propose_sort`](#propose_sort) into their folders. Claude calls
it only after your yes.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `path` | The full path of the folder of the proposal. | Required |
| `proposal_id` | The `proposal_id` of [`propose_sort`](#propose_sort). | Required |

The folder needs a book (`main.beancount`). The tool checks all moves again before the first
move. It moves all files or no file. It overwrites no file and deletes no file. If a move fails,
the tool moves the files of the moves before it back.

It writes the record `sortierung.json` into the book folder and commits it. The record lists
each move. The moved files stay outside the history of the book.

Returns the folder, each move, the new folders, the name of the record and the commit.

Errors: no book in the folder (create it with [`create_book`](#create_book) and the `path` of
the folder); an unknown `proposal_id` (a proposal lives only until the server stops); a proposal
of a different folder; a proposal without moves; a target that exists; a file that is not at
its place any more or that changed after the proposal; a `sortierung.json` that cannot be read.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `undo_sort`

Moves the files of the last sort of [`sort_files`](#sort_files) back to their old places.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `path` | The full path of the folder of the sort. | Required |

A file goes back if it is still at its place of the sort and its old place is free. Each other
file stays where it is. The tool removes each empty folder that the sort made. It removes the
sort from `sortierung.json`, and the file after the last sort, as one commit. It deletes no file
of yours.

Returns the files that went back, the files that stay with the reason, the removed folders and
the commit.

A place in `sortierung.json` that is not a place of the sort stays as it is. Example: a
file of the book.

Errors: no book in the folder; no `sortierung.json` in the folder; a `sortierung.json` that
cannot be read or that lists no sort.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `add_transactions`

Adds one or more transactions in Beancount syntax to the book, as one commit.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `beancount_text` | The transactions in Beancount syntax. The postings must balance. The accounts must be open. | Required |

Returns the commit. If `bean-check` rejects the text, it returns "REJECTED — ledger left
unchanged." and the errors. The book does not change.

It does not accept `custom` entries. Only [`add_rule`](#add_rule), [`remove_rule`](#remove_rule)
and [`commit_proposal`](#commit_proposal) write rules.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `open_accounts`

Adds `open`, `close` or `commodity` entries to the book, as one commit.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `beancount_text` | The entries, for example `2026-01-01 open Assets:Checking EUR`. | Required |

Returns the commit, or "REJECTED — ledger left unchanged." and the errors. It does not accept
`custom` entries.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `add_directives`

Adds entries of each kind (`open`, `balance`, transactions, prices) to the book, as one commit.
The plugin puts each entry into the file for its kind.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `beancount_text` | The entries in Beancount syntax. | Required |
| `message` | The commit message. | `Update ledger via AI` |

Returns the commit, or "REJECTED — ledger left unchanged." and the errors. It does not accept
`option`, `plugin`, `include` or `custom` lines, also when they are indented.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `list_accounts`

Lists each account that is open in the book.

No parameters.

Returns one account in each line, or "(no accounts yet)".

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `get_ledger`

Returns the full text of the book: accounts, transactions and prices.

No parameters.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `run_query`

Runs a query in the Beancount Query Language (BQL) with `bean-query`. It runs only one statement
that reads the book: a statement that starts with `SELECT`, `BALANCES`, `JOURNAL` or `PRINT`.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `bql` | The query, for example `SELECT account, sum(position) WHERE account ~ 'Expenses' GROUP BY account`. | Required |

Returns the rows as JSON, or "(no rows)". A query with an error returns the error of
`bean-query`.

The tool refuses these texts and runs nothing:

- A command of the `bean-query` shell, for example `.output` or `run`.
- A text that starts with `-`.
- A statement that does not read the book, for example `CREATE TABLE` or `INSERT`.
- A second statement after `;`. Send each statement in its own call.

For a refused text, it returns a message that starts with "The query did not run." The message
names the cause.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `list_transactions`

Lists the transactions of the book as data, one entry for each transaction with its postings.
For a sum, a count, a balance
or a filter on an account, [`run_query`](#run_query) gives a shorter answer.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `date_from` | The first day of the period, as an ISO date, for example `2026-12-01`. The day is included. | Empty: from the first transaction |
| `date_to` | The last day of the period, as an ISO date. The day is included. | Empty: to the last transaction |

Returns two values:

| Value | Meaning |
| --- | --- |
| `operating_currency` | The first operating currency of the book. Empty when the book sets none. |
| `transactions` | The transactions of the period, in the order of the date. |

Each transaction has these values:

| Value | Meaning |
| --- | --- |
| `id` | An id of the transaction. It stays the same while the transaction does not change. It does not depend on the line in the file or on the period. |
| `date` | The date, as an ISO date. |
| `flag` | `*` for a booked transaction, `!` for an open transaction, or a different flag of Beancount. |
| `payee` | The payee. Empty when the transaction has none. |
| `narration` | The narration. Empty when the transaction has none. |
| `tags` | The tags without `#`, in alphabetical order. |
| `where` | The file, relative to the directory of the book, and the line. |
| `postings` | Each posting with `account`, `amount` and `currency`. `amount` is a decimal string with a point, for example `-64.37`. Beancount computes an amount that the book leaves out. |

Errors: `date_from` or `date_to` is not an ISO date; `date_from` is after `date_to`.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `balances`

Shows the balance of each account.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `account_filter` | A regular expression for the account names, for example `Assets` or `Expenses:Food`. | All accounts |

Returns one account and its balance in each line, or "(no balances)".

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `account_balances`

Gives the balance of today of each open account below `Assets` and `Liabilities`. The browser
page of a plan draft shows these balances in the tab "Konten und Schulden".

No parameters.

| Field | Meaning |
| --- | --- |
| `as_of` | The date of the balances: today. |
| `currency` | The operating currency of the book. |
| `accounts` | One item for each account, in the order of the account names. |

| Field of an account | Meaning |
| --- | --- |
| `account` | The account, for example `Assets:Bank:Giro`. |
| `name` | The short name of the account, for example `Giro`. |
| `kind` | `asset` for an account below `Assets`, `liability` for an account below `Liabilities`. |
| `balance` | The balance in the operating currency, with the sign of the book: a debt is below 0. |

The tool does not convert a currency. An account that has amounts only in a different currency
is not in the list. For the other accounts and currencies, use [`balances`](#balances).

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `assess_book`

Examines the book and returns calculated facts as JSON:

- the window of the data,
- income and expenses for each month, and cash,
- run rate and runway,
- the shares of the categories,
- the largest changes between two months,
- unusually large postings,
- gaps in the data.

No parameters.

Each month has the field `complete`. Only complete months go into an average. A figure with
`sufficient: false` has too little data: the result names the missing data, not a number. If the
book cannot be examined, it returns "Could not assess the book:" and the reason.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `propose_transactions`

Reads a bank or card statement for one account and makes a proposal. It does not change the
book. The rows do not go through Claude. Thus, the size of the statement is not a problem for
Claude.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `account` | The account of the statement, for example `Assets:Bank:Giro`. | Required |
| `file_path` | The full path of the statement file. It must be a regular file. The server reads the file in place. It does not copy the file into the book. Maximum 8 MB. | One source is required |
| `statement_id` | The id (`stm_…`) of a statement that the plugin already keeps. | One source is required |
| `content` | The text of the statement, or its bytes in base64. Only for a client without file access. | One source is required |
| `content_encoding` | `auto`, `text` or `base64`: the encoding of `content`. | `auto` |
| `filename` | The name of the file, for the record. | The name in `file_path` |
| `file_format` | `auto`, `csv`, `ofx` or `qfx`. With `auto`, the plugin also finds a bank export by its content. | `auto` |
| `currency` | The currency of the statement. | The currency column of the file, else the currency of the `open` entry of the account |
| `amount_shape` | `signed`, `debit_credit` or `balance`. | `auto` |
| `columns` | JSON that maps the columns, for example `{"date": "Posted Date", "amount": "Amount"}`. | Found in the file |
| `date_format` | The date format, in `strptime` syntax. | Found in the file |
| `delimiter` | The delimiter of a CSV file. | Found in the file |
| `decimal_separator` | The decimal separator. | Found in the file |
| `sign` | `normal` or `inverted`: is a positive amount money in or money out? | `auto` |
| `opening_balance` | The opening balance, for the `balance` shape. | None |
| `counter_account` | The account of the other side for each row. | None |

Give exactly one of `file_path`, `statement_id` and `content`. Else the tool stops and reads
nothing.

Returns a summary as JSON, not the rows: `proposal_id`, `counts`, `date_range`, `totals`, the
column `mapping`, the `flagged` rows with the reason, and `payees`. The mapping tells what the
plugin assumed, and why: for example, whether the running balance confirmed the sign of the
amounts.

**Payees.** Each payee is shown one time, with the number of rows and the net amount. If the
statement has an IBAN column, the plugin identifies the payee by the IBAN of the counterparty.
`names` lists the spellings of the name. The name of a counterparty can change from one booking
to the next. The IBAN does not change. Each entry records the IBAN as `counterparty-iban`
metadata. A row without an IBAN (a card payment, or a statement from a country without IBANs)
is identified by the name.

**Proposed accounts.** Each payee has a `category`: the proposed account and its source.

| Source | Meaning |
| --- | --- |
| `rule` | A [rule](#add_rule) applies. |
| `history` | All earlier transactions of the account with the same counterparty (by IBAN, else by name) used this account. `seen` gives the number. |
| `ambiguous` | Earlier transactions used different accounts. The plugin proposes no account. `alternatives` lists them, and you select one. |
| `none` | No rule and no history. The row goes to `Expenses:Unclassified` or `Income:Unclassified`. |
| `mixed` | The rows of one payee got different accounts, for example from a `text` rule. |

A rule has priority over the history. A rule with an error is ignored and named in `notes`.

**Bank Austria export.** The plugin recognises the Bank Austria "Umsatzliste" (`.xls`) by its
content. The file has two sides for each booking: the payer (Auftraggeber) and the payee
(Empfänger). One side is your own account. The plugin uses the other side as the counterparty.
`mapping.bank` names the bank. `mapping.own_iban` is your own IBAN. `mapping.own_iban_source`
tells where the plugin found it, in this sequence:

1. The `iban:` metadata on the `open` entry of the account. This is the best source.
2. The IBAN in the file name. Bank Austria puts it there.
3. The IBAN that is in each booking with two account numbers.

Add your IBAN to the account like this:

```beancount
2025-01-01 open Assets:Bank:BankAustria:Giro EUR
  iban: "AT61 1904 3002 3457 3201"
```

If the plugin cannot find your IBAN, it stops the import. The book does not change.

Errors: no account; not exactly one source; a path that is not a regular file, for example a
directory or a named pipe; a file larger than 8 MB; a file that the plugin cannot read; the
currency is not clear.

Concept: [Proposal and preview](../learn.md#proposal-and-preview)

## `commit_proposal`

Writes a proposal of [`propose_transactions`](#propose_transactions) into the book, as one
commit. The plugin writes the transactions from the rows that it read. Claude selects the
accounts, but does not type an amount.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `proposal_id` | The id from `propose_transactions`. | Required |
| `overrides` | JSON with the accounts that you selected: `{"payees": {"<payee>": "<account>"}, "rows": {"<import id>": "<account>"}}`. `skip` as the account leaves the payee or the row out. | None |
| `open_new_accounts` | `true` opens the accounts of the overrides that are not open yet, in the same commit. | `false` |
| `remember` | `true` also keeps each account of `overrides.payees` as a rule, in a second commit. | `false` |

An account in `overrides` has priority over the rules and the history. A payee key is the
`payee` of the proposal: an IBAN or a name. A payee without an account stays on
`Expenses:Unclassified` or `Income:Unclassified`.

A row that a different import already wrote is skipped. Thus, an overlapping statement does
not book a row two times. A second call with the same `proposal_id` is refused and writes
nothing.

With `remember=true`, each payee becomes a rule in `rules.beancount`: an IBAN becomes an `iban`
rule, a name becomes an exact `payee` rule. The accounts of `overrides.rows` and `skip` do not
become rules. If a rule fails, the import stays: `remembered.error` gives the reason. For a
book without `rules.beancount`, see [`add_rule`](#add_rule).

Returns JSON with the commit, the counts, the source of each account (`categorised_by`), the
skipped rows and the kept rules (`remembered`). Errors: an account is not open (the tool names
it); `bean-check` rejects the result; an unknown `proposal_id`; `overrides` is not valid JSON.
After an error, the book does not change.

Concept: [Proposal and preview](../learn.md#proposal-and-preview)

## `list_rules`

Lists the categorisation rules of the book, the rule that applies first at the top, with the
file of each rule.

No parameters.

Returns four values:

| Value | Meaning |
| --- | --- |
| `rules_file` | `exists` tells whether `rules.beancount` exists. `included` tells whether `main.beancount` includes it. |
| `rules` | The rules that the book uses, in the order in which the book applies them. Each rule has `kind`, `pattern`, `account`, `date` and `where` (the file and the line). |
| `problems` | One English sentence for each rule that the book skips, for example for an account that is not open. |
| `skipped` | The rules that the book skips, in the order of `problems`. Each rule has `where`, `kind`, `pattern` and `account` as the book has them, and `reason`. |

`reason` is one of these codes:

| Code | The book skips the rule because |
| --- | --- |
| `account_not_open` | The account is not open. |
| `bad_account` | The account is not written as an account name, for example in quotation marks. |
| `bad_pattern` | The pattern is empty, has more than one line, is not in quotation marks or is not a regular expression. |
| `bad_iban` | The pattern of an `iban` rule is not an IBAN. |
| `unknown_kind` | The kind is not `iban`, `payee` or `text`. |
| `other` | A different cause, for example a missing value. `problems` tells it. |

The page "Haushaltsbuch" calls this tool for its list "Regeln". The column "Reihenfolge" shows the
place of each rule in this order. The list shows a skipped rule with the status "Fehler".

Concept: [Categorisation rules](../learn.md#categorisation-rules)

## `add_rule`

Adds a categorisation rule and commits it. A rule puts the imported rows of a counterparty on
one account. A rule with the same kind and pattern is replaced.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `kind` | `iban`, `payee` or `text`. See the table below. | Required |
| `pattern` | An IBAN for `iban`. A regular expression for `payee` and `text`. | Required |
| `account` | The account for the rows. It must be open. | Required |

| Kind | Compares |
| --- | --- |
| `iban` | The IBAN of the counterparty. |
| `payee` | A regular expression in the name of the payee. Upper and lower case are the same. |
| `text` | A regular expression in the booking text. Use it for payment providers, for example PayPal. One PayPal IBAN is used for many merchants. |

A `text` rule has priority over an `iban` rule. An `iban` rule has priority over a `payee` rule.
If two rules of the same kind apply, the newer rule applies.

The rules are Beancount entries in the file `rules.beancount`:

```beancount
2026-12-01 custom "rule" "iban"  "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
2026-12-01 custom "rule" "payee" "BILLA|HOFER"              Expenses:Lebensmittel
2026-12-01 custom "rule" "text"  "PAYPAL.*Steam"            Expenses:Freizeit:Spiele
```

The plugin checks each rule before it writes it. Errors: an unknown kind; an account that is not
open; a pattern that is not correct. If `rules.beancount` does not exist, the tool creates it and
adds `include "rules.beancount"` to `main.beancount`.

Concept: [Categorisation rules](../learn.md#categorisation-rules)

## `remove_rule`

Removes the rule with this kind and pattern from `rules.beancount` and commits the change.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `kind` | `iban`, `payee` or `text`. | Required |
| `pattern` | The pattern of the rule, as `list_rules` shows it. | Required |

A rule in a different file of the book is named, not removed. Remove it in that file yourself.
Error: no rule with this kind and pattern is in the book.

Concept: [Categorisation rules](../learn.md#categorisation-rules)

## `list_debts`

Lists each debt of the book with its balance, its interest rate and its minimum payment. A debt
is an open account below `Liabilities` that owes an amount today. An account with a balance of 0
is not in the list.

No parameters.

`as_of` is the date of the balances: today. `debts` has one item for each debt:

| Field | Meaning |
| --- | --- |
| `account` | The account, for example `Liabilities:Bank:Kredit`. |
| `name` | The short name of the account, for example `Kredit`. |
| `balance`, `currency` | The amount that the account owes, as a positive number, in the currency of the account. If the account owes nothing in that currency: the first currency in which it owes an amount. |
| `interest_rate` | The interest rate of a year in percent. `null` if the book does not have it. |
| `minimum_payment` | The minimum payment of a month. `null` if the book does not have it. |
| `missing` | The values that the book does not have: `interest_rate`, `minimum_payment`. |
| `text` | The balance and the two values in the German format, for example `4,5 % pro Jahr`. |
| `problems` | Each value in the book that is not usable, for example text in place of a number. The tool handles such a value as missing. Empty: each value is usable. |
| `other_currencies` | Each other currency in which the account has a balance. The tool does not add it to `balance`. Empty: the account has one currency. |

`message` is a summary in German. Claude asks you for a missing value and writes it with
[`set_debt_data`](#set_debt_data). The browser page of a plan draft shows the interest rate and
the minimum payment of each debt in the tab "Konten und Schulden".

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `set_debt_data`

Sets the interest rate and the minimum payment of one debt. The tool needs two calls. The first
call shows the change and writes nothing. The second call writes the change as one commit.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `account` | The account of the debt, for example `Liabilities:Bank:Kredit`. It must be an open account below `Liabilities`. An account with a balance of 0 is accepted: the preview tells that it owes nothing today. | Required in the first call |
| `interest_rate` | The interest rate of a year in percent, from 0 to 100, with 2 decimal places at maximum. For example `4,5`. | Empty: the value does not change |
| `minimum_payment` | The minimum payment of a month in the currency of the account, 0 or more, with 2 decimal places at maximum. For example `150`. | Empty: the value does not change |
| `proposal_id` | The id (`dbt_…`) from the first call. Give only this parameter in the second call. | None |

The first call needs one value or both values. A comma or a point is the decimal sign. It returns
JSON with a `proposal_id`, the `changes`, the `open` entry before and after the change
(`entry_before`, `entry_after`) and a `message` in German. Claude shows you the message and waits
for your answer.

The second call writes the values as metadata of the `open` entry of the account:

```beancount
2024-01-01 open Liabilities:Bank:Kredit EUR
  zinssatz: 4.5
  mindestrate: 150.00
```

It returns JSON with the commit and the two values of the account. To remove the values again,
undo the commit with [`revert`](#revert).

Errors: an interest rate below 0 or above 100; a minimum payment below 0; a value that is not a
number, has more than 2 decimal places or has a different unit; no value; an account that is not an open account below
`Liabilities`; an `open` entry in a file outside the folder of the book; an unknown `proposal_id`
or one that the tool already wrote; an `open` entry that changed after the first call;
`bean-check` rejects the result; a task of the page runs, and no preview of the same account and
values was on the page before the task started ([`start_claude_task`](#start_claude_task)). After an error,
the book does not change.

Concept: [Proposal and preview](../learn.md#proposal-and-preview)

## `plan_debt_payoff`

Calculates a plan that pays all debts of the book by a month. The tool does the arithmetic:
Claude does not calculate an amount of a debt plan itself. The tool writes nothing.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `goal_month` | The month in which the last debt must be paid, `YYYY-MM`. | Required |
| `first_month` | The first month of the plan, `YYYY-MM`. Not before the month after today. | The month after today |
| `order` | Which debt gets the rest of the payment after each minimum payment. `highest_rate`: the highest interest rate first. `smallest_balance`: the smallest balance first. | `highest_rate` |
| `surplus_share` | The largest part of the surplus that the plan can use, in percent, a whole number from 0 to 100. The surplus is the income minus the expenses of a usual month. | `0`: the plan does not use the surplus |
| `saving_share` | The largest part of the saving amount that the plan can use, in percent, from 0 to 100. | `0` |
| `saving_accounts` | The open accounts below `Assets` that you save to. Their deposits of a month, minus the withdrawals, are the saving amount. | None |
| `variable_share` | The largest part of the variable expenses that the plan can use, in percent, from 0 to 100. | `0` |
| `variable_accounts` | The accounts below `Expenses` that you can lower. | None |

The three parts are the sources of extra money for the debts. Claude asks you which sources the
plan can use.

The tool reads these numbers from the book:

- The debts, as [`list_debts`](#list_debts) shows them: the balance of today, the interest rate
  and the minimum payment.
- The usual month: the average of the last 3 complete months for each category of income and
  expenses. A book with fewer complete months uses the months that it has. A category with a
  booked amount in some of these months and not in each one is "not each month". It is in no sum
  and not in the plan. A payment to a debt and a deposit to a saving account are also categories. A transaction
  with a posting to an `Equity` account, for example an opening balance, is no payment and no
  deposit.

The tool calculates each month of the plan in this sequence:

1. The interest of a debt is its balance × interest rate / 12, rounded to the cent.
2. Each debt gets its minimum payment.
3. The rest of the payment goes to the first debt of the `order`. When a debt is paid, its
   payment goes to the next debt.

The payment of a month is the smallest amount, in steps of 10, that pays all debts by
`goal_month`. It is never more than the debt payments of the usual month plus the parts that
you allowed. The plan takes the extra amount first from the surplus, then from the saving
amount, then from the variable expenses. The plan does not count a new purchase on a debt
account.

Returns JSON:

| Field | Meaning |
| --- | --- |
| `reachable` | `false` if the allowed amounts do not pay all debts by the `goal_month` that you gave. |
| `first_month`, `wanted_month`, `goal_month`, `months` | The first month, the month that you gave, the month in which the plan pays the last debt, and each month of the plan. If `reachable` is `false`, `goal_month` is the earliest possible month and the plan is the plan for that month. |
| `payment` | The sum of the debt payments of a month. The last month can have less. |
| `usual_payment`, `extra` | The debt payments of the usual month, and the part of `payment` above them. |
| `sources` | Where the extra amount comes from: `surplus`, `saving`, `variable`, each with its amount of a month. |
| `debts` | Each debt in the order of the payments: for each month the `interest`, the `payment` and the `balance` at the end of the month; the month of the last payment (`paid_off_month`); the sums `payments_total` and `interest_total`. |
| `interest_total` | The interest of all debts until the goal. |
| `usual_month` | The `months` of the average, the `categories` with their amounts, the categories that are `not_each_month`, and the sums `income` and `expenses`. |
| `amounts` | The amount of each category for each month of the plan, in the form that [`save_plan_proposal`](#save_plan_proposal) needs. No amount is below 0. The amounts of a month outside `Income` are never more than the income of the usual month. |
| `message` | A summary in German, with the amounts in whole euros. |

Errors: a debt without an interest rate or a minimum payment (the message names the account;
set the values with [`set_debt_data`](#set_debt_data)); a debt in a currency that is not the
currency of the book; no debt; no complete month with transactions; a month that does not have
the form `YYYY-MM`; a `goal_month` before `first_month`; a `first_month` that is not after the
month of today; an unknown `order`; a part that is not a whole number from 0 to 100; a saving
account that is not an open account below `Assets`; a variable account without a booked amount
in each month of the average; minimum payments that are more than the usual month allows;
payments that do not pay the debts in 50 years.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `usual_month`

Gives the usual month of the book: the average of each category of income and expenses.
[`plan_debt_payoff`](#plan_debt_payoff) calculates with the same numbers. The browser page of a
plan draft shows them in the column "Durchschnitt", next to the proposal. The tool writes nothing.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `saving_accounts` | The open accounts below `Assets` that you save to. Their deposits of a month, minus the withdrawals, are a category. | None: a transfer to an account below `Assets` is no category |

| Field | Meaning |
| --- | --- |
| `months` | The complete months of the average, the oldest first: the last 3 complete months, or the complete months that the book has. |
| `categories` | Each category with a booked amount in each of these months: the `account`, the short `name`, the `kind` (`income`, `expense`, `saving`, `debt`), the `amount` of a month and the number of `booked_months`. A payment to a debt of [`list_debts`](#list_debts) has the kind `debt`. |
| `not_each_month` | Each category with a booked amount in some of these months and not in each one. It is in no sum. |
| `income`, `expenses` | The sum of the `income` categories, and the sum of all other categories. |

Errors: a saving account that is not an open account below `Assets`.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `list_plan_drafts`

Lists the drafts of a plan of the book, in the order of their names. A draft is a plan that you
did not approve yet. It changes no report and no budget.

No parameters.

Returns JSON with the list `drafts`. Each draft has these fields:

| Field | Meaning |
| --- | --- |
| `id` | The identifier of the draft. The other tools use it. |
| `name` | The name of the draft. |
| `state` | `wartet`: a message waits for Claude. `rechnet`: Claude works on it. `frage`: Claude asked a question. `vorschlag`: the draft has a proposal. |
| `messages` | The chat of the draft. Each message has `author` (`du` or `claude`), `time`, `text` and, for a question of Claude, at most 3 `answers`. |
| `proposal` | The proposal, or `null`. See [`save_plan_proposal`](#save_plan_proposal). |

Concept: [Location of your data](../learn.md#location-of-your-data)

## `get_plan_draft`

Reads one draft of a plan: its chat and its proposal.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `draft_id` | The `id` of the draft, as `list_plan_drafts` shows it. | Required |

Returns JSON with the fields of a draft. See [`list_plan_drafts`](#list_plan_drafts). Error: the
book has no draft with this `id`.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `save_plan_proposal`

Checks a proposal for a plan and stores it on a draft, with the answer text of Claude. The tool
does not change the budget of the book.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `proposal` | The proposal. See the table below. | Required |
| `answer` | The text of Claude that explains the proposal. The tool adds it to the chat of the draft. | Required |
| `draft_id` | The `id` of an existing draft. Empty: the tool creates a draft. | Empty |
| `name` | The name of a new draft. With `draft_id`: the new name of the draft. | Empty |

| Field of `proposal` | Meaning |
| --- | --- |
| `goal_kind` | The kind of goal, for example `schulden`. |
| `goal_text` | The goal in your words. |
| `first_month` | The first month of the plan, `YYYY-MM`. |
| `goal_month` | The month in which the plan reaches the goal, `YYYY-MM`. |
| `reachable` | `false`: the numbers do not reach the goal by the month that you wanted. |
| `amounts` | For each account, the amount of each month: `{"Expenses:Wohnen:Miete": {"2027-01": "950.00"}}`. |
| `wanted_month` | The month of the goal that you wanted, `YYYY-MM`. A proposal with `reachable` `false` needs it. Optional for each other proposal. |
| `payment`, `interest_total`, `debts` | Optional, for a debt plan: the values of the same names in the result of [`plan_debt_payoff`](#plan_debt_payoff). The page of the draft shows them: the payment of a month, the interest until the goal and the chart of the debts. |

The tool refuses a proposal with one of these problems. The message names the problem and the
repair. No draft changes.

- An account that the book does not have, in `amounts` or in `debts`.
- `reachable` is `false`, and `wanted_month` is missing.
- An amount below 0.
- A month before `first_month`.
- A `goal_month` before `first_month`.
- A month whose amounts are more than the income of a usual month. The amounts of the accounts
  under `Income` do not count. The income of a usual month is the average of the last 3 complete
  months. A book with fewer complete months uses the months that it has. An income account
  without an amount in each of these months does not count.

Returns a message with the name and the `id` of the draft. The draft gets the state `vorschlag`.

A book from before this tool gets the ignore rule for `.plugin/` in one commit, on the first
draft. The location of the drafts is in [Location of your data](../learn.md#location-of-your-data).

Concept: [Location of your data](../learn.md#location-of-your-data)

## `delete_plan_draft`

Deletes one draft of a plan, with its chat and its proposal. Claude asks you first.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `draft_id` | The `id` of the draft, as `list_plan_drafts` shows it. | Required |

The tool also deletes each task for Claude of the draft. The book and each other draft do not
change. [`revert`](#revert) does not bring a deleted draft
back, because the history does not save a draft. Returns JSON with the fields `id` and `name` of
the deleted draft and `result`, one line of text for you. Error: the book has no draft with this
`id`.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `request_claude_task`

Stores a message that you wrote on a page of the app as a task for Claude. The page calls this
tool. Claude runs the task with [`/beancount:inbox`](commands/inbox.md).

| Parameter | Meaning | Default |
| --- | --- | --- |
| `kind` | The kind of task. `plan`: a message on a draft of a plan. | Required |
| `text` | Your message. | Required |
| `draft_id` | The `id` of an existing draft. Empty: the tool creates a draft. Its name is the start of the message, at most 28 characters. | Empty |

The draft gets the message and the state `wartet`. Returns JSON with the fields of the task:

| Field | Meaning |
| --- | --- |
| `id` | The identifier of the task. The other tools use it. |
| `kind` | The kind of task: `plan`. |
| `draft_id` | The `id` of the draft that has the message. |
| `text` | Your message. |
| `message_index` | The position of your message in `messages` of the draft, from 0. |
| `state` | `wartet`: the task waits for Claude. `rechnet`: Claude works on it. `erledigt`: the task is done. |
| `time` | The time when the tool stored the task. |
| `prompt` | The sentence that you send in the Claude desktop app to start the task. It names the draft and `/beancount:inbox`. |

Errors: a `kind` that the tool does not know, an empty `text`, a `draft_id` that the book does not
have. No file changes.

A book from before this tool gets the ignore rule for `.plugin/` in one commit, as with
[`save_plan_proposal`](#save_plan_proposal).

Concept: [Location of your data](../learn.md#location-of-your-data)

## `list_claude_tasks`

Lists the open tasks for Claude, the oldest first. A task is open in the states `wartet` and
`rechnet`. The task of a deleted draft is not in the list.

No parameters.

Returns JSON with the list `tasks`. Each task has the fields of
[`request_claude_task`](#request_claude_task).

Concept: [Location of your data](../learn.md#location-of-your-data)

## `start_claude_task`

Sets a task and its draft to the state `rechnet`: the draft shows that Claude works on the
message.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `task_id` | The `id` of the task, as `list_claude_tasks` shows it. | Required |

Returns JSON with the fields of the task. A task in the state `rechnet` starts again without a
change: [`working_state_version`](#working_state_version) keeps its value. A draft that already
has the answer of Claude to the message keeps its state. Errors: the book has no task with this
`id`, the task is done, or its draft is deleted.

While a task runs, these tools refuse and do not change the book:
[`add_transactions`](#add_transactions), [`open_accounts`](#open_accounts),
[`add_directives`](#add_directives), [`commit_proposal`](#commit_proposal),
[`add_rule`](#add_rule), [`remove_rule`](#remove_rule), [`approve_plan`](#approve_plan),
[`revert`](#revert), [`sort_files`](#sort_files) and [`undo_sort`](#undo_sort). Their message
names the task and how to end it. All other tools work during a task.
[`set_debt_data`](#set_debt_data) also works, with a limit: during a task, it writes only values
whose preview was on the page before the task started. The task stops the other writes until
one of these events:

- Claude ends the task with [`complete_claude_task`](#complete_claude_task).
- You delete the draft of the task on the page.
- 30 minutes pass after the start of the task.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `ask_plan_question`

Stores one question of Claude in the chat of a draft. You answer on the page of the draft.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `draft_id` | The `id` of the draft. | Required |
| `text` | The question. | Required |
| `answers` | At most 3 answers that you can select. The answer that Claude recommends is first. Empty: the question needs a text from you, for example an amount. | Empty |

The draft gets the state `frage`. Returns a message with the name of the draft. Errors: more than
3 answers, an empty question or answer, a `draft_id` that the book does not have. The draft does
not change.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `complete_claude_task`

Ends a task: sets it to the state `erledigt`. The draft does not change.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `task_id` | The `id` of the task, as `list_claude_tasks` shows it. | Required |

Returns a message with the `id` of the task. A task is done one time. Errors:

- The book has no task with this `id`.
- The task is already done.
- The chat of the draft has no question and no proposal of Claude after the message of the task.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `working_state_version`

Gives a value that changes with each change of a draft or a task. A page of the app calls this
tool at an interval and loads its data again after a change.

No parameters.

Returns JSON with these fields:

| Field | Meaning |
| --- | --- |
| `has_book` | `false`: no book exists at the location. This is not an error. |
| `version` | A short text. It changes when a file in `<book>/.plugin/` changes. A change of the book does not change it. Empty without a book. |

Concept: [Location of your data](../learn.md#location-of-your-data)

## `approve_plan`

Approves a draft of a plan: the proposal of the draft becomes the budget of the book. The tool
works in 2 calls. The first call shows a preview and changes nothing. The second call writes.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `draft_id` | The `id` of the draft, as `list_plan_drafts` shows it. | Required |
| `preview_id` | The id (`pln_…`) from the first call. Empty: the tool returns the preview. | Empty |

The preview tells the goal, the first month, the month of the goal, the count of categories,
accounts and months, and the plan that the approval replaces. Claude shows you the preview and
asks you first. The second call needs the `preview_id` of the preview.

The write is one commit. It writes these entries into the file `plan.beancount` of the book:

```beancount
2026-12-13 custom "plan-goal" "Ich will in 2 Jahren schuldenfrei sein."
  name: "Schuldenfrei in 2 Jahren"
  goal-kind: "schulden"
  first-month: "2027-01"
  goal-month: "2028-12"
  reachable: TRUE
2027-01-01 custom "plan" Expenses:Wohnen:Miete "2027-01" 950.00 EUR
```

- The `plan-goal` entry has the date of the approval, the goal and the name of the draft.
- Each `plan` entry is the budget of one account in one month.
- If the book has no `plan.beancount`, the tool creates it and adds `include "plan.beancount"` to
  `main.beancount`, in the same commit.
- The book has one active plan. An approval replaces the `plan-goal` entry and the `plan` entries
  from the first month of the new plan. The months before keep their entries.
- After the write, the tool deletes the draft.

The tool refuses a draft with one of these problems. The message names the problem and the
repair. The book and the draft do not change.

- The draft has no proposal, or the proposal has no amount.
- The draft or the plan of the book changed after the preview. Read the new preview.
- The proposal is already the plan of the book, with the same name and the same date.
- The first month of the proposal is not after the current month. A plan applies from the month
  after the approval. Ask Claude for a new proposal.
- The proposal does not pass the checks of [`save_plan_proposal`](#save_plan_proposal) on the day
  of the approval, for example because the book closed an account.
- A different file of the book has `custom "plan"` entries from the first month of the proposal.
  The report would add them to the plan. Remove them from that file in a text editor first.

Returns JSON with these fields:

| Field | Meaning |
| --- | --- |
| `written` | `false`: a preview. `true`: the plan is in the book. |
| `message` | The text for you: the preview, or the result with the id of the commit. |
| `draft_id`, `name` | The draft. |
| `first_month`, `last_month`, `goal_month` | The first month, the last month with an amount and the month of the goal, `YYYY-MM`. |
| `preview_id` | The id of the preview, for the second call. |
| `categories` | The count of accounts under `Expenses` or `Income` with an amount. |
| `accounts` | The count of the other accounts with an amount, for example a debt. |
| `months` | The count of months with an amount. |
| `replaces` | The `name` and the date `approved` of the plan that the approval replaces, or `null`. |
| `commit` | The id of the commit, or `null` for a preview. |

To undo an approval, use [`revert`](#revert) with the `commit`. An undo does not bring the draft
back.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `active_plan`

Reads the active plan of the book: the plan that you approved with
[`approve_plan`](#approve_plan).

No parameters.

Returns JSON with the fields `plan` and `message`. `plan` is `null` if the book has no approved
plan. `message` is one line of text for you. `plan` has these fields:

| Field | Meaning |
| --- | --- |
| `name` | The name of the draft that you approved. |
| `goal_kind`, `goal_text` | The kind of goal and the goal in your words. |
| `approved` | The date of the approval. |
| `first_month`, `goal_month` | The first month of the plan and the month of the goal, `YYYY-MM`. |
| `reachable` | `false`: the numbers do not reach the goal by the month that you wanted. |
| `currency` | The currency of the amounts. |
| `amounts` | For each account, the budget of each month from `first_month`. |
| `commit` | The id of the commit of the approval. Give it to [`revert`](#revert) to undo the approval. `null` if the history does not show it. |
| `wanted_month`, `payment`, `interest_total`, `debts` | For a plan to pay off debts: the month that you wanted, the monthly payment, the sum of the interest and the path of each debt. `null` if the plugin did not keep a copy of the proposal. |

Concept: [The book](../learn.md#the-book)

## `stage_receipt`

Keeps a photo or a PDF file of a receipt as evidence and returns a reference. The file goes to
`~/.beancount/receipts/<sha256>`, outside the book. The tool does not read the receipt.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `file_path` | The full path of the photo or the PDF file, for example `/Users/<you>/Downloads/receipt.jpg` or `~/Downloads/receipt.jpg`. It must be a regular file. | One source is required |
| `content_base64` | The bytes of the file, in base64. | One source is required |
| `declared_name` | A name for the record. The tool does not use it for the file type. | None |

Accepted types: JPEG, PNG, WebP, HEIC, HEIF and PDF. The tool finds the type from the bytes, not
from the file name.

Give exactly one of `file_path` and `content_base64`. Maximum 10 MB.

The tool refuses a relative path, for example `receipt.jpg`. It also refuses a hidden file or a
file in a hidden folder of your home folder, for example `~/.netrc`, `~/.ssh/` or `~/.config/`.
A link to such a file or folder gets the same refusal.

Returns JSON with the key and the SHA-256 hash of the file. Errors: not exactly one source; a
relative path; a `~` path of a user that does not exist; a hidden file or a file in a hidden
folder of the home folder; a path that is not a regular file, for example a directory or a named
pipe; an empty file; a file larger than 10 MB; base64 that is not valid; an unknown file type;
the file cannot be stored.

Concept: [Location of your data](../learn.md#location-of-your-data)

## `propose_receipt_transaction`

Makes a proposed transaction from the data that Claude read on a receipt. It writes nothing.
Claude shows you the proposal. After you agree, [`add_transactions`](#add_transactions) writes it.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `receipt_sha256` | The hash from `stage_receipt`. | Required |
| `receipt_key` | The key from `stage_receipt`. | None |
| `date`, `merchant`, `total`, `tax`, `currency` | The values that Claude read. | None |
| `date_confidence`, `merchant_confidence`, `total_confidence`, `tax_confidence`, `currency_confidence` | How sure Claude is of each value, from 0.0 to 1.0. | `0.0` |
| `line_items_json` | The lines of the receipt, as a JSON array. Each line that the tool keeps becomes one comment line of the entry. A line break or another control character in a description becomes a space. | None |
| `extracted_text` | The text that Claude read. | None |
| `expense_account` | The expense account. | None |
| `paid_from_account` | The account that paid. | None |
| `operating_currency` | The currency of the paying account. | None |
| `exchange_rate` | The price of one unit of the receipt currency in the currency of the paying account. Take it from the card statement. | None |
| `confidence_floor` | The limit for the confidence. A value below the limit is flagged, not filled in. You can raise the limit, but not lower it. | `0.6` |

Returns JSON with the proposed entry in Beancount syntax and the flagged values. The tool reads
the `open` entries of the book. Thus, it tells you now if an account is not open or does not
accept the currency of the receipt. Error: `line_items_json` is not a JSON array.

Concept: [Proposal and preview](../learn.md#proposal-and-preview)

## `generate_report`

Makes an Excel workbook from the book and writes it to `<book>/reports/`. The workbook has the
sheets Balance sheet, Income statement, Transactions and To check. For the report in the browser,
see [`open_ui`](#open_ui).

| Parameter | Meaning | Default |
| --- | --- | --- |
| `format` | `xlsx` (or `excel`). This is the only format. | `xlsx` |
| `as_of` | The date of the balance sheet, `YYYY-MM-DD`. | Today |
| `period_start` | The first day of the income statement, `YYYY-MM-DD`. | 1 January of the year of `as_of` |

Returns the path of the file, for example `<book>/reports/report-latest.xlsx`. Error: a format
that does not exist. For `html`, the message names `open_ui` and `xlsx`: the plugin does not make
an HTML report any more.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `history`

Shows the git history of the book. Each change is one commit.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `limit` | The number of commits. | `20` |

Returns one commit in each line: id, date and message.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `revert`

Reverts a commit with a new commit. The old commit stays in the history.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `commit` | The id of the commit. | Required |

After the revert, the plugin checks the book with `bean-check`. If the book is not valid, the
plugin cancels the revert. Returns JSON with the fields `reverted` (the commit that you gave),
`commit` (the id of the new commit) and `message` (one line of text for you). Errors: an unknown commit; a revert
with a conflict (the plugin cancels it); the book is not valid after the revert. After an error,
the book does not change. A change in the book folder that is not in a commit stays, for
example an edit in a text editor.

The page "Haushaltsbuch" ([`open_ui`](#open_ui)) uses this tool only to undo the approval of a
plan, and to undo that undo. It refuses every other commit and does not change the book. To
undo a different change, use `revert` in the chat.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `open_ui`

Opens the page "Haushaltsbuch" in the browser of your computer. The page reads the book. In the
section "Plan", it stores your messages for Claude with
[`request_claude_task`](#request_claude_task). It also approves a draft with
[`approve_plan`](#approve_plan), undoes an approval with [`revert`](#revert) and deletes a draft
with [`delete_plan_draft`](#delete_plan_draft). The page asks you before each of these changes,
or shows the undo after it.

No parameters.

On the first call, the tool starts a local web server in the MCP server of the plugin. The web
server uses a free port of `127.0.0.1`. Thus, only your computer can get to the page. The web
server stops when the Claude desktop app stops the plugin.

Returns two values:

| Value | Meaning |
| --- | --- |
| `opened` | `true` when the browser opened the page. `false` when no browser opened, or when [`BEANCOUNT_UI_NO_BROWSER`](environment.md#beancount_ui_no_browser) is set. |
| `url` | An address of the page, for the case that the browser did not open. It works one time, for 10 minutes, on your computer only. |

An address that you used before shows the message "Diese Adresse gilt nicht mehr". Then ask
Claude to open the page again.

Errors: no book in the directory, or the files of the page are missing.

Concept: [The page in the browser](../learn.md#the-page-in-the-browser)

## `book_version`

Gives the version of the files of the book and of the page "Haushaltsbuch". The page calls this
tool to see a change of the book. Claude does not need it to answer you.

No parameters.

Returns three values:

| Value | Meaning |
| --- | --- |
| `has_book` | `false` when the directory has no book. This is not an error. |
| `version` | A text that changes with each change of a file of the book. The folders `.git` and `reports` and the load cache of Beancount do not count. |
| `build` | A text that changes with each change of the files of the page. |

Concept: [The book](../learn.md#the-book)

## `book_info`

Gives the facts of the book and your name. The page "Haushaltsbuch" calls this tool for the page
"Einstellungen > Allgemein" and for the name of the book in its header. To answer you, Claude
uses [`book_status`](#book_status) and [`book_location`](#book_location).

No parameters.

Returns these values:

| Value | Meaning |
| --- | --- |
| `title` | The name of the book: `option "title"` in `main.beancount`. `null` when the book has no title. |
| `location` | The full path of the directory of the book. |
| `locationSource` | What chose the directory: `env` for [`BEANCOUNT_BOOK`](environment.md#beancount_book), `config` for [`set_book_location`](#set_book_location), `default` for `~/.beancount/main`. |
| `currency` | The first operating currency of the book, for example `EUR`. Empty when the book sets no operating currency. |
| `accounts` | The number of open accounts. A closed account does not count. |
| `transactions` | The number of transactions. |
| `firstDate`, `lastDate` | The dates of the first and the last transaction. `null` without a transaction. |
| `lastChange` | The time of the last commit of the book. `null` when the book has no commit. |
| `user` | Your name from [`set_user_name`](#set_user_name). `null` without a name. |

Concept: [The page in the browser](../learn.md#the-page-in-the-browser)

## `list_schedules`

Gives the payments that come back: the schedules of the book. The page "Haushaltsbuch" calls this
tool for the page "Einstellungen > Daueraufträge". The page shows the next payment of each
schedule and its status. To answer you, Claude uses [`report_book`](#report_book): it has the same
schedules.

No parameters.

Returns these values:

| Value | Meaning |
| --- | --- |
| `today` | The last booked day, as an ISO date: as `today` of [`report_book`](#report_book). For a book without a transaction on a bank account, the current date. |
| `schedules` | The payments that come back. Each one has `account`, `payee`, `amount`, `day`, `months`, `year` and `source`. `year` is `null` for a payment of each year. `source` is `book` for a `custom "schedule"` entry, and `found` for a monthly payment that the tool found in the transactions. |
| `transactions` | The transactions of the bank account on the accounts of the schedules, from 1 January of the year of `today` to `today`. Each item has `date`, `account`, `payee` and `amount`, as in [`report_book`](#report_book). |

The schedules come from the `custom "schedule"` entries of the book. Without such an entry, the
tool finds the monthly payments of the last 4 complete months, as [`report_book`](#report_book)
does.

Concept: [The page in the browser](../learn.md#the-page-in-the-browser)

## `report_book`

Gives the data of the report "Jahresbericht" for one bank account and one year: the transactions of the
bank account with their categories, the budget, the payments that come back and the notes. It
also gives the entries, the events and the accounts of the whole book. The page "Haushaltsbuch"
calls this tool for its pages "Übersicht", "Kennzahlen", "Jahresbericht", "Kontenplan", "Journal"
and "Ereignisse". For a sum or a balance,
[`run_query`](#run_query) and [`balances`](#balances) give a shorter answer.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `year` | The year of the report, for example `2026`. | `0`: the year of the last transaction of the bank account that is not after today |
| `account` | The bank account, for example `Assets:Bank:Giro`. | Empty: the Assets account with the most transactions of `year`. Without `year`, the 12 months up to the last transaction on an Assets account count. A transaction after today does not count. |

Returns these values:

| Value | Meaning |
| --- | --- |
| `account` | The bank account that the tool used. |
| `year` | The year of the report. |
| `today` | The last booked day, as an ISO date: the date of the last transaction of the bank account that is not after today. |
| `openingBalance` | The balance of the bank account on 1 January of `year`. |
| `overdraftLimit` | The overdraft limit of the bank account: 0 or a negative amount. The metadata `rahmen:` on the `open` entry of the bank account sets it. |
| `categories` | One category for each account with a transaction, a budget or a schedule. Each category has `account`, `label` (the short name), `kind` (`expense` or `income`), `group` and `budget` (12 amounts, January to December). |
| `transactions` | One item for each posting on a different account in a transaction of the bank account, from 1 January of `year` to `today`. Each item has `date`, `account`, `payee` and `amount`. The amount is positive for an expense on an expense category and for an income on an income category. A refund is negative. |
| `schedules` | The payments that come back. Each one has `account`, `payee`, `amount`, `day`, `months` and `year`. `year` is `null` for a payment of each year. |
| `notes` | The notes on a difference to the budget. Each one has `account`, `month` and `text`. |
| `entries` | Each transaction, `balance`, `note`, `document`, `open` and `close` of the book, of all years and all accounts, in the order of the dates. Each one has `id`, `date`, `type`, `flag` (`*` or `!` for a transaction, else `null`), `payee`, `text` and `postings`. A posting has `account`, `amount` and `currency`, with the sign of the book; a posting without an amount has `null` for both. |
| `events` | Each `event` of the book. Each one has `date`, `type` and `description`. |
| `accounts` | Each account with an `open` entry, except Equity, in the order of the names. Each one has `account`, `type` (`assets`, `liabilities`, `income` or `expenses`), `open`, `close` (`null` for an open account), `balance` and `units`. `balance` is the balance at the end of `today` in the operating currency; a position in a different currency counts at the last price of the book. `balance` is `null` when a position has no price. `units` has each position in a different currency. |

The tool uses these defaults:

- The budget comes from the `custom "plan"` entries of the year. Without such an entry, each month
  gets the monthly average of the year before. Without a transaction in the year before, the
  budget is 0.
- The schedules come from the `custom "schedule"` entries. Without such an entry, the tool finds
  the monthly payments of the last 4 complete months.
- The tool cuts each account to 3 levels, for example `Expenses:Wohnen:Miete`.
- The tool does not convert currencies. It leaves out a posting that is not in the currency of the
  bank account.

Errors: the book has no transaction on an Assets account; the book has no account `account`;
`year` is not a year; the metadata `rahmen:` is not a number.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)
