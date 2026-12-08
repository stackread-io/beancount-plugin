# Quick start: Claude desktop app

Install the plugin in the Claude desktop app and create your first book. This procedure applies
to Cowork and to the **Code** tab.

For Claude Code in a terminal or an IDE, use the
[quick start for Claude Code](claude-code.md).

## Before you start

You need these tools on your computer:

| Tool | Function |
|---|---|
| The Claude desktop app (Cowork or the **Code** tab) | Runs the plugin. |
| [uv](https://docs.astral.sh/uv/) | Starts the MCP server. On the first start, uv downloads Python 3.11+ and the dependencies. |
| [git](https://git-scm.com/) | Keeps the history of the book. |

You do not have to install Beancount. The plugin installs its own copy. See
[What the plugin installs](../README.md#what-the-plugin-installs).

### Install uv

On macOS or Linux, use this command:

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

On Windows, use this command in PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

You can also use `brew install uv`, `winget install --id astral-sh.uv -e` or `pipx install uv`.

### Install git

Usually, git is already on your computer. On Windows, the desktop app and Claude Code usually need
Git for Windows.

| Operating system | Command |
|---|---|
| Windows | `winget install --id Git.Git -e` |
| macOS | `xcode-select --install` (or `brew install git`) |
| Debian / Ubuntu | `sudo apt install git` |

If git is not available, the first change to the book stops. The error message shows the install
command for your operating system. The book does not change.

## Steps

1. In the sidebar, select **Customize**. Then select **Plugins**.
2. Select **Add**. Then select **Add marketplace**.
3. Type the URL of the repository and confirm:

   ```text
   https://github.com/b0r1sp/beancount-plugin
   ```

4. Select **Discover**. Find the plugin `beancount` and select it.
5. Select **Add** (or **Install**).
6. Start a new Cowork task, or open a local session in the **Code** tab. The plugin loads when
   the task or the session starts. The first start takes approximately 30 seconds.
7. Type this command to create the book. Give the name of the book and the currency. Without a
   currency, the book uses USD.

   ```text
   /beancount:init Household EUR
   ```

8. Give the directory of the book. The default directory is `~/.beancount/main`. You can select
   a different local directory. See [Location of your data](../README.md#location-of-your-data).
9. Select the language of the starter chart of accounts (`de-AT` or `en`), or decline it.

The plugin is saved to your account. Thus, it is also available in Claude Code when you sign in
with the same account.

## Result

Claude shows the location, the currency and the number of accounts of the new book. The book is
a git repository of `.beancount` files in the directory that you selected.

Next steps:

- Import a statement or a receipt with `/beancount:ingest <file>`.
- Make a report with `/beancount:report`.

The [list of commands](../README.md#commands) has all commands.

## If the tools are not available

1. Open the plugin in **Customize** > **Plugins**. Make sure that the plugin is enabled.
2. Make sure that uv is installed. If you installed uv after you started the desktop app, quit
   the desktop app and start it again.
3. Make sure that the computer has a network connection for the first start.

## Get a new version

Open the marketplace in **Customize** > **Plugins** and select **Check for updates**.
