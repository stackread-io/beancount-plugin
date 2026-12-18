# Quick start: Claude desktop app

Install the plugin in the Claude desktop app and create your first book.

## Before you start

You need these programs on your computer:

| Program | Function |
|---|---|
| The Claude desktop app | Runs the plugin. |
| uv | A helper program that the plugin needs. |

You do not have to install anything else. The plugin installs the rest itself. See
[What the plugin installs](../learn.md#what-the-plugin-installs).

### Let Claude install uv

On Windows and on macOS:

1. Open the Claude desktop app.
2. Select the **Code** tab. Select **Local**. Then select a folder, for example `Documents`.
3. Type this sentence and send it:

   ```text
   Install uv for the Beancount plugin
   ```

4. Claude shows each command before it runs it. Select **Allow** (or **Approve**) for each
   command.
5. When Claude tells you that uv is installed, quit the Claude desktop app. On macOS,
   press Cmd+Q. On Windows, right-click the Claude icon in the taskbar and select **Quit**.
6. Start the Claude desktop app again. The plugin finds uv only after this restart.

Cowork cannot install uv. Use the **Code** tab for this step.

<details markdown="1">
<summary>Install it yourself (needs a terminal)</summary>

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
The site of [uv](https://docs.astral.sh/uv/) has more ways to install it.

After the install, quit the Claude desktop app and start it again (Cmd+Q on macOS).

</details>

## Where to work

Use Cowork for your book: start a new Cowork task. The concept is in
[Where the plugin works](../learn.md#where-the-plugin-works).

| Place | How to start |
|---|---|
| Cowork | Start a new Cowork task. |
| The **Code** tab | Open a local session in the **Code** tab. |

You can also start a conversation in the new Claude experience. The plugin is not tested there
yet. The new Claude experience comes to the accounts in stages.

## Steps

1. In the sidebar, select **Customize**. Then select **Plugins**.
2. Select **Add**. Then select **Add marketplace**.
3. Type this address and confirm:

   ```text
   https://github.com/b0r1sp/beancount-plugin
   ```

4. Select **Discover**. Find the plugin `beancount` and select it.
5. Select **Add** (or **Install**).
6. Start a Cowork task, or start one of the other places of [Where to work](#where-to-work).
   The plugin loads when it starts. The first start takes approximately 30 seconds.
7. Put the files that you downloaded from your bank into one folder, for example
   `Documents/Bank`: Umsatzlisten (CSV files), PDF files and images.
8. Type this command:

   ```text
   /beancount:onboarding
   ```

9. Claude asks how you start. Select „Eigene Umsatzlisten übernehmen“. Then select your target
   group: „Kleinunternehmen“ or „Private“.
10. Claude asks for the folder of your files. Copy the folder in Finder or Explorer and send it.
    The book goes into the same folder.
11. Claude tells what is in the folder and proposes a name for each account. Then Claude shows
    how it sorts the files into the folders `Umsatzlisten` and `Belege`. Select „Dateien
    sortieren“, or keep the files where they are.
12. Claude creates the book and offers the starter chart of accounts of your target group.
13. For each account, Claude shows a preview of the transactions. Select „Buchungen übernehmen“.
14. Claude offers to open the app "Haushaltsbuch" in the browser.

All steps and choices are in [`/beancount:onboarding`](../reference/commands/onboarding.md).
To look at example data first, select „Testbuch ansehen“ in step 9.

The plugin is saved to your account. Thus, it is also available in the **Code** tab.

## Result

Your book holds the transactions of your accounts, without a category. The book is in the folder
of your files. The folder holds the files of your book and their history. See
[Location of your data](../learn.md#location-of-your-data). If you sorted the files, they are in
the new folders, for example `Umsatzlisten` and `Belege`. To undo the sort, write „Mach das
Sortieren rückgängig“.

Next steps:

- Try the commands on a book with example data:
  [Try the plugin with a Testbuch](../guides/try-the-plugin-with-a-testbuch.md).
- Give the transactions their categories in the app, or in the chat.
- Import a new bank statement: [Import a bank statement](../guides/import-a-bank-statement.md).
- Import a receipt: [Import a receipt](../guides/import-a-receipt.md).
- See your book in the browser: type `/beancount:report`.

The [Reference](../README.md#reference) has all commands.

## If the plugin does not work

1. If the message box shows "Chat" and "Cowork", select Cowork.
2. Open the plugin in **Customize** > **Plugins**. Make sure that the plugin is enabled.
3. Make sure that uv is installed. In the **Code** tab, ask Claude "Is uv installed?". If not,
   do the steps of [Before you start](#before-you-start).
4. Make sure that the computer has a network connection for the first start.

## Get a new version

Open the marketplace in **Customize** > **Plugins** and select **Check for updates**.
