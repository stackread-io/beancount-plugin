# Documentation for end users

This is the index of the documentation for end users of the Beancount plugin. For a short
introduction, read the [README of the repository](../README.md).

## Quick start

Install the plugin and create your first book. Select the application that you use:

- [Claude desktop app (Cowork and the **Code** tab)](quick-start/claude-desktop.md)
- [Claude Code in a terminal or an IDE](quick-start/claude-code.md)

## Learn

The concepts of the plugin, in learning order. This part has no pages yet. Until then, the
concepts are in [Not yet moved](#not-yet-moved).

## Guides

One task in each guide. This part has no pages yet.

## Reference

One entry for each command, MCP tool and environment variable. This part has no pages yet. Until
then, the [commands](#commands), the [MCP tools](#mcp-tools) and the
[environment variable](#the-environment-variable-beancount_book) are in
[Not yet moved](#not-yet-moved).

## Changelog

The [changelog](changelog.md) lists the changes of each release.

## Not yet moved

This section is temporary. It keeps the facts that belong in Learn, Guides or Reference until
these parts have pages. Then the facts move to their pages, and this section goes away.

### How it works

The [README](../README.md) has the architecture image. It shows the parts of the plugin.

#### Beancount does the bookkeeping, not the LLM

**Beancount and the code of the plugin process all transactions deterministically.** The same
input always gives the same result. The LLM does not do these steps:

- **Validation.** `bean-check` examines each change before the server records it. If a
  transaction does not balance, or if an account is not open, the server rejects the change. The
  book does not change.
- **Calculation.** Balances, totals, currency conversions and reports come from Beancount
  (`bean-query`). The LLM does not calculate a number.
- **Statement import.** The plugin reads CSV, OFX, QFX and Bank Austria `.xls` statements with its own parser. The rows
  do not go through the LLM. Thus, the LLM cannot change an amount or a date.
- **History.** git records each accepted change. You can see each change and undo it.

#### The role of the LLM: a translator

Claude is a translator between you and the MCP tools:

1. Claude reads your request, for example "I paid 54.20 EUR for groceries" or a bank statement.
2. Claude changes the request into a call to an MCP tool.
3. Beancount and the plugin do the work and send back a result.
4. Claude changes the result into words for you.

Claude also selects the accounts (for example `Expenses:Food`). For a text description or a
receipt, Claude writes the proposed entry. The plugin tells Claude to show you each proposal
before the server writes it. Beancount then checks the entry. Claude cannot record an entry that Beancount rejects.

The plugin does not send data to a server. The book stays on your computer. Claude sees only the
data that it reads for you, for example a statement summary or a query result.

### Where the plugin works

The MCP server of the plugin runs on your computer. Thus, the plugin works in these applications:

- The Claude desktop app: Cowork and the **Code** tab. Use this application if you are a user.
  See the [quick start for the desktop app](quick-start/claude-desktop.md).
- Claude Code in a terminal or an IDE. Use this application if you are a developer. See the
  [quick start for Claude Code](quick-start/claude-code.md).

The plugin does not work in a chat on claude.ai or in a cloud session. These applications cannot
start a program on your computer.

### What the plugin installs

- On the first start, uv installs Beancount (`beancount`, with `bean-check`), `beanquery`
  (`bean-query`), `openpyxl` and `mcp`. The versions are in `plugin/pyproject.toml`.
- uv puts these packages in a private virtual environment in the plugin directory
  (`plugin/.venv`). It does not change the Python installation of your computer.
- If Beancount is already on your computer, the plugin does not use it and does not change it.
  The book is plain Beancount text. Thus, the two versions can read the same book.
- Fava is not part of the plugin. `uvx fava` gets Fava separately (see
  [Examine the book in Fava](#examine-the-book-in-fava)).

### Commands

| Command | Function |
|---|---|
| `/beancount:init [name] [currency]` | Creates the local book and a starter chart of accounts. It asks you where to keep the book. |
| `/beancount:location [path\|default]` | Shows the directory of the book, or sets a new directory. |
| `/beancount:ingest <file or text>` | Imports a bank or card statement (CSV, OFX/QFX, Bank Austria `.xls`, PDF), a receipt photo or a text description. The result is a set of correct transactions. |
| `/beancount:report [html\|excel\|both] [as-of] [period-start]` | Makes an HTML report, an Excel workbook or the two. The report has a balance sheet, an income statement and the transactions. |
| `/beancount:status [question]` | Shows the net worth, the balances and the recent changes. It can also answer a question about your money. |
| `/beancount:assess [focus]` | Examines the book. It shows the run rate, the categories, the changes, unusual entries and gaps in the data. |
| `/beancount:undo [commit]` | Reverts a change from the git history. |

### Location of your data

| Data | Location |
|---|---|
| The book (a git repository of `.beancount` files) | Default: `~/.beancount/main`. On Windows: `C:\Users\<you>\.beancount\main`. You can select a different directory (see below). |
| Reports | `<book>/reports/`. Git ignores this directory. |
| Statements and import proposals before the import | `<book>/.git/beancount-imports/`. Git does not commit these files. |
| The saved directory of the book | `~/.beancount/config.json` |
| Receipt photos and PDF files | `~/.beancount/receipts/<sha256>`. These files are outside the book. Thus, they do not make the git history large. |

#### Use a different directory

You can keep the book in any local directory that you select. For example, use a directory in
your documents, on a second disk or in a folder that you synchronize. The default directory is
only a recommendation.

To select the directory, use one of these procedures:

- When you create the book with `/beancount:init`, give the full path of the directory.
- For a book that already exists, type the command with the full path of the directory:

  ```text
  /beancount:location /Users/<you>/Documents/books
  ```

  On Windows, use a path such as `D:\finance\books`.

- You can also ask Claude in your own words, for example "keep my book in
  D:\finance\books".

The plugin saves the directory in `~/.beancount/config.json`. All tools use the new directory
immediately. You do not have to restart the application.

To go back to the default directory, type `/beancount:location default`.

The command does not move the book. To move a book, first move the full directory to the new
location. Include the hidden `.git` directory. Then set the new location.

`/beancount:init` does not overwrite files. If the directory already contains files with the
same names as the files of a book, the command stops and shows the names.

#### The environment variable BEANCOUNT_BOOK

This variable is for developers.

The variable `BEANCOUNT_BOOK` overrides the saved directory. Set it before you start Claude Code.
You can also set it in the `env` block of the plugin file `.mcp.json`.

On macOS or Linux:

```bash
export BEANCOUNT_BOOK=~/finance/books
```

On Windows (the setting applies to new terminals):

```powershell
setx BEANCOUNT_BOOK "D:\finance\books"
```

The plugin uses the first available value in this sequence:

1. The variable `BEANCOUNT_BOOK`.
2. The directory that you saved with `/beancount:location` or `/beancount:init`.
3. The default directory `~/.beancount/main`.

To see the directory that the plugin uses, ask Claude "where is my book?". Claude uses the
`book_location` tool.

The book is a git repository of text files. To make a backup, push the repository to a remote.

### Examine the book in Fava

[Fava](https://beancount.github.io/fava/) is a web interface for Beancount. Fava needs only uv.

On macOS or Linux:

```bash
uvx fava ~/.beancount/main/main.beancount
```

On Windows:

```powershell
uvx fava $env:USERPROFILE\.beancount\main\main.beancount
```

Then open <http://localhost:5000> in a browser. Fava shows the entries that Claude flags with `!`
as pending.

If you change the ledger in Fava, commit the change yourself. In the book directory, type
`git commit -am "<message>"`. The plugin adds to git only the files that it writes.

### MCP tools

The server has these tools:

`book_location`, `set_book_location`, `create_book`, `book_status`, `list_accounts`, `get_ledger`, `open_accounts`,
`add_transactions`, `add_directives`, `propose_transactions`, `commit_proposal`, `run_query`,
`balances`, `assess_book`, `generate_report`, `history`, `revert`, `stage_receipt`,
`propose_receipt_transaction`, `list_rules`, `add_rule`, `remove_rule`, `starter_chart`.

The server also has a `bookkeeping` prompt and a `bookkeeping` resource. They contain the
bookkeeping rules for each MCP client.

#### Statement import

1. `propose_transactions` reads a statement for one account: CSV, OFX, QFX or a bank export. Give
   the full path of the file (`file_path`). The server reads the file itself. It does not copy the file into the book. Thus, the size of
   the file is not a problem for the model. The tool does not change the book. It returns a summary with a `proposal_id`. The summary shows the column mapping,
   the counts, the flagged rows and each payee one time.
2. The plugin proposes an account for each payee. It uses a rule first, then the history of the
   book (see [Categorisation rules](#categorisation-rules)). You check the accounts and select an
   account for the other payees. If the statement has an IBAN column, the plugin
   identifies each payee by the IBAN of the counterparty, not by the name. Statements from
   countries that use IBANs usually have this column, for example a CSV export of a German
   Girokonto. The name of a counterparty can change from one booking to the next. The IBAN does
   not change. Each entry records the IBAN as `counterparty-iban` metadata. A row without an IBAN
   (for example a card payment, or a statement from a country without IBANs) is identified by
   the name.
3. `commit_proposal` writes the proposal with these accounts. The server checks the result and
   makes one commit. With `remember=true`, the plugin also keeps the accounts that you selected
   as rules.

The rows do not go through the model. Thus, the model does not limit the size of a statement.

#### Categorisation rules

A rule puts the rows of a counterparty on one account. The rules are Beancount entries in the
file `rules.beancount`:

```beancount
2026-12-01 custom "rule" "iban"  "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
2026-12-01 custom "rule" "payee" "BILLA|HOFER"              Expenses:Lebensmittel
2026-12-01 custom "rule" "text"  "PAYPAL.*Steam"            Expenses:Freizeit:Spiele
```

- `iban` compares the IBAN of the counterparty.
- `payee` searches a regular expression in the name of the payee. Upper and lower case are
  the same.
- `text` searches a regular expression in the booking text. Use it for payment providers, for
  example PayPal. One PayPal IBAN is used for many merchants.

A `text` rule has priority over an `iban` rule. An `iban` rule has priority over a `payee` rule.
If two rules of the same kind apply, the newer rule applies.

If no rule applies, the plugin looks at the history of the book. It finds the earlier
transactions of the same account with the same counterparty (by IBAN, else by name). If all these
transactions used the same account, the plugin proposes this account. If they used different
accounts, the plugin proposes no account. It shows the alternatives and you select one.

The summary of the import shows the source of each account: `rule`, `history`, `ambiguous` or
`none`. An account that you select at the commit has priority over the rules and the history.

`add_rule`, `list_rules` and `remove_rule` change and show the rules. The plugin checks each rule
before it writes it: the account must be open and the pattern must be correct. If a rule in the
book has an error, the plugin ignores the rule and tells you. A book from an earlier version has
no `rules.beancount`. The first rule creates this file and adds `include "rules.beancount"` to
`main.beancount`.

#### Bank Austria export

The plugin recognises the Bank Austria "Umsatzliste" (`.xls`) by its content. The file has two
sides for each booking: the payer (Auftraggeber) and the payee (Empfänger). One side is your own
account. The plugin uses the other side as the counterparty.

To find your own IBAN, the plugin uses the first available source in this sequence:

1. The `iban:` metadata on the `open` entry of the account. This is the best source.
2. The IBAN in the file name. Bank Austria puts it there.
3. The IBAN that is in each booking with two account numbers.

Add your IBAN to the account like this:

```beancount
2025-01-01 open Assets:Bank:BankAustria:Giro EUR
  iban: "AT61 1904 3002 3457 3201"
```

If the plugin cannot find your IBAN, it stops the import. The book does not change.

#### Receipt import

1. `stage_receipt` keeps the photo or the PDF file as evidence. It returns a reference.
2. Claude reads the receipt.
3. `propose_receipt_transaction` makes a proposed entry from the data that Claude read. If a
   value is not certain, the tool flags the value. It does not supply a value.

The tools do not do OCR. Claude reads the receipt.

#### Tools that change the book

These tools change the book: `create_book`, `commit_proposal`, `add_transactions`, `open_accounts`,
`add_directives`, `add_rule`, `remove_rule` and `revert`.

`add_directives` and the other general write tools do not accept `custom` entries. Only
`add_rule`, `remove_rule` and `commit_proposal` (with `remember=true`) write rules.

`set_book_location` changes only the setting in `~/.beancount/config.json`. It does not change a book.

These tools do not change the book: `propose_transactions`, `stage_receipt` and
`propose_receipt_transaction`.

