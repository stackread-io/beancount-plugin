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

One entry for each command, MCP tool and environment variable.

Commands:

- [`/beancount:init`](reference/commands/init.md): create the book and a starter chart of accounts.
- [`/beancount:location`](reference/commands/location.md): show or set the directory of the book.
- [`/beancount:ingest`](reference/commands/ingest.md): import a statement, a receipt or a text.
- [`/beancount:report`](reference/commands/report.md): make an HTML report or an Excel workbook.
- [`/beancount:status`](reference/commands/status.md): show the net worth and the recent changes.
- [`/beancount:assess`](reference/commands/assess.md): examine the book for trends and gaps.
- [`/beancount:undo`](reference/commands/undo.md): revert a change.

Other entries:

- [MCP tools](reference/mcp-tools.md): the 23 tools that Claude calls for you.
- [Environment variables](reference/environment.md): `BEANCOUNT_BOOK` and
  `BEANCOUNT_DISABLE_LOAD_CACHE`.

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

### Location of your data

| Data | Location |
|---|---|
| The book (a git repository of `.beancount` files) | Default: `~/.beancount/main`. On Windows: `C:\Users\<you>\.beancount\main`. You can select a different directory (see below). |
| Reports | `<book>/reports/`. Git ignores the report files (`*.html`, `*.xlsx`). |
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

To go back to the default directory, type `/beancount:location default`.

To move a book, first move the full directory to the new location. Include the hidden `.git`
directory. Then set the new location.

What the command does, and where it saves the directory:
[`/beancount:location`](reference/commands/location.md).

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
