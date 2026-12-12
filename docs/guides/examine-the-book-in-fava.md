# Examine the book in Fava

This guide needs a terminal on your computer.

Open the book in Fava, a web interface for Beancount, and browse the accounts and transactions
in your browser.

## Before you start

- Learn: [Fava](../learn.md#fava) and [The book](../learn.md#the-book).
- uv on your computer. Fava needs only uv. See
  [Install uv](../quick-start/claude-desktop.md#install-uv).
- git, only if you change the book in Fava (see [Result](#result)). The plugin itself needs no
  git program. See <https://git-scm.com/>.
- The folder of the book. To see it, type
  [`/beancount:location`](../reference/commands/location.md).

## Steps

1. Start Fava with the file `main.beancount` of the book. For a book in the default folder:

   On macOS or Linux:

   ```bash
   uvx fava ~/.beancount/main/main.beancount
   ```

   On Windows:

   ```powershell
   uvx fava $env:USERPROFILE\.beancount\main\main.beancount
   ```

2. Open <http://localhost:5000> in a browser.

## Result

Fava shows the book, with the pending entries (see
[Proposal and preview](../learn.md#proposal-and-preview)).

If you change the ledger in Fava, commit the change yourself. In the folder of the book, type
`git commit -am "<message>"`. Then the plugin can undo the change. The plugin saves only the
changes of the files that it writes.
