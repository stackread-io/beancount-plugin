# Beancount plugin for Claude

This plugin makes Claude a bookkeeper in the Claude desktop app. Claude imports bank statements
and receipts into a [Beancount](https://github.com/beancount/beancount) book. You see the book on
a page in your browser, or as an Excel workbook. The book is a set of plain text files in a git
repository on your computer. Beancount checks each transaction before the plugin writes it, and
you can undo each change.

![Architecture: Claude translates requests into MCP tool calls; Beancount validates and calculates on your computer](dev/architecture-v4.png)

## For users

- [Documentation](https://b0r1sp.github.io/beancount-plugin/): Learn, the guides, the reference
  and the changelog.
- [Quick start: Claude desktop app](docs/quick-start/claude-desktop.md): install the plugin and
  create your first book.

## For developers

- [Developer docs](dev/README.md): the workflow, the install for development, the tests and the
  docs site.
- [Contributing](CONTRIBUTING.md): how to report a problem and how to propose a change.
- [Working rules for agents](AGENTS.md): the rules for each agent that works in this repository.
- [Security policy](SECURITY.md): how to report a weakness.
- [Third-party licences](THIRD_PARTY_LICENSES.md): the licences of the packages and texts
  that the plugin uses.
