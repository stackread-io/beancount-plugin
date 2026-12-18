# Documentation for end users

This is the index of the documentation for end users of the Beancount plugin. For a short
introduction, read the [README of the repository](https://github.com/b0r1sp/beancount-plugin#readme).

## Quick start

Install the plugin in the Claude desktop app and create your first book:
[Quick start](quick-start/claude-desktop.md).

## Learn

[Learn](learn.md) explains the ideas behind the plugin, in learning order: double-entry
bookkeeping, the book, the checks of Beancount, the part that Claude does, proposal and preview,
categorisation rules, the history of changes, where the plugin and your data are, and the page
in the browser.

## Guides

One task in each guide:

- [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md)
- [Import a bank statement](guides/import-a-bank-statement.md) (CSV, OFX, QFX)
- [Import a Bank Austria export](guides/import-a-bank-austria-export.md)
- [Import a receipt](guides/import-a-receipt.md)
- [Record a payment in your own words](guides/record-a-payment-in-your-own-words.md)
- [Create a plan to pay off debts](guides/create-a-plan-to-pay-off-debts.md)
- [See the key figures of your book](guides/see-the-key-figures-of-your-book.md)
- [Undo a change](guides/undo-a-change.md)
- [Use a different folder for the book](guides/use-a-different-directory.md)
- [Use the plugin from your phone](guides/use-the-plugin-from-your-phone.md) (not tested)

## Reference

One entry for each command that you type in the chat:

- [`/beancount:onboarding`](reference/commands/onboarding.md): sort a folder of bank files and
  take them into your own book, or look at a Testbuch, then open the app.
- [`/beancount:location`](reference/commands/location.md): show or set the folder of the book.
- [`/beancount:ingest`](reference/commands/ingest.md): import a statement, a receipt or a text.
- [`/beancount:report`](reference/commands/report.md): open the book in the browser, or make an
  Excel workbook.
- [`/beancount:status`](reference/commands/status.md): show the net worth and the recent changes.
- [`/beancount:assess`](reference/commands/assess.md): examine the book for trends and gaps.
- [`/beancount:undo`](reference/commands/undo.md): revert a change.
- [`/beancount:inbox`](reference/commands/inbox.md): let Claude run the messages that you wrote on a draft of a plan.

## Advanced (needs a terminal)

These guides need a terminal on your computer:

- [Examine the book in Fava](guides/examine-the-book-in-fava.md)

## Advanced: how the plugin works

These pages are for the curious. You do not need them to keep your book.

- [MCP tools](reference/mcp-tools.md): the 50 tools that Claude calls for you.
- [Environment variables](reference/environment.md): `BEANCOUNT_BOOK`,
  `BEANCOUNT_UI_NO_BROWSER` and `BEANCOUNT_DISABLE_LOAD_CACHE`.

## Changelog

The [changelog](changelog.md) lists the changes of each release.
