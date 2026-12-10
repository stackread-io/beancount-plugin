# Beancount plugin for Claude

This plugin makes Claude a bookkeeper in the Claude desktop app. Claude imports bank statements
and receipts into a [Beancount](https://github.com/beancount/beancount) book and makes reports as
HTML and Excel. The book is a set of plain text files in a git repository on your computer.
Beancount checks each transaction before the plugin writes it. You can undo each change.

![Architecture: Claude translates requests into MCP tool calls; Beancount validates and calculates on your computer](dev/architecture-v4.png)

## For users

- [Documentation](https://b0r1sp.github.io/beancount-plugin/): Learn, the guides, the reference
  and the changelog.
- [Quick start: Claude desktop app](docs/quick-start/claude-desktop.md): install the plugin and
  create your first book.
- [Use the plugin from your phone](docs/guides/use-the-plugin-from-your-phone.md): give a task to
  the Claude desktop app from the Claude app on your phone (not tested).

## For developers

- [Developer docs](dev/README.md): the workflow, the install for development, the tests and the
  docs site.
- [Contributing](CONTRIBUTING.md): how to report a problem and how to propose a change.
- [Working rules for agents](AGENTS.md): the rules for each agent that works in this repository.
- [Security policy](SECURITY.md): how to report a weakness.
- [Third-party licences](THIRD_PARTY_LICENSES.md): the licences of the packages, fonts and texts
  that the plugin uses.
