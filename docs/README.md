# Documentation for end users

This is the index of the documentation for end users of the Beancount plugin. For a short
introduction, read the [README of the repository](https://github.com/b0r1sp/beancount-plugin#readme).

## Quick start

Install the plugin and create your first book. Select the application that you use:

- [Claude desktop app (Cowork and the **Code** tab)](quick-start/claude-desktop.md)
- [Claude Code in a terminal or an IDE](quick-start/claude-code.md)

## Learn

[Learn](learn.md) explains the concepts of the plugin, in learning order: double-entry
bookkeeping, the book, the checks of Beancount, the role of the LLM, proposal and preview,
categorisation rules, the git history, and where the plugin and your data are.

## Guides

One task in each guide:

- [Import a bank statement](guides/import-a-bank-statement.md) (CSV, OFX, QFX)
- [Import a Bank Austria export](guides/import-a-bank-austria-export.md)
- [Import a receipt](guides/import-a-receipt.md)
- [Record a payment in your own words](guides/record-a-payment-in-your-own-words.md)
- [Undo a change](guides/undo-a-change.md)
- [Use a different directory for the book](guides/use-a-different-directory.md)
- [Examine the book in Fava](guides/examine-the-book-in-fava.md)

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
