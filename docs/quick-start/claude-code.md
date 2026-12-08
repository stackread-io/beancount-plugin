# Quick start: Claude Code

Install the plugin in Claude Code and create your first book. This procedure applies to Claude
Code in a terminal or an IDE.

For the Claude desktop app (Cowork and the **Code** tab), use the
[quick start for the desktop app](claude-desktop.md).

## Before you start

You need these tools on your computer:

| Tool | Function |
|---|---|
| [Claude Code](https://docs.claude.com/en/docs/claude-code) | Runs the plugin. |
| uv | Starts the MCP server. |
| git | Keeps the history of the book. |

To install uv and git, follow [Install uv](claude-desktop.md#install-uv) and
[Install git](claude-desktop.md#install-git). The procedures are the same for both applications.

## Steps

Type each command separately in Claude Code. Do not paste the commands together. Claude Code
reads a paste of many lines as one slash command, and the install fails.

1. Add the marketplace:

   ```text
   /plugin marketplace add https://github.com/b0r1sp/beancount-plugin.git
   ```

2. Install the plugin:

   ```text
   /plugin install beancount@beancount
   ```

3. Load the plugin into the session:

   ```text
   /reload-plugins
   ```

4. Create the book:

   ```text
   /beancount:init
   ```

5. Give the directory of the book. The default directory is `~/.beancount/main`. You can select
   a different local directory. See [Location of your data](../README.md#location-of-your-data).
6. Select the language of the starter chart of accounts (`de-AT` or `en`), or decline it.

Use the full HTTPS URL in step 1. Do not use the short form `b0r1sp/beancount-plugin`. The short
form can use SSH, and SSH needs a key.

To install from a local clone, use `/plugin marketplace add ./beancount-plugin`. Then do steps 2
to 6.

On the first start, uv makes a virtual environment in the plugin directory and installs
Beancount and the other dependencies into it. This takes approximately 30 seconds. Claude Code
asks you to approve the MCP server. Approve it. If the tools are not available after this, type
`/reload-plugins` again.

## Result

Claude shows the location, the currency and the number of accounts of the new book. The book is
a git repository of `.beancount` files in the directory that you selected.

Next steps:

- Import a statement or a receipt with `/beancount:ingest <file>`.
- Make a report with `/beancount:report`.

The [list of commands](../README.md#commands) has all commands.

## If the server does not start

1. Type `/mcp`. Claude Code shows the error from the server.
2. Make sure that uv is on the `PATH`. If you installed uv after you started Claude Code,
   restart Claude Code.
3. Make sure that the computer has a network connection for the first start.
