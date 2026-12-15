# MCP tools

The MCP server of the plugin has 30 tools. Claude calls them for you. You select a command or
ask in your own words. You do not call a tool yourself.

Each tool that changes the book first checks the result with `bean-check`. If the check fails,
the book does not change. If it passes, git records the change as a commit. Concept:
[Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm).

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
| Write | [`add_transactions`](#add_transactions) | Yes |
| Write | [`open_accounts`](#open_accounts) | Yes |
| Write | [`add_directives`](#add_directives) | Yes |
| Read | [`list_accounts`](#list_accounts) | No |
| Read | [`get_ledger`](#get_ledger) | No |
| Read | [`run_query`](#run_query) | No |
| Read | [`list_transactions`](#list_transactions) | No |
| Read | [`balances`](#balances) | No |
| Read | [`assess_book`](#assess_book) | No |
| Statement import | [`propose_transactions`](#propose_transactions) | No |
| Statement import | [`commit_proposal`](#commit_proposal) | Yes |
| Rules | [`list_rules`](#list_rules) | No |
| Rules | [`add_rule`](#add_rule) | Yes |
| Rules | [`remove_rule`](#remove_rule) | Yes |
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
`book_status`, `starter_chart`, `set_user_name` and `book_version` needs a book. Without a book,
the tool stops with the message
"No book at <directory>. Create one with `create_book` (or the /beancount:init command)."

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
| `name` | The name of the book. | `My Books` |
| `currency` | The operating currency. | `USD` |
| `path` | The full path of a directory for the book. If given, the tool also saves it as the location, as [`set_book_location`](#set_book_location) does. | The current location |

Returns the name, the currency, the directory and the commit. Errors:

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
`custom` entries.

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

Runs a query in the Beancount Query Language (BQL) with `bean-query`.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `bql` | The query, for example `SELECT account, sum(position) WHERE account ~ 'Expenses' GROUP BY account`. | Required |

Returns the rows as JSON, or "(no rows)". A query with an error returns the error of
`bean-query`.

Concept: [Beancount does the bookkeeping, not the LLM](../learn.md#beancount-does-the-bookkeeping-not-the-llm)

## `list_transactions`

Lists the transactions of the book as data, one entry for each transaction with its postings.
The list "Journal" of the page "Haushaltsbuch" calls this tool. For a sum, a count, a balance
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
| `file_path` | The full path of the statement file. The server reads the file in place. It does not copy the file into the book. Maximum 8 MB. | One source is required |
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

Errors: no account; not exactly one source; a file larger than 8 MB; a file that the plugin
cannot read; the currency is not clear.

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

## `stage_receipt`

Keeps a photo or a PDF file of a receipt as evidence and returns a reference. The file goes to
`~/.beancount/receipts/<sha256>`, outside the book. The tool does not read the receipt.

| Parameter | Meaning | Default |
| --- | --- | --- |
| `file_path` | The path of the photo or the PDF file. | One source is required |
| `content_base64` | The bytes of the file, in base64. | One source is required |
| `declared_name` | A name for the record. The tool does not use it for the file type. | None |

Accepted types: JPEG, PNG, WebP, HEIC, HEIF and PDF. The tool finds the type from the bytes, not
from the file name.

Give exactly one of `file_path` and `content_base64`. Maximum 10 MB.

Returns JSON with the key and the SHA-256 hash of the file. Errors: not exactly one source; an
empty file; a file larger than 10 MB; base64 that is not valid; an unknown file type; the file
cannot be stored.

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
| `line_items_json` | The lines of the receipt, as a JSON array. | None |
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
plugin cancels the revert. Returns the id of the new commit. Errors: an unknown commit; a revert
with a conflict (the plugin cancels it); the book is not valid after the revert. After an error,
the book does not change.

Concept: [Git history and undo](../learn.md#git-history-and-undo)

## `open_ui`

Opens the page "Haushaltsbuch" in the browser of your computer. The page only reads the book.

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
bank account with their categories, the budget, the payments that come back and the notes. The
page "Haushaltsbuch" calls this tool for its report "Jahresbericht". For a sum or a balance,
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
