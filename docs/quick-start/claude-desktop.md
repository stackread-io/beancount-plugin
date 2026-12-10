# Quick start: Claude desktop app

Install the plugin in the Claude desktop app and create your first book.

## Before you start

You need these tools on your computer:

| Tool | Function |
|---|---|
| The Claude desktop app | Runs the plugin. |
| [uv](https://docs.astral.sh/uv/) | Starts the MCP server. On the first start, uv downloads Python 3.11+ and the dependencies. |
| [git](https://git-scm.com/) | Keeps the history of the book. |

You do not have to install Beancount. The plugin installs its own copy. See
[What the plugin installs](../learn.md#what-the-plugin-installs).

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

Usually, git is already on your computer. On Windows, the desktop app usually needs Git for
Windows.

| Operating system | Command |
|---|---|
| Windows | `winget install --id Git.Git -e` |
| macOS | `xcode-select --install` (or `brew install git`) |
| Debian / Ubuntu | `sudo apt install git` |

If git is not available, the first change to the book stops. The error message shows the install
command for your operating system. The book does not change.

## Where to work

The plugin works in these places of the desktop app. The concept is in
[Where the plugin works](../learn.md#where-the-plugin-works).

| Place | How to start |
|---|---|
| Cowork | Start a new Cowork task. |
| A conversation in the new Claude experience (not tested) | Start a new conversation. |
| The **Code** tab | Open a local session in the **Code** tab. |

The new Claude experience comes to the accounts in stages.

## Steps

1. In the sidebar, select **Customize**. Then select **Plugins**.
2. Select **Add**. Then select **Add marketplace**.
3. Type the URL of the repository and confirm:

   ```text
   https://github.com/b0r1sp/beancount-plugin
   ```

4. Select **Discover**. Find the plugin `beancount` and select it.
5. Select **Add** (or **Install**).
6. Start a task, a conversation or a session in one of the places of
   [Where to work](#where-to-work). The plugin loads when it starts. The first start takes
   approximately 30 seconds.
7. Type this command to create the book. Give the name of the book and the currency. Without a
   currency, the book uses USD.

   ```text
   /beancount:init Household EUR
   ```

8. Give the directory of the book. The default directory is `~/.beancount/main`. You can select
   a different local directory. See [Location of your data](../learn.md#location-of-your-data).
9. Select the language of the starter chart of accounts (`de-AT` or `en`), or decline it.

The plugin is saved to your account. Thus, it is also available in the **Code** tab.

## Result

Claude shows the location, the currency and the number of accounts of the new book. The book is
a git repository of `.beancount` files in the directory that you selected.

Next steps:

- Import a statement or a receipt with `/beancount:ingest <file>`.
- Make a report with `/beancount:report`.
- Record a payment from your phone: see
  [Use the plugin from your phone](../guides/use-the-plugin-from-your-phone.md).

The [Reference](../README.md#reference) has all commands.

## If the tools are not available

1. If the message box shows "Chat" and "Cowork", select Cowork.
2. Open the plugin in **Customize** > **Plugins**. Make sure that the plugin is enabled.
3. Make sure that uv is installed. If you installed uv after you started the desktop app, quit
   the desktop app and start it again.
4. Make sure that the computer has a network connection for the first start.

## Get a new version

Open the marketplace in **Customize** > **Plugins** and select **Check for updates**.
