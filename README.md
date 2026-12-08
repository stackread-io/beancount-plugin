# Beancount plugin for Claude Code

This plugin makes Claude Code a bookkeeper. It uses
[Beancount](https://github.com/beancount/beancount), which is an open-source, command-line
[double-entry bookkeeping system](https://beancount.io/de/blog/2025/09/02/journal-entries-in-beancount).
With Beancount, you record financial transactions in plain text files. The ledger stays on your
computer.

The plugin is a wrapper around Beancount. It does not replace Beancount, and it does not do its
own bookkeeping. It gives Claude access to Beancount through MCP tools.

The plugin has three parts:

- An **MCP server**. It keeps a Beancount ledger (the "book") in a local directory. The book is a
  git repository. Before each change, the server checks the ledger with `bean-check`. The server
  records only a correct change, and it makes a git commit for each change. Thus, you can undo
  each change.
- **Slash commands**. They create the book, import statements and receipts, and make reports.
- A **skill** (`beancount-accounting`). It gives Claude the rules for correct double-entry
  transactions.

![Architecture: Claude translates requests into MCP tool calls; Beancount validates and calculates on your computer](dev/architecture-v4.png)

## Quick start

Select the application that you use:

- [Claude desktop app (Cowork and the **Code** tab)](docs/quick-start/claude-desktop.md)
- [Claude Code in a terminal or an IDE](docs/quick-start/claude-code.md)

Other applications cannot run the plugin. See [Where the plugin works](docs/README.md#where-the-plugin-works).

## Documentation

- [Documentation for end users](docs/README.md): how the plugin works, the commands, the MCP tools
  and the location of your data.
- [Changelog](docs/changelog.md): the changes of each release.
- [Developer docs](dev/README.md): how to develop the plugin.

## License

[MIT](LICENSE)
